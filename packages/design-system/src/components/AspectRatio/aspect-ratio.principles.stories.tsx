import type { Meta, StoryObj } from '@storybook/react-vite'
import { AspectRatio } from './aspect-ratio'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * AspectRatio 設計原則——何時用 / 不用 / 如何選 ratio / 裁滿或保留全圖。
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
        <DocText>先<StoryLink kind="Design System/Components/AspectRatio/設計規格" name="元件檢閱器">切換五種比例</StoryLink>看照片被裁掉哪裡，選能保留主體的比例。人像和手機直式截圖用 3:4，方格縮圖用 1:1，商品照用 4:3，影片用 16:9。橫幅可用 21:9，先確認上下裁切後還看得清主體。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>圖片已有固定寬高，或版面已指定高度，直接放入圖片即可。再套一層比例框可能讓內容溢出。</li>
          <li>文字和表單需要隨換行增高。讓內容撐開區塊，避免窄螢幕上文字超出邊界。比例框不會自動裁掉多出的內容，要裁切就加 <code>overflow-hidden</code>。</li>
          <li>Chart 自帶 16:9，直接放進頁面。要別的比例時，直接給圖表 <code>className</code>，例如 <code>aspect-[2/1]</code>。要跟旁邊的圖片用同一個比例框時，把圖表直接放進去，會照框的比例填滿。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>要提示資料正在載入，在比例框裡放 Skeleton 並讓它填滿整格。只需先留位置時，替比例框加上 <code>bg-muted</code> 底色即可。確認沒有資料時，用 Empty 說明原因。</DocText>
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
