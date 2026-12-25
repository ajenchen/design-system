# field-control-group.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/FieldControlGroup/field-control-group.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## `block` 改名為 `width="fill"` 的經過(2026-11-15)

規則留在 `field-control-group.spec.md`「API」。

**改名紀錄**(2026-11-15;user 2026-11-11 回覆「尺寸:甲」,甲 = 決策頁選項原文,AI 擬、user 選:「寬度一律叫 width,可以填 "fill"(撐滿)、"hug"(跟內容)或數字;……舊名字保留一個版本,畫面不變。」):
撐滿原本叫 `block`(借自 Ant Space.Compact `block`,[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/space/index.en-US.md#L78);外部的名字蓋過了 DS 自己的 `fill` / `hug`,audit-r7 INV-06 / M23),改成全 DS 共用的 `width="fill"`,同一組 class。「舊名字保留一個版本」那一句已被 user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」取代(0.x 相容政策 = `ds-canonical/references/props-naming.md`「相容政策」):`block` 已移除、不留舊名。

## 用寬度類別定寬:舊句的更正與舊範例(2026-12-10)

規則留在 `field-control-group.spec.md`「禁止事項」。

- ❌ 用 `className="w-[Xpx]"` / `w-48` 這類寬度類別給 Field 控件定寬:`cn()` 經 twMerge 會讓寫在後面的寬度類別蓋過外框的 `w-full`
  (2026-12-10 BL-381 M-25 更正:舊句寫「無法 override」不成立,PR #190 預覽實量 w-48 / w-56 / w-64 / w-72 都照 className 的寬),
  但那是繞過寬度軸 —— 固定寬一律用欄位自己的 `width={X}`(數字 = px;2026-11-15 起,`packages/design-system/src/components/Field/field-controls.spec.md`「寬度軸」:行內寬 + `max-w-full`,
  窄容器裡不超出,所有控件同一條路)。2026-11-15 前的範例寫 `!w-[Xpx]`(Tailwind important)硬蓋 —— 新程式不再這樣寫;例外:DataTable 篩選列的欄位 / 條件下拉刻意用 rem(`!w-[10rem]` / `!w-[7.5rem]`,跟著使用者字級縮放,`packages/design-system/src/components/DataTable/data-table-filter-group.tsx` 註解),
  `width` 數字只收 px,所以那兩格照舊。

## 聚焦 / 開著壓過滑過:三家對照全文、改前的樣子、按鈕成員與停用成員的實測(2026-11-13、2026-11-18)

規則留在 `field-control-group.spec.md`「States」。

- **世界級對照**(三家不一致;連結沿用 `packages/design-system/src/components/Field/field.spec.md` 同一題):Bootstrap input-group 只把聚焦的那一格抬高、滑過不抬([_input-group.scss#L49-L53](https://github.com/twbs/bootstrap/blob/9062790fdb2379593a2973416dc5a3bfb203e4e3/scss/forms/_input-group.scss#L49-L53));Polaris Connected 也只有聚焦那一格最高(`--pc-connected-focused: 30`,[Connected.module.css#L3-L5](https://github.com/Shopify/polaris-react-archive/blob/a8ceec19306b62a0c0a5033efc633232da59ff9e/polaris-react/src/components/Connected/Connected.module.css#L3-L5)、[#L32-L35](https://github.com/Shopify/polaris-react-archive/blob/a8ceec19306b62a0c0a5033efc633232da59ff9e/polaris-react/src/components/Connected/Connected.module.css#L32-L35);那一版成員之間用 `margin-left: var(--p-space-100)` 留間距、不共用一條線,[#L18-L20](https://github.com/Shopify/polaris-react-archive/blob/a8ceec19306b62a0c0a5033efc633232da59ff9e/polaris-react/src/components/Connected/Connected.module.css#L18-L20),所以只取它的層級順序,共用線的直接對照是 Bootstrap)—— 本規則與這兩家同向。Ant Design 併排元件把滑過、聚焦、按下放在同一層(`hoverEffects` 全部 `zIndex: 3`,[compact-item.ts#L30-L47](https://github.com/ant-design/ant-design/blob/5632e40fceabdbcdfef7e536158aaf404898c867/components/style/compact-item.ts#L30-L47))—— 本 DS 2026-11-13 前同它。DS 內近親:SegmentedControl 也是鍵盤聚焦那一格最高(`packages/design-system/src/components/SegmentedControl/segmented-control.tsx`:滑過 `z-[5]` < 選中 `z-10` < `focus-visible:z-20`)。
- **改前的現況(歷史,2026-11-13 前)**:滑過、聚焦、自己的浮層開著的 z-index 同是 3,同值時 DOM 順序較後的那一格在上 —— 某一格聚焦或開著時滑鼠滑到它**右邊**那一格,共用的那條線畫的是右邊那格滑過的灰(聚焦那格三邊藍、一邊灰);滑到左邊那一格不受影響。
- **按鈕成員也認焦點(AI 2026-11-13 的工程判斷,不在 user 那句話涵蓋的範圍)**:「聚焦」認的是焦點在不在那一格裡(`:focus-within`),不分看不看得到聚焦外觀 —— 所以按鈕成員被滑鼠點過、焦點還留在上面時也算聚焦(層級 4)。後果(2026-11-13 審查實量;按鈕在左、欄位在右,DS 範例與產品都沒有這種排法):這時滑鼠再滑到它右邊的欄位,兩格共用那條線畫的是按鈕的邊,不是欄位滑過的灰 —— 預設款按鈕:欄位上 / 右 / 下 `rgb(191,191,191)`、左 `rgb(217,217,217)`;主要款按鈕:左 `rgb(0,101,234)`;同一頁換回改前的疊放,那條線是 `rgb(191,191,191)`(欄位四邊同色)。按鈕在右的排法(story「搜尋與提交」)改前改後畫出來的相同。對照:Bootstrap input-group 的按鈕同樣認 `:focus`、不分看不看得到(`> .input-group-btn { … &:focus { z-index: 5; } }`,[_input-group.scss#L58-L65](https://github.com/twbs/bootstrap/blob/9062790fdb2379593a2973416dc5a3bfb203e4e3/scss/forms/_input-group.scss#L58-L65))。
- **實作註記**:「同一格又聚焦(或開著)又被滑過」另有兩條規則把它留在 4 —— 滑過、聚焦、開著三條單一狀態的規則權重相同,樣式表裡滑過那條排在聚焦那條後面,「聚焦又被滑過」不補會被蓋回 3(`field-control-group.tsx` 註解);「開著又被滑過」在現行樣式表順序下不補也是 4,那一條是不靠排序的保險。瀏覽器閘 `scripts/gates/browser/field-open-border-invariant.mjs` 併排欄位組那一段對兩組各量一遍(story「篩選列」期望色 `--primary`;夾具「欄位 / 欄位[驗證錯誤] / 欄位」期望色 `--error`),各列量的事:K1 / G2 量「四邊完整」(滑鼠在空白處,四邊中點的像素);K2–K5 / G3–G6 量「聚焦 / 開著壓過滑過」(中間那格鍵盤聚焦 / 滑鼠點開時滑鼠停在左、右鄰居上 → 共用那條線的像素 = 它的框色、中間那格 4 / 鄰居 3);K6 / G7 量「停在自己上面仍是 4」(K6 = 聚焦,靠第一條補的規則;G7 = 開著,守上表那一格)。停用的成員被滑過也留在 0:2026-11-18 前停用那條寫 `:has([disabled])`,與滑過那條權重相同、樣式表裡滑過排在後面,停用的 Input 被滑過是 3(拿 38649f5a 的建置實量:story「設計規格 › 狀態行為」停用那一組;那一組兩格都停用、框色同是 `--border-opaque`,兩格共用那條線改前改後同為 `rgb(217,217,217)`,畫面不變)。同日先補一條多帶 `:hover` 的,再把選擇器收窄成「成員本身停用」(下方「選擇器覆蓋範圍」)—— 收窄後的 `:has(:not(option)[disabled])` 權重比滑過那條高,靜止那條就留得住 0;多帶 `:hover` 那條改守「停用又聚焦又被滑過」(`field-control-group.tsx` 註解)。同一支閘的 S 段量 S1(滑過時 z-index 0)/ S2(滑過時它四邊中點的像素 = 靜止時);T 段量觸控上啟用的原生 Select 不被當成停用(T0 靜止 2、T1 聚焦 4、T2 聚焦又被滑過 4,T1 / T2 另量四邊中點的像素 = `--primary`)。哪些停用成員真的降到 0 見下方「選擇器覆蓋範圍」。

## 共用的那條線修前的深色實量(2026-12-22)

規則留在 `field-control-group.spec.md`「States」。

**怎麼做**:淺色的底不透明,上面那格本來就蓋住下面那條;深色的框與底都是半透明,兩格各畫一條疊起來會比外框亮(2026-12-22 前實量:外框 85、接縫 138;灰階 0–255),所以深色把被蓋住那格的那 1px 整欄裁掉,寬度讀 `--seam-yield`(`packages/design-system/src/tokens/color/semantic.css`,淺色沒有值、不裁)。不用 `--border-opaque` 的理由同 `packages/design-system/src/components/SegmentedControl/segmented-control.spec.md`「Item 連體手法」。

## 變更紀錄

規則留在 `field-control-group.spec.md`「相關」。

- 2026-05-04 v1:Initial。基於 Ant compact-item.ts source verify 訂機制。Filter / Sort 對齊 Ant W-A 子自管 width([來源](https://github.com/ant-design/ant-design/blob/5632e40fceabdbcdfef7e536158aaf404898c867/components/style/compact-item.ts#L30-L58))。
- 2026-11-13:聚焦 / 自己的浮層開著的 z-index 由 3 改 4,滑過留在 3(AI 建議甲、user 同日採納;規則、原話與對照見「States」的「聚焦 / 開著壓過滑過」)。
