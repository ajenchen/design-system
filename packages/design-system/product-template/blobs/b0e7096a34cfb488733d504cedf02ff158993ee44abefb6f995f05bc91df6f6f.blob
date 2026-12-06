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
- 金鑰怎麼拿：見 `environment.md` 表格「需要金鑰」那一列（規則只寫在那裡）。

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

配樂和音效由**故事檔的 `sound`** 決定（`video/src/story/<片名>.story.ts`；欄位見 `src/core/story.ts`）。`node scripts/cues.cjs out/cues.json` 匯出 cue 時，把它寫成 `out/sound.json`，`score.py` 預設讀 cue 清單旁邊的這一份（也可以 `--sound <檔>` 指定）。

- `sound.sfx`：mark 或 cue 名稱 → 音效。音效有 `audio_cut2.py` 的 `notif`、`rush`、`click`、`key`、`send`、`ask`、`answered`、`created`、`glow`、`suck`、`bannerIn`……，加上 `score.py` 的 `whoosh`、`sendPerson`、`dueSet`、`impact`。沒列的 mark 不出聲。
- `sound.music.key`：整首配樂移到哪個調（`'D'` 照原譜）。
- `sound.music.sections`：依序列出每一段，每段從剪輯裡的一個 cue 開始（`'start'` 是 0 秒）：

| 段 | 欄位 | 聽起來 |
|---|---|---|
| `tension` | `from` `to` `heavyFrom` | 小調的倒數脈動，越來越緊；`heavyFrom` 之後拍子加重、時鐘變十六分音符 |
| `pile` | `from` `to` | 越疊越滿的噪音（事情堆起來） |
| `sink` | `from` `to` | 低音往下沉，接近無聲 |
| `turn` | `at` | 靜默之後亮起來的大調 |
| `groove` | `from` `to` | 解脫段的輕快節奏；發現（`brk`…`unbrk`）留一口氣，章節字卡（`word`…`wordEnd`）安靜 |
| `cards` | `at` | 每張章節字卡一個重音：`at` 之前暗、之後亮 |
| `swell` | `from` `to` | 回顧段堆高到片尾 |
| `end` | `at` | 片尾的和弦，響到片子結束 |

- 剪輯裡找不到某段的 cue，那一段會跳過並印出名稱，其他段照常產生。
- 鏡頭切在 120 BPM 拍點上的快剪，改用 `audio_cut2.py`，拍點表寫在 `sound.music.beats`（以拍數計；沒寫的沿用預設）。
- `audio.py` 是樂器、濾波器和殘響的程式庫。

換新故事時：
1. 在故事檔寫 `sound`：每一段的情緒、從哪個 cue 開始，每個 mark 配什麼音效。段的種類不夠用時，在 `score.py` 加一種段（樂器沿用 `audio.py`），並用範例故事證明原本的配樂逐取樣不變。
2. **2026-12-04 之前做好、故事還寫在 `Film.tsx` 裡的片**（引擎和故事分開之前），重算配樂時沒有 `sound.json`，`score.py` 會停下來說明。把 `src/story/example.story.ts` 的 `sound` 照抄成 JSON，`sfx` 改成那支片實際的 mark 名稱，用 `--sound <檔>` 給它；段落和調性照範例的，就是改之前內建的那一套。
3. 驗證（2026-12-04，把配樂改成讀故事的那一次）：範例故事重算 cue 清單和 `sound.json`，`score.py` 和 `audio_cut2.py` 產生的 WAV 跟改之前逐位元組相同；對照組：`key` 改成 `'E'`，WAV 就不同。

**配樂的結構要跟著故事走**：痛點段緊繃、轉折時先靜一下再亮起來、解脫段輕快、回顧段堆高、Logo 收尾。程式生成的配樂不需要授權。如果負責人想要真正授權的曲子，那是預算和授權的決定，要問他。

## 混音

```
node -e "const fs=require('fs');fs.writeFileSync('out/cues_novo.json',JSON.stringify(JSON.parse(fs.readFileSync('out/cues.json','utf8')).filter(c=>c.k!=='vo'),null,1))"   # 從 cues.json 濾掉 vo cue
python3 scripts/score.py out/cues_novo.json <秒數> out/bed.wav       # 配樂讀的是不含 vo cue 的 cue 清單
python3 scripts/mix_vo.py out/cues.json out/bed.wav vo out/mix.wav
```

- 旁白先濾掉低頻，並把音量拉到固定的語音 RMS。
- 有人聲的時候，配樂壓低大約 9 dB，前後都有平滑的過渡。
- 最後做兩段式 loudnorm，到 -14 LUFS、-1 dBTP。
- 檢查：任何兩句旁白之間都要至少留 0.15 秒，最後一句要在片尾前結束。不符合時腳本會直接停下來（assert）。
