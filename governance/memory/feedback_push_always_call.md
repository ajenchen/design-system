---
name: PushNotification capability-bound 推送偏好
description: User 2026-05-17 拍板「通知都先強制推,等到我覺得不好用再調整」。Provider 有宣告 PushNotification 能力時,每 substantive turn 結尾 call(主 session 的工具清單只是沒提到它,照 call);能力缺席或不可證 = nonblocking/unobserved,不得要求不存在的 tool。
type: feedback
originSessionId: a689a78e-f264-4c1f-b881-0859a7a12135
---
**Rule**:每個有意義 turn 結尾(完成 fix / 跑 audit / 報告 milestone / 等 user 決策)**必 call** `PushNotification`。只有 registry／adapter 沒宣告、runtime 不提供、或證明不了有沒有(怎麼算 → 下面「機器怎麼判」)才不 call、不 warn、不 block,receipt 記 `notification: unobserved-capability`,正常完成 turn。

**Why**:User 在 iPhone 用 Claude Code Remote Control,要 desktop 工作完成的即時通知。有 capability 時 tool 本身的「terminal has focus → Not sent」是 harness 層級判斷,**不是 AI 該自己 suppress**；但 provider-neutral workflow 不能假設每個 agent/runtime 都有同名 tool。

**How to apply**:
- 有能力時，任何 substantive turn(commit / audit / fix / propose / 等決策)結尾 call PushNotification,message ≤ 200 char
- 純 verify / 短狀態 turn也可 call(user 拍板「強制推,不好用再調整」)
- 收到 「Not sent — terminal has focus」 回應 = harness suppression,正常,不是失敗
- **機器怎麼判**(`stop_self_audit.sh` 推播閘;判準細節寫在那支 hook):本回合有沒有真的呼叫 = 看有沒有 `PushNotification` 的 tool_use。能力看**這一個 agent 自己的工具清單**:子代理清單沒有就不要求;主 session 只有清單明寫移除、或呼叫後平台回「No such tool available」才不要求,清單只是沒提到 → 照 provider 宣告(有宣告就要呼叫)。同一段回覆最多擋 3 次、第 4 次降為提醒。補過的三個洞與 user 原話 → `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
- **同一段回覆不准送兩次(2026-12-05,user:「你為何現在都要同樣的回覆傳給我兩次？root cause?」)**:根因 = 先寫完整段回覆 → 呼叫 PushNotification → 工具回來後把同一段當最後回覆再寫一次(Stop hook 擋下後整段重送是同族)。做法的正本 → `packages/design-system/ds-canonical/skills/propose-options/SKILL.md`「一題只答一次」第 4 點(每次對話都載入的那一句住 `packages/design-system/ds-canonical/adapters/claude-root-instructions.md`「推播」那段)。
- User 之後若說「太擾」/「別推這個」 → 該 retract 本 rule

**User verbatim 2026-05-17**:「通知都先強制推,等到我覺得不好用再調整」

**規則正本**:要不要呼叫由 `stop_self_audit.sh` 的 Mechanism 6(推播)機械擋;推播的先後與不重送住 `packages/design-system/ds-canonical/skills/propose-options/SKILL.md`「一題只答一次」第 4 點(每次載入的短版住 `packages/design-system/ds-canonical/adapters/claude-root-instructions.md`「推播」那段)。本檔是 user 偏好與閘的判準說明。
