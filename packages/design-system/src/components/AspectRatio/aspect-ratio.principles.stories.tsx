import type { Meta, StoryObj } from '@storybook/react-vite'
import { AspectRatio } from './aspect-ratio'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * AspectRatio 設計原則——何時用 / 不用 / 如何選 ratio / 與 Skeleton 分界。
 * 完整規則見 `aspect-ratio.spec.md`。
 */

const meta: Meta = {
  title: 'Design System/Components/AspectRatio/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>欄寬能決定圖片高度時，先用比例框留位。<StoryLink kind="Design System/Components/AspectRatio/展示" name="商品縮圖載入前後">商品列表</StoryLink>的名稱和價格放在框外。輪播的每張圖用相同比例，切換時高度才會固定。</DocText>
        <DocText>先看<StoryLink kind="Design System/Components/AspectRatio/設計規格" name="標準比例視覺對照">五種裁切範圍</StoryLink>，選能保留主體的比例。人像常用 3:4，方格縮圖用 1:1，商品照用 4:3，影片用 16:9。橫幅可用 21:9，先確認上下裁切後還看得清主體。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>圖片已有固定寬高，或版面已指定高度，直接放入圖片即可。再套一層比例框可能讓內容溢出。</li>
          <li>文字和表單需要隨換行增高。讓內容撐開區塊，避免窄螢幕上文字超出邊界。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>要提示資料正在載入，可在比例框裡放 <StoryLink kind="Design System/Components/AspectRatio/設計原則" name="灰底占位與 Skeleton 的分界">Skeleton</StoryLink>。確認沒有資料時，用 Empty 說明原因。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ChildrenFillRule: Story = {
  name: '裁滿畫面或保留全圖',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="原圖和外框比例不同時，先決定能不能裁切"
        note={<>在圖片上設定 <code>w-full h-full</code>，再選擇縮放方式。以下把同一張 4:3 商品照放入方框。</>}
      >
        <ExampleGroup className="w-[240px] max-w-full">
          <AspectRatio ratio={1} className="bg-muted rounded-md overflow-hidden">
            <img src="https://picsum.photos/seed/demo-558/600/450" alt="黑膠唱盤" className="w-full h-full object-cover" />
          </AspectRatio>
          <ExampleCaption><code>object-cover</code> 裁掉左右兩側，縮圖填滿整格。</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup className="w-[240px] max-w-full">
          <AspectRatio ratio={1} className="bg-muted rounded-md overflow-hidden">
            <img src="https://picsum.photos/seed/demo-558/600/450" alt="黑膠唱盤" className="w-full h-full object-contain" />
          </AspectRatio>
          <ExampleCaption><code>object-contain</code> 保留整張照片，上下留白。</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const PlaceholderAndSkeleton: Story = {
  name: '灰底占位與 Skeleton 的分界',
  render: () => (
    <TutorialPage>
      <TutorialRule title="需要提示使用者等待嗎？" note="兩種做法都能保留影片封面的高度。">
        <ExampleGroup className="w-[320px] max-w-full">
          <AspectRatio ratio={16 / 9} className="bg-muted rounded-md" />
          <ExampleCaption>只需預留位置時，加上 <code>bg-muted</code> 作為底色。</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup className="w-[320px] max-w-full">
          <AspectRatio ratio={16 / 9} className="rounded-md overflow-hidden">
            <Skeleton className="w-full h-full" />
          </AspectRatio>
          <ExampleCaption>需要提示正在載入時，讓 Skeleton 填滿比例框。</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}
