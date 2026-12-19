---
name: PushNotification capability-bound 推送偏好
description: User 2026-05-17 拍板「通知都先強制推,等到我覺得不好用再調整」。Current provider/runtime registry 或 adapter 明確宣告 PushNotification capability 時，每 substantive turn 結尾 call；能力缺席或不可證 = nonblocking/unobserved，不得要求不存在的 tool。
type: feedback
originSessionId: a689a78e-f264-4c1f-b881-0859a7a12135
---
**Rule**:每個有意義 turn 結尾(完成 fix / 跑 audit / 報告 milestone / 等 user 決策)，若 current registered tool surface 明確提供 `PushNotification`，**必 call**；若 registry／adapter 沒宣告或 runtime 不提供，標為 `UNOBSERVED`／nonblocking，正常完成 turn。

**Why**:User 在 iPhone 用 Claude Code Remote Control,要 desktop 工作完成的即時通知。有 capability 時 tool 本身的「terminal has focus → Not sent」是 harness 層級判斷,**不是 AI 該自己 suppress**；但 provider-neutral workflow 不能假設每個 agent/runtime 都有同名 tool。

**How to apply**:
- 先讀 current runtime 的 registered/declared capabilities；只有明確包含 `PushNotification`／`push-notification` 才要求 call
- 有能力時，任何 substantive turn(commit / audit / fix / propose / 等決策)結尾 call PushNotification,message ≤ 200 char
- 純 verify / 短狀態 turn也可 call(user 拍板「強制推,不好用再調整」)
- 收到 「Not sent — terminal has focus」 回應 = harness suppression,正常,不是失敗
- **機械防線現行判準**(`stop_self_audit.sh` 推播閘):以 content block(`type=tool_use` 且 `name=PushNotification`)判本 turn 有沒有真的呼叫;這個 session 成功呼叫過一次即視為能力已證明,之後每個 substantive turn 都檢查;還沒呼叫過時,能力看**這一個 agent 的工具清單**(對話紀錄 deferred_tools_delta;子代理只讀它自己的紀錄,讀不到或紀錄裡沒有清單 = 不可證 → 不要求、不擋,同下方「不可證 availability」那條):子代理清單沒有 PushNotification 就不要求(2026-12-14 BL-338:provider 宣告有 ≠ 這個 runtime 有);主 session 紀錄裡沒有清單 → 照 provider 宣告或觀察到的呼叫,只有清單明寫移除、或呼叫後平台回「No such tool available」才不要求,清單只是沒提到不算沒有(2026-12-15 BL-533 A#3:一開始就載入的工具不會出現在延遲清單);同一段回覆最多擋 3 次、第 4 次才降 warn。2026-09-10 / 09-11 補三個洞的經過與 user 原話 → `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
- **同一段回覆不准送兩次(2026-12-05,user:「你為何現在都要同樣的回覆傳給我兩次？root cause?」)**:根因 = 先寫完整段回覆 → 呼叫 PushNotification → 工具回來後把同一段當最後回覆再寫一次(Stop hook 擋下後整段重送是同族)。做法的正本 → `packages/design-system/ds-canonical/adapters/claude-root-instructions.md`(由它生成 Claude 專屬的 provider-specific generated adapter `CLAUDE.md`)「推播」那段。
- 無 capability／不可證 availability = 不 call、不 warn、不 block，receipt 記 `notification: unobserved-capability`
- User 之後若說「太擾」/「別推這個」 → 該 retract 本 rule

**User verbatim 2026-05-17**:「通知都先強制推,等到我覺得不好用再調整」

**規則正本**(2026-12-20 BL-488 E-03:Claude Code 2.1.348 起 `MEMORY.md` 不再被當成必須照做的指示,Codex 本來就不讀;固定規則住下列正本,本檔只留狀態、偏好、決策紀錄與經過):要不要呼叫由 `stop_self_audit.sh` 推播閘 M6 機械擋;推播的先後與不重送住 Claude 專屬的 provider-specific generated adapter `CLAUDE.md`「推播」那段(canonical `packages/design-system/ds-canonical/adapters/claude-root-instructions.md`)。本檔是 user 偏好與閘的判準說明。
