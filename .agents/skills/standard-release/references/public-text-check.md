# 公開前的禁用字檢查

公開 repo 一推上去就算公開,所以在推送之前查,沒過就不送出去。清單是私密的,只在私有 repo 的 Actions secret;本 repo 不放清單、不寫出是哪些字,結果只看第幾條與位置,命中就直接改掉。

- **推送**:`.husky/pre-push` 自動叫 `scripts/tools/public-push-check.mjs`,掃 main 之後到要推的 head 之間的每一個 commit(訊息、路徑、內容、新圖片上的字),已經推上去但沒掃過的也算;同一個 head 掃過就沿用。600 秒內沒有結論就當掃不了;掃不了不算過。
- **貼文字**:PR 標題與內文、留言、發布說明貼出去之前,先存成檔跑 `node scripts/tools/public-push-check.mjs --text=<檔>`;沒查就貼的 `gh api` 由 `check_solo_workflow.sh` R3 擋下。
- **合併**:`release:auto` 只合併掃過而且過了的 head,缺就停在 `PUBLIC_TEXT_UNSCANNED`;從 fork 來的 PR 由維護者以 `--head=<commit>` 補掃。
- 範本、npm 套件、Storybook 都由 main 的同一個 commit 產生,不另掃;跳過檢查或從網頁貼上去的,由私有 repo 的定時掃描找出來。
