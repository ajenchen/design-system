# 產品取捨題要先寫「DS 查過」的語料實測(Mechanism 13 / ask-route.mjs;2026-12-16,0.1.0-beta.168 eng 包)

> 狀態:reference(登記在 `governance/planning/registry.json`)。`hooks/lib/ask-route.mjs` 的 `dsCheckProblem`(stop_self_audit.sh Mechanism 13)上線前的語料重算與重算腳本。
> 規則正本:`packages/design-system/ds-canonical/skills/propose-options/SKILL.md` Q0 Pass criteria 最後一條。待辦:BL-NEW-6(合回時取號)。
> 錨例(逐字稿 52112fe1,0.1.0-beta.168 協調者對話):第 4108 行「這題 product-ui-ux-decision(…)等你回覆」(對話框開著時 Toast 能不能點)、
> 第 6851 行「…使用端自己疊在遮罩上面的東西…要不要也能點?」—— 答案早在 `dialog.spec.md`「並存模式」遮罩那句(`:298`)與 `toast.spec.md`。
> user 2026-12-16 原話(逐字):「真的超級不懂你一直問我這個蠢問題的root cause是什麼，而且這是 bug 吧？」

## 一、量法

- 語料:本機主對話逐字稿 18 份(`~/.claude/projects/<project>/*.jsonl`)。每一段 assistant 文字裡出現產品取捨 scope id(ask-route 從 AGENTS.md 決策區塊
  算出的 `productScopes`,現在只有 `product-ui-ux-decision`)的,用 repo 裡**同一支** `draftProblems` 判一次(腳本直接 import,不另寫判定)。
- 「因 DS 查過新擋」= 這一段的問題全部是「沒寫 DS 查過 / 指不到」;另有別的問題(沒出處、scope 不在集合)的,舊版本來就擋。

## 二、結果(2026-12-16 重算)

| 項目 | 數 |
|---|---|
| 寫了產品取捨 scope 的回覆段 | 763 |
| 有一句因「DS 查過」被判問題 | 503 |
| 只因「DS 查過」才擋(新擋) | 416 |
| 本來就因別的問題擋 | 140(與上一列有重疊) |

- 錨例 52112fe1:4108、4398(同一句重送)、6841、6851 全中;Tests 171a、171b 守。同段補上 `DS 查過:<spec 檔>:<行>`(兩支真的規格)就放行:Test 171d。
- 新擋的 416 段:隨機抽 25 段,全是真的請 user 決定 / 核准(產品取捨題、「還在等你回」的提醒、「研究完再拿給你拍板」的預告、基準圖「可以改」)。
  語料早於這條規則,沒有一段寫過「DS 查過」,所以「新擋」= 規則要的行為本身,不是誤擋;代價是提醒與預告也要附同一行。
- 已知看不到:列出的規格行是不是真的沒有答案(要讀懂規格,AI 仍要做);規格以外的 DS 正本(token / pattern 的 README、memory)不收,只收 `*.spec.md`。

## 三、重算腳本(暫存區 3 天會清,原文收在這裡)

用法:`node dsask-scan.mjs <repo 根> ~/.claude/projects/<project>/*.jsonl`;第一行印總數,之後每行一段被判問題的回覆(檔:行)。

```js
// BL-NEW-6 語料重算:18 份逐字稿裡每一段寫了產品取捨 scope id 的回覆,跑 ask-route.mjs draftProblems,數因「DS 查過」新擋下的
// 用法:node dsask-scan.mjs <repo 根> <逐字稿.jsonl>...
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const [root, ...files] = process.argv.slice(2)
const { readAskRouteSsot, draftProblems } = await import(pathToFileURL(join(root, 'packages/design-system/ds-canonical/hooks/lib/ask-route.mjs')).href)
const ssot = readAskRouteSsot(root)
const isDs = (why) => /DS 查過/.test(why)
let texts = 0
const rows = []
for (const file of files) {
  readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
    let record
    try { record = JSON.parse(line) } catch { return }
    const content = record?.message?.role === 'assistant' ? record.message.content : null
    if (!Array.isArray(content)) return
    for (const block of content) {
      if (block?.type !== 'text' || !ssot.productScopes.some((scope) => block.text.includes(scope))) continue
      texts += 1
      const problems = draftProblems(block.text, ssot)
      const ds = problems.filter((p) => isDs(p.why))
      rows.push({ file: basename(file).slice(0, 8), line: index + 1, dsOnly: ds.length > 0 && ds.length === problems.length, ds: ds.length, other: problems.length - ds.length, first: (ds[0]?.sentence ?? '').slice(0, 90) })
    }
  })
}
const blockedByDs = rows.filter((r) => r.ds > 0)
console.log(JSON.stringify({ textsWithProductScope: texts, blockedByDsRule: blockedByDs.length, newlyBlocked: rows.filter((r) => r.dsOnly).length, alreadyBlockedOtherwise: rows.filter((r) => r.other > 0).length }))
for (const r of blockedByDs) console.log(`${r.file}:${r.line} ds=${r.ds} other=${r.other} ${r.first}`)
```
