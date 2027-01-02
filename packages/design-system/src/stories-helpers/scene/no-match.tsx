// @story-baseline: packages/design-system/src/components/Empty/empty.stories.tsx#SearchNoResults
import { SearchX } from 'lucide-react'
import { Empty } from '@/design-system/components/Empty/empty'

/**
 * 表格搜尋或篩選到一筆都沒有時要說什麼 —— 可以搜尋、篩選的整頁示範共用(2027-01-02;AppShell 議題表、DataTable 批次操作與專案排程、AgentPanel 任務清單)。
 *
 * SSOT:`components/Empty/empty.spec.md`「A11y 預設」搜尋 / 篩選無結果那一列:文案指向搜尋詞或條件,而且讀屏要念得出來。
 * 不傳 `emptyState` 時表格只寫「沒有資料」,看不出是被篩掉的(親手操作時抓到)。
 * - `title` 另放進頁面上一直都在的 `<span role="status" className="sr-only">`,沒有列時才有字;不包整張表(格子裡改資料、捲動換列也會被念)——
 *   同 Dialog 展示「專案成員」。
 * - 沒有搜尋、也沒有篩選時不給 `emptyState`:那時空的原因不是找不到,由表格自己寫「沒有資料」。
 */
export function noMatch(noun: string, keyword: string, filtering = false) {
  const word = keyword.trim()
  const title = filtering ? `沒有符合條件的${noun}` : word ? `找不到符合「${word}」的${noun}` : ''
  const description = !filtering
    ? `換個關鍵字，或清除搜尋查看全部${noun}。`
    : `${word ? '調整篩選條件或關鍵字' : '調整或清除篩選條件'}，查看其他${noun}。`
  return { title, emptyState: title ? <Empty icon={SearchX} title={title} description={description} /> : undefined }
}
