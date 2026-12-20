// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScrollArea, ScrollBar } from './scroll-area'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/ScrollArea/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// ── Sample data ───────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>如果捲動長清單時，面板標題和底部按鈕都應留在原位，就只讓清單捲動。讓捲動區貼齊兩端邊界，把留白放在捲動內容內，才不會提前截斷文字。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>同一區裡再套一層捲動區，滾輪和鍵盤會有兩個可能的目標。可用 Tabs 分頁或 Accordion 收合次要內容，保留一個捲動區。短內容放得下時，直接顯示即可。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>需要逐一瀏覽所有項目時，保留可捲動的清單。只需提示還有幾項時，用 OverflowIndicator。</li>
          <li>DialogBody 與 SheetBody 已提供捲動功能，直接放入內容即可。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const OrientationChoice: Story = {
  name: '方向選擇',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>項目往下增加時，限制高度即可。例如<StoryLink kind="Design System/Components/ScrollArea/展示" name="垂直捲動 — Notion 側欄導覽">側欄導覽</StoryLink>。</li>
        <li>需要保留每欄寬度時，加入水平捲軸。例如<StoryLink kind="Design System/Components/ScrollArea/展示" name="水平捲動 — Stripe 寬欄位商品表">商品清單</StoryLink>，可左右捲動查閱各欄。</li>
        <li>寬度和高度都受限時，在同一區提供雙向捲動。例如<StoryLink kind="Design System/Components/ScrollArea/展示" name="雙向捲動 — GitHub PR 大型檢閱表">合併請求檢閱表</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const SolvesDataTableBug: Story = {
  name: '表格由哪一層捲動',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="表頭要固定，或有釘選欄時"
        note="讓 DataTable 自己捲動，表頭、表身和固定欄才能保持對齊。外面再套 ScrollArea 可能產生兩組捲軸。"
      />
      <TutorialRule
        title="整張表連同表頭一起捲動時"
        note={<>只有外層需要捲動的示範，才讓表格用 <code>maxHeight="none"</code> 展開所有列。可在<StoryLink kind="Design System/Components/ScrollArea/展示" name="垂直捲動 — Linear 議題清單">議題清單</StoryLink>查看效果。</>}
      />
    </TutorialPage>
  ),
}

export const OutOfScopeRule: Story = {
  name: '不該用 ScrollArea 的場景',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="單行標題放不下時"
        note="讀者只想辨認標題時，截斷文字並提供完整提示，比左右捲動更容易掃讀。"
      >
        <div className="w-[320px] flex flex-col gap-[var(--layout-space-loose)]">
          <ExampleGroup>
            <TruncatedText display="block" className="text-body">Stripe Atlas 新創設立方案 — 一次搞定公司設立、銀行帳戶、稅務與股權</TruncatedText>
            <ExampleCaption>文字截斷時，移入指標即可查看完整標題。</ExampleCaption>
          </ExampleGroup>
          <ExampleGroup>
            <ScrollArea className="w-full border border-border rounded-md bg-surface">
              <div className="whitespace-nowrap text-body px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]">
                Stripe Atlas 新創設立方案 — 一次搞定公司設立、銀行帳戶、稅務與股權
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
            <ExampleCaption warn>若開啟水平捲動，必須移到最右邊才能讀完。</ExampleCaption>
          </ExampleGroup>
        </div>
      </TutorialRule>

      <TutorialRule
        title="❌ 全頁捲動不用 ScrollArea"
        note="讓瀏覽器管理整頁的捲動位置，返回上一頁時才方便接著閱讀。"
      >
        <ExampleGroup className="w-[320px]">
          <ExampleCaption>閱讀整篇文章時，頁面直接隨內容增高。</ExampleCaption>
          <ExampleCaption>只有目錄比固定的側欄高時，才讓目錄單獨捲動。</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}
