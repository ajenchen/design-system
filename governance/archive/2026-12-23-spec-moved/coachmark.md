# coachmark.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Coachmark/coachmark.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 卡片文案原本寫死英文

規則留在 `coachmark.spec.md`「Props 結構」。

2026-10-20 前寫死英文 Previous / Skip / Next / Done / `N of M`、而且不能覆寫,跟同一張卡的「知道了」「使用技巧」兩種語言並排(獨立驗證 OV-10)

## 本段曾被別處錯引

規則留在 `coachmark.spec.md`「Footer 按鈕順序」。

(AI 查證,2026-10-20:TreeView 步驟引導的註解引本段當依據、排成靠左的「上一步 | 下一步」,與全局排序相反 —— 本段原本只寫 Coachmark 自己的語意理由、沒有指回 owner,是被錯引的原因;盤查由 user 2026-10-20 的提問觸發:「我們應該也有定義何時primary放右何時放左吧？為何沒注意？為何會漂移？我們有SSOT吧？」)。

## 不放 nested 浮層的舊理由

規則留在 `coachmark.spec.md`「禁止事項」。

2026-11-24 拿掉原本的理由「層級混亂焦點崩壞」:浮層疊浮層時 `Esc` 一層一層關、焦點回開它的那一項(`packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「`Esc` 一次只關最內層」),

## 變更紀錄

規則留在 `coachmark.spec.md`「高度與捲動」。

> **變更紀錄**

- 2026-12-01:錨點(`children`)改選填,不傳 = 固定在畫面右下角(BL-120;user 2026-12-01 定案,見「固定在畫面右下角(不指定錨點)」)。卡片樣式、內容、按鈕、× 規則不變;Toast、AI 入口鈕、層級表不變。「Media 區規則」補示意圖一條。
- 2026-11-22:高度改成內容驅動(A63-COACHMARK)。拿掉「❌ Description 不寫超過 3 行」—— 那一條是 2026-04-19 `ee3e8f83`(標題是 ScrollArea thumb token 的修正)順手加進來的,沒有 user 決定紀錄(user 11-22:「我不記得我有定義過coachmark上限三行」);改照 user 11-22 拍板的「丙」:高度隨內容、最高到可用高度、超過時 Header / Footer 固定、內容區(Media + Body)捲動(見「高度與捲動」)。設計原則頁兩則「不超過 3 行」同步拿掉 / 改寫。
