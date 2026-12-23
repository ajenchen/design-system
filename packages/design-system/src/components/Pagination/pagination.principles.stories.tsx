import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/design-system/components/Button/button'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Pagination/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 範例維持自然寬度(naturalWidth):「載入更多」按鈕不被拉滿,不再逐顆寫 self-start(T15)
const TutorialRule = createTutorialRule({ examples: true, naturalWidth: true })

// 「載入更多」示範:按一次在清單尾端多接三則,接完就沒有按鈕(讀流的心智模型 = 往下接,不是換頁)
const NOTIFICATIONS = [
  '王小明在「Q3 行銷企劃」留言',
  '林佳穎把「官網改版」指派給你',
  '陳志豪完成了「年度預算審核」',
  '張雅婷上傳了 2 個檔案到「品牌素材」',
  '李俊傑把「客服工單 #2041」改成已解決',
  '黃美玲邀請你加入「產品週會」',
] as const
const FEED_STEP = 3

function NotificationFeed() {
  const [shown, setShown] = React.useState(FEED_STEP)
  return (
    <div className="flex flex-col items-start gap-[var(--layout-space-tight)]">
      <ul className="flex flex-col gap-[var(--layout-space-tight)] text-body text-foreground">
        {NOTIFICATIONS.slice(0, shown).map((n) => <li key={n}>{n}</li>)}
      </ul>
      {shown < NOTIFICATIONS.length && (
        <Button variant="tertiary" onClick={() => setShown((v) => v + FEED_STEP)}>載入更多通知</Button>
      )}
    </div>
  )
}

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(v3 canonical)──

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>需要記住位置或回到某一頁時，用頁碼。客服核對訂單，可以從最新一頁跳回先前查到的頁碼，見<StoryLink kind="Design System/Components/Pagination/展示" name="客服工單翻頁">客服工單翻頁</StoryLink>。</DocText>
        <DocText>清單會變多時，只有一頁也照樣顯示。永遠放得進一頁，才省略分頁列。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialRule
          title="通知只要接著讀"
          note="在末尾載入較早的通知，保留已讀內容，方便回頭對照。若採用虛擬捲動，同一份資料就不要再分頁。"
        >
          <NotificationFeed />
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>資料表用 DataTable 內建的<StoryLink kind="Design System/Components/DataTable/展示" name="分頁">分頁</StoryLink>，讓表格同步管理頁碼和資料。</li>
          <li>切換清單、看板這類檢視，工具列用 SegmentedControl，頁面層級用 Tabs。</li>
          <li>註冊流程有必填步驟，用 Steps 顯示進度，搭配按鈕前進或返回。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
