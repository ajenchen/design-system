# radius.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/tokens/radius/radius.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 四檔之前:同值別名怎麼來、代價與改名(2026-03-25 → 2026-11-15)

規則留在 `radius.spec.md`「歷史(照實記)」。

- **第一天就是同值別名**:2026-03-25 第一個 commit `da71b526` 的 `globals.css` 寫 `--radius-sm: 4px; --radius-md: 4px;`,同一個 commit 裡 `src/design-system/` 目錄那份給 AI 讀的使用規則檔,圓角表同時列 `rounded-sm` 與 `rounded-md` 都是 4px,沒寫任何理由。同日 3 小時後的 `49075c74`(共同作者是 AI 模型,見該 commit 的 Co-Authored-By)把 `rounded-sm` 改標成禁用,但 `--radius-sm` 的宣告沒有拿掉。
- **「保留給未來」是 AI 後來加的,而且不成立**:`8a6fdd03`(2026-04-18,共同作者同樣是 AI 模型)把 71 處 `rounded-sm` 換成 `rounded-md`,第一次寫「保留 sm 給未來 2px」;兩天後 `f1f94465` 真的需要 2px(圖表圖例色塊),卻新開了 `--radius-xs`,sm 的理由改寫成「介於 md 和 xs 之間」—— 照 (1) 的算法這一階沒有任何值成立。`d4a8cc9c`(2026-05-01,作者就是 AI 模型)再加上「對齊 Material『reserve for future dense pattern』、先把名字佔著」:Material 的原始碼([_md-sys-shape.scss](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-shape.scss#L17-L31))與主題頁(https://material-web.dev/theming/shape/)都查無此句;密度也只有 md / lg 兩種(`packages/design-system/src/tokens/density/density.spec.md`),沒有「未來的 compact」可以接。
- **同值別名的代價**:2026-04-18 改掉 71 處之後,`rounded-sm` 又被 9 個 commit 寫回(`d45f39dd`、`ddd79a8f`、`07110dc9`、`f8cec708`、`d0534253`、`b2444ea8`、`e12e0fed`、`e524dc99`、`a7b2be94`),因為 `utility-registry.json` 的允許清單一直放行它。
- **2026-11-15 收成四檔**:`--radius-sm`(4px,與 md 同值)退場,`--radius-xs`(2px)改名 `--radius-sm`,`rounded-xs` 的用法改成 `rounded-sm`,畫面零差異(2px 的地方仍是 2px)。依據是 user 2026-11-15 同一則訊息(逐字):「難道不是我們的 token 變成只有sm(2px),md(4px),lg(8px)和full,然後其他不准用？所以就是把sm退場然後把xs改名sm？」與「目前整個ds都沒有實際消費者，所以不用顧及改名會造成breaking change」。原題:AI 先提出改名的代價(照 Tailwind 習慣寫 `rounded-sm` 會靜默拿到 2px),user 回「可是現在完全沒有人用sm」後才有這一則;AI 同日兩次回「照你說的做」,user 沒有反對【AI 判讀 2026-11-16:反問句 + 「不用顧及改名」= 要做】。那個代價改由 `scripts/gates/browser/radius-usage-invariant.mjs` 的實量檢查擋(DS 自己的範例裡,2px 用在短邊超過 10px 的元素就紅)。改名登記在 `packages/design-system/src/tokens/token-registry.json` 的 `retired` 與變更帳本 `packages/design-system/ds-changes.json`(`0.1.0-beta.149` 節,帶 rename-token fix);0.x 不留舊名(相容政策:`packages/design-system/ds-canonical/references/props-naming.md`「相容政策」)。

## 拖影與貼邊外殼收回前(2026-12-11,BL-380)

規則留在 `radius.spec.md`「使用規則」。

- 浮起來的單一元素:拖影(TreeView / DataTable / 看板範例共用 `packages/design-system/src/lib/drag-visual.ts` `dragGhostClass`)、圖表提示(`packages/design-system/src/components/Chart/chart.tsx`)、跳過連結(`packages/design-system/src/components/AppShell/app-shell-skip-link.tsx`)。它們帶浮層陰影、底色照浮層配對用 `bg-surface-raised`,但不是裝別的元件的外殼,圓角跟一般元件同一檔(2026-12-11 前 TreeView 拖影寫 8px,BL-380 L-03)

**貼齊視窗邊的外殼不圓角**:Sheet(從視窗一邊滑出、貼齊三邊)、全螢幕檢視器。【AI 推導 2026-12-11,照程式現況寫成規則:`sheet.tsx` 自搬進 workspace(b7b34721)起沒有任何 rounded class】貼邊外殼的角就是視窗的角,沒有要跟頁面分開的角。量測閘對量到 0px 的外殼不判(2026-12-11 前這條只寫在閘的程式裡、本表還把 Sheet 列在 8px,BL-380 M-15)。
