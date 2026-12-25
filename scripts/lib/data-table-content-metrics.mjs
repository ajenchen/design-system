export function quantileSummary(values) {
  const a = values.slice().sort((x, y) => x - y);
  return {
    n: a.length,
    median: a[Math.floor(a.length * 0.5)] ?? null,
    p95: a[Math.min(a.length - 1, Math.ceil(a.length * 0.95) - 1)] ?? null,
    max: a.at(-1) ?? null,
  };
}

/**
 * 送幀缺口門檻(擷取有效性,不是表格的品質判定)依**這次量到的** dpr 決定(BL-345,0.1.0-beta.162):dpr1 100ms、dpr2 130ms;
 * `DT_PERCEPTION_GAP_MS` 仍可覆寫(本機實驗用)。130 的理由(dpr2 每張 PNG 是 dpr1 的四倍畫素,慢 runner 上編碼一慢就整排踩線)
 * 寫在 ci.yml「DataTable dpr2 perception gates」該步。
 * 原本 130 只是那一步的環境變數 —— 同樣跑 dpr2 的對照組(test-data-table-scroll-perception.mjs,另一個 job)拿到的是 dpr1 的 100,
 * 對照組的擷取判準比它要證明的那支閘還嚴:pkg/b162 連三輪紅(run 48532880287 / 48554004740 與 0.1.0-beta.161 的 check run 146665980116)
 * 的對照組各 5 次全部作廢,最長缺口 115/110/174/108/144、105/145/130/128/104、106/…/164ms —— 每一輪都有沒停頓、缺口 ≤ 130 的一次,
 * 照 dpr2 閘自己的門檻那一次就是有效擷取、偵測器照常紅。dpr 取 setup.dpr(頁面量到的 devicePixelRatio),量不到 → 100(最嚴)。
 */
export const CAPTURE_GAP_LIMIT_MS = { 1: 100, 2: 130 }
export function captureGapLimitMs(dpr, env = process.env) {
  const override = env.DT_PERCEPTION_GAP_MS
  if (override != null && override !== "") return Number(override)
  return Number(dpr) >= 2 ? CAPTURE_GAP_LIMIT_MS[2] : CAPTURE_GAP_LIMIT_MS[1]
}

/**
 * 送幀缺口怎麼算(2026-12-18,BL-709 ②;2026-12-19 收緊):缺口 = **畫面有動、卻沒被擷取到的那一段時間**,不是所有兩張擷取幀之間的牆鐘時間。
 *
 * 為什麼不是牆鐘:screencast 只在畫面有變化時送幀;而手勢輸入(CDP `Input.synthesizeScrollGesture`)每一段結束時,Chrome 要等
 * renderer 主執行緒把輸入處理完、出過一幀才回報完成(`SyntheticGestureController` 的 `WaitForInputProcessed`),量具才送下一段。
 * 這段等待沒有任何輸入、畫面不捲,自然沒有新幀 —— 舊算法把它整段算成「擷取缺口」。等待多長看主執行緒清得多快:
 * 單一捲動盒結構(捲動事件只記位置、重畫排在事件之後,要兩輪主執行緒幀才清完)比三容器結構(捲動事件裡同步重畫)長一倍,
 * 於是只有它踩到門檻(CI run 50282532561 五次 109–123ms;本機 CPU 降速 2 倍 bursts:三容器 53ms、單盒 95–118ms)。
 * 追蹤證據:最長缺口那段時間合成器的 `ScrollTree::ScrollBy` 是 0 筆、前一段的 GestureScrollEnd 之後 126ms 才有下一筆 MouseWheel
 * (governance/planning/2026-12-17-bl011-scroll-performance-evidence.md 第五輪 4-1)。
 *
 * 算法:相鄰兩個點(輸入起點、輸入期間每一張擷取幀、輸入終點)之間 ——
 *   位移 = 兩端捲動位置的差(幀的位置由畫面解碼;起點取輸入前最後一張幀的位置、沒有就 0;終點取 DOM 最後的位置);
 *   位移是 0 → 這一段不算(畫面沒動,沒有東西可擷取);位移不是 0、或終點位置讀不到 → 這一段的牆鐘時間。
 * 中間動了多久從兩端看不出來,所以取最長的可能(整段牆鐘),不做任何換算、不留位移容許值:
 *   - 第一版(2026-12-18)用「位移 ÷ 缺口前後的速率」換算時間。缺口蓋住慢的一段而前後比較快時(連發的段尾接段頭、慣性的減速段)
 *     換算出來比真的掉幀短:兩批真實紀錄上注入「畫面真的在動超過門檻卻沒有幀」各 16070 / 13076 個,17.9% / 18.1% 被判成擷取有效
 *     = 實質放寬,2026-12-19 規格核對抓到、撤掉(同一份證據檔 4-10)。
 *   - 位移容許值(例 ≤ 8px 當沒動):同兩批紀錄上容許 0px 與 8px 放行的嘗試一樣多(22 份裡 21 份、22 份裡 20 份),8px 多放過 2 個真掉幀,所以不留。
 * 代價:等待結束後第一張幀已經帶位移(等待期間主執行緒的工作沒有改變畫面,沒有同位置的那一張幀)的嘗試照舊作廢、由閘重試。
 * 門檻(captureGapLimitMs)一格不動。判定表與兩面對照:scripts/tests/gates/browser/test-data-table-scroll-perception.mjs (1b)。
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「送幀缺口 = **畫面有動、卻沒被擷取到的那一段時間**,不是所有兩張擷取幀之間的牆鐘時間。」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「相鄰兩個點(輸入起點、輸入期間每一張擷取幀、輸入終點)之間:兩端解碼出來的捲動位置完全相同 → 這一段不算缺口(畫面沒動,沒有東西可擷取);位置有任何差別 → 照這一段的牆鐘時間算(中間動了多久從兩端看不出來,取最長的可能);終點位置讀不到 → 照牆鐘時間。」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「判定用各段的最大值,門檻照下一句不動;牆鐘最長的那一段照舊記在每次嘗試的紀錄裡(`maxActiveWallGapMs`)。」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「不用位移除以前後的速率去換算時間,也不留位移容許值。」
 * 2026-12-22 起這一支只在拿不到合成器端的擷取紀錄時才是判準(見 assessContentCoverage 的 gapBasis);拿得到時它的結果是產品數字「捲動中最長多久沒有新畫面」。
 */
export function captureMotionGaps(samples, { inputStart, inputEnd, finalY }) {
  const sorted = [...samples].sort((a, b) => a.timestampMs - b.timestampMs)
  const active = sorted.filter((s) => s.timestampMs >= inputStart && s.timestampMs <= inputEnd)
  if (!active.length) return { gaps: [], maxMotionGapMs: null, maxWallGapMs: null, longest: null }
  const before = sorted.filter((s) => s.timestampMs < inputStart).at(-1)
  const pts = [
    { timestampMs: inputStart, scrollY: before?.scrollY ?? 0 },
    ...active,
    { timestampMs: inputEnd, scrollY: finalY },
  ]
  const gaps = []
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const wallMs = b.timestampMs - a.timestampMs
    const jumpPx = Math.abs(b.scrollY - a.scrollY)
    // 只有「兩端位置完全相同」才不算;NaN(位置讀不到)不等於 0 → 牆鐘
    const motionMs = jumpPx === 0 ? 0 : wallMs
    gaps.push({ startMs: a.timestampMs, endMs: b.timestampMs, wallMs, jumpPx, motionMs })
  }
  const longest = gaps.reduce((m, g) => (!m || g.motionMs > m.motionMs || (g.motionMs === m.motionMs && g.wallMs > m.wallMs) ? g : m), null)
  return { gaps, maxMotionGapMs: Math.max(0, ...gaps.map((g) => g.motionMs)), maxWallGapMs: Math.max(0, ...gaps.map((g) => g.wallMs)), longest }
}

// A correct final DOM offset cannot prove the PNG stream covered the input.
// The capture-gap bound (captureGapLimitMs) is an instrumentation completeness check, not a
// claim that unobserved content latencies below that bound were measured.
export function assessContentCoverage(
  rawSamples,
  { inputStart, inputEnd, inputDistance, finalY, dpr, captureLoss = null }
) {
  // 依時間戳排序後評估;亂序只記數(CDP 幀送達順序不保證),非有限值才是無效樣本
  const reorderedSamples = rawSamples.reduce(
    (n, s, i) => n + (i > 0 && s.timestampMs < rawSamples[i - 1].timestampMs ? 1 : 0),
    0
  );
  const samples = [...rawSamples].sort((a, b) => a.timestampMs - b.timestampMs);
  const active = samples.filter(
    (s) => s.timestampMs >= inputStart && s.timestampMs <= inputEnd
  );
  const durationMs = inputEnd - inputStart;
  const first = samples[0],
    last = samples.at(-1);
  const activeFirst = active[0],
    activeLast = active.at(-1);
  const activeSpanMs =
    activeFirst && activeLast
      ? activeLast.timestampMs - activeFirst.timestampMs
      : 0;
  const activeUniqueOffsets = new Set(active.map((s) => s.scrollY)).size;
  const offsets = active.map((s) => s.scrollY);
  const activeTravelPx = offsets.length
    ? Math.max(...offsets) - Math.min(...offsets)
    : 0;
  const gaps = active
    .slice(1)
    .map((s, i) => s.timestampMs - active[i].timestampMs);
  const firstActiveDelayMs = activeFirst
    ? activeFirst.timestampMs - inputStart
    : null;
  const lastActiveLagMs = activeLast ? inputEnd - activeLast.timestampMs : null;
  // 判定用的缺口 = 畫面有動的那幾段裡最長的(captureMotionGaps;BL-709 ②);不分有沒有動、牆鐘最長的那個另記在 maxActiveWallGapMs(只給人看、不進判定)
  const maxActiveWallGapMs = active.length
    ? Math.max(0, ...gaps, firstActiveDelayMs, lastActiveLagMs)
    : null;
  const motion = captureMotionGaps(samples, { inputStart, inputEnd, finalY });
  const maxActiveGapMs = motion.maxMotionGapMs;
  const spanRatio = durationMs > 0 ? activeSpanMs / durationMs : 0;
  const travelRatio = inputDistance > 0 ? activeTravelPx / inputDistance : 0;
  const reasons = [];
  if (
    ![inputStart, inputEnd, inputDistance, finalY].every(Number.isFinite) ||
    durationMs <= 0 ||
    inputDistance <= 0
  )
    reasons.push("invalid input interval or distance");
  if (
    samples.some(
      (s) => !Number.isFinite(s.timestampMs) || !Number.isFinite(s.scrollY)
    )
  )
    reasons.push("invalid PNG samples");
  if (active.length < 10) reasons.push("fewer than 10 active PNGs");
  if (activeUniqueOffsets < 10)
    reasons.push("fewer than 10 decoded scroll positions");
  if (spanRatio < 0.9)
    reasons.push("PNGs cover less than 90% of the input interval");
  if (travelRatio < 0.9)
    reasons.push("active PNGs cover less than 90% of requested travel");
  // 送幀缺口門檻:captureGapLimitMs(dpr)(dpr1 100ms / dpr2 130ms,見上方說明;2026-09-11 起 dpr2 放寬,0.1.0-beta.162 起依 dpr 決定)。
  // 這是**擷取有效性**判定(這次量到的東西可不可信),不是表格的品質判定 —— 調它不會放過表格的回歸。
  // 需要調的原因:dpr2 每張 PNG 是 dpr1 的四倍畫素,慢 runner 上編碼一慢就整排踩線
  // (50ee1d3b 五次的最長缺口是 114 / 110 / 116 / 103 / 109ms,而同 job 的固定工作量對照顯示那台機器慢 ~40%)。
  // 其餘覆蓋率守衛(≥10 幀、≥10 個解碼位置、涵蓋 90% 輸入區間與行程、首尾偏移準確)一條都沒動。
  // 2026-12-22:有合成器端的擷取紀錄時(lib/cdp-trace-summary.mjs captureLoss)直接判「畫面更新了、擷取漏掉多久」;畫面自己沒有更新的那段
  // 沒有漏看任何東西,不算缺口 —— 那是產品數字(maxActiveGapMs 照舊記、照舊印),由 data-table-fast-scroll.mjs 跟 main 同輪比。門檻同一個。
  // 沒有擷取紀錄(追蹤沒收到)→ 照舊用兩張幀之間的時間,不當成「沒有漏」。
  const GAP_LIMIT_MS = captureGapLimitMs(dpr);
  const gapBasis = captureLoss?.basis === "trace" ? "trace" : "wall";
  const judgedGapMs = gapBasis === "trace" ? captureLoss.maxUnseenMs : maxActiveGapMs;
  if (judgedGapMs == null || !(judgedGapMs <= GAP_LIMIT_MS))
    reasons.push(`active PNG gap exceeds ${GAP_LIMIT_MS} ms`);
  if (!first || Math.abs(first.scrollY) > 2)
    reasons.push("initial PNG does not show the starting offset");
  if (!last || Math.abs(last.scrollY - finalY) > 2)
    reasons.push("final PNG does not show the final DOM offset");
  if (Math.abs(finalY - inputDistance) > 2)
    reasons.push("final offset differs from requested travel");
  return {
    valid: reasons.length === 0,
    reasons,
    reorderedSamples,
    activeFrames: active.length,
    activeUniqueOffsets,
    activeSpanMs,
    inputDurationMs: durationMs,
    spanRatio,
    activeTravelPx,
    travelRatio,
    firstActiveDelayMs,
    lastActiveLagMs,
    maxActiveGapMs,
    maxActiveWallGapMs,
    // 判定用的缺口與它怎麼來的:trace = 畫面更新了、擷取漏掉多久;wall = 兩張幀之間的時間(沒有擷取紀錄)
    judgedGapMs,
    gapBasis,
    // 判定用缺口最長的那一段(牆鐘起訖、位移、進判定的值):追蹤診斷看的就是這一段(閘不另算一份)
    longestActiveGap: motion.longest ? { startMs: motion.longest.startMs, endMs: motion.longest.endMs, gapMs: motion.longest.wallMs, motionGapMs: motion.longest.motionMs, jumpPx: motion.longest.jumpPx } : null,
    firstDecodedScrollY: first?.scrollY ?? null,
    finalDecodedScrollY: last?.scrollY ?? null,
  };
}
// Row IDs are encoded in a narrow inert paint marker that moves with the actual
// scrolling row. Decode the same PNG as its content; do not join DOM and raster
// clocks and pretend that their states are simultaneous.
export function analyzeContent(rawPixels, setup, inputEnd, input = {}) {
  // 幀依擷取時間戳排序(perception 腳本已排過;這裡是給其他呼叫端的防線)
  const pixels = [...rawPixels].sort((a, b) => a.ts - b.ts);
  const seen = new Map(),
    inkSeen = new Map();
  const inputStart = input.inputStart ?? pixels[0]?.ts * 1000;
  const decodedFrames = [],
    blankFullRows = new Set();
  let blankFullFrames = 0,
    fullContentSamples = 0;
  let areaMs = 0,
    shellFrames = 0,
    activeFrames = 0,
    missingAreaMs = 0,
    unmappedFrames = 0,
    missingFrames = 0;
  // 最後一個解得出捲動位置的幀:輸入結束後的靜止畫面(perception 腳本在輸入結束後再擷取 900ms),慢機器判準看它有沒有補齊
  let settled = null;
  for (let i = 0; i < pixels.length; i++) {
    const f = pixels[i],
      dt = ((pixels[i + 1]?.ts ?? f.ts + 0.0167) - f.ts) * 1000;
    if (f.ts * 1000 >= inputStart && f.ts * 1000 <= inputEnd) {
      activeFrames++;
      if (f.rows.some((r) => r.shell)) shellFrames++;
    }
    const full = f.rows.find((r) => r.bottom - r.top >= setup.rowHeight - 2);
    if (!full) {
      unmappedFrames++;
      continue;
    }
    const scrollY = full.index * setup.rowHeight - (full.top - setup.rect.y);
    f.decodedScrollY = scrollY;
    decodedFrames.push({ timestampMs: f.ts * 1000, scrollY });
    let blankFull = false;
    for (const row of f.rows) {
      // A nearly complete row includes its text region. Partial entering rows
      // can legitimately expose only padding, so they are not ink assertions.
      if (row.shell || row.bottom - row.top < setup.rowHeight - 2) continue;
      fullContentSamples++;
      if (!Number.isFinite(row.ink) || row.ink <= 0) {
        blankFull = true;
        blankFullRows.add(row.index);
      }
    }
    if (blankFull) blankFullFrames++;
    const actual = new Map(f.rows.map((r) => [r.index, r]));
    const first = Math.max(0, Math.floor(scrollY / setup.rowHeight)),
      last = Math.ceil((scrollY + setup.rect.height) / setup.rowHeight) - 1;
    let missing = false;
    const frameShellRows = [],
      frameMissingRows = [];
    for (let idx = first; idx <= last; idx++) {
      const height =
        Math.min((idx + 1) * setup.rowHeight, scrollY + setup.rect.height) -
        Math.max(idx * setup.rowHeight, scrollY);
      // 露出不到 3 CSS px 的邊緣列不列入判定:這不是寬容,是量出來的解碼下限。
      // 標記條是列內 `top:0;bottom:1px` 的直條,列被視窗上下緣裁到只剩 1-2px 時,可用掃描線只剩 0-1 條,
      // 又被裁切邊的反鋸齒染色 → 解碼成功率只有一半。2026-09-10 用同一份擷取交叉比對 DOM 取樣量到:
      // 露出 1px 解到 4 次 / 解不到 4 次;2px 解到 2 / 解不到 2;3px 起 40 次全解到、零失手。
      // 對照證據:被判「缺列」的那兩幀,DOM 取樣裡該列是已掛載的完整列(`top:55 bottom:95`,視窗上緣 93),
      // 也就是畫面上真的有東西,只是 2px 讀不出條碼。門檻取 3 = 解碼可靠的最小值,不多讓一格。
      if (height < 3) continue;
      const row = actual.get(idx),
        ready = row && !row.shell;
      if (!seen.has(idx))
        seen.set(idx, {
          index: idx,
          entered: f.ts,
          full: null,
          initialState: row ? (row.shell ? "shell" : "content") : "missing",
          lastSeen: f.ts,
          visibleFrames: 0,
        });
      const e = seen.get(idx);
      e.lastSeen = f.ts;
      e.visibleFrames++;
      if (e.full == null && ready) e.full = f.ts;
      if (ready && row.ink > 0 && !inkSeen.has(idx)) inkSeen.set(idx, f.ts);
      if (row?.shell) {
        areaMs += height * setup.rect.width * dt;
        frameShellRows.push(idx);
      }
      if (!row) {
        missingAreaMs += height * setup.rect.width * dt;
        missing = true;
        frameMissingRows.push(idx);
      }
    }
    if (missing) missingFrames++;
    settled = {
      ts: f.ts,
      afterInputMs: f.ts * 1000 - inputEnd,
      shellRows: frameShellRows,
      missingRows: frameMissingRows,
    };
  }
  if (settled) {
    // screencast 只在畫面有變化時送幀:最後一幀之後沒有新幀 = 之後沒再變,所以最後一幀就是靜止畫面 ——
    // 前提是擷取本身有跑到輸入結束後 ≥ 250ms(perception 腳本停擷取前等 900ms,以 input.captureEnd 傳進來);
    // 沒給 captureEnd 就保守地用最後一幀的時間(本機快機器最後一幀常在輸入結束後 ~240ms,4ec7eb19 讀回時 CI 那跑是 894ms)。
    settled.captureAfterInputMs = (input.captureEnd ?? settled.ts * 1000) - inputEnd;
    settled.valid = settled.captureAfterInputMs >= 250;
    settled.incompleteRows = settled.shellRows.length + settled.missingRows.length;
  }
  const rows = [...seen.values()];
  const captureCoverage = assessContentCoverage(decodedFrames, {
    inputStart,
    inputEnd,
    inputDistance: input.inputDistance,
    finalY: input.finalY,
    dpr: setup.dpr,
    captureLoss: input.captureLoss ?? null,
  });
  return {
    rows,
    pixelRows: seen.size,
    pixelLatencyMs: quantileSummary(
      rows.filter((r) => r.full != null).map((r) => (r.full - r.entered) * 1000)
    ),
    pixelInkExposureMs: quantileSummary(
      rows
        .filter((r) => inkSeen.has(r.index))
        .map((r) => (inkSeen.get(r.index) - r.entered) * 1000)
    ),
    pixelShellFrames: shellFrames,
    activeFrames,
    pixelShellFrameRatio: activeFrames ? shellFrames / activeFrames : null,
    shellAreaCssPxMs: areaMs,
    missingAreaCssPxMs: missingAreaMs,
    pixelMissingFrames: missingFrames,
    pixelFullContentSamples: fullContentSamples,
    pixelBlankFullFrames: blankFullFrames,
    pixelBlankFullRows: blankFullRows.size,
    captureCoverage,
    captureCoverageValid: captureCoverage.valid,
    unmappedFrames,
    unresolved: rows.filter((r) => r.full == null),
    settled,
  };
}

// 慢機器判準(三次都整窗跳轉時由 perception 父程序使用):只斷言不依賴機器速度的事 ——
// 滿列從不留白、擷取有效、輸入完整送達、靜止後畫面補齊(無殼、無缺列)。
// 掃過視窗期間沒來得及補齊的列(unresolved)**不在此列**:runner 凍結 240ms 後補送的 scroll 事件一次跳 300–539px,
// 列在視窗裡只待 5–6 幀(≈90ms)就被捲走,那是機器沒趕上,不是表格(2026-09-10,4ec7eb19 dpr2 4500 讀回:
// 列 39–41 殼 90ms 後離開視窗、列 52 殼 280ms 其中 240ms 是主執行緒凍結;輸入結束後 13 列全滿、零殼零缺列)。
// 一般速度的路徑仍斷言 unresolved = 0(停頓的那一跑會重跑,不會走到這裡)。
/**
 * 一次量測哪幾項沒過(data-table-scroll-perception.mjs 的判準,唯一住處;[] = 過)。'p95' / 'row-max' = 內容延遲的兩項,
 * 父程序據此決定要不要補量(閘檔頭「內容延遲超線時補量」);其他任何一項都不補量。
 * latencyAssert = false:dpr2 在共享 2 vCPU runner 上延遲由光柵成本決定,只斷言零殼 / 擷取 / 空白(理由見呼叫端)。
 */
export function perceptionFailures(x, { latencyAssert = true } = {}) {
  const out = [];
  const add = (bad, name) => { if (bad) out.push(name); };
  add(x.wheelCoalesced, "coalesced");
  add(x.stalled, "stalled");
  add(!(x.pixelRows >= 10) || !(x.castFrames >= 10), "samples");
  add(x.errors.length > 0, "errors");
  add(!(Math.abs(x.finalY - x.inputDistance) <= 2), "input");
  add(latencyAssert && x.unmappedFrames > 0, "unmapped");
  add(!x.captureCoverageValid, "capture");
  add(!(x.pixelFullContentSamples >= 10), "full-samples");
  add(x.pixelBlankFullFrames > 0, "blank");
  add(latencyAssert && !(x.pixelLatencyMs.p95 <= x.latencyLimitMs), "p95");
  add(latencyAssert && !(x.pixelLatencyMs.max <= 3 * x.latencyLimitMs), "row-max");
  add(x.pixelShellFrames > 0 || x.shellAreaCssPxMs > 0, "shell");
  add(x.unresolved.length > 0, "unresolved");
  return out;
}
/** 送幀缺口:擷取無效,而且原因只有「這台機器擷取跟不上」那三種。別的原因(起點、尾幀位置不對、行程沒蓋滿)不算,照判準紅 */
export const captureGapOnly = (x) =>
  x?.captureCoverageValid === false && Array.isArray(x.captureCoverage?.reasons) && x.captureCoverage.reasons.length > 0 &&
  x.captureCoverage.reasons.every((r) => /active PNG gap|fewer than 10 active PNGs|PNGs cover less than 90% of the input interval/.test(r));
const LATENCY_FAILURES = ["p95", "row-max"];
/** 只有內容延遲(p95 / 單列最長)超線、而且那些列早就在頁面裡(DOM 沒有晚)→ 可以補量 */
export const onlyLatencyOver = (x, opts) => {
  const failures = perceptionFailures(x, opts);
  return failures.length > 0 && failures.every((f) => LATENCY_FAILURES.includes(f)) && x.domLatencyMs?.max === 0;
};
/**
 * 補量的那一次怎麼算:'count' = 算數、'void' = 作廢(整窗跳轉、送幀缺口;跟第一次同一個條件)、'red' = 當場紅。
 * exit = 子程序的結束碼:判準全過卻不是 0(寫完結果才出錯)也是紅。
 */
export function remeasureStep(x, exit, opts) {
  if (x.stalled) {
    const slow = x.captureCoverageValid ? slowMachineVerdict(x) : { ok: true };
    return slow.ok ? { kind: "void", why: `整窗跳轉 ${x.maxScrollEventJumpPx}px` } : { kind: "red", why: slow.reasons.join(" / ") };
  }
  if (captureGapOnly(x)) return { kind: "void", why: "送幀缺口" };
  const failures = perceptionFailures(x, opts), others = failures.filter((f) => !LATENCY_FAILURES.includes(f));
  if (others.length) return { kind: "red", why: others.join(" / ") };
  if (failures.length && x.domLatencyMs?.max !== 0) return { kind: "red", why: "列本身晚進頁面" };
  if (exit !== 0 && failures.length === 0) return { kind: "red", why: `判準全過,子程序卻以 ${exit} 結束` };
  return { kind: "count" };
}
/** 補量夠了怎麼判:每一次用自己那一次的線(線跟著那一次的幀距),p95 與單列最長各取「量到的 ÷ 線」的中位,任一個 > 1 = 紅。次數不夠 = 紅。 */
export const LATENCY_SAMPLES = 5;
export function latencyVerdict(samples) {
  const median = (pick) => {
    const r = samples.map(pick).map((v) => (Number.isFinite(v) ? v : Infinity)).sort((a, b) => a - b);
    return r[Math.floor(r.length / 2)];
  };
  const enough = samples.length >= LATENCY_SAMPLES;
  const p95 = median((x) => x.pixelLatencyMs.p95 / x.latencyLimitMs), rowMax = median((x) => x.pixelLatencyMs.max / (3 * x.latencyLimitMs));
  return { ok: enough && p95 <= 1 && rowMax <= 1, enough, p95, rowMax };
}
export function slowMachineVerdict(x) {
  const reasons = [];
  if (x.pixelBlankFullFrames !== 0) reasons.push(`滿列留白 ${x.pixelBlankFullFrames} 幀`);
  if (!x.captureCoverageValid) reasons.push("擷取無效");
  if (x.wheelCoalesced) reasons.push("wheel tick 合併成整窗跳轉");
  if ((x.errors?.length ?? 0) !== 0) reasons.push(`頁面錯誤 ${x.errors.length} 則`);
  if (!(Math.abs(x.finalY - x.inputDistance) <= 2)) reasons.push("輸入未完整送達");
  if (!(x.pixelFullContentSamples >= 10)) reasons.push("滿列樣本不足 10");
  if (!x.settled?.valid) reasons.push("靜止畫面未擷取(擷取在輸入結束後 < 250ms 就停了)");
  else if (x.settled.incompleteRows > 0)
    reasons.push(`靜止後仍未補齊:殼 ${x.settled.shellRows.length} 列 / 缺列 ${x.settled.missingRows.length}`);
  return { ok: reasons.length === 0, reasons };
}
