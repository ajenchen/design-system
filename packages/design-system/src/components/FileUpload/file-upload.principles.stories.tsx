import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { X } from 'lucide-react'
import { FileUpload } from './file-upload'
import { LiveFileUpload } from './_file-upload-demo'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <p>需要從裝置選檔或接收拖放時，用 FileUpload。先看上傳是頁面的主要工作，還是表單中的附帶步驟。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>已有附件只需要查看時，用 FileViewer。只需列出檔名、進度或提供移除操作時，用 FileItem。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialRule
          title="匯入整批素材時，留出拖放區"
          note="拖放範圍清楚，使用者可以直接把多個檔案拖進頁面。"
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

export const DropzoneVisualRule: Story = {
  name: '拖放區外觀',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="讓虛線標出可以放開檔案的範圍"
        note="試著把一張圖片拖入再移出。邊框會換色，區塊維持原位，方便確認放開滑鼠的位置。"
      >
        <LiveFileUpload title="加入專案封面" accept="image/*" description="選取一張圖片，或直接拖到這裡" />
      </TutorialRule>
      <TutorialList>
        <li>保留虛線，讓拖放區和一般實線外框容易區分。拖入時不放大，也不加陰影。</li>
        <li>只改文案時使用 <code>title</code> 和 <code>description</code>。需要換圖示時，見<StoryLink kind="Design System/Components/FileUpload/展示" name="自訂內容">自訂內容</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const MultipleRule: Story = {
  name: '多選',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="再選一次時，舊檔要留下嗎？"
        note="單選或多選決定每批可收到幾個檔案。下一批要替換還是追加，由頁面管理清單。"
      >
        <TutorialList>
          <li>只保留一份<StoryLink kind="Design System/Components/FileUpload/展示" name="單檔上傳">履歷</StoryLink>時，新檔取代舊檔。一次拖入多檔，只接收第一個合格檔案。</li>
          <li><StoryLink kind="Design System/Components/FileUpload/展示" name="批次上傳">相簿</StoryLink>可以分批加入。第二批通過檢查的照片會接在第一批後面。</li>
        </TutorialList>
      </TutorialRule>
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

export const ErrorFeedbackRule: Story = {
  name: '檔案不合規格時如何提示',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="指出哪個檔案被拒絕，以及如何修正"
        note={<>拖一張 JPG 到<StoryLink kind="Design System/Components/FileUpload/展示" name="單檔上傳">履歷上傳區</StoryLink>，再試一份超過 5 MB 的 PDF。前者需要換格式，後者需要縮小檔案。用 <code>onReject</code> 取得檔名和原因。</>}
      />
    </TutorialPage>
  ),
}
