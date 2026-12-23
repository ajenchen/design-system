# account-menu.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/AccountMenu/account-menu.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## AccountMenu 從示範 helper 升為公開元件的經過(2026-07-30)

規則留在 `account-menu.spec.md`「檔頭」。

**2026-07-30 升級歷程**:2026-06-17 於 `AppShell/_demo-helpers.tsx` 以 demo helper 誕生(user directive「primary-header 不該把個人設定放 sidebar footer,該放主標頭右側 avatar」);F9 稽核發現「文件教得到、import 拿不到」(spec mandate 消費但 demo helper 不出 npm)= DT-EXPORT 斷鏈同款缺口 → 升 public。

## AccountMenu 判「放哪裡」的舊讀法(2026-10-14 前後)

規則留在 `account-menu.spec.md`「放置 SSOT(pointer,不重述)」。

2026-10-14 前是 `useSidebar().isMobile`,2026-10-14 版讀整個 Menu 的 `useAppShell().display.menu` 會連被蓋住的細列一起補)

## 「不顯示 email」曾被誤寫成定案

規則留在 `account-menu.spec.md`「常見誤解」。

`account-menu.spec.md`先前寫成「不做」並列入禁止事項 = 把「先不動」升格成定案,M36(a),2026-09-27 改回

## AccountMenu 為什麼另立元件的三項檢驗與逐條來源

規則留在 `account-menu.spec.md`「Benchmark(M8 / M22 cite)」。

**收斂**:trigger 出貨為專門元件(Atlassian 路線,因 DS 內兩處 spec mandate 同構消費)+ 內容維持 DropdownMenu composition 開放(shadcn / Primer 路線,`children` 取代;Primer「ActionMenu is composed of ActionList and Overlay patterns」,[action-menu](https://primer.style/components/action-menu))。M21 3-test:(1) `DropdownMenu` 無單一 prop 可達成 identity trigger + canonical 集合;(2) Atlassian 出貨分離元件(cite 上表);(3) contract 不同 — 收 user identity 資料 + navigation callbacks,非 menu primitive surface([來源](https://unpkg.com/@atlaskit/atlassian-navigation@6.4.12/dist/types/components/AtlassianNavigation/types.d.ts)、[來源](https://unpkg.com/@atlaskit/atlassian-navigation@6.4.12/dist/types/components/Profile/types.d.ts)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/blocks/sidebar-07/components/nav-user.tsx#L70-L108))。
