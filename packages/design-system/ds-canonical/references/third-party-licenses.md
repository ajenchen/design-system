# 第三方授權:對外散布的建置產物

跨套件的工程 canonical(不屬於任何一個元件):DS 與下游對外散布的建置產物裡,第三方程式的授權義務怎麼查、怎麼附、誰在機器上守。`packages/storybook-config/README.md` 給消費端的說明只指回這裡。

## 規則

對外散布的建置產物(公開的 Storybook 靜態站、npm 套件的 `dist`)打包了哪個第三方套件的程式,就要隨產物附上那個套件的授權聲明:套件名、版本、授權、版權行,以及套件自帶的授權檔與 NOTICE 檔逐字全文;套件沒附授權檔就照實寫明,不自己補一份。清單從建置當下實際打包進去的模組讀,不寫死。MPL-2.0 的套件另外要告訴收到的人原始碼在哪裡(第 3.2(a) 條),也不得刪掉它原有的授權聲明(第 3.4 條)。

## 查法(加外掛或相依前)

照這個順序查,不要只看授權名稱:

1. **先列出會進建置產物的相依**:哪些套件的程式會被打包進對外散布的檔案。只在建置時執行、不進產物的工具(例如 CSS 編譯器)不隨產物散布;反過來,`devDependencies` 裡的套件只要被打包進去,一樣隨產物散布。
2. **再看每個授權在散布時要求什麼**:MIT 與 ISC 要求版權聲明與授權聲明隨所有複本附上;Apache-2.0 要給收到的人一份授權全文,套件帶 `NOTICE` 檔時要附上其中的歸屬聲明;MPL-2.0 見上一段。
3. **同一次查完名稱以外的義務**:套件自帶的 `NOTICE`、第三方授權檔(像 axe-core 的 `LICENSE-3RD-PARTY.txt`)、壓縮時有沒有把原有的授權註解刪掉。

## 機械面

- Storybook:共用 preset 的 `third-party-notices` 外掛(`packages/storybook-config/addons/third-party-notices/plugin.ts`,經 `sharedAddons` 載入)在建置時輸出 `THIRD_PARTY_NOTICES.txt`,並在 axe-core 檔最前面加原始碼位置。
- DS 的 CI 在建好的 `storybook-static` 上跑 `scripts/storybook-third-party-notices-invariant.mjs`:自己從建置的模組清單認套件、讀已安裝的授權檔,跟聲明檔逐套件對。
- design-system 的 npm `dist` 把相依全部當外部套件、不打包第三方程式;自己原始碼裡照抄 / 改寫的第三方程式聲明在 `packages/design-system/THIRD_PARTY_NOTICES.md`。
