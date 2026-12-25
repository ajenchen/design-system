#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { MAX_ATTEMPTS, controlTimeoutMs, extensionRoundPlan, attemptFits, deadlineMsFromEnv, controlRunOutcome, EXTENSION_COOLDOWN_MS, CONTROL_PEAK_PX_S, CONTROL_DPR, STALL_FRACTION, stallToleranceMs, OBSERVED_RUNNER_STALL_JUMPS_AT_3000 } from "../../../lib/scroll-perception-budget.mjs";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  analyzeContent,
  assessContentCoverage,
  captureGapLimitMs,
  captureMotionGaps,
  slowMachineVerdict,
  perceptionFailures,
  captureGapOnly,
  onlyLatencyOver,
  remeasureStep,
  latencyVerdict,
  LATENCY_SAMPLES,
} from "../../../lib/data-table-content-metrics.mjs";
import { captureLoss } from "../../../lib/cdp-trace-summary.mjs";

const arg = (key, fallback) =>
  process.argv.find((a) => a.startsWith(`--${key}=`))?.slice(key.length + 3) ??
  fallback;
const out = resolve(arg("out", "tmp/data-table-scroll-perception-controls"));
mkdirSync(out, { recursive: true });
const setup = { rowHeight: 40, rect: { y: 0, height: 80, width: 500 } };
const row = (index, shell = false) => ({
  index,
  shell,
  top: index * 40,
  bottom: index * 40 + 39,
  ink: shell ? 0 : 12,
});
const negative = analyzeContent(
  [
    { ts: 0, rows: [row(0), row(1)] },
    { ts: 0.02, rows: [row(0), row(1)] },
  ],
  setup,
  1000
);
assert.equal(negative.pixelLatencyMs.max, 0);
assert.equal(negative.pixelShellFrames, 0);
const delayed = analyzeContent(
  [
    { ts: 0, rows: [row(0), row(1, true)] },
    { ts: 0.16, rows: [row(0), row(1)] },
  ],
  setup,
  1000
);
assert.equal(delayed.pixelLatencyMs.max, 160);
assert.equal(delayed.shellAreaCssPxMs, 40 * 500 * 160);
const missing = analyzeContent(
  [
    { ts: 0, rows: [row(0)] },
    { ts: 0.08, rows: [row(0), row(1)] },
  ],
  setup,
  1000
);
assert.equal(missing.pixelLatencyMs.max, 80);
assert.equal(missing.pixelMissingFrames, 1);
// 邊緣列的解碼下限:露出 < 3px 的列不列入缺列判定(量出來的解碼下限,見 lib 內註解),
// 但只多讓那 2px —— 露出 3px 就必須抓得到。兩個方向各一個對照組,缺一就是把閘弄瞎。
{
  // 視窗上緣切到第 1 列只剩 2px(rect.y=0、捲到 y=78 → 第 1 列露 78..80):沒解到不算缺列
  const sliver = { rowHeight: 40, rect: { y: 0, height: 80, width: 500 } };
  const at78 = (index) => ({ index, shell: false, top: index * 40 - 78, bottom: index * 40 - 78 + 39, ink: 12 });
  const thin = analyzeContent([{ ts: 0, rows: [at78(2), at78(3)] }, { ts: 0.08, rows: [at78(2), at78(3)] }], sliver, 1000);
  assert.equal(thin.pixelMissingFrames, 0, "露出 2px 的邊緣列解不到條碼,不得算成缺列");
  // 同一組捲到 y=77 → 第 1 列露 3px:這時解不到就是真的沒畫,必須算缺列
  const at77 = (index) => ({ index, shell: false, top: index * 40 - 77, bottom: index * 40 - 77 + 39, ink: 12 });
  const thick = analyzeContent([{ ts: 0, rows: [at77(2), at77(3)] }, { ts: 0.08, rows: [at77(2), at77(3)] }], sliver, 1000);
  assert.equal(thick.pixelMissingFrames, 2, "露出 3px 的列缺席必須被抓到(門檻不得再往上放)");
}
const unresolved = analyzeContent(
  [{ ts: 0, rows: [row(0), row(1, true)] }],
  setup,
  1000
);
assert.equal(unresolved.unresolved.length, 1);
// 慢機器判準的對照組(4ec7eb19 讀回):掃過視窗沒來得及補齊的列 ≠ 靜止後沒補齊。
// 第三幀是輸入結束(100ms)後 400ms 的靜止畫面,捲到 scrollY 200(列 5 頂在 0)。
const at200 = (index, shell = false) => ({ ...row(index, shell), top: index * 40 - 200, bottom: index * 40 - 161 });
// 小 fixture 只有 2–3 幀,擷取覆蓋與滿列樣本本來就不足:這組對照只驗 settled 語意,其餘欄位由 slowBase 蓋過(spread 在後)
const slowBase = { pixelBlankFullFrames: 0, captureCoverageValid: true, wheelCoalesced: false, errors: [], finalY: 200, inputDistance: 200, pixelFullContentSamples: 10 };
const swept = analyzeContent(
  [
    { ts: 0, rows: [row(0), row(1, true)] },
    { ts: 0.05, rows: [row(0), row(1, true)] },
    { ts: 0.5, rows: [at200(5), at200(6)] },
  ],
  setup,
  100,
  { captureEnd: 1000 }
);
assert.equal(swept.unresolved.length, 1, "列 1 被捲走前一直是殼 → 仍列為掃過未補齊");
assert.equal(swept.unresolved[0].visibleFrames, 2);
assert.equal(swept.settled.valid, true);
assert.equal(swept.settled.incompleteRows, 0, "靜止畫面 13 列全滿 → 補齊");
assert.equal(slowMachineVerdict({ ...swept, ...slowBase }).ok, true, "慢機器:掃過未補齊不算,靜止後補齊即過");
const stuckShell = analyzeContent(
  [
    { ts: 0, rows: [row(0), row(1)] },
    { ts: 0.5, rows: [at200(5), at200(6, true)] },
  ],
  setup,
  100,
  { captureEnd: 1000 }
);
assert.equal(stuckShell.settled.shellRows.length, 1);
assert.deepEqual(slowMachineVerdict({ ...stuckShell, ...slowBase }).reasons, ["靜止後仍未補齊:殼 1 列 / 缺列 0"], "靜止後還是殼 → 慢機器判準必紅");
const stuckMissing = analyzeContent(
  [
    { ts: 0, rows: [row(0), row(1)] },
    { ts: 0.5, rows: [at200(5)] },
  ],
  setup,
  100,
  { captureEnd: 1000 }
);
assert.equal(stuckMissing.settled.missingRows.length, 1);
assert.equal(slowMachineVerdict({ ...stuckMissing, ...slowBase }).ok, false, "靜止後缺列 → 慢機器判準必紅");
const tooEarly = analyzeContent([{ ts: 0, rows: [row(0), row(1)] }, { ts: 0.2, rows: [at200(5), at200(6)] }], setup, 100, { captureEnd: 300 });
assert.equal(tooEarly.settled.valid, false, "擷取在輸入結束後 200ms 就停:最後一幀不能當靜止畫面");
const lateQuiet = analyzeContent([{ ts: 0, rows: [row(0), row(1)] }, { ts: 0.2, rows: [at200(5), at200(6)] }], setup, 100, { captureEnd: 1000 });
assert.equal(lateQuiet.settled.valid, true, "擷取跑到輸入結束後 900ms、之後沒再送幀 = 最後一幀就是靜止畫面");
assert.equal(lateQuiet.settled.captureAfterInputMs, 900);
assert.equal(slowMachineVerdict({ ...tooEarly, ...slowBase }).ok, false);
assert.equal(slowMachineVerdict({ ...swept, ...slowBase, pixelBlankFullFrames: 1 }).ok, false, "留白永遠紅");
const blank = analyzeContent(
  [{ ts: 0, rows: [{ ...row(0), ink: 0 }, row(1)] }],
  setup,
  1000
);
assert.equal(
  blank.pixelShellFrames,
  0,
  "Real-row markers do not imply painted cell content"
);
assert.equal(blank.pixelBlankFullFrames, 1);
assert.equal(blank.pixelBlankFullRows, 1);
const partialPadding = analyzeContent(
  [{ ts: 0, rows: [row(0), { ...row(1), bottom: 46, ink: 0 }] }],
  setup,
  1000
);
assert.equal(
  partialPadding.pixelBlankFullFrames,
  0,
  "Entering row padding is not missing text"
);
const allUnmapped = analyzeContent([{ ts: 0, rows: [] }], setup, 1000);
assert.equal(allUnmapped.unmappedFrames, 1);
assert.equal(allUnmapped.captureCoverageValid, false);
const afterInputShell = analyzeContent(
  [
    { ts: 0, rows: [row(0), row(1)] },
    { ts: 0.05, rows: [row(0), row(1, true)] },
    { ts: 0.08, rows: [row(0), row(1)] },
  ],
  setup,
  20
);
assert.equal(afterInputShell.pixelShellFrames, 0);
assert.ok(
  afterInputShell.shellAreaCssPxMs > 0,
  "A post-input shell remains a visible defect"
);
const coverageInput = {
  inputStart: 0,
  inputEnd: 1000,
  inputDistance: 1000,
  finalY: 1000,
};
const completeSamples = Array.from({ length: 21 }, (_, i) => ({
  timestampMs: i * 50,
  scrollY: i * 50,
}));
assert.equal(assessContentCoverage(completeSamples, coverageInput).valid, true);
// 亂序 7ms 的幀(runner 實測 83ea771f 第 62 幀)不是擷取壞了:排序後仍有效、亂序數記 1
const swapped = completeSamples.slice();
[swapped[10], swapped[11]] = [
  { ...swapped[11], timestampMs: swapped[11].timestampMs - 7 },
  { ...swapped[10], timestampMs: swapped[10].timestampMs + 7 },
];
{
  const r = assessContentCoverage(swapped, coverageInput);
  assert.equal(r.valid, true, "Frames delivered 7ms out of order must be sorted, not rejected");
  assert.equal(r.reorderedSamples, 1, "The reorder must be counted");
}
assert.equal(
  assessContentCoverage(
    completeSamples.map((s, i) => (i === 5 ? { ...s, scrollY: NaN } : s)),
    coverageInput
  ).valid,
  false,
  "A sample whose marker could not be decoded must still fail"
);
assert.equal(
  assessContentCoverage(
    completeSamples.map((s) => ({ ...s, scrollY: 0 })),
    coverageInput
  ).valid,
  false,
  "Stale PNGs plus a correct DOM offset must fail"
);
assert.equal(
  assessContentCoverage(
    completeSamples.map((s) => ({ ...s, timestampMs: s.timestampMs + 1100 })),
    coverageInput
  ).valid,
  false,
  "Settled-only PNGs must fail"
);
assert.equal(
  assessContentCoverage(
    completeSamples.filter((s) => s.timestampMs <= 300 || s.timestampMs >= 550),
    coverageInput
  ).valid,
  false,
  "A gap hiding active content must fail"
);
assert.equal(
  assessContentCoverage(completeSamples.slice(1), coverageInput).valid,
  false,
  "Missing the initial PNG offset must fail"
);
assert.equal(
  assessContentCoverage(completeSamples.slice(0, -1), coverageInput).valid,
  false,
  "Missing the final PNG offset must fail"
);
// 內容延遲超線時補量(BL-905,2026-12-25):只有 p95 / 單列最長沒過、列早就在頁面裡才補量;別的任何一項沒過都不補;湊滿 5 次、兩項各取中位、線不動。
{
  const good = { wheelCoalesced: false, stalled: false, pixelRows: 77, castFrames: 91, errors: [], finalY: 2590, inputDistance: 2590, unmappedFrames: 0, captureCoverageValid: true, captureCoverage: { reasons: [] },
    pixelFullContentSamples: 500, pixelBlankFullFrames: 0, pixelLatencyMs: { p95: 18, max: 69 }, latencyLimitMs: 34, pixelShellFrames: 0, shellAreaCssPxMs: 0, unresolved: [], domLatencyMs: { max: 0 }, settled: { valid: true, incompleteRows: 0 } };
  const at = (p95, max) => ({ ...good, pixelLatencyMs: { p95, max } });
  assert.deepEqual(perceptionFailures(good), []);
  // GitHub 上兩次真的紅:f57512bb3(單列最長)、efedf4f0c(p95)
  assert.deepEqual(perceptionFailures(at(18.4, 128.9)), ["row-max"]);
  assert.deepEqual(perceptionFailures(at(35, 67)), ["p95"]);
  assert.equal(onlyLatencyOver(at(18.4, 128.9)) && onlyLatencyOver(at(35, 67)) && onlyLatencyOver(at(60, 130)), true);
  assert.equal(onlyLatencyOver(good), false);
  const over = at(60, 130);
  assert.equal(onlyLatencyOver(over, { latencyAssert: false }), false, "不斷言延遲的那幾格本來就過,不補量");
  // 每一項各弄壞一次:都要被指名、都不補量;補量途中遇到也是當場紅
  for (const [name, bad] of [["coalesced", { wheelCoalesced: true }], ["samples", { pixelRows: 9 }], ["samples", { castFrames: 9 }], ["errors", { errors: ["x"] }], ["input", { finalY: 2000 }], ["input", { finalY: NaN }],
    ["unmapped", { unmappedFrames: 1 }], ["capture", { captureCoverageValid: false, captureCoverage: { reasons: ["final PNG offset missing"] } }], ["full-samples", { pixelFullContentSamples: 9 }], ["blank", { pixelBlankFullFrames: 1 }],
    ["shell", { pixelShellFrames: 1 }], ["shell", { shellAreaCssPxMs: 1 }], ["unresolved", { unresolved: [{}] }]]) {
    const x = { ...over, ...bad };
    assert.ok(perceptionFailures(x).includes(name), `${name} 要被指名`);
    assert.equal(onlyLatencyOver(x), false, `${name} 也沒過 → 不補量`);
    assert.equal(remeasureStep(x, 1).kind, "red", `補量途中 ${name} 沒過 → 當場紅`);
  }
  for (const dom of [{ max: 20 }, undefined]) {
    assert.equal(onlyLatencyOver({ ...over, domLatencyMs: dom }), false, "列本身晚進頁面、或量不到 → 不補量");
    assert.equal(remeasureStep({ ...over, domLatencyMs: dom }, 1).kind, "red");
  }
  assert.equal(remeasureStep(good, 0).kind, "count");
  assert.equal(remeasureStep(over, 1).kind, "count", "只有延遲超線 → 算數,交給中位");
  assert.equal(remeasureStep(good, 1).kind, "red", "判準全過、子程序卻不是 0(寫完結果才出錯)→ 紅");
  assert.equal(remeasureStep(good, null).kind, "red", "被砍掉也是紅");
  // 作廢的條件跟第一次同一份:只有送幀缺口那三種原因,與整窗跳轉
  const gap = { ...over, captureCoverageValid: false, captureCoverage: { reasons: ["active PNG gap exceeds 100 ms"] } };
  assert.equal(captureGapOnly(gap) && remeasureStep(gap, 1).kind, "void");
  const mixed = { ...gap, captureCoverage: { reasons: ["active PNG gap exceeds 100 ms", "final PNG offset missing"] } };
  assert.equal(captureGapOnly(mixed), false);
  assert.equal(remeasureStep(mixed, 1).kind, "red", "夾著別的原因 → 不作廢,紅");
  assert.equal(captureGapOnly({ ...gap, captureCoverage: { reasons: [] } }), false, "沒有原因不得當成送幀缺口");
  assert.equal(remeasureStep({ ...over, stalled: true }, 1).kind, "void");
  assert.equal(remeasureStep({ ...over, stalled: true, pixelBlankFullFrames: 1 }, 1).kind, "red", "整窗跳轉那次有留白 → 紅");
  assert.equal(remeasureStep({ ...over, stalled: true, settled: { valid: true, incompleteRows: 1, shellRows: [1], missingRows: [] } }, 1).kind, "red", "靜止後沒補齊 → 紅");
  // 中位
  assert.equal(latencyVerdict([at(18, 129), at(0, 60), at(17, 70), at(16, 60), at(15, 80)]).ok, true, "單次超線、中位在線內 → 過");
  assert.equal(latencyVerdict([at(18, 129), at(0, 110), at(17, 70), at(16, 60), at(15, 103)]).ok, false, "單列最長 5 次有 3 次超線 → 紅");
  assert.equal(latencyVerdict([at(35, 60), at(36, 60), at(40, 60), at(16, 60), at(15, 60)]).ok, false, "p95 5 次有 3 次超線 → 紅");
  assert.equal(latencyVerdict([at(60, 60), at(60, 60), at(0, 110), at(0, 110), at(0, 60)]).ok, true, "兩項各取各的中位");
  assert.equal(latencyVerdict([at(0, 60), at(0, 60), at(0, 60), at(0, 60)]).ok, false, "只湊到 4 次 → 紅");
  assert.equal(latencyVerdict(Array(5).fill(at(34, 102))).ok, true, "剛好在線上 → 過(線沒有放寬,也沒有收緊)");
  assert.equal(latencyVerdict([at(NaN, 60), at(NaN, 60), at(NaN, 60), at(0, 60), at(0, 60)]).ok, false, "量不到的數字不得當成過");
  // 慢的機器(9851986d8,p95 50 / 59 / 80 / 103 / 68):補量也救不了,照紅 —— 不得寫成已解決
  assert.equal(latencyVerdict([at(50, 87), at(59, 134), at(80, 142), at(103, 128), at(68, 114)]).ok, false);
  assert.equal(LATENCY_SAMPLES, 5);
}
// 冷卻後再一輪的預算判定(lib/scroll-perception-budget.mjs;A26)。數字取 CI 真實時間戳:
// ca46a310 dpr2 在 20:39:12 判 INSTRUMENT-FAIL,該步 20:35:07 開始、截止 = 開始 + 15 分 = 20:50:07;最慢一次 41 秒 → 估 30 + 5×41 + 15 = 250 秒,放得進。
// 41622d91 dpr1 在 20:23:30 判,該步 20:04:08 開始、截止 = 開始 + 19 分 = 20:23:08 → 已過截止,不得開(job 上限 25 分不能被延長輪撐破)。
{
  const at = (hms) => Date.parse(`2026-11-16T${hms}Z`);
  const dpr2 = extensionRoundPlan({ nowMs: at("20:39:12"), deadlineMs: at("20:35:07") + 15 * 60000, slowestAttemptMs: 41000, attempts: 5 });
  assert.deepEqual(dpr2, { go: true, why: "go", estMs: 250000 }, "dpr2 那一輪截止前放得進 → 冷卻後再一輪");
  const dpr1 = extensionRoundPlan({ nowMs: at("20:23:30"), deadlineMs: at("20:04:08") + 19 * 60000, slowestAttemptMs: 41000, attempts: 5 });
  assert.equal(dpr1.go, false, "dpr1 那一輪已過截止 → 不開");
  assert.equal(dpr1.why, "budget");
  // 邊界兩面:剛好放得進 / 多 1ms 就放不進
  assert.equal(extensionRoundPlan({ nowMs: 0, deadlineMs: 250000, slowestAttemptMs: 41000, attempts: 5 }).go, true);
  assert.equal(extensionRoundPlan({ nowMs: 1, deadlineMs: 250000, slowestAttemptMs: 41000, attempts: 5 }).go, false);
  // 不知道 = 不開:沒有截止、截止解不開、還沒有任何一次的時間(Math.max() = -Infinity)
  assert.equal(extensionRoundPlan({ nowMs: 0, deadlineMs: NaN, slowestAttemptMs: 41000 }).why, "no-deadline");
  assert.equal(extensionRoundPlan({ nowMs: 0, deadlineMs: 1e12, slowestAttemptMs: Math.max() }).why, "no-estimate");
  assert.ok(Number.isNaN(deadlineMsFromEnv("")) && Number.isNaN(deadlineMsFromEnv(null)) && Number.isNaN(deadlineMsFromEnv("abc")) && Number.isNaN(deadlineMsFromEnv("0")));
  assert.equal(deadlineMsFromEnv("1794860000"), 1794860000000, "截止以 epoch 秒給(ci.yml 用 date +%s 算)");
  // 輪中每一次重跑前的守衛:退避 + 最慢一次要放得進
  assert.equal(attemptFits({ nowMs: 0, deadlineMs: 50000, slowestAttemptMs: 41000, backoffMs: 9000 }), true);
  assert.equal(attemptFits({ nowMs: 0, deadlineMs: 50000, slowestAttemptMs: 41000, backoffMs: 9001 }), false);
  assert.equal(attemptFits({ nowMs: 0, deadlineMs: NaN, slowestAttemptMs: 1 }), false, "截止不明 → 延長輪不再重跑");
}
// BL-345(2026-12-08):對照組 exit 0 的兩種原因分開讀(lib/scroll-perception-budget.mjs controlRunOutcome)。
// fixture = 0.1.0-beta.161 第 23 輪 check run 146665980116 artifact 的 delayed/attempts.json(五次子行程都 exit 1;作廢原因依序 缺口 / 跳轉 / 缺口 / 跳轉 / 跳轉)
{
  const run146665980116 = [false, true, false, true, true].map((stalled, i) => ({ attempt: i + 1, exit: 1, stalled, captureCoverageValid: i === 1 }));
  assert.equal(controlRunOutcome({ mode: "on", status: 0, attempts: run146665980116 }), "slow-path", "最後一次整窗跳轉 → 閘走慢機器判準 = 對照組量不到,不是偵測器失效");
  assert.equal(controlRunOutcome({ mode: "on", status: 1, attempts: run146665980116 }), "red");
  assert.equal(controlRunOutcome({ mode: "on", status: 0, attempts: [{ attempt: 1, exit: 0, stalled: false, captureCoverageValid: true }] }), "detector-failed", "一般路徑 exit 0 = 偵測器失效");
  assert.equal(controlRunOutcome({ mode: "ink", status: 0, attempts: run146665980116 }), "detector-failed", "藏墨跡在慢機器判準下照樣紅(留白),exit 0 就是偵測器失效");
  assert.equal(controlRunOutcome({ mode: "on", status: 0, attempts: [] }), "detector-failed", "沒有嘗試紀錄 → 不得當成慢機器");
}
// BL-345(0.1.0-beta.162):對照組的擷取門檻與捲動速度。
// (1) 送幀缺口門檻依量到的 dpr(lib captureGapLimitMs):dpr2 = 130,與 dpr2 閘同一個數;值只住 lib,ci.yml 不再另設環境變數。
{
  assert.equal(captureGapLimitMs(1, {}), 100);
  assert.equal(captureGapLimitMs(2, {}), 130, "dpr2 的擷取門檻 = dpr2 閘的 130(對照組跑 dpr2,不得比它要證明的閘還嚴)");
  assert.equal(captureGapLimitMs(undefined, {}), 100, "量不到 dpr → 最嚴的 100");
  assert.equal(captureGapLimitMs(2, { DT_PERCEPTION_GAP_MS: "90" }), 90, "環境變數仍可覆寫(本機實驗)");
  // 同一串擷取:最長缺口 120ms(450 → 570)/ 150ms(450 → 600)。120 在 dpr2 有效、dpr1 無效、量不到 dpr 無效;150 兩種 dpr 都無效
  const without = (drop, add = []) => [...completeSamples.filter((x) => !drop.includes(x.timestampMs)), ...add];
  const gap120 = without([500, 550], [{ timestampMs: 570, scrollY: 570 }]);
  const gap150 = without([500, 550]);
  assert.equal(assessContentCoverage(gap120, { ...coverageInput, dpr: 2 }).valid, true, "dpr2:最長缺口 120ms ≤ 130 → 擷取有效");
  assert.equal(assessContentCoverage(gap120, { ...coverageInput, dpr: 1 }).valid, false, "dpr1:同一串 120ms > 100 → 無效");
  assert.equal(assessContentCoverage(gap120, coverageInput).valid, false, "沒給 dpr → 100 → 無效");
  assert.equal(assessContentCoverage(gap150, { ...coverageInput, dpr: 2 }).valid, false, "dpr2 也不是無限寬:150ms > 130 → 無效");
  // 呼叫端真的把量到的 dpr(setup.dpr)交給門檻:同一份沒有擷取的輸入,dpr2 的理由寫 130、沒有 dpr 寫 100(M37:那個值是誰算的一起測)
  assert.ok(analyzeContent([{ ts: 0, rows: [] }], { ...setup, dpr: 2 }, 1000).captureCoverage.reasons.includes("active PNG gap exceeds 130 ms"), "analyzeContent 要把 setup.dpr 交給 captureGapLimitMs");
  assert.ok(analyzeContent([{ ts: 0, rows: [] }], setup, 1000).captureCoverage.reasons.includes("active PNG gap exceeds 100 ms"));
  const ci = readFileSync(new URL("../../../../.github/workflows/ci.yml", import.meta.url), "utf8");
  assert.ok(!/^\s*DT_PERCEPTION_GAP_MS:/m.test(ci), "ci.yml 不得再設 DT_PERCEPTION_GAP_MS:dpr2 的 130 只住 lib captureGapLimitMs,兩處各寫一份會漂移(對照組就是這樣拿到 100 的)");
}
// (1b) 送幀缺口 = 畫面有動、卻沒被擷取到的那一段時間(lib captureMotionGaps;BL-709 ②,2026-12-19 收緊),不是所有兩張擷取幀之間的牆鐘時間。
// 唯一能不算的情況:缺口兩端解碼出來的位置完全相同(畫面沒動,沒有東西可擷取)。有任何位移 → 照牆鐘(中間動了多久從兩端看不出來)。
// 門檻一格不動(dpr1 100 / dpr2 130)。兩面對照分兩層:
//   放行面:(甲)兩段手勢之間量具在等主執行緒清完,等待結束時先到的是同位置的補畫幀 → 有效;舊定義(一律牆鐘)會把它作廢。
//   擋下面:(甲2)(乙)(丙)(丁)(戊)(己)都是「畫面有動卻沒有幀」→ 無效;其中(丁)(戊)(己)各自是某一種寬鬆算法會放過的形狀,
//           每一案同時斷言那種寬鬆算法「會判有效」—— 證明這幾案真的分得出來,lib 被改回任何一種都會紅。
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「連續捲動中真的掉幀(缺口兩端位置不同)照牆鐘時間算,照舊作廢。」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「不用位移除以前後的速率去換算時間,也不留位移容許值。」
{
  const STEP_MS = 1000 / 60, STEP_PX = 75, LIMIT = captureGapLimitMs(1, {})
  // 連續 n 格:時間每格 +STEP_MS、位置每格 +STEP_PX
  const run = (t0, y0, n) => Array.from({ length: n }, (_, i) => ({ timestampMs: t0 + i * STEP_MS, scrollY: y0 + i * STEP_PX }))
  const ctxOf = (samples) => { const last = samples.at(-1); return { inputStart: 0, inputEnd: last.timestampMs, finalY: last.scrollY } }
  const cover = (samples) => { const c = ctxOf(samples); return assessContentCoverage(samples, { ...c, inputDistance: c.finalY, dpr: 1 }) }
  // 對照用的寬鬆算法(都不是 lib 的算法;只拿來證明下面的案例分得出它們)。sides = 缺口前、後各最多兩個幀距的速率(px/ms)
  const looseMax = (samples, rule) => {
    const { inputStart, inputEnd, finalY } = ctxOf(samples)
    const pts = [{ timestampMs: inputStart, scrollY: 0, virtual: true }, ...samples, { timestampMs: inputEnd, scrollY: finalY, virtual: true }]
    const rateFrom = (i, dir) => { let p = pts[i], q = p; for (let k = 1; k <= 2; k++) { const n = pts[i + dir * k]; if (!n || n.virtual || p.virtual) break; q = n } const dt = Math.abs(q.timestampMs - p.timestampMs); return dt > 0 ? Math.abs(q.scrollY - p.scrollY) / dt : 0 }
    let max = 0
    for (let i = 1; i < pts.length; i++) {
      const wallMs = pts[i].timestampMs - pts[i - 1].timestampMs, jumpPx = Math.abs(pts[i].scrollY - pts[i - 1].scrollY)
      max = Math.max(max, rule({ wallMs, jumpPx, before: rateFrom(i - 1, -1), after: rateFrom(i, 1) }))
    }
    return max
  }
  const byRate = (pick) => ({ wallMs, jumpPx, before, after }) => { const sides = [before, after].filter((r) => r > 0); return jumpPx === 0 ? 0 : sides.length ? Math.min(wallMs, jumpPx / pick(sides)) : wallMs }
  const LOOSE = {
    "兩側速率取平均(2026-12-18 那一版)": byRate((s) => s.reduce((x, y) => x + y, 0) / s.length),
    "兩側取較快的": byRate((s) => Math.max(...s)),
    "只看缺口後的速率": ({ wallMs, jumpPx, after }) => (jumpPx === 0 ? 0 : after > 0 ? Math.min(wallMs, jumpPx / after) : wallMs),
    "位移 ≤ 8px 當沒動": ({ wallMs, jumpPx }) => (jumpPx <= 8 ? 0 : wallMs),
  }
  // 由速度曲線(px/ms 對時間 ms)生成 60Hz 的擷取幀;位置取整(解碼出來的是整數像素)
  const fromVelocity = (v, durationMs) => { const out = []; let y = 0; for (let k = 0; k * STEP_MS <= durationMs; k++) { const t = k * STEP_MS; if (k > 0) y += v(t - STEP_MS / 2) * STEP_MS; out.push({ timestampMs: t, scrollY: Math.round(y) }) } return out }
  const dropFrames = (samples, t0, t1) => samples.filter((s) => s.timestampMs < t0 || s.timestampMs > t1)
  // 這一案裡畫面真的在動的時間(被拿掉的那幾格之間,相鄰兩格位置不同才算)—— 案例自己證明「這是真掉幀」,不靠算法的輸出
  const movingMs = (samples, t0, t1) => { let ms = 0; for (let i = 1; i < samples.length; i++) { const a = samples[i - 1], b = samples[i]; if (b.scrollY !== a.scrollY) ms += Math.max(0, Math.min(b.timestampMs, t1) - Math.max(a.timestampMs, t0)) } return ms }

  // (甲)第一段 12 格 → 等 120ms(畫面停在第一段最後的位置)→ 等待結束時先到一張同位置的幀(內容補畫)→ 第二段接著捲
  const seg1 = run(0, 0, 12)
  const pauseEnd = seg1.at(-1).timestampMs + 120
  const paused = [...seg1, { timestampMs: pauseEnd, scrollY: seg1.at(-1).scrollY }, ...run(pauseEnd + STEP_MS, seg1.at(-1).scrollY + STEP_PX, 12)]
  const a = cover(paused)
  assert.equal(a.valid, true, `(甲)兩段手勢之間等 120ms、缺口兩端位置相同 → 擷取有效(得 ${JSON.stringify(a.reasons)})`)
  assert.ok(a.maxActiveWallGapMs >= 120 && a.maxActiveGapMs <= STEP_MS + 0.01, `(甲)牆鐘最長 ${a.maxActiveWallGapMs}ms 照實記下,進判定的是有位移的那幾段裡最長的 ${a.maxActiveGapMs}ms(一個幀距)`)
  // 兩面的另一面:舊定義(一律牆鐘)下(甲)超過門檻 = BL-709 要修的誤判
  assert.ok(a.maxActiveWallGapMs > LIMIT, "舊定義(牆鐘)下(甲)超過門檻 = 這次要修的誤判")
  // (甲2)同樣等 120ms,但等待結束後第一張幀已經帶位移(哪怕只有一格)→ 分不出是等待還是掉幀 → 照牆鐘 → 無效(閘會重試)
  const pausedJump = [...seg1, ...run(pauseEnd, seg1.at(-1).scrollY + STEP_PX, 12)]
  const a2 = cover(pausedJump)
  assert.equal(a2.valid, false, "(甲2)等待後第一張幀已帶位移 → 照牆鐘 → 無效")
  assert.ok(Math.abs(a2.maxActiveGapMs - 120) < 0.01 && a2.reasons.includes("active PNG gap exceeds 100 ms"), `(甲2)進判定的是那一段的牆鐘(得 ${a2.maxActiveGapMs})`)
  assert.ok(looseMax(pausedJump, LOOSE["兩側速率取平均(2026-12-18 那一版)"]) <= LIMIT, "(甲2)換算版會把它判有效(它分不出等待與掉幀)")
  // (乙)同一條等速軌跡 24 格,中間掉 7 格(= 8 個幀距 133ms 沒有幀、位置跳 600px)
  const continuous = run(0, 0, 24)
  const starved = continuous.filter((_, i) => i < 8 || i > 14)
  const b = cover(starved)
  assert.equal(b.valid, false, "(乙)連續捲動中掉幀 133ms → 無效")
  assert.ok(b.reasons.includes("active PNG gap exceeds 100 ms") && Math.abs(b.maxActiveGapMs - 8 * STEP_MS) < 1, `(乙)進判定的值 = 掉幀的牆鐘時間(得 ${b.maxActiveGapMs})`)
  // (丙)停 60ms 之後恢復輸入,但恢復後又掉了 110ms 的幀(位置一次跳 7 格 525px)
  const mixed = [...seg1, ...run(seg1.at(-1).timestampMs + 60 + 110, seg1.at(-1).scrollY + 7 * STEP_PX, 12)]
  const c = cover(mixed)
  assert.equal(c.valid, false, `(丙)停頓 + 掉幀:照牆鐘(${Math.round(c.maxActiveGapMs)}ms)→ 無效`)

  // (丁)減速曲線(慣性手勢):速度由 4.5px/ms 指數衰減(時間常數 60ms);掉幀蓋住由快到慢的那一段(100 → 250ms,150ms 沒有幀)。
  //     畫面在這 150ms 裡每一格都在動(真掉幀);缺口前還很快 → 位移 ÷ 速率算出來不到門檻。
  const decel = fromVelocity((t) => 4.5 * Math.exp(-t / 60), 600)
  const decelDropped = dropFrames(decel, 100, 250)
  const dGap = captureMotionGaps(decelDropped, ctxOf(decelDropped))
  assert.ok(movingMs(decel, 100, 250) > LIMIT, `(丁)案例本身:被拿掉的那段畫面真的在動 ${Math.round(movingMs(decel, 100, 250))}ms`)
  assert.ok(dGap.maxMotionGapMs > LIMIT, `(丁)減速段掉幀 → 照牆鐘 ${Math.round(dGap.maxMotionGapMs)}ms → 無效`)
  for (const name of ["兩側速率取平均(2026-12-18 那一版)", "兩側取較快的"]) assert.ok(looseMax(decelDropped, LOOSE[name]) <= LIMIT, `(丁)對照:「${name}」會把減速段掉幀判成有效(得 ${Math.round(looseMax(decelDropped, LOOSE[name]))}ms)`)

  // (戊)連發曲線:每段 250ms、速度是半個正弦(段頭段尾慢、中間 3px/ms),兩段之間不停;掉幀蓋住第一段的尾 + 第二段的頭(170 → 330ms,160ms 沒有幀)。
  //     缺口前後兩格都在段的中間、很快;缺口裡是慢的 → 位移小、牆鐘長。
  const burst = fromVelocity((t) => 3 * Math.abs(Math.sin((Math.PI * t) / 250)), 500)
  const burstDropped = dropFrames(burst, 170, 330)
  const eGap = captureMotionGaps(burstDropped, ctxOf(burstDropped))
  assert.ok(movingMs(burst, 170, 330) > LIMIT, `(戊)案例本身:被拿掉的那段畫面真的在動 ${Math.round(movingMs(burst, 170, 330))}ms`)
  assert.ok(eGap.maxMotionGapMs > LIMIT, `(戊)連發的段尾接段頭掉幀 → 照牆鐘 ${Math.round(eGap.maxMotionGapMs)}ms → 無效`)
  for (const name of ["兩側速率取平均(2026-12-18 那一版)", "兩側取較快的", "只看缺口後的速率"]) assert.ok(looseMax(burstDropped, LOOSE[name]) <= LIMIT, `(戊)對照:「${name}」會把連發段間的掉幀判成有效(得 ${Math.round(looseMax(burstDropped, LOOSE[name]))}ms)`)

  // (己)慢速尾段:先快(3px/ms 60ms)再掉到 0.05px/ms(每格不到 1px,但位置一直在變);掉幀蓋住尾段 140ms、兩端位置只差 7px。
  const tail = fromVelocity((t) => (t < 60 ? 3 : 0.05), 400)
  const tailDropped = dropFrames(tail, 120, 260)
  const fGap = captureMotionGaps(tailDropped, ctxOf(tailDropped))
  const tailJump = fGap.gaps.find((g) => g.wallMs > LIMIT)?.jumpPx
  assert.ok(tailJump > 0 && tailJump <= 8, `(己)案例本身:缺口兩端位置差 ${tailJump}px(不到 8px 但不是 0)`)
  assert.ok(fGap.maxMotionGapMs > LIMIT, `(己)慢速尾段掉幀 → 照牆鐘 ${Math.round(fGap.maxMotionGapMs)}ms → 無效`)
  assert.ok(looseMax(tailDropped, LOOSE["位移 ≤ 8px 當沒動"]) <= LIMIT, "(己)對照:「位移 ≤ 8px 當沒動」會把它判成有效")

  // 真實數字(本機 CPU 降速 2 倍、--peak=4500 --profile=bursts,單一捲動盒結構三次被舊定義作廢的嘗試):牆鐘最長 107 / 118 / 105ms,
  // 那個缺口兩端解碼出來的位置差都是 0px → 不算(每列:缺口牆鐘 ms、兩端位移 px、前後速率 px/s)
  for (const [wallMs, jumpPx, rate] of [[107, 0, 932], [118, 0, 2603], [105, 0, 1682]]) {
    const g = captureMotionGaps([{ timestampMs: 0, scrollY: 0 }, { timestampMs: 16, scrollY: (rate / 1000) * 16 }, { timestampMs: 16 + wallMs, scrollY: (rate / 1000) * 16 + jumpPx }, { timestampMs: 32 + wallMs, scrollY: (rate / 1000) * 32 + jumpPx }], { inputStart: 0, inputEnd: 32 + wallMs, finalY: (rate / 1000) * 32 + jumpPx })
    assert.ok(g.maxWallGapMs === wallMs && g.maxMotionGapMs <= 17, `牆鐘 ${wallMs}ms、位移 ${jumpPx}px → 進判定 ${g.maxMotionGapMs}ms`)
  }
  // 真實數字的另一面(同兩批 44 次嘗試裡被新算法作廢的 3 次):缺口牆鐘、兩端位移 —— 有位移就照牆鐘
  for (const [wallMs, jumpPx, limit] of [[100.4, 18, 100], [134, 76, 130], [133, 11, 130]]) {
    const g = captureMotionGaps([{ timestampMs: 0, scrollY: 0 }, { timestampMs: 16, scrollY: 40 }, { timestampMs: 16 + wallMs, scrollY: 40 + jumpPx }, { timestampMs: 32 + wallMs, scrollY: 80 + jumpPx }], { inputStart: 0, inputEnd: 32 + wallMs, finalY: 80 + jumpPx })
    assert.ok(g.maxMotionGapMs === wallMs && g.maxMotionGapMs > limit, `牆鐘 ${wallMs}ms、位移 ${jumpPx}px → 照牆鐘、超過 ${limit}`)
  }
  // 邊界:孤立的一跳 → 牆鐘;終點位置讀不到(NaN 不等於 0)→ 牆鐘;輸入期間一張幀都沒有 → null
  assert.equal(captureMotionGaps([{ timestampMs: 0, scrollY: 0 }, { timestampMs: 150, scrollY: 300 }], { inputStart: 0, inputEnd: 150, finalY: 300 }).maxMotionGapMs, 150)
  assert.equal(captureMotionGaps([{ timestampMs: 0, scrollY: 0 }, { timestampMs: 20, scrollY: 0 }], { inputStart: 0, inputEnd: 200, finalY: NaN }).maxMotionGapMs, 180)
  assert.equal(captureMotionGaps([{ timestampMs: 0, scrollY: 0 }, { timestampMs: 150, scrollY: 1 }], { inputStart: 0, inputEnd: 150, finalY: 1 }).maxMotionGapMs, 150, "位移 1px 也是有位移(不留容許值)")
  assert.equal(captureMotionGaps([], { inputStart: 0, inputEnd: 100, finalY: 0 }).maxMotionGapMs, null, "輸入期間一張幀都沒有 → null(呼叫端照舊判無效)")
}
// (1c) 有合成器端的擷取紀錄時,直接判「畫面更新了、擷取漏掉多久」(lib/cdp-trace-summary.mjs captureLoss,2026-12-22)。
//   放行面:畫面自己停住(中間一次更新都沒有)→ 沒有漏看 → 擷取有效,停多久另外記(maxActiveGapMs,產品數字)。
//   擋下面:更新了卻沒送到、被擷取器擋掉、停住之前最後一張剛好漏掉 → 無效。沒有擷取紀錄 → 照舊用兩張幀之間的時間。
{
  const LIMIT = captureGapLimitMs(1, {});
  // 一列 = 一次畫面更新:[合成器畫出, 擷取開始, 擷取完成, 送到這邊的時間](ms);後兩個是 null = 沒完成 / 沒送到,第二個是 null = 擷取器沒收
  const eventsOf = (rows) => rows.flatMap(([draw, begin, end], i) => [
    { name: "DrawFrame", cat: "disabled-by-default-devtools.timeline.frame", ph: "I", ts: draw * 1000, pid: 1, tid: 1 },
    ...(begin == null ? [] : [{ name: "Capture", cat: "gpu.capture", ph: "b", ts: begin * 1000, pid: 1, tid: 2, id2: { local: `0x${i}` } }]),
    ...(end == null ? [] : [{ name: "Capture", cat: "gpu.capture", ph: "e", ts: end * 1000, pid: 1, tid: 2, id2: { local: `0x${i}` } }]),
  ]);
  // 截圖時間戳有兩種意義(lib pairCasts,2026-12-23):第四格是「送到的那一刻」;另一種瀏覽器給的是「預計顯示的時刻」(擷取開始附近,跟擷取自己記的 timestamp_micros 差一個固定位移)。
  // 每一格兩種都算,答案必須一樣 —— 漏了什麼跟瀏覽器怎麼記時間無關。
  const lossOf = (rows, endMs = Math.max(...rows.map((r) => r[0]))) => {
    const window = { startUs: rows[0][0] * 1000, endUs: endMs * 1000 }, sent = rows.filter((r) => r[3] != null);
    const loss = captureLoss(eventsOf(rows), { castTsUs: sent.map((r) => r[3] * 1000), ...window });
    if (sent.length && sent.every((r) => r[1] != null)) {
      let i = 0; const begins = rows.filter((r) => r[1] != null && r[2] != null).map((r) => r[1] * 1000);
      const keyed = eventsOf(rows).map((e) => (e.name === "Capture" && e.ph === "e" ? { ...e, args: { timestamp_micros: begins[i++] - 700_000 } } : e));
      const display = captureLoss(keyed, { castTsUs: sent.map((r) => r[1] * 1000 - 1500), ...window });
      assert.deepEqual({ ...display, maxUnseenMs: Math.round(display.maxUnseenMs) }, { ...loss, maxUnseenMs: Math.round(loss.maxUnseenMs) }, "兩種時間戳判出來的漏看要一樣");
    }
    return loss;
  };
  const coverageOf = (rows, loss) => {
    const samples = rows.filter((r) => r[3] != null).map((r, i) => ({ timestampMs: r[3], scrollY: i * 75 })), last = samples.at(-1);
    return assessContentCoverage(samples, { inputStart: samples[0].timestampMs, inputEnd: last.timestampMs, inputDistance: last.scrollY, finalY: last.scrollY, dpr: 1, captureLoss: loss });
  };
  // (甲)本機真實紀錄(2026-12-22,單一捲動盒、4500 連發、機器負載 9,取其中 11 次更新):送到的兩張最長隔 250ms,那段時間畫面一次都沒更新
  const REAL = [[4034.1, 4035.8, 4067.5, 4067.6], [4070.0, 4070.4, 4089.7, 4090.0], [4092.0, 4094.8, 4117.6, 4118.5], [4284.6, 4285.0, 4310.1, 4310.2], [4319.4, 4319.7, 4342.9, 4343.0], [4349.0, 4349.4, 4374.7, 4387.5], [4611.3, 4611.8, 4637.4, 4637.7], [4770.4, 4770.8, 4796.6, 4796.7], [4818.0, 4818.4, 4845.3, 4845.9], [4940.0, 4941.8, 4962.9, 4963.0], [5026.9, 5027.4, 5049.5, 5049.6]];
  const real = lossOf(REAL), realCoverage = coverageOf(REAL, real);
  assert.deepEqual([real.basis, real.updates, real.droppedTs.length, real.maxUnseenMs], ["trace", REAL.length, 0, 0], "(甲)每一次更新都送到 → 沒有漏看");
  assert.ok(realCoverage.maxActiveGapMs > 2 * LIMIT && realCoverage.gapBasis === "trace", `(甲)畫面停住 ${Math.round(realCoverage.maxActiveGapMs)}ms 照實記下(產品數字)`);
  assert.equal(realCoverage.valid, true, `(甲)沒有漏看 → 擷取有效(得 ${JSON.stringify(realCoverage.reasons)})`);
  assert.equal(coverageOf(REAL, null).valid, false, "(甲)對照:沒有擷取紀錄時,同一串照兩張幀之間的時間判 → 無效(舊判準)");
  assert.equal(coverageOf(REAL, lossOf(REAL.map(([d, , , c]) => [d, null, null, c]))).valid, false, "追蹤裡一筆擷取都沒有 → no-data → 照舊判準,不當成沒有漏");
  // 每一格 16.7ms 更新一次,共 24 次
  const V = 1000 / 60, steady = Array.from({ length: 24 }, (_, i) => [i * V, i * V, i * V + 10, i * V + 11]);
  assert.equal(lossOf(steady).maxUnseenMs, 0, "一次都沒漏 → 0");
  for (const [name, drop] of [["(乙)擷取完成但沒送到", (r) => [r[0], r[1], r[2], null]], ["(丙)被擷取器擋掉、沒有擷取紀錄", (r) => [r[0], null, null, null]]]) {
    const rows = steady.map((r, i) => (i >= 8 && i <= 14 ? drop(r) : r)), loss = lossOf(rows);
    assert.ok(loss.droppedTs.length === 7 && Math.abs(loss.maxUnseenMs - 7 * V) < 0.1, `${name}:漏 7 次、從第一張漏掉的算到下一張送到的 = 117ms(得 ${loss.maxUnseenMs})`);
    const c = coverageOf(rows, loss);
    assert.ok(!c.valid && c.reasons.includes("active PNG gap exceeds 100 ms"), `${name} → 無效`);
    assert.equal(coverageOf(rows.map((r, i) => (i >= 8 && i <= 11 ? steady[i] : r)), lossOf(rows.map((r, i) => (i >= 8 && i <= 11 ? steady[i] : r)))).valid, true, `${name},但只漏 3 次(50ms ≤ 100)→ 有效`);
  }
  // (丁)畫面更新一次、剛好漏掉,接著停住 200ms:漏看的是整整 200ms(使用者那段時間看到的就是漏掉的那一張)→ 無效
  const frozenAfterDrop = [...steady.slice(0, 12), [200, 200, 210, null], ...Array.from({ length: 12 }, (_, i) => [400 + i * V, 400 + i * V, 410 + i * V, 411 + i * V])];
  assert.ok(Math.abs(lossOf(frozenAfterDrop).maxUnseenMs - 200) < 0.1 && !coverageOf(frozenAfterDrop, lossOf(frozenAfterDrop)).valid, "(丁)停住之前最後一次更新漏掉 → 漏看 200ms → 無效");
  // (戊)追蹤結束時還沒完成的擷取、結尾一路漏到底 → 算到輸入結束
  const tailLost = steady.map((r, i) => (i >= 15 ? [r[0], r[1], null, null] : r));
  assert.ok(Math.abs(lossOf(tailLost).maxUnseenMs - 8 * V) < 0.1, `(戊)結尾漏到輸入結束(得 ${lossOf(tailLost).maxUnseenMs})`);
  // 畫面自己多久沒有更新(maxStillMs):漏掉的更新也是更新 —— 漏 7 張時兩張送到的幀隔 133ms,畫面其實每 16.7ms 都在動;(丁)真的停住 200ms 照算
  const dropped7 = lossOf(steady.map((r, i) => (i >= 8 && i <= 14 ? [r[0], r[1], r[2], null] : r)));
  assert.ok(Math.abs(dropped7.maxStillMs - V) < 0.1 && Math.abs(lossOf(frozenAfterDrop).maxStillMs - 200) < 0.1, `畫面多久沒更新:漏幀不算停住(得 ${dropped7.maxStillMs})、真的停住照算(得 ${lossOf(frozenAfterDrop).maxStillMs})`);
}
// (2) 捲動速度:停頓容忍度 = 視窗高 × STALL_FRACTION / 速度(lib stallToleranceMs)。視窗高 467px 取自 CI 那幾輪 summary 的 setup.rect.height。
// 對照組的速度下,CI 量到的最大停頓(八次整窗跳轉換算)要留 1.5 倍餘裕;3000px/s 時連最大停頓本身都容不下(兩面:把 CONTROL_PEAK_PX_S 改回 3000 這格紅)。
{
  const viewportHeightPx = 467;
  const worstStallMs = Math.max(...OBSERVED_RUNNER_STALL_JUMPS_AT_3000) / 3000 * 1000;
  assert.ok(stallToleranceMs({ peakPxS: 3000, viewportHeightPx }) < worstStallMs, "對照組:3000px/s 容不下 runner 量到的停頓(重現 pkg/b162 那三輪)");
  assert.ok(
    stallToleranceMs({ peakPxS: CONTROL_PEAK_PX_S, viewportHeightPx }) >= 1.5 * worstStallMs,
    `對照組速度 ${CONTROL_PEAK_PX_S}px/s 的停頓容忍度 ${Math.round(stallToleranceMs({ peakPxS: CONTROL_PEAK_PX_S, viewportHeightPx }))}ms 不到 runner 最大停頓 ${Math.round(worstStallMs)}ms 的 1.5 倍`
  );
}
// (3) 重播 CI 那三輪對照組(--sabotage=on)每一次的形狀(attempts.json:最長送幀缺口、單一 scroll 事件最大跳距;都在 3000px/s dpr2):
// 舊條件(3000px/s、門檻 100)五次全部作廢 = 重現當時的紅;新條件(CONTROL_PEAK_PX_S、captureGapLimitMs(CONTROL_DPR))每一輪都有一次有效、
// 沒停頓的擷取 —— 那一次就照一般判準量(弄壞的 160ms 殼在一般判準下必紅)。跳距換到別的速度照「跳距 = 速度 × 間隔」等比例換算。
// 146665980116 只讀過作廢原因(ci-impl 報告):缺口那兩次沒停頓(跳距 < 350,記成 null)、跳轉那三次的缺口沒讀(記成 null = 當作缺口無效,保守)。
{
  const runs = {
    "0.1.0-beta.161 check run 146665980116": [[106, null], [null, 354], [164, null], [null, 391], [null, 356]],
    "pkg/b162 run 48532880287(311c70e8)": [[115, 278], [110, 280], [174, 366], [108, 252], [144, 365]],
    "pkg/b162 run 48554004740(b20d5032)": [[105, 303], [145, 378], [130, 367], [128, 385], [104, 282]],
  };
  const replay = (shape, { peakPxS, gapLimitMs, viewportHeightPx = 467 }) =>
    shape.some(([gap, jumpAt3000]) => gap != null && gap <= gapLimitMs && (jumpAt3000 ?? 0) * (peakPxS / 3000) < STALL_FRACTION * viewportHeightPx);
  for (const [name, shape] of Object.entries(runs)) {
    assert.equal(replay(shape, { peakPxS: 3000, gapLimitMs: 100 }), false, `重播 ${name}:舊條件應該五次全作廢(重現當時的紅)`);
    assert.equal(
      replay(shape, { peakPxS: CONTROL_PEAK_PX_S, gapLimitMs: captureGapLimitMs(CONTROL_DPR, {}) }),
      true,
      `重播 ${name}:對照組條件(${CONTROL_PEAK_PX_S}px/s、dpr${CONTROL_DPR} 門檻 ${captureGapLimitMs(CONTROL_DPR, {})}ms)下沒有一次有效又沒停頓的擷取 —— 對照組仍會量不到`
    );
  }
}
if (process.argv.includes("--unit-only")) {
  console.log(
    "PASS: content/shell/missing/unresolved/full-row ink/partial padding/PNG coverage controls"
  );
} else {
  // 逾時預算由**子行程自己宣告的重試次數**推導,不是一個魔術數字。
  //
  // 2026-09-21 根因(有證據,不是猜):main 上這支被 SIGTERM,而 artifact 裡的 runtime-ink.log 顯示
  // 子行程在**依設計重試**——「第 1 次作廢,重跑」/「第 2/5 次」/「第 3/5 次」,每次約 38 秒
  // (attempt 的 timeOrigin 相差 1789923748→786→824)。子行程的 MAX_ATTEMPTS 預設 5,
  // 最壞約 190 秒,而父行程寫死 120 秒 —— **父的預算比子宣告的預算還短**,
  // 於是只要 runner 吵到需要第 4 次重試就必然被殺,訊息還去怪 runner 負載。
  // 重試存在的理由就是容忍吵雜的共享 runner;砍掉它會換來一堆誤紅。
  //
  // 這**不是**「調大 timeout 掩蓋掛住」:真的掛住時子行程不會有 attempt 進度,
  // 下面的失敗訊息會讀回它的日誌,把「重試預算用完」與「卡死」分開講。
  // 常數只有一份:scripts/lib/scroll-perception-budget.mjs,父子共用。
  // 先前兩邊各寫一個 `?? 5`,「由子行程的重試次數推導」只存在於註解裡(2026-09-21 稽核抓到)。
  const CONTROL_MAX_ATTEMPTS = MAX_ATTEMPTS;
  const CONTROL_TIMEOUT_MS = controlTimeoutMs();

  // 對照組:手勢正快的時候 400ms 不回報「收到了」→ 瀏覽器停送幀、畫面照樣更新 → 擷取紀錄必須看得出漏了,而且判無效
  //(同一支閘平常那一面 = 沒有漏;每次只跑一次量測,不經父程序重試)。
  // 這一趟連瀏覽器端的擷取紀錄都沒收到(依據 wall)= 儀器沒看到,不是閘看不出漏了:換一趟重量,三趟都收不到就以儀器失效紅
  //(2026-12-23 PR CI 51420363557:紀錄整份沒收到,被讀成「閘看不出漏了」)。收到紀錄卻沒判無效 → 照紅,不重試。
  {
    const TRACE_TRIES = 3;
    for (let attempt = 1; ; attempt++) {
      const caseOut = join(out, attempt === 1 ? "dropped-frames" : `dropped-frames-${attempt}`);
      rmSync(join(caseOut, "attempt-1"), { recursive: true, force: true });
      const run = spawnSync(process.execPath, ["scripts/gates/browser/data-table-scroll-perception.mjs", `--static=${arg("static", process.env.DT_STATIC ?? "storybook-static")}`, `--out=${caseOut}`,
        `--peak=${CONTROL_PEAK_PX_S}`, "--dpr=1", "--capture-sabotage=hold-ack"], { encoding: "utf8", timeout: CONTROL_TIMEOUT_MS, env: { ...process.env, DT_PERCEPTION_ATTEMPT: "1", DT_PERCEPTION_DEADLINE_EPOCH: "" } });
      const log = join(out, attempt === 1 ? "runtime-dropped-frames.log" : `runtime-dropped-frames-${attempt}.log`);
      writeFileSync(log, `${run.stdout}${run.stderr}`);
      let summary = null;
      try { summary = JSON.parse(readFileSync(join(caseOut, "attempt-1", "summary.json"), "utf8")); } catch {}
      assert.ok(summary, `INSTRUMENT-FAIL:漏送幀的對照組沒有寫出 summary.json(exit ${run.status ?? run.signal}),日誌在 ${log}`);
      const cov = summary.captureCoverage;
      if (cov.gapBasis !== "trace") {
        assert.ok(attempt < TRACE_TRIES, `INSTRUMENT-FAIL:漏送幀的對照組 ${TRACE_TRIES} 趟都沒收到瀏覽器端的擷取紀錄(依據 ${cov.gapBasis}),沒量到;日誌在 ${log}`);
        console.log(`· 對照組(漏送幀)第 ${attempt} 趟沒收到瀏覽器端的擷取紀錄(依據 ${cov.gapBasis}),重量`);
        continue;
      }
      assert.ok(summary.captureLoss.dropped > 0 && cov.judgedGapMs > captureGapLimitMs(1, {}) && cov.valid === false,
        `故意漏送 400ms,閘必須看得出漏了並判這次擷取無效(得 依據 ${cov.gapBasis}、漏 ${summary.captureLoss?.dropped} 次、最長漏看 ${cov.judgedGapMs}ms、valid ${cov.valid})`);
      console.log(`✓ 對照組(漏送幀):漏 ${summary.captureLoss.dropped} 次、最長漏看 ${Math.round(cov.judgedGapMs)}ms → 擷取無效`);
      break;
    }
  }

  // 只有單列最長超線的那一種壞法(--sabotage=late:每 25 列有一列晚 200ms 才畫出來)→ 補量之後中位照紅;四次補量約多 35 秒
  {
    const lateOut = join(out, "late-row");
    const late = spawnSync(process.execPath, ["scripts/gates/browser/data-table-scroll-perception.mjs", `--static=${arg("static", process.env.DT_STATIC ?? "storybook-static")}`, `--out=${lateOut}`,
      `--peak=${CONTROL_PEAK_PX_S}`, "--dpr=1", "--sabotage=late", "--assert=on", "--latency-assert=on"], { encoding: "utf8", timeout: 3 * CONTROL_TIMEOUT_MS, env: { ...process.env, DT_PERCEPTION_DEADLINE_EPOCH: "" } });
    writeFileSync(join(out, "runtime-late.log"), `${late.stdout ?? ""}${late.stderr ?? ""}`);
    assert.equal(late.status, 1, `對照組(--sabotage=late)沒紅(exit ${late.status});日誌在 ${join(out, "runtime-late.log")}`);
    assert.match(late.stdout, /✗ 內容延遲補量.*單列最長 (?:\d+\/\d+、){4}\d+\/\d+ ——/, "要真的湊滿 5 次、每一次的數字都印出來,才算證明中位會紅");
    console.log(`PASS: 只有單列最長超線的壞法,補量後中位照紅 —— ${late.stdout.match(/單列最長 [\d/、]+ ——[^;]*/)[0]}`);
  }
  for (const mode of ["on", "ink"]) {
    const caseOut = join(out, mode === "on" ? "delayed" : "hidden-content");
    const attemptsOf = () => { try { return JSON.parse(readFileSync(join(caseOut, "attempts.json"), "utf8")).attempts ?? []; } catch { return []; } };
    const spawnControl = () => (rmSync(join(caseOut, "attempts.json"), { force: true }), spawnSync(
      process.execPath,
      [
        "scripts/gates/browser/data-table-scroll-perception.mjs",
        `--static=${arg(
          "static",
          process.env.DT_STATIC ?? "storybook-static"
        )}`,
        `--out=${caseOut}`,
        // 速度與 dpr 只住 lib/scroll-perception-budget.mjs(CONTROL_PEAK_PX_S / CONTROL_DPR;理由與 CI 數字在那裡)。
        // 沿革:4500 → 3000(2026-09-10,0913057c:4500 一次 100–200ms 的停頓就整窗跳轉)→ 1500(BL-345,0.1.0-beta.162:
        // 停頓判準是 3/4 視窗、3000 只容忍 ≈ 117ms 的停頓,runner 上量到 118–130ms,停頓的那幾次作廢、最後一次停頓就走慢機器判準量不到)。
        `--peak=${CONTROL_PEAK_PX_S}`,
        `--dpr=${CONTROL_DPR}`,
        `--sabotage=${mode}`,
        "--assert=on",
      ],
      // 對照組不延長(清掉截止):CONTROL_TIMEOUT_MS 只算一輪,延長輪會讓 #143 那種「父的逾時 < 子的最壞時間」復發
      { encoding: "utf8", timeout: CONTROL_TIMEOUT_MS, env: { ...process.env, DT_PERCEPTION_DEADLINE_EPOCH: "" } }
    ));
    let result = spawnControl();
    // BL-345(2026-12-08):閘因為最後一次整窗跳轉改走慢機器判準(設計上容許先出殼)而 exit 0 → 這一跑對「延遲內容」量不到,不是偵測器失效。
    // 冷卻後同一步重跑一次(判準一格不動,與 A26 冷卻後再一輪同一個冷卻);再走慢機器判準就紅成 INSTRUMENT-FAIL,不報偵測器失效。
    for (let rerun = 1; ; rerun++) {
      const finished = !(result.error || result.signal || result.status === null);
      const attempts = finished ? attemptsOf() : [];
      if (!finished || controlRunOutcome({ mode, status: result.status, attempts }) !== "slow-path") break;
      writeFileSync(join(out, `runtime-${mode}-slow-path-${rerun}.log`), result.stdout + result.stderr);
      const shape = attempts.map((a) => (a.stalled ? "跳轉" : a.captureCoverageValid === false ? "缺口" : "有效")).join(" / ");
      if (rerun >= 2)
        assert.fail(
          `INSTRUMENT-FAIL:對照組(--sabotage=${mode})連兩跑都走慢機器判準(這一跑 ${attempts.length} 次:${shape})—— 慢機器判準容許先出殼,` +
            `160ms 延遲內容在這台 runner 上量不到;不是偵測器失效。日誌在 ${join(out, `runtime-${mode}-slow-path-1.log`)} 與 -2.log`
        );
      console.log(
        `↷ 對照組(--sabotage=${mode})這一跑 ${attempts.length} 次全部作廢(${shape}),閘改走慢機器判準而 exit 0 —— 量不到,不是偵測器失效;` +
          `冷卻 ${EXTENSION_COOLDOWN_MS / 1000}s 後重跑一次(判準不變)`
      );
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, EXTENSION_COOLDOWN_MS);
      result = spawnControl();
    }
    writeFileSync(
      join(out, `runtime-${mode}.log`),
      result.stdout + result.stderr
    );
    // 先把「子行程根本沒跑完」跟「跑完但沒紅」分開報 —— 兩者的修法完全不同。
    // 2026-09-18 錨:CI 上這裡回 `status: null`,訊息卻是「Deliberate delay must make the normal gate exit 1」,
    // 看起來像偵測器壞了;其實是 spawnSync 的 120s timeout 到期把子行程 SIGTERM 掉(同一支子行程本機只跑 7 秒)。
    // 追了好一陣子才發現是逾時不是邏輯。訊息要自己講清楚。
    if (result.error || result.signal || result.status === null) {
      // 逾時時把子行程的日誌讀回來,**分辨「重試預算用完」與「真的卡死」** ——
      // 兩者的修法完全相反,而先前的訊息把兩者混成一句「查 runner 負載」。
      const partial = `${result.stdout ?? ""}${result.stderr ?? ""}`;
      const attemptsSeen = (partial.match(/次作廢,重跑/gu) ?? []).length;
      const progressed = attemptsSeen > 0;
      const why = result.signal
        ? `子行程被訊號 ${result.signal} 終止(spawnSync timeout=${CONTROL_TIMEOUT_MS}ms 到期,或 runner 把它殺了)`
        : `子行程沒有正常結束:${result.error?.message ?? "沒有 exit code"}`;
      const diagnosis = progressed
        ? `它**有在前進**:日誌裡看得到 ${attemptsSeen} 次「作廢,重跑」(子行程設計如此,MAX_ATTEMPTS=${CONTROL_MAX_ATTEMPTS})。` +
          `這代表 runner 吵到重試預算被吃完,不是卡死 —— 要嘛降低同 job 的競爭,要嘛檢討重試次數,` +
          `不要只把 timeout 再往上加。`
        : `它**完全沒有前進**:日誌裡一次「作廢,重跑」都沒有。這才是真的卡死,查子行程本身。`;
      assert.fail(
        `對照組(--sabotage=${mode})沒跑完,拿不到判定:${why}。${diagnosis}` +
          `本機同一支約 7-8 秒即 exit 1。完整輸出在 ${join(out, `runtime-${mode}.log`)}`
      );
    }
    assert.equal(
      result.status,
      1,
      `對照組(--sabotage=${mode})跑完了卻沒紅 —— 偵測器失效(exit ${result.status},期望 1)`
    );
    const data = JSON.parse(readFileSync(join(caseOut, "summary.json")));
    assert.ok(
      data.castFrames >= 10 && data.pixelRows >= 10,
      "Instrumentation must run"
    );
    assert.equal(
      data.errors.length,
      0,
      "A runtime crash is not a successful control"
    );
    // 擷取無效 = 這一跑量不到(儀器),不是偵測器失效、也不是對照組成功(A failed capture is not a successful control)。
    // 以 INSTRUMENT-FAIL 紅(M37:看不到不得放行,也不得指控被測物;ci-instrument-rerun 據此自動重跑一次),並逐次列出作廢原因。
    if (data.captureCoverageValid !== true) {
      const shape = attemptsOf()
        .map((a) => `第 ${a.attempt} 次 ${a.stalled ? `整窗跳轉 ${a.maxScrollEventJumpPx}px` : a.captureCoverageValid === false ? `送幀缺口 ${Math.round(a.maxActiveGapMs ?? NaN)}ms` : "有效"}`)
        .join(" / ");
      assert.fail(
        `INSTRUMENT-FAIL:對照組(--sabotage=${mode})最後一次擷取無效(${(data.captureCoverage?.reasons ?? []).join("; ") || "沒有原因"})—— ` +
          `A failed capture is not a successful control。量不到,不是偵測器失效;各次:${shape || "沒有 attempts.json"}。日誌在 ${join(out, `runtime-${mode}.log`)}`
      );
    }
    if (mode === "on")
      assert.ok(
        data.pixelShellFrames >= 3 && data.pixelLatencyMs.max >= 50,
        "Actual delayed PNG content must be detected"
      );
    else {
      assert.equal(
        data.pixelShellFrames,
        0,
        "Hidden content must retain the full-row marker"
      );
      assert.ok(
        data.pixelBlankFullFrames >= 3,
        "The PNG gate must detect missing real ink independently of the marker"
      );
    }
    console.log(
      "PASS: intentional content delay rejected by PNG gate",
      JSON.stringify({
        frames: data.pixelShellFrames,
        delay: data.pixelLatencyMs.max,
        mode,
        blankFullFrames: data.pixelBlankFullFrames,
      })
    );
  }
}
