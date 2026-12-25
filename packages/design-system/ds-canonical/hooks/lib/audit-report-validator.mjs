#!/usr/bin/env node
// Canonical static data operations used by check_audit_post_report_validator.sh.
// 清單或報告讀不到、壞了、欄位不對 → 原因寫 stderr、exit 3;呼叫端當成量具失效(exit 70)。
// 不退回寫死的數字、也不印空字串:過期的數字會算錯還差幾個維度,空字串會被讀成「一個都沒缺」。

import { readFileSync } from 'node:fs'

const [command, ...args] = process.argv.slice(2)

function exactArgs(count) {
  if (args.length !== count) process.exit(2)
  return args
}

function unreadable(error) {
  console.error(error?.message ?? String(error))
  process.exit(3)
}

function expectedDimensions() {
  const [matrixPath] = exactArgs(1)
  try {
    const matrix = JSON.parse(readFileSync(matrixPath, 'utf8'))
    if (!Number.isSafeInteger(matrix.expected_dims) || matrix.expected_dims < 1) {
      throw new Error('invalid expected_dims')
    }
    console.log(matrix.expected_dims)
  } catch (error) {
    unreadable(error)
  }
}

function missingJudgmentPrompts() {
  const [matrixPath, promptsPath] = exactArgs(2)
  try {
    const matrix = JSON.parse(readFileSync(matrixPath, 'utf8'))
    const judgment = Object.entries(matrix.coverage_by_dim)
      .filter(([, value]) => value.tier === 'PURE-JUDGMENT')
      .map(([key]) => +key)
    const prompts = readFileSync(promptsPath, 'utf8')
    const present = new Set(
      [...prompts.matchAll(/^##\s+(\d+)\./gm)].map((match) => +match[1]),
    )
    console.log(judgment.filter((dimension) => !present.has(dimension)).join(','))
  } catch (error) {
    unreadable(error)
  }
}

function pureJudgmentCount() {
  const [matrixPath] = exactArgs(1)
  try {
    const matrix = JSON.parse(readFileSync(matrixPath, 'utf8'))
    if (!matrix.coverage_by_dim || typeof matrix.coverage_by_dim !== 'object') {
      throw new Error('invalid coverage_by_dim')
    }
    console.log(
      Object.values(matrix.coverage_by_dim)
        .filter((value) => value.tier === 'PURE-JUDGMENT')
        .length,
    )
  } catch (error) {
    unreadable(error)
  }
}

function missingDecisionEvidence() {
  const [reportPath] = exactArgs(1)
  try {
    const text = readFileSync(reportPath, 'utf8')
    const marker = text.search(/待你拍板|拍板清單/)
    if (marker < 0) {
      console.log('')
      return
    }
    const lines = text.slice(marker).split('\n')
    const heading = /^\s*(?:\d+[.、)]|#{2,}\s*決策)/
    const blocks = []
    let current = null
    for (const line of lines) {
      if (heading.test(line)) {
        if (current !== null) blocks.push(current)
        current = line
      } else if (current !== null) {
        current += `\n${line}`
      }
    }
    if (current !== null) blocks.push(current)
    const requirements = [
      ['SSOT-check', (block) => /SSOT|既有拍板/.test(block)],
      ['世界級cite', (block) => /世界級|https?:\/\//.test(block)],
      ['design-fit', (block) => /設計語言|設計原則|design-fit/.test(block)],
    ]
    const missing = []
    blocks.forEach((block, index) => {
      const absent = requirements
        .filter(([, matches]) => !matches(block))
        .map(([name]) => name)
      if (absent.length) missing.push(`決策${index + 1} 缺[${absent.join('/')}]`)
    })
    console.log(missing.join(';'))
  } catch (error) {
    unreadable(error)
  }
}

if (command === 'expected-dimensions') expectedDimensions()
else if (command === 'missing-judgment-prompts') missingJudgmentPrompts()
else if (command === 'pure-judgment-count') pureJudgmentCount()
else if (command === 'missing-decision-evidence') missingDecisionEvidence()
else process.exit(2)
