---
component: Avatar
family: self-contained
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isMatrixHeavy
benchmark:
  - MUI Avatar: github.com/mui/material-ui/tree/master/packages/mui-material/src/Avatar
  - Ant Design Avatar: github.com/ant-design/ant-design/tree/master/components/avatar
  - Polaris Avatar: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Avatar
---


# Avatar 設計原則

## 定位

Avatar 是視覺身份標識——代表一個人、一個實體（專案、組織、App）。不是裝飾。

**Layout Family**：非上述 family — self-contained primitive（獨立視覺，無 slot 結構）。

**實作基礎**：純視覺 atom——img + 文字 fallback 組合，無 external primitive base。Radix 有 Avatar primitive 但只提供 fallback 邏輯，本 DS 直接用 native `<img>` + CSS + 錯誤處理已足夠，避免多一層依賴。

---

## 何時用

- **人員識別**：留言者頭像、指派者、作者、團隊成員列表
- **組織 / 專案識別**：workspace logo、專案 icon、app 身份
- **列表項目的主視覺 prefix**：通訊錄、成員管理、chat room 列表
- **滑過顯示人員名片**：人員頭像一律觸發(見下方「Avatar HoverCard 原則」);帶連結的文字人名也可觸發,一般文章內的純文字人名不加(user 2026-10-21 D11)

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 抽象概念 icon（設定、通知、搜尋）| Lucide Icon | Avatar 代表實體身份，icon 代表動作 / 概念 |
| 純文字的 name chip（「Ada Chen」單獨顯示）| `Tag` / 純文字 | Avatar 是視覺 + fallback 文字，純文字 label 用 Tag |
| 人員資訊卡（name + title + actions）| `ProfileCard`（內部含 Avatar）| ProfileCard 是組合元件，Avatar 是其中的身份 prefix |
| 通知計數指示 | `Badge`（可疊加在 Avatar 右上）| Avatar 承載身份，Badge 承載計數 |

---

## Avatar HoverCard 原則(DS-wide canonical,必遵守)

**任何 person avatar,hover 必出現 ProfileCard(HoverCard)。預設行為,不 opt-in**。

**消費者實作 canonical**:
```tsx
<Avatar
  size={40}
  src={person.avatarUrl}
  alt={person.name}
  // buildPersonProfileCard(PeoplePicker/person-display.tsx)= 全 DS 人員名片的唯一建構器,
  // PeoplePicker / DataTable 人員格同一支;名片內含 ProfileCardDefaultActions(onChat / onCall)
  // 與預設欄位(id / employeeNumber)
  hoverCard={buildPersonProfileCard({
    ...person, // name / avatarUrl / description(部門｜ID｜員工編號)/ status / id / employeeNumber
    onChat: () => openChat(person.id),
    onCall: () => startCall(person.id),
    // ↓ hover context 必含 View more:hover 只顯示精簡資料,user 需要 escape hatch 到完整 profile 頁
    onViewProfile: () => navigate(`/people/${person.id}`),
  })}
/>
```

**`onViewMore` 為 hover context 必含**(2026-04-23 canonical):
hover ProfileCard 是 preview,所有 preview 必提供「看完整資料」的路徑。
經 `PersonData` 浮出的名片由 `onViewProfile` 傳入(= 名片的 `onViewMore`);沒傳就不畫這顆鈕,不會畫一顆按了沒反應的。
缺 `onViewMore` 使用者點不到完整 profile → hover 成單向死路。詳 `../ProfileCard/profile-card.spec.md`「View more」canonical；該 action 是從 preview 進入完整資料的必要路徑。

**適用範圍(ALL person avatars,無例外)**:PeoplePicker tag / table cell 頭像 / sidebar user / comment author / avatar 堆疊 / Dialog·Sheet member list / FileItem rich author / Menu·Dropdown assignee·owner / chat·thread·notification 頭像。

**為何 hover → profile 是 default,不是 opt-in**:人員頭像(或 username)是確認「這是誰」最常見的入口,滑過就看得到人員卡、不必離開當前畫面;改成 consumer 逐處開啟,同一個人會在有的畫面看得到、有的看不到。

**例外(ProfileCard 不適用,但 hoverCard 通用行為仍可用)**:
- Entity avatar(專案 / 組織 logo / app icon)— 不代表人員,**不自動套 ProfileCard**(ProfileCard 是人專用內容模板:64px 圓形 + presence 狀態 + Chat/通話 動作,實體沒有)。但 `hoverCard` prop 本身是**通用行為**(型別 `React.ReactNode`,avatar.tsx `AvatarProps.hoverCard`),entity / square avatar **仍可配 hoverCard 顯示其他內容**(如實體資訊卡);此時 focus ring 自動跟隨 square 形狀(rounded-md)。未來若需實體資訊卡,做成**平行的內容元件**(對齊 Atlassian `ProfileCard` / `TeamProfileCard` 分離([@atlaskit/profilecard@27.6.0 index.d.ts](https://unpkg.com/@atlaskit/profilecard@27.6.0/dist/types/index.d.ts) 兩者各自 export)+ GitHub `data-hovercard-type` 各 type 獨立內容(github.com 實際 DOM 2026-11-05 讀回:`data-hovercard-type="user"` 指向 `/users/<id>/hovercard`、`"issue"` 指向 `/<repo>/issues/<n>/hovercard`,例 https://github.com/shadcn-ui/ui/pull/1)),**不泛化 ProfileCard**。
- Bot / automated account avatar(Atlas / Octocat 等)— 本 DS 後續視需求決

**為什麼必 default**:Person avatar 單獨無 context(只有照片 + 首字),user 不知是誰;opt-in 模式會讓一半 consumer 忘記加,DS 品質不可控。**違規檢測(M10 proactive scan)**:`grep '<Avatar.*alt=\{'` 全 src,檢查 person name(非 entity)alt 且沒 `hoverCard` prop 者;目前無專用 hook,靠 grep 掃描。

**Keyboard 可達 canonical(2026-04-22 D4 UX audit 補齊)**:
當 Avatar 有 `hoverCard` prop,Avatar wrapper **必 keyboard focusable**,讓 keyboard-only user 也能 reach ProfileCard popover。Avatar 元件內部自動套:
- `tabIndex=0`(可 Tab 到;focus 時 Radix hover-card 自動開卡)
- `role="img"` + `aria-label`(取 `alt`)——2026-07-07 CI axe 補修:aria-label 掛在無 role 的 generic `<div>` 是 ARIA 禁用組合(axe `aria-prohibited-attr`,serious);Avatar 語義本質 = 身份圖像,`role="img"` 讓命名合法、子孫自動 presentational、不對 AT 承諾任何互動行為
- 全域 `:focus-visible` 外描邊(往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」;元件不寫任何 focus class,wrapper 只依 `shape` 帶 `rounded-full` / `rounded-md` 讓外描邊圓角跟隨形狀)(keyboard focus 視覺 indicator)
- **不掛 `role="button"` / `aria-haspopup`**(2026-07-06 拆除;登記簿查無這一條 user 原話,來源不明):原本宣告了卻無 Enter/Space 行為、無 `aria-expanded` = 對 AT 的空承諾(D4 finding);對齊 Radix hover-card 官方(刻意零 popup ARIA,定位 sighted-user 輔助)+ GitHub hovercard(trigger 無 popup ARIA:github.com 實際 DOM 2026-11-05 讀回,觸發連結只有 `role="link"` + `data-hovercard-type` / `data-hovercard-url`,無 `aria-haspopup` / `aria-expanded`,例 https://github.com/shadcn-ui/ui/pull/1)
- 若無 `hoverCard` → 純展示 `<div>` 不 focusable(避免 tabTrap 噪音)

Rationale:Radix `HoverCardTrigger asChild` 不自動加 tabIndex 給 non-focusable child。若 Avatar wrapper 是 `<div>` 沒 tabIndex,keyboard user 無法 reach ProfileCard content,違反 WCAG 2.1.1(Keyboard)。此 canonical 確保 DS-wide「person avatar → ProfileCard」keyboard 可達,且 ARIA 只宣告真的有的行為。

**Status dot a11y(2026-04-22 D4 UX audit 調整)**:Avatar status dot 內部 span 從原 `role="status"` + `aria-label="presence: online"` 改為 `aria-hidden`。Rationale:`role="status"` 是 live region,多 Avatars(member list / mention picker)會造成 SR 洪水噪音;presence 資訊應整合進 parent avatar 的 `aria-label`(Fluent 2 Avatar 同做法:presence badge 併進頭像自己的名稱 —— [useAvatar.tsx#L142-L150](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/Avatar/useAvatar.tsx#L142-L150)「Resolve aria-label and/or aria-labelledby, including the badge」)— consumer 傳 `alt` 時自帶語意(e.g. `alt="Alan Chen (online)"`)。

### 溢出人員列表（+N）

Avatar 堆疊的「+N」hover 也出 **HoverCard**（不是 Tooltip）——列表內 person tag 需要 dismiss 互動、每個 person tag hover 需再出 name card（嵌套 HoverCard），Tooltip 非互動不支援。架構：`+N → HoverCard（人員列表）→ 每個人名 → HoverCard（name card）`。`+N` 在堆疊裡的位置與畫法見下方「頭像堆疊(疊在一起時)」段。

### 純文字截斷 vs 人員頭像

| 被截斷的內容 | Hover 顯示 | 元件 |
|---|---|---|
| 人員頭像 | name card（完整資訊 + 操作） | HoverCard |
| 純文字（檔名、標題） | 完整文字 | Tooltip |

---

## 三種內容模式

按優先順序：

| 模式 | 觸發條件 | 內容 | 用途 |
|---|---|---|---|
| **Image** | 有 `src` | 圖片填滿 | 照片、上傳頭像 |
| **Icon** | 有 `icon` 或 src 載入失敗且無 alt | LucideIcon 在底色背景 | 類別標識、預設頭像 |
| **Text** | 有 `alt` 且無 src/icon | 首字大寫 | 無照片時的 fallback |

---

## 尺寸

`size` 接受 **數字（px）** 或字串 **`'fill'`**。**不提供預設尺寸名稱**——尺寸由消費元件（item-layout 系統）決定。

### 兩種模式

| `size` 值 | 行為 | 何時用 |
|----------|------|------|
| `number`（預設 32） | Avatar 寫死為固定 px 尺寸 | 獨立使用、需要明確尺寸時 |
| `'fill'` | Avatar 填滿父容器（`width:100% height:100%`），icon 用 60% 寬高、文字用 `50cqi`（container query inline-size） | 父容器已決定尺寸、又不是列的前綴時(列的前綴用 `<ItemAvatar>`,見下) |

**外框 = 可見圓（`size` 為 `number` 時的硬契約）**：Avatar 最外層節點的寬高必須等於 `size` 指定的可見尺寸，不得被父容器沿交叉軸拉伸（`size='fill'` 是唯一例外，它的語意就是填滿父容器）。三件事全部以這個外框為基準，所以外框一被撐大就同時壞三處：狀態圓點與 `badgeCount`（相對外框絕對定位）、`:focus-visible` 焦點框（畫在外框的 border box 上，外框帶 `rounded-full`，被撐寬會變成膠囊）、以及 `hoverCard` 的浮層錨點（Radix 以外框量位置，外框變寬浮層就橫向偏移）。**只寫 `shrink-0` 不足**：它只擋主軸收縮，擋不住交叉軸拉伸（直向 flex 會拉寬，grid 格子由 `justify-self` 管、`align-self` 也碰不到），所以固定尺寸模式必須另外鎖寬。機械閘 `scripts/gates/browser/avatar-anchor-box-invariant.mjs`：每個 hover-card trigger 的 Avatar，外框 box 與內層 `[data-avatar-size]` box 的差需 ≤ 0.5px。

**為什麼有 `'fill'` 模式**：父容器已經決定了大小(例:自訂的格子、縮圖框)時,Avatar 被動填滿,內部 icon / 文字透過 container query 跟著縮放。**列的前綴不用它**:選單、名單、表單選項的頭像一律用 `<ItemAvatar>`(或 MenuItem / SelectionItem 的 `avatar`)—— 尺寸照 `../../patterns/element-anatomy/item-anatomy.spec.md`「Avatar 尺寸選擇」查表,傳給 Avatar 的是數字,外框 = 可見圓的契約照常成立。

### 內部元素比例

不論哪個模式，內部 icon 和 text 都按相同比例：

| 元素 | 公式 | 範例（size=32） |
|---|---|---|
| Icon | `round_even(size × 0.6)`（fill 模式用 `width:60% height:60%`） | 20px |
| Text fallback 字體 | `round(size × 0.5)`（fill 模式用 `font-size:50cqi`） | 16px |

- Icon 60%:圖示四周各留 20% 內距,和 Text 50% 一樣讓內容與圓形保持一致留白;`round_even` 取偶數讓圖示在圓心置中、不出半像素
- Text 50%：讓 initials 與圓形留出一致內距，且自動對齊本 DS 字體 scale（10→12→16→20px）

### 常用尺寸參考

由 item-layout 消費元件決定：

| 場景 | Avatar 用法 |
|---|---|
| 選單 / 名單 / 表單選項的前綴 | `<ItemAvatar>`(自動查 `../../patterns/element-anatomy/item-anatomy.spec.md`「Avatar 尺寸選擇」;MenuItem / SelectionItem 用 `avatar` prop) |
| 獨立使用（獨立頁面 hero / profile header 的大 avatar） | `<Avatar size={40} />`（顯式指定 px） |

> **勿混**：上表「page header 40px」指**獨立頁面 hero / profile header** 的大 avatar。**App chrome / global header 內的 avatar（品牌 + 帳號入口）≠ 此處**——走 `../../patterns/header-canonical/header-canonical.spec.md` 4.5 = **24px density-fixed**（chrome header avatar canonical），兩者 scope 不同。

### 放進一行字裡(2026-12-19,BL-609)

**外框靠行頂(`align-top`)**:外框是沒有字的行內盒(`inline-flex`),照預設的基線放時,盒底坐在字的基線上,那一行底下多出字母下伸那一截(0.1.0-beta.168 實量:設計規格表格格子裡 20–40 的頭像 45 → 40、32 的 35.59 → 32,HoverCard 展示一般 div 裡 37 → 32)。靠行頂後外框從那一行的頂開始;父層是 flex / grid 時(列的前綴、`ItemPrefix`、頭像疊)vertical-align 不起作用,畫面不變。同 `../PeoplePicker/person-display.tsx` 多人頭像疊根元素的寫法。

**比一行字高的頭像要置中、不撐高那一行,由那一行的主人收**:水平 DescriptionList 的值 → `../DescriptionList/description-list.spec.md`「標籤與值的對齊」;列的前綴 → `<ItemAvatar>` / `ItemPrefix`(一行高的盒子,`../../patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊」)。外框本身不改高,「外框 = 可見圓」照常成立。固定尺寸模式的外框寫著自己的直徑 `--avatar-size`(= `size`px;`'fill'` 的直徑由父容器決定,不寫),那一行的主人用它算收法,不必列直徑(`size` 是任意數字)。

---

## 圓 vs 方的語意判斷

| Shape | 用途 |
|---|---|
| `circle`（預設） | 人物（照片、姓名） |
| `square` | 實體（專案、組織、App、品牌） |

**判斷標準：「這個 avatar 代表一個人，還是一個東西？」** 圓角由 `.tsx` inline style 決定（無 cva），消費 radius token：`circle` = `var(--radius-full)`、`square` = `var(--radius-md)`（avatar.tsx `radius` ternary；不硬寫裸值，token 調整時自動跟隨）。

---

## 背景色

Icon 和 Text 模式使用 primitive step-1 subtle 背景 + 對應 step-7 前景色。`solid` boolean prop 可切換為 step-6 全色背景 + on-emphasis 配對前景(yellow / amber / lime 深字,詳「Solid」段)。

與 Tag 元件完全對齊——**消費同一組 categorical 色相 SSOT**（`tokens/categorical-color.ts`），所有有色 variant 直接使用 primitive token（`--color-{hue}-*`），不使用 semantic token（`--primary`、`--error`）。色名即色相 1:1 對 color token（零 offset）。Avatar 的「blue」代表藍色本身，不代表「主要操作」語義。neutral 用 `foreground`，有色用 primitive step-7（`--color-{hue}-7`）優先辨識度。

**注意**：`red` variant = `--color-red-*`（品牌紅家族 hue 25），**與語意 `--error`（= `--color-deep-orange-6`，hue 38）無關**。12 色相與 Tag / Calendar event 完全一致。

### Subtle（預設，`solid=false`）

**通則**:12 色相一律 `--color-{hue}-1` subtle 背景 + `--color-{hue}-7` 前景（1:1 零 offset,無 per-hue 特例）。**neutral 例外**（非色相）:`--muted` 背景 + `--foreground` 前景。逐色 mapping 的 implementation SSOT = `tokens/categorical-color.ts`。

### Solid（`solid=true`）

**通則**:12 色相一律 `--color-{hue}-6` 全色背景;**neutral 例外**:`--color-neutral-9` 背景 + `--inverse-fg` 前景。前景依底色明暗分桶（見下）。

**Solid 文字色規則（實心底字色原則,2026-11-26 user 決定「我認為上面是要白色，請確保整個 ds 此類邏輯配色的地方都按這個 ssot」,全文住 `../../tokens/categorical-color.ts` 檔頭,與 Tag 共用 SSOT）**：白字對比**不低於綠色** → `--on-emphasis`（白）；低於綠色 → `--on-emphasis-dark`（深,= `black-a85`）。綠色是 user 接受的最低白字對比,是原則的基準、不是例外;淺色、深色兩個模式各自和綠色比（淺 2.47 / 深 2.21）。目前 **yellow / amber / lime** 三色用深字,其餘用白（orange、turquoise 白字對比都不低於綠色）。user 原話（2026-11-26,節錄）:「我認為上面是要白色，請確保整個 ds 此類邏輯配色的地方都按這個 ssot」「橘色要一起改啊，2.47以上的都應該過吧？」。三段全文、逐色實測表與沿革 SSOT = `tokens/categorical-color.ts`「實心底字色原則」;`categorical-color-invariants.mjs` I4 每次由 primitives 現算門檻並逐色核對。

Image 模式不顯示背景色（圖片填滿），`solid` prop 無效果。

---

## Disabled

Avatar 包在 disabled Field wrapper context 內時，會經 `useResolvedFieldDisabled()`（讀 `fieldCtx.disabled`，**涵蓋 `<Field disabled>` 與 `<Field mode="disabled">` 兩者**）**自己**套 `opacity-disabled`（= `var(--opacity-disabled)`，0.45）self-dim（**認 `fieldCtx.disabled`，與其他 field 控件的 disabled cascade 統一**——`<Field disabled>` 內 PeoplePicker 人名變灰時 avatar 同步變淡，視覺一致）；沒包在 Field wrapper 內的 standalone Avatar（ProfileCard / FileItem / HoverCard / Dialog 等 display 場景）維持原樣不變（`fieldCtx=null` → 不觸發）。Avatar 不提供自身 `disabled` prop。詳見 `color.spec.md` 的 Disabled 狀態。

---

## Overlay:Status dot + Count badge(可並存,不同角)

Avatar 支援兩個 overlay API(`status` 右下 presence / `badgeCount` 右上 count),**可同時並存** — 兩者是不同角、不同語義的 slot,對齊 `badge.spec.md`「**Avatar 可以疊兩個 badge**(status + count)」canonical;presence 跟著臉看、count 落在掃未讀的位置,兩個訊號各有自己的角。

> **2026-06-01 修正**:原「擇一不並存」(AR22)決策與 `badge.spec.md`(明文「Avatar 可疊兩個 badge」)+ `avatar.tsx`(兩個 prop 各自獨立 render,從未 type-level 互斥)三方衝突。依兩者語義不同(presence = 此人狀態、count = 此對話未讀量,分屬不同角)+ user 拍板,統一為「**可並存(視覺照舊,code 不變)**」。

**為什麼可並存(且不同角)**:presence(右下,跟著臉看)是「這個人的線上狀態」,count(右上,視覺掃描 inbox 的自然落點)是「此對話的未讀量」——語義不同、不同角。**signal crowding** 原則真正禁止的是「**同一角疊兩個同類 indicator**」(如右上同時塞 count + dot),不是「不同角、不同語義」的兩個訊號。所以本 DS 讓兩者並存、但永遠分在兩個角,不疊在同一角。

| Overlay | Prop | 元件本體 | 位置 | 語義 | 世界級對照 |
|---------|------|---------|------|------|-----------|
| Status dot(presence)| `status="online"/"busy"/"do-not-disturb"/"away"/"offline"` | **Avatar 內部 SVG**(`avatar-presence.tsx` `PresenceDotShape`;非 Badge;五種形狀見「Status 形狀(五態)」;字前面那一格用公開零件 `PresenceDot`,見「PresenceDot(公開零件)」) | **右下角**(circle avatar 圓周 45°) | 此人現在線上狀態 | Fluent 2 Avatar `badge` slot 右下([useAvatarStyles.styles.ts#L181-L186](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/Avatar/useAvatarStyles.styles.ts#L181-L186)) |
| Count badge(通知)| `badgeCount={N}` | **`<Badge variant="critical">`**(此 anchor 唯一 Badge) | **右上角** | 此對話 / 此使用者有 N 條新事件 | 無一手來源(位置依據是上方「為什麼可並存」) |

**為什麼 status 做 Avatar 內部 SVG 而不是 `<Badge dot>`**:兩者語義完全不同——presence 是「這個人的狀態」,Badge 是「計數 / 通知緊急度」。若用 Badge 承載 presence,color token 會混用(Badge 有 low/medium/high/critical 對應緊急度,presence 有 online/busy/away/offline 對應狀態;強行映射會失真);brand 也無法獨立調 presence 色而不動 Badge 色。(Fluent 2 是另一種切法:presence 用 badge 套件裡專用的 `PresenceBadge`,掛在 Avatar 的 `badge` slot —— [Avatar.types.ts#L1](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/Avatar/Avatar.types.ts#L1)、[#L49](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/Avatar/Avatar.types.ts#L49);它同樣不拿計數用的 Badge 承載 presence,但元件住在 badge 套件,不是 avatar 自有 primitive。)

### Status dot 尺寸與比例

- `dotSize = clamp(8, round(avatarSize × 0.28), 16)` — 28% 讓 32px 頭像得到約 9px 的點:看得出來、又不搶臉(上下限理由見下兩行)
- Floor 8:小 avatar(24-28px)下可辨識但不喧賓奪主(若 floor 10 → 24px avatar 的 dot 占 42% 太大)
- Ceiling 16:64px+ 的大 avatar 不讓 dot 過度放大,保持「輔助指示器」視覺權重
- 與頭像之間的縫:**從圓上挖出來**(2026-09-26 起,待辦總帳 N49),寬 = DS 通用縫 `--stack-gap`(2px),dotSize ≥ 12 時多 1px 保持視覺比例。露出的是真正在後面的東西,所以頭像放在深色頁面(#0A0A0A)、半透明卡片、滑過的列上都不會出現一圈錯色的灰邊。挖法與「頭像堆疊」段相同(遮罩挖空,不是外圈);圓點本身不再畫任何圈
- **`size="fill"` 照同一條**:直徑由父容器決定、render 時還不知道 —— 量圓那一層的實際寬度再算(ResizeObserver,同「Count badge 實作」量徽章的盒子);量到之前(伺服器渲染、第一次 layout 前)照 fill 模式的基準 32 算(= 9)。2026-12-19 前 fill 固定 10:首版實作(2026-04-17 commit 6d1a22f8c,當時是 25%、上限 14)就這樣寫,本段從沒寫過 fill 例外,BL-426 判為程式跟規格對不上、照規格修 —— fill 模式的圖示(60%)與首字(`50cqi`)本來就跟著直徑等比縮放(上方「兩種模式」表),點不該是唯一固定的那一個。
- **算法的程式住處**:`avatar-presence.tsx` `presenceDotSizeOnAvatar`(Avatar 只呼叫它,不另寫數字)。
- **位置**:圓形頭像的點,中心落在圓周 45°(右下,上方「Overlay」表位置欄)—— 點的外框離頭像右緣、下緣各 `D × (1 − cos45°) / 2 − dotSize / 2`(D = 頭像直徑);點大於約 0.293 × D 時是負數,點稍微凸出外框(24px 頭像 −0.49px)。方形頭像 = 0,貼右下直角。挖空的洞中心跟著點,用同一個值;`size="fill"` 用量到的直徑(上一條)。程式住處:`avatar-presence.tsx` `presenceDotInsetOnAvatar`,Avatar 的點與 `avatarOverlayCutout` 都只讀它。2026-12-20 前點一律貼外框右下角:只有 dotSize ≈ 0.293 × D 時兩者重合,上限 16 讓 64px 以上的圓形頭像點往外偏(64 偏 1.4px、96 偏 6.1px、128 偏 10.7px / 軸;BL-758 下游回報,判為程式跟規格對不上、照規格修)。機械:`scripts/gates/browser/avatar-presence-dot-position-invariant.mjs`(算式判定表 24–128 × 圓 / 方,瀏覽器量點中心到圓心 = D / 2 ± 0.5;對照組 = 換回貼角)。

### Status 形狀(五態)

2026-12-19 起(BL-425,user 在決策頁回「可以」)五種狀態各有一個形狀、顏色不變 —— 狀態不能只靠顏色分辨(WCAG 1.4.1 Use of Color;DS 稽核 Check 6.3)。畫法只有一份:`avatar-presence.tsx` 的 `PresenceDotShape`(DS 內部;Avatar 右下角直接用它,字前面那一格經公開零件 `PresenceDot`,見下方「PresenceDot(公開零件)」)。以 13 單位為一格(`viewBox 0 0 13 13`),跟著點的直徑等比縮放;點多大照上方「Status dot 尺寸與比例」,形狀不改大小。

| 值 | 文字(DS 預設 / I18nProvider 鍵) | 形狀 | 底 | 上面的記號 |
|----|------|------|----|------|
| `online` | 線上 / `profile-card.statusOnline` | 綠底白勾 | `--status-online` 實心 | 勾,`--on-emphasis`(白) |
| `busy` | 忙碌 / `profile-card.statusBusy` | 實心 | `--status-busy` 實心 | 無 |
| `do-not-disturb` | 請勿打擾 / `profile-card.statusDoNotDisturb` | 忙碌的顏色加一條白橫槓 | `--status-busy` 實心 | 圓角橫槓,`--on-emphasis`(白) |
| `away` | 離開 / `profile-card.statusAway` | 黃底深色時鐘 | `--status-away` 實心 | 時鐘指針,`--on-emphasis-dark`(深) |
| `offline` | 離線 / `profile-card.statusOffline` | 灰色空心圈加叉 | 不填色(露出後面的底) | 圈與叉都是 `--status-offline` |

- **記號的顏色只照「實心底字色原則」**(`../../tokens/categorical-color.ts`):取 `CAT_SOLID_TOKENS[色相].text`,色相 = 該 status token 指到的類別色 step-6(綠、深橘白色,黃深色);不另立一張「狀態 → 白 / 深」的表。
- **離線的圈中間不填色**:Avatar 上那一圈頭像已經挖空(「Status dot 尺寸與比例」最後一條),露出的是真正在後面的頁面;ProfileCard 狀態列上露出狀態列的底。
- **請勿打擾不另開 token**:用的就是忙碌的顏色,兩者靠橫槓分辨。
- **順序 = 由可聯絡到不可聯絡**:線上 → 忙碌 → 請勿打擾 → 離開 → 離線(範例、對照表、選項清單都照這個順序)。
- **世界級對照**:五種外觀與順序同 Teams([Presence states in Teams](https://learn.microsoft.com/en-us/microsoftteams/presence-admins) 的表:綠勾 Available、紅實心 Busy、紅圈白線 Do not disturb、黃時鐘 Away、灰圈加叉 Offline;同頁「most available to least available」的順序);值寫成 `do-not-disturb` 同 Fluent `PresenceBadgeStatus`([PresenceBadge.types.ts#L4-L12](https://github.com/microsoft/fluentui/blob/8830c10bfb2f4c1bdd540287b09713b9679cd1ad/packages/react-components/react-badge/library/src/components/PresenceBadge/PresenceBadge.types.ts#L4-L12));一個狀態一個小 SVG 形狀同 Atlassian Avatar presence([presence.js](https://unpkg.com/@atlaskit/avatar@31.0.9/dist/es2019/presence.js) 第 32–42 行 `getPresence` 四種狀態各回一個圖、第 63 行 `viewBox 0 0 8 8`)。
- **機械**:`scripts/tests/test-presence-dot-shapes.mjs`(五種形狀拿掉顏色後兩兩仍不同、離線不填色、記號色 = `CAT_SOLID_TOKENS`、色相 = semantic.css 的 status token、Avatar 與 ProfileCard 都畫這一份;對照組 = 改前只有實心圓的畫法必紅)。

### PresenceDot(公開零件)

2026-12-19 起(BL-426,user 在決策頁回「共用零件 可以」)在線狀態點是一個公開零件:頭像、名片、選單用同一個點,形狀與顏色只有上一段那一份。**點放在哪,大小就跟那裡的東西同一套算法**:

| 位置 | 怎麼放 | 點多大 | 算法 |
|------|--------|--------|------|
| 頭像右下角 | Avatar `status`(不要另外疊 `PresenceDot`) | 8–16 | 頭像 × 0.28 四捨五入,夾 8–16(上方「Status dot 尺寸與比例」) |
| 字前面那一格(選單列、名單列、名片狀態列) | `<PresenceDot status>`;選單項放 `startContent`(`../Menu/menu-item.spec.md`) | sm / md 14、lg 18 | 圖示格 `ICON_SIZE[列尺寸]`(16 / 16 / 20)− 2,放在圖示格正中間 |

- **為什麼是圖示格 − 2**:字前面那一格的點 = 同一欄圓形圖示的外緣。DS 圖示庫 lucide 的圓是 24 格裡 r = 10(`circle` / `circle-check` 同),筆畫 1.75(`../../styles/base.css` `.lucide[stroke-width='2']`)→ 16 格外緣 14.5、20 格 18.1,取偶數、四邊等距置中 → 14、18。實心點不比線條圓小一號:實心圓與線條圓的外緣同大(Fluent `circle` 16 的 [filled](https://raw.githubusercontent.com/microsoft/fluentui-system-icons/main/assets/Circle/SVG/ic_fluent_circle_16_filled.svg) 與 [regular](https://raw.githubusercontent.com/microsoft/fluentui-system-icons/main/assets/Circle/SVG/ic_fluent_circle_16_regular.svg) 外緣都是 16 格裡的 14)。
- **外框 = 圖示格**:`PresenceDot` 的外框是圖示格大小(16 / 20)、點在正中間 —— 放進 `startContent` 跟放一個圖示一樣寬,同一份選單裡有圖示的列與有點的列,字的起點對齊。
- **列尺寸**:不傳 `size` = 跟所在的列(DropdownMenu / SelectMenu 等選單容器已給);不在選單容器裡 = md;單獨用 `MenuItem` 時照它的 `size` 傳。ProfileCard 狀態列固定傳 `md`(字是 text-body;名片可能從 lg 列的頭像打開,浮層裡讀得到觸發那一列的尺寸,不能跟著變 18)。
- **一定配字**:點 `aria-hidden`,狀態寫成旁邊的字(選單項的 label、名片狀態列的字);只放一個點 = 只靠圖形傳意,讀屏念不到。
- **畫法進入點**:`avatar-presence.tsx` `PresenceDotShape`(給狀態與直徑,任何直徑都畫得出來 —— 13 單位的格子等比縮放、線寬跟著縮);兩條算法 `presenceDotSizeOnAvatar` / `presenceDotSizeInIconCell` 也住那裡。三者是 DS 內部的,消費端只用 Avatar `status` 與 `PresenceDot`;狀態值 `PRESENCE_STATUSES` / 型別 `PresenceStatus` 公開。
- **命名(三重 test)**:(1) DS 詞彙已有 presence(本檔「Status 顏色 token(presence namespace)」)與 dot(本檔「Status dot」);(2) presence:Fluent `PresenceBadge`([PresenceBadge](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-badge/library/src/components/PresenceBadge))、Atlassian `Presence`([@atlaskit/avatar 型別出口](https://unpkg.com/@atlaskit/avatar/dist/types/index.d.ts));dot:Ant Design Badge `status`「Set Badge as a status dot」([Badge API](https://ant.design/components/badge))、MUI Badge `variant` 的 `'dot'`([Badge API](https://mui.com/material-ui/api/badge/));(3) 不叫 `PresenceBadge`:本 DS 的 Badge 是計數 / 通知緊急度(上方「為什麼 status 做 Avatar 內部 SVG 而不是 `<Badge dot>`」),同字不同義。
- **世界級對照**:presence 單獨做成公開元件、頭像上畫同一個 —— Fluent `PresenceBadge`(掛在 Avatar 的 `badge` slot)、Atlassian `@atlaskit/avatar` 具名匯出 `Presence`(兩者網址同上一條)。
- **機械**:`scripts/tests/test-presence-dot-shapes.mjs`(Avatar 各尺寸、ProfileCard 狀態列、`PresenceDot` sm / md / lg / 跟所在的列,畫的都是同一份、大小照本表兩條算法;對照組 = 名片仍 10、大選單仍 14、fill 仍固定 10 必紅)。

### Status 顏色 token(presence namespace)

走 semantic token `--status-online / --status-busy / --status-away / --status-offline`,**不直接用 success / error / warning**。理由:presence 跟「操作成功 / 錯誤 / 警告」是不同語境,token 獨立讓 brand 可以只調整 presence 色(例:把 online 改霓虹綠)不動到 success。

### Count badge 實作

Avatar `badgeCount` 內部消費 DS `<Badge variant="critical" max={99}>`,加上 `-top-1 -right-1` 偏移;與頭像之間的縫(`--stack-gap`,2px)同樣**從圓上挖出來**(膠囊形的洞:徽章寬度隨字數變,由 ResizeObserver 量它的盒子再算遮罩)。`badgeCount <= 0` 不渲染(0 或 undefined 皆空)。

**編輯態人員標籤的移除 ×**(`PeoplePicker` 堆疊模式,`person-display.tsx` AvatarDismissOverlay)也疊在頭像右上,同樣挖空:Avatar `dismissCutout`(`@internal`)在標籤被滑過 / 焦點在標籤內時(與 × 顯示的條件相同)才打開那個洞,平常頭像完整;× 的位置與大小只有一個住所 `AVATAR_DISMISS_OVERLAY_PX`。

**為什麼預設 `critical`(紅)**:計數 on avatar 在世界級 chat app 的慣例就是「待處理未讀」,紅色是約定俗成的 attention 色;需要其他 variant 的少見情境,consumer 自己 compose `<Avatar>` + `<Badge>` top-right 手刻(不開 prop 避免多選擇認知負擔)。

---

## 頭像堆疊(疊在一起時)

多位人員並排、互相疊一小段的畫法 —— PeoplePicker 多人 stack(檢視 / 唯讀 / 表格格子 / 編輯)、表格多人欄、任何「前幾位 + `+N`」的頭像列。規則住本段;機制住 `avatar.tsx`「頭像堆疊」段(`stacked` prop 與 `AVATAR_STACK_*` 匯出),三處消費者(`MultiPersonDisplay`、`PersonAvatarTag`、OverflowIndicator 的 circle 形狀)都用同一份。

| 項目 | 規則 |
|---|---|
| 順序 | 第一顆在最上面,依序往下;`+N`(OverflowIndicator `shape="circle"`)是最後一項,在最下面。每項同尺寸 |
| 重疊 | 第 2 項起往左疊 2px(`AVATAR_STACK_OVERLAP_PX`) |
| 分開方式 | **挖空**:後面那顆被前面那顆蓋住的地方,連同外面 2px 的縫(`AVATAR_STACK_GAP_PX`),整片從畫面上拿掉。縫裡露出的是真正在後面的東西(畫布、唯讀欄位、滑過的表格列、深色欄位)。**不畫外圈** |
| 半透明底色 | 不會疊到別人身上:重疊的地方只剩上面那顆(neutral `--muted` 底、深色主題的彩色淡底、`+N` 的 `--secondary` 底都是半透明,見「背景色」段與 `../OverflowIndicator/overflow-indicator.spec.md`) |
| 鍵盤焦點 | 某一項裡有東西拿到鍵盤焦點時,整項升到最上層 —— 全域外描邊往外畫,左半圈不被上一顆蓋住(`ds-canonical/references/focus-canonical.md` 判準表「疊層/徽章不算鄰居」→ 往外) |
| 名片 | 重疊那 2px 屬於上面那顆(滑過開上面那顆的 ProfileCard);挖空不改變任何一顆的觸發範圍 |

**重疊量 token `--avatar-stack-overlap`**(頭像的值,2px):第 2 顆起往左疊的量。讀者:`avatar.tsx` 遮罩幾何與項目位移(讀程式對照常數 `AVATAR_STACK_OVERLAP_PX`)、PeoplePicker 編輯態標籤 wrapper `-ml-[var(--avatar-stack-overlap)]`。宣告住本資料夾 `avatar.css`(2026-11-11 從 `tokens/uiSize/uiSize.css` 搬來,user 2026-11-10 token「2甲」第三批;名字與值不變)。CSS 值與 `AVATAR_STACK_OVERLAP_PX` 由 `scripts/tools/token-twin-invariant.mjs` 機械鎖住相等(只改一邊 CI 會紅)。值與用法依 `../../tokens/token-system.spec.md` 規則 1「主人決定三件事:住處、名字開頭、說明它的規格」登記在本段(稽核 P15)。挖空的縫 `--stack-gap` 是共用刻度,住 `uiSize.spec.md`「Stack Gap」。

**為什麼挖空、不畫外圈**(2026-09-26 採用,紀錄見待辦總帳 L3 與「其餘建議」條):

- 舊做法(2026-04-02 起)每顆加 2px 外圈、圈色寫死 `--surface`。外圈只擋得住「圈」的那一段,擋不住重疊處:上面那顆的半透明底色直接疊在下面那顆上,透出下面那顆(2026-09-26 AI 實測,重疊處與「把下面那顆藏起來」相比:淺色灰疊灰差 9–10、深色差 17(0–255 通道差);示範 story 的 `+N` 疊在受控單色照片上差 170–215)。
- 圈色寫死 `--surface` 只在白底正確:深色主題 `--surface` 本身是白 8% 半透明,圈變成一道比頭像還亮的月牙;唯讀欄位(`--bg-readonly`)或滑過的表格列上,每顆外面多一圈白邊。
- 挖空與背景色無關,不需要為每種背景另建不透明 token(`tokens/README.md` 建 token 前先質疑是否真需要)。換成不透明底色的做法,2026-09-26 AI 模擬實測在唯讀欄位上灰頭像與欄位同色、在深色比欄位暗。

**縫寬 2px 是 AI 推導**:與舊外圈同寬(白底上看起來與舊版相同),也與 DS 其他「把疊上去的東西分開」的縫同寬(本檔「Status dot 尺寸與比例」、「Count badge 實作」、上傳列的進度條與焦點框、步驟條外圈、全域焦點框往外畫的間隙)—— 這個值 2026-09-26 抽成 token `--stack-gap`(`tokens/uiSize/uiSize.css`;JS 雙生 `tokens/uiSize/stack-gap.ts`,由 `scripts/tools/token-twin-invariant.mjs` 鎖住兩邊相等),本段是它設計理由的住所。Primer 的縫是 1px([AvatarStack.module.css#L3](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L3)「`--avatar-border-width: 1px`」)。

**世界級對照**:

| DS(釘版本) | 疊在一起時怎麼分開 | 一手出處 |
|---|---|---|
| GitHub Primer(@primer/react 38.40.0) | **挖空**:第 2 顆起用遮罩挖掉「前一顆的圓 + 1px」(`mask-composite: exclude` + 圓形 `radial-gradient`);整組 `isolation: isolate` | [AvatarStack.module.css#L168-L194](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L168-L194)、[#L3](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L3)「`--avatar-border-width: 1px`」、[#L12](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L12)「`isolation: isolate`」 |
| MUI(v9.4.0) | 每顆 2px 實線框,框色寫死頁面底色 `palette.background.default` | [AvatarGroup.js#L42](https://github.com/mui/material-ui/blob/v9.4.0/packages/mui-material/src/AvatarGroup/AvatarGroup.js#L42) |
| Fluent 2(@fluentui/react-avatar 9.11.8) | 疊放時每顆加 `box-shadow` 外圈,圈色寫死 `colorNeutralBackground2` | [useAvatarGroupItemStyles.styles.ts#L59-L61](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/AvatarGroupItem/useAvatarGroupItemStyles.styles.ts#L59-L61) |
| Ant Design(6.6.5) | 群組內每顆的框色寫死 `groupBorderColor`,第 2 顆起往左疊 | [avatar/style/index.ts#L176-L185](https://github.com/ant-design/ant-design/blob/6.6.5/components/avatar/style/index.ts#L176-L185) |

外圈派(MUI / Fluent / Ant)的圈色都是一個固定的底色 token(MUI [AvatarGroup.js#L42](https://github.com/mui/material-ui/blob/v9.4.0/packages/mui-material/src/AvatarGroup/AvatarGroup.js#L42)、Fluent [useAvatarGroupItemStyles.styles.ts#L59-L61](https://github.com/microsoft/fluentui/blob/%40fluentui/react-avatar_v9.11.8/packages/react-components/react-avatar/library/src/components/AvatarGroupItem/useAvatarGroupItemStyles.styles.ts#L59-L61)、Ant [avatar/style/index.ts#L176-L185](https://github.com/ant-design/ant-design/blob/6.6.5/components/avatar/style/index.ts#L176-L185))。**AI 推導**:這與 DS 舊做法同一類,只在那個底色上看起來是縫;本 DS 的欄位有唯讀底、表格有滑過底、深色 `--surface` 半透明,所以選挖空(Primer,[AvatarStack.module.css#L168-L194](https://github.com/primer/react/blob/%40primer/react%4038.40.0/packages/react/src/AvatarStack/AvatarStack.module.css#L168-L194))。此取捨由 AI 依上述實測整理後提出,採用紀錄同上。

---

## 禁止事項

- ❌ 不要用 Avatar 當裝飾——每個 Avatar 必須代表一個明確的身份
- ❌ 不要手動指定 icon 尺寸——60% 自動計算
- ❌ 不要用 square 給人物——人用 circle，東西用 square
- ❌ 不要省略 `alt`——即使有 `src`，`alt` 是圖片失敗時的 fallback 來源
- ❌ 不要手刻頭像堆疊(負 margin + 外圈 `ring` / `box-shadow` / `border`)——用「頭像堆疊(疊在一起時)」段的共用做法(`stacked` + `AVATAR_STACK_*`)
- ❌ 不要把挖空遮罩掛在接焦點的外層——遮罩外的東西不繪製,會把畫在外面的焦點框整圈裁掉;遮罩只掛在圓那一層
- ❌ 不要在疊在頭像上的東西(狀態圓點 / 計數徽章 / 移除 ×)外面畫一圈底色當縫(`box-shadow` / `ring`)——那一圈只在一種底上是對的,深色頁面上是一道灰邊;縫一律從圓上挖(「Overlay」段與「頭像堆疊」段同一套做法)
- ❌ 不要自己拿 `--status-*` 畫在線狀態點、也不要在頭像上另外疊 `PresenceDot` —— 字前面那一格用 `PresenceDot`,頭像上用 `status`(「PresenceDot(公開零件)」)

---

## A11y 預設

- **`alt` 必傳**:即使有 `src`,`alt` 是 image fallback / SR 訊號雙重來源。Person avatar `alt` 應含 name + presence(例 `"Alan Chen (online)"`),entity avatar 用品牌 / 專案名,純裝飾(極罕見)用空字串 `alt=""`(`aria-hidden`)。
- **無 `alt` 時 fallback**:image 模式自動降級 initials / icon;一律不靜默渲染無 SR 標的元素。
- **Status dot SR 處理**:status dot(`PresenceDotShape` 的 SVG;公開零件 `PresenceDot` 的外框也是)`aria-hidden`(presence 訊號整合進 parent `alt`),避免 `role="status"` live region 在 member list 造成 SR 洪水(詳「Status dot a11y」段)。
- **`badgeCount` 語意**:內部消費 `<Badge variant="critical">`,由 Avatar 傳入 `aria-label="N 則未讀"` 提供計數語義(DS 預設文案 = 中文〔UD-U1021-20〕,consumer 經 `badgeAriaLabel` 或 I18nProvider `avatar.badgeAriaLabel`(函式,帶 count)換語言)(Badge 本身只有 `role="status"`,不自產 aria-label);`badgeCount <= 0` 不渲染避免空 announce。
- **HoverCard 整合**:Avatar 帶 `hoverCard` prop 時自動 `tabIndex=0` + `role="img"` + `aria-label`(取 `alt`;**與 `badgeCount` 並用時 count 併入同一 aria-label** — `role="img"` 使子孫 presentational、內層 Badge 計數語義被壓平,故外層 label = `${alt},${badgeAriaLabel ?? 'N 則未讀'}`(沒給 `alt` 時名字是「查看個人資訊」,I18nProvider `avatar.hoverTriggerLabel` 可換;兩段之間的接字 = I18nProvider `avatar.nameWithBadge(name, badge)`,中文預設「,」不加空白、同 DS 其他讀屏句,BL-087),讓讀屏一次念完「誰 + 幾則未讀」、不必再往子孫找第二個名稱,2026-07-14 補修)+ 全域 `:focus-visible` 外描邊(元件不寫任何 focus class),確保 keyboard user 能 Tab 進入觸發 ProfileCard popover;**不掛 `role="button"` / `aria-haspopup`**(2026-07-06 拆除;role="img" 為 2026-07-07 axe 補修,詳「Keyboard 可達 canonical」段)。
- **Image alt 語意**:meaningful image(person photo / brand logo)用實質 `alt`;decorative-only(極少)走 `alt=""`,但 Avatar 本質是身份識別,decorative 用法應改用 Icon 元件。

---

## StateBehavior 範疇

Avatar 是**身份視覺 primitive**(顯示人 / 組織 / 物件的代表視覺),本身無自有的 hover / active / selected 互動 state。但有兩個由 context 委派 / 自管的視覺 state,故 anatomy 仍有 `StateBehavior` story(內容降級 fallback chain + status presence dot 五態):

- **focus-visible**:Avatar 帶 `hoverCard` prop 時 wrapper 變 focusable,委派 keyboard focus 給該 wrapper,焦點框走全域 `:focus-visible` 外描邊(往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」;wrapper 不寫任何 focus class)(見「Keyboard 可達 canonical」段);無 `hoverCard` 則純展示不 focusable。
- **disabled**:Avatar 在 disabled Field wrapper context 內經 `fieldCtx` 自套 `opacity-disabled` self-dim(見「Disabled」段),非互動 state 而是視覺 context state。
- hover 行為(彈 ProfileCard)由 `hoverCard` prop 委託給 HoverCard primitive,屬 HoverCard 的 state 不屬 Avatar。

對應 anatomy story:`Overview` + `Inspector` + `ColorMatrix` + `SizeMatrix` + `StateBehavior` + `Accessibility`。

---

## 空值 / 驗證 / 邊界

非互動 primitive,無 loading / error state;各邊界已散見對應段,此處收斂索引:

- **`src` null / 圖片載入失敗**:自動降級 Icon / Text fallback chain(見「三種內容模式」)。
- **`alt` 缺失**:fallback 與 SR 行為見「A11y 預設」(alt 必傳 canonical)。
- **`size="fill"` 無確定尺寸的父容器**:fill 以父容器尺寸為準,僅用於「父已決定尺寸」的 slot(見「兩種模式」表);父無確定尺寸時改用顯式 `size={px}`。
- **Disabled context**:見「Disabled」段(fieldCtx self-dim)。

## 相關

- `../HoverCard/hover-card.spec.md` — `hoverCard` prop 的浮層容器(觸發與定位由 HoverCard 負責)
- `../ProfileCard/profile-card.spec.md` — person avatar hover 必出的人員資訊卡內容
- `../Badge/badge.spec.md` — `badgeCount` 內部消費的 count badge(右上角 overlay)
- `../Tag/tag.spec.md` — categorical 色相 SSOT 共用(`tokens/categorical-color.ts`,12 色相 1:1)
- 本檔修訂沿革(2026-06-04 / 06-08 / 09-26 / 09-27 / 10-20 / 11-15 / 11-16 / 12-01 的舊做法與改寫)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `account-menu.spec.md`
- `badge.spec.md`
- `file-item.spec.md`
- `hover-card.spec.md`
- `menu-item.spec.md`
- `motion.spec.md`
- `overflow-indicator.spec.md`
- `people-picker.spec.md`
- `profile-card.spec.md`
- `uiSize.spec.md`
