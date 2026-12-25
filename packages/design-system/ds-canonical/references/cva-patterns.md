# cva 適用範圍

## 變體 × 實作模式對照

`cva()` 管 **className 變體**(底色 / 字色 / 邊框 / 尺寸 / 狀態),絕大多數元件都用它。只有兩種情況不用:

| 變體是哪一種 | 怎麼寫 |
|---------|---------|
| 要產生 inline style(例:`style={{ backgroundColor: 'var(--...)' }}`) | 對照表物件(值沒有固定幾種,例:使用者自己挑的色碼 → 直接寫在 `style`)—— cva 產不出 style 物件 |
| 不同模式是不同的結構,不只換 class | 條件分支 / 子元件 —— 硬塞進同一棵 JSX 會長滿 `{mode === 'rich' && ...}` |

## 當前系統 documented 例外

- **`Avatar`**:color variants 用 object map(原因:inline style prop;cva 無法產 style object)
- **`FileItem`**:mode variants 用 if-branches(原因:結構性差異,不是 class swap;compact vs rich 是不同 flex 樹)
- **`Chip`**:`filter` / `assist` 兩分支用 conditional rendering(原因:filter = Radix ToggleGroup 項、assist = plain button,語意與結構不同;兩分支視覺共用同一個 cva,見 `chip.tsx` 檔頭)

## 新增例外判斷法

先試 cva。第 1 題或第 2 題有一題成立就不用 cva,並寫進上面的清單(沒寫 = 漏登);第 3 題是佐證,不能單獨當理由【AI 推導 2026-12-24:照最上面那張表的兩種情況;清單裡 Avatar 過第 1 題,FileItem 與 Chip 過第 2 題】:
1. 真的需要 inline style 嗎?(有些用 CSS 變數 + data attribute 就能解)
2. 結構差得夠多嗎?(只差一個 slot 可以 cva + `data-mode`;最外層的版面不同才算)
3. Material / Ant / Polaris 怎麼處理同類變體?
