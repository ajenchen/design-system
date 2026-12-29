---
component: ProfileCard
family: composite
traits: []
variants: {}
sizes: {}
benchmark:
  - Polaris MediaCard: github.com/Shopify/polaris/tree/main/polaris-react/src/components/MediaCard
  - MUI Card: github.com/mui/material-ui/tree/master/packages/mui-material/src/Card
---

# ProfileCard 設計原則

人員 HoverCard 的標準內容模板:Avatar + Text + Button。不含觸發與定位(那是 HoverCard 的職責)。

**Layout Family**:非上述 family — composite(Avatar prefix + text block + action suffix;跨 section 垂直堆疊由 `border-t border-divider` 分隔)。

---

## 何時用

- **滑過頭像或人名就看人員詳情**:留言者 / 指派者 / 成員列表、`@username`、Settings 成員列表、PR reviewer 清單
- **需要快速動作的人員資訊**:可放 CTA button(Message / Invite / Follow)

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 點擊進入人員 profile 頁 | `<a>` 或 Link | 點擊是導覽;帶連結的文字人名滑過仍可觸發名片(誰可以觸發見 `../Avatar/avatar.spec.md`「何時用」) |
| 人員清單 row | `<ItemAvatar>`(照樣帶名片,見 `../Avatar/avatar.spec.md`「Avatar HoverCard 原則」;大小照 `../../patterns/element-anatomy/item-anatomy.spec.md`「Avatar 尺寸選擇」)+ `<ItemContent>` | ProfileCard 是滑過才展開的內容，不是 list row 樣式 |
| 單純顯示一個人（頭像加名字）| `PersonDisplay` | ProfileCard 是完整資訊卡，只在滑過頭像或人名時出現 |
| 複雜人員表單（編輯角色 / 權限）| `Dialog` 或專用頁面 | ProfileCard 是快速預覽，不承載複雜互動 |

## 近親職責分界

| 元件 | 職責 | 不管 |
|---|---|---|
| ProfileCard(本元件) | 人員資訊**內容模板**(header / status / info / view more) | 觸發、定位、浮層外殼(radius / border / shadow) |
| HoverCard | 浮層**容器**(觸發 / 定位);外殼由使用方套 `HOVER_CARD_SURFACE_CLASS`(Avatar `hoverCard` 已內建),詳 `hover-card.spec.md` | 內容結構 |
| Avatar | 身份視覺;`hoverCard` prop 一鍵整合 ProfileCard | card 內容本身 |
| Tooltip | 純文字 hover 提示(不可互動) | 結構化人員資訊 |

## 結構

**三層 chrome 結構**(2026-04-23 canonical):

```
┌─────────────────────────────┐
│ HEADER(固定不捲)            │  ← Profile(Avatar + Name + Subtitle)+ Actions(選用)
├─────────────────────────────┤
│ BODY(可垂直捲動)            │  ← Status section(v12 conditional)+ Info fields(always-render)
│ ↕ 空間不足時此區捲動         │    Status undefined → 整 status block skip
├─────────────────────────────┤
│ FOOTER(固定不捲)            │  ← View more(傳 onViewMore 時顯示,詳「View More」)
└─────────────────────────────┘
```

- **Header 固定**:Profile + Actions 一體,**不捲動**(使用者的視覺 anchor:誰 + 可對他做什麼)
- **Body 可捲動**:Status section + Info fields。以 `<ScrollArea>` 包(cross-OS overlay 捲軸)
- **Footer 固定**:傳入 `onViewMore` 時 View more 固定於底,未傳則不渲染 —— 從 hover 預覽到完整 profile 的出口(「View More」)

**`status` 沒給 → 整塊狀態區隱藏,等資料到才 render**(v12 rule;【AI 推導;2026-05-14 原記 user 拍板,查無原話】)。每個 user 在 production 都有 presence,所以沒給只可能是資料還沒讀到(loading transient),不是「user 沒設定狀態」;**禁** render「Status not set」這種 placeholder 文字。此規則只屬 ProfileCard,FileItem / DescriptionList / DataTable cell 各有自己的 placeholder 邏輯。

**只有一種結構,不做「精簡版」變體**:未傳的 section 就不渲染,不另開 minimal variant。同一個人的卡片在不同畫面長得不一樣,使用者每次都得重新找資訊在哪。

**DS-wide PersonData 預設展示一致 canonical**:任何 PersonData 來源展示 ProfileCard 時,`description` / `fields` 預設都應提供;`status` / `statusMessage` 只有 loading transient 或示範資料才會缺。

Section 之間用 `border-t border-divider` 分隔(見 `separator.spec.md`「元件固定結構 → CSS `border-t/b border-divider`」)。詳細 class / padding token 見 `profile-card.tsx`。

## 寬度（元件級常數）

單一元件級寬度 320px,不隨人員內容改變,HoverCard 浮層量測由它決定;數值與 utility 由 `profile-card.tsx` 擁有。內容量可預期,固定寬度讓不同人員共用穩定的 panel measure,所以不用 min / max。

單一元件獨有的結構常數留在 component code + 本 spec,**不抽為跨元件 token**(token 只管共享值,如 `--field-height-*`、`--layout-space-*`)。

## Action 行(2026-04-20 canonical)

Action 區**永遠等寬均分容器寬度**:每個 Button 取相同 `1fr`,只有一個時撐滿整個 ProfileCard 寬(class 見 `profile-card.tsx` Action 區註解)。

```
[ 傳訊息    ][ 語音通話   ]     ← 2 個 action:各 50%(語音通話按下直接撥出、不開選單 → 不畫下拉箭頭)
[       傳訊息          ]       ← 1 個 action:100%
[ 追蹤  ][ 傳訊息 ][ ...]       ← 3 個 action:各 33%
```

為什麼等寬:這些是 relationship actions(傳訊息 / 語音通話 / 追蹤),視覺權重對等、無主次之分,等寬讓命中區與優先序相同;單一 action 撐滿整行,不會孤零零縮在左邊。

**預設動作 = 「傳訊息 + 語音通話」**(chat app 標配,由 profile-card.tsx export 的 `ProfileCardDefaultActions` 承載;文案可經它的 `labels` 覆寫)。story / principles / consumer code 不要每個範例改成不同 action —— 會讓人以為 action 隨情境自動變。**例外**:要展示 1 個 / 3 個 action 的數量差異時才改,並明示。

## Profile Header

- **Avatar**：透過 Avatar `status` prop 顯示狀態圓點（見 `avatar.spec.md`）
- **Text column 對齊**：最小高度對齊 avatar 高度 —— 單行名字垂直置中於 avatar,多行名字 + subtitle 自然撐高。64 的頭像比名字一行 + 間距 + subtitle 一行高,照 `../../patterns/element-anatomy/item-anatomy.spec.md`「前綴比兩行字高:字對前綴置中」;兩行字高照名字與 subtitle 的字級算、不看這次有沒有傳 subtitle(同一節的「說明可以不傳」邊界),沒傳時一樣置中
- **字級層級**：Name > Subtitle；name 為 strong weight,subtitle 為 secondary color

## Status 區

狀態標籤是展示資訊、不可點擊,以 `bg-muted` 承載(視覺重量比 `bg-secondary` 低,不暗示互動;登記在 `../../tokens/color/color.spec.md`「Static Subtle Background」段的 `bg-muted` 列)。

狀態點顏色走 `--status-*` presence token(2026-04-20):`online` / `busy` / `do-not-disturb` / `away` / `offline`——跟 Avatar status 同源、獨立於 success/warning/error(presence 不是 validation state)。

**狀態點與 Avatar 右下角的點是同一份畫法**(2026-12-19 起,BL-425):畫法 = `../Avatar/avatar-presence.tsx`,五種狀態各一個形狀(綠底白勾 / 實心 / 忙碌的顏色加一條白橫槓 / 黃底深色時鐘 / 灰色空心圈加叉;形狀與顏色的唯一住處 = `../Avatar/avatar.spec.md`「Status 形狀(五態)」)。**狀態列用公開零件 `PresenceDot`(`size="md"`):16 的圖示格、點 14 放在格子正中間**(狀態列的字是 text-body,跟 md 列的圖示同一格;10 → 14 出自 2026-12-19 BL-426 決策頁「選單和名片上的狀態點都定為 14、做成一個共用零件」,user 回「共用零件 可以」;算法住 `../Avatar/avatar.spec.md`「PresenceDot(公開零件)」);離線的空心圈中間露出狀態列的 `bg-muted`。訊息必須包在 `<DescriptionList>` 內以 `<DescriptionItem>` 呈現(不可孤立 dt/dd),**完整顯示不截斷**——內容過長時由 Body 區 `<ScrollArea>` 在固定高度內捲動,不 clamp 行數。

## Info Fields

使用 `DescriptionList cols={2}`，適合展示 ID、員工編號等短屬性。

## View More

`Button variant="link" size="sm" className="w-full"`——填滿容器寬度的文字按鈕,自成一塊(`border-t border-divider`、`py-3` 12px,比一般 link 按鈕多呼吸空間,不跟 Body 邊界混淆)。

只在傳入 `onViewMore` callback 時顯示。滑過頭像浮出的名片恆傳、恆顯示(`../Avatar/avatar.spec.md`「`onViewMore` 為 hover context 必含」)。

**個別停用動作**:`ProfileCardDefaultActions` 的 `actionStates`(鍵 `chat` / `call`)與 ProfileCard 的 `viewMoreState`,欄位照 Button 的 `disabled` + `disabledReason`;經 PersonDisplay / PeoplePicker 浮出的名片由 `PersonData.actionStates`(鍵 `chat` / `call` / `viewMore`)轉入。給原因 = 按了不做事、滑過出 Tooltip 說原因、讀屏念原因;沒原因照舊原生停用。規則 `../../../ds-canonical/references/keyboard-model-canonical.md`「單獨的按鈕與 assist chip」:名片直接放在頁面上時,Tab 停得到這顆、聚焦也出原因;滑過開的名片,鍵盤到不了裡面(「A11y 預設」)。

## 文案(DS 預設 = 中文,全部可覆寫)

DS 預設文案的語言照 `../../lib/i18n/README.md`「Fallback chain」:1 consumer prop → 2 `I18nProvider` 的 `profile-card` 那一組 → 3 DS 預設中文(user F1「預設語言是中文」)。經 PersonDisplay / PeoplePicker / DataTable 人員格浮出的名片沒有 prop 可傳,靠第 2 層換字(`../PeoplePicker/person-display.tsx` `buildPersonProfileCard`):

| 位置 | DS 預設 | 覆寫 |
|---|---|---|
| 預設動作(`ProfileCardDefaultActions`) | 傳訊息 / 語音通話 | `ProfileCardDefaultActions` 的 `labels={{ chat, audioCall }}`;`I18nProvider` 的 `profile-card.chat` / `.audioCall` |
| 狀態標籤 | 線上 / 忙碌 / 請勿打擾 / 離開 / 離線(與 `../Avatar/avatar.spec.md`「Status 形狀(五態)」表、`../Avatar/avatar.anatomy.stories.tsx`「在線狀態」同一組字) | `labels={{ status: { online, busy, 'do-not-disturb', away, offline } }}`(可只給部分);`profile-card.statusOnline` / `.statusBusy` / `.statusDoNotDisturb` / `.statusAway` / `.statusOffline` |
| 狀態訊息欄名 | 狀態訊息 | `labels={{ statusMessage }}`;`profile-card.statusMessage` |
| 兩個預設欄位 | ID / 員工編號(「ID」是通用縮寫,不翻;同上方「Info Fields」) | `labels={{ id, employeeNumber }}`;`profile-card.id` / `.employeeNumber` |
| 查看更多 | 查看更多 | `viewMoreLabel`(既有 prop);`profile-card.viewMore` |

預設欄位的去重以「目前生效的欄名」比對 consumer `fields` 的 label(一 label 一 row):同名時 consumer 那一筆取代預設那一列,dev 模式警告 —— 預設欄位的值走 `defaultFieldValues`。

---

## 邊界案例

- **Name / Subtitle 超長**:自然換行撐高 header,不截斷(text column 最小高度對齊 avatar,見「Profile Header」)
- **欄位值超長**(狀態訊息同一條):值在自己那一欄內斷行,不畫進旁邊那一欄;有空白的值(「Engineering / Platform」)只在空白處斷,沒有空白的長字串(email / URL)放不下時才在字中斷 —— 值外包 `break-words`(`overflow-wrap: break-word`),不用 `break-all`(它會讓多字值從字中間斷)。依據 `../DescriptionList/description-list.spec.md`「無障礙」長值換行的直式兩條;閘 `scripts/gates/browser/overlay-story-contract-invariant.mjs` R13 / R14
- **Status 缺值**:整塊隱藏(「結構」)。有狀態、沒有狀態訊息時,「狀態訊息」那一列照畫,值顯 `-`(同下一條的 placeholder)。ProfileCard **無整卡 loading prop**,資料未到時整張卡怎麼呈現由 consumer 決定;用骨架的,等同一個人的姓名、職稱、頭像到齊再換成 ProfileCard(`../Skeleton/skeleton.spec.md`「何時用」),只有在線狀態可以晚到【AI 推導】
- **Info fields 缺值**:default fields 永遠 render,缺資料(沒給、`null` 或空字串;consumer `fields` 的值同一個判斷)顯半形 `-` placeholder(`text-foreground`——對齊 DS 空值顯示 canonical:不可編輯供檢視的空值同 readonly 值色;section 結構不收合);consumer `fields` label 撞 default 時 consumer 值 win(dedup canonical,詳 `profile-card.tsx`)
- **內容過長**:超過可用高度時 Body 以 ScrollArea 捲動,不 clamp 行數

---

## 禁止事項

- ❌ 在 HoverCard 外直接用 ProfileCard 當 standalone card——它是 HoverCard content 模板,外殼(radius / border / shadow)與定位都由使用方給。需要 card 佈局時用專屬元件或自組 Surface
- ❌ 硬寫內部 Avatar size——會破壞 text column 對齊(「Profile Header」)
- ❌ override HoverCard `z-index` / `sideOffset` / `collisionPadding`——浮層行為由 `../HoverCard/hover-card.spec.md` + `../../tokens/elevation/elevation.spec.md`「擺放」「疊放順序」管理
- ❌ 塞非人員資料(例如檔案預覽、物件資訊)——其他 hover 詳情請自組 HoverCard content
- ❌ Status section 的狀態點不要自訂色或自畫——走 `PresenceDot`(`--status-online/busy/away/offline` presence token,請勿打擾沿用 busy),與 Avatar status 同一份畫法,改色或另畫會跨元件漂移
- ❌ Action button 放動詞性 icon-only、破壞性動作(例 Trash2 刪除)——這裡是關係型快速動作(Message / Invite / Follow),破壞性操作走 Dialog confirm flow

---

## A11y 預設

- **Trigger 整合**:Avatar 作為 HoverCard trigger 時,`onFocus` / `onBlur` 與 mouseenter/leave 同時觸發由 Radix HoverCard 管理——鍵盤使用者 Tab 到 avatar 可自動顯示 card,Escape 關閉
- **Focus 順序**:HoverCard **不抓取 focus 進入浮層**(機制見 `../HoverCard/hover-card.spec.md`「A11y 預設」):鍵盤使用者 Tab 只停在 trigger(Avatar),**無法 Tab 逐一聚焦浮層內的 action / view more**。這些動作要另有鍵盤可達的入口,或整個改用 Popover / Dialog(改成點開時點哪裡 → `../HoverCard/hover-card.spec.md`「與 Tooltip 的分界」)
- **Live region 語意**:ProfileCard 是展示內容,非 announcement,不套 `aria-live`
- **DL 語意**:Info Fields 使用 DescriptionList(`<dl>/<dt>/<dd>`),詳見 `../DescriptionList/description-list.spec.md`「無障礙」段
- **CTA button aria-label**:icon-only action button 必須帶 `aria-label`(「傳訊息給 {name}」「加入 {name} 為好友」),不只是 icon 視覺
- **色彩對比**:Status badge `bg-muted` + `text-foreground` / Avatar status 圓點均通過 WCAG AA,不依賴單一色彩載體(搭配文字標籤)

---

## 為何無 SizeMatrix

固定 320px 寬(「寬度」),Section 高度由內容撐開,沒有 size tier。設計規格頁 = `Overview` + `ColorMatrix`(Status 色)+ `StateBehavior`(空值 / 過長文字)+ `Accessibility`;不做 `Inspector`,關掉區段就成了已取消的精簡版,每一段何時出現看 `Overview` 的表;從頭像開卡的用法看展示 `Default`。`SectionMatrix`(完整結構)只給瀏覽器檢查量。

---

## 相關

- `../HoverCard/hover-card.spec.md` — ProfileCard 的浮層容器（觸發與定位由 HoverCard 負責）
- `../Avatar/avatar.spec.md` — Profile header 的身份視覺（Avatar 的 `hoverCard` prop 自動整合 ProfileCard）
- `../Tooltip/tooltip.spec.md` — 純文字 hover 提示（ProfileCard 是可互動 hover content）
- `../DescriptionList/description-list.spec.md` — Info fields 的 label / value 佈局
- `../Button/button.spec.md` — Action button（Message / Invite 等 CTA）
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/profile-card.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `account-menu.spec.md`
- `avatar.spec.md`
- `description-list.spec.md`
- `hover-card.spec.md`
- `people-picker.spec.md`
- `tag.spec.md`
