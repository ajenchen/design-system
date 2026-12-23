# sortable-list.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/SortableList/sortable-list.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 來由、為什麼是新元件、命名三重查證

規則留在 `sortable-list.spec.md`「為什麼是新元件,不是既有元件加參數(meta-patterns M18 / M21 prop variant test)」。

**來由**:DS 內同一個形狀已經三處(Rule-of-3,待辦 BL-078):DataTable 欄位顯示面板(`packages/design-system/src/components/DataTable/data-table-column-visibility-panel.tsx`)、DataTable 排序面板(`packages/design-system/src/components/DataTable/data-table-sort-manager.tsx`)、Tabs 展示「專案檢視分頁」的 ⌄ 面板(`packages/design-system/src/components/Tabs/tabs.stories.tsx`)。下游要的四件事 —— 眼睛可以不要、有選中列、點列觸發、底部可以放建立列 —— 欄位顯示面板做不到(眼睛是它的固定零件,`packages/design-system/src/components/DataTable/data-table.spec.md` L4「欄位顯示面板的固定零件」),三處各自組又會各自漂移。

| 問題 | 結論 | 依據 |
|---|---|---|
| (1) 既有元件加參數做得到嗎? | **做不到** | `MenuItem` 是單列(internal),沒有「一份順序、拖完交回新順序、讀屏念第幾項」這一層;`DataTableColumnVisibilityPanel` 的搜尋框 / 眼睛 / 底部全部顯示是它的固定零件,讓眼睛變選填 = 違反它自己的固定零件規則(M23(f));`TreeView` 會排序,但它是樹(`treegrid`,一棵樹一站 + 方向鍵),面板裡的平面短清單不是樹(`packages/design-system/ds-canonical/references/keyboard-model-canonical.md` 判準表);`DropdownMenu` 是 `role=menu`,只能放選單項,放不進拖曳把手(`packages/design-system/src/components/Tabs/tabs.spec.md`「⌄ 面板內容」已寫明不用它裝產品面板)。 |
| (2) 世界級是分開的元件,還是既有元件的參數? | **兩種都有,要誠實列**:React Aria 是參數 —— "Drag and drop is implemented using the `useDragAndDrop` hook. The result of this function is passed into components that support drag and drop"([React Aria dnd](https://react-aria.adobe.com/dnd)),接在既有的清單元件 `GridList` 上;dnd-kit 是分開的零件(上方「實作基礎」引文,[dnd-kit Sortable](https://dndkit.com/presets/sortable))。 | React Aria 能用參數,是因為它本來就有公開的一般清單元件可以接;本 DS 沒有公開的平面清單元件(Family 2 明文不另做單一 `<ListItem>`,`packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「判斷流程」;Family 1 的 `MenuItem` 是 internal)—— 沒有可以接參數的那個「既有」。 |
| (3) 值的結構 / 契約真的不同嗎? | **不同** | 本元件持有的契約是「一份順序(`items: string[]`)+ 拖完的新順序(`onReorder`)」,上面任何一個候選都沒有這份契約。 |

**結論:新元件**。日後 DS 若出現公開的一般清單元件(GridList 那一類),本元件應該收成它的一個參數(同 React Aria 把 `useDragAndDrop` 接在既有清單元件上的做法,[React Aria dnd](https://react-aria.adobe.com/dnd)),不並存兩份。

**命名(AGENTS.md「命名與語言一致性」三重 test)**

| 出口 | (1) 對齊 DS 既有詞彙 | (2) ≥ 2 家世界級用同一個詞 | (3) 同字串在 DS 別處沒有別的意思 |
|---|---|---|---|
| `SortableList` | `packages/design-system/ds-canonical/references/drag-canonical.md`「小型可排序清單」;0.1.0-beta.154 起公開的接線就叫 `useSortableListSensors` / `useSortableListItem`(`packages/design-system/src/lib/drag-sortable-list.ts`) | dnd-kit 的「sortable」preset(`SortableContext`,[dnd-kit Sortable](https://dndkit.com/presets/sortable));SortableJS "Sortable is a JavaScript library for reorderable drag-and-drop lists."([README](https://github.com/SortableJS/Sortable/blob/master/README.md)) | 全 DS 只有上述兩支 hook 與本元件 —— 同一件事的兩層(hook 是本元件用的接線) |
| `SortableListItem` | `Item` = item-anatomy 的「列」(`MenuItem` / `ItemIcon` 同一個構詞) | 同上 | drag-canonical.md 2026-11-29 把 hook 回傳型別從 `SortableListItem` 改成 `UseSortableListItemResult`,理由正是「讀起來像一個列元件」—— 現在它就是那個列元件,名字回到它該在的地方 |
| `onReorder` | `TabsList onReorder`(`packages/design-system/src/components/Tabs/tabs.spec.md`「拖曳排序」)同一個名字、同一個意思(收到新順序) | React Aria "Handler that is called when items are reordered within the collection."([React Aria dnd](https://react-aria.adobe.com/dnd)) | DS 內 `onReorder` 都是「收到新順序」;DataTable 的列重排是 `onRowReorder`(不同簽名,另一個名字) |
| `escapeLayerElement`(2026-12-04 規格核對後加) | `escapeLayer` = 拖曳中那一層 `Esc` 宣告(`packages/design-system/src/lib/drag-announcements.ts` `useDragAccessibility().escapeLayer`、`packages/design-system/src/lib/overlay-escape.ts` `escapeLayerProps`);「被標記 / 被特別對待的元素」用 `Element(s)` 結尾,同 Dialog 的 `persistentElements`(`packages/design-system/src/components/Dialog/dialog.tsx`)。值是元素本身(`HTMLElement \| null`,呼叫端用 state 接 ref),同 `useDragAccessibility` 的 `container` 的傳法 | Ariakit Portal `portalElement`:"An HTML element or a memoized callback function that returns an HTML element to be used as the portal element."([Ariakit Portal](https://ariakit.org/reference/portal));focus-trap-react `containerElements`:"If specified, these elements will be used as the boundaries for the focus-trap, instead of the child."([focus-trap-react](https://github.com/focus-trap/focus-trap-react))—— 兩家都是「用途 + Element(s)」、值是元素本身 | DS 別處沒有 `escapeLayerElement`。沒取 `container` / `escapeLayerContainer`:DS 的 `container`(`useDragAccessibility`)、`portalContainer` / `maskContainer`(Dialog、AppShell)都是「東西渲染進去的宿主」,這裡沒有東西渲染進面板根,只是把它標成一層 —— 同字不同義 |

`SortableListMove`(`onReorder` 第二個參數:搬了哪一列、越過哪一列、從第幾個到第幾個)、`itemKind`(讀屏種類字,值同 `useDragAccessibility` 的 `kind`)、`getItemName`(讀屏念的名稱)、`dragHandleLabel` / `selectLabel`(兩顆控件的讀屏名稱)都是本元件自己的參數名,DS 內沒有同字不同義的用法(2026-12-04 全 DS grep)。`gutter` 沿用 Command 的既有參數名與 `'surface'` 值(同義:清單放在有標題列的浮層內文裡);沒取 `layout`,因為 ChipGroup / AppShell 的 `layout` 是別的意思(第 (3) 題)。

## 「能不能點」與固定零件規則(M23(f))的關係

規則留在 `sortable-list.spec.md`「參數」。

**可點 / 不能點是兩種列,不是漏接**:可點的列有滑過底色與手指游標;不能點的列(只有把手與後綴)沒有 —— 同 `MenuItem`「點了會不會有反應」(`packages/design-system/src/components/Menu/menu-item.tsx` `interactive`;user D17 逐字問句「如果row不能被點擊就不會有hover底色吧？」)。這一條跟 meta-patterns M23(f)「禁以 callback 有無當渲染閘」不衝突:M23(f) 管的是規格列為固定零件的東西;本元件的固定零件是把手與名稱(恆渲染),「這一列能不能點」是兩種列的區別,由 `onSelect` + `selectLabel` 一起宣告(型別二擇一,同 Calendar `onCreateEvent` / `hideCreate` 的寫法)。
