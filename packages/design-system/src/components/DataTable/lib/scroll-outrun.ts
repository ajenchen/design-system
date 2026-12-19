/**
 * 「捲得比重畫快」的判定(2026-12-17,BL-011;data-table-scroll-performance.spec.md「捲得比重畫快時不多掛」)。
 *
 * 捲動方向那一側多掛的列(SCROLL_LEAD_ROW_BUFFER)只有在「落地時還在畫面上」才有用。
 * 上一次重畫到這一次重畫之間,視窗移動的距離 ≥ 可視高度 + 那一側多掛的高度時,上一次掛出去的列落地時已經整批被捲過去:
 * 多掛的列一列也沒被看到,卻讓每一次重畫更長(更長 → 視窗移得更遠 → 更跟不上)。
 * 這時改成只掛可視範圍加捲動方向那一側的基本緩衝,等視窗慢下來再恢復。
 *
 * 進入與退出用不同門檻(進入 = 可視 + 多掛;退出 = 不到一個可視高度):同一個門檻會在門檻附近來回切,每切一次列範圍就整個重算一次。
 * 位置沒變的重畫(圖片載入、別的狀態變動引起的)不是樣本,不進入也不退出。
 * 一次大位移(跳轉、End、點捲軸軌道)也算:那一次本來就整窗換新,少掛的列等停下來(或慢下來)那一次重畫補回,畫面上的列先到。
 *
 * 純函式:沒有時鐘、沒有 DOM;判定表 scripts/tests/test-data-table-scroll-outrun.mjs。
 */
export interface ScrollOutrunSample {
  /** 這一次重畫時表格是不是在捲動中(停捲、拖曳列、沒開虛擬捲動都算 false) */
  scrolling: boolean
  /** 上一次**已提交**的重畫到這一次重畫,捲動位置移動的距離(px,取絕對值);沒有上一次時給 0 */
  movedPx: number
  /** 捲動盒可視高度(px) */
  viewportPx: number
  /** 捲動方向那一側多掛的高度(px)= 列數 × 列高估計 */
  leadPx: number
}

/** `prev` = 上一次已提交的重畫是不是「捲得比重畫快」;回這一次的答案 */
export function nextScrollOutrun(prev: boolean, sample: ScrollOutrunSample): boolean {
  if (!sample.scrolling) return false
  if (!(sample.movedPx > 0)) return prev
  return prev ? sample.movedPx >= sample.viewportPx : sample.movedPx >= sample.viewportPx + sample.leadPx
}

/**
 * 「這一次重畫落地時,掛出去的列會不會已經整批被捲過去」的預估(2026-12-19,BL-709;data-table-scroll-performance.spec.md「重畫落地時整批在畫面外就先不畫」)。
 *
 * `nextScrollOutrun` 是事後才知道(上一次重畫落地時已經整批被捲過去),只能少掛、不能不畫。機器慢到一次整窗重畫要好幾百毫秒時
 * (CPU 降速 8 倍、每秒 6000px 的連續手勢:一件整窗重畫的長工 450–870ms,其中到 React 提交為止約 340–510ms),手勢期間每一次整窗重畫落地時視窗都已經再捲走兩千 px 以上 ——
 * 畫的列一列也沒被看到,主執行緒卻被佔滿,停下來之後真正看得到的那一次反而排到最後。
 *
 * 四件事都成立才回 true(這一筆位置先不畫):
 *   1. 可以先不畫(`scrolling`:在捲、不是拖曳列、虛擬化器沒在等自己寫入的位置讀回)。
 *   2. 畫面上已經沒有掛著的列:目前位置離上一次已提交重畫的位置 ≥ 可視高度 + 那一次在可視範圍外掛的高度。
 *      畫面上還有列時一律照常畫 —— 預估再怎麼錯,也不會讓看得到的列等不到後面的列。
 *   3. 這一次畫了也看不到:目前的捲動速率(`scrollRatePxPerMs`)× 這一次重畫的時間 ≥ 可視高度 + 這一次捲動方向那一側會掛的高度。
 *      這一次重畫的時間 = 每列重畫時間 × 這一次要畫的列數(`redrawMsForRows`);每列重畫時間取最近兩次實測的小者(`recentRedrawMs`),
 *      只算到 React 提交為止、不含之後瀏覽器的版面與繪製 —— 偏短的估計,只會少判。沒量過就不猜(回 false)。
 *   4. 還沒連續不畫太久:連續先不畫超過 `REDRAW_HOLD_PROBE` 倍的重畫時間就放一次(那一次同時是新的實測 ——
 *      估計值過時或被一次卡頓拉高時,最久這麼久就自己更正)。
 *
 * 任一件不成立就當場放,沒有緩衝。試過「已經在先不畫的期間,第 3 件要連續兩筆不成立才放」:同機兩面(降速 6、8 倍,快捲閘的負載,有 / 沒有各 24 趟)
 * 都沒有任何一趟被放掉、長工合計分不出差別,只多出「慢下來時多等一筆位置」的代價,所以沒有留(證據檔 4-11「第十一版」「第十三版」)。
 *
 * 「停住了」不在這裡判:呼叫端在一段時間沒有收到新位置(`redrawHoldQuietMs`)時就當成停住、立刻畫(data-table.tsx `observeRowOffset`)。
 *
 * 純函式:沒有時鐘、沒有 DOM;判定表 scripts/tests/test-data-table-scroll-outrun.mjs。
 */
export interface RedrawHoldSample {
  /** 可以先不畫的前提(在捲動中、不是拖曳列、有開虛擬捲動、虛擬化器沒在等自己寫入的位置讀回) */
  scrolling: boolean
  /** 目前的捲動速率(px/ms;`scrollRatePxPerMs`);算不出來給 null */
  ratePxPerMs: number | null
  /** 目前位置離上一次**已提交**重畫的位置多遠(px,取絕對值) */
  jumpPx: number
  /** 捲動盒可視高度(px) */
  viewportPx: number
  /** 上一次已提交的重畫在可視範圍外掛的高度(px;兩側取大的) */
  mountedPx: number
  /** 這一次如果重畫,捲動方向那一側會掛的緩衝高度(px) */
  leadPx: number
  /** 這一次重畫的時間(ms;`redrawMsForRows`:每列重畫時間 × 這一次要畫的列數);還沒量過給 null */
  redrawMs: number | null
  /** 這一段已經連續先不畫多久(ms);還沒開始給 0 */
  heldMs: number
}

/** 連續先不畫超過「這個倍數 × 重畫時間」就放一次(順便重量)。3 = 估對的時候最多四分之一的時間花在看不到的重畫上(修前是全部) */
export const REDRAW_HOLD_PROBE = 3

export function redrawLandsOffscreen(sample: RedrawHoldSample): boolean {
  if (!sample.scrolling) return false
  if (sample.redrawMs == null || !(sample.redrawMs > 0)) return false
  if (sample.ratePxPerMs == null || !(sample.ratePxPerMs > 0)) return false
  if (!(sample.jumpPx >= sample.viewportPx + sample.mountedPx)) return false
  if (!(sample.heldMs < REDRAW_HOLD_PROBE * sample.redrawMs)) return false
  return sample.ratePxPerMs * sample.redrawMs >= sample.viewportPx + sample.leadPx
}

/** 最近兩次實測的每列重畫時間(那一次的時間 ÷ 新畫的列數;ms)取小者(單獨一次被卡頓拉高不算數);一次都沒有 → null。只收正的有限數 */
export function recentRedrawMs(prevMs: number | null, lastMs: number | null): number | null {
  const ok = [prevMs, lastMs].filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0)
  return ok.length === 0 ? null : Math.min(...ok)
}

/**
 * 這一次 render 掛著的列是照哪個位置算的(「離上一次已提交重畫的位置」的基準;2026-12-19,BL-709)。
 *
 * 平常 = 捲動盒當下的位置(render 是那一筆位置觸發的)。**正在先不畫時不是**:留著的位置沒交給虛擬化器,列範圍沒變,
 * 掛著的列還在虛擬化器手上的那個位置;這段時間表格因為別的原因重跑(輕量列補畫的下一拍、游標移過、使用端換 props),
 * 拿捲動盒當下的位置當基準,下一筆位置算出來的「離上次重畫多遠」就只剩一小段,被判成「畫面上還有列」而放掉
 * (降速 8 倍、快捲閘的負載下同機 24 趟放掉 13 趟,每一趟多一次 52 列的整窗重畫約 1.1 秒)。
 * 讀不到虛擬化器的位置就照平常(不猜)。
 */
export function drawnRowsOffsetPx(scrollTopPx: number, holding: boolean, virtualizerOffsetPx: number | null | undefined): number {
  if (!holding) return scrollTopPx
  return typeof virtualizerOffsetPx === 'number' && Number.isFinite(virtualizerOffsetPx) ? virtualizerOffsetPx : scrollTopPx
}

/**
 * 這一次重畫要多久(ms)= 每列重畫時間 × 這一次要畫的列數(可視範圍 + 捲動方向那一側會掛的;反向那一側與固定成本不算 —— 偏短的估計,只會少判)。
 * 每列重畫時間沒量過(null)、或列數不是正的有限數 → null(不猜)。
 * 為什麼按列數折算:實測樣本新畫的列數各不相同。同機降速 8 倍、每秒 6000px 的連續手勢:起步那一次重畫只新畫 11 列(215ms),手勢中途整窗 31 列那一次是 652ms
 * (每列都是 20–21ms)。直接拿 215ms 當整窗的時間,速率 × 時間(每毫秒 5.1–5.5px × 215ms ≈ 1100–1180px)剛好落在門檻(可視 + 前方緩衝 ≈ 1180px)上下,
 * 速率抖一下就把還在快捲的重畫放出去(那一次整窗重畫佔住主執行緒六百多毫秒,後面幾筆跟著放)。
 */
export function redrawMsForRows(perRowMs: number | null, rows: number): number | null {
  if (perRowMs == null || !(perRowMs > 0) || !Number.isFinite(perRowMs) || !(rows > 0) || !Number.isFinite(rows)) return null
  return perRowMs * rows
}
/**
 * 先不畫的期間,多久沒有收到新位置就當成停住(ms)= 1.5 倍於這一段捲動裡位置回報的最短間隔,夾在 [16, maxMs]。
 * 連續手勢每個畫面更新都有新位置(間隔 = 一幀);一格一格的滾輪(關閉平滑捲動、按住方向鍵)兩格之間會空幾幀,
 * 只看「下一幀沒有新位置」會在每一格之間誤判成停住。還不知道間隔(null)→ maxMs。
 */
export function redrawHoldQuietMs(cadenceMs: number | null, maxMs: number): number {
  if (cadenceMs == null || !(cadenceMs > 0)) return maxMs
  return Math.min(maxMs, Math.max(16, 1.5 * cadenceMs))
}

/** 一筆捲動位置回報:時間(ms;取法見 `positionSampleTimeMs`)與位置(px) */
export interface ScrollPositionSample { atMs: number; offsetPx: number }

/**
 * 一筆捲動位置的時間取哪一個鐘:**這一個畫面更新的時間**(`document.timeline.currentTime`),讀不到(不是數字)才用處理當下的時間。
 * 捲動在合成執行緒上走,主執行緒看到的位置是瀏覽器發出這一個畫面更新時交過來的;主執行緒被別的工作佔住時,處理這一筆的時刻會晚很多。
 * 拿處理當下的時間配那個位置算速率,中間夾一件長工就算錯(同機實測,降速 8 倍、每秒 6000px 的連續手勢:處理晚 60–315ms 的那幾筆
 * 算出每毫秒 0.7–1.4px 或 9–16px,用畫面更新的時間是 5.5–7.3px)—— 低估就把還在快捲的重畫放出去,那一次整窗重畫又佔住主執行緒,後面幾筆跟著放。
 * 停住判定、連續留多久用同一個鐘(時間只拿來相減,兩個鐘不混用)。
 */
export function positionSampleTimeMs(frameTimeMs: unknown, nowMs: number): number {
  return typeof frameTimeMs === 'number' && Number.isFinite(frameTimeMs) ? frameTimeMs : nowMs
}

/**
 * 目前的捲動速率(px/ms,取絕對值)= 這一筆與「windowMs 以內最舊的那一筆」之間的淨位移 ÷ 經過時間;
 * windowMs 以內沒有別筆就跟前一筆比;沒有前一筆、或沒有經過時間 → null。
 * 為什麼不只跟前一筆比:相鄰兩個畫面更新之間的位移抖得厲害(同機降速 6 倍實測:平均每毫秒 6px 的手勢,相鄰兩筆算出來會低到 3.6),
 * 拿它判斷會在手勢中途誤判成慢下來。用淨位移:中途掉頭時兩段互相抵銷,速率變小 → 照常畫。
 * `earlier` 由舊到新。
 */
export function scrollRatePxPerMs(earlier: readonly ScrollPositionSample[], now: ScrollPositionSample, windowMs: number): number | null {
  if (earlier.length === 0) return null
  let ref = earlier[earlier.length - 1]
  for (const e of earlier) if (now.atMs - e.atMs <= windowMs) { ref = e; break }
  const elapsed = now.atMs - ref.atMs
  if (!(elapsed > 0)) return null
  const rate = Math.abs(now.offsetPx - ref.offsetPx) / elapsed
  return Number.isFinite(rate) ? rate : null
}
