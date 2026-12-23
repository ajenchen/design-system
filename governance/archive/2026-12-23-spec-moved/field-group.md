# field-group.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Field/field-group.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 抽出成獨立一份的經過(2026-11-27)

規則留在 `field-group.spec.md`「FieldGroup — 多 Field 垂直堆疊」。

(2026-11-27 從 `field.spec.md` 整段抽出「FieldGroup — 多 Field 垂直堆疊」一節,含它底下的「FieldGroup `labelWidth` cascade」,因為 `field.spec.md` 扣掉自動維護段後 509 行,超過 `packages/design-system/ds-canonical/hooks/lib/_size_budget.sh` 一般規格的上限 500;內容逐字不改,只加`field-group.spec.md`頭)
內文「退役紀錄」那句的「本檔其餘 user 決定」指的是抽出前的 `field.spec.md`。

## 同一組欄位同一種方向:修前的範例(2026-11-27)

規則留在 `field-group.spec.md`「FieldGroup — 多 Field 垂直堆疊」。

同日前一輪「不要強制，我們這邊就是建議且預設如此，然後我們也不該生成非建議的範例吧？這是範例產生的規範吧？ds有說吧？」(問句;兩句都是 2026-11-27 留白草案頁第 2、3 輪的對話)。上方範例 2026-11-27 前是「上下排的輸入框 + 左右排的開關」混在同一組,是 AI 自己生的、沒有理由,改成同一方向。「合理理由」目前沒有定義成清單(不替 user 列舉)。

## 列距一律 loose 的出處更正與撤回 tight(2026-11-27、2026-11-28)

規則留在 `field-group.spec.md`「FieldGroup — 多 Field 垂直堆疊」。

**欄位垂直間距 = `--layout-space-loose`,不開放 per-instance 選檔。** 出處更正(2026-11-27,R87):修前寫「2026-09-12 user 拍板〔UD-F19〕」;user 當天原話是「照你建議並確保整個 ds 都有 ssot,不要有任何偏移」(`governance/planning/2026-09-06-focus-and-drag-remediation.md` AD105),採納的是 AI 的建議(拿掉三檔、改吃 loose)—— 「不開放 per-instance 選檔」這句是 AI 建議的內容 = **AI 建議、user 採納**。**閱讀情境(組裡有就地編輯)也是 `loose`**,與一般表單同一個值、沒有例外。出處更正(2026-11-28):0.1.0-beta.153 在這裡加了「閱讀情境 = `--layout-space-tight`(2026-11-27 user 定 T2 甲)」並寫進 `packages/design-system/src/components/Field/field.spec.md`「閱讀情境」效果 ④ —— 實際經過:留白草案頁 T2(閱讀型欄位組列距改 tight,通則)是 AI 建議,user 在頁上沒留言(當時紀錄為未表態、不是同意),之後 user 說「我沒回應的就是沒有意見」被當成採納 = AI 建議、沒有 user 同意。user 2026-11-28 否定(逐字):「「欄位群組的列距：群組裡有就地編輯時，列距從 16(大密度 24)改成 12(大密度 16)。這是我的建議，你當時說「我沒回應的就是沒有意見」，所以照建議做。」⏎這個是 field 欸，我哪有說要動這個原則？這個按照我們SSOT不是本來就是 loose嗎？為何這裡有特例？」→ 0.1.0-beta.154 撤回,回到一律 `loose`、不開放 per-instance 選檔(效果 ④ 與 `field.css` 的 `--scope-row-gap` 一併拿掉)。行事曆事件詳情的欄與欄 `tight` 不是本條的例外,是 Calendar 自己的客製(`packages/design-system/src/components/Calendar/calendar.spec.md`「事件詳情浮層」外殼;那裡另開版面間距大檔),不套回 FieldGroup:user 2026-11-28(逐字節錄)「…目前這樣的設計是針對行事曆詳情內容去設計的，且該內容還有套上客製化的layout space 模式，因此不是一個通用的範例，行事曆詳情確實是我確認也覺得沒問題的…」。

## `gap` 三檔退役的盤點(2026-09-12)

規則留在 `field-group.spec.md`「FieldGroup — 多 Field 垂直堆疊」。

**退役紀錄**:原本有 `gap?: 'compact' | 'normal' | 'loose'`(硬寫 `gap-3/4/6`、凍結不隨 density)。
它來自 2026-04-10 的 `9917993e`,commit 訊息宣稱「rename to shadcn conventions」(`git show 9917993e`:「refactor(fields): restructure field architecture + rename to shadcn conventions」)([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/field.tsx#L44)),
但 shadcn 的 `FieldGroup` **根本沒有 gap prop**(props 只有 `className`,間距由元件固定)——
那三檔是重構時自己長出來的,沒有任何 user 決定背書(本檔其餘 user 決定都有 user 拍板 / user 確認標記,
唯獨那張表沒有)。實際使用也證實它不帶資訊:全 repo 33 個 `<FieldGroup>` 只有 2 個傳過 `gap`
(1 個 `compact` 沒寫理由、1 個傳的就是預設值),`loose` 一次都沒用過。
對照 shadcn:`FieldGroup` 的間距由元件固定,沒有 per-instance 檔位(上段來源)。
**影響**:md 下新舊值都是 16px(33 個用法裡 32 個視覺零變化),lg 下從凍結的 16px 變成 24px。

## `horizontalLabelWidth` 改名的經過(2026-11-15)

規則留在 `field-group.spec.md`「FieldGroup `labelWidth` cascade」。

**同一個值只有一個名字**(2026-11-15,user 2026-11-11 決策頁「尺寸:甲」):群組層與單一 Field 層管的是同一個值(水平排版時的 label 欄寬),
原本群組層叫 `horizontalLabelWidth`、單一 Field 叫 `labelWidth` = 一個值兩個名字。群組層改名 `labelWidth`,型別一併收數字(px);
舊名 `horizontalLabelWidth` 已移除、不留舊名(user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」;0.x 相容政策 = `ds-canonical/references/props-naming.md`「相容政策」)。【AI 推導 2026-11-15:把這一對收成同名是「尺寸:甲」的落地,
user 原話沒有點名這個參數;依據是盤點 audit-r7 INV-14 列在甲案遷移清單裡】
