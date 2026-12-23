import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { AlignCenter, AlignLeft, AlignRight, Calendar, LayoutGrid, List } from 'lucide-react'
import { SegmentedControl, SegmentedControlItem } from './segmented-control'
import { Button } from '@/design-system/components/Button/button'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SegmentedControl/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true })
// 範例只有一顆按鈕:範例維持自然寬度(naturalWidth),不逐顆寫 self-start(T15)
const TriggerRule = createTutorialRule({ examples: true, naturalWidth: true })

// ── UsageGuidance — 何時用 / 何時不用 / vs 近親元件 ─────────────────────────

const REVENUE_SUMMARY: Record<string, string> = {
  day: '今日營收 NT$ 18,240 · 較昨日 +3%',
  week: '本週營收 NT$ 128,400 · 較上週 +8%',
  month: '本月營收 NT$ 512,900 · 較上月 −2%',
}

// 二元開關的正確做法本身也要能按:按一下在「釘選 / 已釘選」之間切換(F-S2「畫面上看得到的按鈕都要能動」)
// 帶字、單獨一顆、狀態只靠它自己表達 → tertiary + pressed(../../patterns/action-bar/action-bar.spec.md「Variant 選擇 narrow scope」Standalone / labeled 列)
function PinButton() {
  const [pinned, setPinned] = useState(true)
  return <Button variant="tertiary" pressed={pinned} onClick={() => setPinned((v) => !v)}>{pinned ? '已釘選' : '釘選'}</Button>
}

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [period, setPeriod] = useState('week')
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialRule
            title="選項只有兩到五個，而且一次只選一個"
            note="切換日、週、月，更新的是同一份營收摘要。"
          >
            <ExampleGroup>
              <SegmentedControl value={period} onValueChange={setPeriod} aria-label="營收統計期間">
                <SegmentedControlItem value="day">日</SegmentedControlItem>
                <SegmentedControlItem value="week">週</SegmentedControlItem>
                <SegmentedControlItem value="month">月</SegmentedControlItem>
              </SegmentedControl>
              {/* 下方內容真的跟著變(稽核 M075:不放 chart 就放真的會變的內容) */}
              <p className="text-body text-foreground">{REVENUE_SUMMARY[period]}</p>
            </ExampleGroup>
          </TutorialRule>
          <TutorialRule
            title="整組圖示都好認，才只放圖示"
            note="只要有一個不好認，就整組加上文字。格狀圖示可能代表看板，也可能代表圖庫。"
          >
            <ExampleGroup>
              <ExampleCaption>文字對齊，滑過或聚焦時顯示名稱</ExampleCaption>
              <SegmentedControl aria-label="文字對齊" defaultValue="left" iconOnly>
                <SegmentedControlItem value="left" startIcon={AlignLeft} aria-label="靠左" />
                <SegmentedControlItem value="center" startIcon={AlignCenter} aria-label="置中" />
                <SegmentedControlItem value="right" startIcon={AlignRight} aria-label="靠右" />
              </SegmentedControl>
            </ExampleGroup>
            <ExampleGroup>
              <ExampleCaption>檢視方式，圖示旁直接寫名稱</ExampleCaption>
              <SegmentedControl aria-label="檢視模式" defaultValue="list">
                <SegmentedControlItem value="list" startIcon={List}>清單</SegmentedControlItem>
                <SegmentedControlItem value="board" startIcon={LayoutGrid}>看板</SegmentedControlItem>
                <SegmentedControlItem value="calendar" startIcon={Calendar}>行事曆</SegmentedControlItem>
              </SegmentedControl>
            </ExampleGroup>
          </TutorialRule>
          <TutorialList>
            <li>數量會影響選擇時才加上計數，例如先看有幾件工作進行中，再決定要不要查看明細。</li>
            <li>獨占一行時<StoryLink kind="Design System/Components/SegmentedControl/設計規格" name="尺寸對照表">平均分配寬度</StoryLink>，例如對話框裡的報表週期。同一行還有「今天」這類按鈕時，依內容決定寬度。</li>
          </TutorialList>
        </UsageSection>

        <UsageSection kind="whenNot">
          <TriggerRule
            title="單一功能的開關用切換按鈕"
            note="釘選只有開和關，再按一次就能取消。"
          >
            <PinButton />
          </TriggerRule>
          <TutorialList>
            <li>可同時選多項時用 Checkbox。</li>
            <li>四個季度原本能並排，只有工具列變窄時放不下，可改用標出目前季度的選單按鈕。</li>
            <li>十二個月份這類超過五個的選項用 Select，需要逐項閱讀說明用 RadioGroup。</li>
          </TutorialList>
        </UsageSection>

        <UsageSection kind="siblings">
          <DocText>訂單要出貨、顧客要分群、產品要管理庫存。各有操作工具的子頁用 <StoryLink kind="Design System/Components/Tabs/設計原則" name="使用指引">Tabs</StoryLink> 切換。</DocText>
        </UsageSection>
      </TutorialPage>
    )
  },
}
