# @qijenchen/storybook-config

設計系統與產品共用的 Storybook 設定(外掛清單 `preset`、預覽參數與 decorator `preview`)。

## 第三方授權

本套件自己是 MIT(見 `LICENSE`)。用它建出來的 Storybook 靜態站會把外掛與元件用到的第三方程式打包進去,部署出去就是把這些程式散布給每個訪客,所以要照各自的授權附上該附的東西。

- **axe-core(MPL-2.0)**:`@storybook/addon-a11y`(無障礙面板)把 axe-core 打包進預覽(建置裡的 `assets/axe-*.js`)。MPL-2.0 第 3.2(a) 條要求散布打包後的檔時,告訴收到的人怎麼取得原始碼;第 3.4 條不得移除原有的授權聲明(條文:<https://www.mozilla.org/en-US/MPL/2.0/>)。共用 preset 內建的 `third-party-notices` 外掛(`sharedAddons` 裡的 `@qijenchen/storybook-config/addons/third-party-notices/preset`;原始碼 `addons/third-party-notices/preset.ts` 與 `addons/third-party-notices/plugin.ts`)在建置時自動做兩件事:
  1. axe 檔最前面加一行原始碼位置(GitHub 對應版本的 tag 與 npm 該版頁面),原檔頭一字不動;
  2. 在建置輸出根目錄寫 `THIRD_PARTY_NOTICES.txt`:版本、授權、版權、原始碼網址,以及 axe-core 自帶的 `LICENSE`(MPL-2.0 全文)與 `LICENSE-3RD-PARTY.txt`。

  版本、版權與授權檔都從實際打包進去的那一份 axe-core 讀,不寫死;升級 axe-core 不用改任何東西。`THIRD_PARTY_NOTICES.txt` 要跟著其他檔一起部署。用 `{ ...preset }` 或 `sharedAddons` 就會自動帶到;自己另列 `addons` 時要把這個 preset 一起列進去。
- **其他會進建置產物的第三方程式**:產品自己加的外掛與相依,同樣會被打包、隨靜態站散布,照下一段查。

### 加外掛或相依前怎麼查授權

照這個順序查,不要只看授權名稱:

1. **先列出會進建置產物的相依**:哪些套件的程式會被打包進對外散布的檔案(靜態站、npm 套件的 `dist`)。只在建置時執行、不進產物的工具(例如 CSS 編譯器)不會隨產物散布;反過來,`devDependencies` 裡的套件只要被打包進去,一樣隨產物散布。
2. **再看每個授權在散布時要求什麼**:例如 MIT 與 ISC 要求版權聲明與授權聲明隨所有複本附上;Apache-2.0 要給收到的人一份授權全文,套件帶 `NOTICE` 檔時要附上其中的歸屬聲明;MPL-2.0 見上。
3. **同一次查完名稱以外的義務**:套件自帶的 `NOTICE`、第三方授權檔(像 axe-core 的 `LICENSE-3RD-PARTY.txt`)、壓縮時有沒有把原有的授權註解刪掉。
