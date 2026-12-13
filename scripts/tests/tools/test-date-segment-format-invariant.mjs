#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: date-segment-format-invariant 這支閘在該紅的時候真的會紅(--selftest 的 15 個原始碼根因突變 —— 合併顯示不理 format、
 *         連接字寫死「至」、同一天也兩端各寫、預設路徑被改、單日 / 端點 / 議程不理 format、詳情沒接、DateGrid 讀屏寫死 zh-TW、DatePicker.Range 端點鈕名稱改回只用端點名…——
 *         各自剛好紅該紅的格),且現行 DatePicker / Calendar / DateGrid 原始碼跑起來是綠的(英文介面 + 平台日期寫法函式時畫面沒有中文)。
 *   紅: `--selftest` 任一個突變紅錯格或沒紅、或現行原始碼跑起來不是綠、或印出 INSTRUMENT-FAIL → exit 1。
 *   綠: selftest 全部符合預期,且現況 15 格全綠。純靜態(esbuild + react-dom/server、時區固定 Asia/Taipei),重複跑結果恆等;
 *       每一趟都先證明「只借 zh-TW」的寫法判得出「至」(量具有眼睛),不是抽籤。
 *
 * 2026-12-01(BL-095):日期格式參數收函式(DateFormatOptions.format)那一包新寫的閘,同一包補上 meta-test。
 * 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
 */
import { runGateSelftestMeta } from '../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/tools/date-segment-format-invariant.mjs')
