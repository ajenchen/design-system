#!/usr/bin/env node
// @implements infra/governance/release-workflow.json#steps.id=readback 「npm-exact-version-fresh-consumer」 sha:adbe21f60090
// 共用安裝驗證的入口(BL-514,0.1.0-beta.164):產品發版流程在 npm publish 之前跑這一行 ——
//
//   node scripts/verify-registry-install.mjs --candidate=<要發的 .tgz,逗號分隔> [--previous=<上一版 .tgz>]
//
// 本檔只轉呼叫 scripts/lib/registry-install-runner.mjs 的 runCli(參數、模式 × 回合、結束碼都住在那裡:0 綠 / 1 紅 / 2 儀器失效)。
// 設計系統自己的 CI 直接呼叫本體(ci.yml verify-fresh-consumer);產品的治理檢查 GOV-NPM-PUBLISH-001 認的是這一行。
import { runCli } from './lib/registry-install-runner.mjs'

runCli().then((code) => process.exit(code))
