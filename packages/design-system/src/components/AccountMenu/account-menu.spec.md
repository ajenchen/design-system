---
component: AccountMenu
family: composite
traits: []
variants: {}
sizes: {}
benchmark:
  - Atlassian atlassian-navigation Profile: unpkg.com/@atlaskit/atlassian-navigation/dist/types/index.d.ts
  - Atlassian ProfileProps: unpkg.com/@atlaskit/atlassian-navigation/dist/types/components/Profile/types.d.ts
  - shadcn dropdown-menu account switcher: ui.shadcn.com/docs/components/dropdown-menu
  - Primer ActionMenu composition: primer.style/components/action-menu
  - Material navigation drawer account placement: m3.material.io/components/navigation-drawer
---

# AccountMenu 設計原則

全域 chrome「自己的帳號入口」:24px avatar 觸發點 + 帳號選單(放什麼由產品決定;沒給 `children` 時 = 個人資料 / 設定 / 登出)。

**實作基礎**:raw `<Avatar size={24}>` 觸發(`DropdownMenuTrigger asChild` 包 focusable button)+ 既有 `DropdownMenu`(Content / Group / Label / Item),不含新視覺 primitive。為什麼另外包成一個元件:app-shell.spec.md 與 sidebar.spec.md 都規定用它,跨 consumer 必須同構,不讓各產品手刻 avatar + dropdown 漂移。

**Layout Family**:非 Family 1-4 — composite(trigger 是 chrome header 內的 identity mark,浮層內 row 由 `DropdownMenu` 走 Family 1)。

---

## 何時用

- **`primary-header` 派 globalHeader 右側**(desktop):品牌在左、自己的帳號在右(GitHub、Gmail 同派;Slack 的頭像在側欄,不同派)([來源](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-personal-account-settings/managing-your-theme-settings)、[來源](https://support.google.com/mail/answer/8154?hl=en)、[來源](https://slack.com/help/articles/201864558-Set-your-Slack-status-and-availability))
- **`primary-header` 派 Menu 浮層的 `<SidebarHeader>` 右側**:Menu 浮層(Sheet)蓋住 globalHeader 時鏡像桌面帳號家搬進浮層頂排(AppShell「版面規則」§9)
- 任何「目前登入使用者的個人設定入口」需求(開 navigation 選單,非展示他人資訊)

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| `primary-sidebar` 派桌面帳號入口 | `<SidebarFooter>` + UserFooter 慣例(整行開 `DropdownMenu` 帳號選單) | 該 mode 帳號家在 sidebar 底,不在 chrome header(app-shell.spec.md 放置 SSOT) |
| 看「別人」的人員資訊 | `ProfileCard`(avatar hoverCard) | 「近親職責分界」 |
| 一般動作選單(排序 / 匯出 / row actions) | raw `DropdownMenu` | AccountMenu 綁 identity 語義(avatar trigger + user Label),非通用選單 |
| 帳號切換器(多帳號 switcher) | 自組 `children`(v1 未內建 switcher) | Default 集合是單帳號 navigation;switcher 是產品級擴充 |

## 放置 SSOT(pointer,不重述)

**Owner = `../AppShell/app-shell.spec.md`「帳號入口(Account entry)放置 SSOT」段**(放置表 + 「只能出現一次」rule + 浮層精修)。本元件 **placement-agnostic**:不收 `mode` / `layout` prop,放哪裡由 consumer 讀 `useAppShell().layout` 與這一份 Menu 畫在哪(`useSidebarSurface()`,浮層那一份才補)決定(recipe:`_demo-helpers.tsx` `AcmeSidebarHeader` `headerHasAccount`)。元件自己收 mode = 第二份 SSOT,而且被迫依賴 AppShell context 才能 render,Storybook / 非 AppShell 產品就用不了。

## 近親職責分界

| 元件 | 語義 | 分界 |
|------|------|------|
| `ProfileCard` | 看**別人**的人員卡(hover 展開;預設動作 Chat / 通話 = 聯絡某人) | AccountMenu 是**自己**的 navigation 入口;兩者不互換 |
| `UserFooter` 慣例(`SidebarFooter` 內) | `primary-sidebar` 派的帳號家 | 同為「自己」,但 placement 與型態(row vs chrome avatar)不同 mode 各有其家 |
| `DropdownMenu` | 通用選單 primitive | AccountMenu 是綁自己帳號的一種(identity trigger + 選單第一行的名字) |
| `Avatar` | identity mark primitive | AccountMenu 的 trigger 消費 raw `<Avatar size={24}>`(header-canonical.spec.md 4.5) |

## API

| Prop | 型別 | 預設 | 說明 |
|------|------|------|------|
| `user` | `AccountMenuUser`(`name` + `avatar?: Omit<AvatarData,'hoverCard'\|'alt'> & { alt?: string; status?: AvatarProps['status'] }`) | —(必填) | 當前登入使用者;`avatar.hoverCard` 刻意排除(自己的入口不掛 ProfileCard);`alt` fallback `name` |
| `user.avatar.status` | `AvatarProps['status']`(與 Avatar 的 `status` 同一個型別) | —(不畫狀態點) | 自己的在線狀態:原樣傳給觸發鈕裡的頭像,外觀 = Avatar 既有的右下狀態點(24px 頭像 → 8px 點,`../Avatar/avatar.spec.md`「Status dot 尺寸與比例」),不另做外觀;讀屏名見「A11y 預設」 |
| `onViewProfile` | `() => void` | — | 「個人資料」handler(命名對齊 `PersonData.onViewProfile` 既有 canonical) |
| `onOpenSettings` | `() => void` | — | 「設定」handler |
| `onSignOut` | `() => void` | — | 「登出」handler |
| `children` | `ReactNode` | — | 取代 default 選單內容(自組 Group / Item)。預設三項只要換字時走 I18nProvider `account-menu.profile` / `.settings` / `.signOut`,不用自組;identity Label 恆由元件渲染 |
| `align` | `'start' \| 'center' \| 'end'` | `'end'` | 右上入口靠右展開(demo baseline) |
| `triggerAriaLabel` | `string` | `'帳號與設定'` | i18n override(對齊 Avatar `badgeAriaLabel` pattern);沒傳時經 I18nProvider `account-menu.triggerAriaLabel` |
| `open` | `boolean` | — | controlled 展開狀態(Radix passthrough) |
| `defaultOpen` | `boolean` | — | uncontrolled 預設展開(Radix passthrough;Storybook OpenSnapshot 用) |
| `onOpenChange` | `(open: boolean) => void` | — | 展開狀態變更 callback(Radix passthrough) |
| `triggerProps` | button props(排除 `children/type/aria-label/className/disabled`) | — | 把分析、測試與事件所需的非視覺 DOM attributes 傳給 trigger；canonical 外觀與 disabled policy 不開放覆寫 |

`open` / `defaultOpen` / `onOpenChange` = Radix DropdownMenu 的 controlled / uncontrolled:僅傳 `defaultOpen` 時由 Radix 持有狀態,傳 `open` 時由 consumer 編排;`onOpenChange` 兩種模式都通知。

`ref` 指向 avatar trigger `<button>`(沒有額外 root DOM,它是唯一穩定、可聚焦的 host),不是 portal 內的選單。要操作選單內容用 controlled `open` / `onOpenChange`,不靠查找 portal DOM。

**沒給 `children` 時的選單**(放什麼由產品決定,app-shell.spec.md「入口開什麼」段):Group 1 = Label(user.name)+ 個人資料 + 設定;Group 2 = 登出(結束工作階段,獨立分區、不用紅字)。

## 常見誤解

- **「demo 的 `AccountMenu` 是另一個元件」** — 不是;`_demo-helpers.tsx` 的 `AccountMenu` 是綁示範資料的薄 wrapper,消費本元件。
- **「要顯示 email 第二行」** — **暫緩,不是定案不做**(user 2026-07-30 原話:「1.我覺得先不動」)。目前 Identity Label 的公開 contract 只含 `user.name`;要加第二行時另提 RFC 再擴充 `AccountMenuUser`,不在討論前自行擴充或另造展示資料。

## A11y 預設

- **Trigger**:`<button type="button" aria-label>`(icon-only 觸發必有 aria-label;預設「帳號與設定」,i18n 走 `triggerAriaLabel`)。焦點框 = 全域 `:focus-visible` 外描邊(往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」;trigger 不寫任何 focus class)。開著時不鎖背景(DropdownMenu 預設非 modal)
- **在線狀態(`user.avatar.status`)併進觸發鈕的讀屏名**:狀態點 `aria-hidden`,而觸發鈕的 `aria-label` 會蓋過裡面頭像的 `alt`,所以狀態文字接在 `aria-label` 後面 —— 例「帳號與設定，線上」/ 英文「Account and settings, Online」。狀態五組字沿用 ProfileCard 的 I18nProvider 鍵(`profile-card.statusOnline` / `.statusBusy` / `.statusDoNotDisturb` / `.statusAway` / `.statusOffline`,換語言時兩處一起換),兩段之間的接字 = `account-menu.triggerWithStatus(label, status)`(中文預設「，」,同 `avatar.nameWithBadge`)。沒傳 `status` → 讀屏名不變
- **Keyboard**:繼承 Radix DropdownMenu(Enter / Space / ArrowDown 開啟、Arrow 巡覽、Esc 關閉並 focus 還 trigger、typeahead)— owner = `dropdown-menu.spec.md` A11y 段,不重述
- **選單語義**:Label 為 presentation(不可 focus),item 為 menuitem(Radix 自管 role / aria)

## 邊界案例

- **Disabled**:沒有整體 disabled prop(帳號入口是固定 navigation)。個別動作不可用 → 自組 `children`,在對應 `DropdownMenuItem` 上停用。
- **Loading**:沒有 loading prop;登出等非同步由該項目的 handler 與後續頁面狀態負責。
- **Empty / callback 未接**:default 集合固定三項。三個 callback 全未接且無 `children` → dev warning;只接一部分 → 沒接的那項點了沒反應、也不警告。產品沒有那一頁就自組 `children`,不留點不動的項目。`children` 傳 `null` / `false` 等於沒傳、畫預設三項;傳空的 Fragment 只剩 identity Label,不要這樣傳。
- **Dark mode / density**:色彩走 Avatar / DropdownMenu 的 semantic token;trigger avatar 固定 chrome 24px,不隨 density 變動(`header-canonical.spec.md` 4.5)。

## 禁止事項

- ❌ **用 `ItemAvatar` 當 trigger**(chrome header 不是 row context,誤啟動 row anatomy lookup — header-canonical.spec.md 4.5)
- ❌ **放大 trigger avatar 到 field height / 加 hover bg**(chrome 輕量 entry,互動感由焦點框提供)
- ❌ **`primary-sidebar` 派桌面用 AccountMenu**(app-shell.spec.md 放置 SSOT)
- ❌ **同畫面同時出現兩個帳號入口**(app-shell.spec.md「只能出現一次」rule)
- ❌ **用 ProfileCard 當帳號選單內容**(「近親職責分界」)
- ❌ **繞過本元件手刻 avatar + DropdownMenu 重造帳號入口**(跨 consumer 漂移)

## Benchmark(M8 / M22 cite)

| 家 | Idiom | Source |
|----|-------|--------|
| Atlassian | **專門 `Profile` 元件**作 top bar 帳號 trigger(`ProfileProps = IconButtonProps`),選單內容 composition | <https://unpkg.com/@atlaskit/atlassian-navigation/dist/types/index.d.ts> + <https://unpkg.com/@atlaskit/atlassian-navigation/dist/types/components/Profile/types.d.ts> |
| shadcn | 無專門元件;「An account switcher dropdown triggered by an avatar」= DropdownMenu composition(Label(user)+ Groups + Separator) | <https://ui.shadcn.com/docs/components/dropdown-menu> |
| Primer(GitHub) | 無專門元件;ActionMenu + Overlay + ActionList composition | <https://primer.style/components/action-menu> |
| Material 3 | 無專門元件;navigation drawer 帳號 switcher 放 drawer header 區(placement guidance) | <https://m3.material.io/components/navigation-drawer>(placement cite 已在 app-shell.spec.md) |

**收斂**:trigger 出貨為專門元件(上表第一列的路線:DS 內兩份規格都要同一個 trigger,而 `DropdownMenu` 沒有一個 prop 能做到 identity trigger + 選單第一行的名字)+ 內容維持 DropdownMenu composition 開放(上表第二、三列的路線,`children` 取代)。

## 相關

- `../AppShell/app-shell.spec.md` — 帳號入口放置 SSOT
- `../Avatar/avatar.spec.md` — trigger identity mark
- `../DropdownMenu/dropdown-menu.spec.md` — menu behavior / disabled item / keyboard owner
- `../ProfileCard/profile-card.spec.md` — 「自己」帳號入口 vs「別人」資料卡分界
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/account-menu.md`
