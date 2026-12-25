# 展示與設計原則

## 展示頁要讓人試到什麼

先看 `src/story-governance/category-matrix.json`。只有 `traitShape: true` 的類別套用下表。內部元件依 `internal: true` 或 `isInternal` 分類，提供組合參考即可。Tokens、Patterns 和應用程式範本各依所屬類別處理。

讀同名 `.spec.md` 檔頭的 `traits` 清單。每項能力都要有地方可查，同一則操作可以涵蓋多項能力。第一則公開範例選[最能代表用途的操作](example-selection.md)，名稱可直接寫情境，無須另建 `Default`。

| 規格宣告的能力 | 要讓讀者看到的差異 | 放在哪裡 |
|---|---|---|
| `hasVariants` | 各樣式在不同狀態下的配色 | 設計規格 `ColorMatrix` |
| `hasSizes` | 哪些尺寸跟著改，哪些固定 | 設計規格 `SizeMatrix` |
| `hasInteractiveStates` | 聚焦、停用或載入時，哪些操作和外觀改變 | 設計規格 `StateBehavior` |
| `isOverlay` | 如何開啟、操作和關閉 | 展示實際入口。用 `OpenSnapshot`、`defaultOpen` 或 `open` 驗證開啟狀態。用 `useState(true)` 時須將狀態傳給浮層的 `open`。模態浮層預先開啟的範例標 `test-only` |
| `isInputLike` | 怎麼發現輸入錯誤、如何修正 | 公開範例裡真的出現錯誤：畫出 `FieldError`，或操作步驟驗到欄位標成錯誤。範例名稱不限，`test-only` 的不算 |
| `isSelectionMulti` | 多個選項如何一起操作 | 公開範例裡真的畫一組，例如 `CheckboxGroup`，範例名稱不限，`test-only` 的不算。勾選、半選與停用的對照歸規格頁 |
| `isSelectionSingle` | 切換開關或改選一項的結果 | 依操作展示。單獨的開關不必多造一組 |
| `isStructural`、`hasActions` | 結構、選取範圍如何影響可用操作 | 展示改變操作的關鍵條件，例如選取資料後才能批次處理 |
| `isMatrixHeavy` | 多種外觀能否獨立調整 | 規格頁分開比較各項差異，只有互相影響的組合才交叉比較 |

例如一個欄位有三種尺寸，還能顯示錯誤。讀者在一張表單裡試填、修正，用 Controls 切換尺寸。要查錯誤時的邊框或文字間距，再到規格頁對照。

### 既有情境已涵蓋要求時

- 公開範例已經完整呈現，但檢查讀不出來，才在展示檔註明對應關係。例如錯誤說明由元件自己畫，或清單的錯誤歸打開它的欄位。每行只對應一項已宣告的能力，指向同檔可見的匯出名稱並說明實際操作。更名或合併時一起更新。測試和待辦事項都不能代替它。
- 樣式、尺寸、狀態對照若不適用，依[設計規格頁](anatomy-standard.md#哪些章節可以省略)逐章說明。展示頁的註解不能免除規格頁的要求。
- 圖示只換位置就合為 `WithIcon`。停用情境若值得單列，名稱用 `Disabled`。確有不同操作才在檔首五行內用 `// @story-split-rationale:` 解釋拆分原因。

```ts
// @story-trait-rationale: isInputLike -> ErrorText — 錯誤說明由欄位自己畫：離開後不是網址，就出現紅框和修正提示。
```

`check_story_invariants.sh` 的 R2、R3 檢查拆分、表中前六項對應位置和註解。每一列的實際行為仍須操作確認。若規格與元件不符，依 `story-rules.md` 的雙向檢閱流程查證，不為通過檢查改寫能力宣告。

## Principles canonical（設計原則）

使用指引集中在一則 `UsageGuidance`，`name` 固定為「使用指引」。在 `TutorialPage` 下依序放三個 `UsageSection`，不加前言或自訂段名。每段回答一個不同的問題。

### 使用指引的三個問題（Universal core）

| `kind` | 讀者的問題 | 以付款通知為例 |
|---|---|---|
| `when` | 什麼情況適合用？ | 扣款失敗，使用者稍後仍需回來補繳，在帳務頁保留 Alert。 |
| `whenNot` | 哪個條件改變就不適用？ | 只有卡號格式錯誤，直接在該欄下方顯示 FieldError。 |
| `siblings` | 相近元件要怎麼選？ | 更新成功只需短暫回報，用 Toast。移除最後一張卡前要先確認，用 Dialog。 |

可直接參考 `Alert/alert.principles.stories.tsx`。

### 何時可保留既有分篇（Legacy aliases 接受範圍）

保留既有分篇時，至少涵蓋下表兩種不同的判斷。兩篇都比較相近元件，仍只有一種。新增內容先放回使用指引。只有文字難以說清的視覺比較，或文案、組合等另有判準的主題，才另開一篇。其他主題用 `{Topic}Rule` 命名。

### Canonical naming（既有分篇的命名）

| 原有寫法 | 對應判斷 |
|---|---|
| `UsageScenarioRule` / `WhatItIs` / `MvpScope` | `WhenToUse` |
| `Forbidden*` / `Donts` / `Pitfalls` / `Prohibitions` / `NonGoals` / `VisualDonts` | **`WhenNotToUse`** |
| 比較相近元件 | `Vs{Sibling}Rule` |
| 文案取捨 | `ContentGuidelines` |

### 正反例放在哪裡

正反例只在設計原則頁並列，說清楚哪個條件讓選擇改變。需要操作時，用 `StoryLink` 連到展示頁的公開範例。

## 教學框的間距與標題

**教學頁的版面只有一個住所** `src/stories-helpers/examples/tutorial-page.tsx`。設計原則頁和 Tokens、Patterns 的教學段落共用下列排版。範例中的產品畫面依產品規格。

| 內容 | 寫法 |
|---|---|
| 頁面、段落 | `TutorialPage` 直接包 `TutorialSection` 或規則。使用指引專用 `UsageSection`。不手寫段落外框、標題或額外間距，不傳樣式給頁根。 |
| 規則 | 在模組頂層用 `createTutorialRule()` 建立 `TutorialRule`。標題寫選擇，`note` 說理由。含操作範例時傳 `{ examples: true }`，需要自然寬度加 `naturalWidth`，限寬用 `examplesClassName`。範例區不得留空。 |
| 文字與導覽 | 段落用 `DocText`，清單用 `TutorialList`，表格用 `DocTable` 配 `Th`、`Td`，收合的補充用 `DocDetails`。樣本旁的短標籤用 `SpecLabel`，替面板、列或圖例命名時加 `strong`，token 名與值加 `mono`，寫成完整一句的說明用 `DocText`。小工具的 `className` 只放寬度、排版與區塊外框。行內程式碼用 `<code>`，多行程式碼或縮排的結構用 `DocPre`，連結用 `StoryLink`。工具列示範用 `ChromeHeader`。 |
| 範例與說明 | `examples: true` 內建 `CaptionedExamples`。緊接範例放 `ExampleCaption`，反例加 `warn`。另組一格用 `ExampleGroup`。圖說只說「這是什麼」；要讀者操作或比較的句子寫進規則的 `note` 或 `ExampleSection` 的 `description`。對錯記號只用 ✅ / ❌，只放規則標題或說明。 |
| 多則各有標題的展示或規格 | 用 `ExampleStack` 排列 `ExampleSection`。沒有小標的「說明 + 內容」也用 `ExampleSection`，不給 `title`。若段落標題下還有帶標題的區段，把段落標題也放進同一個堆疊。 |

說明文字的字級、粗細、顏色與上下距照文件樣式，由共用小工具套上。各頁不另設字級或重算距離。數值見 `typography.spec.md`「文件樣式」。

- 標題的級數由小工具依所在位置算。單獨看這一則時，最外層一律是標題 2，段落底下的規則與小標是標題 3。嵌進自動文件頁時，範例名稱是標題 2，頁內各往下一級，不會同級或倒掛。
- 範例是產品畫面，照產品規格排。範例組間用 loose，同一組裡的範例用 tight，圖說緊貼它說的那一則。卡片或列內的標題與描述依 `--item-gap-label-desc-*`。
- 表單範例裡接在欄位後的按鈕列可在 `ButtonGroup` 或只含 `Button` 的容器直接寫 `mt-[calc(var(--layout-space-loose)*2)]`。
