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
