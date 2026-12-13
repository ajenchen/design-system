// 偏移時鐘(shifted clock)—— 量測頁的「日期」唯一住處(2026-12-01 自 scripts/gates/browser/visual-audit.mjs 抽出,a11y 閘一起用)。
//
// 時間照常流動、「日期」恆 2026-07-15:日期元件內部 new Date()(Calendar today 圈 calendar.tsx 的 resolvedToday、
// DateGrid today bar、DatePicker 以真實今天判斷的 disabledDate / 「此刻」)若跟著真實日期走,量到的結果每隔幾天就變
//(M37 第九種形狀:被驗的性質變成「今天幾號」)。錨:
// - 2026-07-07 視覺基準換日假 breach(calendar-event-publishing 0.503%,diff = today 標記移格的固定像素)→ 截圖頁改用本時鐘;
// - 2026-12-01 a11y 基線 DatePicker「此刻停用:門市今天盤點」2 → 3(PR #185 run 452f9ddd):月曆停在 2026 年 12 月,
//   今天 11/30 那格停用(axe 不量停用格)、12/1 換日後 11/30 變回一般的上個月灰字被量進去 —— 元件沒變,是日期變了。
//
// ⚠️ 不用 page.clock.setFixedTime / 定值 Date.now:兩案皆實測壞 FileViewer fit(連 requestAnimationFrame 一起假化,
// elapsed 永遠 0,動畫 / 佈局的時間差邏輯靜默 stall,vr4/vr5 40.3% breach);偏移只覆寫 Date / Date.now,
// rAF / timers / performance 全不動。TARGET = 2026-07-15T02:00Z(UTC 與台北皆 7/15 正午前後,一輪量測內不跨日),
// 與 calendar stories 釘的 2026-07-15 一致。
// 一個 page 只能裝一次(裝兩次 delta 會疊加);換 story 的導覽沿用同一份 init script。

// @value-role: fixture — 量測頁釘的日期(與 calendar stories 釘的 2026-07-15 一致),是造情境的輸入
export const SHIFTED_DATE_TARGET_MS = 1784080800000

export async function installShiftedDate(page) {
  await page.addInitScript((TARGET) => {
    const OrigDate = globalThis.Date
    const delta = TARGET - OrigDate.now()
    class ShiftedDate extends OrigDate {
      constructor(...args) {
        if (args.length === 0) super(OrigDate.now() + delta)
        else super(...args)
      }
      static now() { return OrigDate.now() + delta }
    }
    ShiftedDate.parse = OrigDate.parse
    ShiftedDate.UTC = OrigDate.UTC
    // eslint-disable-next-line no-global-assign -- 2026-12-01 自 visual-audit.mjs 搬來(原寫法 2026-07-07 起):偏移時鐘就是要換掉頁面的全域 Date
    globalThis.Date = ShiftedDate
  }, SHIFTED_DATE_TARGET_MS)
}
