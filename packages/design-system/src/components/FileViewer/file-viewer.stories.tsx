import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { FileViewer, registerFileRenderer, type FileInfo, type FileRendererProps } from './file-viewer'
import { Button } from '@/design-system/components/Button/button'
import { Input } from '@/design-system/components/Input/input'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { SimulatedBrowser } from '@/design-system/stories-helpers/scene/simulated-browser'
// 設計稿按鈕用 PenTool:lucide-react 1.x 移除了所有品牌圖示(BL-195 升 1.x,原本用的品牌圖示已不存在)
import { Paperclip, Camera, PenTool } from 'lucide-react'

/**
 * FileViewer 展示——真實業務場景(工單附件 / 文件配圖 / 設計稿審閱 / 不支援的檔案)。
 * 設計規則詳見 `file-viewer.spec.md`。
 *
 * 展示情境都用 picsum.photos 真實圖片 + 真實業務文案,避免 placeholder 與
 * lorem ipsum 汙染(CLAUDE.md # Story 範例最高準則)。
 */

const meta: Meta = {
  title: 'Design System/Components/FileViewer/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: { description: { component: '需要全螢幕檢視或放大細節時，用 FileViewer。只要在頁面上列出附件時，用 FileItem。範例中照片的下載以通知模擬。' } },
  },
}
export default meta
type Story = StoryObj

// 真實圖源:picsum.photos 可直連(seed 讓圖片固定)
const img = (seed: string, w = 1200, h = 800) =>
  `https://picsum.photos/seed/${seed}/${w}/${h}`

// 照片在別的網域 → 必須自己接 onDownload(file-viewer.spec.md「右 Action」);預設做法只會另開分頁。範例沒有真的檔案可存,跳通知代替(同 FileItem 範例)。
const startDownload = (file: FileInfo) => { toast({ title: `已開始下載 ${file.name}` }) }

// ── Story 1:工單附件檢視(商品頁圖片、規格文件與說明欄)─────────────────────────

// 規格表第一頁的縮圖(產品裡由後端產生):標題、機身圖、規格
const specSheetPage = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><path fill="#fff" d="M0 0h120v120H0z"/><path fill="#333" d="M14 14h56v8H14z"/><path fill="#9bd" d="M14 30h92v36H14z"/><path fill="#bbb" d="M14 74h92v4H14zm0 10h92v4H14zm0 10h92v4H14zm0 10h56v4H14z"/></svg>')}`

const ticketAttachments: FileInfo[] = [
  { id: 'jira-1', url: img('demo-1977'), name: '筆電使用情境.jpg', mimeType: 'image/jpeg', size: 412_800, description: '封面改用這張，保留雙手與鍵盤。' },
  { id: 'jira-2', url: img('demo-693'), name: '桌面俯視.jpg', mimeType: 'image/jpeg', size: 296_400, description: '第二張配圖可裁掉右側空白。' },
  { id: 'jira-3', url: img('demo-129'), name: '機身側面.jpg', mimeType: 'image/jpeg', size: 524_000, description: '商品頁的厚度說明旁使用這張。' },
  { id: 'jira-4', url: 'about:blank', name: '筆電規格表.pdf', mimeType: 'application/pdf', thumbnailSrc: specSheetPage, size: 1_240_000, description: '尺寸與重量以這份為準。' },
  { id: 'jira-5', url: 'about:blank', name: '保固條款.pdf', mimeType: 'application/pdf', size: 186_000, description: '連結放在商品頁最下方。' },
].map(file => ({ ...file, metadata: { 回報人: '黃欣怡', 工單: 'WEB-4821' } }))

export const JiraAttachments: Story = {
  name: '核對工單附件與回報人',
  parameters: {
    docs: { description: { story: '打開工單附件，按 I 核對回報人與附件用途。修改說明後移開焦點，再切回同一個附件確認結果。規格表給了 `thumbnailSrc`，底部縮圖就是它的第一頁。保固條款沒給，顯示圖示和副檔名。' } },
  },
  render: () => {
    const [open, setOpen] = React.useState(false)
    const [index, setIndex] = React.useState(0)
    const [files, setFiles] = React.useState(ticketAttachments)

    const handleDescriptionChange = (fileId: string, description: string) => {
      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, description } : f)),
      )
    }

    return (
      <>
        <Toaster />
        <Button
          variant="tertiary"
          startIcon={Paperclip}
          onClick={() => {
            setIndex(0)
            setOpen(true)
          }}
        >
          檢視商品頁工單的 5 個附件
        </Button>
        <FileViewer
          files={files}
          open={open}
          onOpenChange={setOpen}
          onDownload={startDownload}
          index={index}
          onIndexChange={setIndex}
          onDescriptionChange={handleDescriptionChange}
          showFilmstrip
        />
      </>
    )
  },
}

// ── Story 2:文件頁面內多張配圖預覽 ──────────────────────────────────────

const notionInlinePics: FileInfo[] = [
  { id: 'notion-1', url: img('demo-1100', 1600, 900), name: '秋日林道.jpg', mimeType: 'image/jpeg', size: 892_000, description: '第一章開頭，放在標題下方。' },
  { id: 'notion-2', url: img('demo-1764', 1600, 900), name: '雪地極光.jpg', mimeType: 'image/jpeg', size: 532_000, description: '第二章的跨頁圖，左側留給內文。' },
  { id: 'notion-3', url: img('demo-114', 1600, 900), name: '里斯本電車.jpg', mimeType: 'image/jpeg', size: 744_000, description: '第三章附圖，圖說寫拍攝地點。' },
]

export const NotionGallery: Story = {
  name: '從清單開啟指定配圖',
  parameters: {
    docs: { description: { story: '從清單點選第二張配圖，檢視器就從第二張開始。點縮圖可以直接跳到另一張。按 I 可以選取、複製說明，但不能修改。' } },
  },
  render: () => {
    const [open, setOpen] = React.useState(false)
    const [index, setIndex] = React.useState(0)

    return (
      <>
        <Toaster />
        {/* @layout-space-magic-ok: rich FileItem 清單列距 8px(file-item.spec.md「List wrapper canonical(多 item 間距)」 Rich + surface=form 那一列 gap-2) */}
        <div className="flex flex-col gap-2 w-full max-w-md">
          {notionInlinePics.map((f, i) => (
            <FileItem
              key={f.id}
              mode="rich"
              name={f.name}
              description={`${((f.size ?? 0) / 1024).toFixed(1)} KB`}
              thumbnailSrc={f.url}
              onClick={() => {
                setIndex(i)
                setOpen(true)
              }}
            />
          ))}
        </div>
        <FileViewer
          files={notionInlinePics}
          open={open}
          onOpenChange={setOpen}
          onDownload={startDownload}
          index={index}
          onIndexChange={setIndex}
          readOnly
          showFilmstrip
        />
      </>
    )
  },
}

// ── Story 3:設計稿 gallery(design review 單檔 zoom focus)───────────────

const figmaDesignFile: FileInfo[] = [
  {
    id: 'figma-1',
    url: img('demo-1262', 1920, 1200),
    name: '夏季旅行專刊封面.jpg',
    mimeType: 'image/jpeg',
    size: 2_840_000,
    description: '檢查原圖邊緣的樹葉是否清楚，確認封面裁切位置。',
    metadata: {
      '設計師': 'Claire Wu',
      '版本': 'v2.0-final',
      '最後更新': '2026-04-17',
    },
  },
]

export const FigmaDesignReview: Story = {
  name: '放大單張封面',
  parameters: {
    docs: { description: { story: '用加號放大封面，按 0 查看原始大小，按 F 回到整張圖片都看得見的比例。' } },
  },
  render: () => {
    const [open, setOpen] = React.useState(false)

    return (
      <>
        <Toaster />
        <Button variant="tertiary" startIcon={PenTool} onClick={() => setOpen(true)}>
          檢視夏季專刊封面
        </Button>
        <FileViewer
          files={figmaDesignFile}
          open={open}
          onOpenChange={setOpen}
          onDownload={startDownload}
          readOnly
        />
      </>
    )
  },
}

// ── Story 4:郵件多附件預覽(filmstrip + download 為主)────────────────────

const gmailAttachments: FileInfo[] = [
  { id: 'gmail-1', url: img('demo-2522'), name: '筆電右前方.jpg', mimeType: 'image/jpeg', size: 423_000, description: '請採用這張作為型錄主圖。' },
  { id: 'gmail-2', url: img('demo-1959'), name: '筆電左前方.jpg', mimeType: 'image/jpeg', size: 312_000, description: '備選角度，供封面排版時參考。' },
]

// 量測依據:scripts/data/visual-assertions.json 的截圖;讀者看的在「從清單開啟指定配圖」和設計原則「使用指引」。
export const GmailAttachmentPreview: Story = {
  name: '逐張查看唯讀附件',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '寄件人提供唯讀附件，不顯示縮圖時仍可用方向鍵換檔。按 I 後可以選取、複製說明，無法修改。' } },
  },
  render: () => {
    const [open, setOpen] = React.useState(false)

    return (
      <>
        {/* 單獨的觸發鈕一律 tertiary(story-rules.md「按鈕 variant 的選擇」;之前是 primary,同頁其他觸發鈕都是 tertiary) */}
        <Button variant="tertiary" startIcon={Paperclip} onClick={() => setOpen(true)}>
          預覽來信的 2 張樣片
        </Button>
        <FileViewer
          files={gmailAttachments}
          open={open}
          onOpenChange={setOpen}
          readOnly
        />
      </>
    )
  },
}

// ── Story 5:活動相片集─────────────────────

const eventPhotos: FileInfo[] = Array.from({ length: 6 }, (_, i) => ({
  id: `event-${i}`,
  url: img(['demo-197', 'demo-1977', 'demo-1100', 'demo-114', 'demo-1764', 'demo-1262'][i], 1600, 1067),
  name: `event-photo-${String(i + 1).padStart(2, '0')}.jpg`,
  mimeType: 'image/jpeg',
  size: 1_200_000 + i * 80_000,
}))

// 量測依據:scripts/gates/browser 的 overflow-reveal-selected、board-scroll-edge、focus-indicator 量縮圖列;讀者看的在「核對工單附件與回報人」。
export const EventPhotosCollection: Story = {
  name: '活動相集 — 縮圖膠卷展開',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '用縮圖挑一張攝影展入選作品，按 I 補上說明。離開欄位後，這次修改會保留到頁面重新整理。' } },
  },
  render: () => {
    const [open, setOpen] = React.useState(false)
    const [index, setIndex] = React.useState(0)
    const [files, setFiles] = React.useState(eventPhotos)

    return (
      <>
        <Button
          variant="tertiary"
          startIcon={Camera}
          onClick={() => {
            setIndex(0)
            setOpen(true)
          }}
        >
          檢視活動相集
        </Button>
        <FileViewer
          files={files}
          open={open}
          onOpenChange={setOpen}
          index={index}
          onIndexChange={setIndex}
          onDescriptionChange={(id, desc) =>
            setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, description: desc } : f)))
          }
          showFilmstrip
        />
      </>
    )
  },
}

// ── Story 6:Fallback — 未知檔案類型 ──────────────────────────────────────

const unknownFile: FileInfo[] = [
  {
    id: 'unknown-1',
    // 空的 ZIP 封存檔，讓下載範例可以在本地使用。
    url: 'data:application/zip;base64,UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==',
    name: 'project-backup-2026-04.zip',
    mimeType: 'application/zip',
    size: 22,
    description: '下載範例為空的 ZIP 封存檔。',
  },
]

export const FallbackUnknownType: Story = {
  name: '後備顯示 — 不支援的檔案類型',
  parameters: {
    docs: { description: { story: 'ZIP 沒有可用的預覽時會顯示檔名和下載提示，工具列也會隱藏縮放。可下載空白 ZIP 試用。' } },
  },
  render: () => {
    const [open, setOpen] = React.useState(false)

    return (
      <>
        <Button variant="tertiary" startIcon={Paperclip} onClick={() => setOpen(true)}>
          project-backup-2026-04.zip
        </Button>
        <FileViewer files={unknownFile} open={open} onOpenChange={setOpen} readOnly />
      </>
    )
  },
}

// 下列測試保留原本的工單附件、初始檔名與圖片尺寸。
const jiraScreenshots: FileInfo[] = [
  {
    id: 'jira-1',
    url: img('jira-login-err', 1440, 900),
    name: 'login-error-step-3.png',
    mimeType: 'image/png',
    size: 412_800,
    description:
      '產品登入流程錯誤截圖 — 帳戶鎖定後 OTP 沒寄出,使用者卡在輸入驗證碼頁面無法前進。',
    metadata: {
      '回報人': 'amy.huang@acme.com',
      '環境': 'Production iOS 17.4',
      '建立時間': '2026-04-18 14:32',
    },
  },
  {
    id: 'jira-2',
    url: img('jira-console-log', 1440, 900),
    name: 'console-network-log.png',
    mimeType: 'image/png',
    size: 296_400,
    description:
      'Chrome DevTools Network 分頁截圖 — /api/auth/otp/resend 回 429,已連續觸發 5 次。',
    metadata: {
      '回報人': 'amy.huang@acme.com',
      '環境': 'Production iOS 17.4',
      '建立時間': '2026-04-18 14:35',
    },
  },
  {
    id: 'jira-3',
    url: img('jira-sentry', 1440, 900),
    name: 'sentry-trace.png',
    mimeType: 'image/png',
    size: 524_000,
    description:
      'Sentry trace 顯示 OtpRateLimiter 觸發,但 cooldown 沒正確 reset,造成使用者永遠超限。',
    metadata: {
      '回報人': 'backend-team',
      '建立時間': '2026-04-18 15:02',
    },
  },
]

// OpenSnapshot — visual-audit 專用 story(test-only;用 // 註解,不進 docs 說明)。
// 初始 `open={true}` 讓 FileViewer render 時已打開,Playwright 截圖抓完整
// toolbar + image renderer + action-bar。對齊 Dialog / Sheet / Popover OpenSnapshot canonical。
export const OpenSnapshot: Story = {
  name: '開啟狀態',
  tags: ['test-only'],
  render: () => {
    const [open, setOpen] = React.useState(true)
    const [index, setIndex] = React.useState(0)
    return (
      <FileViewer
        files={jiraScreenshots}
        open={open}
        onOpenChange={setOpen}
        index={index}
        onIndexChange={setIndex}
      />
    )
  },
  play: async () => {
    await waitFor(() => {
      expect(document.activeElement).toHaveAttribute('role', 'dialog')
      expect(document.activeElement).toHaveAttribute('tabindex', '-1')
    })
  },
}

// 並存區域(`persistentElements`)—— 與 Dialog 同一份契約、同一支 primitive。
// FileViewer **直接建 Radix Root/Portal**、不經 DS Dialog,所以只改 Dialog 會漏掉它
// (2026-09-08 跨模型審查指出)。這個 story 也是「快捷鍵作用域」的驗證場:
// 檢視器開著時,在右邊常駐區的按鈕上按方向鍵**不得**切換檔案。
// 閘:`scripts/gates/browser/overlay-shortcut-scope-invariant.mjs`。
export const CoexistenceContract: Story = {
  name: '並存 — 常駐區域仍可用',
  tags: ['test-only'],
  // 說明放 docs(整頁示範畫布下方不放備註;之前經 SimulatedBrowser 的 caption 印在畫布下方)
  parameters: {
    // 整頁示範:撐滿 story、與邊界四周留 loose(SimulatedBrowser 的 height="fill" 用法);
    // 之前固定 640 高 + padded 版面,舞台窄到檢視器工具列的縮放輸入框右側被裁
    layout: 'fullscreen',
    docs: { description: { story: '模擬:檔案檢視器(有自己的網址)開著時只佔舞台,右側評論側欄照常可用。' } },
  },
  render: () => {
    const [open, setOpen] = React.useState(true)
    const [index, setIndex] = React.useState(0)
    const asideRef = React.useRef<HTMLElement | null>(null)
    const [stage, setStage] = React.useState<HTMLDivElement | null>(null)
    const toolbarRef = React.useRef<HTMLDivElement | null>(null)
    const keepAll = React.useCallback(() => [asideRef.current, toolbarRef.current].filter((el): el is HTMLElement => !!el), [])
    const [aside, setAside] = React.useState('')
    const [comments, setComments] = React.useState<string[]>(['Betty:截圖二的按鈕文案要跟規格對一下。'])
    return (
      <div className="flex h-dvh flex-col p-[var(--layout-space-loose)]">
        <SimulatedBrowser url="/projects/8821/tasks/4821/attachments" canBack height="fill" toolbarRef={toolbarRef}>
          <div ref={setStage} className="relative flex min-w-0 flex-1 flex-col overflow-hidden" style={{ transform: 'translateZ(0)' }}>
            <FileViewer
              files={jiraScreenshots}
              open={open}
              onOpenChange={setOpen}
              index={index}
              onIndexChange={setIndex}
              persistentElements={keepAll}
              portalContainer={stage}
            />
          </div>
          <aside ref={asideRef} id="fv-aside" aria-label="評論" className="flex w-[300px] shrink-0 flex-col gap-[var(--layout-space-loose)] border-l border-divider bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
            <h2 className="text-body-lg font-medium">評論</h2>
            <ul className="flex flex-col gap-1">
              {comments.map((c, i) => <li key={i} className="text-body">{c}</li>)}
            </ul>
            <Field id="fv-aside-input">
              <FieldLabel>新增評論</FieldLabel>
              <Input placeholder="可以打字" value={aside} onChange={(e) => setAside(e.target.value)} />
            </Field>
            <div>
              <Button id="fv-aside-btn" variant="primary" disabled={!aside.trim()} onClick={() => { const t = aside.trim(); if (t) { setComments((c) => [...c, `你:${t}`]); setAside('') } }}>送出</Button>
            </div>
          </aside>
        </SimulatedBrowser>
      </div>
    )
  },
}

// 使用者選的縮放比例不因開資訊面板而變(file-viewer.spec.md「Resize 時的行為分流」「Mode 追蹤」)。
// 對照組在同一支裡:還沒改比例(符合頁面)時開面板,比例要跟著變 —— 證明開面板真的讓畫布變窄、量得到重算。
const floorPlan: FileInfo[] = [{
  id: 'plan',
  name: '展場平面圖.svg',
  mimeType: 'image/svg+xml',
  url: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="900"><rect width="2400" height="900" fill="#7a9"/></svg>')}`,
}]
const frames = async (count: number) => { for (let i = 0; i < count; i++) await new Promise((done) => requestAnimationFrame(done)) }

export const ChosenZoomSurvivesInfoPanel: Story = {
  name: '選好的縮放比例不因開資訊面板而變(回歸鎖)',
  tags: ['test-only'],
  render: () => <FileViewer files={floorPlan} open onOpenChange={() => {}} readOnly />,
  play: async () => {
    const viewer = within(await within(document.body).findByRole('dialog'))
    const zoom = () => viewer.getByRole<HTMLInputElement>('textbox', { name: '縮放比例' }).value
    const toggleInfo = () => userEvent.keyboard('i')
    await waitFor(() => expect(zoom()).not.toBe('100%'))
    const fitted = zoom()
    await toggleInfo()
    await waitFor(() => expect(zoom(), '符合頁面時,面板打開要跟著縮小').not.toBe(fitted))
    await toggleInfo()
    await waitFor(() => expect(zoom()).toBe(fitted))
    for (const [how, choose] of [
      ['按放大', () => userEvent.click(viewer.getByRole('button', { name: '放大' }))],
      ['按 0', () => userEvent.keyboard('0')],
    ] as const) {
      const before = zoom()
      await choose()
      await waitFor(() => expect(zoom()).not.toBe(before))
      const chosen = zoom()
      const stage = document.querySelector('.react-transform-wrapper')!
      const width = stage.clientWidth
      await toggleInfo()
      await waitFor(() => expect(stage.clientWidth).toBeLessThan(width))
      await frames(12)
      await expect(zoom(), `${how}之後開資訊面板,比例要維持`).toBe(chosen)
      await toggleInfo()
      await waitFor(() => expect(stage.clientWidth).toBe(width))
      await frames(12)
    }
  },
}

// 點在預覽內容上、從內容上拖選文字都不關檢視器,點內容外的暗色處才關;
// 看不到內容的檔案整塊都是不透明的內容,點哪裡都不關(file-viewer.spec.md「內容範圍」)
registerFileRenderer({
  id: 'story-contract',
  canRender: (file) => file.mimeType === 'application/x-story-contract',
  component: function ContractRenderer({ onCapabilitiesChange }: FileRendererProps) {
    React.useEffect(() => { onCapabilitiesChange({ zoom: false }) }, [onCapabilitiesChange])
    return (
      <div className="flex h-full items-center justify-center">
        <article data-file-content="" className="w-[320px] bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] text-body text-foreground">第一條 甲方應於簽約後七日內付款。</article>
      </div>
    )
  },
})
const pressTargets: { file: FileInfo; content: string; blankCloses: boolean }[] = [
  { file: { id: 'contract', name: '租賃合約', mimeType: 'application/x-story-contract', url: 'about:blank' }, content: '第一條 甲方應於簽約後七日內付款。', blankCloses: true },
  { file: { id: 'zip', name: '備份.zip', mimeType: 'application/zip', url: 'about:blank' }, content: '無法在瀏覽器中預覽此檔案類型（application/zip）。請下載後檢視。', blankCloses: false },
]

function PressContentDemo() {
  const [target, setTarget] = React.useState<FileInfo | null>(null)
  return (
    <div className="flex gap-2">
      {pressTargets.map(({ file }) => <Button key={file.id} onClick={() => setTarget(file)}>{file.name}</Button>)}
      <FileViewer files={target ? [target] : []} open={!!target} onOpenChange={(open) => { if (!open) setTarget(null) }} readOnly />
    </div>
  )
}

export const PressContentKeepsOpen: Story = {
  name: '點預覽內容不關檢視器(回歸鎖)',
  tags: ['test-only'],
  render: () => <PressContentDemo />,
  play: async ({ canvasElement }) => {
    const dialog = () => document.querySelector('[role="dialog"]')
    for (const { file, content, blankCloses } of pressTargets) {
      await userEvent.click(within(canvasElement).getByRole('button', { name: file.name }))
      const text = await within(document.body).findByText(content)
      const r = text.getBoundingClientRect()
      const inside = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }
      const outside = { clientX: 40, clientY: inside.clientY }
      await userEvent.pointer([{ keys: '[MouseLeft]', target: text, coords: inside }])
      await frames(4)
      await expect(dialog(), `${file.name}:點內容不關`).not.toBeNull()
      await userEvent.pointer([{ keys: '[MouseLeft>]', target: text, coords: inside }, { target: text, coords: outside }, { keys: '[/MouseLeft]', target: text, coords: outside }])
      await frames(4)
      await expect(dialog(), `${file.name}:從內容拖選到外面不關`).not.toBeNull()
      await userEvent.pointer([{ keys: '[MouseLeft]', target: text.closest('.h-full') ?? text, coords: outside }])
      if (!blankCloses) {
        await frames(4)
        await expect(dialog(), `${file.name}:看不到內容,點旁邊不關`).not.toBeNull()
        await userEvent.keyboard('{Escape}')
      }
      await waitFor(() => expect(dialog(), `${file.name}:${blankCloses ? '點內容外的暗色處' : '按 Esc '}關閉`).toBeNull())
    }
  },
}

// 用鍵盤按到最後一個:箭頭留著、焦點還在它身上,不掉到頁面(file-viewer.spec.md「Prev/Next 檔案切換」);
// 沒有下載鈕時,打不開的檔案不叫人下載(同檔「Unknown file type」)
const auditFiles: FileInfo[] = [
  { id: 'audit-1', url: 'about:blank', name: '盤點紀錄.dat', mimeType: 'application/x-unknown' },
  { id: 'audit-2', url: 'about:blank', name: '差異明細.dat', mimeType: 'application/x-unknown' },
]
export const KeyboardStaysAtLastFile: Story = {
  name: '鍵盤按到最後一個焦點不掉(回歸鎖)',
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => <FileViewer files={auditFiles} open onOpenChange={() => {}} readOnly allowDownload={false} />,
  play: async () => {
    const viewer = within(await within(document.body).findByRole('dialog'))
    await expect(viewer.getByText(/無法在瀏覽器中預覽/)).toHaveTextContent('無法在瀏覽器中預覽此檔案類型（application/x-unknown）。')
    await expect(viewer.queryByText(/請下載/), '沒有下載鈕就不叫人下載').toBeNull()
    const next = viewer.getByRole('button', { name: '下一個檔案' })
    next.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(viewer.getByRole('heading', { name: /差異明細/ })).toBeInTheDocument())
    await expect(viewer.getByRole('button', { name: '下一個檔案' }), '焦點留在按到底的那一顆').toHaveFocus()
    await expect(document.activeElement).toHaveAttribute('aria-disabled', 'true')
    await userEvent.tab({ shift: true })
    await waitFor(() => expect(getComputedStyle(viewer.getByLabelText('下一個檔案').parentElement!).opacity, '焦點離開才收起').toBe('0'))
  },
}
