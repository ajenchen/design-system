# 雲端容器的注意事項

| 狀況 | 怎麼處理 |
|---|---|
| 容器閒置後會被回收，scratch 也會清掉 | 交付時一定要用 `scripts/bundle_project.sh` 把文字原始碼放進 `docs/film/<片名>/` |
| dev server 閒置後會停 | 算圖或出定格失敗時，先檢查產品（例：:5181）和剪輯引擎（埠 5190）是不是還在跑，停了就在背景重啟 |
| 同時跑兩個引擎 | 各用一個 port，工具用 `PORT=<port>` 指定；加 `--strictPort`，port 被佔用時才會直接失敗，不會悄悄連到舊的引擎 |
| 網路要經過 proxy | edge-tts 要用 7.4.1 版，proxy 的 CA 由 `tts.py` 處理；npm 和 pip 都可以直接用 |
| Chromium 記憶體不夠 | 見 edit.md「效能與穩定」 |
| 需要金鑰（Azure Speech、ElevenLabs） | 只能透過環境的 credential 設定提供（`request_credential`），不能請負責人貼在對話裡。負責人在這個 session 拒絕過，就不要再要。目前決定用的旁白服務（sound.md「旁白服務」）不需要金鑰 |
| 不可以改原 repo | 所有示範行為都接在 scratch 副本裡。修改由 `scripts/bundle_project.sh` 記進 `notes/repo.patch`（含新增的檔；被 `.gitignore` 排除的不收），重建時用 `git apply` 套回 |
