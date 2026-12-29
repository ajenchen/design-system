<!-- Authority/status: governance/planning/registry.json -->
# 門檻出處實測(2026-12-07 起,BL-279)

> 這一份是 `@value-source` 指得到的**實測紀錄**(`skills/design-system-audit/references/rule-placement.md`「觸發層級」落地「門檻出處」)。
> 只收「一次實測就立得起出處」的門檻:量的是外部主機本身的行為,值就是量到的那個數。第二批(2026-12-22)另收「好的一側與壞的一側都實量過」的門檻:值是取在兩側之間的,標「AI 推導」。
> 量不到的門檻不寫在這裡,留在 `scripts/data/gate-reachability-baseline.json` 的 `unsourcedThresholds`(只准縮;寫不出真出處就不編,M36)。

## 量什麼、誰引用

| 門檻 | 值 | 引用處 | 量的問題 |
|---|---|---|---|
| `PICSUM_MAX_EDGE` | 5000 | `scripts/lib/launch-browser.mjs`(示範圖本機替身的真站模型) | picsum 真站接受的最大邊長 |
| `PRAVATAR_MAX_EDGE` | 1000 | `scripts/lib/launch-browser.mjs`(頭像本機替身的真站模型) | pravatar 要求超過上限的尺寸時回幾 px |
| `MAX_PX` | 1000 | `scripts/gates/static/demo-people-roster-invariant.mjs`(名冊網址的 px 上限) | 同上 |
| `MAX_IMG` | 70 | `scripts/gates/static/demo-people-roster-invariant.mjs`(名冊 `?img=` 編號上限) | pravatar 的 `?img=` 有幾張 |
| `PIXEL_DIFF_THRESHOLD` | 0.1 | `scripts/gates/browser/visual-audit.mjs`(pixelmatch 的顏色差門檻) | repo 鎖定的 pixelmatch 預設 threshold 是多少(2026-12-07 規格核對補量) |

## 方法(可重跑)

在任何連得到這兩個主機的機器上(本次:macOS,`curl` + `sips` 讀圖片尺寸;沙箱網路白名單 `picsum.photos`、`fastly.picsum.photos`、`i.pravatar.cc`):

```sh
for spec in "picsum-5000|https://picsum.photos/5000" "picsum-5001|https://picsum.photos/5001" \
            "pravatar-1000|https://i.pravatar.cc/1000?img=70" "pravatar-1001|https://i.pravatar.cc/1001?img=70" \
            "pravatar-img70|https://i.pravatar.cc/48?img=70" "pravatar-img71|https://i.pravatar.cc/48?img=71"; do
  n=${spec%%|*}; u=${spec#*|}
  out=$(curl -s -L -o "$n.bin" -w '%{http_code} %{content_type} %{size_download} %{num_redirects}' --max-time 60 "$u")
  dims=$(sips -g pixelWidth -g pixelHeight "$n.bin" 2>/dev/null | awk '/pixel/{printf "%s=%s ", $1, $2}')
  echo "$u -> $out $dims"
done
```

## 結果(2026-12-07T00:55:56Z,原樣)

```
https://picsum.photos/5000 -> 200 image/jpeg 2850932 1 pixelWidth:=5000 pixelHeight:=5000
https://picsum.photos/5001 -> 400 text/plain; charset=utf-8 13 0 pixelWidth:=<nil> pixelHeight:=<nil>
https://i.pravatar.cc/1000?img=70 -> 200 image/jpeg 266917 0 pixelWidth:=1000 pixelHeight:=1000
https://i.pravatar.cc/1001?img=70 -> 200 image/jpeg 266917 0 pixelWidth:=1000 pixelHeight:=1000
https://i.pravatar.cc/48?img=70 -> 200 image/jpeg 1540 0 pixelWidth:=48 pixelHeight:=48
https://i.pravatar.cc/48?img=71 -> 404 text/html; charset=utf-8 0 0
```

## 判讀

- **picsum 最大邊長 = 5000**:`/5000` 轉址一次後回 5000 × 5000 的圖;`/5001` 直接回 400。與 `scripts/lib/launch-browser.mjs` 檔內 2026-10-14 的 curl 紀錄(「5000 → 200、5001 → 400」)一致。
- **pravatar 尺寸上限 = 1000**:要 1001 回的是 1000 × 1000(與要 1000 的那張同一個檔,位元組數相同)—— 超過 1000 不會更大。
- **pravatar `?img=` 上限 = 70**:`?img=70` 回 200 的 48 × 48 圖,`?img=71` 回 404。
- 這三個數都是**外部主機的行為**,主機改了就要重量;重量結果不同 → 改常數與這一份,不改一邊。

## 補量:pixelmatch 預設 threshold(2026-12-07,規格核對必修 1)

在 repo 根目錄(依賴已裝)讀套件本身:

```sh
node -e 'console.log(require("./node_modules/pixelmatch/package.json").version)'
grep -n 'threshold' node_modules/pixelmatch/index.js | head -3
```

結果(原樣):

```
7.1.0
11: * @param {number} [options.threshold=0.1] Matching threshold (0 to 1); smaller is more sensitive.
23:        threshold = 0.1,
56:    const maxDelta = 35215 * threshold * threshold;
```

判讀:`package.json` 宣告 `"pixelmatch": "^7.1.0"`,裝到的 7.1.0 預設 `threshold = 0.1`;`scripts/gates/browser/visual-audit.mjs` 的 `PIXEL_DIFF_THRESHOLD = 0.1` 就是套件預設值,不是另訂。升 pixelmatch 時重跑這兩行,預設變了就改常數與這一段。

## 第二批:瀏覽器量測閘與儀器下限(2026-12-22,BL-279,0.1.0-beta.168)

每一條都寫兩側:正常時量到多少、壞掉時會是多少。值落在兩側之間就分得開好壞;「落在兩側之間的哪一點」若沒有別的依據,標「AI 推導」。
量測環境:Linux 雲端容器、Node 24.14.0、Playwright 1.59.1 的 Chromium 159.0.8154.112,底 `6e2e09166` 的建置。

### 像素捨入(`scripts/lib/browser-gate-limits.mjs`)

量法:一個 div 的 `left` 從 20px 起每次加 1/64px 到 21px,截圖讀它畫出來的左緣;另造 858 個 flex 列(寬 200.3–1200.3px、2–12 個子元素),比 `offsetLeft` / `offsetWidth` 與 `getBoundingClientRect()`。

```
畫出來的邊 − 版面位置,最大:DPR 1 = 0.5px、DPR 2 = 0.5px
offsetLeft / offsetWidth − 次像素值,最大:0.5px
相鄰兩個 offsetLeft 相減 − 次像素距離,最大:0.9375px
子元素寬加間距 − 容器寬,最大:0px
```

- `SUBPIXEL_TOLERANCE_PX`:一個位置與它取成整數像素的位置最多差 0.5px,所以這個數以內是捨入。另一側:尺寸與間距的 token 都是整數 px,放錯一階至少差 1px。
- `GEOMETRY_TOLERANCE_PX`:兩個各自取成整數像素的位置,相減之後最多差不到 1px(實測 0.9375)。另一側:間距 token 最近的兩階差 4px。

### 等待上限(`scripts/lib/launch-browser.mjs`)

這些上限不決定好壞:成功由元素本身出現決定,等不到就報儀器失效或紅。所以只需要一個數,不需要每支閘各取一個。

- `STORY_WAIT_CAP_MS`:Playwright 自己的預設等待上限是 30 秒(30000 毫秒)。查法:`grep -rn "DEFAULT_PLAYWRIGHT_TIMEOUT =" node_modules/playwright-core/lib/utils`,1.59.1 回 `3e4`。升 Playwright 時重查。

### 儀器下限(掃到太少 = 掃描壞了,不是產品沒問題)

另一側都是 0:選擇器或路徑壞掉時一個都掃不到。下限取在 0 與實量之間,位置是 AI 推導;實量掉到下限以下,就要有人確認是範例真的減少還是沒掃到。

- `anatomy-chip-palette` 的 `MIN_ROWS`:實量 28 列(色塊 13、BpZone 15),下限 15 列;「兩種都要讀到」另有一條判定。
- `code-pointer-liveness` 的 `MIN_RESOLVED`:實量 645 個指標,下限 50 個。
- `overlay-header-actions` 的 `STATIC_MIN_BLOCKS`:實量 117 個標題列,下限 20 個。
- `radio-group-tab-stop` 的 `MIN_GROUPS`:實量 17 組,下限 15 組。
- `radio-group-tab-stop` 的 `MIN_HORIZONTAL_GROUPS`:實量橫排 2 組(展示頁「水平排列」與設計規格頁的即時預覽各一),少一組就是範例被改到量不到,下限 2 組。
- `radio-group-tab-stop` 的 `MIN_VERTICAL_PAIRS`:實量直排相鄰選項 17 對,下限 10 對。
- `gate-control-group` 的 `MIN_LEN`:699 條宣告裡最短的一條 14 字,門檻 12 字;「紅:會紅」這種空話 2–4 字。
- `sidebar-label-matches-header` 的 `MIN_CLICKED`:點過側欄之後實量比到 209 個畫面,下限 20 個。
- `nested-header-background` 的 `MIN_REASON`:現有唯一一條例外的理由 60 字以上,門檻 12 字(與 `gate-control-group` 同一個數:現有真的說明最短 14 字)。
- `workflow-invocation-surface` 的 `SPAN_CAP`:947 支腳本裡,一個呼叫的括號最長 1115 字元,上限 20000 字元;只有括號沒閉合時才會用到。

### 遮罩的洞(`scripts/gates/browser/agent-url-registry-demo-invariant.mjs`)

- `MASK_HOLE_MAX_RATIO`:正常時洞只有入口鈕(40×40,佔 1406×639 的 0.18%),壞掉時整張被挖空(100%);門檻 0.05,在兩者之間(AI 推導)。

### npm 執行檔的壓縮檔(`scripts/lib/verified-exact-npm-runtime.mjs`)

量法:下載 `https://registry.npmjs.org/npm/-/npm-<版本>.tgz`,用 tar 清單數。

```
11.19.0  壓縮 2998121  解開 13732864  1943 項  最大一檔 151278  最長路徑 94
11.21.3  壓縮 3023371  解開 13837312  1944 項  最大一檔 151278  最長路徑 94
12.2.3   壓縮 3072353  解開 13999104  1943 項  最大一檔 151278  最長路徑 107
```

這五個上限擋的是被換成炸彈的檔案;真的檔案先經 SHA-512 比對,上限只要大於真的、又小到不吃光記憶體。各取真的兩倍以上(AI 推導):

- `MAX_COMPRESSED_BYTES`:壓縮檔實量最大 3.07 MB,上限 8 MiB。
- `MAX_UNCOMPRESSED_BYTES`:解開後實量最大 14.0 MB,上限 32 MiB。
- `MAX_FILE_BYTES`:單一檔案實量最大 0.15 MB,上限 2 MiB。
- `MAX_ARCHIVE_ENTRIES`:項數實量最多 1944,上限 5000 項。
- `MAX_ARCHIVE_PATH_BYTES`:路徑實量最長 107 位元組,上限 256 位元組。

### 提醒的提前量

- `check-tar-upstream` 的 `EXPIRY_WARNING_DAYS`:上游檢查排在每週一(`.github/workflows/packaging-canary.yml` 的 cron),提前 7 天才保證到期前至少跑到一次(AI 推導)。
- `exemption-expiry` 的 `DUE_SOON_DAYS`:豁免在每月一次的治理健檢看(governance-health 技能:上次執行超過 30 天就提醒),提前 30 天才保證到期前至少看到一次(AI 推導);只提醒、不紅。
- **「應該關掉」等多久(EXPECTED_CHANGE_CAP_MS)**:逐次記下「等這一層關掉」花的時間,overlay-nested-dismiss 整支正常量測 44 次、當時機器負載 40(4 核):44 次都關掉,最慢 18 毫秒。上限取 3000 毫秒,是最慢那次的一百六十倍以上;拉到十秒時,同一支的對照組跑 9 分鐘還沒完(每次「沒關掉」都要等滿)。

### 第三批(2026-12-22,同一個環境)

每一條先寫讀到或量到的數,再寫取值;取值沒有別的依據的,標「AI 推導」。

瀏覽器閘的顏色與幾何:

- `datepicker-range` 的 `FRAME_TOLERANCE`:淺色下一般框色疊在白底上是 rgb(217,217,217),與白底差 38;容差 12 在同色(差 0)與白底(差 38)之間(位置是 AI 推導)。
- `datepicker-range` 的 `FILL_TOLERANCE`:淺藍底 rgb(227,241,255) 與白底差 28、淺紅底差 26;容差 5 的兩倍仍分得開(位置是 AI 推導)。
- `datepicker-range` 的 `LINE_TOLERANCE`:主色、錯誤色與一般框色最少差 217,與白底差 255;線的邊緣會反鋸齒,容差 40 仍遠小於 217(位置是 AI 推導)。
- `datepicker-range` 的 `OTHER_MAX`:另一顆沒有焦點框時,框帶像素相符比例實量 64 筆全是 0;有框時要達到同檔的 COVERAGE。上限 0.2(位置是 AI 推導)。
- `header-tabs-slot` 的 `SAME_COLOR_TOLERANCE`:底線上下兩列同色時實量差 0(16 筆),被灰線蓋到時差 22;容差 6 在兩者之間(位置是 AI 推導)。
- `header-tabs-slot` 的 `MIN_DIVIDER_CONTRAST`:灰線與背景實量差 23,分不出來時差 0;下限 6 在兩者之間(位置是 AI 推導)。
- `data-table-range-hover` 的 `PIN_TOLERANCE`:8-bit 色版四捨五入最多差 1,差到 2 就是真的變色。
- `data-table-range-hover` 的 `HOVER_VISIBLE_MIN`:淺色滑過底 rgb(250,250,250) 與白底差 5,取整誤差最多 1;下限 3 在兩者之間(位置是 AI 推導)。
- `people-picker` 的 `GEOMETRY_TOL_PX`:兩種寫法的位置與尺寸實量 24 筆全部差 0,對照組差 4px;容差 0.01 只吸收浮點誤差。
- `data-table-row-estimate` 的 `ROW_ESTIMATE_MIN_RENDERED_ROWS`:實量畫出 16–33 列;至少 3 列,才同時有「同高」與「一列接一列」可比。
- `data-table-row-estimate` 的 `ROW_ESTIMATE_MIN_ROWS_PER_RENDERED`:大量資料那則 10000 列、畫出 33 列,約 300 倍;下限 20 倍(位置是 AI 推導)。
- `data-table-row-estimate` 的 `HUG_INROW_TOLERANCE_PX`:正常時實量最多差 0.47px,對照組差到 3px;容差 2px 在兩者之間。
- `data-table-row-estimate` 的 `HUG_TALL_MIN_PX`:跟內容長的列實量比標準列高 21–51px,對照組的 3px 要判成不是;下限 4px 在兩者之間。
- `tag-overflow-room` 的 `MIN_FRAMES`:觀測窗實量取樣到 11–22 格,取樣器沒掛上是 0 格;下限 5 格(位置是 AI 推導)。
- `overflow-reveal` 的 `CLAMP_MARGIN_PX`:要大於置中的容許值 2px,「沒捲」才不會判成「捲對了」;取它的 4 倍 = 8px(倍數是 AI 推導)。
- `overflow-reveal` 的 `PICK_STABILITY_PX`:改寬度的結果容許差 1px,邊界要留得比它大,取下一個整數 2px。
- `overflow-reveal` 的 `USER_SCROLL_MIN_PX`:滾輪與箭頭實量捲開 150–261px,沒捲是 0;下限 24px(位置是 AI 推導)。
- `overflow-reveal` 的 `RESIZE_MIN_DELTA_PX`:寬度沒生效時差 0,生效時容許差 1px;至少變 16px 才算真的變了(位置是 AI 推導)。
- `agent-logo-continuity` 的 `STEP_CAP_FRAMES`:注入 120 毫秒卡頓時兩次取樣相隔 116.7 毫秒,約 7 格;曲線段超過 3 格(約 50 毫秒)就當成看不到(位置是 AI 推導)。
- `switch-thumb-ring` 的 `TOLERANCE`:同色實量差 0–1,不同的顏色實量最少差 17(92 筆);容差 8 在兩者之間(位置是 AI 推導)。
- `layout-body-edges` 的 `TRIGGER_CAP`:2026-11-17 全掃,一則最多 11 個觸發點;上限 16 個,超過就報儀器失效,不會默默少量(倍數是 AI 推導)。
- `layout-body-edges` 的 `CLICK_CAP`:掃到 300 則(全部 1208 則的四分之一,沒有掃完)時一則最多 65 個;上限 160 個,超過就報儀器失效,不會默默少量(倍數是 AI 推導)。

等待與重試:

- `sidebar-standalone-collapse` 的 `TAB_PERSIST_MS`:要大於元件判定聚焦捲動結束的 150 毫秒,也要大於對照組在 300 毫秒補派的那一次捲動,才看得到它又被關掉(修之前聚焦後約 15 毫秒就關);取 600 毫秒,是後者的兩倍(數字讀自程式,位置是 AI 推導)。
- `ds-source-harness` 的 `WAIT_CAP_MS`:等版面靜止實量 772 次,中位數 161 毫秒、最慢 307 毫秒(機器負載 20 以上,4 核);上限取 10000 毫秒。等到就往下走,所以不會變慢(倍數是 AI 推導)。
- `story-demo-focus` 的 `SETTLED_TIMEOUT_MS`:打開並等到靜止實量 1208 則,最慢 10.7 秒(機器負載 20 以上);上限 60000 毫秒(倍數是 AI 推導)。
- `launch-browser` 的 `PENDING_TIMER_HORIZON_MS`:元件的滑過延遲最長 700 毫秒,不該等的計時器最短 2500 毫秒(檔案檢視器閒置收工具列);門檻 2000 毫秒在兩者之間(位置是 AI 推導)。
- `hover-latency-policy` 的 `STREAM_STALL_MS`:CI 實測,正常那幾輪送幀間隔最長 355 毫秒,停頓那幾輪最短 1231 毫秒;門檻 500 毫秒在兩者之間(數字讀自程式註解 2026-09-20 / 09-23 的紀錄,沒有重量)。
- `scroll-perception-budget` 的 `PER_ATTEMPT_MS`:CI 實測每次約 38 秒,最慢 41 秒;每次預算取 60000 毫秒,約 1.5 倍(數字讀自程式註解,沒有重量)。
- `verified-exact-npm-runtime` 的 `NPM_RUNTIME_DOWNLOAD_RETRY_LIMIT`:npm 自己的 `fetch-retries` 預設重試 2 次,連第一次一共 3 次,照它(查法:`npm help config`)。
- `agent-logo-continuity` 的 `SHAPE_CAP_FRAMES`:2026-12-26 平常速度、沒有掉格的三趟,同一段正常動畫隔 1 格取樣形狀最大差 26.7,隔 2 格 52.5,隔 3 格 77.5;所以形狀超過 60 只在相隔 2 格以內判得準(隔 3 格正常動畫最大 77.5)。
- `agent-logo-continuity` 的 `HOLE_MAX`:同一批量測,正常動畫隔 2 格以內最大 52.5,上限取 60(位置是 AI 推導)。值沿用原本寫在判定式裡的那個數。
- `agent-logo-continuity` 的 `MAX_ATTEMPTS`:2026-12-26 本機把處理器減速 6 倍,6 趟有 2 趟留下盲區;照這個比例,連 5 趟都有盲區大約千分之四,取 5 趟(位置是 AI 推導)。減速 9 倍時 8 次裡有 1 次 5 趟都有盲區,那一次照樣報沒量到。
- `verified-exact-npm-runtime` 的 `GOVERNANCE_ROUTED_FETCH_MAX_REDIRECTS`:GitHub 的 release 檔轉一次就到下載主機;上限 5 次(位置是 AI 推導)。
- `browser-gate-limits` 的 `MAX_INSTRUMENT_FAILURES`:每支最多等 30 秒,25 支約 12.5 分,在 CI job 最短的 15 分上限之內;再多就來不及印出名單。
- `gate-meta-test-inventory` 的 `GATE_META_LANE_OUTER_RESERVE_MS`:外層多留 60000 毫秒,跟同一套件的 +60 秒規則同一個值,只要求比 runner 自己的判定晚到(多留多少是 AI 推導)。
- `canonical-sync-transaction` 的 `ABANDONED_UNPROVABLE_OWNER_MS`:重新產生一次實測 43–94 秒,舊紀錄最長 8 分;30 分鐘才算被丟下,是舊紀錄的 3 倍以上(倍數是 AI 推導)。
- `storybook-static-snapshot` 的 `STALE_SNAPSHOT_AGE_MS`:GitHub Actions 一個 job 最長 6 小時,超過這個年紀的快照不可能還有人在用。
- `proxy-route-parity-probe` 的 `AUDIT_TIMEOUT_MS`:同一支簽章稽核實量 7 秒;上限 10 分鐘,只防卡死(倍數是 AI 推導)。

大小上限(只防讀進不該讀的東西,不是預算):

- `verified-exact-npm-runtime` 的 `GOVERNANCE_ROUTED_FETCH_MAX_BYTES`:會下載的最大一個套件是設計系統自己,打包後實量 11.6 MB;上限 64 MiB(倍數是 AI 推導)。
- `provider-hook-output-transport` 的 `SHELL_LEX_MAX_BYTES`:一次工作階段的 304 個指令,最長 12080 位元組;上限 64 KiB(倍數是 AI 推導)。
- `launch-browser` 的 `DEMO_IMAGE_MAX_EDGE`:真站最大收到 5000,範例裡寫得出來的最大一張是 1920;本機最多合成 4000,超過就走真站,不影響判定(位置是 AI 推導)。
- `run-deterministic-deep-audit` 的 `MAX_COMMAND_OUTPUT_BYTES`:輸出最多的指令是建範例站,實量 142 KB;上限 128 MiB,超過就中止並報錯(倍數是 AI 推導)。

不是量出來的:

- `story-helper-duplication` 的 `MIN_LINES`:`story-rules.md`「範例小工具只有一個住所」寫「六行以上」,就是 6 行。
- `node-version-ssot` 的 `MAX_SETUP_SCRIPT_COMMANDS`:雲端環境設定貼上的那段,最短可行就是 1 行(交給受管的安裝腳本),所以上限也是它。
- `check-codex-freshness` 的 `MAX_FUTURE_SKEW_MS`:兩台機器的時鐘誤差照 Kerberos 的慣例允許 5 分鐘(RFC 4120:「allowable clock skew (e.g., 5 minutes)」)。

### 最後 19 個(2026-12-22 量,本機 4 核)

18 個補上依據,1 個拿掉,凍結名單清空。

- `run-gate-meta-tests` 的 `KILL_GRACE_MS`:跑到一半送結束訊號,到整棵行程樹(含 Chromium)真的不見,實量 10 次最慢 245 毫秒;等 2000 毫秒才硬砍,約 8 倍(倍數是 AI 推導)。
- `run-gate-meta-tests` 的 `STRAGGLER_REAP_MS`:領頭行程先死、同群組剩下的行程收到結束訊號後,實量 4 次最慢 10 毫秒就不見;等 100 毫秒才硬砍,是它的 10 倍(倍數是 AI 推導)。
- `verify-fresh-consumer-from-packed-release` 的 `PROPAGATION_INTERVAL_MS`:npm 對套件頁的回應寫著快取 300 秒(`cache-control: public, max-age=300`,2026-12-22 讀到),更密地問多半拿到同一份;取它的十分之一 = 30000 毫秒,最多晚半分鐘發現(比例是 AI 推導)。
- `scroll-perception-budget` 的 `RETRY_BACKOFF_STEP_MS`:CI 紀錄裡截圖串流停頓最長 1461 毫秒(2026-09-20);第一次重跑前等 1500 毫秒,剛好讓那麼長的停頓過去(數字讀自程式註解,位置是 AI 推導)。
- `scroll-perception-budget` 的 `EXTENSION_COOLDOWN_MS`:前一輪五次之間已經等過 1.5 + 3 + 4.5 + 6 = 15 秒還是全作廢,再等同樣久沒有新意;取兩倍 = 30000 毫秒(倍數是 AI 推導,還沒有「冷卻後就好了」的紀錄可以對)。
- `verified-exact-npm-runtime` 的 `NPM_RUNTIME_DOWNLOAD_BACKOFF_MS`:向 npm 問一次實量 20 次,中位數 52 毫秒、最慢 132 毫秒;第一次重試前等 2000 毫秒,約 15 倍,不會撞在同一個瞬斷裡。npm 自己等 10 秒,這裡取短,兩次重試一共只多 6 秒(位置是 AI 推導)。
- `gate-meta-test-inventory` 的 `GATE_META_LANE_CLEANUP_RESERVE_MS`:移除一份快照(748 MB、約 45000 個檔)實量 2 次,最慢 6.7 秒;保留 120000 毫秒,約 18 倍(倍數是 AI 推導)。
- `release-self-audit` 的 `MAX_RECORD_BYTES`:五份清單都塞滿 200 筆、每筆都取最長的樣子,算出來一份 453 KB;上限 1 MiB(1024 × 1024),約 2.3 倍(倍數是 AI 推導)。
- `npm-registry-mirror` 的 `MAX_CONFIG_BYTES`:每個欄位都填的設定檔是 306 位元組;上限 16 KiB(16 × 1024),放得下很長的網址(倍數是 AI 推導)。
- `npm-registry-mirror` 的 `MAX_USER_NPMRC_BYTES`:把 npm 每一項設定都寫出來(`npm config ls -l`)是 3888 位元組;上限 256 KiB(256 × 1024),約 67 倍(倍數是 AI 推導)。
- `waived-self-review` 的 `MAX_INPUT_BYTES`:涵蓋全部 26 個判讀面向與 72 個元件的一份審查檔(每則一句話)是 21 KB;上限 16 MiB(16 × 1024 × 1024),平均每則可以寫到約 170 KB(倍數是 AI 推導)。
- `fast-scroll-gate-policy` 的 `MAX_EXTRA_ROUNDS`:快的那一群一趟最慢 11 秒,一輪量兩份建置 = 22 秒,整個 job 的加量預算 60 秒放得下 2 輪(數字讀自程式註解的 CI 紀錄,沒有重量)。
- `fast-scroll-gate-policy` 的 `MIN_PRESENTED_FRAMES`:正常實量 18 趟,最少 17 張(滑鼠滾輪),拖曳 43 張以上;截圖串流停擺的那一趟只有 9 張(CI,2026-09-21);下限 10 張在兩者之間(位置是 AI 推導)。
- `fast-scroll-gate-policy` 的 `MIN_SCROLL_COVERAGE`:正常實量 18 趟全部捲滿 100%(6000 或 18000px 一格不少),沒捲到是 0;下限取 0.8,容許收尾少幾格(位置是 AI 推導)。
- `hover-latency-policy` 的 `MIN_USABLE_SAMPLES`:CI 一輪最少取樣 8 次,可用的要過半,中位數才代表這一輪:8 次的過半是 5 次。正常實量每一輪都全部可用(門檻取「過半」是 AI 推導)。
- `check-codex-freshness` 的 `PROBE_TTL_MS`:檔位由伺服器決定,多半跟著新版一起變;穩定版的發布間隔中位數 43 小時(226 個版本),探測結果過 24 小時就要重測,比一次發布間隔短(位置是 AI 推導)。
- `hook-fire-observability` 的 `DEFAULT_LIVE_TOLERANCE_MS`:拿提交紀錄當「有沒有在工作」的代表:3700 多個提交裡,超過 7 天的空檔只有 7 次,其餘最長 6.5 天;超過 7 天沒有紀錄就當記錄器停了。真的停工那幾次也會被當成停了,結果只是不提名退場(位置是 AI 推導)。
- `a11y-gate` 的 `A11Y_SHARD_MAX`:全掃 1077 秒,同一個 job 其餘準備 2–7 分(CI,2026-12-01 前四輪);切到 8 片時每片只掃約 135 秒,已經跟準備一樣短,再切只是重複準備(數字讀自 ci.yml 註解,位置是 AI 推導)。

拿掉的一個:`npm-registry-mirror` 的 `MAX_URL_LENGTH`(2048 字)。網址只來自設定檔,整個檔已經有大小上限,這一道不會多擋到東西。空值、不是字串、帶帳密、帶空白、格式不對照舊擋;把檔撐過大小上限的網址也照舊擋(測試兩面都有)。

### 行事曆詳情的標籤欄上限(2026-12-24 量,本機 4 核)

- `calendar-month-invariant` 的 `DETAIL_ROOM_MAX`:欄位名特別長的那一筆,編輯中最寬的日期加時間右邊實量剩 3 / 3 / 0 / 0(中 / 英 / 日 / 德),再留 1 給取整數,最多剩 4px(位置是 AI 推導)。剩 3 是因為上限照最寬的數字算,量測用的那兩個時間(12:00、10:44)都含比較窄的「1」。上限縮到 80 會剩 40,縮到 70 會剩 24。

### 依內容寬的多人欄位跟 0.1.0-beta.167 比凸出(2026-12-26 量,本機 4 核)

- `people-picker-sole-person-parity-invariant` 的 `HUG_OUT_TOL_PX`:294 格的凸出都先取整數再跟基準比,兩邊各差不到半個像素,取整數後就可能差 1,所以容許多 1px(AI 推導)。修前的錯是頭像整顆不見(完整看得到的少 1 顆以上),不靠這個寬容度判。

### 浮層蓋錨點那支一趟的上限(2026-12-26 量,本機 4 核)

- `overlay-cover-anchor-invariant` 的 `RUN_CAP_MS`:一趟平常實量 285 次最慢 23.5 秒;等 60000 毫秒還沒結束就當頁面卡死,約 2.5 倍(倍數是 AI 推導)。
- 2026-12-27 一趟拆成六站分給不同瀏覽器走,上限管的是一站或三分之一趟(比整趟短),60000 毫秒沒有動;原本「先跑那一趟的 3 倍」在一趟長到 42 秒之後恆大於 60000,已拿掉。

### 標準圖比對:最大一塊相連的差異(2026-12-28 量,本機用 CI 那套字型)

三個值都在 `scripts/lib/visual-audit-exit-policy.mjs`,判法是 `largestDiffBlock`。

- `PIXEL_DIFF_BLOCK_BUDGET`:好的一側是 0 點(165 張標準圖,畫面沒改時分兩次拍,逐點相同);壞的一側是 47 點(元件真的有改、該換新的 63 張裡,最大一塊最小的那張)。取在兩側之間:超過 16 個點就紅(位置是 AI 推導)。
- `BLOCK_COLOR_THRESHOLD`:白底上的灰要差幾階才算不同,pixelmatch 門檻 0.1 是 27 階、0.03 是 8 階、0.015 是 4 階。最淺的滑過底色 #fafafa 跟白差 5 階,要看得到它,取 0.015。
- `BLOCK_CELL_PX`:一行字的筆畫彼此不相連,把畫面切成邊長 8px 的格子,相鄰格子裡的差異算同一塊(值是 AI 推導)。同一批 63 張改用 1 / 2 / 4 / 8 / 16 各算一次,全部都紅、沒有一張結論不同,所以這個值不決定今天的紅綠,只影響報出來的塊有多大。

### 捲到一半卡住主執行緒,至少拍到幾張才能說「沒有動」(2026-12-29 量,本機 4 核)

`scripts/lib/held-scroll.mjs` 的 `MIN_SHOTS`,捲軸把手與浮層捲動兩支檢查共用,卡住 600 毫秒。

- 拍不到的一側:還沒捲就卡住是 0 張;舊量法每張畫面晚 300、700 毫秒才回「收到」是 4、3 張。
- 拍得到的一側:現在的量法平常 31 到 35 張,12 支程式塞滿 CPU 時最少 28 張(兩支合計 150 次以上)。
- 取在兩側之間:不到 10 張就當成沒看到(位置是 AI 推導)。這個值 2026-12-28 就在用,當時沒有寫下理由,兩側是事後補量的。
