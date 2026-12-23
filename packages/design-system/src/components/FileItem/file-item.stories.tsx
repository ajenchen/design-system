
// @story-history: hasInteractiveStates 由 anatomy.stories.tsx StateBehavior auto-compile owns(2026-05-15 F-migration);Default scenario 由 Rich / Compact / UploadManagerSurface 等真實上傳情境 story 覆蓋,Disabled state 由 status="error" / "uploading" 真實 state 體現。
import type { Meta } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { Trash2 } from 'lucide-react'
import { FileItem } from './file-item'
import { useFileDemo, UploadManagerPanel, type DemoFile } from './_demo-files'
import { Button } from '@/design-system/components/Button/button'
import { Toaster } from '@/design-system/components/Toast/toast'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

// 「Alan Profile.png」是 Alan Chen 的大頭照檔案 → 縮圖用照片名冊裡 Alan Chen 的那一張(同一個人全 DS 同一張臉)
const ALAN_PROFILE_PNG = demoPersonPhoto('Alan Chen', 80)

const meta: Meta<typeof FileItem> = {
  title: 'Design System/Components/FileItem/展示',
  tags: ['autodocs'],
  component: FileItem,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '辨認附件、查看上傳進度或重試失敗的檔案時，用 FileItem。需要選取新檔案時用 FileUpload，要放大檢視內容時用 FileViewer。範例中的下載以通知模擬。' } },
  },
}
export default meta

// 每一則的刪除 / 下載 / 重試 / 點列 / 查看紀錄 都接上真的反應(./_demo-files.tsx;之前全是空函式,點了沒反應)。
// 列內操作一律 Button xs iconOnly variant="text"(24 固定):compact 列靠 FileItem 列尾的一行高格子(styles/base.css `line-slot`)
// 讓鈕置中溢出、不撐高列,命中區仍 24(命中 ≡ 可視,ds-canonical/references/hit-area-canonical.md);
// 判準住 item-anatomy.spec.md「結構:四個獨立 slot」的 suffix 表(Inline Action 列:點擊靶子 ≤ 24px)。

// 一次上傳三位新同仁的照片(都是圖片檔,縮圖就是照片本身;2026-12-23 前三列是同一張,真實情境不會這樣,BL-891);上傳中 40% = 3.0 / 7.5 MB,對得上
const RICH_FILES: DemoFile[] = [
  { uid: 'rich-uploading', name: 'Bob Lin Profile.png', mimeType: 'image/png', status: 'uploading', progress: 40, uploadingText: '3.0 MB / 7.5 MB', size: '7.5 MB', thumbnailSrc: demoPersonPhoto('Bob Lin', 96) },
  { uid: 'rich-saved', name: 'Alan Profile.png', mimeType: 'image/png', size: '7.5 MB', thumbnailSrc: ALAN_PROFILE_PNG, url: demoPersonPhoto('Alan Chen', 800) },
  { uid: 'rich-error', name: 'Carol Lee Profile.png', mimeType: 'image/png', status: 'error', progress: 65, errorText: '網路連線逾時。', size: '1.2 MB', thumbnailSrc: demoPersonPhoto('Carol Lee', 96) },
]

export const Rich = {
  name: '豐富樣式',
  // 示範焦點是本則的主題:鍵盤走進失敗那一列,叉號換成重試、焦點框落在重試鈕上。
  // 驗證用的 Enter / 點刪除斷言留在 test-only「整列鍵盤契約」;本則只用 Tab 造出焦點狀態,不按下去(按了會真的重傳)。
  // @example-basis: packages/design-system/src/components/FileItem/file-item.spec.md:422「Primary button 與下載／重試／移除皆為 sibling」
  parameters: {
    demoFocus: 'keep',
    docs: { description: { story: '照片靠縮圖辨認，傳送中看得到已經傳了多少。失敗時直接寫出原因，指標移到那一列或用鍵盤走到時，叉號會換成重試。傳完的檔案只留縮圖、檔名和大小，點一下就能開啟。' } },
  },
  render: function RichStory() {
    // rich(預設 form surface):傳送中 / 已傳完 / 失敗。傳完的附件不帶 status(file-item.spec.md「`surface="form"`」),點了用 FileViewer 開;重試傳完的那一列也一樣
    const demo = useFileDemo(RICH_FILES, { attachWhenDone: true })
    return (
      <>
        <Toaster />
        {/* Rich 永遠 border card → list wrapper gap 8px 防邊框相黏 */}
        {/* @layout-space-magic-ok: rich FileItem 清單列距 8px(file-item.spec.md「List wrapper canonical(多 item 間距)」 Rich + surface=form 那一列 gap-2) */}
        <div className="flex flex-col gap-2 max-w-md">
          {demo.files.map((f) => <FileItem key={f.uid} mode="rich" {...demo.itemProps(f)} />)}
        </div>
        {demo.viewer}
      </>
    )
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // 只有失敗那一列有「查看紀錄」;從它 Tab 一下就到重試(滑過 / 聚焦時換上的那顆)
    const canvas = within(canvasElement)
    const log = await canvas.findByRole('link', { name: '查看紀錄' })
    log.focus()
    await userEvent.tab()
    // 鍵盤聚焦到 icon-only 鈕會自動出它的 Tooltip(button.tsx icon-only 自動 tooltip)—— 按一下 Esc 收掉,焦點留在重試鈕
    await userEvent.keyboard('{Escape}')
    await expect(canvas.getByRole('button', { name: '重試 Carol Lee Profile.png' })).toHaveFocus()
  },
}

// 整列鍵盤契約(test-only 夾具):2026-10-28 自「豐富樣式」搬出驗證用的斷言(示範焦點 2026-11-04 放回「豐富樣式」,見上)。斷言照搬:
// Tab 到整列那顆隱形鈕按 Enter 只開一次;點同一列的刪除鈕只刪除、不連帶開檔。
const keyboardOpen = fn()
const keyboardDelete = fn()
export const RichRowKeyboardContract = {
  name: '豐富樣式 — 整列鍵盤契約',
  tags: ['test-only'],
  parameters: { demoFocus: 'keep' },
  render: () => (
    <div className="max-w-md">
      <FileItem mode="rich" name="Alan Profile.png" status="completed" description="7.5 MB" thumbnailSrc={ALAN_PROFILE_PNG}
        onClick={keyboardOpen} onDownload={() => {}}
        actions={<Button size="xs" iconOnly variant="text" startIcon={Trash2} aria-label="刪除 Alan Profile.png" onClick={keyboardDelete} />} />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    keyboardOpen.mockClear()
    keyboardDelete.mockClear()
    const action = await within(canvasElement).findByRole('button', { name: '開啟 Alan Profile.png' })
    action.focus()
    await userEvent.keyboard('{Enter}')
    await expect(keyboardOpen).toHaveBeenCalledTimes(1)

    // 點同一列 trailing action 的刪除鈕:只該觸發刪除,**不得**連帶觸發整列 onClick。
    // 2026-09-24 補。先前這支 play 只驗了鍵盤 Enter 那一條,於是「點刪除連帶把檔案開起來」
    // 在我們自己的示範裡一路沒人看見 —— 那個洞不是沒人踩到,是**沒有人在量**。
    // `action` 是覆蓋整列的隱形鈕,它的 parentElement 就是列本身;用它把搜尋範圍縮到同一列。
    const row = action.parentElement as HTMLElement
    await userEvent.click(within(row).getByRole('button', { name: '刪除 Alan Profile.png' }))
    await expect(keyboardDelete).toHaveBeenCalledTimes(1)
    await expect(keyboardOpen).toHaveBeenCalledTimes(1)
  },
}

function CompactList({ saved }: { saved: boolean }) {
  const demo = useFileDemo([
    { uid: 'compact-uploading', name: '本月訂單.csv', mimeType: 'text/csv', status: 'uploading', progress: 60, size: '48 KB' },
    { uid: 'compact-error', name: '客戶名單.csv', mimeType: 'text/csv', status: 'error', errorText: '網路連線逾時。', size: '96 KB' },
    { uid: 'compact-report', name: '上月訂單.csv', mimeType: 'text/csv', status: saved ? undefined : 'completed', size: '52 KB' },
  ])
  return (
    <>
      <Toaster />
      {/* @layout-space-magic-ok: compact FileItem 清單列距 4px(file-item.spec.md「List wrapper canonical(多 item 間距)」 Compact + surface=form 那一列 gap-1) */}
      <div className="flex flex-col gap-1 max-w-md">
        {demo.files.map((f) => <FileItem key={f.uid} mode="compact" {...demo.itemProps(f)} />)}
      </div>
      {demo.viewer}
    </>
  )
}

export const Compact = {
  name: '緊湊樣式',
  args: { saved: false },
  argTypes: { saved: { name: '上月訂單已存入草稿', control: 'boolean' } },
  parameters: { docs: { description: { story: '試著重傳「客戶名單」。在 Controls 開啟「上月訂單已存入草稿」，已儲存的檔案就不再顯示進度。' } } },
  render: ({ saved }: { saved: boolean }) => <CompactList key={saved ? 'draft' : 'upload'} saved={saved} />,
}

// 懸停替換:試算表與 PDF 沒有圖片縮圖,不放人臉照片 —— 走 FileItem 自己的檔案類型退回呈現
const HOVER_RICH: DemoFile[] = [
  { uid: 'hover-xlsx', name: 'Q1 營收報表.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', status: 'completed', size: '2.4 MB' },
  { uid: 'hover-pdf', name: '合約草案 v3.pdf', mimeType: 'application/pdf', status: 'error', progress: 0, size: '3.1 MB' },
]
const HOVER_COMPACT: DemoFile[] = [
  { uid: 'hover-csv', name: 'data-2024-q1.csv', mimeType: 'text/csv', status: 'completed', size: '48 KB' },
  { uid: 'hover-json', name: 'backup-failed.json', mimeType: 'application/json', status: 'error', size: '320 KB', errorText: '網路連線逾時。' },
]

// 量測依據:scripts/data/visual-assertions.json 的滑過截圖;讀者看的在「豐富樣式」和「上傳管理器」。
export const HoverSwap = {
  name: '懸停替換',
  tags: ['test-only'],
  parameters: {
    // 說明放 docs、用人話寫(之前畫布上印著符號串與內部待辦代號)
    docs: { description: { story: '把指標移到已完成或失敗的列，試試下載與重試。這些列只有按鈕能操作，所以整列不會變色。' } },
  },
  render: function HoverSwapStory() {
    const rich = useFileDemo(HOVER_RICH, { clickable: false })
    const compact = useFileDemo(HOVER_COMPACT, { clickable: false })
    return (
      <>
        <Toaster />
        <div className="flex flex-col max-w-md gap-[var(--layout-space-loose)]">
          {/* Rich border card list:無外框 + 列距 8px(item-anatomy「連續 item 貼邊合法性」) */}
          {/* @layout-space-magic-ok: rich FileItem 清單列距 8px(file-item.spec.md「List wrapper canonical(多 item 間距)」 Rich + surface=form 那一列 gap-2) */}
          <div className="flex flex-col gap-2">
            {rich.files.map((f, i) => (
              <FileItem key={f.uid} mode="rich" {...rich.itemProps(f)} {...(i === 0 ? { 'data-visual-hover-target': true } : {})} />
            ))}
          </div>
          {/* @layout-space-magic-ok: compact FileItem 清單列距 4px(file-item.spec.md「List wrapper canonical(多 item 間距)」 Compact + surface=form 那一列 gap-1) */}
          <div className="flex flex-col gap-1">
            {compact.files.map((f) => <FileItem key={f.uid} mode="compact" {...compact.itemProps(f)} />)}
          </div>
        </div>
      </>
    )
  },
}

// 已上傳的附件:點列用 FileViewer 開;「圖片」區段只放圖片檔(之前把 報告.pdf / 合約附件.docx 放在圖片區)
// 檔名照照片內容取(2026-11-21 SIB-PV 實查:舊的 seed/event-key-visual 是 Picsum 第 134 張鐵橋、seed/venue-floor-plan 是第 175 張時鐘,
// 檔名卻是「活動主視覺.jpg」「會場平面圖.png」—— 同 Carousel 的圖文不符;Picsum 只有照片,沒有平面圖)。
// 兩張都是活動場地的勘查照(咖啡廳):seed 找法同 ../Carousel/_carousel-demo.ts(先看照片,再找轉址到那一張的 seed;兩種尺寸各查一次)。
const ATTACHMENT_IMAGES: DemoFile[] = [
  { uid: 'attach-1', name: '場勘照片-長桌區.jpg', mimeType: 'image/jpeg', size: '2.3 MB', thumbnailSrc: 'https://picsum.photos/seed/demo-1963/1200/800' }, // Picsum 42:咖啡廳長木桌
  { uid: 'attach-2', name: '場勘照片-靠牆座位.jpg', mimeType: 'image/jpeg', size: '1.1 MB', thumbnailSrc: 'https://picsum.photos/seed/demo-1233/1200/800' }, // 48:白磚牆前的木桌
]
const ATTACHMENT_DOCUMENTS: DemoFile[] = [
  { uid: 'attach-3', name: '場地報價單.pdf', mimeType: 'application/pdf', size: '47 KB' },
  { uid: 'attach-4', name: '器材清單.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: '313 KB' },
]

export const Clickable = {
  name: '已上傳',
  parameters: { docs: { description: { story: '同一張工單的照片和文件分成兩組，照片用縮圖辨認，文件看檔名。點任何一列都能開啟檔案。' } } },
  render: function ClickableStory() {
    const images = useFileDemo(ATTACHMENT_IMAGES)
    const documents = useFileDemo(ATTACHMENT_DOCUMENTS)
    return (
      <>
        {/* 2026-07-14 Dim 68 修:原本同一 list 依檔案類型混 rich(圖片)+ compact(文件),
            違反 file-item.spec.md「❌ 不混用 rich + compact 在同一 list」(Invariant 1 —
            高度差破壞 row rhythm)。改拆兩個區段:圖片整組 rich、文件整組 compact,
            同區段 mode 統一(spec 建議的分區段做法)。 */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md">
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <h3 className="text-caption font-medium text-fg-muted">圖片</h3>
            {/* @layout-space-magic-ok: rich FileItem 清單列距 8px(file-item.spec.md「List wrapper canonical(多 item 間距)」 Rich + surface=form 那一列 gap-2) */}
            <div className="flex flex-col gap-2">
              {images.files.map((f) => <FileItem key={f.uid} mode="rich" {...images.itemProps(f)} />)}
            </div>
          </div>
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <h3 className="text-caption font-medium text-fg-muted">文件</h3>
            {/* @layout-space-magic-ok: compact FileItem 清單列距 4px(file-item.spec.md「List wrapper canonical(多 item 間距)」 Compact + surface=form 那一列 gap-1) */}
            <div className="flex flex-col gap-1">
              {documents.files.map((f) => <FileItem key={f.uid} mode="compact" {...documents.itemProps(f)} />)}
            </div>
          </div>
        </div>
        {images.viewer}
        {documents.viewer}
      </>
    )
  },
}

// surface="upload-manager":右下角背景上傳進度面板(./_demo-files.tsx UploadManagerPanel;
// 組合與行為 = file-item.spec.md「upload-manager 浮層面板 composition」):
//   - 列自帶左右 loose(16px,文字 x 對齊 header 標題)、面板 body 左右 0;上下 tight/2、列間 0(2026-09-25 B12)
//   - 只有完成的列可以點開(onClick),上傳中 / 失敗的列點了沒反應 → 不上滑過底色(B12)
//   - 標頭只有收合鈕(傳輸中只能收合);全部成功 5 秒後整個面板收起,滑過 / 聚焦時暫停;有失敗就不收起
// 試算表與 PDF 沒有圖片縮圖,不放人臉照片。
const UPLOAD_MANAGER_RICH: DemoFile[] = [
  { uid: 'um-rich-uploading', name: 'Alan Profile.png', mimeType: 'image/png', status: 'uploading', progress: 40, uploadingText: '3.0 MB / 7.5 MB', size: '7.5 MB', thumbnailSrc: ALAN_PROFILE_PNG },
  { uid: 'um-rich-completed', name: 'Q1 營收報表.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', status: 'completed', size: '2.4 MB' },
  { uid: 'um-rich-error', name: '合約草案 v3.pdf', mimeType: 'application/pdf', status: 'error', progress: 0, size: '3.1 MB' },
]

// 標題跟著清單變:還有檔案在傳 → 傳完但有失敗 → 全部成功
const uploadManagerTitle = ({ uploading, failed }: { uploading: number; failed: number }) => {
  if (uploading > 0) return `正在上傳 ${uploading} 個項目`
  return failed > 0 ? `${failed} 個項目上傳失敗` : '全部上傳完成'
}

export const UploadManagerSurface = {
  name: '上傳管理器',
  args: { mode: 'rich' },
  argTypes: { mode: { name: '樣式', control: { type: 'radio', labels: { rich: '豐富', compact: '緊湊' } }, options: ['rich', 'compact'] } },
  parameters: { docs: { description: { story: '檔案在背景傳送時，把這個面板放在頁面右下角。傳送中只能收合，不能關閉。刪掉傳送中的檔案，再重試失敗的檔案，全部完成後面板停留 5 秒才收起，指標停在上面就不收。只要有檔案失敗，面板就不會收。收合時又有檔案失敗，面板會自己展開。' } } },
  render: ({ mode }: { mode: 'rich' | 'compact' }) => (
    <>
      <Toaster />
      <UploadManagerPanel key={mode} mode={mode} title={uploadManagerTitle} files={UPLOAD_MANAGER_RICH} hoverTargetId="um-rich-completed" />
    </>
  ),
}

// compact 的面板:body 寫法與 rich 相同(左右 0、上下 tight/2、列間 0),差別只在列本身 ——
// compact 列上 tight/2、下 tight/2 + 8(文字↔bar 6 + bar 2),bar 離列底 tight/2(file-item.tsx 的 compactPadBlock)。
const UPLOAD_MANAGER_COMPACT: DemoFile[] = [
  { uid: 'um-compact-uploading', name: '季度報告.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', status: 'uploading', progress: 60, size: '1.4 MB' },
  { uid: 'um-compact-completed', name: '客戶名單.csv', mimeType: 'text/csv', status: 'completed', size: '86 KB' },
  { uid: 'um-compact-error', name: '封面.png', mimeType: 'image/png', status: 'error', size: '2.2 MB' },
]

// 量測依據:scripts/gates/browser/layout-body-edges-invariant.mjs 量最後一列的進度條到面板底;讀者看的在「上傳管理器」,把樣式切成緊湊。
export const UploadManagerCompactSurface = {
  name: '上傳管理器 · 緊湊(無邊框)',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '批次同步時，以檔名逐列核對進度。試著收合面板，再展開查看結果。' } } },
  render: () => (
    <>
      <Toaster />
      <UploadManagerPanel mode="compact" title="同步 3 個檔案" files={UPLOAD_MANAGER_COMPACT} />
    </>
  ),
}
