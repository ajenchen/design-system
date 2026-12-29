---
name: 效能驗收必同網域 — user 的慢機器把 *.netlify.app 送進遠端隔離 thin client(2026-09-15)
description: user 在「非本機器」上量到 main 17ms / 分支 33ms 兩天追不到根因;LoAF 歸因證明是該機器的網路/安全產品對 netlify.app 注入 thin-client-min.js(逐幀 rAF + WebSocket),github.io 在白名單本地渲染;程式碼無退步。效能比較必同網域、先歸因再消融
type: reference
originSessionId: b1e3fe19-f71f-4828-b483-cf3fe2323f47
---
# 效能驗收必同網域(2026-09-15 結案)

## 事實(user 機器上的 Long Animation Frames 歸因,同一支量具)
| 頁面 | 幀距 | 長幀(≥50ms) | 長幀裡 script 來源 |
|---|---|---|---|
| 分支 `*--ajenchen-design-system.netlify.app` | 17×135、34–187ms 長尾 | 82 | 5301ms `FrameRequestCallback @thin-client-min.js` + `DOMWebSocket.onmessage @thin-client-min.js` |
| main `main--ajenchen-design-system.netlify.app` | 同樣長尾 | 多 | 7333ms `thin-client-min.js` |
| main `ajenchen.github.io/design-system` | 893 幀全 17 | 0 | 無 |

`thin-client-min.js` 不在建置裡(curl 預覽站 iframe.html 只有 Storybook 的 script),是那台機器的環境對 `*.netlify.app` 注入的遠端隔離 / thin client 腳本;
該機器回報 WebGL renderer = SwiftShader、`hardwareConcurrency` 22、DPR 1、視窗 958×910 —— 那是遠端隔離環境的樣子。github.io 在白名單、本地渲染。

**結論:三個組合的唯一變數是網域,DataTable 程式碼沒有 hover 退步。**

兩天內所有 DS 內部消融在那台機器上都沒有差別,本機也重現不出 —— 因為頁面內容不是變數、那支腳本不在本機。早就寫好的歸因量具晚了兩天才用。

## How to apply
1. **效能 A/B 必同網域、同主機**:main 與分支都用 Netlify(`main--<site>` vs `<branch>--<site>`;github.io 只有 main)。跨網域的差異先當網路/注入,不當程式碼。
2. **先歸因再消融**:任何「慢」先用 `long-animation-frame` 的 `scripts[].sourceURL / invoker` 看長幀裡是誰(`scripts/user-probe/loaf-attribution.js` 貼進 Console),再決定要不要動程式碼。不是我們的 sourceURL → 不是我們的問題。
3. 遇到 user 的機器回報 SwiftShader / 異常核心數 / 只有某網域慢:先問「這頁有沒有被注入非建置內的 script」(`document.scripts` 或 LoAF 來源),再開工。
4. 若要在那台機器上驗收 Netlify 預覽:請 user 的 IT 把 `*.netlify.app` 加白名單;已合進 main 的可以改看 github.io。
5. 相關:M32 儀器錨例 (h)(`packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`)。
6. **同一個環境也會改寫輸入事件**(2026-09-16):user 在該機器上「拖一下 FAB 就開面板」,本機 135 次真滑鼠拖曳零誤開、程式碼自 9/8 起零改動;
   唯一能重現的是「pointermove 被丟掉 / 合併」與「click 比 pointerup 晚一個 task 送達」兩種形狀 —— 正是輸入經代理轉送會發生的事。
   互動判準不得依賴事件計數或同 task 假設(判距離、旗標到下一次 pointerdown 才清);AGENTS.md 失敗記憶索引已收一行。
7. **同一個環境的滾輪也會整串不作用**(2026-12-28):觸控板一開始完全捲不動,動一下滑鼠才恢復。已發布的版本、這一版、一張完全沒用設計系統的純清單都一樣,
   所以不是表格。紀錄裡的樣子:捲動位置停住不動,上下都還有空間;滾輪事件照樣一直送到頁面(正負都有、沒人擋、全部標成不可取消),
   有的晚到幾百毫秒、最久 4 秒;github.io 本地渲染的頁面沒有(回報的人說的,沒有紀錄)。本機沒有重現。
   **下次先做**:同一頁放一張純 HTML 可捲清單,請對方在同一台先滑它。純清單也卡 = 環境,停手;只有元件卡,才開始查元件。

**規則正本**:效能比較必同網域、先歸因再消融 = meta-patterns.md M32;互動判準不依賴事件計數 = `AGENTS.md`「失敗記憶索引」拖曳 vs 點擊那一行。本檔留那台機器的實測事實。
