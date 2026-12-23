# uiSize.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/tokens/uiSize/uiSize.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 外框標頭高「跟哪一軸切換」寫明的經過(2026-11-15、2026-12-06)

規則留在 `uiSize.spec.md`「Canonical 意圖(AR47,2026-04-21)」。

**跟哪一軸切換(照現行程式記錄,不是新規定)**:外框標頭高跟**控制項大小這一軸**走 —— 切換它的是 `data-ui-size`,以及兩軸便捷開關 `data-density`(同一個元素同時帶 `data-ui-size` 時只看 `data-ui-size`);**版面間距那一軸 `data-layout-space` 不切換它**(`uiSize.css` 寬鬆密度段與鎖回標準密度段的選擇器)。lg 分頁高 `--tab-height-lg` 寫成 `var(--chrome-header-height)`(`components/Tabs/tabs.css`「衍生值」段),所以跟著同一軸。浮層標頭(`patterns/overlay-surface` 的 SurfaceHeader)不讀這顆,高度 = 最高的子元素 + 上下各一個 `--layout-space-tight`(`overlay-surface.tsx` 檔頭「Padding-based sizing」),上下內距跟**版面間距那一軸**走 —— 兩軸同檔時兩者相等(48 / 56),兩軸不同檔時不相等。兩種標頭各照各的軸算,住處 = `packages/design-system/src/tokens/density/density.spec.md`「標頭高各跟哪一軸」(稽核 R7-09 第 (2) 點),本段不重述。【AI 推導 2026-11-15:照現行程式行為寫下,user 沒有決定過哪一軸;2026-12-06 與 density.spec.md 對齊,原本這裡寫「還沒有人定過」與該段矛盾,BL-266】

## icon-only 由內距公式改成零內距的經過(2026-04-25)

規則留在 `uiSize.spec.md`「為什麼選 padding-free 派(2026-04-25 從 padding-formula 派切換)」。

**舊 padding-formula 派的問題**:
- `(field-height - icon)/2` 沒扣 `border 2px` → SVG 被 flex `min-w-0` 擠成 width<intrinsic 的不對稱(2026-04-25 user 在 Safari mobile 從 DS Devmode 抓到 14×16 bug)
- 4 個 size 各自 hard-code icon-size magic number(16/20)與 border 2px → M17 SSOT violation
- 公式須在每 host 重複(Button + SegmentedControl + 任何新 host)→ Rule-of-3 風險

## 標籤高、表格列高、分頁高搬到元件資料夾(2026-11-11)與轉接名刪除

規則留在 `uiSize.spec.md`「Tailwind Bridge」。

**Tag 盒高**:標籤高 `--tag-height-*` 是 Tag 自己的值(元件的值),2026-11-11 搬到 `components/Tag/tag.css`(user 2026-11-10 token「2甲」第二批;名字與值都沒變)。每一檔的值、讀者與程式對照常數 → `components/Tag/tag.spec.md`「尺寸」(沒有 Tailwind 轉接名,`h-tag-*` 2026-12-06 刪除);分類與住處 → `tokens/token-registry.json`。uiSize.spec.md不再重述。

表格列高 `--table-row-*` 是 DataTable 自己的值(元件的值),2026-11-11 搬到 `components/DataTable/data-table.css`(user 2026-11-10 token「2甲」第四批;名字與每一檔密度的值都沒變)。每一檔的值、Tailwind `h-table-row-*` 寫法、產品可讀來對齊的範圍 → `components/DataTable/data-table.spec.md`「一、Table Size」;分類與住處 → `tokens/token-registry.json`。uiSize.spec.md不再重述。

分頁高 `--tab-height-*` 是 Tabs 自己的值(元件的值),2026-11-11 搬到 `components/Tabs/tabs.css`(user 2026-11-10 token「2甲」第一批;名字與每一檔密度的值都沒變)。每一檔的值、為什麼獨立於 `--field-height-*` 與 `--table-row-*`、lg 為什麼寫成 `var(--chrome-header-height)` → `components/Tabs/tabs.spec.md`「Size」;分類與住處 → `tokens/token-registry.json`。uiSize.spec.md不再重述。

透過 `@theme inline` 橋接到 Tailwind spacing(元件的值的轉接名跟著本尊住主人的樣式檔,例:`h-table-row-*` 在 `components/DataTable/data-table.css`)。uiSize.spec.md共用刻度有轉接名的是 `h-field-*` 與 `h-tree-indent-*`(產品可讀,整組開)。哪些值開轉接名的規則住 `tokens/token-system.spec.md`「擺放」;分頁高 `h-tab-*` 2026-11-15 刪除(分頁高是 Tabs 自己的值、產品不讀,轉接名不該對外開,見 `components/Tabs/tabs.spec.md`「Size」),標籤高 `h-tag-*` 2026-12-06 刪除(同理,見 `components/Tag/tag.spec.md`「尺寸」):
