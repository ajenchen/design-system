# 第三方授權:對外散布的建置產物

跨套件的工程 canonical(不屬於任何一個元件):DS 與下游對外散布的建置產物裡,第三方程式的授權義務怎麼查、怎麼附、誰在機器上守。`packages/storybook-config/README.md` 給消費端的說明只指回這裡。

## 規則

對外散布的建置產物(公開的 Storybook 靜態站、npm 套件的 `dist`)打包了哪個第三方套件的程式,就要隨產物附上那個套件的授權聲明:套件名、版本、授權、版權行,以及授權全文。「程式」不只 JS:CSS(包括編譯器自己注入產物的部分)與字型、圖片等資產一樣隨產物散布;字型附它自帶的版權行(讀字型的 name 表)與授權全文(OFL-1.1 第 2 條)。授權全文先用套件自帶的授權檔與 NOTICE 檔逐字全文;套件沒附授權檔時,補上游同版 git tag 的授權檔全文,同版找不到才用 package.json 宣告授權的 SPDX 標準全文加 package.json author 的版權行(套件沒寫 author 就照實寫「套件沒有提供版權行」並附 npm 頁面,不編一個;DS 自己出貨的仍要到上游找到版權行登記),兩種都在那一節寫明全文來源。清單從建置當下實際打包進去的模組、樣式與資產讀,不寫死;聲明檔只陳述清單怎麼來,不宣稱沒列到的都是自己的。專案自己原始碼裡照抄 / 改寫的第三方程式,它的聲明也隨產物附上。MPL-2.0 的套件另外要告訴收到的人原始碼在哪裡(第 3.2(a) 條),也不得刪掉它原有的授權聲明(第 3.4 條)。

## 查法(加外掛或相依前)

照這個順序查,不要只看授權名稱:

1. **先列出會進建置產物的相依**:哪些套件的程式、樣式、字型會被放進對外散布的檔案。只在建置時執行、自己的內容不進產物的工具不隨產物散布;編譯器把自己的內容注入產物時就要算(例:Tailwind 編譯時把 `tailwindcss` 的 preflight 與 theme 樣式、`@import` 進來的 `tw-animate-css` 內嵌進輸出 CSS,這些都不經 Vite 的模組圖)。反過來,`devDependencies` 裡的套件只要被打包進去,一樣隨產物散布。
2. **再看每個授權在散布時要求什麼**:MIT 與 ISC 要求版權聲明與授權聲明隨所有複本附上;Apache-2.0 要給收到的人一份授權全文,套件帶 `NOTICE` 檔時要附上其中的歸屬聲明;MPL-2.0 見上一段。
3. **同一次查完名稱以外的義務**:套件自帶的 `NOTICE`、第三方授權檔(像 axe-core 的 `LICENSE-3RD-PARTY.txt`)、壓縮時有沒有把原有的授權註解刪掉。

## 機械面

- 共用外掛和 DS 的產物檢查讀同一份 `packages/storybook-config/addons/third-party-notices/licenses/index.json` 的 `noticeLicenses`。只對實際打包的套件，比對整個授權表示式。這份清單記錄現有聲明程序能核對的範圍，依據是既有 Storybook 建置與已處理的授權義務（BL-777）。axe-core 的 MPL-2.0 另查原始碼位置與原有聲明，不能套用到其他套件。遇到未處理的授權或組合、沒有授權全文、字型沒寫授權、同一版裝了兩份而內容不同、樣式的 `@import` 找不到主人這類核對不了的情況：DS 自己出貨（`.storybook/main.ts` 的 `strict: true`）中止建置；使用端預設只印警告、照樣建得出來，並在聲明檔開頭與那一節寫明「需要人工確認」，因為升版不能把原本建得起來的產品弄壞。使用端要跟 DS 一樣嚴就傳 `strict: true`。看到這個標記時應先確認用途、再散布權和額外義務，再替換相依或補齊處理。這個結果不代表法律判決。
- 下游 Storybook 隨共用 preset 啟用。一般 Vite 網站可從同一入口載入 `thirdPartyNoticesPlugin()`（見 `packages/storybook-config/README.md`）。外掛在輸出後讀回本次建置的聲明全文，缺檔、截短或內容被替換時，`strict` 中止，使用端印警告。發布者仍須核對不經模組圖的素材、另行部署的檔案，以及散布時確實附上聲明。產品自有的較嚴政策仍由產品端執行。產品的 `Verify consumer` 在建置後由 `scripts/audit-consumer-a11y.mjs` 查每個打包 DS 的 Vite app:沒有聲明檔、是空的、或外掛寫的那一份跟已安裝的 DS 對不上 → `third-party-notices` 擋下(BL-778;部署端另附聲明的以欠債清單登記理由)。
- Storybook:共用 preset 的 `third-party-notices` 外掛(`packages/storybook-config/addons/third-party-notices/plugin.ts`,經 `sharedAddons` 載入)在建置時輸出 `THIRD_PARTY_NOTICES.txt`(JS 模組、CSS 模組與沿 `@import` / `@plugin` 找到的套件、帶 Tailwind 檔頭的 CSS、node_modules 來的資產、管理介面、字型),並在 axe-core 檔最前面加原始碼位置。套件沒附授權檔時補的全文住在 `packages/storybook-config/addons/third-party-notices/licenses/`(`index.json` 登記每份的套件、版本與來源網址,每個檔都跟來源逐位元組比對過);新的沒附授權檔的套件照上面的順序補進去。
- DS 的 `.storybook/main.ts` 用外掛的 `extraNotices` 選項把 `packages/design-system/THIRD_PARTY_NOTICES.md` 併進 `THIRD_PARTY_NOTICES.txt`;下游沒有這份就不傳。
- DS 的 CI 在建好的 `storybook-static` 上跑 `scripts/gates/browser/storybook-third-party-notices-invariant.mjs`:自己從建置的模組清單認套件(CSS 自己沿 `@import` 找)、讀已安裝的授權檔與建置裡每個字型的 name 表,跟聲明檔逐套件、逐字型對;缺一節、缺全文、缺版權行、專案聲明沒併入都紅。
- design-system 的 npm `dist`:JS 的相依全部是外部套件,不打包第三方程式;`dist/index.css` 併進 react-day-picker 的樣式。併進去的與自己原始碼裡照抄 / 改寫的,聲明都在 `packages/design-system/THIRD_PARTY_NOTICES.md`;`scripts/tests/test-deterministic-vite-output.mjs` 查 JS 沒有併進第三方、併進去的樣式附了裝著那一版的授權全文。
