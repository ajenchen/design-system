// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { X, Download, RotateCw } from 'lucide-react'
import { FileItem } from './file-item'
import { useFileDemo, type DemoFile } from './_demo-files'
import { Button } from '@/design-system/components/Button/button'
import { Toaster } from '@/design-system/components/Toast/toast'
import { H3, Desc, Td, Th, Swatch } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

// 圖片檔的縮圖要是那個檔案的畫面:「Alan Profile.png」是 Alan Chen 的大頭照 → 照片名冊裡 Alan Chen 那一張(同展示頁 file-item.stories.tsx)。
// 2026-11-21 前寫「beach-photo.jpg」「photo.jpg」、元件檢閱器寫「Q1 行銷報告.pdf」,縮圖卻是 pravatar 的人臉(檔名與畫面對不上,A75 ②)
const ALAN_PROFILE_PNG = demoPersonPhoto('Alan Chen', 80)

const meta: Meta<typeof FileItem> = {
  title: 'Design System/Components/FileItem/設計規格',
  component: FileItem,
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof FileItem>

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>檔案列結構</H3>
        <Desc>左側顯示圖示或縮圖，中間放檔名、說明和進度。右側放狀態與可執行的操作。</Desc>
        <div className="flex flex-col gap-2 max-w-lg">
          <FileItem
            name="Q1-report.pdf"
            description="2.4 MB · 上傳中 75%"
            status="uploading"
            progress={75}
            mode="rich"
          />
          <FileItem
            name="Alan Profile.png"
            description="7.5 MB"
            mode="rich"
            thumbnailSrc={ALAN_PROFILE_PNG}
          />
        </div>
      </div>

      <div>
        <H3>屬性速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['name', 'string', '必填', '檔名'],
                ['mode', "'compact' | 'rich'", "'compact'", '緊湊以 16px 迴紋針標示檔案，豐富以 48px 縮圖呈現。'],
                ['surface', "'form' | 'upload-manager'", "'form'", '表單中的豐富樣式有邊框。上傳管理器由面板提供外框，每列自行留出左右內距。'],
                ['status', "'uploading' | 'completed' | 'error'", '—', '上傳狀態(不傳=已上傳靜態)'],
                ['progress', 'number', '0', '範圍 0 到 100。完成時固定為 100。'],
                ['description', 'ReactNode', '—', '豐富樣式皆可顯示，緊湊樣式僅在失敗時顯示。'],
                ['thumbnailSrc', 'string', '—', 'rich mode 的縮圖 URL(圖片類檔案)'],
                ['actions', 'ReactNode', '—', '列尾操作，例如取消或移除。'],
                ['onDownload', '() => void', '—', '完成時，移入指標或聚焦後可下載。'],
                ['onRetry', '() => void', '—', '失敗時，移入指標或聚焦後可重試。'],
                ['onClick', '() => void', '—', '讓整列可開啟檔案。可點擊的列才會在滑過時改變底色。'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: { description: { story: '切換顯示模式和上傳狀態，再調整進度。完成時無論輸入多少，進度條都會填滿。' } },
  },
  args: {
    name: 'Alan Profile.png',
    mode: 'rich',
    status: 'uploading',
    progress: 60,
    description: '7.5 MB · 上傳中',
    thumbnailSrc: ALAN_PROFILE_PNG,
  },
  argTypes: {
    name: { control: 'text' },
    mode: { control: 'radio', options: ['compact', 'rich'] },
    status: { control: 'radio', options: [undefined, 'uploading', 'completed', 'error'] },
    progress: { control: { type: 'range', min: 0, max: 100, step: 1 } },
    description: { control: 'text' },
    thumbnailSrc: { control: 'text' },
  },
  render: (args) => (
    <div className="max-w-lg">
      <FileItem {...args} />
    </div>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>各狀態的文字與圖示</H3>
        <Desc>上傳狀態改變進度條與狀態圖示的顏色。失敗時會加強錯誤說明，檔名和整列底色維持原樣。</Desc>
        <ScrollArea className="mb-4">
          <table className="text-caption border-collapse min-w-[720px]">
            <thead>
              <tr>
                <Th>Status</Th>
                <Th>Filename text</Th>
                <Th>Description text</Th>
                <Th>Progress bar fill</Th>
                <Th>Status icon</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>無 status(已上傳)</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--foreground" size="sm" /><span className="font-mono">--foreground</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--fg-secondary" size="sm" /><span className="font-mono">--fg-secondary</span></span></Td>
                <Td>—(無 bar)</Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td mono>uploading</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--foreground" size="sm" /><span className="font-mono">--foreground</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--fg-secondary" size="sm" /><span className="font-mono">--fg-secondary</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--info" size="sm" /><span className="font-mono">--info(inProgress)</span></span></Td>
                <Td>—(只顯示 bar)</Td>
              </tr>
              <tr>
                <Td mono>completed</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--foreground" size="sm" /><span className="font-mono">--foreground</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--fg-secondary" size="sm" /><span className="font-mono">--fg-secondary</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--success" size="sm" /><span className="font-mono">--success</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--success" size="sm" /><span className="font-mono">CircleCheck text-success</span></span></Td>
              </tr>
              <tr>
                <Td mono>error</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--foreground" size="sm" /><span className="font-mono">--foreground</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--error-text" size="sm" /><span className="font-mono">--error-text(升階)</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--error" size="sm" /><span className="font-mono">--error</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--error" size="sm" /><span className="font-mono">XCircle text-error</span></span></Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>列與按鈕的滑過底色</H3>
        <Desc>只有提供 <code>onClick</code> 的列才會改變底色。指標移到按鈕時，按鈕自己的滑過色疊在列底色上。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr><Th>Mode / State</Th><Th>Background</Th><Th>Rationale</Th></tr>
            </thead>
            <tbody>
              <tr><Td mono>rich + surface=form(all status)</Td><Td><span className="inline-flex items-center gap-1.5"><Swatch value="--surface" size="sm" /><span className="font-mono">--surface</span> + border</span></Td><Td>card(border + rounded + bg-surface)—— 附件在表單 / 訊息裡要自成一張卡,邊框讓每個檔案視覺獨立</Td></tr>
              <tr><Td mono>rich + surface=upload-manager(all status)</Td><Td><span className="font-mono">無邊框無 bg、直角(列鋪滿面板寬)</span></Td><Td>面板自身是容器,avatar 作 item 邊界。詳 spec「邊框 / 背景」表</Td></tr>
              <tr><Td mono>compact 無 status</Td><Td><span className="inline-flex items-center gap-1.5"><Swatch value="--secondary" size="sm" /><span className="font-mono">--secondary</span>(= neutral-3)</span></Td><Td>靜態 pill,對齊 Badge low / ProgressBar track SSOT</Td></tr>
              <tr><Td mono>compact 有 status</Td><Td><span className="font-mono">transparent</span></Td><Td>底部 progress bar 作 permanent affordance(分隔線型)</Td></tr>
              <tr><Td mono>滑過:rich + surface=form + onClick</Td><Td><span className="inline-flex items-center gap-1.5"><Swatch value="--surface" size="sm" /><span><span className="font-mono">--surface</span> + 疊 <span className="font-mono">--neutral-hover</span>(bg-interaction-hover)</span></span></Td><Td>「底」不換色,疊一層</Td></tr>
              <tr><Td mono>滑過:compact 無 status + onClick</Td><Td><span className="inline-flex items-center gap-1.5"><Swatch value="--secondary-hover" size="sm" /><span className="font-mono">--secondary-hover</span></span></Td><Td>自己的填色換成下一階,不借透明底的配對</Td></tr>
              <tr><Td mono>滑過:透明的列(compact 有 status、upload-manager)+ onClick</Td><Td><span className="inline-flex items-center gap-1.5"><Swatch value="--neutral-hover" size="sm" /><span className="font-mono">--neutral-hover</span></span></Td><Td>透明底的配對;upload-manager 的列鋪滿面板寬</Td></tr>
              <tr><Td mono>滑過:沒有 onClick</Td><Td><span className="font-mono">無變化</span></Td><Td>點了沒反應 → 不上色;hover-swap 的鈕仍有自己的滑過色</Td></tr>
              <tr><Td mono>error</Td><Td><span className="font-mono">容器不變</span></Td><Td>只升階 description / bar / icon,不染容器——避免整 row 轉紅蓋過其他 metadata</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const ModeMatrix: Story = {
  name: '模式對照（緊湊 vs 豐富）',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>豐富樣式</H3>
        <Desc>左側保留縮圖位置，檔名下方可放檔案大小與上傳說明。</Desc>
        <div className="flex flex-col gap-2 max-w-lg">
          <FileItem name="Q1-report.pdf" description="2.4 MB · 已上傳" mode="rich" />
          <FileItem name="Alan Profile.png" description="7.5 MB" mode="rich" thumbnailSrc={ALAN_PROFILE_PNG} />
          <FileItem name="contract.pdf" description="1.2 MB · 上傳中 45%" status="uploading" progress={45} mode="rich" />
        </div>
      </div>

      <div>
        <H3>緊湊樣式（預設）</H3>
        <Desc>以迴紋針取代縮圖，只在錯誤時顯示說明。</Desc>
        <div className="flex flex-col gap-1 max-w-lg">
          <FileItem name="users.csv" mode="compact" status="completed" progress={100} />
          <FileItem name="orders.json" mode="compact" status="uploading" progress={42} />
          <FileItem name="products.xlsx" mode="compact" status="error" description="檔案格式不支援" />
          <FileItem name="logs.txt" mode="compact" status="completed" progress={100} />
        </div>
      </div>

    </div>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>兩種模式的尺寸</H3>
        <Desc>兩種模式共用檔名字級，差異在縮圖、進度條和內距。</Desc>
        <ScrollArea className="mb-4">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Dimension</Th>
                <Th>compact(預設)</Th>
                <Th>rich</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td>Prefix</Td><Td mono>Paperclip 16px(fg-muted)</Td><Td mono>Avatar 48px square(縮圖或 fallback)</Td></tr>
              <tr><Td>Row 高度(無 bar)</Td><Td mono>px-3 py-2(content 1lh)</Td><Td mono>content col minHeight 48(avatar)+ py-3</Td></tr>
              <tr><Td>Typography</Td><Td mono>text-body leading-compact(掃描模式)</Td><Td mono>text-body leading-compact(掃描模式;兩 mode 統一 scanning)</Td></tr>
              <tr><Td>Description</Td><Td>僅 error 才顯示</Td><Td>任何場景都可顯示</Td></tr>
              <tr><Td>Progress bar</Td><Td mono>絕對定位 2px 在底</Td><Td mono>inline 4px,bar 底部對齊 avatar</Td></tr>
              <tr><Td>Actions</Td><Td>右側 Button xs iconOnly(24 固定;靠列內 wrapper trick 不撐高列)</Td><Td>右側 Button xs iconOnly(24 固定,列內操作 ≤ 24 上限;多操作橫排)</Td></tr>
              <tr><Td>使用場景</Td><Td>批次上傳、log 列表、CSV/JSON</Td><Td>圖片上傳、文件附件、需預覽的檔案</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

    </div>
  ),
}

// 狀態行為的四張卡各自接上真的反應(原本這些鈕都沒有 onClick;錯誤列兩顆鈕原本自己包一層 gap-1 只剩 4px):
// 取消 / 移除 = 那一列拿掉;重試 = 回到上傳中、跑完變完成;已完成的列滑過時綠勾換成下載(hover-swap,不再另放一顆下載鈕);
// static.pdf 點列用 FileViewer 開,它的下載鈕跳通知。
const STATE_FILES: DemoFile[] = [
  { uid: 'state-uploading', name: 'uploading.pdf', mimeType: 'application/pdf', status: 'uploading', progress: 60, uploadingText: '2.4 MB · 上傳中 60%', size: '2.4 MB' },
  { uid: 'state-completed', name: 'completed.pdf', mimeType: 'application/pdf', status: 'completed', size: '2.4 MB', description: '2.4 MB · 已上傳' },
  { uid: 'state-error', name: 'error.pdf', mimeType: 'application/pdf', status: 'error', size: '2.4 MB', errorText: '網路中斷,請重試', errorLog: false },
  { uid: 'state-static', name: 'static.pdf', mimeType: 'application/pdf', size: '1.2 MB', description: '已儲存 · 1.2 MB' },
]

export const StateBehavior: Story = {
  name: '狀態行為',
  render: function StateBehaviorStory() {
    const demo = useFileDemo(STATE_FILES, { clickable: false })
    return (
      <>
        <Toaster />
        {/* 兩則有標題的範例上下疊 → 範例之間 loose × 2(共用 ExampleStack;user 2026-10-27 Q2「照你建議」①) */}
        <ExampleStack className="max-w-lg">
          <div>
            <H3>上傳中、完成、失敗與已儲存</H3>
            <Desc>只有最後一列提供開檔操作。試著把指標從檔名移到下載鈕，觀察整列和按鈕分別如何回應。</Desc>
            <div className="flex flex-col gap-2">
              {demo.files.map((f) => {
                const base = demo.itemProps(f)
                if (f.status === 'uploading') {
                  return <FileItem key={f.uid} mode="rich" {...base} actions={<Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`取消上傳 ${f.name}`} onClick={() => demo.remove(f.uid)} />} />
                }
                if (f.status === 'completed') return <FileItem key={f.uid} mode="rich" {...base} actions={undefined} />
                if (f.status === 'error') {
                  // 兩顆動作鈕直接交給 actions 槽:槽距由元件的 ItemSuffix 擁有(8px),不自己包一層 flex
                  return (
                    <FileItem key={f.uid} mode="rich" {...base} onRetry={undefined}
                      actions={<>
                        <Button variant="text" size="xs" iconOnly startIcon={RotateCw} aria-label={`重試 ${f.name}`} onClick={() => demo.retry(f.uid)} />
                        <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`移除 ${f.name}`} onClick={() => demo.remove(f.uid)} />
                      </>} />
                  )
                }
                return (
                  <FileItem key={f.uid} mode="rich" {...base} onClick={() => demo.open(f.uid)}
                    actions={<Button variant="text" size="xs" iconOnly startIcon={Download} aria-label={`下載 ${f.name}`} onClick={() => demo.download(f)} />} />
                )
              })}
            </div>
          </div>

        </ExampleStack>
        {demo.viewer}
      </>
    )
  },
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      {/* 標題 → 一段文字 / 清單 = tight(內容之間本來就是 tight;A4 甲,寫死 mb-2 改 token、跟著密度) */}
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <ul className="flex flex-col gap-2 list-disc pl-5">
        <li>進度條的語音標籤會包含檔名，不額外取得焦點。</li>
        <li>狀態圖示不會被朗讀。替換成按鈕後會提供名稱，自訂列內操作也要帶上檔名，例如「下載 report.pdf」。</li>
        <li>傳入 <code>onClick</code> 後，按 Tab 可聚焦整列，按 Enter 或空白鍵開啟。列內操作按鈕各自取得焦點。</li>
        <li>放在 FileUpload 可操作的內建清單時，整份清單只占一個 Tab 停靠點。用上下鍵換列，右鍵進入操作區。</li>
      </ul>
    </div>
  ),
}
