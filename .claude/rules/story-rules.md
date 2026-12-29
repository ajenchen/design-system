---
paths:
  - "**/*.stories.tsx"
---

# Story 規則(path-scoped)

適用於新增、修改與刪除 `*.stories.tsx`。操作步驟見 [story-writing](../skills/story-writing/SKILL.md)。

## 範例最高準則

用最少的公開範例，讓讀者推得出沒示範過的情境。每則公開範例都要讓讀者多做一個決定，或看懂一個原本無法驗證的結果。新增或改內容時都先問「刪掉這則，讀者會少懂什麼？」說不出，或同元件別的公開頁已經寫過、畫過，就合併。展示與設計原則的畫面，真產品不會長這樣就換場景。檢查在用，不是留給人看的理由。

| 變動 | 怎麼呈現 |
|---|---|
| 只換文案、資料、圖示位置或初值 | 沿用同一例。要讓讀者試不同設定，用 Controls。 |
| 需要同時看出尺寸、顏色或狀態的差異 | 在設計規格並排一次。各項能獨立變動就分開比較，只有互相影響的組合才一起呈現。 |
| 改變操作順序、鍵盤行為、失敗後的復原方式或組合限制 | 先在現有範例重現。做不到才新增最短可操作情境。 |
| 改變選用條件 | 在設計原則補上分界與原因，連到可操作的範例。 |
| 很多元件都適用的規則（停用、唯讀、載入、尺寸、深淺色、放進表單或表格） | 只留一個家：規格正本那一頁操作得到就放那裡，做不到就放最能操作的元件頁。其他元件連過去或用 Controls 切；自己的結果不同才留一則，並寫出差在哪。 |
| 只供截圖、量測或自動測試 | 標為測試專用，保留直接網址。 |
| 為了測極限才有的情境（字特別長、數字特別大、幾種徽章擠在一起） | 同樣標為測試專用。公開範例只放我們建議的用法。 |

欄位名稱用 `<Field>` 的 `FieldLabel`，不用圖說（`tutorial-page-invariant.mjs` R17）。

同頁公開範例應有不同名稱與內容。合併後，規格要求的操作仍須在公開範例中做得到。原本看得到的參數、狀態與變體，也要仍看得到畫面、查得到名稱，家在別的元件頁就連過去。庫裡沒人用不是拿掉的理由。
公開範例只能連到讀者可見的頁面或範例，改名、刪除或改為測試專用時一併更新所有連結。

## 三層定位

| 讀者要看哪一層 | 檔案 | 這一頁回答的問題 |
|---|---|---|
| 1 展示 | `*.stories.tsx` | 怎麼用？依主規格的 `traits` 提供可操作的真實情境。至少一例，不指定 `Default`。 |
| 2 設計規格 | `*.anatomy.stories.tsx` | 如何復刻？在元件上查部位、尺寸、色彩、token、狀態與鍵盤行為。總覽必備，其餘依適用性逐章檢閱。 |
| 3 設計原則 | `*.principles.stories.tsx` | 何時選它？一則完整的 `UsageGuidance` 即可。既有分篇須回答至少兩種不同的判斷問題。 |

同一個問題只在一處講完整。相近元件互相連結，將操作留在真的能完成任務的頁面。

## 規格與範例雙向檢閱

公開元件的展示、設計規格、設計原則與主規格使用相同檔名前綴。內部元件、模式與設計代碼依所屬分類檢查。

1. **從規格找證據。** 看使用者能否找出預設、選擇條件、會改變結果的邊界，以及出錯後怎麼恢復。純實作細節由程式測試驗證。
2. **從畫面核對來源。** 用同一組條件比較規格、實作與畫面。檢閱器的值須與所選條件及實際顯示的部位一致。若三者矛盾，查明原因再修正，不能把偶然觀察寫成規格。
3. **換情境驗證。** 公開範例有增減，或改了選用條件，就替那個元件出三題沒示範過的：換一個任務、只反轉一個關鍵條件、一個出錯或邊界。先寫好答案與規格出處，再請沒讀過規格、程式和答案的人（可用子代理）只看公開頁作答，並說出根據哪一則。答錯或說不出根據，先改那一則的說明或選用分界，再換題重測。

改名、調整程式排版或改寫文件介紹，不能讓同一示範算兩次。

## Title 命名與顯示

每個 `title` 只屬於一個檔案。產品頁的第一層依資料夾區分。

| 來源 | `title` |
|---|---|
| 公開元件與內部零件 | `Design System/{Components 或 Internal}/{Name}/{展示、設計規格或設計原則}` |
| 設計代碼與模式 | `Design System/{Tokens、Patterns 或 Internal Patterns}/{Name}` |
| 應用程式 `apps/` | `Apps/{app-kebab-name}/{Page Purpose}` |
| 已登記的共用層 `packages/` | `Packages/{name}/{Page Purpose}` |

- 公開與內部的界線見 `ui-development.md`。元件用 PascalCase，子頁不重複元件名。模式的英文單字以空格分開，如 `Action Bar`。設計代碼沿用資料夾的構詞，如 `LayoutSpace`。
- 產品的共用層依 `governance/shared-workspaces.json` 登記，名稱取自 `packages/` 下第一層目錄。建立應用程式時，`create-app` 會將範本內所有 `*.stories.{tsx,ts,mdx}` 的 `Apps/template/` 換成新名稱。
- 保留英文 PascalCase 匯出名稱，`name` 用簡短的繁體中文寫出任務或章名，不加序號。必要的專有名詞可保留原文。
- 除設計規格頁外，啟用 `autodocs` 的頁面須在 `parameters.docs.description.component` 用一至三句說明用途與選用條件。說明只補畫面看不出的原因、操作或限制。設計規格、設計原則與內部元件沒有文件頁，給讀者看的說明寫在畫面上。
- **測試範例的可見性**（Technical probe visibility）　在單一測試範例標 `tags: ['test-only']`。側欄與文件頁不顯示，清單、直接網址、無障礙與互動測試仍保留。不得以 `!autodocs` 取代，也不得搭配 `!dev` 或 `!test`。有文件頁的檔案，第一則不可標，否則文件頁會從側欄消失。公開範例不可用 `!dev` 或 `test-only` 隱藏。

## 整頁情境

- 組合既有元件時，先讀 `references/story-baseline-registry.json` 指向的完整範例與共用工具。沿用真實結構，在檔頭標明 `// @story-baseline: <path>#<StoryName>`。確無適用範例才用 `@story-baseline-allow:` 寫明原因。
- 整頁搭配浮層或常駐面板時使用 `SimulatedBrowser`，四周留 `--layout-space-loose`。上方工具列負責導覽，畫布只放產品內容。說明放在文件頁，畫布內外和代理面板都不貼備註。
- Dialog / FileViewer 用 `portalContainer={canvas}` 傳送進畫布。常駐面板直接放在畫布的彈性容器下，撐滿高度。
- 清單用簡單的 `DataTable` 或設計系統清單，不自行縮排。顯示資料用 `DescriptionList`，編輯資料用 `Field` 搭配輸入元件。對話框用 `DialogHeader` 和單行 `DialogTitle`，欄位間留 `--layout-space-loose`。記錄操作放在標頭的圖示按鈕，破壞性動作用不帶網址的確認框。

## 預設開啟的模態浮層 story

讀者操作後才開啟模態浮層。截圖、無障礙和互動測試需要的開啟快照集中在 `test-only` 的 `OpenSnapshot`，避免同頁的遮罩和焦點互相干擾。

- 會在窄畫布變成浮層的 `AgentPanelDock` 也適用。初始狀態由範例明確傳入。
- 必須在文件頁預先開啟的既有範例，用 `parameters.docs.story = openOverlayDocsStory(高度)` 隔離。置中版面改用 `parameters: openOverlayParameters(高度)`。已從文件頁排除的測試範例免設。
- DS repo 專用的 `scripts/gates/browser/dialog-coexistence-invariant.mjs`「docs 隔離」段檢查初始開啟與隔離設定，並實測文件頁的遮罩、焦點和可操作範圍。

## 示範時的焦點

以滑鼠看範例時，不應先看見鍵盤焦點框。共用預覽的 `settleDemoFocus` 處理初始焦點，使用者第一次操作後停止。不要在個別範例移除焦點框。
需要示範鍵盤焦點或焦點移轉時（滑鼠移過 / 鍵盤聚焦、焦點鎖、焦點接力、play 裡明寫 `.focus()` 或 `userEvent.keyboard`），設 `parameters: { demoFocus: 'keep' }`。直接開 `iframe.html` 量測時，`?demoFocus=on` 模擬預覽，`off` 關閉收尾。等 `data-demo-focus-settled` 對應到當前範例再量測。

## 禁止自製控制項

展示層使用設計系統控制項。禁用原生 `<button>`、`<input>`、`<textarea>`、`<select>`，僅限 Radix `asChild` 觸發外殼、`sr-only` 測試輔助或 `@anatomy-exempt-next` 標記的情形例外。只顯示圖示的按鈕須有可及名稱。範例說它在示範哪個元件，就要 render 真的那個元件，否則使用端會照抄錯的做法。
鍵盤事件由實際負責導覽的元件處理。若父層已透過原生選單處理，`role="option"` 不重複綁定。
說明用的表格用 `DocTable`，橫向捲動已經內建。其他可能放不下的表格包 `ScrollArea` 加一條橫向 `ScrollBar`，不手寫 `overflow-x-auto`。鍵盤停點由元件依捲不捲得動決定，手寫的只在量到的那個寬度成立。
桌機視窗縮到最窄（寬度見 `ui-development.md`「以桌機為準,不為手機另做」）時整頁不橫向捲。並排的示範改成換行或上下排，寬度本身就是示範、不能縮的圖用 `WideFigure`，只讓那一塊捲。

## 按鈕 variant 的選擇

依 `components/Button/button.spec.md` 選擇強調程度。單獨觸發、取消與一般輔助動作用 `tertiary`。`secondary` 只代表正負選項並存時的正面選項，用 `// @secondary-pair:` 註明對應的負面選項。按鈕本身的樣式對照依規格呈現。

## 元件一律定義在 module 層

輔助元件定義在 `render()` 外，避免每次更新都卸載重建。在浮層內改變選項時，除非操作本來就要關閉，焦點與浮層都應保留。

## 範例小工具只有一個住所

跨元件資料夾共用的元件、資料、產生器與型別集中在 `packages/design-system/src/stories-helpers/`，使用端放在自己的共用目錄。不同範例檔不可重複六行以上的相同頂層宣告，忽略空白，既有重複只准減少。

DS 自己的範例頁裡，說明用的標題、段落、清單、表格、標籤與附註一律用共用小工具，頁面不自己寫它們的樣式。樣子照 `typography.spec.md`「文件樣式」，自動文件頁與三種單頁是同一份。小工具的用法見 [教學框的間距與標題](../skills/story-writing/references/category-templates.md#教學框的間距與標題)，設計規格頁的標籤、附註與量測標註用 `SpecLabel`。示範的元件與產品畫面照產品規格，不套文件樣式。

範例與共用小工具的文字只用 DS 的字級、行高與字距 class，不寫任意值。

## Storybook 版本與匯入路徑

- 版本跟隨根目錄 `package.json` 的 `storybook`，相關套件統一精確版號。主設定與附加套件預設檔使用 ESM，初值用 `initialGlobals`，收尾用 `afterEach`。
- 型別從 `@storybook/react-vite` 匯入。測試工具在檔頭從 `storybook/test` 靜態匯入，動態匯入可能讓 `play` 失敗。`throwPlayFunctionExceptions` 預設為 `false`，須由 `openStory` 檢查渲染錯誤，畫面出現不能證明互動測試通過。
- 打開浮層之後，斷言有角色與名稱（`findByRole`）就夠。進場動畫的第一格是透明的，馬上斷言 `toBeVisible` 會失敗；真的要斷言看得見，用 `waitFor` 只包那一句斷言，點擊不要包進去（重試時按鈕已被浮層蓋住）。

文件頁的 Show code：自己寫 `render` 的範例印原始碼，只寫參數的照舊印元件寫法，設在共用的 `packages/storybook-config/preview.tsx`（`showCodeSource`），範例不逐則補。【AI 推導】Storybook 對收了參數的 `render` 改印畫出來的內容，建置後元件名被壓縮、函式變空，讀者照抄不了。代價是切換控制項時程式碼不跟著變。`render` 只寫在檔頭 meta 的不在範圍內，要給人照抄就寫進範例。
