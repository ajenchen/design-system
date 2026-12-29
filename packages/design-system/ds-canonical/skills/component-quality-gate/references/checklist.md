# 元件完成 Checklist(完整 35 項)

只有勾選與指標。規則本身住每一段開頭寫的那份檔,勾之前先讀那一節。

---

## Phase 1 — Spec(`{name}.spec.md`)
> 規則定義:`packages/design-system/ds-canonical/rules/spec-rules.md`

- [ ] 元件定位一句話(是什麼 / 不是什麼)
- [ ] 定位段落宣告實作基礎(基於 Radix X / cmdk / sonner / native / 自建 + 理由)
- [ ] 每個 prop / variant / size / state 都有「何時用 / 何時不用」+ 理由
- [ ] 互斥規則列出(哪些 props 不能並用)
- [ ] 每個規則有「為什麼」(寫 rationale,不只結論)
- [ ] 術語一致(同一概念不用兩種名稱)
- [ ] 無視覺描述污染(「窄長形」「會變寬」等屬 story 不屬 spec)
- [ ] 禁止事項(❌)列出常見誤用
- [ ] 邊界案例覆蓋(disabled / loading / empty / dark mode / density / icon-only 適用時)
- [ ] 「相關」section 指向近親元件 + SSOT pointer(reciprocal 成立)
- [ ] 對標世界級 DS 的維度(清單 SSOT = `packages/design-system/ds-canonical/rules/spec-rules.md`「編輯 spec 或建新元件時必對照」那一條,本檔不重列)
- [ ] Layout Family 宣告(第一段必含——1/2/3/4、`self-contained` 或 `composite`)

---

## Phase 2 — Code(`{name}.tsx`)
> 規則定義:`packages/design-system/ds-canonical/rules/ui-development.md`(含「shadcn 元件規範」/「Tailwind 5 條核心」/「Token 命名 4 條硬規則」/「元件 Props 命名」)

- [ ] 以 shadcn 為基底,forwardRef / displayName / ...props spread 齊全;`asChild` 該不該收、檔案結構照 `ui-development.md`「shadcn 元件規範」
- [ ] 變體寫法照 `packages/design-system/ds-canonical/references/cva-patterns.md`「變體 × 實作模式對照」,不條件拼字串
- [ ] 同時 export 元件本體 + cva(供外部組合)
- [ ] 保留 Radix `data-state` / `data-disabled` / `data-orientation` 等 attribute
- [ ] 樣式優先用 `data-*` selector,而非自訂 class 模擬狀態
- [ ] 無硬寫顏色 / 字體 / padding / radius / 高度——全用 design token
- [ ] `cn()` 合併 class;Tailwind v4 CSS var 必用 `var(...)` 包覆
- [ ] 未包 Provider(Tooltip / Theme / Toast 等由應用層設定)
- [ ] Props 命名按「是什麼」而非「在哪裡」(照 `packages/design-system/ds-canonical/references/props-naming.md`「怎麼替一個 prop 取名」)
- [ ] 互動元素有 ARIA 屬性;icon-only 有 `aria-label`
- [ ] 若屬 field-height family,`defaultVariants.size = 'md'`
- [ ] `cva` 的 `defaultVariants` 與主規格、元件註解、設計規格頁一致。
- [ ] 沒有用 shadcn 舊別名(`bg-popover` 這類),用語意色

---

## Phase 3 — Storybook

依元件分類與 `packages/design-system/ds-canonical/rules/story-rules.md`「規格與範例雙向檢閱」驗收適用的頁面。

- [ ] 已完成 `packages/design-system/ds-canonical/skills/story-writing/references/self-check.md`。
- [ ] 設計規格頁按 `packages/design-system/ds-canonical/skills/story-writing/references/anatomy-standard.md` 核對各段及省略理由。
- [ ] 色彩與尺寸資料可追溯至元件實作。
- [ ] 設計原則說明理由與改用其他做法的條件。
- [ ] 頁面標題與公開、內部分類正確。
- [ ] 能從現有內容判斷常見誤用。容易混淆時才補正反例對照。

---

## Phase 4 — Ship(上線前)

- [ ] `npm run storybook` 本地確認所有 stories 正常渲染
- [ ] `npm run build:lib` 無錯(這才是 DS 的型別證明;`tsc -b` 只看根目錄 `src/`,不檢查 DS 原始碼,不算)
- [ ] Import 路徑正確(`@/design-system/...`)
- [ ] 若為 internal primitive 或 shadcn passthrough,分類標註正確

---

## 簽結報告格式

```
元件 {Name}:35 / 35 過
- Spec 12 / 12 · Code 13 / 13 · Storybook 6 / 6 · Ship 4 / 4
- 機器結果:中繼資料 {過} · 程式整潔 P0 {0} P1 {N} · 第一層視覺違規 {0}
- 6 維:D3 {N 條} · D4 {N 條} · D5 {N 條} · D6 {N 條}(已修 {N}、交使用者 {N})
- 例外:{沒有 / 規格寫明的哪一條}
```
