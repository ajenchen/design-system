# 聲音：旁白、字幕、配樂、混音

## 旁白和字幕只有一份文字來源：`narration.json`

放在工作資料夾的最上層，拍完之後跟著片子的文字原始碼放進 `docs/film/<片名>/`。每一句一筆（例：內建範例故事的第一句；產品已經認可的成片，在它的 `docs/film/<片名>/narration.json` 有完整的一份）：

```json
{"id": "H1", "say": "上線倒數二十一天。", "sub": "上線倒數 21 天。", "rate": "+0%"}
```

- `say`：要唸的文字。數字寫成唸法，例如「二十一」。
- `sub`：字幕文字，可以省略。需要換行（寫 `\n`），或寫法跟唸法不同時（例如「21」）才寫。
- `rate`：語速，可以省略，預設 `+0%`。

TTS、字幕和混音都讀這一份。要改一句話，只改這裡，然後重新產生那一句的聲音和字幕。

為什麼只能有一份：上一支片的旁白改過三輪，文字分散在四個檔案裡，很容易改了旁白卻忘了改字幕。

## 旁白服務

| 選項 | 品質 | 適合 | 需要什麼 |
|---|---|---|---|
| edge-tts（`scripts/tts.py`，zh-TW-HsiaoChenNeural 等） | 清楚，但聽得出是機器 | **目前的預設**。影片只在內部觀看；這是非官方用法，所以要對外公開時，先問負責人要不要換成正式的服務 | 免費；需要 `edge-tts==7.4.1`，雲端要信任 proxy 的 CA（tts.py 已處理） |
| Azure Speech（同一系列的聲音，官方 API） | 跟 edge-tts 同級，可以用 SSML 調整停頓和讀音 | 可以 | Azure 金鑰 |
| ElevenLabs | 最自然，情緒最好 | 可以 | ElevenLabs 金鑰 |

- **目前的決定：用免費的 edge-tts**（repo 擁有者 2026-11-30：「旁白先用免費的就好」，並說明影片都只在內部觀看）。交付時不必特別註明。要換成付費服務，由他另外決定。各產品 repo 的觀眾和旁白若另有決定，寫在 `docs/film/product-facts.md`，以它為準。
- 金鑰只能透過環境的 credential 設定提供（`request_credential`），絕不請他把金鑰貼在對話裡。他在這個 session 拒絕過，就不要再要。

**錄音**：
```
python3 scripts/tts.py narration.json vo zh-TW-HsiaoChenNeural          # 只錄有改過的句子，沒變的會跳過
python3 scripts/tts.py narration.json vo zh-TW-HsiaoChenNeural R2 E2    # 指定只重錄這幾句；id 打錯會直接停下來
```
每一句會輸出一個去掉頭尾靜音的 48 kHz wav，`mix_vo.py` 和 `srt.py` 都讀它。這個工具在 2026-11-30 實測過：重錄出來的長度和原本那支片的完全一樣，例如 R2 0.9576 秒、E2 3.1754 秒。

**試音**：決定聲音之前，用同樣兩句話（一句痛點、一句 tagline），各產生 2–3 個聲音，排成一個檔案給負責人選。這比整支片配完才換聲音便宜得多。

## 寫稿規則（摘要，完整版在 story.md）

- 講情緒和後果，不講點擊步驟。
- 每秒大約 4–5 個字，句子之間至少留 0.15 秒（`mix_vo.py` 會檢查）。
- 避開破音字和同音異義字（例：「縫」聽起來像「墳」）。產生聲音之後，**閉上眼睛只用聽的**，逐句確認。
- 產品名稱照官方寫法；TTS 唸錯的詞，就改寫法（例如改成空格分開，或用 SSML 指定讀音）。

## 字幕

```
python3 scripts/srt.py out/cues.json narration.json vo out/film.srt
bash scripts/mux.sh out/r out/mix.wav out/film.mp4 out/film.srt
```

- 字幕的時間點，來自剪輯匯出的 cue 和每一句實際的音檔長度，所以和混音永遠對得上。
- 每句字幕顯示到那句唸完後 0.25 秒。如果這樣會跟下一句重疊，就在下一句出現的那一刻結束，畫面上不會同時有兩句。沒有重疊時一律不動：硬要空出間隔，會在兩句之間閃出一格空白。
- 換行和寫法，照 `narration.json` 的 `sub`。
- 剪輯裡用到的旁白 id，如果在 `narration.json` 找不到，會直接停下來，不會產生少一句的字幕。
- 字幕做成可開關的軌道（`mov_text`），預設不顯示，畫面上不燒字。
- `scripts/mux.sh` 加字幕時**不用** `-shortest`。否則字幕軌比畫面短時，整支片會被截短。

## 配樂

目前的狀態，要老實說：`score.py` 寫死了範例故事的結構。
- 調性：痛點段 D 小調，轉折之後 D 大調。
- 會讀的 cue：`buryStart`、`sink`、`buryEnd`、`reveal`、`collageClose`、`logo`、`word`／`wordEnd`、`brk`／`unbrk`。
- mark 對應音效的名單：`roomOpen`、`openTask`、`dueSet`……
- `audio.py` 是樂器、濾波器和殘響的程式庫，加上第一支片的配樂；`audio_cut2.py` 提供音效和和弦。

換新故事時：
1. 如果新的剪輯還是用同樣的鏡頭種類，`score.py` 直接可以用，只要改 mark 對應音效的名單（`keep` 和下面的 `if k in (...)`）。
2. 如果結構不同，就照目標介面改寫：故事檔裡的 `sound.music.sections` 標出每一段的情緒（緊張、轉亮、輕快、收尾），`sound.sfx` 標出每個 mark 配什麼音效。把 score.py 改成依這兩者來編排，樂器沿用 `audio.py`。改完之後，用舊故事的 cue 產生 wav，跟改之前**逐位元比對**，確認相同。

**配樂的結構要跟著故事走**：痛點段緊繃、轉折時先靜一下再亮起來、解脫段輕快、回顧段堆高、Logo 收尾。程式生成的配樂不需要授權。如果負責人想要真正授權的曲子，那是預算和授權的決定，要問他。

## 混音

```
python3 scripts/score.py out/cues_novo.json <秒數> out/bed.wav       # 配樂讀的是不含 vo cue 的 cue 清單
python3 scripts/mix_vo.py out/cues.json out/bed.wav vo out/mix.wav
```

- 旁白先濾掉低頻，並把音量拉到固定的語音 RMS。
- 有人聲的時候，配樂壓低大約 9 dB，前後都有平滑的過渡。
- 最後做兩段式 loudnorm，到 -14 LUFS、-1 dBTP。
- 檢查：任何兩句旁白之間都要至少留 0.15 秒，最後一句要在片尾前結束。不符合時腳本會直接停下來（assert）。
