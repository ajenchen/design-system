> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
# 驗收

驗收分三層：先跑自動檢查，再做人工自審，最後才給負責人看。順序不能顛倒，因為負責人的時間最貴，而他抓到的每一個問題，都代表前兩層漏了。

## 1. 自動檢查（會擋交付）

| 什麼時候 | 指令 | 擋下什麼 |
|---|---|---|
| 擷取之後 | `python3 scripts/filmcheck.py events cap/out/<take>` | 產品自己的瞬變、捲動跳動、閃爍、單格雜訊，在剪輯前就先找出來 |
| 擷取之後 | `python3 scripts/filmcheck.py layout cap/out` | 產品的版面錯：文字溢出或被截、被會裁切的容器截掉、兩段文字疊在一起、破圖、空白畫面、頁面錯誤（拍攝時在每個 mark 用 DOM 唯讀檢查；capture.md 第 5 節「版面體檢」）。照 capture.md「產品的錯」在副本修好重拍。exit 2 = 有沒檢查到的時刻，不能當成通過 |
| 擷取之後 | `python3 scripts/filmcheck.py cadence cap/out/<take>` | 產品自己會動的東西（游標、轉圈、影片、GIF）動得不規律：閃爍間隔忽長忽短或快到像在閃、轉圈每格變化量忽大忽小、動一動停幾格再動（capture.md 第 4 節） |
| 每次改鏡頭 | `node scripts/lint.cjs --jumps out/jumps.json`，再跑 `python3 scripts/filmcheck.py jumps out/jumps.json cap/out` | 平移或縮放太快、pop、卡頓（stop-and-go，包含 scrollFx 加上鏡頭）、殘影（沒有 split 的捲動）、播放太快、該是 1 倍速卻跳格或重複、插值途中被推出邊界、太短或太長的淡入淡出；轉圈、影片、閃爍的游標在畫面上時被剪輯停住、倒退、跳格、快轉、放進 scrollFx 捲動區（live animation，見 edit.md） |
| 改擷取工具（`capture.cjs`）後 | `bash scripts/tests/self_clocked.sh <暫存資料夾>`（要 Chromium、numpy、Pillow；影片部分要 ffmpeg） | 自己有時鐘的動畫沒鎖住：測試頁的游標、轉圈、rAF、平滑捲動、影片、iframe、shadow root 逐格量；關掉鎖定的對照組必須量出問題；拿掉一道鎖（rAF）的突變版必須在同一條規則上紅（量具自己會紅的證明）。版面體檢：測試頁先只放刻意的設計（不准報 error），再放進每一種錯（每一種都要被點名）；同一個 take 體檢開、關各拍兩次，每一格都有一份開著拍的與一份關著拍的逐位元組相同（體檢只讀不寫；拍攝自己偶爾有一格重現不了，四份最多一格不全相同），會寫畫面的突變版必須從第一個 mark 起與兩份關著拍的都不同。設計系統 repo 的 CI 每個 PR 都跑（`verify-browser-film`，連同下面幾支工具自測） |
| 混音 | `mix_vo.py` 內建 | 旁白重疊、間隔不足 0.15 秒、最後一句超出片尾 |
| 修一段之後 | `bash scripts/clip.sh <開始> <結束> out/clip.mp4`，再對它跑 `motioncheck` 和 `filmcheck events` | 只看改到的那一段，不用每改一次就算全片 |
| 交付前 | `python3 scripts/filmcheck.py video out/film.mp4 --cues out/cues.json` | 見下表 |
| 交付前，每個移動較多的段落 | `python3 scripts/motioncheck.py out/film.mp4 <開始秒> <長度> [x0 x1]` | 「卡頓」：同方向的「動→停→再動」；每格移動峰值超過約 25px。只是影片端的輔助：只量垂直方向、解析度 2px／格，所以在下面這些段落會誤報——鏡頭每格動不到 2px 時、原地淡入淡出進行中時（例：任務段的對話框淡入）、很多元素各自在動時（通知湧入）。鏡頭路徑有沒有停頓，以 camlint 直接算出來的速度為準 |
| 修改後 | `python3 scripts/filmcheck.py regress old.mp4 new.mp4 --allow 28-32` | 改到沒被要求改的地方 |
| 改引擎程式後 | `node node_modules/@qijenchen/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_story_engine.mjs <空資料夾>`（在 repo 根目錄跑），再跑 `bash scripts/tests/golden_engine.sh <old> <new>`（兩個工作夾用 the installed immutable governance checker 建，見 edit.md「遷移步驟」；在設計系統 repo 裡用 the installed immutable governance checker 一行做完） | 重構時改到畫面：前者不開瀏覽器，比範例故事的總格數、cue 清單、camlint 報告；後者用真的瀏覽器逐像素比定格。設計系統 repo 的 CI 每個 PR 都跑這兩支（`verify-browser-film`） |

`filmcheck video` 會檢查：

| 檢查 | 通過條件 | 對應的負責人回饋 |
|---|---|---|
| format | 1920×1080、60fps、yuv420p（故事的 `output` 是別的尺寸時，加 `--size`，例：9:16 用 `--size 1080x1920`） | — |
| snaps | 單格突跳 = 0（原本的 jumpcheck，門檻不變） | 「畫面突然突兀地變了一下」 |
| flicker | 某個區域在幾格之內變了又變回來 = 0 | 「這個地方一直閃動」（追蹤者選單） |
| black frames | 沒有黑畫面（片頭片尾可以用 `--allow-black` 例外） | — |
| loudness | -14 ± 1 LUFS，true peak ≤ -1 dBTP | 人聲被配樂蓋住 |
| subtitle track | 有字幕軌 | 「旁白文字可以很容易開關嗎」 |
| subtitles follow narration | 每句旁白開始後 0.25 秒內，都有字幕出現，而且字幕之間沒有重疊 | — |
| cadence（警告） | 自己會動的東西動得規律（同 `filmcheck cadence`）。還沒用實片校準，所以在成片上先列為警告 | 「轉圈的動畫, focus 時會閃爍的游標，動畫在影片中就會變得非常奇怪,看起來很像是壞掉的樣子」 |

`fast motion` 是警告：一段好幾格都比周圍快很多的動作。要逐個確認它是刻意的。`cadence` 也是警告：每一個都要回去看那個區域，確認是不是產品的動畫被拍壞或剪壞。

**這些檢查的極限，要記得**：
- 整個畫面的突跳偵測，看不到淺色畫面上的小區域變化，所以另外有逐區塊的 flicker 檢查。
- 第 24 條之前的捲動在數字上很平滑，負責人卻還是看出「卡頓」和「殘影」。現在 camlint 和 motioncheck 會檢查這兩種形狀，但數字通過，仍然不等於看起來順。
- `cadence` 的門檻目前只用合成的影格定過（`scripts/tests/test_cadence.py`），還沒用真的 take 和成片校準；真的擷取由 `scripts/tests/self_clocked.sh` 驗。它看不出「速度穩定但不對」，也抓不到 1 倍速試拍（PROBE）時照真實時間閃的游標（間隔太平均）。
- camlint 的 live animation 規則只認得 capture 記下來的東西（meta.json 的 `live`）；2026-12 之前拍的 take 沒有這個欄位，要重拍才有。
- 版面體檢只看 DOM：iframe 和 closed shadow root 裡的字、CSS 背景圖、畫在 canvas 上的字看不到；它也看不出「沒溢出但很擠」「取景切掉一半」（取景是剪輯的事）。這些靠下面的逐張看定格。判準跟設計系統的量具一樣（0.5px），還沒用真的產品 take 校準過；被判成 error 卻是刻意的設計，寫進 `notes/`，不改門檻。
- 工具量不出好不好看、看不看得懂。

## 2. 人工自審（交給負責人之前，自己做完）

1. **每個鏡頭出三張定格**：開頭、中間、結尾。排成大圖，逐張對照 quality-bar 看：
   - 半截文字或半截元件
   - hover 工具列
   - 劇透（太早露出答案）
   - 語系不一致的 placeholder
   - 怪異的時間格式
   - 被裁掉的標題或聚焦外框
   - 設計系統的 bug、產品的跑版或爆版（照 capture.md「產品的錯」在副本修好）
   - 無關的內容（例如背景裡的 emoji）
2. **每個轉場和每次捲動**：用 10fps 抽一排畫面，確認以下三點：
   - 移動是連續的，沒有縮放閃一下。
   - 沒有「動→停→再動」。
   - 沒有兩段文字疊在一起（殘影）。
3. **素材審查表**：把每個英雄元件以實際播放的大小排在一起，每一張都要答得出：
   - 不看旁白，看得懂這是什麼嗎？
   - 它是完整的元件，還是「一個色塊裡放一段話」？
   - 清晰嗎？取景有沒有切到東西？
4. **只用聽的**：閉上眼睛聽一遍整支片，抓出聽起來像別的字的地方。
5. **冷讀**（可選，很便宜）：開一個不知道前情的 subagent，只給它定格大圖和旁白稿，請它用三句話說出：主角的痛點是什麼、轉折是什麼、產品扮演什麼角色。它說錯的地方，就是觀眾也會看不懂的地方。
6. **持續動畫**：轉圈圖示、光掃文字、閃爍的游標出現的段落，連續看 10 格，每格的變化量要一樣，不能忽快忽慢；游標要亮半秒、暗半秒。`cadence` 和 camlint 的 live animation 規則會先擋明顯的，但看不出「速度穩定但不對」。
7. **名稱**：在旁白稿、字幕、畫面上的字裡，用 grep 找出產品名稱寫錯的變體（變體清單寫在簡報裡）。

## 3. 一定要負責人判斷的事

工具和自審都代替不了下面這些，所以要放在關卡上請他看：
- 故事有沒有打中人心，痛點對不對。
- 整體的質感、是不是「世界級」，有沒有「硬要」的地方。
- tagline。
- 聲音和配樂的情緒、要選哪個聲音。
- 品牌是否一致。

## 4. 鎖定認可的部分

- 負責人說好的版本，先把它的 `film.mp4` 存成 `approved/film.mp4`，並把每個鏡頭的定格存進 `approved/`。
- 之後每次修改，都跑一次 regress，結果要放進交付說明。
- 如果 regress 報出「same pictures, +0.50s later」，是因為前面的段落變長，後面整段往後移，這是正常的，要在說明裡講。
- 如果報出「changed」而且不在 `--allow` 範圍裡，就是改到不該改的地方：先修好，或者說明理由。
