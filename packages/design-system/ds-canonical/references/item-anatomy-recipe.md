# Item Anatomy Recipe — 建立新 row primitive 的完整 workflow

兩種時候才讀:建立新的列元件(照下面 7 步);改 SidebarMenuButton / MenuItem / TreeView 這幾個既有列的內距或滑過樣式(看 Step 2 與檔尾最後一段)。結構、內距、24px 門檻等規則住 `packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`,本檔只給步驟。

---

## Recipe:7 步建立新的 row primitive

要做一個跟 SidebarMenuButton / TreeItem / MenuItem / DropdownMenuItem 同套規格的全新 row primitive,**永遠按這 7 步**。

### Step 1 — Container 提供 `RowSizeContext`

在你的 row primitive 的「容器層」(Provider / Root / Menu 等),把整個子樹包進 `<RowSizeProvider>`。它是 internal 零件:產品自己做一種新的列時,從 `@qijenchen/design-system/patterns/element-anatomy` 匯入,並在檔案前 5 行寫 `// @l3-import-allow: <理由>`(沒寫會被 `check_canonical_propagation.sh` E.2 擋);只是使用現成的列,不用碰它。

```tsx
import { RowSizeProvider, type RowSize } from "@/design-system/patterns/element-anatomy/item-anatomy"

function MyMenuProvider({ size = "md", children }: { size?: RowSize, children: React.ReactNode }) {
  return (
    <MyMenuContext.Provider value={...}>
      <RowSizeProvider value={size}>
        {children}
      </RowSizeProvider>
    </MyMenuContext.Provider>
  )
}
```

**為什麼**:讓子樹的所有 `<ItemIcon>` / `<ItemAvatar>` / `<ItemInlineAction>` 自動拿到對的 size。沒這層,asChild consumer 就要自己手算 size,必定漂移。

### Step 2 — Item cva 用 item-anatomy 公式

不要自己發明 padding / typography 公式;size 直接消費 `ROW_PADDING_BY_SIZE`(MenuItem / SidebarMenuButton 的 cva 都這樣寫):

```tsx
import { cva } from "class-variance-authority"
import { ROW_PADDING_BY_SIZE } from "@/design-system/patterns/element-anatomy/item-anatomy"

const myItemVariants = cva(
  [
    "flex w-full items-start gap-2 text-left",
    // 左右內距:這份範本做的是頁面側欄的列。清單、選單、浮層裡的列改寫 "px-[var(--item-px,var(--field-px))]",外面的清單容器才換得了
    // (item-anatomy.spec.md「Row primitives 必須共用的結構規格（跨 Family 1 + 2 共用）」的「水平 padding」)
    "px-[var(--layout-space-loose)]",
    "cursor-pointer select-none",
    // 不寫 transition-colors:hover 回饋一律瞬間(tokens/motion/motion.spec.md「hover 回饋不做過渡」)
    // 鍵盤游標一律畫框、不上底色(focus-canonical.md「規則二:游標長什麼樣 —— 一律畫框,不上底色」)
    "hover:bg-neutral-hover focus-visible:focus-ring-inset",
    "data-[active=true]:bg-neutral-selected",
  ],
  {
    variants: {
      size: ROW_PADDING_BY_SIZE,  // padding + typography SSOT(item-anatomy.tsx)
    },
    defaultVariants: { size: "md" },
  }
)
```

**公式**:`py = (field-height - 1lh) / 2`,行高與 field-height 自動同步,density 切換無需手動調。式子只住 `components/Field/field-wrapper.tsx` 的 `fieldRowPaddingY`,`ROW_PADDING_BY_SIZE` 由它組成 —— 消費它,不要再寫一份。

不是 row primitive、以 slot 零件自組的列(成員名單、對話列表、設定列)用同一條公式:`ROW_TEXT_PADDING[scanning | reading][sm | md | lg]`(字級 + 上下留白一起給;有分隔線、當標頭的例外見 item-anatomy.spec.md「列的上下留白」)。

### Step 3 — Prefix 用 helper(不手刻)

```tsx
import { ItemIcon, ItemAvatar, ItemLabel } from "@/design-system/patterns/element-anatomy/item-anatomy"

// 帶 startIcon prop 的非 asChild 路徑:
<button className={myItemVariants({ size })}>
  <ItemIcon icon={Folder} />
  <ItemLabel>{label}</ItemLabel>
</button>

// asChild 路徑(consumer 自組 children):
<MyItem asChild>
  <button>
    <ItemAvatar alt="User" color="blue" />
    <ItemLabel>User Name</ItemLabel>
  </button>
</MyItem>
```

**禁止**手寫 `<Icon size={16} />` 或 `<Avatar size={24} />` ——helper 已從 `RowSizeContext` 自動查表。

### Step 4 — Suffix inline actions(如需)

```tsx
import { ItemInlineAction, ItemSuffix, type InlineActionConfig } from "@/design-system/patterns/element-anatomy/item-anatomy"

interface MyItemProps {
  // ... 其他 props
  inlineActions?: InlineActionConfig[]
  actionsReveal?: false | "hover"
}

// 列的最外層 className 要有 `group/row`,ItemSuffix 才認得滑過的是哪一列。在 render 內:
{inlineActions && inlineActions.length > 0 && (
  <ItemSuffix
    hoverReveal={actionsReveal === "hover"}
    hoverGroup="row"
    rowPaddingEnd="var(--layout-space-loose)"  // 跟這一列自己的右內距寫一樣(Step 2);清單、選單、浮層裡的列 = "var(--item-px,var(--field-px))"
  >
    {inlineActions.map((action, i) => (
      <ItemInlineAction key={action.label + i} action={action} />
    ))}
  </ItemSuffix>
)}
```

**這一格不要自己刻**:一行高的格子、`gap-2`、滑過就瞬間出現、鍵盤走到也出現、滑鼠點過不會一直留著,都在 `<ItemSuffix>` 裡;自己寫 `line-slot shrink-0` 會被 `check_pattern_invariants.sh` C.4 擋。群組名用 `row` / `menu-item` / `tree-item`;要用新的名字,先在 `item-anatomy.tsx` 的 `SUFFIX_HOVER_REVEAL_BY_GROUP` 加一列。

### Step 5 — Single selection(如需)

如果 row primitive 是「導覽」性質(每次只有一個 active),把 selection state 放 Provider:

```tsx
type MyMenuContextValue = {
  activeId: string | undefined
  setActiveId: (id: string) => void
}

// MyMenuProvider 接 controlled / uncontrolled props:
function MyMenuProvider({
  activeId: activeIdProp,
  defaultActiveId,
  onActiveChange,
  children,
}: {
  activeId?: string
  defaultActiveId?: string
  onActiveChange?: (id: string) => void
  children: React.ReactNode
}) {
  const [_id, _setId] = React.useState<string | undefined>(defaultActiveId)
  const activeId = activeIdProp ?? _id
  const setActiveId = (id: string) => {
    if (activeIdProp === undefined) _setId(id)
    onActiveChange?.(id)
  }
  return <MyMenuContext.Provider value={{ activeId, setActiveId }}>{children}</MyMenuContext.Provider>
}

// MyItem 接 id prop,自動算 isActive、自動 onClick 設 activeId:
function MyItem({ id, onClick, ...props }: { id?: string, onClick?: ... }) {
  const { activeId, setActiveId } = useMyMenu()
  const isActive = id !== undefined && activeId === id
  const handleClick = (e: React.MouseEvent) => {
    if (id !== undefined) setActiveId(id)
    onClick?.(e)
  }
  return <button data-active={isActive} onClick={handleClick} ... />
}
```

**使用端只要傳 `id`**,點了就會選取、樣式也跟著變。沒傳 `id` 的列點了不會被選取。

### Step 6 — Meta variant(如需「Show more」類命令)

如果有 section 底部需要放「查看更多」這類非導覽命令,加 `variant: "default" | "meta"`:

```tsx
const myItemVariants = cva([...], {
  variants: {
    size: { ... },
    variant: {
      default: "",
      meta: [
        "font-normal text-fg-muted",
        "data-[active=true]:bg-transparent data-[active=true]:text-fg-muted",
      ],
    },
  },
  defaultVariants: { size: "md", variant: "default" },
})

// MyItem 內部:meta 永不參與 single-selection
const isActive = variant === "meta" ? false : (... 同上)
```

### Step 7 — Spec + stories

1. 寫 `{name}.spec.md`,**只**寫元件特有的設計決策(variant 何時用、語意)+ 反向引用 `item-anatomy.spec.md`(共用部分不重寫)
2. 寫 `{name}.stories.tsx`,demo single-selection、inlineActions、variant=meta(如有)、uniformPrefix(如有;把容器裡所有圖示與頭像的前置格對齊成同一寬,目前只有 `<SidebarProvider uniformPrefix>`,見 `sidebar.spec.md`「Sidebar 全域 prefix 對齊(`uniformPrefix`,預設關閉)」)
3. 寫 `{name}.anatomy.stories.tsx` 設計規格,用 token-first 標註
4. 寫 `{name}.principles.stories.tsx` do/don't 範例

---

## 自我檢查

- 前面的圖示 / 頭像用 `<ItemIcon>` / `<ItemAvatar>`(裡面已經是 `<ItemPrefix>`),勾選框、狀態點自己包 `<ItemPrefix>`,尾端按鈕包 `<ItemSuffix>`,沒有自己刻一格(`check_pattern_invariants.sh` C.4 寫入時擋)。
- 內距用 `ROW_PADDING_BY_SIZE`,沒有自己寫 `py-*`。
- 跟 `MenuItem` / `SidebarMenuButton` / `TreeItem` 放在一起看,同一個 size 的列高、圖示、字級一樣。
- 結構規格整段逐條看過(Step 2 指的「水平 padding」也在裡面):`item-anatomy.spec.md`「Row primitives 必須共用的結構規格（跨 Family 1 + 2 共用）」。

**SidebarMenuButton 與 MenuItem**:size 都消費 `ROW_PADDING_BY_SIZE`,內距與字級改一處兩邊都變;滑過的顏色等其餘 class 各自寫,改動時兩邊一起看。
