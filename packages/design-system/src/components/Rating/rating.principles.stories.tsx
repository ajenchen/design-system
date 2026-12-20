import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Heart } from 'lucide-react'
import { Rating } from './rating'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Rating/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

function LikeButton() {
  const [liked, setLiked] = React.useState(false)
  return <Button variant="text" iconOnly startIcon={Heart} aria-label="收藏" pressed={liked} onClick={() => setLiked((v) => !v)} />
}

const Example = ({ children }: { children: React.ReactNode }) => (
  <ExampleGroup align="start" className="w-80">{children}</ExampleGroup>
)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>讓顧客<StoryLink kind="Design System/Components/Rating/展示" name="包在 Field 內">為一次服務給分</StoryLink>，或在<StoryLink kind="Design System/Components/Rating/展示" name="商品列表平均分">商品列表顯示平均分</StoryLink>。</li>
          <li>一排星星只評一件事。若要分別評價餐點與服務，各用一個有明確標籤的評分欄。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>標記「熱門」或「新品」用 Tag。表示任務完成比例用 ProgressBar。</li>
          <li>星星超過七顆就得逐顆數。需要從 0 到 100 細調時，改用 Slider。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialRule title="收藏只需要兩種狀態" note="用一顆可切換的愛心按鈕，讓人加入或取消收藏。">
          <LikeButton />
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const InteractiveVsReadOnlyRule: Story = {
  name: '區分個人給分與平均分',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>顧客<StoryLink kind="Design System/Components/Rating/展示" name="包在 Field 內">送出評分</StoryLink>前可以改分，送出後只顯示結果。</li>
        <li><StoryLink kind="Design System/Components/Rating/展示" name="商品列表平均分">商品平均分</StoryLink>代表多人意見，永遠唯讀。自己的分數另設評分欄，避免改錯對象。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const WholeStarsAndCompact: Story = {
  name: '整顆星與精簡版',
  render: () => (
    <TutorialPage>
      <TutorialRule title="平均分要保留小數" note="同樣是 4.7 星，整排星星會四捨五入到 5 星。唯讀版顯示一位小數，有評論數時交給 count 加上千分位。">
        <Example>
          <Field mode="readonly">
            <FieldLabel>商品平均分</FieldLabel>
            <Rating value={4.7} count={12843} />
          </Field>
          <ExampleCaption>✅ 可以分辨 4.7 星和滿分</ExampleCaption>
        </Example>
        <Example>
          <Field>
            <FieldLabel>商品平均分</FieldLabel>
            <Rating defaultValue={4.7} />
          </Field>
          <ExampleCaption warn>❌ 看似滿分，還能點選改分</ExampleCaption>
        </Example>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const YellowStarConvention: Story = {
  name: '為什麼用黃色',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>黃色代表評分，灰色標出尚未點亮的星星。同一顆星用在收藏時容易混淆，<StoryLink kind="Design System/Components/Rating/設計原則" name="使用指引">收藏用愛心按鈕</StoryLink>。</li>
        <li>滑過只改變亮起的顆數。可在<StoryLink kind="Design System/Components/Rating/設計規格" name="色彩對照表">色彩對照表</StoryLink>查評分、唯讀和停用時的顏色。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
