// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Archive, Info } from 'lucide-react'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { BulkActionBar } from './bulk-action-bar'
import { Alert } from '@/design-system/components/Alert/alert'
import { Button } from '@/design-system/components/Button/button'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <p>清除選取後就不再適用的動作，才放進批次操作列。</p>
        <TutorialList>
          <li>在<StoryLink kind="Design System/Components/BulkActionBar/展示" name="基本">收件匣</StoryLink>勾選郵件，一次封存多封信。</li>
          <li>本頁已全選且其他頁還有資料時，讓使用者決定是否<StoryLink kind="Design System/Components/BulkActionBar/展示" name="提示擴選整個資料集">選取所有頁面</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <p>編輯單一項目的入口放在該列。儲存整頁的按鈕要一直可用，避免清除選取後找不到。</p>
      </UsageSection>

      <UsageSection kind="siblings">
        <p>搜尋、篩選和排序放在常駐工具列。使用者選取資料後，仍能用這些工具找下一筆。</p>
      </UsageSection>

    </TutorialPage>
  ),
}

export const VsToastRule: Story = {
  name: 'BulkActionBar vs Toast — 角色區分',
  decorators: [(Story) => (<><Story /><Toaster /></>)],
  render: () => {
    const [selected, setSelected] = useState(true)
    return (
      <TutorialPage>
        <TutorialRule
          title="在操作列封存郵件，用 Toast 回報結果"
          note="封存成功就清除選取。若操作失敗，保留選取，方便重試。"
        >
          {selected ? (
            <BulkActionBar
              selection={['mail-1', 'mail-2', 'mail-3']}
              onClearSelection={() => setSelected(false)}
              actions={
                <Button variant="tertiary" size="md" startIcon={Archive} onClick={() => {
                  setSelected(false)
                  toast({ variant: 'success', title: '已封存 3 封郵件' })
                }}>封存</Button>
              }
            />
          ) : <Button variant="tertiary" onClick={() => setSelected(true)}>重新選取 3 封郵件</Button>}
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const ActionVariantRule: Story = {
  name: '動作變體規則（不用主要）',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="批次動作保持相同的強調程度"
        note="封存和刪除都用一般按鈕，以圖示和文字區分。刪除要先開啟確認視窗，最後確定刪除的按鈕才用紅色。"
      />
    </TutorialPage>
  ),
}

export const HintBannerRule: Story = {
  name: '提示橫幅 — 用 Alert 不自刻',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先選取本頁，再讓使用者決定是否跨頁"
        note="使用者可能只想處理眼前的 50 筆資料。提示要明確列出擴選後的總數，並讓人能清除選取。"
      >
        <ScopeHint />
      </TutorialRule>
    </TutorialPage>
  ),
}

function ScopeHint() {
  const [count, setCount] = useState(50)
  if (!count) return <Button variant="tertiary" onClick={() => setCount(50)}>選取本頁 50 筆</Button>
  return (
    <Alert
      variant="neutral"
      icon={Info}
      placement="fixed"
      dismissible={false}
      title={count === 50 ? (
        <>已選取本頁全部 50 筆。<Button variant="link" inline onClick={() => setCount(5370)}>選取全部 5,370 筆</Button></>
      ) : (
        <>已選取全部 5,370 筆。<Button variant="link" inline onClick={() => setCount(0)}>清除選取</Button></>
      )}
    />
  )
}
