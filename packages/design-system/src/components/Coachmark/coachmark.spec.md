---
component: Coachmark
family: composite
traits:
  - isOverlay
variants: {}
sizes: {}
benchmark:
  - Radix Popover primitive: github.com/radix-ui/primitives/tree/main/packages/react/popover
  - Shepherd onboarding: github.com/shipshapecode/shepherd
---


# Coachmark 設計原則

## 定位

Coachmark 是**主動推送的功能介紹浮層**——anchor 到特定 UI 元素(或不指定錨點、固定在畫面右下角,見「固定在畫面右下角(不指定錨點)」),帶 media + title + description + footer 按鈕列,用於首次功能介紹 / onboarding 多步導覽 / 新功能提示。

**實作基礎**:Popover 的 composition pattern——完全消費 Popover 的定位、動畫、焦點管理、overlay-surface padding 系統,不自寫浮層邏輯(不指定錨點時外層換成 Popover 的 `PopoverSurface`:同一份 Popover 外殼,不經 Radix 的定位、關閉層與焦點鎖;卡片本身仍是同一份)。差別:(1) **Header 可選**(`kind="tips" | "new-features" | ReactNode`;single-step 常無 header、multi-step tour 建議帶 header 提示整體脈絡),(2) 有 **Media 區**(可選,頂部 full-width 圖 / 截圖 / illustration),(3) Footer 左邊多一個 step 計數,(4) Footer 上方**不畫分隔線**(見「與 Popover 的關係」)。

**Layout Family**:非上述 family — composite / multi-section(Media / Body / Footer 多區塊組合)。

`Coachmark` 在本 DS 專指用於解說功能或分步導覽的暫時性浮層(錨定目標,或不指定錨點時固定在畫面右下角)；命名不延伸到一般 Tooltip、Popover 或 Dialog。

---

## 與 Popover 的關係

Coachmark **就是** Popover 的 composition —— 不是競品。改 Popover 視覺(bg / border / shadow / radius / padding)Coachmark 自動跟進,不需雙邊同步。唯一 Coachmark 自己擁有的視覺決策:

- **預設比 Popover 寬一階**:容納 media + 多行 description(主動推送內容量 > 篩選面板);固定單一寬度、無 size variant,具體寬度值見 `coachmark.tsx`
- **Footer 分左右**:step 計數(左,`mr-auto`)+ actions(右;放不下時照 `../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceFooter」換到下一行)，把目前位置與可執行導覽分成兩個穩定區域
- **Footer 不畫上分隔線**:`PopoverFooter` 預設帶上分隔線,Coachmark 傳 `!border-t-0` 拿掉(`coachmark.tsx`)。理由照程式註解原文:「footer 無上方分隔線(media + body + footer 視覺一氣呵成,不像 Dialog 需要 header/footer 分隔強化結構)」。所以整張卡的分隔線只有一條 —— 有 Header(傳了 `kind`)時 Header 底下那條(`PopoverHeader` 自帶);沒有 Header 就一條都沒有(見「Anatomy」)

**外殼不是 Coachmark 的決策**:Popover 外殼沒有內距、帶 `overflow-hidden`(`../Popover/popover.spec.md`「結構化組合」、`popover.tsx` 的 `PopoverContent`),所以 Media 邊緣貼齊外殼圓角是沿用外殼的結果;Body / Footer 各自消費 overlay-surface 內距 token。`coachmark.tsx` 另寫的 `p-0 overflow-hidden` 與外殼重複,畫面不靠它。更正經過(2026-11-18)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」。

SSOT 規則:**Coachmark 不重寫 Popover 的任何視覺 token**,只加自己結構層的差異。

---

## 與 Dialog 的分界

**核心差別:是否阻斷使用者流程**。

- **Coachmark**(non-modal 輔助):使用者可忽略、可 skip、可繼續原本的操作。onboarding 的精神是「幫忙介紹但不強迫」
- **Dialog**(modal 阻斷):使用者必須處理(確認 / 取消 / 完成表單)才能繼續

**判斷法**:「這個資訊不看會怎樣?」不看也能用 → Coachmark;不看就做不下去(破壞性動作、必要資訊輸入、多步表單)→ Dialog。使用者點了才出現的(側板、浮層)也在候選時,照 `../Dialog/dialog.spec.md`「對話框、側板、浮層、引導:用哪一個」四題。

**為什麼 onboarding 絕不用 Dialog**:強制彈窗打斷使用者自主探索的動線,心理上造成「又是 tutorial?跳過」的本能反彈。Coachmark 的 non-modal 特性讓使用者保持主控權,tour 反而更容易被完整看完。

**常見誤解**:「必須完成才能繼續用產品」的強制流程 ≠ Coachmark scope — 強制完成 = 阻斷 = Dialog(Coachmark 永遠可退出,見禁止事項「不強迫完成 tour」);hover 查詢式說明也 ≠ Coachmark — 那是 Tooltip 的被動模型(見「何時不用」)。

---

## 何時用

| 場景 | 範例 |
|------|------|
| 首次功能介紹 | 第一次使用 AI 助理功能時,anchor 到 AI 按鈕介紹「點這裡開始對話」 |
| Onboarding 多步導覽 | 新工作區 3 步導覽:建立 workspace → 邀請成員 → 建立第一個頁面 |
| 版本更新 / What's new | 新 dashboard view 上線時提示「試試新的圖表模式」 |
| 新功能發現 | Intercom-style feature discovery,anchor 到功能 icon 並說明價值 |

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 錯誤訊息 / 系統通知 | `Alert` 或 `Toast`(怎麼選 → `../Alert/alert.spec.md`「與 Toast / Notice 的分界」) | Coachmark 是主動推送「要不要試試」,不是事件回饋 |
| 靜態 help text(hover 說明) | `Tooltip` | Tooltip 是被動查詢,Coachmark 是主動推送 |
| 確認破壞性動作 | `Dialog` | Coachmark 可忽略,破壞性動作必須阻斷 |
| 必要資訊輸入(表單 wizard) | `Dialog` + `Steps`(3 步內;更長 → 獨立頁面) | 必填欄位不能讓使用者 skip |
| 一般點擊觸發的浮層面板 | `Popover` | Coachmark 是「系統主動出現」,Popover 是使用者點擊才出現 |
| Hover 觸發可互動浮層 | `HoverCard` | 觸發模型不同(Coachmark 由外部狀態控制) |

---

## Anatomy

```
┌────────────────────────────────┐
│ Header(可選)                  │  ← kind="tips"/"new-features";tour-level title
│   使用技巧 / 新功能介紹        │
├────────────────────────────────┤  ← 整張卡唯一畫出來的分隔線(Header 自帶;沒有 Header 就沒有)
│ Media                          │  ← 可選,頂部 full-width,AspectRatio 鎖比例(預設 16:9)
│ (image / illustration / video) │     邊緣貼齊外殼圓角
│ · · · · · · · · · · · · · · ·  │  ← 點線只標分區的分界:不畫線,分區直接相接
│ Body                           │  ← Title + Description(token 見「視覺 Token」表)
│   Title                        │
│   Description                  │
│ · · · · · · · · · · · · · · ·  │  ← 不畫線:Footer 拿掉 PopoverFooter 預設的上分隔線(見「與 Popover 的關係」)
│ Footer                         │  ← 左 step 計數 / 右 actions
│ 第 1 步，共 3 步[略過][下一步] │     多步驟第一步:有略過,無上一步
│ 第 2 步，共 3 步[上一步][下一步]│     多步驟中段:有上一步,略過自動隱藏
│                  [知道了]      │     單步驟:無步驟計數 / 上一步 / 略過,只 CTA
└────────────────────────────────┘
```

Media + Body 合稱**內容區**:超過可用高度時只有這一區捲動,Header / Footer 固定(見「高度與捲動」)。

---

## Props 結構

- `children` — trigger anchor(用 Popover asChild 定位)。**選填**(2026-12-01 起):不傳 = 卡片固定在畫面右下角(見「固定在畫面右下角(不指定錨點)」)。傳的話**必為單一 anchor element**(型別 `ReactElement`;asChild Slot 契約,對齊 Popover / Tooltip / HoverCard——多元素 / fragment / string 會 `React.Children.only` runtime 炸,型別收緊讓錯誤提前到 compile 期)
- `kind` — `'tips' | 'new-features' | ReactNode`;有值則渲染 Header(tour-level title)
- `image` — ReactNode 媒體區;不傳則不渲染
- `mediaRatio` — Media 長寬比(預設 `16/9`,見「Media 區規則」)
- `title` / `description` — 文字內容;兩個都不傳則整個 Body 不渲染
- `step` — `{ current, total }`;有值則 footer 左側顯示步驟計數(預設「第 2 步，共 3 步」,與 Steps 的讀屏文字同一句話)
- `onSkip` / `onNext` / `onPrev` — footer 按鈕 callback;無 callback 不渲染該按鈕
- `isLastStep` — `true` 影響 CTA 文字(見下方「CTA 語義表」)
- `doneLabel` — 單步驟 CTA 自訂文字(預設 `'知道了'`)
- `labels` — 卡片文案覆寫 `Partial<{ previous; skip; next; finish; step(current, total); kindTips; kindNewFeatures; ariaLabel }>`,逐鍵 `labels` → I18nProvider `coachmark.<鍵>` → DS 預設(同 `../FileViewer/file-viewer.spec.md` 的 `labels` 先例;`doneLabel` 同一條路,鍵 `coachmark.doneLabel`)。**DS 預設文案 = 中文**〔UD-U1021-20〕(`../../lib/i18n/README.md`「Fallback chain」3:上一步 / 略過 / 下一步 / 完成 / 第 N 步，共 M 步)
- `open` / `onOpenChange` — controlled 控制(多步 tour 由 consumer 管理);`defaultOpen` — 非受控的初始開關(進頁面就要出現時傳)
- `side` / `align` / `sideOffset` — 定位,對齊 Popover props(`align` 跟隨 trigger 位置,規則住 `../../tokens/elevation/elevation.spec.md`「擺放」第 2 條);只在有 `children`(錨點)時作用

### CTA 語義表(世界級 canonical)

| 情境 | `onPrev` | `isLastStep` | CTA 文字 | 略過鍵顯示? |
|------|----------|--------------|----------|-----------|
| **單步驟**(只 1 步) | — | `true` | `doneLabel ?? '知道了'` | 否(單步驟無 skip 意義) |
| Multi 第一步 | — | `false` | `labels.next`(預設「下一步」) | **是**(尚未投入進度) |
| Multi 中間步 | ✓ | `false` | `labels.next`(預設「下一步」) | 否(有上一步時不再略過) |
| Multi 最後步 | ✓ | `true` | `labels.finish`(預設「完成」) | 否 |

**為什麼單步驟 CTA 不叫「下一步」**:「下一步」語義隱含「還有下一步」,single step 用它使用者會困惑「後面還有嗎?」。單步驟一律用「知道了 / Got it / Start」類完成詞。

**為什麼有上一步時不顯示略過**:使用者按「下一步」進到 step 2+ 代表已投入進度,此時同時出現「上一步(回上一步)」和「略過(放棄全部)」語義衝突;想退出的使用者按 Esc / 關閉圖示即可(Radix 預設 Esc = dismiss;關閉圖示要傳 `kind` 才有,不指定錨點的卡片要焦點在裡面按 Esc 才關)。

---

## 高度與捲動

〔user 2026-11-22 拍板「丙」:「我以為高度應該要隨著內容自動在設計規格下長高，消費者自己去把控內容高度，但 coachmark 跟其他 select menu 一樣，萬一真的遇到很極端的狀況也不會溢出螢幕之外，會變成body 是可以捲動的，這樣才是最 SSOT 的方式吧？」〕

- **高度隨內容**:外殼寬度固定(見「與 Popover 的關係」),高度跟著內容長;說明寫幾行由使用端決定,元件不設行數上限
- **最高到可用高度**:上限沿用 Popover 外殼(`../Popover/popover.spec.md`「實作 —— 極長內容」:Radix 算出的觸發點那一側可用高度,已扣安全邊距;公式與常數的唯一住處 `../../tokens/elevation/elevation.spec.md`「浮層高度上限」),卡片不會超出視窗
- **超過時內容區捲動**:Header(標題列)與 Footer(步驟計數 / 按鈕)不縮、永遠看得到;中間的內容區(Media + Body)包 `ScrollArea` 捲動 —— 與長內容 Popover 同款(`../../patterns/overlay-surface/overlay-surface.spec.md`「Popover 例外」「Coachmark」)
- **鍵盤**:內容區真的捲得動時才進 Tab 順序(`tabIndex=0`,焦點框是 ScrollArea 自帶的 inset DS focus ring,`../ScrollArea/scroll-area.spec.md`),聚焦後方向鍵 / PageDown / End 捲動;放得下時不多這一站(overlay-surface.spec.md「Focus ownership」:短內容不是捲動區)
- **放得下時畫面不變**:內容區高度 = 內容高度,Media 照樣貼齊外殼(「Media 區規則」位置)、Body 內距照 overlay-surface
- 機械檢查:`scripts/gates/browser/overlay-story-contract-invariant.mjs` R19(放得下時說明底不低於頁腳頂、內容區不是 Tab 停點)/ R20(展示檔裡標 `tags: ['test-only']` 的「內容超過可用高度:捲動回歸量測夾具」:內容區捲得動、可用鍵盤捲到底、標題列與頁腳在畫面內;夾具故意塞超長說明,只給量具用,不是範例)

---

## 固定在畫面右下角(不指定錨點)

〔user 2026-12-01 定案:「我就是要原本完完整整的 coach mark 樣式完全不變完全SSOT只是多了一個可以固定在畫面右下的選項而已」;範圍確認「所以結論會動的就是如你先前所說」 —— 只改下面三點(位置、⌥T、Esc),其餘不動。原話全文與經過見待辦 BL-120〕

不傳 `children`(錨點)時,卡片固定在畫面右下角。

- **卡片本身同一份**:外殼、標題列(× 照舊只在傳 `kind` 時出現)、媒體、標題 / 說明、頁腳按鈕與「CTA 語義表」、寬度、「高度與捲動」,與錨定時是同一份程式(`coachmark.tsx` 的 `card`;外層換成 `../Popover/popover.tsx` 的 `PopoverSurface`,消費同一份 Popover 外殼 class)。沒有角落專用的樣式、收合狀態或閃動點。
- **哪一種**【AI 推導】:要指著某個元素教「點這裡」(多步導覽的每一步)→ 傳錨點;不必指著元素的功能介紹(版本更新 / What's new)→ 不傳。
- **位置**:離視窗右、下的距離與 Toast 同一套(`../Toast/toast.spec.md`「落點」:sonner 預設,桌機 24px、視窗寬 600px 以下 16px);數字的鏡像住 `../../tokens/elevation/overlay-geometry.ts` `VIEWPORT_CORNER_OFFSET`,不是 layout-space 的 loose(loose 跟密度切換,這組跟視窗寬切換)。寬照舊;視窗比卡片還窄時縮到「視窗寬 − 左右各一份距離」。以整個視窗為準,不為側欄、面板、AI 入口鈕避讓。
- **與 Toast、AI 入口鈕同在右下角**:兩邊都不讓位,層級不改(`../../tokens/elevation/elevation.spec.md`「疊放順序」):Toast(`z-[60]`)出現時暫時蓋在卡片上,消失或按 × 後卡片完整露出(Toast 不避讓〔UD-H31〕);卡片(Popover 外殼 `z-50`)蓋在 AI 入口鈕與 AI agent 浮層上。
- **高度上限**:視窗高 − 下緣距離 − 上緣 collisionPadding(`overlay-geometry.ts` `viewportCornerAvailableHeight`);超過時照「高度與捲動」。
- **開與關**:沒有觸發點 —— 進頁面就出現傳 `defaultOpen`,或用受控 `open`。關閉:推進鍵 / 略過 / ×(有 `kind` 時)/ `Esc`(焦點在卡片裡);**點外面、焦點離開都不關**(一直停著的卡片不能在使用者按 Tab 或點頁面時就被關掉)。
- **鍵盤**:開啟時**不搶焦點**。`⌥T` / `Alt+T`(Toast 的熱鍵,`../Toast/toast.spec.md`「A11y 預設」)從頁面跳進卡片,落點 = 卡片容器(同錨定:Tab 才到按鈕、Enter 不誤推進);焦點已在卡片裡時再按一次,照舊跳進 Toast 通知清單。卡片也在頁面 Tab 順序的最後。`Esc` 只在焦點在卡片裡時關閉(全 DS 的規則 → `../../../ds-canonical/references/keyboard-model-canonical.md`「`Esc` 一次只關最內層(全 DS 規則)」;`../../lib/overlay-escape.ts` `useEscapeRegion`;不經 Radix 的全文件 `Esc`,所以不會搶走 Dialog 的 `Esc`);關閉後焦點回到進卡片之前的地方(`../../lib/overlay-focus-return.ts` `returnFocusToOpener`);那時焦點在小面板、選單或下拉清單裡 → 那一層跟著收掉就回打開它的觸發鈕,還開著(產品設成點外面不收)就回裡面那一顆;那一顆不見了 → 它原來位置的下一站(2026-12-28;修前掉到 `body`;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-entered-from-layer)。
- **讀屏**:卡片出現時 polite 播報「卡片名稱 alt+T」(名稱 = 標題列文字與主標題;熱鍵寫法同 Toast 通知清單的地標名稱「通知 alt+T」);卡片照舊 `role="dialog"`,名稱同錨定。
- 機械檢查:`scripts/gates/browser/coachmark-corner-invariant.mjs`(靜態:鏡像的距離、斷點、熱鍵 = sonner 建置裡的值;真建置:寬 / 窄視窗卡片右下 = 同頁 Toast 右下、焦點在外 Esc 不關 / 在內關、⌥T 進得去、播報;`--selftest` 各注入一種壞法必紅)

---

## Media 區規則

- **比例**:預設 16:9(`mediaRatio` prop 預設 `16/9`),由 `AspectRatio` 鎖長寬比 — 同一段 tour 各步驟維持一致比例,consumer 不需自己算高度。需要時 consumer 可傳 `mediaRatio`(如 `4/3` 產品截圖 / `1/1` 方圖 / `3/4` 直式)覆寫
- **背景**:預設 `bg-muted`(當內容是 illustration 或透明 PNG 時有底色)
- **邊緣**:圓角切齊靠外殼裁切(見「與 Popover 的關係」)——media 不自帶圓角
- **位置**【AI 推導 2026-11-13】:Media 是外殼的一個分區,跟 Header / Body / Footer 同層(見「Anatomy」),分區與分區直接相接、不留距離 —— 左右貼外殼內緣;上緣:沒有 Header 時貼外殼頂,有 Header 時貼 Header 底下那條分隔線;下緣直接接 Body(圖 → 內文標題的距離 = PopoverBody 自己的上內距)。Media 不是 Body 裡的內容,所以不套「標頭 → 第一個內容」那張表(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2「適用範圍與量法三點」(1))。閘 `scripts/gates/browser/overlay-story-contract-invariant.mjs` R17(上緣)/ R18(左右)
- **支援內容**:image / video / SVG illustration / animated GIF / Lottie
- **禁止**:不放互動元件(按鈕 / 輸入框)——media 純視覺說明,互動一律走 footer
- **示意圖**(2026-12-01,下游轉達、user 列入 BL-120 範圍):上一條的「互動元件」= 按了會觸發事件的元件。要畫「介面長什麼樣」的示意時,用本來就不能互動的標記畫(`div` / `span` / 圖片 / SVG;不用 `<button>` / `<input>`、不加 tabindex 與事件),畫成按鈕的樣子可以,整塊示意加 `inert` + `aria-hidden`(點不到、Tab 不進、讀屏不念 —— 圖要講的事寫在標題 / 說明裡)。圖區的風格與配色可以跳脫 DS 的外觀,畫出來的介面架構要看得出是原系統

---

## Multi-step Tour 模式

**Coachmark 本身不管理 step state**——consumer 自己管理 `currentStep` + 每步 anchor element:

```tsx
const [step, setStep] = useState(0)
const steps = [
  { anchorRef: workspaceBtnRef, title: '建立 workspace', ... },
  { anchorRef: inviteBtnRef, title: '邀請成員', ... },
  { anchorRef: projectBtnRef, title: '建立第一個專案', ... },
]
// 每步渲染一個 Coachmark,anchor 到對應元素
```

**設計建議**:
- **≤ 5 步**——超過使用者疲勞,改用靜態 onboarding 頁面
- **略過鍵何時出現、最後一步的字**——照上方「CTA 語義表」(看有沒有傳 `onPrev` 與 `isLastStep`,非讀 `step.current`)
- **教操作的導覽:每步 anchor 到對應 feature**(不必指著元素的功能介紹每一步都不傳錨點,見「固定在畫面右下角(不指定錨點)」)——不 anchor 或 anchor 到無關元素 = 失去「教 X 怎麼用」的精準性
- **Multi-step 建議傳 `kind="tips"` 或 `"new-features"`**——header 讓使用者一眼看出 tour 性質 / 何時結束的預期

### 目標在畫面外

每一次打開(第一步也算)目標不在畫面上,元件**先把目標捲進來再開卡片**,consumer 不用自己捲。

- **看不到才捲**:目標在視窗外,或被捲動區整個裁掉(判法 = 卡片藏不藏,`../Popover/popover.spec.md`「邊界案例」)。看得到的目標一格都不捲
- **目標置中,卡片放不下再多捲剛好缺的量**:目標不會停在黏住的頁首、表頭、頁尾底下。比「目標加卡片」還矮的捲動區只管目標,不替卡片讓位
- **一次到位,沒有捲動動畫**:目標看得到,卡片才顯示、才接得到焦點
- **只在打開那一刻捲**:開著時使用者自己捲走,不捲回來
- **產品自己的外層要裁切時用 `overflow: clip`,不用 `hidden`**:瀏覽器捲目標時連 `hidden` 的外層一起捲,使用者捲不回來

【AI 推導 2026-12-27】每次打開都看、看不到才捲:Ant Design 的 Tour(<https://unpkg.com/@rc-component/tour@2.4.1/es/hooks/useTarget.js> 22 行;置中、沒有動畫 <https://unpkg.com/@rc-component/tour@2.4.1/es/Tour.js> 20–23 行)、driver.js(<https://unpkg.com/driver.js@1.14.0/dist/driver.js.mjs>,置中、預設沒有動畫)、Reactour(<https://unpkg.com/@reactour/tour@3.8.0/dist/index.mjs> 82–93 行)。不照 react-joyride(<https://unpkg.com/react-joyride@3.2.0/src/defaults.ts> 24、62 行):捲到離頂端 20px,黏住的頁首會蓋住目標;第一步預設不捲。

---

## Footer 按鈕順序

上一步(可選)→ 略過(可選)→ 下一步 / 完成。

**對齊與順序的 owner 都不在本檔**:

1. **對齊**:浮層頁腳靠右,單側有內容時左右分開(`../../patterns/overlay-surface/overlay-surface.spec.md`「底部區域:按鈕列 vs 列式」表的「排版」列;先例就是本元件左側的步驟計數)。單步卡沒有計數也靠右 —— `coachmark.tsx` 用 `<span aria-hidden />` 佔住左側。
2. **順序 = 全局排序**(`../../patterns/action-bar/action-bar.spec.md`「全局排序」:`primary > secondary > tertiary > text`;**靠右對齊時 primary 在最右**、靠左對齊時 primary 在最左)→ 推進鍵(primary)在最右,上一步 / 略過(tertiary)在它左邊。
3. **本段不是步驟流程的通則,別處不得引本段當依據**:primary 在最右是「浮層頁腳靠右」的結果。頁面裡跟著內容、沒有標題的一排「上一步 / 下一步」照 `action-bar.spec.md`「對齊方向的決定」靠左、「下一步」在最左;放在頁面置底 footer 的(TreeView 步驟導覽右半邊,2026-10-20 user「Q1照建議」)照 `SurfaceFooter` 靠右、primary 在最右。

各鍵的語意:上一步 = 回到上一步(負方向,視覺權重低);略過 = 離開整個導覽的出口,不搶焦點;下一步 / 完成 = 推進主動線,所以是 `primary`(`../Button/button.spec.md`「Variant — 視覺強調等級」)。文字與何時出現照「CTA 語義表」;打開時焦點不落在推進鍵上,見「A11y 預設」。

---

## 視覺 Token

| 層 | Token | 說明 |
|----|-------|------|
| 浮層外殼 | 繼承 Popover(`bg-surface-raised` / `border-border` / `rounded-lg` / `--elevation-200`) | 改 Popover 自動跟進 |
| Media 背景 | `bg-muted` | illustration / 透明 PNG 底色 |
| Title | `text-body-lg font-medium text-foreground` | body 主 title(16px),比 kind header 的 `PopoverTitle` 小標籤(`text-body` 14px)重一階——主教學訊息是視覺主角 |
| Description | `text-body text-fg-secondary` | 主說明文字 |
| Step 計數 | `text-body text-fg-secondary tabular-nums` | 跟 body 內文同字體；固定數字 advance width，切換步驟時維持量測穩定 |
| Body padding | 左右 `px-[var(--layout-space-loose)]`;上下由容器自己給(SurfaceBody 宣告 `data-layout-body="hug"`,`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「容器自己判,不由寫的人挑值」),本規格不寫值 | overlay-surface SSOT(PopoverBody) |
| Footer padding | `px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]` | overlay-surface SSOT(PopoverFooter) |
| Width | 比 Popover 預設寬一階(固定,具體 class 見 `coachmark.tsx`) | 固定;consumer 可 className 覆寫 |

---

## 禁止事項

- ❌ **不用 Coachmark 做錯誤提示**——錯誤是系統回饋使用者動作的結果,用 `Alert` 或 `Toast`。Coachmark 是主動推送教學,語意相反
- ❌ **不用 Coachmark 做確認框**——確認破壞性動作必須阻斷流程,改用 `Dialog`
- ❌ **Media 區不放互動元件**——按鈕 / 輸入 / checkbox 一律走 footer。Media 是視覺說明不是互動區(畫成按鈕樣子、`inert` + `aria-hidden` 的示意可以,見「Media 區規則」示意圖)
- ❌ **不強迫完成 tour**——永遠提供退出機制(Esc / header Close / 第一步略過鍵)。沒有退出的 onboarding 讓使用者感到被綁架,反而降低完成率。註:header Close 僅在傳 `kind`(有 header)時才 render;無 `kind` 的 multi-step tour 第 2+ 步退出靠 Esc(指定錨點時隨時可用;固定在右下角時只在焦點在卡片裡才關,見「固定在畫面右下角(不指定錨點)」)。所以固定在右下角的 multi-step **務必**傳 `kind`,由 header Close 提供退出入口;指定錨點的建議傳
- ❌ **單步驟 CTA 不叫「下一步」、有上一步時不同時顯示略過**(見「CTA 語義表」;單步驟用 `'知道了'`,或經 `doneLabel` 傳「開始使用」這類完成詞)
- ❌ **不自包視覺 token**——bg / shadow / radius / padding 一律繼承 Popover,改視覺就改 Popover
- ❌ **不在 Coachmark 內放 nested Popover / Dialog**——tour 的角色是指向功能,不是讓使用者在 tour 內完成任務;複雜互動結束 tour 後再開。(一般浮層裡再開浮層的規則見 `../Popover/popover.spec.md`「禁止事項」)

---

## A11y 預設

- **焦點管理**(錨定時):開啟時焦點落在 content 容器本身,**不自動落在推進鍵** —— 使用者還在讀內文時按 Enter 不會誤推進(`onOpenAutoFocus` preventDefault 後 focus 容器)。要推進就按 Tab 到推進鍵再 Enter:單步無 header 一下即達;有 header 先到右上 ×,多步先經上一步 / 略過,內容區捲得動時 × 之後先到內容區。焦點也**不**停在 trigger:焦點在 content 樹外時按 Tab 會觸發 focus-outside 誤關,推進鍵鍵盤永遠到不了(`popover.spec.md`「A11y 預設」)。關閉時焦點還給 trigger
- **同一張卡片換步驟**(每一步指著同一個目標,或固定在畫面右下角):按「上一步」回到第一步,那顆鈕跟著不見 → 焦點交給卡片本身(同打開時的落點),不掉到 `body`;產品這時自己把焦點放到別處就不搶【AI 推導 2026-12-28,照 `ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 `body`」】
- **Esc、×、點外面(僅錨定時)**:都只觸發 `onOpenChange(false)`,**不觸發 `onSkip`**(那是「關閉浮層」,不是「明確略過」);要記錄看過與否請接 `onOpenChange`
- **ARIA**:trigger 自動 `aria-expanded` / `aria-controls`,content `role="dialog"`(Radix 預設)
- **不指定錨點(固定在畫面右下角)時**:焦點、`Esc`、鍵盤跳入與播報跟上面不同 —— 開啟不搶焦點、`Esc` 只在焦點在卡片裡才關、`⌥T` / `Alt+T` 跳進卡片、polite 播報,規則見「固定在畫面右下角(不指定錨點)」
- **Step 計數 tabular-nums**:螢幕閱讀器讀「第 2 步，共 3 步」語意清楚(完整句子,與 Steps 讀屏文字同一句)

---

## 邊界狀態

disabled / layout-space 繼承 Popover(鎖 `data-layout-space="md"` 保持 header py-tight 精簡;ui-size / 控件大小跟觸發點那一區 —— 不指定錨點時沒有觸發點,跟頁面),SSOT 見 `../../tokens/density/density.spec.md` 情境 1「浮層跟觸發點」;empty(title + description 都不傳)則 Body 不渲染(已於「Props 結構」規定);loading 由 consumer 決定。

- **步數 > 5**:元件不機械限制 — `step.total` 照實顯示(如「第 6 步，共 8 步」);≤ 5 是設計建議(見 Multi-step Tour),超過應改靜態 onboarding 頁
- **無 `image`**:整個 Media 區不渲染(非 skeleton 佔位,見「Props 結構」)
- **Multi-step 中途 Esc**:浮層關閉(`onOpenChange(false)`),step state 由 consumer 持有不受影響 — 再開啟從原 step 續;不觸發 `onSkip`(見「A11y 預設」)

---

## 相關

- `../Popover/popover.spec.md` — Coachmark 的實作基礎,所有浮層視覺 SSOT
- `../Dialog/dialog.spec.md` — modal 阻斷浮層,與 Coachmark non-modal 對立
- `../../patterns/overlay-surface/overlay-surface.spec.md` — Body / Footer padding SSOT(經 Popover 消費)
- `../Tooltip/tooltip.spec.md` — hover 觸發純文字提示
- `../HoverCard/hover-card.spec.md` — hover 觸發互動浮層
- `../Alert/alert.spec.md` — 系統通知 / 錯誤訊息(Alert 還是 Toast)
- 本 spec 的 Anatomy / 導覽狀態表與 `coachmark.tsx` — canonical authority
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/coachmark.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `aspect-ratio.spec.md`
- `overlay-surface.spec.md`
- `popover.spec.md`
