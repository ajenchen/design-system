# file-item.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/FileItem/file-item.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 滑過底色:撤回舊理由的出處

規則留在 `file-item.spec.md`「滑過」。

- **撤回的舊理由**(「三型態皆常駐錨點,加底色 = 雙重強調」):有框、有常駐底色的附件卡可點時照樣換底色 —— [shadcn Attachment](https://github.com/shadcn-ui/ui/blob/98a1fe67b439324ddc857f47fbdce056600a4329/apps/v4/registry/bases/radix/ui/attachment.tsx#L9)(`has-[>a,>button]:hover:bg-muted/50`,放了整卡觸發層才換);不可點的清單列不加滑過層 —— [Material Web list item](https://github.com/material-components/material-web/blob/cbd34a8921915af94d5ef65c2a69eece41d5b4f3/list/internal/listitem/list-item.ts#L161-L169)(`type="text"` 不渲染 ripple)。舊對照表(四個產品)沒有任何來源,一併撤回。不可點也上色的另一派([Ant Design Upload 文字清單](https://github.com/ant-design/ant-design/blob/4f9fe53933922d69f89bcd79de9de87b5124f522/components/upload/style/list.ts#L20-L32))與上面 user 原話不符,不採用。

## 錯誤說明裡的連結:滑過不變色的量測與出處

規則留在 `file-item.spec.md`「Description ReactNode 可含 clickable 元素」。

連結**沿用錯誤訊息的字色**、平常就有底線,**滑過不換色**(user 2026-09-26 選「乙 紅字 + 底線，滑過不變」)。底線是整句紅字裡唯一標出「這段可點」的訊號;滑過不必有變化(`ds-canonical/references/hit-area-canonical.md` 已同意的原則:點得到的地方不一定要有滑過變化)。**不可**寫 `hover:text-error-hover`:`--error-hover` 是紅色填色 `--error` 的配對,套在紅字上淺色會變淡(對比 7.2 → 3.3)、深色與 `--error-text` 同一格而完全不變。世界級同款:Polaris 放在 Banner 裡的 Link 自動 monochrome —— 「Makes the link color the same as the current text color and adds an underline」,平常與滑過都是 `color:inherit`([Link.out.css @13.9.5](https://cdn.jsdelivr.net/npm/@shopify/polaris@13.9.5/build/esnext/components/Link/Link.out.css))。顏色規則的例外寫在 `packages/design-system/src/tokens/color/color.spec.md`「不該用 `--{hue}-text` 的場景」。

## upload-manager 面板左右 / 上下留白的改法經過

規則留在 `file-item.spec.md`「List wrapper canonical(多 item 間距)」。

| compact(`surface=upload-manager`) | **左右 = 列自帶 `--layout-space-loose`**;上 `tight/2`、下 `tight/2 + 0.5rem`(0.5rem = 原 `py-2` 的下緣:文字↔bar 6 + bar 2),bar 離列底 `tight/2`。**2026-09-25 待辦總帳 B12 推翻 06-03 的「`px-0`、左右交給面板」**:可點的列滑過底色要鋪到面板左右邊,gutter 只能由列自己帶(見下方「item 與容器分工」) |
| rich(`surface=upload-manager`) | **左右 = 列自帶 `--layout-space-loose`、上下各 `tight/2`**(列高 = avatar 48 + tight)。06-03 的 `px-0 py-0` 同樣由 B12 推翻;上下補 `tight/2` 是為了滑過底色不貼縮圖(AI 推導) |
| **`surface=upload-manager`**(rich + compact,無邊框浮層面板)| `gap-0` | 縮圖↔縮圖、bar↔下一列文字仍是 tight(12px):**2026-06-03 圖五 user 校準的 12px**(rich 初版誤設 4px 後校正)不變,只是從「列間 gap」改由兩列各自的上下 `tight/2` 相加得出 —— 可點的列滑過底色上下相接,不在兩列之間留一條沒上色的縫(B12,AI 推導) |
| **Compact + `surface=form`** | `gap-1`(4px) | 統一 — 有 status only / 無 status only / mixed 都 gap-1(2026-04-23 user 指示簡化:原條件式「全上傳中 → 0 gap」是 consumer 心智負擔 + state 轉換時 fragile,故捨棄 0-gap)|
- **左右**:body `!px-0`,列自帶 `--layout-space-loose`(16px)→ item 內容左緣仍對齊 header 標題(x 與 06-03 相同),可點列的滑過底色則鋪到面板左右邊(`overlay-surface.spec.md` M11 state walk 三題:底色邊 = chrome 邊、內容對齊標題、內容離底色邊 ≥ loose)。**推翻 2026-06-03「左右交給面板」**:那時列沒有滑過底色;B12 後可點的列有了,底色若只到內容邊會貼著縮圖與文字(同檔「❌ 禁止:Item `px=0` 讓 content 直接觸 hover bg 邊」)。
- **上下:目標不變 = 上緣到第一列的「ink」(可見內容)、ink 到 ink 都是 `var(--layout-space-tight)`;最後一列的 ink → 面板底照 `packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md` 規則 4 第 4 列(面板不擋頁面、高度貼內容 → 與頂部同值),`file-item.spec.md`不另寫值**,通則仍是「容器該側 padding = tight − item 在該側自己的留白(ink inset)」。compact 最後一列的 ink 是進度條(有 status 就有,失敗列是空的軌道;絕對定位、疊在列的下內距裡)—— 錯誤說明字 → 面板底多出的那一段是「說明字 → 進度條」,不是收尾;`scripts/gates/browser/layout-body-edges-invariant.mjs` 把絕對定位的進度條算成最後一個內容來量。B12 後兩 mode 的列上下各自帶 `tight/2`(compact 的 bar 離列底 `tight/2`,見「Padding」)→ body 上下都給 `tight/2`、列間 gap 0,兩 mode 同一個 body 寫法;06-03 compact 的 `!pt-1` 上下不對稱(因 bar 貼列底)隨之取消。**為何用 `!`(important)**:沿用 List-as-region `!px-0` 與 06-03 `!pt-1` 的寫法 —— 覆寫的勝負不依賴 twMerge 對 arbitrary 值的分組判斷,也不依賴 Tailwind stylesheet 的生成順序。

## 焦點框 × 貼著列底的進度條:量測、對照與不走的改法

規則留在 `file-item.spec.md`「焦點框 × 貼著列底的進度條(2026-09-26)」。

**問題(實測)**:進度條本來就畫在框的**上面**,但它沒有把框蓋住 —— 軌道 `--secondary` 是半透明(淺色 6% 黑、深色 12% 白),框的藍從軌道透出來;填色 `--info` 又與框 `--ring` 同為 blue-6。聚焦時填色對軌道只剩 1.10:1(深色 1.17:1),平常是 4.55:1(深色 4.04:1);填色與框黏成一條,看不出進度從哪裡開始、到哪裡。

**規則**:進度條留在框的上面(user 2026-09-26 選的方向,逐字:「我喜歡墊在鍵盤焦點上的方向，依此方向仔細研究怎樣最好」),框在**進度條那一段挖空**,連同進度條兩端各多挖 2px 的縫(挖空與縫寬是 AI 研究後的建議,user 同日回「我覺得方向可以，確保整個設計符合我們一致的設計語言且不違背世界級的設計就照你建議」)。聚焦時底邊讀起來是「框|縫|進度條|縫|框」。

- **挖空,不是墊底色**:挖掉的地方露出的是真正在後面的東西(列自己的滑過色、卡片、面板、頁面),所以聚焦時進度條的每個像素與平常相同,任何底色上都對。墊一塊固定底色(例如 `--canvas`)只在那一種底上對:深色卡片上軌道會從平常的 `#383838` 變成 `#272727`;列正被滑過時也會少掉滑過色。改用「容器宣告自己底色」的變數也不行 —— 深色的 `--surface` 本身是白 8% 半透明,卡片放在浮層面板裡時真正的底是「面板 + 白 8%」,變數表達不了疊了幾層(實測軌道 `#383838` 對平常 `#4a4a4a`)。與 `packages/design-system/src/components/Avatar/avatar.spec.md`「頭像堆疊」選挖空、不畫外圈是同一個理由。
- **縫 = `--stack-gap`(2px)**:與全域外描邊離元件的間隙、頭像堆疊的縫、步驟條外圈的縫同一個 token —— DS 把「疊在一起的兩樣東西分開」的縫都是它(`tokens/uiSize/uiSize.css`;設計理由住 `packages/design-system/src/components/Avatar/avatar.spec.md`「頭像堆疊」段,2026-09-26 抽成 token 前是 6 處字面值)。縫讓同色的藍分開:進度的起點(填色左端)與框的底邊之間隔著一道底色,不再黏成一條;進度條右端與框之間同樣留縫,兩端對稱。
- **世界級對照**(一手原始碼,釘版本):同色的兩樣東西相鄰時,用一道底色的縫分開 —— Material 的線性進度條在填色與軌道之間留 4dp 的縫(MDC-Android 1.14.0 `app:indicatorTrackGapSize`:「size of the gap between the indicator and the track, 4dp by default」,[ProgressIndicator.md#L317-L325](https://github.com/material-components/material-components-android/blob/1.14.0/docs/components/ProgressIndicator.md#L317-L325)),而且那道縫是**不畫**,軌道從填色尾端加上縫之後才開始畫([DeterminateDrawable.java#L373-L391](https://github.com/material-components/material-components-android/blob/1.14.0/lib/java/com/google/android/material/progressindicator/DeterminateDrawable.java#L373-L391))—— 與本段的挖空同一種做法。IBM Carbon 的按鈕焦點框與主色填色同藍時,中間墊一道 `$background` 內線(`inset 0 0 0 $button-border-width $background`,[button/_mixins.scss#L133-L137 @v11.117.0](https://github.com/carbon-design-system/carbon/blob/v11.117.0/packages/styles/scss/components/button/_mixins.scss#L133-L137));那是固定底色 token,本段不採用固定底色的理由見上一條。
- **怎麼做到**:框改畫在與列同形同大的 `::before`「框圖層」上(`FILE_ITEM_RING_LAYER_CLASS`),遮罩只挖這一層(`fileItemRingCutoutStyle`,位置與進度條同源 —— 都讀 `compactBarInset`)。框若畫在列本身,列是進度條的祖先,遮罩會連進度條一起挖掉。線寬、顏色、往內 2px、圓角全部照舊是 `focus-ring-inset`,不是第四種幾何(`ds-canonical/references/focus-canonical.md`「框怎麼畫」框圖層列)。FileUpload 的清單列用同一個框圖層與同一個遮罩(`packages/design-system/src/components/FileUpload/file-upload.spec.md`「A11y 預設 › 檔案清單鍵盤」)。
- **代價(寫明)**:框的底邊在進度條那一段(含兩端縫)不畫,框在那一段由進度條本身接上;框的上、左、右三邊與底邊兩端(含圓角)完整。這是「進度條留在框上面」這個方向本身的代價,不是實作取捨。
- **平常的樣子一個像素都不動**:框圖層只在聚焦時有東西可畫,遮罩也只作用在這一層;進度條的位置、顏色、高度都不變(user 2026-09-26:「我他媽不想要動到這邊的一般視覺」)。
- **列尾按鈕(2026-12-11,BL-179;適用範圍比上面的框圖層寬)**:compact 列有 `status` 而且只有檔名一行(沒有說明)時,列尾每一顆鈕(狀態格的下載 / 重試換位鈕、`actions` 裡的刪除 / 移除 / ⋯)的焦點框往內畫(`focus-ring-inset`)。量法照 `ds-canonical/references/focus-canonical.md`「問題二」:列尾對齊的那一行就是緊貼進度條的那一行,鈕底到進度條頂 3.09px < 4,往外 4px 的框會壓到進度條約 0.9px;進度條在上傳中的列是「正當障礙」(拿掉畫面就壞),把鈕抬高又會動到平常的樣子(上一條)→ 往內。form 與 upload-manager 兩種 surface 實測都是 3.09px,都適用;有說明(compact 只有錯誤說明)時列尾在第一行、離進度條 20.69px,rich 的列尾離進度條 14.11px,兩者照全域往外。往內的決定由 FileItem 承擔(寫在列尾盒上,`file-item.tsx` `rowEndAboveBar`),鈕本身維持預設往外(focus-canonical.md「同一個底層元件被另一個元件放進貼邊的位置」);FileUpload 清單列的移除鈕走同一個列尾,一起適用。本條是 AI 依既有判準推導(判準原句是 user 2026-09-07 逐字,見 focus-canonical.md「問題二」),不是 user 拍板。
- 不走的其他改法(逐條對應的規則):聚焦時把填色換成別的顏色 → `focus-canonical.md`「一個項目只有一個指示器」且狀態色被改掉;框往內多退 → 同檔「只准三種幾何」禁手寫其他退距;聚焦時把進度條抬離框 → 不是 user 選的方向。

## 狀態圖示與動作共用一格的理由

規則留在 `file-item.spec.md`「Status ↔ Action hover-swap（passive → active affordance）」。

世界級 DS 的幾何鐵律:**同一 flex 列的互動元素必須有統一 box 尺寸**,gap token 才能如實呈現。
**為什麼值得這麼做**:
- passive 階段清楚告知使用者檔案狀態(✓ / ✗ 顏色強訊號)
- hover 階段立即提供相應行動(completed → 下載 / error → 重試),不需另外挪位置做按鈕
- 符合「改一處看多處」的 design system primitive 思維:passive + active 共用 slot,不讓使用者多認一處

## 列尾改對兩行字中間的經過(2026-12-09)

規則留在 `file-item.spec.md`「Suffix 24px 閾值」。

rich 的縮圖靠上見上方「Rich Avatar 對齊的明文例外」;列尾不跟著靠上。2026-12-09 前 rich 的列尾一律對檔名那一行(比兩行字的中間高 8.8px),user 同日看過示意後定成現在這樣:縮圖、檔名、進度條、列高都不動,只有列尾下移。

## 整列焦點框為什麼是內描邊:逐條推導

規則留在 `file-item.spec.md`「A11y 預設」。

- **Row primary action 鍵盤可達且不 nested-interactive**:傳 `onClick` 時，row 保持非互動容器並保留整列 pointer hit area；另渲染與 trailing actions 同層的透明 full-row native button（pointer-events none，只承接 Tab / Enter / Space），focus-visible 的框畫在 row 上(往內畫的內描邊;form 的 compact 列有 `status` 時畫在 row 的 `::before` 框圖層、進度條那段挖空,見「焦點框 × 貼著列底的進度條」)。**為什麼是內描邊,理由是結構性的**:拿到焦點的是那顆 `opacity-0` 的透明整列 button,它自己畫不出框,所以指示器改畫在 row 上 —— 這正是 `ds-canonical/references/focus-canonical.md` 認可的「指示器畫在別的元素上,而且必須指得出承擔者」形狀,承擔者就是 row。而全域外描邊只作用在「被聚焦的那個元素」身上,套不到非焦點的 row;能掛在 row 上的只有 `focus-ring-inset` 與填色專用的 `focus-ring-inset-emphasis`,row 不是主色填色 → `focus-ring-inset`。**不是**因為四周淨空(表單的列間 4–8px;上傳管理器的列 2026-09-25 起鋪滿面板、列間 0 —— 兩種幾何都一樣用內描邊),**也不是**因為捲動容器會裁切(捲動與否明文不進判準)。幾何 SSOT = `ds-canonical/references/focus-canonical.md`「框怎麼畫」。`actionAriaLabel` 預設「開啟 {name}」且可由 consumer 覆寫。Primary button 與下載／重試／移除皆為 sibling，禁止把 row 本身改成 `role="button"` 包住互動後代。
