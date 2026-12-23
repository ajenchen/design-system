# steps.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Steps/steps.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 指示點不是命中目標:2026-09-24 的實測

規則留在 `steps.spec.md`「State(Content state,跟 Focus 正交)→ `steps-state-visuals.spec.md`(2026-09-27 抽出,獨立 SSOT)」。

**可點的是整列 header,不是那顆點。** 圓點掛在 `aria-hidden` 的裝飾 `<span>` 上(`steps.tsx#SmIndicator`),
真正帶 `role="button"` / `tabIndex` / `onClick` / `onKeyDown` 的是 `StepItemHeader`(`steps.tsx#StepItemHeader`)。
指標落在圓點上時,收到事件的一樣是那一列 —— 圓點只是列裡的一個子元素。

**所以這裡沒有任何外擴**,跨元件契約(`packages/design-system/ds-canonical/references/hit-area-canonical.md`
「懸停回饋的形狀 ≡ 命中區」)要禁的是「在元素之外長出一圈吃指標的東西」,本元件不存在這種東西:
命中區就是 header 自己的盒,一個 `-inset` / `hitSlop` / 透明 border 都沒有。
header 沒有懸停底色,所以依同一份契約的退化條款,判準回到**可視形狀本身**(那一列的內容),兩者同一個盒。

**sm 的 8px 圓點外面那個 24×24 的盒是排版欄寬,不是命中區。** 它讓 sm 的 indicator 欄與 md 同為 24px(lg 為 32px)、同一列表內各步的
label 起點對齊(`steps.tsx#INDICATOR_BOX_WIDTH`)。這個常數 2026-09-24 之前叫 `SM_HIT_AREA`,
已正名為 `SM_INDICATOR_BOX` —— 舊名字會讓人以為「視覺 8 / 命中 24」是一條刻意的外擴,於是跑去
hit-area-canonical 找例外理由,但根本沒有外擴這回事。

**實測(2026-09-24,`elementFromPoint` 逐點掃描,storybook 設計規格--尺寸對照表)**:

| 量的東西 | 結果 |
|---|---|
| 24×24 裝飾盒的 `aria-hidden` | `true`;內含 8×8 的點 |
| 指標打在點的正中心,收到的是誰 | **`role="button"` 的整列 header**(不是那顆點) |
| 整列 header 的盒 | 1214×18.2 @ (33,121.1) —— 命中就是這個盒 |
| header 的懸停底色 | `rgba(0,0,0,0)`(hover 前後都是)→ 無懸停回饋,判準回到可視形狀 |
| 對照組 | 沒有 `role="button"` 祖先的那些 step(不可點的列),同一個點打下去收到的是裝飾 `span` 自己、沒有任何處理器 —— 證明這支探針分得出「可點」與「不可點」 |

## 內容跟著目前那一步:同向做法與唯讀範例的出處

規則留在 `steps.spec.md`「內容跟著目前那一步(垂直模式的 content 區)」。

世界級同向(內容跟著 active step,使用者不另外開合):[MUI `StepContent.js#L90-L118`](https://github.com/mui/material-ui/blob/daaa525c3af0bd99329da1f1ab0d2bd64648ea79/packages/mui-material/src/StepContent/StepContent.js#L90-L118)(`in: active || expanded`:內容隨 `active` 顯示;MUI 另留一個 app 層的 `expanded` 讓應用程式把非 active 的步撐開,本 DS 不提供這一層)、[Carbon `ProgressIndicator.tsx#L313-L348`](https://github.com/carbon-design-system/carbon/blob/7e1d5e5492fd70ab8ec901114898c12a374cea98/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L313-L348)(步是一顆 `<button>`,沒有任何展開狀態)、[Cloudscape `wizard-navigation.tsx#L137-L144`](https://github.com/cloudscape-design/components/blob/163e9b6f557905e06fdeced4dfeeedcb7564bbdb/src/wizard/wizard-navigation.tsx#L137-L144)(目前那一步是 `aria-current="step"` 的 `<span>`,全檔 0 個 `aria-expanded`)。

內容區放「要使用者照抄的值」時,消費 Field 的唯讀模式,不手刻灰底方塊:設計規格「方向」的 DKIM 設定精靈在目前那一步底下用 `FieldGroup` + `<Field mode="readonly">` 的 `Input`(主機名稱)/ `Textarea autoSize`(TXT 記錄值)—— 唯讀有值仍是原生 input / textarea,保留選取 / 複製語意(`packages/design-system/src/components/Field/field-controls.spec.md`「null / undefined 值」段的「readonly native input 兩派統一」);唯讀設在 Field 的 `mode` 上(控件自己的原生 `readOnly` 在 Field 裡也有效,`packages/design-system/src/components/Field/field-controls.spec.md`「原生屬性與 mode」)。長的記錄值給 `autoSize`,全文看得到、不在三行高的框裡捲:來源 user 2026-10-21「Q4 照你建議」,採的是 AI 同輪建議乙(唯讀欄位 + autoSize;甲 DescriptionList 沒採)。

## 目前那一步為什麼不可點:修前的樣子與三家對照

規則留在 `steps.spec.md`「內容跟著目前那一步(垂直模式的 content 區)」。

| 點 `value` 指到的那一步會發生什麼 | 所以 |
|---|---|
| 什麼都不會發生:`onValueChange` 收到同一個值,內容又只跟著 `value` 走(實測點了 DOM 0 變化) | **不可點**:不是按鈕、不進 Tab 序、一般箭頭游標(不是手形、也不是禁止符號) |

2026-09-25 以前它被做成按鈕,因此出現「手形游標 + 可以 Tab 停上去,按下去卻沒有任何反應」。判準就是本元件自己的鍵盤規則「Tab — focus 每個 **clickable** step」:點了不會發生事的東西不是 clickable。

**它仍保留 `tabIndex=-1`**(不進 Tab 序,但能持有焦點):鍵盤使用者在某一步按 Enter / Space 跳過去時,焦點所在的那一列正好變成「目前那一步」;若它同時變成完全不可聚焦,瀏覽器依 HTML 的 focus fixup 會把焦點丟回頁首,下一個 Tab 得從頭來。`-1` 讓焦點留在原地、Tab / Shift+Tab 照常往前後走,焦點框照全域 `:focus-visible` 畫(用滑鼠點過去不會出現框)。
世界級對照:[Atlassian progress-tracker `stage.js#L69-L73`](https://cdn.jsdelivr.net/npm/@atlaskit/progress-tracker@11.4.4/dist/es2019/internal/stage.js)(只有 `status === 'visited'` 的步才渲染成連結,目前那一步不是連結 → 不是停靠點);[Carbon `ProgressIndicator.tsx#L315-L323`](https://github.com/carbon-design-system/carbon/blob/v11.117.0/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L315-L323)(目前那一步 `onClick={!current ? onClick : undefined}`、加 `--unclickable`,樣式 [`_progress-indicator.scss#L228-L231`](https://github.com/carbon-design-system/carbon/blob/v11.117.0/packages/styles/scss/components/progress-indicator/_progress-indicator.scss#L228-L231) `cursor: default`,但仍 `tabIndex={0}`);[Ant Design `steps/style/index.ts#L183-L185`](https://github.com/ant-design/ant-design/blob/6.6.5/components/steps/style/index.ts#L183-L185)(手形游標只給 `[role='button']:not(-active)`,目前那一步是一般箭頭)。三家一致的是「目前那一步不給手形游標」;Tab 停不停,Atlassian 不停、Carbon / Ant 仍停 —— 本 DS 取不停,理由是上面那條本元件自己的鍵盤規則(停上去按 Enter / Space 沒有任何事可做)。

## 「可同時打開多步」模式退役、巢狀步驟改由 TreeView 承接的經過

規則留在 `steps.spec.md`「內容跟著目前那一步(垂直模式的 content 區)」。

- **決定 —— AI 建議、user 採納(條件見原話)**:user 2026-09-30 原話:「若你覺得Gov.uk學開車七步那種範例不用納入我們的範例就照你建議做」。AI 的建議是:不把 GOV.UK step-by-step navigation 那種「讀者自己開合的學習步驟」納入 Steps 的範例,並退役 `expansion="multiple"` / `defaultExpanded` / controlled `expanded` + `onExpandedChange` 整組 API 與展示層「多重展開模式」story。這句採納只涵蓋退役本身;「何時不用」第二張表的兩列(說明 / 教學類編號步驟、設定清單)是退役後的工程落地,各列都引 owner spec 的段落。設定清單那一列 2026-10-07 起改為「清單列(閱讀式)部件自己組」,來源是 user 對 AI 建議的同意(原話與建議全文見該列與待辦總帳 T9)。
- **為什麼退役**:GOV.UK 自己把 step-by-step navigation 定位成「[this pattern is for use in your prototype only](https://design-system.service.gov.uk/patterns/step-by-step-navigation/)」、「step by step navigation is not for use within transactional services」—— 它是內容頁的導覽(每一步是一段可開合的連結清單,還有「show all」),不是交易流程的進度;而 Steps 是進度指示器,「目前那一步」只由導覽或系統進度設定。兩個模型綁在同一個元件上,就會出現 2026-09-25 user 問的那幾題(待辦總帳 N44:「哪裡有展開收合的範例？同時展開多步又是什麼？」)。
- **巢狀步驟 —— user 的決定(2026-10-01)**:user 原話:「巢狀清單一律由tree view，因為treeview才支援巢狀」。落在「何時不用」第一張表(巢狀步驟有「目前那一步」,不屬於第二張表)。這句話決定的是 owner;TreeView 端的巢狀步驟契約(點父步會發生什麼、父步收起時灰底與結果怎麼代顯)user 已在 2026-10-06 → 10-07 給定(待辦總帳 T1–T5;之前的「仍待裁示」原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段),寫在 `packages/design-system/src/components/TreeView/tree-view.spec.md`「步驟導覽樹」「步驟結果」兩段,TreeView 已照它實作。
- **一起退役的舊記錄**:2026-07-18 `5481e00b` 補上的 controlled `expanded` / `onExpandedChange`(該 commit 與`steps.spec.md`舊版都記為「user 拍板」,未留 user 原話)隨整個模式一起退役。
- **根因**:2026-04-16 首版的 `cbbcc0b0:src/design-system/components/Steps/steps.spec.md:289` 寫的是 multiple 模式「點 step header 切換該 step 的展開(不切換 `value`)」,同日 `a6101d15` 把程式改成點 header 也更新 `value`(該 commit 在 `steps.tsx` 加的註解原文:「永遠更新 focus(value),multiple 模式額外 toggle 展開」)—— 從那天起 header 同時背著「導覽」與「開合」兩個語意;2026-07-05 `7e69aad7` 再給它 `aria-expanded`,讀屏從此把導覽念成開合(見「A11y 預設」)。

## 連接線最短長度的外部依據與 24 / 12 的經過

規則留在 `steps.spec.md`「Orientation」。

- **垂直的外部依據**:唯一一手明文地板是 MUI `StepConnector` vertical `minHeight: 24`([StepConnector.js#L90-L96](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/StepConnector/StepConnector.js#L90-L96)),只寫在垂直那一組;Ant / Chakra 沒有地板(線是列高的餘數,無說明時 Ant 32px 圓只剩 ≈ 4px)。
- **水平沒有外部數字可依**:世界級的水平線都沒有最短寬,空間不夠時線可縮到 0 —— MUI 水平那一組只有 `borderTopWidth: 1`([StepConnector.js#L84-L96](https://github.com/mui/material-ui/blob/9f8fe586afb3d81f4108a96f3b943a0990ee3f08/packages/mui-material/src/StepConnector/StepConnector.js#L84-L96) 原文:「props: { orientation: 'horizontal' }, style: { borderTopStyle: 'solid', borderTopWidth: 1 }」);Ant Design 6 水平線明寫 `minWidth: 0`([horizontal.ts#L16-L25](https://github.com/ant-design/ant-design/blob/6a3a64141af825983b418f81f2ed1ce97f015c5c/components/steps/style/horizontal.ts#L16-L25));Chakra 分隔線 `width: "100%"` 加左右 margin、沒有最短寬([recipes/steps.ts#L101-L105](https://github.com/chakra-ui/chakra-ui/blob/f8694afccec28694c1940c55f06d6f56d30987eb/packages/react/src/theme/recipes/steps.ts#L101-L105))。所以水平以 DS 既有規則為準(meta-patterns M23)。DS 裡的 8 是「縫」(上一條圓到線的縫、列內的 `gap-2`),不是線長。
- **落地**:非末項垂直 `li` 的最小高度 = 圓 + 兩端縫 + 垂直線地板(sm 48 / md 64 / lg 72;`steps.tsx` `verticalItemMinHeight`);有說明時列自然更高、不受影響。水平線外層的最短寬 = 12;寬度夠時線照舊撐滿,只有步驟名放不下(下一節)時線才停在 12。
- **水平 12 的來源**:AI 建議、user 採納。2026-09-30 起水平也吃垂直的 24(再之前是 `min-w-4` 16px、沒入規格)—— 那是把 MUI 垂直的地板外推到水平,沒有一手依據(meta-patterns M8 跨類別外推)。user 2026-11-26 在決策卡 E12 另問「可能最小寬度8px?你看怎樣好」;AI 查證後建議 12(上面的規則;8 是縫不是線長),user 在畫面確認第一批(2026-11-26/27)E12w 卡選「照 12 做」。垂直維持 24。
- **為什麼是根層修**:線長原本 = li 高 − 2r − 16(餘數),沒有說明時 md 只剩 2.2px、lg 是 0 —— 違反上方「對齊不變量」:指示欄節奏是元件本體,不得隨說明有無變動。

## 水平版步驟名截斷:修前的樣子、來源與各家對照

規則留在 `steps.spec.md`「Orientation」。

- **讓位順序**:寬度不夠時先縮步驟名;連接線停在水平最短寬(上一節的 12 = 一個水平步間距,`steps.tsx#CONNECTOR_MIN_HORIZONTAL_PX`;要調只改這一個常數),圓不縮。修前步驟名外層不准縮(`shrink-0`),字照原寬撐出去、連接線被推到下一步的圓上(480 寬實測:第 2 步的線在 216–240,下一步從 208 開始)。
- **最後一步**:寬度夠時照舊是自然寬(剩下的寬由前面每一步的連接線吃掉);放不下時和前面每一步一起分寬、步驟名一起截斷(`stepItemVariants` 水平的 `last:max-w-max`)。修前最後一步不准縮(`last:flex-none last:shrink-0`),最後一步名字長時前面每一步都被擠成「…」。
- **做法**:`StepLabel` 在水平版直接消費 `TruncatedText`(`packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md`;與麵包屑、表格格子、TreeView 步驟導覽樹同一套),不另寫偵測或 tooltip。
- **讀屏與鍵盤**:截斷只是畫面,完整名稱仍在 DOM 裡,header 的可及名稱念全名;用鍵盤移到那一步不跳提示,與列家族的單行截斷同一條(`packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「單行截斷 → tooltip」的 Hover-only)。手機與平板跟桌機同一套:手指按住被截斷的步驟名超過提示的開啟延遲才出現,點一下不出(2026-12-04 起,BL-006;`packages/design-system/src/components/Tooltip/tooltip.spec.md`「出現時機」的「觸控」段);行動裝置本來就多用直式(下方「何時用 vertical」),直式不截斷。
- **依據**:DS 通則 `packages/design-system/src/components/Tooltip/tooltip.spec.md`「何時用」「截斷文字 → 用 tooltip 顯示完整內容。但只有當文字實際被截斷時才顯示」;Steps 屬於 item-anatomy 的列家族(`steps.spec.md`開頭「Layout Family」),家族檢查表 `packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「新元件 checklist」第 9 條「截斷必配『截斷才顯』tooltip」。DS 已有的規則優先於外部做法(meta-patterns M23)。
- **外部對照**:Carbon ProgressIndicator 明文放不下時截斷加提示([usage.mdx#L160-L164](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/progress-indicator/usage.mdx#L160-L164) 原文:「When there is not enough space, consider rewording the label or truncate the label text with an ellipsis and provide a tooltip to convey additional information.」);Adobe Spectrum CSS Steplist 名稱折行([index.css#L177-L186](https://github.com/adobe/spectrum-css/blob/70d3660a992a98837d8177d8c25dc5a282e8f361/components/steplist/index.css#L177-L186) `white-space: normal`);MUI Stepper 要求「Avoid using long step names in horizontal steppers.」([react-stepper.md](https://unpkg.com/@mui/material@9.5.0/docs/material-ui/react-stepper.md));Atlassian Progress tracker 要求「keep options to a single line of text, be short and concise (1-2 words)」([usage](https://atlassian.design/components/progress-tracker/usage));Ant Design Steps 5.27.4 在螢幕寬小於 532px 時自動改直式,看的是螢幕寬、不是外框寬([index.en-US.md#L54](https://github.com/ant-design/ant-design/blob/5.27.4/components/steps/index.en-US.md#L54))。各家都要求步驟名寫短;本 DS 取截斷的根據是 DS 自己的通則,不是外部做法的多寡。
- **來源**:AI 建議、user 採納。user 2026-11-26 第七輪決策卡 E12 回「照你建議」(AI 建議丙:單行截斷,被截斷時才出現完整名稱);前一輪 user 原問句「c不就是原本嗎？為何不選c?c不是比較建議的方式？」。同一則回覆另問連接線最短寬要不要改小(「可能最小寬度8px?你看怎樣好」):查證後 AI 建議水平 12,user 在畫面確認第一批 E12w 卡選「照 12 做」,定案與依據見上一節「Connector 幾何」(水平 12、垂直 24)。
- **閘**:`scripts/gates/browser/steps-connector-geometry-invariant.mjs` 水平三個場景(480 寬截斷不壓圓 + 水平線 ≥ 12 且步驟名被截斷時線 = 12 + 截斷才顯 tooltip、960 寬與修前同形、最後一步長名字不把前面擠成「…」);`--selftest` 在真建置上注入十一種破壞(含水平地板改回 24、改成 8;「拿掉截斷」與兩個地板注入在由實測字寬推導的窄寬上、本機字寬與 8px 字寬各一次,與機器字型無關),各自讓指定那一項紅,另跑三種綠面(字寬模擬到 8px 時修後的長名字場景、本機字寬與 8px 字寬時修後的推導窄寬場景都必須全綠)。

## header 為什麼沒有 aria-expanded

規則留在 `steps.spec.md`「A11y 預設」。

- **沒有 `aria-expanded` / `aria-controls`**(2026-09-30 拿掉;2026-07-05 `7e69aad7` 加的):header 點了是「跳到那一步」,不是切換一塊內容的顯示,WAI-ARIA disclosure trigger 的語意套上去會讓讀屏把導覽念成開合。目前那一步只由 `li` 的 `aria-current="step"` 說出來。對照:Carbon [`ProgressIndicator.tsx#L313-L348`](https://github.com/carbon-design-system/carbon/blob/7e1d5e5492fd70ab8ec901114898c12a374cea98/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L313-L348)—— 步是一顆 `<button>`,a11y 屬性只有 `disabled` / `aria-disabled` / `tabIndex`(其餘是 `type` / `className` / `onClick` / `onKeyDown` / `title` / `...rest`),全檔 0 個 `aria-expanded`;Cloudscape [`wizard-navigation.tsx#L137-L144`](https://github.com/cloudscape-design/components/blob/163e9b6f557905e06fdeced4dfeeedcb7564bbdb/src/wizard/wizard-navigation.tsx#L137-L144)—— 目前那一步是 `aria-current="step"` 的 `<span>`,全檔 0 個 `aria-expanded`。

## 為什麼不提供方向鍵

規則留在 `steps.spec.md`「A11y 預設」。

- **不提供方向鍵 roving**:採 native button sequential Tab(對齊 Carbon ProgressIndicator:每步原生 `<button>`、無方向鍵處理,[ProgressIndicator.tsx#L312](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L312));MUI / Angular Material 的「tablist + 方向鍵 roving」是另一派世界級做法(MUI [Stepper.js#L84-L101](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Stepper/Stepper.js#L84-L101) `role="tablist"` + `useRovingTabIndexRoot`;Angular Material [stepper.md#L215-L238](https://github.com/angular/components/blob/5856d87e9ebd802c6e608b9079f220ea9d5b84d1/src/material/stepper/stepper.md#L215-L238) 左右鍵切 step header、step header 是 `role="tab"`),本 DS 不採(避免把 `role=button` 改寫成 `role=tab` 的語義改動)。
