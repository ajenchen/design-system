# 命名與語言一致性 — 詳表

替元件、檔案、token、story、變數取名時讀。prop 的名字另看 `props-naming.md`。

## 三重 test(全過才採納)

三題都過才採納:前兩題要答「是」,第 3 題要答「沒有」。(1) 對齊既有 DS 詞彙(`compact/rich / sm/md/lg / action/indicator / scanning/reading`)?(2) ≥ 2 家 world-class DS 用此詞?(3) 同字串在其他元件已有不同語義?

## 檔案 / 資料夾

| 類別 | 慣例 | 範例 |
|------|------|------|
| 元件資料夾 | PascalCase | `Button/`、`DatePicker/`、`NumberInput/` |
| 元件檔案 | kebab-case | `button.tsx`、`date-picker.tsx`、`number-input.tsx` |
| Pattern 資料夾 | kebab-case | `element-anatomy/`、`action-bar/`、`horizontal-overflow/` |
| Pattern spec 檔 | kebab-case(與資料夾同名) | `element-anatomy.spec.md`、`action-bar.spec.md` |
| Pattern 內多檔 flat 並列 | folder 為 topic 領域,含 overview + 具體 topic 各自檔案 | `element-anatomy/` folder 內 flat 放 `element-anatomy.spec.md`(taxonomy overview)+ `item-anatomy.spec.md / .tsx / .stories.tsx`(F1/F2 具體) |
| Demo / non-export helper 檔 | `_` prefix + kebab-case;不進 index.ts barrel / 不 export 給 consumer,只供同資料夾的範例頁共用(2026-06-12 codify);別的元件資料夾也要用 → 放 `src/stories-helpers/` | `FileItem/_demo-files.tsx` |
| Hooks 資料夾 | lowercase | `hooks/` |
| Hooks 檔案 | kebab-case(對齊 shadcn) | `use-is-touch-device.ts`、`use-overflow-items.ts` |
| Token 資料夾 | 單字 lowercase / 多字 camelCase | `color/`、`radius/`;`uiSize/`、`layoutSpace/` |
| Token 檔案 | 與資料夾同名。兩個例外:顏色的 CSS 依層拆成 `primitives.css` 與 `semantic.css`;`.ts` 依內容命名、kebab-case | `uiSize.css`、`layoutSpace.spec.md`、`color.spec.md`、`icon-size.ts` |

## 程式 identifier

| 類別 | 慣例 | 範例 |
|------|------|------|
| React 元件 / TypeScript type | PascalCase | `MenuItem`、`ItemIcon`、`ItemIconProps` |
| 函式 / hook / 本地變數 | camelCase | `useOverflowIndices`、`itemCount` |
| CSS custom property | kebab-case | `--field-height-md`、`--layout-space-tight` |
| Tailwind class | 既有 utility 優先;自訂 kebab-case | `text-body-lg` |

## 文件內容

| 類別 | 慣例 | 範例 |
|------|------|------|
| Spec 章節標題 | 繁體中文(約定俗成英文術語例外) | 「何時用」、「禁止事項」;例外:Props / API / Token / CSS、`Controlled-only rationale`(稽核第 26 維照這個標題找) |
| Spec H1 標題 | `# {元件名} 設計原則` | `# Button 設計原則` |
| Story 標題 path | 每一種來源怎麼寫 → `packages/design-system/ds-canonical/rules/story-rules.md`「Title 命名與顯示」 | `Design System/Components/Button/設計原則` |
| Story 變數名 | principles 預設一份完整 `UsageGuidance`(`rules/story-rules.md`「三層定位」),保留既有分篇時的名字照 `packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md`「Canonical naming(既有分篇的命名)」;展示頁用簡短名詞 | `UsageGuidance`、`Modes` |

## 語言一致性

- **spec.md 用繁體中文**,技術術語保留英文(例外見上表)
- **程式裡的名字一律英文**
- 同一個檔案的註解只用一種語言;同一段不混用兩種叫法(「Rule A」與「判斷法 A」擇一)

## 禁止事項

- ❌ 憑直覺命名 — 必先 `ls` / `grep` 既有 pattern
- ❌ 為突顯新功能用非常規命名 — 新元件名對齊既有家族
- ❌ 檔名用底線 / PascalCase(`ItemAnatomy.spec.md` 錯,`item-anatomy.spec.md` 對;上表的 `_` 開頭 demo 檔除外)
- ❌ 自創 spec 章節標題(既有用「何時用」就不要另寫「When to use」)
- ❌ 元件資料夾裡自創檔尾(元件的檔只有 `.tsx` / `.spec.md` / `.stories.tsx` / `.anatomy.stories.tsx` / `.principles.stories.tsx`;`.ts` / `.css` 輔助檔與 `_` 開頭的 demo 檔不在此限)
