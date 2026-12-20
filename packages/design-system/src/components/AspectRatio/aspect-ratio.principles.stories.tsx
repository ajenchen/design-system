import type { Meta, StoryObj } from '@storybook/react-vite'
import { AspectRatio } from './aspect-ratio'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <p>如果知道欄寬就能算出圖片該有多高，可先用 AspectRatio 留位。商品列表只需固定縮圖的比例，名稱和價格放在框外。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>圖片已有固定寬高，或版面已指定高度，直接放入圖片即可。再套一層比例框可能讓內容溢出。</li>
          <li>文字和表單需要隨換行增高。讓內容撐開區塊，避免窄螢幕上文字超出邊界。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <p>要提示資料正在載入，可在比例框裡放 <StoryLink kind="Design System/Components/AspectRatio/設計原則" name="灰底占位與 Skeleton 的分界">Skeleton</StoryLink>。確認沒有資料時，用 Empty 說明原因。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const RatioChoice: Story = {
  name: '如何選長寬比',
  render: () => (
    <TutorialPage>
      <p>先看哪些部分必須入鏡。輪播中每張圖採用相同比例，切換時才不會改變高度。</p>
      <TutorialList>
        <li>直式人像或手機畫面選 3:4。要把不同方向的縮圖排成方格，選 1:1。</li>
        <li>商品照需要保留上下細節，選 4:3。影片和導覽截圖通常沿用原畫面的 16:9。</li>
        <li>頁首橫幅想多留空間給下方內容，可用 21:9。先確認上下裁切後仍看得到主體。</li>
      </TutorialList>
      <StoryLink kind="Design System/Components/AspectRatio/設計規格" name="標準比例視覺對照">比較同一張照片的五種裁切範圍</StoryLink>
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
