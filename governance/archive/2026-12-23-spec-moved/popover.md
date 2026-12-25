# popover.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Popover/popover.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 浮層密度的來源演變

規則留在 `popover.spec.md`「定位」。

**ui-size 不鎖、跟觸發點那一區** — 內部控件跟觸發點同一檔(2026-06-15 起不鎖,原 `data-density` master switch;2026-11-11 起來源從「整頁」改成「觸發點那一區」,user「浮層密度:跟按鈕」,`tokens/density/density.spec.md`「浮層跟觸發點」、`lib/overlay-density.tsx`)。

## 內部控件尺寸曾寫 md

規則留在 `popover.spec.md`「定位」。

2026-12-11 前本段另寫「預設 `size="md"`」,與該表的 sm 矛盾(BL-380 M-11)。

## 蓋上時不用 Radix hideWhenDetached 的版本經過

規則留在 `popover.spec.md`「定位」。

`@radix-ui/react-popper` 1.4.0 起 hide 對裁切祖先判,拿虛擬矩形判會把第一週的「+N」清單藏掉(2026-12-03 下游回報,BL-214;DS 鎖的 1.2.8 只比視窗,測不到)。

## 蓋在錨點上的 POC 量測

規則留在 `popover.spec.md`「定位」。

實作前 POC:6 種錨點位置 × 3 種內容高,中心與推回量誤差 0px(18 / 18),改回 Radix 預設的對照組 0 / 18;機械閘 `scripts/gates/browser/overlay-cover-anchor-invariant.mjs`(換錨點 = 其中的 M 列,不減少動態下量)。

## 內文字級改正前

規則留在 `popover.spec.md`「Title typography canonical」。

2026-11-24 前整頁沒設字級,內文吃到瀏覽器預設、比標題大(例:Calendar 點事件開的 Popover)。

## 清單判準沒採用的來源

規則留在 `popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」。

Material(M3 menus)指引頁是 JS 渲染、取不到正文(<https://m3.material.io/components/menus/guidelines>),MUI Menu 沒有 footer 參數(<https://mui.com/material-ui/react-menu/>)—— 不據以立規則。

## 浮層疊浮層「內容多」分界的收窄

規則留在 `popover.spec.md`「禁止事項」。

「內容多 = 在浮層裡還要再開一層才放得下的表單 → `Dialog` / `Sheet`」的分界【AI 推導 2026-11-24;2026-12-22 收窄:原本寫「一次填寫多個欄位或篩選資料」,跟篩選用 Popover(`packages/design-system/src/components/Sheet/sheet.spec.md`「何時用」)相反;「一次填寫(表單)」與「閱讀為主的詳情不算」兩句是同日依 `packages/design-system/src/components/InlineEdit/inline-edit.spec.md`「何時用」與「何時不用」末條(多欄位一次編輯 → 表單)補的】,依上一條「內容多改用更大的容器」那三筆。2026-11-24 前的舊禁令(AI 補寫、無出處,與 DS 現況及閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` 矛盾)→ `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 錨點可見性兩關的依賴升版經過

規則留在 `popover.spec.md`「邊界案例」。

—— **= 升版前行為原樣**:`@radix-ui/react-popper` 1.2.8 的 `hideWhenDetached` 只比視窗、扣 `collisionPadding`(<https://unpkg.com/@radix-ui/react-popper@1.2.8/dist/index.mjs> 82–87、126 行:`boundary` 預設空陣列、`padding: collisionPadding`),例:右鍵點在離視窗底 8px 內,選單不畫(beta.160 同)。**② 捲動區等裁切祖先**:錨點在捲動區裡只露一小條 → 照畫、點得到 —— **這是修回**:1.2.8 不看裁切祖先;1.4 起 `hideWhenDetached` 對裁切祖先判且扣 `collisionPadding`(<https://unpkg.com/@radix-ui/react-popper@1.4.1/dist/index.mjs> 171–186 行),錨點只露 6px 就把浮層藏掉、焦點卻已移進去(DataTable 篩選面板 420 寬的人員選單)。

## Popover 寬度參數的由來

規則留在 `popover.spec.md`「邊界案例」。

依據是決策頁 r9「照既有原則直接做」的「Sheet、Popover 加寬度參數」(「要設定的值走元件參數」4甲 推得出來;**預選、user 未逐字選**,user 只回了 7 題、沒有提出異議)。2026-11-15 前只能寫 `className="w-80"` / `"w-auto"`(沒有型別;className 仍可用)。

## 面板自組 body 的落點踩雷

規則留在 `popover.spec.md`「A11y 預設」。

面板自組 body 時要用 `PopoverBody` 不用裸 `SurfaceBody`,否則找不到 body、退回全內容順序,會落在標題列的按鈕 —— 排序 / 篩選面板修前落「恢復預設」;閘 `scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs` (7))

## 沒有觸發點時焦點掉到 body

規則留在 `popover.spec.md`「A11y 預設」。

—— 2026-11-27 前 Radix 沒有東西可還,焦點掉到 body(產品 canary 回報 H20),DS 自家用錨點開的浮層只好逐處手動補。

## closeAriaLabel 命名的推導

規則留在 `popover.spec.md`「A11y 預設」。

命名照 DS 既有的「動作 + AriaLabel」(Notice `dismissAriaLabel`、Tag `removeAriaLabel`):Popover 的 × 是關閉浮層,屬 `onClose` 那一類(`packages/design-system/ds-canonical/references/props-naming.md`「關閉 / 移除類 callback canonical」),dismiss 留給「通知被忽略」;全 DS 沒有別的 `closeAriaLabel`。外部同樣以 close 命名這顆鈕的名字:Carbon Modal `closeButtonLabel`(<https://github.com/carbon-design-system/carbon/blob/3be33b4539b52fd859d80a318be552635794e2af/packages/react/src/components/Modal/Modal.tsx#L95-L98>)、Fluent UI Panel `closeButtonAriaLabel`(<https://github.com/microsoft/fluentui/blob/2898be4be6f8c01fcdd2ade8951bfd547ba156fa/packages/react/src/components/Panel/Panel.types.ts#L138-L141>)。

## 併掉 PlacementMatrix

規則留在 `popover.spec.md`「Inspector」。

2026-11-29 前另有 `PlacementMatrix` 12 格 side × align 矩陣,12 個浮層全關著、點了才看得到,教的與 Inspector 相同,併入 Inspector;
