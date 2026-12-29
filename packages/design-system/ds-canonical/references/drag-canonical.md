# Drag & Drop Canonical

做拖曳(換順序、搬到別處)之前讀:先選做法,再逐條照「共同 invariant」。

## Authority boundary

- 元件行為與 API：各元件 `*.spec.md` + production code。
- 跨元件視覺與純函式：`packages/design-system/src/lib/drag-visual.ts`。
- 本檔：解釋共同 invariant、現行能力差異與 future-reserved 邊界；不得覆寫 spec/code。

## 先選做法

| 你要拖的是 | 用什麼 |
|---|---|
| 一串項目換順序,而且每一項都畫在頁面上(清單、面板、選單;放在會捲動的面板裡也算)。項目上百、要虛擬捲動的不是這一列 | `SortableList` / `SortableListItem`(`components/SortableList/sortable-list.spec.md`);一列裡有自訂控件(例:排序面板)→ 用 `useSortableListItem` 接把手、放在 `SortableList` 裡。產品不自己組 dnd-kit |
| 分頁列 | TabsList `enableReorder`(`components/Tabs/tabs.spec.md`「拖曳排序」) |
| 樹的節點 | TreeView(`components/TreeView/tree-view.spec.md`) |
| 表格的列 / 欄 | DataTable(`components/DataTable/data-table.spec.md`「Row drag」) |
| 以上都不是(看板這類跨容器的搬移;要虛擬捲動、又不是表格或樹的長清單) | `@dnd-kit/core` 自己組【AI 推導,照看板範例】:自己裝,版本範圍跟 DS 一致(頁面上有兩份時拖曳沒有反應);外觀與播報用根出口的 `drag-visual`、`useDragAccessibility`;範例 `components/AppShell/_board-drag.tsx`(找落點就是「Collision canonical」範例的寫法,再加看板自己的兩步:格子裡取最近的卡片、指標在兩格之間時沿用上一個落點) |

TreeView 與 DataTable 都用 `useDraggable` + `useDroppable` + `DragOverlay`,但哪裡能放、放在哪個位置是各元件的業務語意,不硬抽成同一支落點函式。

## 現行能力矩陣

| 能力 | TreeView | DataTable row | DataTable column |
|---|---|---|---|
| Drag source(按住移動滿 8px 才算開始拖:`drag-visual.ts` `DRAG_ACTIVATION_DISTANCE_PX`) | 整列 | row handle：最上層的列;`enableSubRowDrag` 開了子列也有 | header handle |
| Position | before / after / inside | before / after;樹狀模式(傳 `onRowMove`)另有 inside(上 25% / 中 50% / 下 25%,不能放進去時上下各半;展開且有子列的目標沒有 after) | before / after |
| Target scope | 合法 tree node；排除 self/descendant/disabled | 只傳 `onRowReorder`:same-parent sibling;樹狀模式:排除 self / descendant / 原位,其餘問產品的 `canDropRow` | visible、non-system、non-locked column |
| Collision | 指標底下、看得見的那一列;指標不在任何一列上(樹的空白處、外緣)→ 改看拖影蓋到哪一列,那一列也要看得見 | 指標底下、看得見的那一列;指標不在任何一列上 → 沒有落點 | 指標過了哪一欄的一半;指標不在可放的欄頭上(鍵盤也是)再看拖影的中心(「欄的落點」) |
| No-op / cancel | 無合法 target 不 commit | 仍在 source 列、相鄰 noop、cross-parent(只傳 `onRowReorder`)、判斷回呼不允許、自己的子孫、表頭上、表格外(含被裁掉的預掛列)、gap 都不 commit | noop + 未跨 target midpoint 不 commit |
| Keyboard | 列上真焦點的 Cmd/Ctrl+Shift+方向鍵;另有列 ⋯ 選單 | 無鍵盤拖曳(原因見 invariant 6);替代 = 列 ⋯ 選單「上移 / 下移 / 移到…」 | dnd-kit KeyboardSensor,一按跳到隔壁合法的欄(`createStepToNeighborCoordinateGetter`);隔壁欄要橫捲才到得了時,表格直接捲到位(不平滑捲),按多快都是一按一欄 |
| Indicator | row line + inside highlight | row line;樹狀模式 inside = 整列 `dropIndicatorInside` | column pseudo line |
| Overlay | node ghost | reconstructed full-row ghost | header ghost |

**小型內部 sortable list**(欄位顯示面板、排序面板、分頁列、`SortableList`)是另一類:用 `useSortable` + `closestCenter`,沒有「離開 target 應取消」的語意,不算跟上表不一致。
感測器與每一列的把手接線只有一份:`packages/design-system/src/lib/drag-sortable-list.ts`(`useSortableListSensors` / `useSortableListItem`,root 出口)。
分頁列是它的水平版(`horizontalListSortingStrategy`),鍵盤不用抓取模式(`keyboard: false`,改走 invariant 7 的表),也不掛 dnd-kit 的 `role` / `tabIndex`,分頁自己的 `role="tab"` 與 roving tabindex 不動。

### 小型可排序清單的命名（2026-11-29，AGENTS.md「命名與語言一致性」三重 test；【AI 推導】）

- `useSortableListSensors`、`useSortableListItem`:`sortable`、`sensor` 是 dnd-kit 的字([`useSortable`](https://github.com/clauderic/dnd-kit/blob/master/packages/sortable/src/hooks/useSortable.ts)、`useSensors`),`Item` = 一列(item-anatomy)。
- `UseSortableListItemResult`:hook 的回傳型別一律 `Use<Hook>Result`(同 `UseScrollEdgesResult`、[TanStack `UseQueryResult`](https://github.com/TanStack/query/blob/main/packages/react-query/src/types.ts))。不叫 `SortableListItem`:那是列元件的名字。

## 共同 invariant

編號被各元件的程式與規格引用,新增往後加,不重編。

1. **原 source 留位、overlay 跟 cursor**：overlay 不可讓 source DOM 自動位移；
   `snapToCursorModifier` 與 overlay reconstruction 由 `drag-visual.ts` owning。
   **overlay 一律經 `lib/drag-overlay-portal.tsx` `DragOverlayPortal` 掛到 `body`**【AI 推導,工程修正】:
   元件不直接寫 `<DragOverlay>`;外層帶原物那一區的主題與密度兩軸,拖影長相與修前就地渲染時相同(修前 = 2026-12-20 以前,拖影直接畫在元件裡的時候)。
   就地渲染的拖影放進 Dialog / Sheet / Popover 會被那一層裁切、壓在 Toast 與 Tooltip 底下。
   層級見 `../../src/tokens/elevation/elevation.spec.md`「疊放順序」第 10 列;閘 `scripts/gates/browser/layer-order-invariant.mjs` S6 / F、
   `scripts/gates/browser/drag-runtime-contract.mjs` C6。
2. **無意圖不得 commit**：沒有合法 target、仍在 source、等價相鄰位置或未跨越 column midpoint
   都是 no-op；禁止「一拉起就必換位置」。
3. **Target 先過語意過濾**：row/column/tree droppable 不可互撞；same-parent、locked、disabled、
   descendant 等限制先過濾，再做幾何 collision。
4. **視覺只消費共享 primitive**：source opacity、row/column indicator、把手游標、ghost 重建與
   no-op helper 由 `drag-visual.ts` 提供；元件不可另造平行 class。
5. **虛擬捲動的列與樹(看不見的列不能被選中),落點看畫面,不用 dnd-kit 的矩形**【AI 推導,工程修正】:指標底下由上往下的元素(`elementsFromPoint`)略過拖影,
   最上面那個元素在哪一列裡,那一列就是落點(要是這張表、這棵樹自己的列);被裁掉、被蓋住、不在這張表的都不算。
   原因:dnd-kit 量矩形時不看裁切(拖出容器下緣,會落在看不見的那一列),也扣掉元素自己的 transform(靠 transform 定位的列全部疊在最頂那一列,量幾次都一樣)。
   所以不用 `MeasuringStrategy.Always` 補救(每捲一步重量全部,量法沒有變),也不做 document-wide、只看 Y 軸的 target 搜尋。
6. **Pointer 與鍵盤都要可完成合法操作**:鍵盤拖不了,就給另一條做得到同一個結果的路(⋯ 選單的搬移項)。表格列與樹的 ⋯ 選單,單指標不拖曳也做得到(WCAG 2.5.7);`SortableList` 沒有內建,由產品決定(`sortable-list.spec.md`「拖曳的替代方式」)。
   - 掛 dnd-kit `KeyboardSensor` 前先看兩件事:啟動鍵(Enter / 空白鍵)是不是項目自己的動作鍵 —— 是就不能用(樹的「選取目前列」、分頁的「啟用」);
     被拖起的那顆把手在不在某個落點的矩形裡 —— 不在就解不出落點,按方向鍵、放下都沒有作用,是假路徑(DataTable 列:把手是貼著表格左緣的浮層)。
   - DataTable 無 `SortableContext`，不可誤套 `sortableKeyboardCoordinates`。
   - DataTable 列要加快捷鍵,得先有「目前在哪一列」的游標,現在還沒有;勾選狀態不可充當那個游標(焦點跟選取分離)。現況與缺口 → `data-table.spec.md`「列重排的鍵盤與單指標路徑」。
7. **同一能力跨元件必進 SSOT;SSOT 不夠就以世界級方式擴充 SSOT,不得分岔**
   (2026-09-06 user 逐字:「理想上應該要確保所有有此功能的元件能 SSOT 就要 SSOT,避免偏移,
   若 SSOT 滿足不了需求,那就是擴充 SSOT,但反正也是以世界級的設計擴充」)。
   **SSOT 自己也不得違背世界級設計**(2026-09-06 user:「這個 SSOT 本身也不能違背世界級的設計,對吧」):
   `Cmd/Ctrl+Shift+方向鍵` 在文件／清單類是「直接移動項目」,在試算表類是「擴選到資料邊界」,所以 SSOT 擁有的不是一組鍵,是下面這張
   **「情境 → 鍵位」對照表**;消費者只宣告自己屬於哪個情境,沒有的情境先在表上加一列、附世界級出處。
   判準:啟動鍵若是項目自己的動作鍵,不得用 dnd-kit 抓取模式。改走哪一條看搬法【AI 推導 2026-12-23,從現有的樹、分頁、看板歸納】:
   一次搬一格就到得了(樹、分頁)→ 每按即 commit 的自建分支;要挑另一個容器當目的地(看板)→ 鍵盤不拖,走 ⋯ 選單的搬移項(表最後一列);表格的列還沒有定鍵,先走 ⋯ 選單(第 6 條)。

   | 情境 | 鍵位 | 語意 | 消費者 | 世界級出處 |
   |---|---|---|---|---|
   | 文件 / 清單類(項目自己的 Enter / 空白鍵 = 選取) | `Cmd/Ctrl+Shift+方向鍵` | 每按即 commit,反向鍵即 undo | TreeView(`tree-view.spec.md`「鍵盤重排」) | Notion / Todoist(cite 住 tree-view.spec.md 該段) |
   | 分頁列(項目自己的 Enter / 空白鍵 = 啟用分頁) | `Ctrl+Shift+Page Up` / `Page Down` | 每按即 commit 往左 / 往右一格,反向鍵即 undo;兩種 `activationMode` 同一組鍵 | Tabs(TabsList `enableReorder`) | Chrome / Firefox / VS Code(cite 住 tabs.spec.md「鍵盤鍵位的世界級對照」) |
   | 小型可排序清單的把手(把手只有拖曳這一件事) | 空白鍵 / Enter 提起、方向鍵移、空白鍵 / Enter 放下、Esc 取消 | 抓取模式(dnd-kit `KeyboardSensor`,`useSortableListSensors()` 預設) | DataTable 欄位顯示面板 / 排序面板、產品同類清單;DataTable 欄頭(焦點在欄頭本身,不是裡面的排序鈕) | dnd-kit KeyboardSensor 預設鍵 |
   | 表格 / 試算表類 | (未定;`Cmd/Ctrl+Shift+方向鍵` 在這類是擴選,不得直接沿用) | — | DataTable 列 | Excel / Smartsheet / Airtable |
   | 只有指標拖曳(鍵盤不拖,同一個結果走項目自己的另一條路,例:看板卡片「⋯」選單裡的「移到…」) | 無拖曳鍵(感測器只掛指標) | 鍵盤 / 讀屏使用者經那條路完成同一個結果 | 產品看板(`useDragAccessibility({ keyboard: 'none' })`) | [Atlassian Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines):每個可拖項目要有一顆按鈕,打開列出各種結果的選單 |

   操作說明跟著情境走:`useDragAccessibility({ keyboard })` 傳 `'grab'`(預設,教抓取模式的鍵)/ `'tab-list'`(教分頁列的鍵)/ `'none'`(只說指標怎麼拖,不教任何鍵);
   提起句照這一趟怎麼提起的念:用鍵盤提起才教移動與放下的鍵;用指標提起,只念放開放下、Esc 取消(拖著的時候那些鍵沒有作用)。後兩種只有指標拖曳,永遠是後者;`'grab'` 兩種都行,由呼叫端用 `pickedUpByPointer` 告訴它【AI 判斷 2026-12-28】。
   一個 `DndContext` 只有一份操作說明:裡面有只能用指標拖的把手(DataTable 的列)時,那顆把手不掛操作說明。字只有一份:`lib/drag-announcements.ts` `KEYBOARD_WORDING`。
   **分工**:鍵位判定(`lib/roving-list-keyboard.ts` `resolveRovingKey`,先判搬移、再判不帶修飾鍵的方向鍵)、每按即 commit 的語意、播報都在共用程式;元件只供給目前是哪一項、它的合法鄰居、寫回的回呼。
   TreeView 的 `planReorder` 與同層重排的播報句還是它私有的:第二個元件要用時,先搬進共用程式再消費,不得各寫一份。
8. **拖曳中的 `Esc` 只取消拖曳,不關外層浮層、不動容器自己的 `Esc`**【AI 推導】(跨元件規則住 `keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」表的「拖曳中」列)。取消之後才放開滑鼠的那一下也不算點擊(例:拖欄取消不會把表排序、拖樹狀清單的列取消不會選取它)。
   **不看焦點在哪**:調寬的把手不接焦點,Safari / macOS Firefox 點按鈕也不移焦點,拖曳時焦點常在別的控件上。所以由共用程式在拖曳期間收下這一下(`lib/overlay-escape.ts` `holdEscapeForDrag`):
   走 dnd-kit 的經 `useDragAccessibility` 自動收,呼叫端不用接;自己追指標的(`ResizeHandle`、AI 入口鈕)直接呼叫,按 `Esc` 回到開始拖的樣子、不通知產品,放開前再移也不動【AI 推導 2026-12-28】。
   閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` E-drag / E-drag-table / E-drag-pointer;`scripts/gates/browser/drag-runtime-contract.mjs` C10(欄寬、側板、AI 面板、入口鈕、搬欄、分頁、樹、清單)。
9. **讀屏播報念名稱 + 位置;沒有名稱只念種類 + 位置;永不念內部 id**(user 2026-12-01 決策頁
   「決策頁其他的部分照你建議」(協調者轉述))。每個 `DndContext` 經 `useDragAccessibility` 的 `describe`(提起 / 移過 / 取消)與 `DragOutcome`(放下)把名稱、位置、同層總數交進來,
   呼叫端傳種類(`'row' | 'column' | 'sort' | 'item' | 'tab'`,產品自己的種類傳 `{ text }`),不傳寫死的字。句子與字表住 `lib/drag-announcements.ts`,經 I18nProvider 換語言。

   | 什麼時候 | 念什麼 |
   |---|---|
   | 移過某一項 | 可排序清單(`sortable: true`)「移到『X』之前 / 之後」;其他「移到『X』的位置」【AI 推導】;落點是被拖的那一項自己 → 不念(會蓋掉提起句) |
   | 放下,同一層換順序 | 「已移動〈種類〉『名』，第 n 項，共 m 項」(〈種類〉= 列、欄位、項目這類字) |
   | 放下到另一個容器(看板的欄) | `DragOutcome.destination` 給那個容器的名字 → 「已移動〈種類〉『名』到『容器名』，第 n 項，共 m 項」;同一個容器裡重排、或容器沒有名字就不給【AI 推導】 |
   | 換了上層(樹、樹狀表格) | `destination: { parent }`(`parent: { name }` = 那一列底下,`parent: null` = 最上層)→ `movedToParent`「已移動〈種類〉『名』到『上層名』底下，第 n 項，共 m 項」;移到最上層念「已移動〈種類〉『名』到最上層，第 n 項，共 m 項」。不分元件、不分指標或鍵盤只有這一句(2026-12-06 BL-250 乙,user「可以，TreeView 和 drag-announcements 的 BL-250 照乙進 160」) |

   **寫回要等結果**【AI 推導,工程】:產品的寫回回呼回 Promise 時,`getOutcome` 回 `'pending'`,放下那一刻不念;結果出來,寫進去了念 `announceMoved(outcome)`,
   沒寫進去(回 `false`、Promise 解成 `false` 或被拒絕)念 `announceUnchanged()`(「未變更順序」)。
   閘:`scripts/gates/browser/drag-announcement-invariant.mjs`。

## Collision canonical

先看目標的樣子:

| 目標 | 用什麼 |
|---|---|
| 緊密的小清單,永遠要選最近的一項(每一項都畫在頁面上;放在會捲動的面板裡也是這一列) | `closestCenter` |
| 目標之間有空隙、或會跨範圍(表格的欄頭也是這一種) | 先用 `pointerWithin`;指標底下沒有目標時改看拖影碰到誰(`rectIntersection`,下面的範例)。鍵盤沒有指標座標,也走這一步;表格的欄例外,看中心(「欄的落點」) |
| 虛擬捲動的列、樹(看不見的列不能被選中) | 看畫面找落點(invariant 5);指標不在任何一列上 → 沒有落點;沒有指標座標才用 `rectIntersection`。例:`data-table.tsx` `rowDropCollisionDetection`。TreeView 多一步:指標在樹的空白處或外緣時改看拖影(上面矩陣),放哪裡照指標算(在那一列上方 = 之前,下方 = 之後;比資料夾更靠右 = 放進去,比一般項目更靠左 = 放到上一層)。只有 TreeView 這樣做;新元件照自己的業務語意決定 |

```ts
const collisionDetection = (args) => {
  const eligible = filterSemanticTargets(args)
  const pointer = pointerWithin(eligible)
  return pointer.length > 0 ? pointer : rectIntersection(eligible)
}
```

**指標離開目標不等於取消**【AI 推導 2026-12-24:照現在的程式】:拖影還碰到別的目標時,那個目標仍是落點,放開可能照樣換位置。表格的欄頭在瀏覽器實測就是這樣:拖影的左上角貼著指標,所以指標從標題列上方移出去、還不到一個拖影高時,拖影碰到的那一欄仍是落點;從下方移出去就沒有落點。

**欄的落點**(拖過一欄的一半才換;實作只有一份:`components/DataTable/lib/column-drop.ts` `resolveColumnDropTarget`)【AI 推導,工程修正】:

| 指標在哪裡 | 放開會怎樣 |
|---|---|
| 某一欄的欄頭上,過了那一欄的一半 | 換到那一欄的另一邊(往右拖 = 它之後,往左拖 = 它之前) |
| 某一欄的欄頭上,還沒過一半 | 換到前一個已經整欄拖過的那一欄的另一邊;一欄都還沒拖過 = 不換 |
| 自己的欄頭上 | 不換 |
| 不在任何一個可放的欄頭上(離開欄頭列、停在鎖定的欄或別區的欄上) | 看拖影碰到哪一欄,拖影的中心過了那一欄的一半才換 |
| 鍵盤(沒有指標) | 按一下 = 拖影的中心對到下一欄的中心 → 換到中心離拖影中心最近的那一欄;不看拖影蓋到誰 —— 看蓋到誰的話,搬很寬的欄時一次蓋住好幾欄,會選到旁邊最寬的那一欄(閘 `drag-runtime-contract.mjs` `key-wide-one` / `key-wide-two`) |

- **線畫在哪裡,放開就換到哪裡;沒有線,放開就不換。** 落點判定把答案當成 dnd-kit 的 `over`,落點線、讀屏播報、放開寫回都讀它,元件不在畫線或放開時另外再判一次。
- 欄只在自己那一區(左凍結 / 中間 / 右凍結)裡換位:凍結區的順序由釘選清單決定,換到別區畫面不會動,所以別區的欄不是落點,鍵盤也不會停上去。
- 比指標、不比拖影的中心:拖影的左上角貼著指標(invariant 1),中心永遠在指標右邊半欄 —— 比中心的話,往左拖要多拖半欄才換,往右拖一碰到就換。
- 閘:`scripts/gates/browser/drag-runtime-contract.mjs` C5b。

`closestCenter` 不可用於需要 gap/cross-scope cancel 的 DataTable canvas drag(用滑鼠拖的);鍵盤搬欄用它,怎麼判見上表「鍵盤」那一列。閘:`scripts/gates/browser/data-table-invariants.mjs` G1–G7。

## Future-reserved（保留，不是現行承諾）

- 把 position/collision 抽成跨元件 helper；只有出現第三個同語意 consumer 且完整 predicate 相同時才抽。TreeView 與 DataTable 的分段比例相同,但 TreeView 另有 X 軸縮排層級,暫不抽。
- 更換 drag library。

DataTable 的 cross-parent / inside 搬移**已經是現行能力**(`onRowMove`,規格 `data-table.spec.md` Row drag「樹狀搬移」),不在上面的保留清單;`onRowReorder` 只有 `'before' | 'after'`,不得寫成支援 `inside`。

## Sources

- [dnd-kit collision detection algorithms](https://docs.dndkit.com/api-documentation/context-provider/collision-detection-algorithms)
- [dnd-kit drag overlay](https://docs.dndkit.com/api-documentation/draggable/drag-overlay)
- [dnd-kit keyboard sensor](https://docs.dndkit.com/api-documentation/sensors/keyboard)
- [Atlassian Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop)
