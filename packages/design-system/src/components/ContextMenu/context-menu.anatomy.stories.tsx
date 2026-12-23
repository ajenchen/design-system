// @anatomy-rationale:
//   ColorMatrix / SizeMatrix / Inspector N/A — 選單的外觀、尺寸、項目狀態全是 DropdownMenu 的(context-menu.spec.md「定位」),本元件沒有自己的 variant / size / color:
//   一般列看 Menu「設計規格」的尺寸與色彩對照表;危險項目、列尾、群組標題與浮層看 DropdownMenu「設計規格」。
//   本檔保留 Overview + StateBehavior(怎麼打開、開在哪裡)+ Accessibility(怎麼收起、焦點去哪)三則。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocPre, DocTable, DocText, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/ContextMenu/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="觸發區與選單"
        description={<><code>ContextMenu</code> 管理開關與位置。用 <code>ContextMenuTrigger</code> 指定觸發區，將選項放入 <code>ContextMenuContent</code>。選單列和浮層的樣子與 DropdownMenu 相同，見<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>和<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="色彩對照表">色彩對照表</StoryLink>。兩層觸發區疊在一起時，只會打開最裡面那一個。</>}
      >
        <DocPre>{`ContextMenu
  ContextMenuTrigger asChild → <列 / 分頁鈕 / 卡片>
  ContextMenuContent
    DropdownMenuItem / CheckboxItem / RadioGroup / Sub / Label / Separator / Group`}</DocPre>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
            <thead><tr><Th>零件</Th><Th>Prop</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>ContextMenu</Td><Td mono>onOpenChange</Td><Td mono>—</Td><Td>開關變化時通知。開啟位置由操作決定，不提供 open 或 defaultOpen。</Td></tr>
              <tr><Td mono>ContextMenu</Td><Td mono>modal</Td><Td mono>false</Td><Td>點選單外的按鈕會同時收起選單並觸發該按鈕。</Td></tr>
              <tr><Td mono>ContextMenuTrigger</Td><Td mono>asChild</Td><Td mono>false</Td><Td>將觸發行為加到唯一的子元素上，預設包一層 span。</Td></tr>
              <tr><Td mono>ContextMenuTrigger</Td><Td mono>anchor</Td><Td mono>pointer</Td><Td>選單對齊什麼。列、卡片用 pointer，開在指標旁；按鈕、分頁用 trigger，位置和左鍵選單一樣。</Td></tr>
              <tr><Td mono>ContextMenuTrigger</Td><Td mono>disabled</Td><Td mono>false</Td><Td>停用自訂選單，保留瀏覽器原有的右鍵選單。</Td></tr>
              <tr><Td mono>ContextMenuContent</Td><Td mono>size / minWidth / maxHeight</Td><Td mono>同 DropdownMenuContent</Td><Td>位置由元件決定，無法指定 side、align 或 sideOffset。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// 打開方式 × 位置:本元件跟 DropdownMenu 不同的地方;可操作的範例在展示「檔案清單右鍵」。
export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="打開方式與位置">
        <DocTable>
            <thead><tr><Th>打開方式</Th><Th>錨點</Th><Th>選單位置</Th><Th>焦點</Th></tr></thead>
            <tbody>
              <tr><Td>右鍵</Td><Td>指標位置</Td><Td mono>side=right · sideOffset=2 · align=start</Td><Td>選單本身，未選取任何項目</Td></tr>
              <tr><Td>觸控 / 筆長按 700ms</Td><Td>按下位置</Td><Td>同右鍵</Td><Td>同右鍵。放開時不觸發點擊。</Td></tr>
              <tr><Td>Shift+F10 / 選單鍵</Td><Td>焦點元素的起始邊</Td><Td mono>side=bottom · sideOffset=8 · align=start</Td><Td>第一項</Td></tr>
            </tbody>
          </DocTable>
          <DocText>上表是 <code>anchor="pointer"</code>。按鈕、分頁用 <code>anchor="trigger"</code>，不論怎麼打開，選單都對齊它自己。</DocText>
          <DocText>長按時手指移動一小段就算拖曳。還沒打開的選單不會開，已經打開的會收起。</DocText>
          <DocText>在<StoryLink kind="Design System/Components/ContextMenu/展示" name="檔案清單右鍵">檔案</StoryLink>上按右鍵，或聚焦檔案後按 Shift+F10，可以對照兩種位置。</DocText>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection
      title="和下拉選單不同的地方"
      description={<>選單裡的按鍵和讀屏與<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="無障礙與鍵盤">下拉選單</StoryLink>相同。用 Shift+F10 或選單鍵打開的位置見<StoryLink kind="Design System/Components/ContextMenu/設計規格" name="狀態行為">狀態行為</StoryLink>。</>}
    >
      <DocTable>
          <thead><tr><Th>項目</Th><Th>行為</Th></tr></thead>
          <tbody>
            <tr><Td>觸發區</Td><Td>保留觸發元素原有語意。定位用的透明元素設為 aria-hidden，不攔截點擊或取得焦點。</Td></tr>
            <tr><Td>Tab / Shift+Tab</Td><Td>收起所有層。焦點移到開啟者的下一站或上一站。開啟處無法聚焦時，從該元素在文件裡的位置算起。</Td></tr>
            <tr><Td>在外面捲動</Td><Td>收起選單，免得它停在原處卻指向另一筆資料。焦點回到開啟者，頁面維持捲動後的位置。</Td></tr>
            <tr><Td>選了項目之後</Td><Td>焦點回到開啟者。開啟的那一列被刪掉時，移到下一列，沒有下一列就移到上一列。選了會開對話框的項目時，對話框關閉後才回到開啟者。</Td></tr>
          </tbody>
        </DocTable>
    </ExampleSection>
  ),
}
