// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse(含近親對照)into single 使用指引 story per refactor task (2026-04-26)
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Folder, FileText, Image } from 'lucide-react'
import { TreeView, TreeItem } from './tree-view'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/TreeView/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>需要逐層瀏覽資料，又要保留其他已展開的分支時，用 TreeView。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/TreeView/展示" name="檔案瀏覽">檔案瀏覽</StoryLink>可同時展開兩個資料夾，比對裡面的檔案。</li>
          <li><StoryLink kind="Design System/Components/TreeView/展示" name="步驟引導">步驟引導</StoryLink>可展開大步驟，直接前往要修改的子步驟。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <p>資料只有一層時，用清單就能列出所有項目。需要比較訂單金額、日期等欄位時，改用 DataTable。</p>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>固定的單層主導覽用 SidebarMenu。使用者可以建立或巢狀排列的專案，見<StoryLink kind="Design System/Components/Sidebar/設計原則" name="SidebarMenu vs TreeView 的選擇">側欄的選擇原則</StoryLink>。</li>
          <li>展開標題閱讀內文用 Accordion。若一次只讀一段，可設定為單一展開。</li>
          <li>依序完成一組沒有子層的步驟，用 Steps 呈現進度。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ExpandSelectSeparationRule: Story = {
  name: '展開資料夾與選取資料夾的差別',
  render: () => {
    const [selected, setSelected] = React.useState<Set<string>>(new Set(['resume']))
    return (
      <TutorialPage>
        <TutorialRule
          title="點箭頭展開資料夾，點名稱選取項目"
          note="試著收合 Photos，Resume.pdf 仍會保持選取。再點 Photos 的名稱，選取會移到資料夾，資料夾仍然收合。"
        >
          {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
          <div className="border border-border rounded-md py-2 w-80">
            <TreeView aria-label="展開與選取行為範例" selectedIds={selected} onSelectedChange={setSelected} defaultExpandedIds={['docs', 'photos']}>
              <TreeItem id="docs" label="Documents" icon={Folder}>
                <TreeItem id="resume" label="Resume.pdf" icon={FileText} />
                <TreeItem id="photos" label="Photos" icon={Folder}>
                  <TreeItem id="beach" label="beach.jpg" icon={Image} />
                </TreeItem>
              </TreeItem>
            </TreeView>
          </div>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const IndentRule: Story = {
  name: '同一層的檔案和資料夾如何對齊',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="同一層的名稱要對齊"
        note="檔案會自動留出箭頭的位置。即使只有「社群貼文」可以展開，它的名稱也會和「活動主視覺.png」對齊。"
      >
        {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
        <div className="border border-border rounded-md py-2 w-80">
          <TreeView aria-label="行銷素材資料夾樹" defaultExpandedIds={['assets', 'social']}>
            <TreeItem id="assets" label="行銷素材" icon={Folder}>
              <TreeItem id="hero" label="活動主視覺.png" icon={Image} />
              <TreeItem id="social" label="社群貼文" icon={Folder}>
                <TreeItem id="story" label="限動範本.psd" icon={FileText} />
              </TreeItem>
            </TreeItem>
          </TreeView>
        </div>
      </TutorialRule>

      <TutorialRule
        title="❌ 只給部分項目加圖示"
        note="拿掉「活動主視覺.png」的圖示後，檔名就會往左移，容易被看成上一層。同一層要一起加上或一起省略圖示。"
      >
        {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
        <div className="border border-border rounded-md py-2 w-80">
          <TreeView aria-label="缺少檔案圖示的行銷素材" defaultExpandedIds={['assets', 'social']}>
            <TreeItem id="assets" label="行銷素材" icon={Folder}>
              <TreeItem id="hero" label="活動主視覺.png" />
              <TreeItem id="social" label="社群貼文" icon={Folder}>
                <TreeItem id="story" label="限動範本.psd" icon={FileText} />
              </TreeItem>
            </TreeItem>
          </TreeView>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}
