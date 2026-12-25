# density.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/tokens/density/density.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 「標準密度 / 寬鬆密度」叫法統一的經過(2026-12-01)

規則留在 `density.spec.md`「預設同步(density convenience)」。

**兩檔的中文叫法只有一套:md = 標準密度、lg = 寬鬆密度**(2026-12-01,BL-126;與 Storybook 工具列「標準（md）/ 寬鬆（lg）」同一套,`packages/storybook-config/preview.tsx` 的 `density` 工具列)。規格、樣式檔、註解、範例、閘的輸出一律這樣寫;程式值 `md` / `lg` 不變。2026-11-13 到 2026-12-01 之間規格與樣式檔另叫「一般 / 大」,兩套並存;「大密度」字面讀起來是更擠,跟 lg 的效果(元件變高、留白變大)相反。依據:user 2026-12-01 決策頁 Q2 在選項甲「統一成「標準 / 寬鬆」」留言(逐字)「照你建議」;選項文字由 AI 擬。舊紀錄(歷史規劃檔、已發布的變更帳本、user 原話引文)裡的舊叫法照原樣保留。

## FileViewer 標題列鎖密度的舊做法與 `lockDensity` 移除(2026-11-14)

規則留在 `density.spec.md`「Anti-patterns(禁止)」。

| FileViewer | **整頁** | 不鎖 | 全螢幕 chrome 殼。原 `lockDensity="lg"` 只鎖在兩個 ChromeHeader、沒鎖 body → header(px-loose@lg=24)與 body(px-loose@page=16)左緣不對齊;移除 → 全 surface 同密度 |

- ❌ **把 density/layout-space lock 設在 header primitive(ChromeHeader / SurfaceHeader)而非 surface 根**——header 鎖、body 沒鎖 → 左緣不對齊(FileViewer 圖二 bug)。lock 一律放 surface 根容器(頁面上的一塊見情境 3;浮層要不要鎖、鎖在哪見情境 1)。ChromeHeader 原本專做這件事的 `lockDensity` 參數 2026-11-14 移除(AI 建議;user 沒說過要拿掉);閘 `scripts/gates/browser/overlay-density-lock-invariant.mjs` L3 擋標題列元件(含把屬性轉交給它的 DialogHeader / SidebarHeader 等)上直接寫 `data-density` / `data-ui-size` / `data-layout-space`

## 鎖標準密度、不鎖 Dialog 兩格的出處更正(2026-11-27)與 HoverCard 的說法更正

規則留在 `density.spec.md`「浮層跟觸發點(2026-11-11 user 定案)」。

| Popover(含 Select / Combobox / SelectMenu / DatePicker / TimePicker / Coachmark / DataTable 排序·篩選·欄位面板 / AgentPanel 歷史) | 觸發點那一區 | `data-layout-space="md"` | 輕量浮層 → header py-tight 保持精簡(只鎖間距,控制項大小跟觸發點 → 內部 field 控件對齊觸發點)。【出處更正 2026-11-27,R87:鎖標準密度這一格與這個理由查無 user 原話 = AI 推導;user 2026-11-11 定的是浮層密度「跟按鈕」(density.spec.md「浮層跟觸發點」開頭),不是這一格】建在 Popover 上的元件自動繼承這一列 |
| HoverCard | 觸發點那一區 | 不鎖 | 照本節預設「不鎖」(稽核 R7-04 甲:兩份規格說法打架,主規格的預設是繼承;`overlay-chrome-sizing.spec.md` 已改正) |

- ❌ **鎖 Dialog 的 layout-space**(2026-06-16 定論;【出處更正 2026-11-27,R87】「定論」沒有附 user 原話,查無 = AI 推導)—— 理由見情境 1 表 Dialog 列。Popover/Coachmark 鎖 md 是另一回事(空間效率、消費 layout-space token、且為非阻斷錨定浮層)
