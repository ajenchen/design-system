// @internal — 標記點:哪幾天要標、讀屏念什麼(date-grid.spec.md「標記點」);點的樣子 = date-grid.css `day-marked`。
// 獨立一支,不放 date-grid.tsx:日期選擇器與資料表也載入那一支,用不到的不必多背。
import type { DateGridProps } from './date-grid'

/**
 * 展開進 `<DateGrid>` 就有標記點。`dayName` 收到那一天與讀屏念的完整日期:回傳字 = 標記,而且讀屏改念這串字;回 undefined = 不標。
 * 看得見的點與讀屏的字由同一個回傳值決定,不會有點沒字。
 */
export const markedDays = (dayName: NonNullable<DateGridProps['dayName']>) => ({
  dayName,
  modifiers: { marked: (date: Date) => dayName(date, '') !== undefined },
  modifiersClassNames: { marked: 'day-marked' },
})
