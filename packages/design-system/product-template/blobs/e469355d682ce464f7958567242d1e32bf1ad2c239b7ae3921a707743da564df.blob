# 聲音：旁白、字幕、配樂、混音

## 旁白和字幕只有一份文字來源：`narration.json`

放在工作資料夾的最上層，每一句一筆。旁白、字幕和混音都讀這一份，要改一句話只改這裡，再重新產生那一句。

```json
{"id": "H1", "say": "上線倒數二十一天。", "sub": "上線倒數 21 天。", "rate": "+0%"}
```

- `say`：要唸的文字。數字和容易唸錯的縮寫寫成唸法，例如「二十一」。
- `sub`：字幕文字，可以省略。需要換行（寫 `\n`），或寫法跟唸法不同時才寫。
- `rate`：語速，可以省略，預設 `+0%`。

怎麼寫稿見 story.md 第 4 節。

## 旁白服務

| 選項 | 品質 | 需要什麼 |
|---|---|---|
| edge-tts（`scripts/tts.py`，zh-TW-HsiaoChenNeural 等） | 清楚，但聽得出是機器；這是非官方用法 | 免費；`edge-tts==7.4.1` |
| Azure Speech（同一系列的聲音，官方 API） | 跟 edge-tts 同級，可以用 SSML 調整停頓和讀音 | Azure 金鑰 |
| ElevenLabs | 最自然，情緒最好 | ElevenLabs 金鑰 |

- **目前的決定：用免費的 edge-tts**（repo 擁有者 2026-11-30：「旁白先用免費的就好」，並說明影片都只在內部觀看）。交付時不必特別註明。要對外公開，或換成付費服務，由 repo 擁有者另外決定（對外公開前先問 repo 擁有者要不要換成正式的服務）。各產品 repo 的觀眾和旁白若另有決定，寫在 `docs/film/product-facts.md`，以它為準。
- 金鑰怎麼拿，見 `environment.md` 表格「需要金鑰」那一列。

**試音**：決定聲音之前，用同樣兩句話（一句痛點、一句 tagline），各產生 2–3 個聲音，排成一個檔案給負責人選。`docs/film/product-facts.md` 已經定了聲音就跳過。

**錄音**：
```
python3 scripts/tts.py narration.json vo zh-TW-HsiaoChenNeural          # 只錄有改過的句子，沒變的會跳過
python3 scripts/tts.py narration.json vo zh-TW-HsiaoChenNeural R2 E2    # 指定只重錄這幾句；id 打錯會直接停下來
```

錄完**逐句確認有沒有唸錯**。AI 聽不到聲音：有語音轉文字的工具，就把每一句轉成文字跟旁白稿比；沒有，就把旁白檔交給負責人，請負責人閉上眼睛只用聽的。唸錯的詞就改 `say` 的寫法，例如用空格分開。

## 字幕

```
python3 scripts/srt.py out/cues.json narration.json vo out/film.srt
bash scripts/mux.sh out/r out/mix.wav out/film.mp4 out/film.srt
```

- 時間點來自剪輯匯出的 cue 和每一句實際的音檔長度，所以和混音對得上。每句顯示到唸完後 0.25 秒，會跟下一句重疊時就提早結束。
- 剪輯用到的旁白 id 在 `narration.json` 找不到時會直接停下來，不會少一句。
- 字幕做成可開關的軌道，預設不顯示。只有負責人要社群靜音版時，才另外燒一份，燒完抽一格看有沒有缺字、擋到畫面【AI 推導 2026-12-23】：
  ```
  ffmpeg -y -i out/film.mp4 -vf "subtitles=out/film.srt" -sn -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a copy -movflags +faststart out/film-social.mp4
  ```

## 配樂

配樂和音效由**故事檔的 `sound`** 決定（欄位見 `src/core/story.ts`）。`node scripts/cues.cjs out/cues.json` 匯出 cue 時一起寫成 `out/sound.json`，`score.py` 預設讀它。

**結構跟著故事走**：痛點段緊繃，轉折時先靜一下再亮起來，解脫段輕快，回顧段堆高，Logo 收尾。

- `sound.sfx`：mark 或 cue 名稱 → 音效。可用的有 `audio_cut2.py` 的 `notif`、`rush`、`click`、`key`、`send`、`ask`、`answered`、`created`、`glow`、`suck`、`bannerIn`……，加上 `score.py` 的 `whoosh`、`sendPerson`、`dueSet`、`impact`。沒列的 mark 不出聲。
- `sound.music.key`：整首配樂移到哪個調（`'D'` 照原譜）。
- `sound.music.sections`：依序列出每一段，每段從剪輯裡的一個 cue 開始（`'start'` 是 0 秒）：

| 段 | 欄位 | 聽起來 |
|---|---|---|
| `tension` | `from` `to` `heavyFrom` | 小調的倒數脈動，越來越緊；`heavyFrom` 之後拍子加重、時鐘變十六分音符 |
| `pile` | `from` `to` | 越疊越滿的噪音（事情堆起來） |
| `sink` | `from` `to` | 低音往下沉，接近無聲 |
| `turn` | `at` | 靜默之後亮起來的大調 |
| `groove` | `from` `to` | 解脫段的輕快節奏；主角發現關鍵的那一刻（`emphs` 裡設了 `brk` 的那一段）留一口氣，章節字卡（`word`…`wordEnd`）安靜 |
| `cards` | `at` | 每張章節字卡一個重音：`at` 之前暗、之後亮 |
| `swell` | `from` `to` | 回顧段堆高到片尾 |
| `end` | `at` | 片尾的和弦，響到片子結束 |

- 剪輯裡找不到某段的 cue，那一段會跳過並印出名稱，其他段照常產生。段的種類不夠用時，把 `score.py`、`audio.py`、`audio_cut2.py` 複製到工作資料夾的 `notes/score/`（交付時會一起收），在副本的 `score.py` 加一種（樂器沿用 `audio.py`），並用範例故事證明原本的配樂沒變。skill 裡的 `score.py` 不要改；每支片都用得到的，回報設計系統。
- 鏡頭切在 120 BPM 拍點上的快剪，改用 `audio_cut2.py`，拍點表寫在 `sound.music.beats`。
- 負責人想要真正授權的曲子時，那是預算和授權的決定，要問負責人。
- 沒有 `sound.json` 的舊片（故事還寫在 `Film.tsx` 裡的），重算配樂時 `score.py` 會停下來。把 `src/story/example.story.ts` 的 `sound` 照抄成 JSON，`sfx` 改成那支片的 mark 名稱，用 `--sound <檔>` 給它。

## 混音

```
node -e "const fs=require('fs');fs.writeFileSync('out/cues_novo.json',JSON.stringify(JSON.parse(fs.readFileSync('out/cues.json','utf8')).filter(c=>c.k!=='vo'),null,1))"   # 從 cues.json 濾掉 vo cue
python3 scripts/score.py out/cues_novo.json <秒數> out/bed.wav       # 配樂讀的是不含 vo cue 的 cue 清單
python3 scripts/mix_vo.py out/cues.json out/bed.wav vo out/mix.wav
```

`mix_vo.py` 會把旁白拉到固定音量、有人聲時壓低配樂，最後調到 -14 LUFS、-1 dBTP。兩句旁白間隔不到 0.15 秒，或最後一句超出片尾，會直接停下來。

## 沒有旁白的片

【AI 推導 2026-12-23】故事改由畫面上的字和動作講：每一段要說的話，寫成開場大字或章節字卡，停到讀得完。`narration.json`、錄音和字幕都不用做，配樂和音效照做。不要錄，也不要用字幕軌代替畫面上的字，因為字幕預設不顯示。

混音跳過 `mix_vo.py`（它至少要有一句旁白才跑得動），把配樂調到交付的響度。要先量、再套用量到的值（`mix_vo.py` 也是這樣做）；只跑一次 `loudnorm`，強弱差很大的配樂會被壓平，響度也可能超標：

```
python3 scripts/score.py out/cues.json <秒數> out/bed.wav
L=loudnorm=I=-14:TP=-1:LRA=11
M=$(ffmpeg -hide_banner -nostats -i out/bed.wav -af $L:print_format=json -f null - 2>&1 | python3 -c "import sys,json,re; m=json.loads(re.search(r'\{[^{}]+\}',sys.stdin.read())[0]); print('measured_I=%(input_i)s:measured_TP=%(input_tp)s:measured_LRA=%(input_lra)s:measured_thresh=%(input_thresh)s:offset=%(target_offset)s' % m)")
ffmpeg -y -i out/bed.wav -af "$L:$M:linear=true" -ar 48000 out/mix.wav
bash scripts/mux.sh out/r out/mix.wav out/film.mp4
```

驗收時 `filmcheck.py video` 加 `--no-subs-ok`，其他檢查照跑。
