# 驗收

先跑自動檢查，再做人工自審，最後才給負責人看。負責人的時間最貴，負責人抓到的每一個問題都代表前兩層漏了。

## 1. 自動檢查（會擋交付）

| 什麼時候 | 指令 | 擋下什麼 |
|---|---|---|
| 每個 take 拍完 | `python3 scripts/filmcheck.py events cap/out/<take>` | 產品自己的瞬變、捲動跳動、閃爍、單格雜訊 |
| 每個 take 拍完 | `python3 scripts/filmcheck.py cadence cap/out/<take>` | 游標、轉圈、影片動得不規律 |
| 每個 take 拍完，全部拍完再跑一次 | `python3 scripts/filmcheck.py layout cap/out` | 產品的版面錯。exit 2 = 有沒檢查到的時刻，不能當成通過 |
| 每次改鏡頭 | `node scripts/lint.cjs --jumps out/jumps.json`，再跑 `python3 scripts/filmcheck.py jumps out/jumps.json cap/out` | 鏡頭太快、卡頓、殘影、播放太快或跳格、淡入淡出太短或太長（每條規則見 edit.md「camlint」） |
| 混音 | `mix_vo.py` 內建 | 旁白重疊、間隔不足 0.15 秒、最後一句超出片尾 |
| 修一段之後 | `bash scripts/clip.sh <開始> <結束> out/clip.mp4`，再對它跑 `motioncheck.py` 和 `filmcheck.py events` | 只看改到的那一段 |
| 交付前 | `python3 scripts/filmcheck.py video out/film.mp4 --cues out/cues.json` | 見下表 |
| 交付前，每個移動較多的段落 | `python3 scripts/motioncheck.py out/film.mp4 <開始秒> <長度> [x0 x1]` | STOP-AND-GO：逐格看，真的停頓就修，誤報見下方「工具看不到的」。每格移動峰值盡量低於 25px |
| 修改後 | `python3 scripts/filmcheck.py regress old.mp4 new.mp4 --allow 28-32` | 改到沒被要求改的地方 |

前三支查出的問題，處理方式見 capture.md 第 4–5 節。改了工具或引擎的程式，另外照 edit.md「改引擎：golden test」驗。

`filmcheck video` 會檢查：

| 檢查 | 通過條件 |
|---|---|
| format | 1920×1080、60fps、yuv420p。輸出是別的尺寸時加 `--size`，例如 `--size 1080x1920` |
| snaps、flicker | 單格突跳 = 0（負責人：「畫面突然突兀地變了一下」）；某個區域在幾格之內變了又變回來 = 0 |
| black frames | 沒有黑畫面。片頭片尾刻意全黑時用 `--allow-black` |
| loudness | -14 ± 1 LUFS，true peak ≤ -1 dBTP |
| subtitle track | 有字幕軌（負責人：「旁白文字可以很容易開關嗎」）。沒有旁白的片加 `--no-subs-ok` |
| subtitles follow narration | 每句旁白開始後 0.25 秒內都有字幕，字幕之間沒有重疊 |
| cadence、fast motion（警告） | 逐個回去看那個區域，確認是刻意的，不是拍壞或剪壞 |

**工具看不到的**，要靠下面的人工自審：
- `motioncheck.py` 只量垂直方向，鏡頭移動很慢、正在淡入淡出、很多元素各自在動時，會誤報 STOP-AND-GO。鏡頭有沒有停頓，以 camlint 為準：camlint 沒報，逐格看也沒有停頓，就是誤報。
- `cadence` 看不出「速度穩定但不對」，也抓不到 1 倍速試拍（PROBE）時照真實時間閃的游標。它的門檻只用合成的影格定過，還沒用真的成片校準。
- camlint 的 live animation 規則只認得 take 的 meta.json 有 `live` 的；2026-12 之前拍的要重拍才有。
- 版面體檢看不到 iframe 和 closed shadow root 裡的字、CSS 背景圖、畫在 canvas 上的字，也看不出「沒溢出但很擠」和「取景切掉一半」。它的門檻（0.5px）也還沒用真的產品畫面校準；被判成 error 卻是刻意的設計，寫進 `notes/`，不改門檻。
- 數字通過不等於看起來順，也量不出好不好看、看不看得懂。

## 2. 人工自審（交給負責人之前，自己做完）

1. **每個鏡頭出三張定格**：開頭、中間、結尾，排成大圖，逐張對照 quality-bar 的「擷取乾淨度」「取景」「視覺語言」。
2. **每個轉場和每次捲動**：用 10fps 抽一排畫面，確認移動連續、沒有「動→停→再動」、沒有兩段文字疊在一起。
3. **素材審查表**：把每個主角元件以實際播放的大小排在一起。不看旁白，看得懂這是什麼嗎？清晰嗎？取景有沒有切到東西？
4. **持續動畫**：轉圈、光掃文字、閃爍的游標出現的段落，連續看 10 格，每格的變化量要一樣；游標要亮半秒、暗半秒。
5. **旁白有沒有唸錯**：照 sound.md「錄音」把旁白轉成文字跟旁白稿比，抓出聽起來像別的字的地方。沒有轉文字的工具，就列進第 3 節請負責人聽，並寫明這一項還沒查。
6. **名稱**：在旁白稿、字幕、畫面上的字裡，用 grep 找簡報列出的錯誤寫法。
7. **冷讀**（可選，很便宜）：找一個不知道前情的人或 AI，只給定格大圖和旁白稿，請它用三句話說出主角的痛點、轉折、產品的角色。它說錯的地方，觀眾也會看不懂。

## 3. 一定要負責人判斷的事

- 故事有沒有打中人心，痛點對不對；tagline。
- 整體的質感、是不是「世界級」，有沒有「硬要」的地方；品牌是否一致。
- 聲音和配樂的情緒、要選哪個聲音；旁白聽起來有沒有像別的字（閉上眼睛只用聽的，聽一遍整支片）。

## 4. 鎖定認可的部分

- `approved/` 只放負責人說好的版本：把它的 `film.mp4` 存成 `approved/film.mp4`，每個鏡頭的定格也存進去。看過但還沒說好的不放。
- 之後每次修改都跑一次 `regress`，結果放進交付說明。怎麼判讀見 feedback.md 第 4 節。
