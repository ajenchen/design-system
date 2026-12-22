import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { X } from 'lucide-react'
import { FileUpload } from './file-upload'
import { LiveFileUpload } from './_file-upload-demo'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { Button } from '@/design-system/components/Button/button'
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
          <li><StoryLink kind="Design System/Components/FileUpload/展示" name="批次上傳">相簿</StoryLink>允許多選，每批照片接在原有清單後。要換拖放區圖示也可參考此例。</li>
          <li>拒收時用 <code>onReject</code> 指出檔名和原因。試著分別把 JPG 和超過 5 MB 的 PDF 拖進履歷欄位，對照格式與大小限制。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>已有附件只需要查看時，用 FileViewer。只需列出檔名、進度或提供移除操作時，用 FileItem。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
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
    </TutorialPage>
  ),
}

export const DivisionOfLaborRule: Story = {
  name: '與 FileItem 的職責分工',
  render: () => {
    const [files, setFiles] = React.useState([
      { name: '季度計畫.pdf' },
      { name: '設計會議紀錄.docx' },
    ])
    return (
      <TutorialPage>
        <TutorialRule
          title="需要自行排列附件時，逐筆使用 FileItem"
          note={<>一般附件清單直接傳入 <code>files</code> 和 <code>onRemove</code>，即可使用<StoryLink kind="Design System/Components/FileUpload/展示" name="附件清單與移除">內建清單</StoryLink>。下例自行管理清單，選檔與移除仍分開處理。</>}
        >
          <div className="flex flex-col gap-1">
            <FileUpload
              multiple
              title="加入附件"
              description="任何檔案類型"
              onUpload={(accepted) =>
                setFiles((prev) => [
                  ...prev,
                  ...accepted.map((f) => ({ name: f.name })),
                ])
              }
            />
            {files.length > 0 && (
              // @layout-space-magic-ok: compact FileItem 清單列距 4px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值)
              <div className="flex flex-col gap-1">
                {files.map((f, i) => (
                  <FileItem
                    key={`${f.name}-${i}`}
                    mode="compact"
                    name={f.name}
                    actions={
                      <Button
                        variant="text"
                        size="xs"
                        iconOnly
                        startIcon={X}
                        aria-label={`移除 ${f.name}`}
                        onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                      />
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </TutorialRule>
      </TutorialPage>
    )
  },
}
