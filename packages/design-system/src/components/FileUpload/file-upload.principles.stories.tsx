import type { Meta, StoryObj } from '@storybook/react-vite'
import { LiveFileUpload } from './_file-upload-demo'
import { Field, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/FileUpload/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-lg' })

// ── Stories ───────────────────────────────────────────────────────────────────

// ── WhenToUse — 何時使用 FileUpload ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親
// 合併自舊 WhenToUse / WhenNotToUse / DropzoneVsButtonRule(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>從裝置選檔或接收拖放時，先決定一次收幾個檔案，再決定下一批如何處理。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/FileUpload/展示" name="單檔上傳">履歷</StoryLink>只取第一個合格檔案，新檔取代舊檔。</li>
          <li><StoryLink kind="Design System/Components/FileUpload/展示" name="附件清單與移除">工作附件</StoryLink>允許多選，每批檔案接在原有清單後面。</li>
          <li>拒收時用 <code>onReject</code> 指出檔名和原因。試著分別把 JPG 和超過 5 MB 的 PDF 拖進履歷欄位，對照格式與大小限制。</li>
        </TutorialList>

        <TutorialRule
          title="匯入整批素材時，留出拖放區"
          note="虛線標出放開檔案的範圍。拖入時邊框換色，區塊維持原位。"
        >
          <LiveFileUpload
            multiple
            accept="image/*"
            title="匯入設計圖片"
            description="拖曳圖片或點擊選取"
          />
        </TutorialRule>

        <TutorialRule
          title="填寫表單時，用按鈕附檔"
          note="附件只是其中一步。保留欄位旁的選檔按鈕，就不需要另占一整塊拖放空間。"
        >
          <FieldGroup className="w-full">
            <Field>
              <FieldLabel>申請人姓名</FieldLabel>
              <Input placeholder="王小明" />
            </Field>
            <Field>
              <FieldLabel>申請人身分證</FieldLabel>
              <div className="flex items-center gap-[var(--layout-space-tight)]">
                <Input className="flex-1" placeholder="A123456789" />
                <LiveFileUpload variant="button" buttonLabel="附上照片" accept="image/*" />
              </div>
            </Field>
          </FieldGroup>
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>要打開附件看內容時，用 <StoryLink kind="Design System/Components/FileViewer/設計原則" name="使用指引">FileViewer</StoryLink>。頁面不用上傳，只列出檔名、進度或提供移除操作時，用 <StoryLink kind="Design System/Components/FileItem/設計原則" name="使用指引">FileItem</StoryLink>。表單裡這一欄不能再改時，不用換元件，把<StoryLink kind="Design System/Components/FileUpload/設計規格" name="狀態行為">欄位設成唯讀</StoryLink>，就只留檔案清單。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>一般附件把檔案清單交給 FileUpload 就會列出來，也能移除。照片要靠縮圖辨認時，把 <code>fileListMode</code> 設成 <code>rich</code>。想在列上直接重試、點一下就開啟，或把照片和文件分開排，就自己用 FileItem 排清單。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
