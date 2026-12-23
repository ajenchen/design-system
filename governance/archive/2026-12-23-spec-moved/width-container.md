# width-container.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/WidthContainer/width-container.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 「有最大寬就置中」的第一次提問

規則留在 `width-container.spec.md`「定位」。

user 2026-12-16 問「如果body的內容是表單內容，該表單內容會有最大寬度嗎？以及若有最大寬度，其水平對齊是與body水平置中同時確保內容與左右邊距至少loose嗎？」(問句)

## 浮層 body 那一條改判準的經過

規則留在 `width-container.spec.md`「定位」。

**浮層 body 那一條的出處**(BL-630,2026-12-19):2026-12-16 版在「禁止事項」寫了「用在 Dialog / Sheet / Popover 的 body 裡 —— 浮層的寬就是表單寬」,理由出自決策頁 AI 建議甲的附註「浮層(Dialog / Sheet / Popover)維持丙 —— 浮層的寬本身就是表單寬」(`governance/planning/2026-12-16-bl586-form-content-width.md:64`,AI 擬、user 以「照你建議」採納)。那句只對「寬度檔位照內容選的浮層」成立;同一份建議的適用範圍是「只用在『body 比表單寬很多』的地方」(同一行),寬浮層裡的窄頁正是這種地方,禁止事項卻改用「是不是浮層」來判 —— 跨類別外推(`ds-canonical/rules/meta-patterns.md` M8 子規則)。改成照 user 2026-11-15 對大對話框的原話(逐字節錄,全文住 `packages/design-system/src/components/Dialog/dialog.spec.md`「不加文字行寬上限」):「我認為這麼大的modal其中的內容要如何排版就是消費者基於layout space的原則去進行調整吧？」(問句)—— layoutSpace 規則 1 的「內容要最大寬時」就是本元件。下游情境:workspace 任務專案設定的兩個寬設定對話框,擁有者決定內容水平置中,程式註解記的原話(轉述,未在本 repo 對話紀錄逐字驗):「general 原本整個 body 的內容水平置中比較合理吧?」(問句);user 2026-12-17 要求「看是否要增刪改原則，來確保原則合理通用」(BL-586 source[3])。**浮層預設不包(決策一)不變**;「body 已給兩側 loose 時本元件不再多加一層」是規則 4「同一段距離只由一層給」的落地【AI 推導 2026-12-19】。

## 「內容和目錄整組一起置中」為什麼撤回

規則留在 `width-container.spec.md`「邊界案例」。

2026-12-17 AI 推導的「整組一起置中」跟這個決定相反,user 2026-12-23 指出「而且那邊也不是這樣定義的啊？你這樣不就是會飄移？？？？？」後撤回(BL-629)。
