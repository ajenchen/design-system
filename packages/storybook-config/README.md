# @qijenchen/storybook-config

設計系統與產品共用的 Storybook 設定(外掛清單 `preset`、預覽參數與 decorator `preview`)。

## 第三方授權

本套件自己是 MIT(見 `LICENSE`)。用它建出來的 Storybook 靜態站會把 Storybook 本體、外掛與元件用到的第三方程式打包進去,部署出去就是把這些程式散布給每個訪客,所以要照各自的授權附上該附的東西:MIT / ISC / BSD 要版權聲明與授權聲明隨複本附上,Apache-2.0 要附授權全文與套件的 `NOTICE`,MPL-2.0(axe-core,`@storybook/addon-a11y` 帶進來)還要告訴收到的人原始碼在哪、不得刪掉原有的授權聲明(條文:<https://www.mozilla.org/en-US/MPL/2.0/> 第 3.2(a)、3.4 條)。

共用 preset 內建的 `third-party-notices` 外掛(`sharedAddons` 裡的 `@qijenchen/storybook-config/addons/third-party-notices/preset`;原始碼 `addons/third-party-notices/preset.ts` 與 `addons/third-party-notices/plugin.ts`)在建置時自動做這些事:

1. 在建置輸出根目錄寫 `THIRD_PARTY_NOTICES.txt`:預覽實際打包進去的每一個第三方套件,加上管理介面的 Storybook 本體與各外掛,逐一列出名稱、版本、授權、版權行、在建置裡的檔、原始碼位置,以及套件自帶的授權檔與 `NOTICE` 檔逐字全文。套件沒附授權檔的照實寫「none shipped」,並附上它的原始碼位置。
2. axe-core 的檔最前面加一行原始碼位置(GitHub 對應版本的 tag 與 npm 該版頁面),原檔頭一字不動。

清單、版本與授權檔都從建置當下實際打包進去的那一份套件讀,不寫死;升級或新增相依不用改任何東西。`THIRD_PARTY_NOTICES.txt` 要跟著其他檔一起部署。用 `{ ...preset }` 或 `sharedAddons` 就會自動帶到;自己另列 `addons` 時要把這個 preset 一起列進去。外掛另外把建置的模組清單寫在 `node_modules/.cache/qijenchen-third-party-notices/`(不進建置產物),給檢查用。

加外掛或相依前怎麼查授權(先列進建置產物的相依、再看各授權散布時的要求、同一次查完名稱以外的義務),規則正本在設計系統 repo 的 `packages/design-system/ds-canonical/references/third-party-licenses.md`。
