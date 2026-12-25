# avatar.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Avatar/avatar.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 名片裡「看完整資料」必含的說明

規則留在 `avatar.spec.md`「Avatar HoverCard 原則(DS-wide canonical,必遵守)」。

**`onViewMore` 為 hover context 必含**(2026-04-23 canonical):
hover ProfileCard 是 preview,所有 preview 必提供「看完整資料」的路徑。
經 `PersonData` 浮出的名片由 `onViewProfile` 傳入(= 名片的 `onViewMore`),這顆鈕恆在(user 2026-12-22「通常名片都要接」);產品還沒接時不藏起來、也不改成停用,按了不做事,開發模式印提醒。
缺 `onViewMore` 使用者點不到完整 profile → hover 成單向死路。詳 `packages/design-system/src/components/ProfileCard/profile-card.spec.md`「View more」canonical；該 action 是從 preview 進入完整資料的必要路徑。

## 人員頭像一律出名片的理由

規則留在 `avatar.spec.md`「Avatar HoverCard 原則(DS-wide canonical,必遵守)」。

**為何 hover → profile 是 default,不是 opt-in**:人員頭像(或 username)是確認「這是誰」最常見的入口,滑過就看得到人員卡、不必離開當前畫面;改成 consumer 逐處開啟,同一個人會在有的畫面看得到、有的看不到。

## 實體頭像不套人員名片的對照

規則留在 `avatar.spec.md`「Avatar HoverCard 原則(DS-wide canonical,必遵守)」。

- Entity avatar(專案 / 組織 logo / app icon)— 不代表人員,**不自動套 ProfileCard**(ProfileCard 是人專用內容模板:64px 圓形 + presence 狀態 + Chat/通話 動作,實體沒有)。但 `hoverCard` prop 本身是**通用行為**(型別 `React.ReactNode`,avatar.tsx `AvatarProps.hoverCard`),entity / square avatar **仍可配 hoverCard 顯示其他內容**(如實體資訊卡);此時 focus ring 自動跟隨 square 形狀(rounded-md)。未來若需實體資訊卡,做成**平行的內容元件**(對齊 Atlassian `ProfileCard` / `TeamProfileCard` 分離([@atlaskit/profilecard@27.6.0 index.d.ts](https://unpkg.com/@atlaskit/profilecard@27.6.0/dist/types/index.d.ts) 兩者各自 export)+ GitHub `data-hovercard-type` 各 type 獨立內容(github.com 實際 DOM 2026-11-05 讀回:`data-hovercard-type="user"` 指向 `/users/<id>/hovercard`、`"issue"` 指向 `/<repo>/issues/<n>/hovercard`,例 https://github.com/shadcn-ui/ui/pull/1)),**不泛化 ProfileCard**。

## 鍵盤可達的補修經過(2026-04-22 / 07-06 / 07-07)

規則留在 `avatar.spec.md`「Avatar HoverCard 原則(DS-wide canonical,必遵守)」。

**為什麼必 default**:Person avatar 單獨無 context(只有照片 + 首字),user 不知是誰;opt-in 模式會讓一半 consumer 忘記加,DS 品質不可控。**違規檢測(M10 proactive scan)**:`grep '<Avatar.*alt=\{'` 全 src,檢查 person name(非 entity)alt 且沒 `hoverCard` prop 者;目前無專用 hook,靠 grep 掃描。

**Keyboard 可達 canonical(2026-04-22 D4 UX audit 補齊)**:
當 Avatar 有 `hoverCard` prop,Avatar wrapper **必 keyboard focusable**,讓 keyboard-only user 也能看到名片(只能看:裡面的按鈕鍵盤到不了,這些動作要另有鍵盤可達的入口,`packages/design-system/src/components/HoverCard/hover-card.spec.md`「A11y 預設」)。Avatar 元件內部自動套:
- `tabIndex=0`(可 Tab 到;focus 時 Radix hover-card 自動開卡)
- `role="img"` + `aria-label`(取 `alt`)——2026-07-07 CI axe 補修:aria-label 掛在無 role 的 generic `<div>` 是 ARIA 禁用組合(axe `aria-prohibited-attr`,serious);Avatar 語義本質 = 身份圖像,`role="img"` 讓命名合法、子孫自動 presentational、不對 AT 承諾任何互動行為
- 全域 `:focus-visible` 外描邊(往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」;元件不寫任何 focus class,wrapper 只依 `shape` 帶 `rounded-full` / `rounded-md` 讓外描邊圓角跟隨形狀)(keyboard focus 視覺 indicator)
- **不掛 `role="button"` / `aria-haspopup`**(2026-07-06 拆除;登記簿查無這一條 user 原話,來源不明):原本宣告了卻無 Enter/Space 行為、無 `aria-expanded` = 對 AT 的空承諾(D4 finding);對齊 Radix hover-card 官方(刻意零 popup ARIA,定位 sighted-user 輔助)+ GitHub hovercard(trigger 無 popup ARIA:github.com 實際 DOM 2026-11-05 讀回,觸發連結只有 `role="link"` + `data-hovercard-type` / `data-hovercard-url`,無 `aria-haspopup` / `aria-expanded`,例 https://github.com/shadcn-ui/ui/pull/1)
- 若無 `hoverCard` → 純展示 `<div>` 不 focusable(避免 tabTrap 噪音)

Rationale:Radix `HoverCardTrigger asChild` 不自動加 tabIndex 給 non-focusable child。若 Avatar wrapper 是 `<div>` 沒 tabIndex,keyboard user 無法 reach ProfileCard content,違反 WCAG 2.1.1(Keyboard)。此 canonical 確保 DS-wide「person avatar → ProfileCard」keyboard 可達,且 ARIA 只宣告真的有的行為。

## 外框靠行頂的實量(0.1.0-beta.168)

規則留在 `avatar.spec.md`「放進一行字裡(2026-12-19,BL-609)」。

**外框靠行頂(`align-top`)**:外框是沒有字的行內盒(`inline-flex`),照預設的基線放時,盒底坐在字的基線上,那一行底下多出字母下伸那一截(0.1.0-beta.168 實量:設計規格表格格子裡 20–40 的頭像 45 → 40、32 的 35.59 → 32,HoverCard 展示一般 div 裡 37 → 32)。靠行頂後外框從那一行的頂開始;父層是 flex / grid 時(列的前綴、`ItemPrefix`、頭像疊)vertical-align 不起作用,畫面不變。同 `packages/design-system/src/components/PeoplePicker/person-display.tsx` 多人頭像疊根元素的寫法。

## 停用欄位裡的頭像變淡的機制

規則留在 `avatar.spec.md`「Disabled」。

Avatar 包在 disabled Field wrapper context 內時，會經 `useResolvedFieldDisabled()`（讀 `fieldCtx.disabled`，**涵蓋 `<Field disabled>` 與 `<Field mode="disabled">` 兩者**）**自己**套 `opacity-disabled`（= `var(--opacity-disabled)`，0.45）self-dim（**認 `fieldCtx.disabled`，與其他 field 控件的 disabled cascade 統一**——`<Field disabled>` 內 PeoplePicker 人名變灰時 avatar 同步變淡，視覺一致）；沒包在 Field wrapper 內的 standalone Avatar（ProfileCard / FileItem / HoverCard / Dialog 等 display 場景）維持原樣不變（`fieldCtx=null` → 不觸發）。Avatar 不提供自身 `disabled` prop。詳見 `color.spec.md` 的 Disabled 狀態。

## 狀態點與計數由擇一改成可並存(2026-06-01)

規則留在 `avatar.spec.md`「Overlay:Status dot + Count badge(可並存,不同角)」。

Avatar 支援兩個 overlay API(`status` 右下 presence / `badgeCount` 右上 count),**可同時並存**(理由見下方「為什麼可並存」)。

> **2026-06-01 修正**:原「擇一不並存」(AR22)決策與 `badge.spec.md`(明文「Avatar 可疊兩個 badge」)+ `avatar.tsx`(兩個 prop 各自獨立 render,從未 type-level 互斥)三方衝突。依兩者語義不同(presence = 此人狀態、count = 此對話未讀量,分屬不同角)+ user 拍板,統一為「**可並存(視覺照舊,code 不變)**」。

**為什麼可並存(且不同角)**:presence(右下,跟著臉看)是「這個人的線上狀態」,count(右上,視覺掃描 inbox 的自然落點)是「此對話的未讀量」——語義不同、不同角。**signal crowding** 原則真正禁止的是「**同一角疊兩個同類 indicator**」(如右上同時塞 count + dot),不是「不同角、不同語義」的兩個訊號。所以本 DS 讓兩者並存、但永遠分在兩個角,不疊在同一角。

## 狀態點不用 Badge 的理由

規則留在 `avatar.spec.md`「Overlay:Status dot + Count badge(可並存,不同角)」。

**為什麼 status 做 Avatar 內部 SVG 而不是 `<Badge dot>`**:兩者語義完全不同——presence 是「這個人的狀態」,Badge 是「計數 / 通知緊急度」。若用 Badge 承載 presence,color token 會混用(Badge 有 low/medium/high/critical 對應緊急度,presence 有五種狀態,見「Status 形狀(五態)」;強行映射會失真);brand 也無法獨立調 presence 色而不動 Badge 色。(Fluent 2 是另一種切法:presence 用 badge 套件裡專用的 `PresenceBadge`,掛在 Avatar 的 `badge` slot —— [Avatar.types.ts#L1](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/Avatar/Avatar.types.ts#L1)、[#L49](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/Avatar/Avatar.types.ts#L49);它同樣不拿計數用的 Badge 承載 presence,但元件住在 badge 套件,不是 avatar 自有 primitive。)

## 五種狀態形狀的外部對照

規則留在 `avatar.spec.md`「Status 形狀(五態)」。

- **世界級對照**:五種外觀與順序同 Teams([Presence states in Teams](https://learn.microsoft.com/en-us/microsoftteams/presence-admins) 的表:綠勾 Available、紅實心 Busy、紅圈白線 Do not disturb、黃時鐘 Away、灰圈加叉 Offline;同頁「most available to least available」的順序);值寫成 `do-not-disturb` 同 Fluent `PresenceBadgeStatus`([PresenceBadge.types.ts#L4-L12](https://github.com/microsoft/fluentui/blob/8830c10bfb2f4c1bdd540287b09713b9679cd1ad/packages/react-components/react-badge/library/src/components/PresenceBadge/PresenceBadge.types.ts#L4-L12));一個狀態一個小 SVG 形狀同 Atlassian Avatar presence([presence.js](https://unpkg.com/@atlaskit/avatar@31.0.9/dist/es2019/presence.js) 第 32–42 行 `getPresence` 四種狀態各回一個圖、第 63 行 `viewBox 0 0 8 8`)。

## PresenceDot 的命名與外部對照

規則留在 `avatar.spec.md`「PresenceDot(公開零件)」。

- **命名(三重 test)**:(1) DS 詞彙已有 presence(`avatar.spec.md`「Status 顏色 token(presence namespace)」)與 dot(`avatar.spec.md`「Status dot」);(2) presence:Fluent `PresenceBadge`([PresenceBadge](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-badge/library/src/components/PresenceBadge))、Atlassian `Presence`([@atlaskit/avatar 型別出口](https://unpkg.com/@atlaskit/avatar/dist/types/index.d.ts));dot:Ant Design Badge `status`「Set Badge as a status dot」([Badge API](https://ant.design/components/badge))、MUI Badge `variant` 的 `'dot'`([Badge API](https://mui.com/material-ui/api/badge/));(3) 不叫 `PresenceBadge`:本 DS 的 Badge 是計數 / 通知緊急度(上方「為什麼 status 做 Avatar 內部 SVG 而不是 `<Badge dot>`」),同字不同義。
- **世界級對照**:presence 單獨做成公開元件、頭像上畫同一個 —— Fluent `PresenceBadge`(掛在 Avatar 的 `badge` slot)、Atlassian `@atlaskit/avatar` 具名匯出 `Presence`(兩者網址同上一條)。

## 計數固定用紅色的理由

規則留在 `avatar.spec.md`「Count badge 實作」。

**為什麼預設 `critical`(紅)**:計數 on avatar 在世界級 chat app 的慣例就是「待處理未讀」,紅色是約定俗成的 attention 色;目前只有紅色:縫要從圓上挖,只有元件內建的計數做得到,自己疊一顆 `<Badge>` 沒有縫,不要這樣做(不開 prop 避免多選擇認知負擔)。

## 堆疊由外圈改挖空的經過與實測(2026-09-26)

規則留在 `avatar.spec.md`「頭像堆疊(疊在一起時)」。

**重疊量 token `--avatar-stack-overlap`**(頭像的值,2px):第 2 顆起往左疊的量。讀者:`avatar.tsx` 遮罩幾何與項目位移(讀程式對照常數 `AVATAR_STACK_OVERLAP_PX`)、PeoplePicker 編輯態標籤 wrapper `-ml-[var(--avatar-stack-overlap)]`。宣告住本資料夾 `avatar.css`(2026-11-11 從 `tokens/uiSize/uiSize.css` 搬來,user 2026-11-10 token「2甲」第三批;名字與值不變)。CSS 值與 `AVATAR_STACK_OVERLAP_PX` 由 `scripts/tools/token-twin-invariant.mjs` 機械鎖住相等(只改一邊 CI 會紅)。值與用法依 `packages/design-system/src/tokens/token-system.spec.md` 規則 1「主人決定三件事:住處、名字開頭、說明它的規格」登記在本段(稽核 P15)。挖空的縫 `--stack-gap` 是共用刻度,住 `uiSize.spec.md`「Stack Gap」。

**為什麼挖空、不畫外圈**(2026-09-26 採用,紀錄見待辦總帳 L3 與「其餘建議」條):

- 舊做法(2026-04-02 起)每顆加 2px 外圈、圈色寫死 `--surface`。外圈只擋得住「圈」的那一段,擋不住重疊處:上面那顆的半透明底色直接疊在下面那顆上,透出下面那顆(2026-09-26 AI 實測,重疊處與「把下面那顆藏起來」相比:淺色灰疊灰差 9–10、深色差 17(0–255 通道差);示範 story 的 `+N` 疊在受控單色照片上差 170–215)。
- 圈色寫死 `--surface` 只在白底正確:深色主題 `--surface` 本身是白 8% 半透明,圈變成一道比頭像還亮的月牙;唯讀欄位(`--bg-readonly`)或滑過的表格列上,每顆外面多一圈白邊。
- 挖空與背景色無關,不需要為每種背景另建不透明 token(`tokens/README.md` 建 token 前先質疑是否真需要)。換成不透明底色的做法,2026-09-26 AI 模擬實測在唯讀欄位上灰頭像與欄位同色、在深色比欄位暗。

**縫寬 2px 是 AI 推導**:與舊外圈同寬(白底上看起來與舊版相同),也與 DS 其他「把疊上去的東西分開」的縫同寬(`avatar.spec.md`「Status dot 尺寸與比例」、「Count badge 實作」、上傳列的進度條與焦點框、步驟條外圈、全域焦點框往外畫的間隙)—— 這個值 2026-09-26 抽成 token `--stack-gap`(`tokens/uiSize/uiSize.css`;JS 雙生 `tokens/uiSize/stack-gap.ts`,由 `scripts/tools/token-twin-invariant.mjs` 鎖住兩邊相等),本段是它設計理由的住所。Primer 的縫是 1px([AvatarStack.module.css#L3](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L3)「`--avatar-border-width: 1px`」)。

## 堆疊外圈派的對照

規則留在 `avatar.spec.md`「頭像堆疊(疊在一起時)」。

外圈派(MUI / Fluent / Ant)的圈色都是一個固定的底色 token(MUI [AvatarGroup.js#L42](https://github.com/mui/material-ui/blob/v9.4.0/packages/mui-material/src/AvatarGroup/AvatarGroup.js#L42)、Fluent [useAvatarGroupItemStyles.styles.ts#L59-L61](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/AvatarGroupItem/useAvatarGroupItemStyles.styles.ts#L59-L61)、Ant [avatar/style/index.ts#L176-L185](https://github.com/ant-design/ant-design/blob/6.6.5/components/avatar/style/index.ts#L176-L185))。**AI 推導**:這與 DS 舊做法同一類,只在那個底色上看起來是縫;本 DS 的欄位有唯讀底、表格有滑過底、深色 `--surface` 半透明,所以選挖空(Primer,[AvatarStack.module.css#L168-L194](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L168-L194))。此取捨由 AI 依上述實測整理後提出,採用紀錄同上。
