#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「公開範例只能連到讀者可見的頁面或範例，改名、刪除或改為測試專用時一併更新所有連結。」 sha:98de739f1fe9
// @gate-contract
//   保證: 保留既有命令，連結判定統一交給 audit-linkto-integrity。
//   紅: --check 發現斷鏈或公開頁連到隱藏範例時 exit 1。
//   綠: 全部連結有效時 exit 0。
import './audit-linkto-integrity.mjs'
