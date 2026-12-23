// @principles-rationale:(依據 split-button.spec.md)單一 `UsageGuidance`(何時用 / 何時不用 / 和相近元件怎麼選)。
// SplitButton 只有一個決策維度(這個動作有沒有「最常用的那一個」加上幾種同類做法),四型與接縫住設計規格頁。
// @overlay-open-skip: 這一頁教的是該用哪一種鈕(收起時的樣子);選單打開的樣子看展示頁「開啟狀態」,預設打開會蓋住旁邊的對照(2026-12-22)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChevronDown, Copy, FileSpreadsheet, FileText, LayoutTemplate, MoreVertical, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { SplitButton } from './split-button'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * SplitButton 設計原則 —— 何時用 / 何時不用 / 和相近元件怎麼選。完整規則見 `split-button.spec.md`。
 */
const meta: Meta = {
  title: 'Design System/Components/SplitButton/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

/** 建立任務的其他做法(同一件事) */
const CreateMenu = () => (
  <>
    <DropdownMenuItem startIcon={LayoutTemplate}>從範本建立</DropdownMenuItem>
    <DropdownMenuItem startIcon={Upload}>從 CSV 匯入</DropdownMenuItem>
  </>
)

/** 匯出報表的其他格式(同一件事) */
const ExportMenu = () => (
  <>
    <DropdownMenuItem startIcon={FileText}>匯出 PDF</DropdownMenuItem>
    <DropdownMenuItem startIcon={FileText}>匯出 CSV</DropdownMenuItem>
  </>
)

/** 一筆任務的操作(彼此無關) */
const RowActions = () => (
  <>
    <DropdownMenuItem startIcon={Pencil}>重新命名</DropdownMenuItem>
    <DropdownMenuItem startIcon={Copy}>建立副本</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem startIcon={Trash2} className="text-error">刪除</DropdownMenuItem>
  </>
)

// @overlay-open-skip: 兩處整顆開選單的鈕只給人比收合時的樣子(有沒有箭頭);選單打開的樣子由 split-button.stories.tsx 的 OpenSnapshot 與
// DropdownMenu 的 OpenSnapshot 截到
export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule
          title="最常用的做法一鍵完成，其他做法收進箭頭"
          note="大多數時候使用者只是要一筆空白任務，點左半就建立；偶爾要從範本或匯入，才打開箭頭。"
        >
          <SplitButton variant="primary" startIcon={Plus} menuLabel="更多建立方式" menu={<CreateMenu />}>建立任務</SplitButton>
          <ExampleCaption>選單裡都是「建立任務」的其他做法，左半永遠是最常用的那一個。</ExampleCaption>
        </TutorialRule>
        <TutorialRule
          title="次要的動作沿用預設外觀"
          note="匯出和旁邊的「篩選」同一等級，不指定 variant 就是 tertiary。整頁最主要的動作才用 primary。"
        >
          <ButtonGroup>
            <Button variant="tertiary">篩選</Button>
            <SplitButton startIcon={FileSpreadsheet} menuLabel="其他匯出格式" menu={<ExportMenu />}>匯出 Excel</SplitButton>
          </ButtonGroup>
          <ExampleCaption>最常用的 Excel 放左半，PDF 和 CSV 收進箭頭。</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 選單裡的項目彼此無關"
          note="重新命名、建立副本、刪除沒有誰是「最常用」，放進主鈕會讓人以為左半會做某件事。"
        >
          <SplitButton menuLabel="其他操作" menu={<RowActions />}>重新命名</SplitButton>
          <ExampleCaption warn>使用者要先讀懂左半是重新命名，才敢點。</ExampleCaption>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="tertiary" endIcon={ChevronDown}>任務操作</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent><RowActions /></DropdownMenuContent>
          </DropdownMenu>
          <ExampleCaption>改用會開選單的 Button：按哪裡都開選單。</ExampleCaption>
        </TutorialRule>
        <TutorialRule
          title="❌ 兩個動作份量差不多"
          note="「建立任務」和「匯入」一樣常用時，藏進選單的那個每次都要多點一次。"
        >
          <SplitButton variant="primary" startIcon={Plus} menuLabel="更多建立方式" menu={<DropdownMenuItem startIcon={Upload}>匯入</DropdownMenuItem>}>
            建立任務
          </SplitButton>
          <ExampleCaption warn>每次匯入都要先打開箭頭，多點一次。</ExampleCaption>
          <ButtonGroup>
            <Button variant="primary" startIcon={Plus}>建立任務</Button>
            <Button variant="tertiary" startIcon={Upload}>匯入</Button>
          </ButtonGroup>
          <ExampleCaption>兩顆按鈕並排，各一鍵。</ExampleCaption>
        </TutorialRule>
        <TutorialRule
          title="❌ 只有一半不能用"
          note="沒有改動時「儲存」不能按，「另存新版本」還是可以。SplitButton 只能整組停用，只灰一半會分不出哪一半能按。"
        >
          <SplitButton variant="primary" disabled disabledReason="目前沒有可以儲存的變更" menuLabel="其他儲存方式" menu={<DropdownMenuItem>另存新版本</DropdownMenuItem>}>
            儲存
          </SplitButton>
          <ExampleCaption warn>整組停用後，「另存新版本」也打不開。</ExampleCaption>
          <ButtonGroup>
            <Button variant="primary" disabled disabledReason="目前沒有可以儲存的變更">儲存</Button>
            <Button variant="tertiary">另存新版本</Button>
          </ButtonGroup>
          <ExampleCaption>拆成兩顆按鈕，只停用「儲存」。</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>整顆都開選單、箭頭只是指示：有字用 Button 加 <code>endIcon</code>，只有圖示用 <code>iconOnly</code> 的 ⋯（不畫箭頭）。</li>
          <li>SplitButton 的箭頭是第二顆鈕，所以只有圖示的那一型也畫箭頭。</li>
          <li>危險動作不放進 SplitButton，用 Button 的 <code>danger</code>。</li>
          <li>選一個值（排序、檢視方式）用 Select 或 SegmentedControl，不用 SplitButton。</li>
        </TutorialList>
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button iconOnly startIcon={MoreVertical} aria-label="任務操作" /></DropdownMenuTrigger>
            <DropdownMenuContent><RowActions /></DropdownMenuContent>
          </DropdownMenu>
          <ExampleCaption>只有圖示、整顆開選單的 ⋯ 不畫箭頭。</ExampleCaption>
        </div>
        <StoryLink kind="Design System/Components/SplitButton/設計規格" name="元件總覽">查看四型的接縫與箭頭鈕的寬</StoryLink>
      </UsageSection>
    </TutorialPage>
  ),
}
