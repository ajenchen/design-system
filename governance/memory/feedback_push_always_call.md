---
name: PushNotification capability-bound 推送偏好
description: User 2026-05-17「通知都先強制推,等到我覺得不好用再調整」;2027-01-01 調整:派出去的工作階段與子代理不推播,由協調者統一通知。使用者直接對話的那一個,使用者自己那則訊息開始的回合有實質產出、有能力時結尾必 call;能力缺席或不可證 = nonblocking/unobserved,不得要求不存在的 tool。
type: feedback
originSessionId: a689a78e-f264-4c1f-b881-0859a7a12135
---
**Rule**:使用者直接對話的那一個工作階段,使用者自己那則訊息開始的回合有實質產出(完成 fix / 跑 audit / 報告 milestone / 等 user 決策)→ 結尾**必 call** `PushNotification`;其他情況見下面「2027-01-01 調整」。只有 registry／adapter 沒宣告、runtime 不提供、或證明不了有沒有(怎麼算 → 下面「機器怎麼判」)才不 call、不 warn、不 block,receipt 記 `notification: unobserved-capability`,正常完成 turn。

**Why**:User 在 iPhone 用 Claude Code Remote Control,要 desktop 工作完成的即時通知。有 capability 時 tool 本身的「terminal has focus → Not sent」是 harness 層級判斷,**不是 AI 該自己 suppress**；但 provider-neutral workflow 不能假設每個 agent/runtime 都有同名 tool。

**2027-01-01 調整**(user 原話:「你可以請你的子session若沒有要我決定的事情不要一直傳手機推播通知給我嗎？超煩，而且要我決定的事情難道不是應該由你統一發送通知給我嗎？為何是讓你子session 這樣亂發？root cause?」):
- 根因:規則沒分「使用者直接對話的」與「協調者派出去的」;派出去的都開在這個 repo、都載入同一條,每一台每一輪都推。
- 派出去的工作階段與子代理一律不推、寫信給協調者,由協調者統一通知。
- 被背景工作、別台訊息、CI 事件或排程叫醒的回合,只有要使用者決定、要使用者動手、或使用者在等的結果好了才推【AI 推導】。
- 不整條刪:2026-09-11 使用者也說過「我又沒收到推播了,你他媽到底何時才能永遠解決這個問題?」。

**How to apply**:
- 該推時 message ≤ 200 char
- 收到 「Not sent — terminal has focus」 回應 = harness suppression,正常,不是失敗
- **機器怎麼判**(`stop_self_audit.sh` 推播閘;判準細節寫在那支 hook):本回合有沒有真的呼叫 = 看有沒有 `PushNotification` 的 tool_use。子代理(hook 輸入的 agent_id)與派出去的工作階段(第一則訊息是別的代理送的、開工作階段的工具帶進來的、有派工單那一行,或它指到的派工檔有那一行;判法在 `scripts/run-provider-hook.mjs`)不要求,真的呼叫由 `check_session_message_route.sh` 擋。能力看工具清單:只有清單明寫移除、或呼叫後平台回「No such tool available」才不要求,清單只是沒提到 → 照 provider 宣告(有宣告就要呼叫)。同一段回覆最多擋 3 次、第 4 次降為提醒。補過的三個洞與 user 原話 → `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
- **同一段回覆不准送兩次(2026-12-05,user:「你為何現在都要同樣的回覆傳給我兩次？root cause?」)**:根因 = 先寫完整段回覆 → 呼叫 PushNotification → 工具回來後把同一段當最後回覆再寫一次(Stop hook 擋下後整段重送是同族)。做法的正本見檔尾「規則正本」。

**User verbatim 2026-05-17**:「通知都先強制推,等到我覺得不好用再調整」

**規則正本**:誰推、什麼時候推住 `packages/design-system/ds-canonical/adapters/claude-root-instructions.md`「推播」那段(每次載入),派出去的不推住 `packages/design-system/ds-canonical/rules/work-process.md`「派工單」;漏推由 `stop_self_audit.sh` 的 Mechanism 6 擋。推播的先後與不重送住 `packages/design-system/ds-canonical/skills/propose-options/SKILL.md`「一題只答一次」第 4 點。本檔是 user 偏好與閘的判準說明。
