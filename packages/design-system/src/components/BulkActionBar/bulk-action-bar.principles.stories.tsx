import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Alert } from '@/design-system/components/Alert/alert'
import { Button } from '@/design-system/components/Button/button'
import { StatusInfoIcon } from '@/design-system/patterns/element-anatomy/status-icon'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/BulkActionBar/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>清除選取後就不再適用的動作，才放進批次操作列。</DocText>
        <TutorialList>
          <li>在<StoryLink kind="Design System/Components/BulkActionBar/展示" name="表格的批次操作">議題表格</StoryLink>勾選資料，一次封存多筆。進行中只有被按的那顆顯示載入並擋住再按，操作列不另加轉圈。成功後用 Toast 回報並清除選取，失敗時保留選取供重試。</li>
          <li>先選取本頁，再讓使用者決定是否跨頁。本頁全選且還有其他資料時，才用 Alert 提示總數，試著<StoryLink kind="Design System/Components/DataTable/展示" name="選取 + 批次操作">選取所有頁面</StoryLink>，核對操作列的數量。</li>
          <li>操作列的數字一律是選取總數。篩選後看不到的也算進去，不另外註明。</li>
          <li>各項動作用同等強調的按鈕。刪除先開啟確認視窗，最後確認刪除的按鈕才用紅色。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <DocText>編輯單一項目的入口放在該列。儲存整頁的按鈕要一直可用，避免清除選取後找不到。</DocText>
        <DocText>操作列接在表格下方，不會自己固定在畫面底部。整頁一起捲動時，由頁面在外面包一層固定在底部的容器。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <DocText>搜尋、篩選和排序放在常駐工具列。使用者選取資料後，仍能用這些工具找下一筆。</DocText>
      </UsageSection>

    </TutorialPage>
  ),
}

// 不放側邊欄:讀者看「使用指引」與 DataTable 展示「選取 + 批次操作」。匯出留著,因為待辦 BL-452 的落地處指到這一則
export const HintBannerRule: Story = {
  name: '如何提示跨頁選取',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先選取本頁，再讓使用者決定是否跨頁"
        note={<>本頁全選且還有其他資料時，才用 Alert 提示總數。請試著<StoryLink kind="Design System/Components/DataTable/展示" name="選取 + 批次操作">選取所有頁面</StoryLink>，核對操作列的數量。</>}
      >
        <ScopeHint />
      </TutorialRule>
    </TutorialPage>
  ),
}

function ScopeHint() {
  const [count, setCount] = useState(50)
  if (!count) return <Button variant="tertiary" onClick={() => setCount(50)}>選取本頁 50 個項目</Button>
  return (
    <Alert
      variant="neutral"
      icon={StatusInfoIcon}
      placement="fixed"
      dismissible={false}
      title={count === 50 ? (
        <>已選取本頁全部 50 個。{' '}<Button variant="link" inline onClick={() => setCount(5370)}>點此選取全部 5,370 個項目</Button></>
      ) : (
        <>已選取全部 5,370 個項目。{' '}<Button variant="link" inline onClick={() => setCount(0)}>清除選取項目</Button></>
      )}
    />
  )
}
