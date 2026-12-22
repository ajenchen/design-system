#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: dpr2 感知那一步非 0 結束時，annotation 指名是哪一條指令，並原文帶出它自己印的 ✗ / FAIL / 診斷行與它寫出的量測值;
 *         它不是閘、不判定(判準只在 data-table-scroll-perception.mjs / data-table-handle-position.mjs),結束碼恆為 0。
 *   紅: 本身不會紅(那一步的結束碼由 ci.yml 的 EXIT trap 保住、照傳);讀不到紀錄或量測檔時照實印「讀不到 / 沒寫出量測」,
 *       不會把沒量到的那一條印得像有結果。本機以 ci.yml 原文 + 重播真實紀錄的替身驗過：送幀缺口 / INSTRUMENT-FAIL / 把手儀器失效各自指名、rc 照傳。
 *   綠: 那一步全過時 EXIT trap 不呼叫它(0 則 annotation);同一組輸入重跑印出逐字相同(只讀檔、不取樣、不看時間)。
 *
 * DataTable dpr2 感知那一步紅的時候，把「哪一條、量到什麼」印成 GitHub `::error` annotation(2026-12-04 ci3)。
 *
 * 為什麼有這支:CI run 47314015528 的「DataTable dpr2 perception gates」紅，讀得到的只有 annotation(exit 1),
 * 看不出是哪一條指令、是儀器紅(送幀缺口 / INSTRUMENT-FAIL)還是表格紅。ci.yml 那一步把每條指令的輸出另存一份、
 * 記下正在跑哪一條，結束碼非 0 時由 EXIT trap 呼叫這支。
 *
 * 只讀、只印、不判定：
 *   - 那一條紀錄裡的 ✗ / FAIL / 診斷行(最後 5 行,原文照抄);
 *   - 它寫出的 attempts.json 各次(exit、停頓、最大單步、擷取有效、最長送幀缺口)與 summary.json 最後一次的量測值
 *     (殼 / 留白 / 補齊 / 輸入距離 …,只列數值，判準仍只在 data-table-scroll-perception.mjs);
 *   - 把手閘則是 verdict.json 的摘要。
 * 結束碼恆為 0(它不是閘;步驟的結束碼由 trap 保住)。讀不到的檔照實說「沒寫出量測」。
 *
 * 用法:node scripts/gates/static/data-table-perception-annotate.mjs --name=<條目名> --out=<該條的 --out 目錄> --log=<該條的輸出紀錄>
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const name = arg('name') ?? '?'
const out = arg('out') ?? ''
const log = arg('log') ?? ''

// workflow command 的跳脫:資料段 % CR LF;屬性段(title)另外跳脫 : 與 ,
const data = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A').slice(0, 1500)
const prop = (s) => data(s).replace(/:/g, '%3A').replace(/,/g, '%2C')
const emit = (title, line) => console.log(`::error title=${prop(title)}::${data(line)}`)
const read = (f) => {
  try {
    return JSON.parse(readFileSync(join(out, f), 'utf8'))
  } catch {
    return null
  }
}
const ms = (v) => (Number.isFinite(v) ? `${Math.round(v)}ms` : '?')

let lines = []
try {
  lines = readFileSync(log, 'utf8').split('\n').filter((l) => /^(✗|FAIL|  診斷)/.test(l))
} catch {
  emit(`dpr2 ${name}`, `讀不到輸出紀錄 ${log}`)
}
for (const l of lines.slice(-5)) emit(`dpr2 ${name}`, l)

const attempts = read('attempts.json')
const summary = read('summary.json')
const verdict = read('verdict.json')
if (!attempts && !verdict) emit(`dpr2 ${name}`, `${out} 裡沒有 attempts.json / verdict.json(這一條沒寫出量測)`)
if (attempts)
  emit(
    `dpr2 ${name} 數值`,
    '各次:' +
      attempts.attempts
        .map((x) =>
          x.attempt === 'diag'
            ? `診斷趟(不計分)最長送幀缺口 ${ms(x.judgedGapMs ?? x.maxActiveGapMs)}`
            : x.summary
              ? `#${x.attempt} ${x.summary}`
              : `#${x.attempt} exit ${x.exit} 停頓 ${x.stalled} 最大單步 ${x.maxScrollEventJumpPx}px 擷取有效 ${x.captureCoverageValid} 最長送幀缺口 ${ms(x.judgedGapMs ?? x.maxActiveGapMs)} 最長沒有新畫面 ${ms(x.captureLoss?.maxStillMs ?? x.maxActiveGapMs)}`,
        )
        .join(' ; '),
  )
if (attempts && summary)
  emit(
    `dpr2 ${name} 數值`,
    `最後一次量到:殼 ${summary.pixelShellFrames} 幀 / 殼面積 ${summary.shellAreaCssPxMs} / 掃過未補齊 ${summary.unresolved?.length} 列 / ` +
      `滿列留白 ${summary.pixelBlankFullFrames} 幀 / 滿列樣本 ${summary.pixelFullContentSamples} / 解出列 ${summary.pixelRows} / ` +
      `擷取 ${summary.castFrames} 幀 有效 ${summary.captureCoverageValid}(${(summary.captureCoverage?.reasons ?? []).join('、')}) / ` +
      `捲到 ${summary.finalY} 要 ${summary.inputDistance} / 頁面錯誤 ${summary.errors?.length} / 靜止後未補齊 ${summary.settled?.incompleteRows}`,
  )
if (verdict) {
  const { pass, validRun, inputComplete, expectedDistance, actualDistance, covered, ghostFrames, framesAfterScroll } = verdict
  emit(`dpr2 ${name} 數值`, 'verdict:' + JSON.stringify({ pass, validRun, inputComplete, expectedDistance, actualDistance, covered, ghostFrames, framesAfterScroll }))
}
