# pagination.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Pagination/pagination.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 窄容器階梯的來歷、16 家掃描與捲動改掉的經過

規則留在 `pagination.spec.md`「窄容器階梯(RWD,2026-09-04)」。

**量的是容器不是視窗。** 表格被側欄擠窄時,視窗可能還有 1440px —— Tailwind 的 `sm:`/`lg:` 與
Ant Pagination 的 `responsive`(`useBreakpoint`,[Pagination.tsx#L99-L120](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/Pagination.tsx#L99-L120);Ant 的 `useBreakpoint` 是 grid 的視窗斷點 hook,L22)量的都是視窗,在那個情境一律判「寬螢幕」不會動。
[Carbon 是唯一用 container query 的一家](https://github.com/carbon-design-system/carbon/blob/f577d3573ab87b97fb774a3482402ffed375aa1b/packages/styles/scss/components/pagination/_pagination.scss#L44-L45)
(`container-type: inline-size` + `@container pagination (max-width: 42rem)`),量測語意對。
我們用 `ResizeObserver` 而不是 CSS container query,因為第 2 階(改格位數)本來就得在 JS 做,
用兩套機制守同一條階梯只會讓它們有機會不同步。

**每一階砍掉的都不是導覽模型本身**,所以數字頁碼一路活到最窄 —— 這條線是 2026-09-04 user 定的(原話(逐字)「pagination rwd確實要保持固定的瀏覽模式」,對話紀錄 b1e3fe19 第 78369 行,回的是「分頁窄容器策略 —— 上面推導出來的混合方案採不採?」);
Carbon 窄式(容器 < 42rem)藏掉頁碼與每頁筆數選單、只留筆數範圍文字與 ◀▶([_pagination.scss#L60-L72](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L60-L72))、Ant `simple` 把數字換成(rc-pagination [#L423-L424](https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx#L423-L424))
`n / N`,兩者都會在窄寬下切換成`pagination.spec.md`「樣式派系」段明文排除的另一種導覽模式,故不採。

- **資訊文字永遠不超過一行**(user 要求;原話(逐字)「反正我希望rwd可以讓 資訊文字幾乎完全不會超過一行」,2026-09-04 對話紀錄 b1e3fe19 第 78391 行〔UD-H21〕;原話是「幾乎完全不會」,寫成「永遠」是 AI 收成硬規則):`whitespace-nowrap` + `shrink-0`;階梯在它需要換行之前
  就先砍別的,砍到最後是整段拿掉,不會有半行。沒有這兩個 class 時實測 440px 容器下分頁列高度
  由 28px 爆成 147px(逐字斷行)。
- **門檻不寫死**:總筆數變六位數、頁數變四位數時任何固定 px 都會錯。改成量各階的自然寬
  (子元素寬總和 + gap;子元素都 `shrink-0`、文字 `nowrap`,所以該值與容器寬無關),記進快取後
  挑最高的可容納階;快取只增不減 → 收斂,不會在兩階間來回跳。**副作用(2026-09-05 登記)**:快取記的是各階曾量到的
  最大自然寬,`total` / `totalPages` / `pageSize` 變小之後(頁數從四位數變兩位數)仍用舊的較大值判斷,可能停在比
  實際需要更窄的階,直到重新掛載;要修就在這些 prop 變動時清快取。
- **為什麼不捲**(2026-09-10 改;取代原本的「最後一階整條橫向可捲」):
  - **世界級掃描 16 家、約 20 個分頁原始檔**,`overflow: auto|scroll` 全批只中一條 —— MUI `TablePagination.js:29`,
    而那是**表格頁尾工具列**(root 是 `TableCell`,渲染的是每頁筆數選單 / 筆數文字 / 上下頁鈕,沒有數字頁碼),
    且 `auto` 是避免表格版面被撐破的防守寫法。**沒有任何一家讓數字頁碼列橫向捲動。**
    Carbon 反過來在 `_pagination.scss` 明文寫 `overflow: initial`([#L39](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L39));Ant 全檔唯一 overflow 是 clearfix 那條([pagination/style/index.ts#L686-L692](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/style/index.ts#L686-L692));
    其餘十一家的分頁原始檔皆 0(2026-09-10 掃描;當時沒逐家留網址,2026-11-16 不再列名)。
    主流解是**收合頁碼**(Carbon PaginationNav 在 `isSm` 砍到 4 顆、Ant `pageBufferSize`)。
  - **我們的數字**:砍完頭尾的最後一階 = 5 格 × 28px + 4 × gap 4px = **156px**;DS 定義的最窄容器是側欄面板下限
    240px(`packages/design-system/src/components/AppShell/app-shell.tsx` 的常數 `PANEL_WIDTH_MIN_DEFAULT`;2026-11-13 前是 token `--sidebar-width-min`,同一個 240),扣內距約 208px —— 支援得到的寬度都放得下,不需要捲。
  - **連帶修掉的副作用**:`overflow-x-auto` 常掛時,CSS 規範讓另一軸也算成 auto,於是**每一個寬度**都在裁上下 ——
    焦點框(實測往外的框上下像素 0 / 0)、陰影、浮層一起被切。拿掉之後這三件同時解決,分頁按鈕的焦點框
    因此回到預設的**往外**(`ds-canonical/references/focus-canonical.md`「問題二:畫在外面還是裡面?」「≥ 4px → 往外」)。
  - **原本那條捲動的來歷**(沒有 user 原話核准)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
  - **不消費 `<ScrollArea orientation="horizontal">`**:理由不變(它的 affordance 是 ChevronLeft/Right,跟分頁自己的
    上下頁箭頭長得一模一樣,同一列會分不清「捲動」還是「翻頁」);現在更直接 —— 分頁列根本不捲。
- **格位是既有參數,不是新機制**:`boundary` / `sibling` 本來就是摺疊演算法的入參;
  [MUI `usePagination` 的 `boundaryCount=1` / `siblingCount=1`](https://github.com/mui/material-ui/blob/e9e46749dc031d9938411bb12adbfc1054f20672/packages/mui-material/src/usePagination/usePagination.js#L7-L18)
  與 [Primer 的 `marginPageCount=1` / `surroundingPageCount=2`](https://github.com/primer/react/blob/31c717c3901f0940af23c40e0c54de9f54f9036c/packages/react/src/Pagination/Pagination.tsx#L128-L130)
  都把這兩顆旋鈕開成公開 API,只是交給開發者手填。**「隨容器寬自動轉」沒有現成一家在做,是我們的組合**(M22 誠實標註)。
- **機械閘** = `scripts/gates/browser/pagination-narrow-ladder-invariant.mjs`(`npm run test:pagination-invariants`),
  載入「窄容器階梯」story 的五個固定寬度容器 —— 各自在掛載時由 layout effect 收斂,不依賴
  ResizeObserver(背景分頁不送 RO callback,靠 RO 的驗證在很多環境會空轉)。
  斷言:P1 資訊文字 ≤ 1 行(量 `rect.height / lineHeight`,不是查 class)/ P2 階梯單調不回頭 /
  P3 每一階都還是數字頁碼 / P4 五個容器至少走過 3 個不同的階(否則本閘空轉)/ P5 隔一個 rAF 再量結果相同。

## 換字從寫死到可換的經過

規則留在 `pagination.spec.md`「完整形態(showTotal / pageSizeOptions)」。

- **換字**(2026-11-26 起,E10;之前這兩段字寫死、改不了):`labels?: Partial<PaginationLabels>`,只給要換的鍵、其餘用 DS 預設 —— `range(start, end, total)` = 左側 range 資訊(預設「第 x–y 筆,共 N 筆」)、`pageSizeOption(size)` = 選單每一項與觸發鈕上的字(預設「N 筆/頁」)。兩個都是**函式**:句子裡有數字、各語言語序不同(同 `packages/design-system/src/components/Coachmark/coachmark.spec.md` 的 `labels.step(current, total)`)。2026-12-01 起(BL-086)也可經 I18nProvider `pagination.range` / `pagination.pageSizeOption` 給函式,取值順序照 `lib/i18n/README.md`「Fallback chain」(`labels` → I18nProvider → 預設;字表給錯型別 = 不採用、用預設)。不傳 = 畫面不變。DataTable 的 `pagination` 設定原樣轉發(`packages/design-system/src/components/DataTable/data-table.spec.md`「L5:分頁」)。閘 `scripts/tools/i18n-labels-override-invariant.mjs`(P / DT 列)。
