// @story-history: hasInteractiveStates 的 Disabled / States 由 anatomy.stories.tsx StateBehavior auto-compile owns(2026-05-15 F-migration);showcase 層展示真實上傳 / 自訂內容情境。
import type { Meta } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { useRef, useState } from 'react'
import { Download, Image as ImageIcon, Link2, Paperclip } from 'lucide-react'
import { FileUpload, type FileUploadStatus } from './file-upload'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/design-system/components/Field/field'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { useDemoFiles, RejectedAlert } from './_file-upload-demo'

const meta: Meta<typeof FileUpload> = {
  title: 'Design System/Components/FileUpload/展示',
  tags: ['autodocs'],
  component: FileUpload,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '把本機檔案加入表單或工作區時，用 FileUpload。頁面不用上傳、只要列出附件時，用 FileItem。以下範例只在頁面上模擬上傳結果。' } },
  },
}
export default meta

const noop = () => {}

// 超過上限的檔案另行通知，避免同一批允許加入的檔案清掉提示。
function reportOversizedAttachments(files: File[]) {
  toast({ variant: 'error', title: '以下檔案超過 20 MB', description: files.map(file => file.name).join('、') })
}

// 單檔上傳:履歷(PDF / Word),5 MB 上限 — LinkedIn / 104 Job 慣例
// 選檔後列出那一個檔(單檔:再選一次就換掉)、可移除;格式或大小不符時欄位下方出錯誤提示(稽核 L069)
export const ResumeUpload = {
  name: '單檔上傳',
  parameters: { docs: { description: { story: '再選一次會換掉原本的檔案。格式不符或超過 5 MB 時，下方會列出沒收下的檔名和原因。' } } },
  render: () => {
    const resume = useDemoFiles({ single: true })
    return (
      <div className="max-w-lg flex flex-col gap-[var(--layout-space-tight)]">
        <FileUpload
          accept=".pdf,.doc,.docx"
          maxSize={5_000_000}
          title="上傳你的履歷"
          description="PDF 或 Word，檔案上限 5 MB"
          files={resume.files}
          fileListMode="compact"
          onUpload={resume.onUpload}
          onRemove={resume.onRemove}
          onReject={resume.onReject}
        />
        <RejectedAlert rejected={resume.rejected} limit="5 MB" />
      </div>
    )
  },
}

// WithUploadedList retired 2026-04-24(Dim 24 redundancy):教同樣「upload → list display」flow
// WithFileList(DS-canonical built-in `files` prop),保留 display story 重複 principle。Consumer
// 不傳 `files` 則自動回 pre-2026-04-24 consumer-composed pattern(無須 story 示範「不傳 prop」)。

// 檔案列的產品動作(file-upload.spec.md「檔案列的產品動作」):已存在的檔才有「下載」「複製連結」,上傳中 / 失敗的那列回 null。
// 每一顆照 FileItem 規格 Button iconOnly text xs + 帶檔名的讀屏名稱;按了跳一則通知(點了會有反應,UD-A16)。
const attachmentActions = (file: FileUploadStatus) =>
  file.status === 'uploading' || file.status === 'error' ? null : (
    <>
      <Button iconOnly variant="text" size="xs" startIcon={Download} aria-label={`下載 ${file.name}`} onClick={() => toast({ title: `已開始下載 ${file.name}` })} />
      <Button iconOnly variant="text" size="xs" startIcon={Link2} aria-label={`複製 ${file.name} 的連結`} onClick={() => toast({ title: '已複製連結', description: file.name })} />
    </>
  )

// 內建 `files`:傳完的檔案是已上傳的靜態樣式,傳送中與失敗才有進度條和狀態圖示
// `withActions`:同一份清單加上產品動作(只給「檔案清單鍵盤走法驗證」用,展示的那則照舊不帶)
const FileListDemo = ({ withActions = false, mode = 'compact' }: { withActions?: boolean; mode?: 'compact' | 'rich' }) => {
    type UploadItem = { id: string; name: string; size?: number; status?: 'uploading' | 'completed' | 'error'; progress?: number; description?: string }
    const [items, setItems] = useState<UploadItem[]>([
      { id: '1', name: '2026-Q1-report.pdf', size: 2_500_000, status: 'completed' },
      { id: '2', name: 'cover-image.png', size: 1_200_000, status: 'uploading', progress: 68 },
      { id: '3', name: '財務附註.xlsx', status: 'error', description: '網路中斷，請移除後重新選取。' },
    ])
    return (
      <div className="max-w-lg">
        <FileUpload
          multiple
          title="上傳附件"
          description="每個附件最多 20 MB"
          onReject={reportOversizedAttachments}
          maxSize={20_000_000}
          files={items}
          fileListMode={mode}
          fileActions={withActions ? attachmentActions : undefined}
          onRemove={(id) => setItems((prev) => prev.filter((i) => i.id !== id))}
          onUpload={(accepted) =>
            setItems((prev) => [
              ...prev,
              ...accepted.map((f, i) => ({
                id: `new-${Date.now()}-${i}`, // @nondeterministic-ok: 使用者操作後才產生,初次渲染和截圖都不會有(見 check_story_determinism.sh)
                name: f.name,
                size: f.size,
                status: 'completed' as const,
              })),
            ])
          }
        />
        <Toaster />
      </div>
    )
}


export const WithFileList = {
  name: '附件清單與移除',
  args: { mode: 'compact' },
  argTypes: { mode: { name: '清單樣式', control: { type: 'radio', labels: { compact: '緊湊', rich: '豐富' } }, options: ['compact', 'rich'] } },
  parameters: { docs: { description: { story: '一次可以選多個檔案，新檔案接在清單後面。傳完的檔案只留檔名，傳送中和失敗才有進度條。這份清單沒有重試，失敗時先移除那一列，再選同一個檔案。移除後，觀察鍵盤焦點移到哪一個檔案。' } } },
  render: ({ mode }: { mode: 'compact' | 'rich' }) => <FileListDemo mode={mode} />,
}

// 議題附件區(專案管理工具議題頁的「附件」區塊):標題列右側「新增附件」經 `openRef` 打開拖放區同一個選檔視窗;
// 已上傳的附件每列有「下載」「複製連結」兩個產品動作(`fileActions`),移除鈕固定在最尾端(file-upload.spec.md「從產品自己的按鈕開檔」「檔案列的產品動作」)。
const ISSUE_ATTACHMENTS: FileUploadStatus[] = [
  { id: 'att-login-error', name: '登入失敗-錯誤畫面.png', size: 842_000 },
  { id: 'att-api-log', name: 'API 回應紀錄-2026-11-28.json', size: 12_400 },
]

function IssueAttachments() {
  const openRef = useRef<(() => void) | null>(null)
  const [files, setFiles] = useState<FileUploadStatus[]>(ISSUE_ATTACHMENTS)
  return (
    <div className="max-w-lg flex flex-col gap-[var(--layout-space-tight)]">
      <div className="flex items-center justify-between gap-[var(--layout-space-tight)]">
        <h3 className="text-body-lg font-medium text-foreground">附件</h3>
        <Button variant="tertiary" size="sm" startIcon={Paperclip} onClick={() => openRef.current?.()}>新增附件</Button>
      </div>
      <FileUpload
        openRef={openRef}
        multiple
        maxSize={20_000_000}
        title="將檔案拖到這裡，或點擊選取"
        description="可加入截圖與紀錄檔，每個檔案最多 20 MB"
        onReject={reportOversizedAttachments}
        files={files}
        fileListMode="compact"
        fileActions={attachmentActions}
        onRemove={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
        onUpload={(accepted) =>
          setFiles((prev) => [
            ...prev,
            ...accepted.map((f, i) => ({ id: `att-${Date.now()}-${i}`, name: f.name, size: f.size })), // @nondeterministic-ok: 使用者操作後才產生,初次渲染和截圖都不會有(見 check_story_determinism.sh)
          ])
        }
      />
      <Toaster />
    </div>
  )
}

export const OpenFromPageAndFileActions = {
  name: '頁首開檔與列上動作',
  parameters: {
    docs: { description: { story: '按「新增附件」或點擊拖放區，都能開啟同一個選檔視窗。列尾提供下載、複製連結與移除，前兩項以通知模擬。' } },
  },
  render: () => <IssueAttachments />,
}

// 合約封存後的附件區:上傳停用,但已簽署的檔仍可下載(只有 fileActions、沒有 onRemove 的清單)。只給下方驗證用。
function ArchivedContractAttachments() {
  const openRef = useRef<(() => void) | null>(null)
  return (
    <div data-archived-contract="" className="max-w-lg flex flex-col gap-[var(--layout-space-tight)]">
      <div className="flex items-center justify-between gap-[var(--layout-space-tight)]">
        <h3 className="text-body-lg font-medium text-foreground">合約附件(已封存)</h3>
        <Button variant="tertiary" size="sm" startIcon={Paperclip} onClick={() => openRef.current?.()}>補上簽署頁</Button>
      </div>
      <FileUpload
        openRef={openRef}
        disabled
        title="合約已封存,不能再上傳"
        description="要補件請先解除封存"
        files={[{ id: 'signed-contract', name: '2026-採購合約-已簽署.pdf', size: 1_250_000 }]}
        fileListMode="compact"
        fileActions={attachmentActions}
      />
    </div>
  )
}

// 頭像還在伺服器處理(loading):產品的「更換頭像」呼叫 openRef 也不開(防重送)。只給下方驗證用 ——
// 停用那一則另有原生 disabled 的選檔輸入擋著,只有這一則量得到開檔函式自己的擋法。
function AvatarProcessing() {
  const openRef = useRef<(() => void) | null>(null)
  return (
    <div data-avatar-processing="" className="max-w-lg flex flex-col items-start gap-[var(--layout-space-tight)]">
      <Button variant="tertiary" size="sm" startIcon={ImageIcon} onClick={() => openRef.current?.()}>更換頭像</Button>
      <FileUpload openRef={openRef} loading loadingTitle="頭像處理中…" accept="image/*" />
    </div>
  )
}

// 開檔入口與列上動作的契約 probe(file-upload.spec.md「從產品自己的按鈕開檔」「檔案列的產品動作」):
// openRef 開的是 FileUpload 自己那一個選檔輸入、停用 / 載入中不開;列尾順序;只有 fileActions 的清單也是一個 Tab 停靠點。只屬測試,不寄生在展示 story。
export const OpenAndFileActionsContract = {
  name: '頁首開檔與列上動作驗證',
  // @example-basis: packages/design-system/src/components/FileUpload/file-upload.spec.md「從產品自己的按鈕開檔」一個開檔入口:`disabled` 或 `loading` 時呼叫不開
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <IssueAttachments />
      <ArchivedContractAttachments />
      <AvatarProcessing />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)
    const archived = canvasElement.querySelector<HTMLElement>('[data-archived-contract]')!
    const processing = canvasElement.querySelector<HTMLElement>('[data-avatar-processing]')!
    const [openInput, archivedInput, processingInput] = Array.from(canvasElement.querySelectorAll<HTMLInputElement>('input[type="file"]'))
    // 數每個選檔輸入收到幾次 click;攔下預設動作,真瀏覽器裡也不會跳出系統視窗
    const clicks = new Map<HTMLInputElement, number>([[openInput, 0], [archivedInput, 0], [processingInput, 0]])
    for (const input of clicks.keys()) input.addEventListener('click', (event) => { clicks.set(input, clicks.get(input)! + 1); event.preventDefault() })
    // 產品的「新增附件」→ FileUpload 自己那一個選檔輸入被點一次(同一條開檔路,不是另一個 input)
    await userEvent.click(canvas.getByRole('button', { name: '新增附件' }))
    await expect(clicks.get(openInput)).toBe(1)
    // 停用 / 載入中的 FileUpload:產品的按鈕呼叫 openRef 也不開
    await userEvent.click(within(archived).getByRole('button', { name: '補上簽署頁' }))
    await expect(clicks.get(archivedInput)).toBe(0)
    await userEvent.click(within(processing).getByRole('button', { name: '更換頭像' }))
    await expect(clicks.get(processingInput)).toBe(0)
    // 列尾順序:產品動作在前、移除鈕在最尾端
    const firstRow = within(canvas.getAllByRole('grid', { name: '已上傳的檔案' })[0]).getAllByRole('row')[0]
    await expect(within(firstRow).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      '下載 登入失敗-錯誤畫面.png', '複製 登入失敗-錯誤畫面.png 的連結', '移除 登入失敗-錯誤畫面.png',
    ])
    // 只有 fileActions、沒有 onRemove 的清單也是 grid、一個停靠點;列上的下載鈕不在 Tab 路上(→ 才進得去)
    const archivedRow = within(within(archived).getByRole('grid', { name: '已上傳的檔案' })).getByRole('row')
    await expect(archivedRow).toHaveAttribute('tabindex', '0')
    const download = within(archivedRow).getByRole('button', { name: '下載 2026-採購合約-已簽署.pdf' })
    await expect(download).toHaveAttribute('tabindex', '-1')
    archivedRow.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(download).toHaveFocus()
  },
}

// Roving-focus 契約 probe:移除檔案後焦點落到下一個移除鈕。破壞性互動(移除
// 檔案)只屬測試,不得寄生在 reader-facing 展示 story(同 PeoplePicker
// 2026-08-05 anchor;story-rules「Technical probe visibility」canonical)。
export const FileListRemoveFocusContract = {
  name: '移除焦點接力驗證',
  // 示範焦點是本則的主題(story-rules.md「示範時的焦點」):不放掉 play 造出的鍵盤焦點
  // @example-basis: packages/design-system/src/components/FileUpload/file-upload.spec.md:131「本元件的退路 = 上傳鈕或拖放區」
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => <FileListDemo />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: '移除 2026-Q1-report.pdf' }))
    await expect(await canvas.findByRole('button', { name: '移除 cover-image.png' })).toHaveFocus()
  },
}

// 鍵盤走法契約 probe(2026-09-25 待辦總帳 B9 路線乙;按鍵表 SSOT = file-upload.spec.md「A11y 預設」):
// 有移除鈕的清單只佔一個 Tab 停靠點,↑↓ 換列、→ 進這一列的移除鈕、← 回列。只屬測試,不寄生在展示 story。
// 2026-11-29 起清單帶產品動作(fileActions;已完成那列有「下載」「複製連結」、上傳中 / 失敗那列沒有):
// → 依序走過產品動作再到移除鈕,按產品動作不移除、焦點留在原地(file-upload.spec.md「檔案列的產品動作」)。
export const FileListKeyboardContract = {
  name: '檔案清單鍵盤走法驗證',
  // 示範焦點是本則的主題(story-rules.md「示範時的焦點」):不放掉 play 造出的鍵盤焦點
  // @example-basis: packages/design-system/src/components/FileUpload/file-upload.spec.md:239「上 / 下一列,不繞回」
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => <FileListDemo withActions />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)
    const grid = await canvas.findByRole('grid', { name: '已上傳的檔案' })
    const rows = within(grid).getAllByRole('row')
    // 整串只有一列在 Tab 路上;列裡的移除鈕都不在(-1,→ 才進得去)
    await expect(rows.filter((row) => row.tabIndex === 0)).toHaveLength(1)
    for (const button of within(grid).getAllByRole('button', { name: /^移除 / })) {
      await expect(button).toHaveAttribute('tabindex', '-1')
    }
    // 從拖放區 Tab 一下進清單,落在第一列
    canvas.getByRole('button', { name: /上傳附件/ }).focus()
    await userEvent.tab()
    await expect(rows[0]).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(rows[1]).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(within(rows[1]).getByRole('button', { name: '移除 cover-image.png' })).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(rows[1]).toHaveFocus()
    // 停靠點跟著焦點走:從外面 Tab 回來會落在這一列
    await expect(rows[1]).toHaveAttribute('tabindex', '0')
    await expect(rows[0]).toHaveAttribute('tabindex', '-1')
    // 產品動作(fileActions)也不在 Tab 路上;→ 依序走過「下載」「複製連結」再到最尾端的移除鈕,最後一顆停住
    const download = within(rows[0]).getByRole('button', { name: '下載 2026-Q1-report.pdf' })
    const copyLink = within(rows[0]).getByRole('button', { name: '複製 2026-Q1-report.pdf 的連結' })
    const removeFirst = within(rows[0]).getByRole('button', { name: '移除 2026-Q1-report.pdf' })
    await expect(download).toHaveAttribute('tabindex', '-1')
    await expect(copyLink).toHaveAttribute('tabindex', '-1')
    await userEvent.keyboard('{ArrowUp}')
    await expect(rows[0]).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(download).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(copyLink).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(removeFirst).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(removeFirst).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(copyLink).toHaveFocus()
    // 按產品動作:跑產品自己的動作(跳通知)、這一列不被移除、焦點留在那顆鈕上
    await userEvent.keyboard('{Enter}')
    await expect(await within(canvasElement.ownerDocument.body).findByText('已複製連結')).toBeInTheDocument()
    await expect(within(grid).getAllByRole('row')).toHaveLength(3)
    await expect(copyLink).toHaveFocus()
  },
}

// beta.97 弱化 icon hover 一階的真實互動證據:
// FileUpload 內建 files 清單自己渲染 remove Button,story 不以 className 模擬 hover。
export const RemoveHoverState = {
  name: '移除檔案懸停狀態',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-lg">
      <FileUpload
        title="上傳季度報告"
        description="PDF,單檔最大 20 MB"
        files={[
          {
            id: 'quarterly-report',
            name: '2026-Q2-季度報告.pdf',
            size: 2_500_000,
            status: 'completed',
          },
        ]}
        fileListMode="compact"
        onRemove={noop}
        onUpload={noop}
      />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)
    const remove = await canvas.findByRole('button', { name: '移除 2026-Q2-季度報告.pdf' })
    remove.setAttribute('data-visual-hover-target', '')
  },
}

// variant="button":表單內緊湊上傳(*試算表檔案欄位場景)— 大 dropzone 太重時用按鈕觸發,
// 檔案清單在按鈕下方(form compact 靜態)。2026-06-03 加 — FileUpload 常出現在 form。
export const ButtonVariant = {
  name: '表單裡用按鈕附檔',
  parameters: { docs: { description: { story: '按鈕不會顯示檔案限制，把可以選的格式寫在欄位說明。再選一次會換掉原本的檔案。' } } },
  render: () => {
    const sheet = useDemoFiles({
      single: true,
      initial: [{ id: '1', name: '庫存盤點.xlsx', size: 1_800_000, status: 'completed' }],
    })
    return (
      <div className="max-w-md flex flex-col gap-[var(--layout-space-tight)]">
        <Field>
          <FieldLabel>庫存試算表</FieldLabel>
          <FileUpload
            variant="button"
            buttonLabel="選擇試算表"
            accept=".xls,.xlsx,.csv"
            files={sheet.files}
            fileListMode="compact"
            onRemove={sheet.onRemove}
            onUpload={sheet.onUpload}
            onReject={sheet.onReject}
          />
          <FieldDescription>可選 .xls、.xlsx 或 .csv</FieldDescription>
        </Field>
        <RejectedAlert rejected={sheet.rejected} limit="檔案大小" />
      </div>
    )
  },
}

// 放進 Field 就跟著它:停用、唯讀、出錯、名稱(file-upload.spec.md「放進 Field」)
const SIGNED_COPY: FileUploadStatus[] = [{ id: 'signed', name: '簽署頁.pdf', size: 182_000, status: 'completed' }]
export const FollowsFieldContract = {
  name: '放進 Field 跟著停用、唯讀、出錯(回歸鎖)',
  // @example-basis: packages/design-system/src/components/FileUpload/file-upload.spec.md「放進 Field」只留檔案清單:不畫拖放區或按鈕、沒有移除鈕
  tags: ['test-only'],
  render: () => (
    <div className="flex max-w-md flex-col gap-[var(--layout-space-loose)]">
      <Field data-case="disabled" disabled><FieldLabel>合約附件(送審中)</FieldLabel><FileUpload /></Field>
      <Field data-case="disabled-button" disabled><FieldLabel>報價單(送審中)</FieldLabel><FileUpload variant="button" /></Field>
      <Field data-case="readonly" mode="readonly"><FieldLabel>已簽署的合約</FieldLabel><FileUpload files={SIGNED_COPY} onRemove={() => {}} /></Field>
      <Field data-case="readonly-empty" mode="readonly"><FieldLabel>補充文件</FieldLabel><FileUpload /></Field>
      <Field data-case="invalid" invalid><FieldLabel>身分證影本</FieldLabel><FileUpload /><FieldError>請上傳身分證影本</FieldError></Field>
      <Field data-case="normal"><FieldLabel>其他附件</FieldLabel><FileUpload /></Field>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const at = (name: string) => canvasElement.querySelector<HTMLElement>(`[data-case="${name}"]`)!
    const trigger = (name: string) => at(name).querySelector<HTMLElement>('[data-file-upload-owner]')
    await expect(trigger('disabled')).toHaveAttribute('aria-disabled', 'true')
    await expect(trigger('disabled-button')).toBeDisabled()
    for (const name of ['readonly', 'readonly-empty']) {
      await expect(trigger(name), `${name}:沒有開檔的東西`).toBeNull()
      await expect(at(name).querySelector('input[type="file"]')).toBeNull()
    }
    await expect(at('readonly')).toHaveTextContent('簽署頁.pdf')
    await expect(within(at('readonly')).queryByRole('button', { name: /^移除/ })).toBeNull()
    await expect(at('readonly-empty')).toHaveTextContent(/-$/)
    await expect(getComputedStyle(trigger('invalid')!).borderTopColor).not.toBe(getComputedStyle(trigger('normal')!).borderTopColor)
    await expect(within(at('invalid')).getByRole('button', { name: /^身分證影本 / })).toHaveAccessibleDescription('請上傳身分證影本')
  },
}
