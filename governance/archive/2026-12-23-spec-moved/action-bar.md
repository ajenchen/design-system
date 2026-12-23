# action-bar.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/action-bar/action-bar.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 「同一排的帶字鈕不混框」的理由與核對

規則留在 `action-bar.spec.md`「推論」。

理由是上一條「不要混合」落在帶字的鈕上:同一排帶字的鈕有的有框、有的沒有,沒框的那顆會被讀成標籤(本節「判斷標準」:`text` 按鈕「會被當成純文字標籤看不見」)。只在同一排**已有**帶框帶字鈕時適用;整排帶字鈕都無框時照「常見應用」表 `text`。開下拉選單的鈕不是切換鈕,不帶 `pressed`(行事曆「來源」,BL-198)。外部對照只到「同一排一致」:Fluent 2「When there are many available minor actions, use the outline, subtle, or transparent appearances on all buttons to avoid a busy layout.」(<https://fluent2.microsoft.design/components/web/react/core/button/usage>);「帶字帶框、圖示無框」這個分法沒有查到外部一手出處,是本 DS 由上一條推出。來源:AI 建議、user 2026-12-02 採納(「按鈕問題照你建議」,條件「規格要改的話要確保與現行的所有按鈕排列規則都沒有衝突才改」);逐條核對(23 列)見 `governance/planning/2026-12-04-bl191-toolbar-button-crosscheck.md`(待辦 BL-191)

## 分隔線長度:內縮與地板怎麼定的

規則留在 `action-bar.spec.md`「分隔線幾何」。

inset 8px 是我們尺寸階唯一可行值(世界級「撐滿再減」的兩家各減 16px,但最小控件 32px;套到我們 24px 的 xs 階只剩 8px,比 Button 圖示 16px 還矮一半)。min 16px 不是新常數,是**本公式在最小控件階的取值**(`--field-height-xs` 24px − 8px),故地板永不覆寫公式,只在「容器宣稱高度比自身內容還矮」時(如 `ItemSuffix` 的 `h-[1lh]`=21px 卻裝 24px 控件)修回誠實值;`--field-height-xs` 不隨 density 縮放,min 在任何密度成立。

2026-11-11 user 拍板 token 第 3 題「3全收」從 `uiSize.css` 收回,算式不變

- **世界級對照**(長度):做過真工具列的四家全部矮於控件,無一等高 —— VS Code 固定 16px(`height:16px`,同檔 `.codicon` 亦 16px,https://github.com/microsoft/vscode/blob/main/src/vs/base/browser/ui/actionbar/actionbar.css)/ Primer `ActionBar.VerticalDivider` 固定 20px + `margin-top: calc((控件高 − 20px)/2)` 置中(https://github.com/primer/react/blob/main/packages/react/src/ActionBar/ActionBar.module.css)/ Fluent `ToolbarDivider` 因 Toolbar `alignItems:center` 落在 `minHeight: 20px` 地板(https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-divider/library/src/components/Divider/useDividerStyles.styles.ts)/ JetBrains `ActionToolbarImpl` 以最高按鈕反推(maxButtonHeight − 5px)。等長於控件的線全屬**控件內部接縫**——線就是控件自己的邊框,與群組分隔線是不同問題。語意依據:Fluent「block dividers → strict distinction;inset → imply closer relationships」;工具列的兩個 action 群是同列近親 → 屬 inset 定義域。

## 群組收合鈕圖示的查證

規則留在 `action-bar.spec.md`「群組溢出」。

- 不與末端溢出混用——避免使用者分不清各個 ··· 的範疇。**收合鈕的圖示表達那一群、讀屏名稱帶群組名,⋯ 只給末端溢出**,圖示 = `MoreVertical`(直的三點;示意圖的 ⋯ 只是代號,`MoreHorizontal` 只給路徑收合)(例:格式群 ∨「更多格式」、插入群 +「更多插入」= `action-bar.stories.tsx` 範例與 `useOverflowCollapse` 每群的 `trigger: { label, icon }`)。依據:user 152 決策頁第 13 題條件核准,原話(問句):「你確定有仔細研究過 action group 的設計原則？確定有研究過就照建議確保符合ds一致的設計語言」;查證判讀 = AI:Microsoft Ribbon 每群宣告自己的 `Header` 與 `SmallImageSource`、放不下時整群收成一顆下拉鈕(<https://learn.microsoft.com/en-us/previous-versions/ff701790(v=vs.110)>「When a group is collapsed into a drop-down button, its largest size variation is shown when the drop-down is opened.」);CKEditor 5 分群下拉可設 icon 與 label,沒設才用三點(<https://ckeditor.com/docs/ckeditor5/latest/getting-started/setup/toolbar.html>「If no icon is specified, `'threeVerticalDots'` will be used as a default.」);Adobe Spectrum ActionGroup 一個群組收合時進「more actions menu」,可選取的群組收合時改顯示代表圖示(<https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html>「The icon displayed in the dropdown menu button when a selectable ActionGroup is collapsed.」)—— 只有一個溢出時「更多」不會混淆,同一列多群各自收合時才要分群圖示

## 收合量法的來歷與外部對照

規則留在 `action-bar.spec.md`「七、空間不足時的降級」。

**量法 = `packages/design-system/src/hooks/use-overflow-items.ts` `useOverflowCollapse`**(末端溢出與群組溢出同一支公開 hook;2026-11-27 workspace H31,工程,協調者採用查證選項甲)

世界級對照:Adobe React Spectrum ActionGroup `buttonLabelBehavior="collapse"`「the text is visible if space is available, and hidden when space is limited」「The labels will be automatically shown in tooltips when collapsed.」「The text is always visible when the item is collapsed into a menu.」(<https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html>;它整組一起收,本 DS 逐顆宣告);Fluent UI CommandBar 每顆可設 `iconOnly`「Show only an icon for this item, not text.」,放不下時由 `onReduceData`「Custom function to reduce data if items do not fit in a given space.」一步一步縮(<https://github.com/microsoft/fluentui/blob/master/packages/react/src/components/CommandBar/CommandBar.types.ts>);Windows Ribbon 每顆控件在各尺寸宣告 `IsLabelVisible`,依 `ScalingPolicy` 由大到小縮,最後才收成 `Popup`(<https://learn.microsoft.com/en-us/windows/win32/windowsribbon/windowsribbon-templates>)。

單選的分段切換(`SegmentedControl`;第八節「加上邊框會變成 Segmented Control,語意與互動完全不同」)不走上面「只剩圖示 / 收進 …」—— 它不准捲動、不准收進溢出(`packages/design-system/src/components/SegmentedControl/segmented-control.spec.md`「規模限制」)

世界級:Primer SegmentedControl「For narrow spaces, use icons only or replace the control with an ActionMenu.」,Don't「Wrap the buttons to multiple lines, use an overflow button, or remove buttons」(<https://primer.style/product/components/segmented-control/guidelines/>),原始碼 `variant` 給 `'dropdown'` 時畫寫著目前那一項的 `ActionMenu.Button`(<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/SegmentedControl/SegmentedControl.tsx#L159-L172>);Adobe React Spectrum ActionGroup「When selection is enabled, ActionGroup collapses all items into a menu together when space is limited.」「the selected item is displayed inside the menu button when collapsed.」(<https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html>)。

## 「搜尋框 / 標題」表的出處與外部數值

規則留在 `action-bar.spec.md`「搜尋框 / 標題」。

標題「戊」(下方「操作群」列)的同一條規則套到所有可壓縮項目:只以下限計才會「同寬下按鈕一樣」;照此刻的寬算時,放寬後值越長越晚變回有字,下限 0 時永遠「放得下」、按鈕永遠不收(2026-12-05 下游回報:任務詳情那一排的兩個下拉寫了 `min-w-0`,「新增附件」從不收成圖示)。

原則出處 = user 2026-12-04 傍晚兩則(逐字;都是問句,協調者整理成原則記在 b160 決策紀錄「D13 原則(user)」,user 未另行反對)

user 2026-11-26 畫面確認第一批選「甲:上限改 320px(Tailwind max-w-xs)」(選項原文,AI 擬、user 選);起因是產品 canary 的 owner 原話「我覺得 table 上方的搜尋框預設好像有點太寬了」。舊值 384 沒有找得到的理由(最早是 2026-04-28 範例寫的 `flex-1 max-w-sm`,之後沿用)。有固定寬或上限的世界級落在 200–468:Ant Design Pro `ListToolBar` 搜尋 `style={{ width: 200 }}`(<https://github.com/ant-design/pro-components/blob/ba6475b38d361274b885b6bb00b1da30a8779eda/src/table/components/ListToolBar/index.tsx#L185>);MUI X 快速篩選展開後 `width: ownerState.expanded ? 260 : 'var(--trigger-width)'`(<https://github.com/mui/mui-x/blob/64be90b7f5a02ea83e6dd12530161f7113b84438/packages/x-data-grid/src/components/toolbar/GridToolbarQuickFilter.tsx#L102>);Primer CSS 舊工具列搜尋 `.subnav-search-input { width: 320px; }`,另有寬版 `.subnav-search-input-wide { width: 500px; }`(<https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/navigation/subnav.scss#L93-L101>);Atlassian Textfield `widthMap` 的 `large: 320`(<https://unpkg.com/@atlaskit/textfield@11.0.0/dist/es2019/text-field.js>,L43-L50),官網 `width` 說明原文「Sets maximum width of input.」(<https://atlassian.design/components/textfield/code>)—— 範圍:通用文字欄位的最大寬刻度,不是工具列搜尋專屬;Fluent 2 SearchBox 三種尺寸都是 `maxWidth: '468px'`(<https://github.com/microsoft/fluentui/blob/e10773071a08f4f2a24a2fbbc7022e54431498a9/packages/react-components/react-search/library/src/components/SearchBox/useSearchBoxStyles.styles.ts#L21-L38>)。320 與 Primer、Atlassian 同值,且是既有 Tailwind 刻度、不需要新值

按鈕不靠被擠:Atlassian 頁首按鈕區 `flex-shrink:0`(<https://unpkg.com/@atlaskit/page-header@13.3.5/dist/es2019/PageHeader/actions-wrapper.compiled.css> L2);Primer PageHeader `.Actions { display: flex; min-width: max-content; }`(<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/PageHeader/PageHeader.module.css#L299-L301>)。按鈕預算不看標題:Android Toolbar 先量選單、再量標題(<https://github.com/androidx/androidx/blob/343975634fbc9eb3c8525eccbccfc8cb0bd061e7/appcompat/appcompat/src/main/java/androidx/appcompat/widget/Toolbar.java#L1859-L1860>、<https://github.com/androidx/androidx/blob/343975634fbc9eb3c8525eccbccfc8cb0bd061e7/appcompat/appcompat/src/main/java/androidx/appcompat/widget/Toolbar.java#L1910-L1911>),選單寬上限 `widthPixels / 2` 取自螢幕(<https://github.com/androidx/androidx/blob/343975634fbc9eb3c8525eccbccfc8cb0bd061e7/appcompat/appcompat/src/main/java/androidx/appcompat/view/ActionBarPolicy.java#L79-L80>)。先只剩圖示、再收選單:上方「末端溢出第 3、4 條的量法」的世界級對照。反例不採:Carbon 頁首標題欄 `grid-template-columns: auto minmax(…, 1fr)` 自帶寬、`max-inline-size: 640px`(<https://github.com/carbon-design-system/carbon/blob/86071e15ded0f81d21bb26d59de13da1e663098c/packages/styles/scss/components/page-header/_page-header-next.scss#L222-L227>、<https://github.com/carbon-design-system/carbon/blob/86071e15ded0f81d21bb26d59de13da1e663098c/packages/styles/scss/components/page-header/_page-header-next.scss#L264-L267>),標題越長按鈕越早被擠 = 上面原話說怪的那一種

user 2026-11-26 第五輪決策卡 C30 留言(逐字,問句):「應該是消費者自己去定義 rwd吧？反正搜尋框是 flex?然後消費者根據各種尺寸去決定操作群哪些要收進...裡面？」;協調者回覆同意、DS 不另做收合(問句的判讀 = AI)

**與 Field 寬度軸的關係**:`field-controls.spec.md`「寬度軸」的 `hug`(toolbar 內 field 依內容收縮)是給狀態篩選這類**依內容定寬**的控件;搜尋框要**撐開到上限**,兩者不衝突。撐開的依據:Carbon 表格工具列搜尋展開後與常駐時都是 `inline-size: 100%`(<https://github.com/carbon-design-system/carbon/blob/46d83f265dbaf78871e553c63b9f03c9d32f7c74/packages/styles/scss/components/data-table/action/_data-table-action.scss#L147-L149>、<https://github.com/carbon-design-system/carbon/blob/46d83f265dbaf78871e553c63b9f03c9d32f7c74/packages/styles/scss/components/data-table/action/_data-table-action.scss#L290-L293>);Polaris Filters 查詢欄 `.SearchField { flex: 1; }`(<https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Filters/Filters.module.css#L18-L20>);Primer 篩選樣式「let the input use the full width available」,範圍逐字是「since even a few qualifiers can fill the field」(篩選查詢欄,<https://primer.style/product/scenario-patterns/filter>)。本 DS 在撐開之外加上限(值與其他家的固定寬見上表「上限」列)。Linear 與 Notion 不屬撐開派,是收合型:Linear 要按「`Cmd/Ctrl` `F`」才出現,「The search bar will appear in the top right corner next to the Display Options button.」(<https://linear.app/docs/search>);Notion「To search a database, select 🔍 at the top of the database and enter a query.」(<https://www.notion.com/help/views-filters-and-sorts>)—— 跟上表「空間連下限都放不下」那一列的「收成放大鏡、點了展開」同類。
