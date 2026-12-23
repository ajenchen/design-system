# sheet.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Sheet/sheet.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## Menu 左側浮層沒有 × 的查證

規則留在 `sheet.spec.md`「關閉按鈕」。

**唯一例外 = DS 內部基建的 AppShell Menu 左側浮層**(`side="left"`,不是消費者 Sheet):它是導覽清單,浮層照並排的樣子、不加 ×(並排時本來就沒有 ×;user 2026-10-21 以問句提出這個推論,AI 實測 DS 4 個元件 7 組對照浮層與並排的 × 有無一致,user 2026-10-27 選甲確認),**不放 `SheetHeader`**,明確的關閉手段是點浮層外(遮罩)、Esc、⌘B / Ctrl+B(`packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」§9;開關鈕被浮層蓋住)。無障礙名稱只給讀屏器的 `SheetTitle`。**禁止**用 `<SheetHeader className="sr-only">` 湊數:× 被裁成看不見卻仍在 Tab 順序,第一個 Tab 停在看不見的鈕上(2026-10-15 r1b 複驗 N2,`packages/design-system/src/components/Sidebar/sidebar.tsx` SidebarOverlay)。

**Canonical 來源**:Sheet 是 overlay chrome,corner close X 屬 action group region,必用 Button(非 Inline Action / 非自刻 button)。詳見 `patterns/element-anatomy/inline-action.spec.md`「Dismiss canonical — X close only」+ `patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」。

## Sheet 寬度參數的由來

規則留在 `sheet.spec.md`「API 補充」。

依據是決策頁 r9「照既有原則直接做」的「Sheet、Popover 加寬度參數」(**預選、user 未逐字選**,user 只回了 7 題、沒有提出異議)。2026-11-15 前只能寫 `className="sm:max-w-lg"`(沒有型別;className 仍可用)。

## 沒有觸發點的側板焦點掉到 body

規則留在 `sheet.spec.md`「A11y 預設」。

**Restoration(2026-10-01 起 DS 預設;還的時機 = 關閉的那一刻、不等收起動畫,同 `packages/design-system/src/components/Dialog/dialog.spec.md`「Focus return」)**:Radix 內建「關閉回焦 trigger」依賴 `SheetTrigger` 的 triggerRef;**controlled-without-trigger**(受控 `open`、沒有 `SheetTrigger` 開的側板,如 AppShell 的 Menu 左側浮層:由 SidebarTrigger / ⌘B 打開)triggerRef=null + 內建 preventDefault 會讓焦點掉 `<body>`(WCAG 2.4.3)—— `SheetContent` 現在**預設**在內容掛上時記下開啟者、關閉時沒有 Radix 觸發點就經 `packages/design-system/src/lib/overlay-focus-return.ts` `useTriggerlessFocusReturn` 還回去(待辦總帳 OE29;規則同 `packages/design-system/src/components/Dialog/dialog.spec.md`「Focus return」條);consumer 自己接了 `onOpenAutoFocus` / `onCloseAutoFocus` 的(Sidebar 的 Menu 左側浮層 `packages/design-system/src/components/Sidebar/sidebar.tsx`:開啟者 = SidebarTrigger 或快捷鍵當下的焦點,沒有 fallback)照舊先跑、擋了預設就勝出(2026-10-14 隨 768 斷點退場的舊消費者列 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。
