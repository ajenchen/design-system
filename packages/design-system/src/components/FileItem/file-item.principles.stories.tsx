// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { X, Download, RotateCw } from 'lucide-react'
import { FileItem } from './file-item'
import { useFileDemo, type DemoFile } from './_demo-files'
import { Button } from '@/design-system/components/Button/button'
import { Toaster } from '@/design-system/components/Toast/toast'
import { SurfaceBody } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/FileItem/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-lg' })

type FileDemo = ReturnType<typeof useFileDemo>
/**
 * 規則裡的一列範例檔案,鈕都接上真的反應(./_demo-files.tsx):取消 / 移除 = 那一列拿掉、重試 = 回到上傳中、下載 = 跳通知、
 * `openOnClick` = 點列用 FileViewer 開。各則規則自己決定這一列放哪幾顆鈕(`actions` 依目前狀態給)。
 * 之前這些鈕都沒有 onClick(user 2026-09-08「一堆按鈕都無法正常反應」:畫面上看得到的按鈕都要能動)。
 */
function FileSample({ file, actions, openOnClick = false }: {
  file: DemoFile
  actions?: (f: DemoFile, demo: FileDemo) => React.ReactNode
  openOnClick?: boolean
}) {
  const demo = useFileDemo([file], { clickable: false })
  return (
    <>
      {demo.files.map((f) => (
        <FileItem key={f.uid} mode="rich" {...demo.itemProps(f)} onDownload={undefined} onRetry={undefined}
          onClick={openOnClick ? () => demo.open(f.uid) : undefined} actions={actions?.(f, demo)} />
      ))}
      {demo.viewer}
    </>
  )
}
const cancelButton = (f: DemoFile, demo: FileDemo) => (
  <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`取消上傳 ${f.name}`} onClick={() => demo.remove(f.uid)} />
)
const retryButton = (f: DemoFile, demo: FileDemo) => (
  <Button variant="text" size="xs" iconOnly startIcon={RotateCw} aria-label={`重試 ${f.name}`} onClick={() => demo.retry(f.uid)} />
)
const removeButton = (f: DemoFile, demo: FileDemo) => (
  <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`移除 ${f.name}`} onClick={() => demo.remove(f.uid)} />
)
const downloadButton = (f: DemoFile, demo: FileDemo) => (
  <Button variant="text" size="xs" iconOnly startIcon={Download} aria-label={`下載 ${f.name}`} onClick={() => demo.download(f)} />
)

// ── WhenToUse — 何時使用 FileItem ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / WhenNotToUse(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>一列代表一個檔案。郵件草稿裡的既有附件和新上傳的檔案可以放在同一份清單，讓寄件人一次核對。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>要找照片時，用縮圖總覽或 Carousel。要展開資料夾層級時，用 TreeView。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <p>用 FileUpload 接收新檔案，用 FileItem 列出結果。若需要預覽，點擊檔案列後再開啟 FileViewer。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ModeRule: Story = {
  name: '模式選擇（緊湊 vs 豐富）',
  render: () => (
    <TutorialPage>
      <p>讀者靠什麼認出檔案？</p>
      <TutorialList>
        <li>匯入報表時，檔名和進度通常足夠。用<StoryLink kind="Design System/Components/FileItem/展示" name="緊湊樣式">緊湊樣式</StoryLink>，失敗時再顯示原因。</li>
        <li>挑選照片或設計稿時，縮圖有助於辨識內容。用<StoryLink kind="Design System/Components/FileItem/展示" name="豐富樣式">豐富樣式</StoryLink>，也能顯示檔案大小。</li>
        <li>一組清單維持相同列高。兩種閱讀方式都需要時，像<StoryLink kind="Design System/Components/FileItem/展示" name="已上傳">工單附件</StoryLink>一樣分成圖片與文件兩組。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const StatusProgressRule: Story = {
  name: '上傳狀態與進度視覺',
  // Toaster 是 app 層 Provider,放 story 外層,不當成教學頁裡的一塊(同 Toast 設計原則頁的 decorators)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="上傳管理器保留完成進度"
        note="使用者回來核對整批結果時，需要知道哪些檔案已經成功。完成的列保留勾號和完整進度條。"
      >
        {/* surface="upload-manager" 的列只在上傳管理器面板裡成立(列自帶左右 16px,面板 body 左右 0;B12)——
            單獨放會多出內距、跟同頁其他範例對不齊,所以照 file-item.stories.tsx UploadManagerSurface 的面板組合包起來(M23(d)) */}
        <div className="max-w-md flex flex-col rounded-lg border border-border bg-surface-raised shadow-[var(--elevation-200)]">
          <SurfaceBody className="flex flex-col gap-0 !px-0 !py-[calc(var(--layout-space-tight)/2)]">
            <FileItem
              name="final-contract.pdf"
              description="2.1 MB"
              status="completed"
              surface="upload-manager"
              mode="rich"
            />
          </SurfaceBody>
        </div>
      </TutorialRule>

      <TutorialRule
        title="已儲存的附件移除進度"
        note="同一份合約存入工單後，只需辨認檔案與簽署狀態。點檔名進入檢視器，或按右側按鈕下載。"
      >
        <FileSample
          file={{ uid: 'rule-contract', name: 'final-contract.pdf', mimeType: 'application/pdf', size: '2.1 MB', description: '已簽署 · 2.1 MB' }}
          openOnClick
          actions={downloadButton}
        />
      </TutorialRule>
    </TutorialPage>
  ),
}

export const ActionsRule: Story = {
  name: '列內動作',
  // Toaster 是 app 層 Provider,放 story 外層,不當成教學頁裡的一塊(同 Toast 設計原則頁的 decorators)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="傳送中可取消"
        note="把取消按鈕留在列尾，選錯檔案時不必等到上傳結束。"
      >
        <FileSample
          file={{ uid: 'rule-video', name: '活動精華.mov', mimeType: 'video/quicktime', status: 'uploading', progress: 12, uploadingText: '450 MB · 上傳中 12%', size: '450 MB' }}
          actions={cancelButton}
        />
      </TutorialRule>

      <TutorialRule
        title="失敗時說明原因，讓人選擇重試或移除"
        note="網路中斷時，可以保留檔案重試。若選錯檔案，也能直接移除。"
      >
        <FileSample
          file={{ uid: 'rule-failed', name: '場地租借合約.pdf', mimeType: 'application/pdf', status: 'error', size: '1.6 MB', errorText: '網路中斷，請重試', errorLog: false }}
          actions={(f, demo) => (
            f.status === 'uploading' ? cancelButton(f, demo)
              : f.status === 'completed' ? downloadButton(f, demo)
                // 兩顆動作鈕直接交給 FileItem 的 actions 槽:槽距由元件的 ItemSuffix 擁有,不自己包一層 flex
                : <>{retryButton(f, demo)}{removeButton(f, demo)}</>
          )}
        />
      </TutorialRule>

      <p>取消和移除要一直看得見。下載或重試可以在<StoryLink kind="Design System/Components/FileItem/展示" name="懸停替換">指標移入或鍵盤聚焦時取代狀態圖示</StoryLink>。</p>
    </TutorialPage>
  ),
}
