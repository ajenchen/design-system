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
} from "../../../lib/data-table-content-metrics.mjs";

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
// (1b) 送幀缺口 = 畫面在捲動、卻沒被擷取到的時間(lib captureMotionGaps;2026-12-18 BL-709 ②),不是兩張擷取幀之間的牆鐘時間。
// 兩面對照:同一條捲動軌跡(4500px/s、60Hz 擷取,一格 75px),(甲)兩段手勢之間量具在等主執行緒清完、沒有輸入、畫面不動 120ms →
// 擷取有效;(乙)連續捲動中掉了 120ms 的幀 → 照舊無效;(丙)停頓 60ms 緊接著掉幀 110ms → 無效(掉幀那一段沒有被停頓洗掉)。
// 門檻一格不動(dpr1 100 / dpr2 130)。
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「連續捲動中真的掉幀(位置在缺口兩端跳一大段)等效時間 = 掉幀時間,照舊作廢。」 sha:2e59f7f351ca
{
  const STEP_MS = 1000 / 60, STEP_PX = 75
  // 連續 n 格:時間每格 +STEP_MS、位置每格 +STEP_PX
  const run = (t0, y0, n) => Array.from({ length: n }, (_, i) => ({ timestampMs: t0 + i * STEP_MS, scrollY: y0 + i * STEP_PX }))
  const cover = (samples) => { const last = samples.at(-1); return assessContentCoverage(samples, { inputStart: 0, inputEnd: last.timestampMs, inputDistance: last.scrollY, finalY: last.scrollY, dpr: 1 }) }
  // (甲)第一段 12 格 → 停 120ms(畫面停在第一段最後的位置)→ 第二段從下一格接著捲
  const seg1 = run(0, 0, 12)
  const pauseEnd = seg1.at(-1).timestampMs + 120
  const paused = [...seg1, ...run(pauseEnd, seg1.at(-1).scrollY + STEP_PX, 12)]
  const a = cover(paused)
  assert.equal(a.valid, true, `(甲)兩段手勢之間輸入停 120ms、畫面沒在捲 → 擷取有效(得 ${JSON.stringify(a.reasons)})`)
  assert.ok(a.maxActiveWallGapMs >= 120 && a.maxActiveGapMs < 2.5 * STEP_MS, `(甲)牆鐘最長 ${a.maxActiveWallGapMs}ms 照實記下,進判定的是等效缺幀時間 ${a.maxActiveGapMs}ms(約一個幀距)`)
  // (甲2)停頓結束後第一張幀還沒有位移(先到的是內容補畫的那一幀)→ 位移 0 → 等效 0
  const pausedNoJump = [...seg1, { timestampMs: pauseEnd, scrollY: seg1.at(-1).scrollY }, ...run(pauseEnd + STEP_MS, seg1.at(-1).scrollY + STEP_PX, 12)]
  assert.equal(cover(pausedNoJump).valid, true, "(甲2)缺口兩端位置相同 → 沒有東西可擷取 → 有效")
  // (乙)同一條連續軌跡 24 格,中間掉 7 格(= 8 個幀距 133ms 沒有幀、位置跳 600px)
  const continuous = run(0, 0, 24)
  const starved = continuous.filter((_, i) => i < 8 || i > 14)
  const b = cover(starved)
  assert.equal(b.valid, false, "(乙)連續捲動中掉幀 133ms → 無效")
  assert.ok(b.reasons.includes("active PNG gap exceeds 100 ms") && Math.abs(b.maxActiveGapMs - 8 * STEP_MS) < 1, `(乙)等效缺幀時間 = 掉幀的牆鐘時間(得 ${b.maxActiveGapMs})`)
  // (丙)停 60ms 之後恢復輸入,但恢復後又掉了 110ms 的幀(位置一次跳 7 格 525px)
  const mixed = [...seg1, ...run(seg1.at(-1).timestampMs + 60 + 110, seg1.at(-1).scrollY + 7 * STEP_PX, 12)]
  const c = cover(mixed)
  assert.equal(c.valid, false, `(丙)停頓 + 掉幀:掉幀那一段照算(等效 ${Math.round(c.maxActiveGapMs)}ms)→ 無效`)
  // 兩面的另一面:把算法換回牆鐘(舊定義),(甲)就會被判無效 —— 這條對照組擋的就是它
  assert.ok(a.maxActiveWallGapMs > captureGapLimitMs(1, {}), "舊定義(牆鐘)下(甲)超過門檻 = 這次要修的誤判")
  // 真實數字(本機 CPU 降速 2 倍、--peak=4500 --profile=bursts,單一捲動盒結構三次作廢的嘗試):牆鐘最長 107 / 118 / 105ms,
  // 那個缺口兩端解碼出來的位置差都是 0px → 等效 0;整次嘗試等效最長 36 / 18 / 34ms(每列:缺口牆鐘 ms、兩端位移 px、前後速率 px/s)
  for (const [wallMs, jumpPx, rate] of [[107, 0, 932], [118, 0, 2603], [105, 0, 1682]]) {
    const g = captureMotionGaps([{ timestampMs: 0, scrollY: 0 }, { timestampMs: 16, scrollY: (rate / 1000) * 16 }, { timestampMs: 16 + wallMs, scrollY: (rate / 1000) * 16 + jumpPx }, { timestampMs: 32 + wallMs, scrollY: (rate / 1000) * 32 + jumpPx }], { inputStart: 0, inputEnd: 32 + wallMs, finalY: (rate / 1000) * 32 + jumpPx })
    assert.ok(g.maxWallGapMs === wallMs && g.maxMotionGapMs <= 17, `牆鐘 ${wallMs}ms、位移 ${jumpPx}px → 等效 ${g.maxMotionGapMs}ms`)
  }
  // 保守面:位移 > 0 而前後都量不到速率(孤立的一跳)→ 用牆鐘;終點位置讀不到 → 用牆鐘
  assert.equal(captureMotionGaps([{ timestampMs: 0, scrollY: 0 }, { timestampMs: 150, scrollY: 300 }], { inputStart: 0, inputEnd: 150, finalY: 300 }).maxMotionGapMs, 150)
  assert.equal(captureMotionGaps([{ timestampMs: 0, scrollY: 0 }, { timestampMs: 20, scrollY: 0 }], { inputStart: 0, inputEnd: 200, finalY: NaN }).maxMotionGapMs, 180)
  assert.equal(captureMotionGaps([], { inputStart: 0, inputEnd: 100, finalY: 0 }).maxMotionGapMs, null, "輸入期間一張幀都沒有 → null(呼叫端照舊判無效)")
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
