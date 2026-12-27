import { useState } from 'react'
import type { Meta } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { Toaster, toast, ToastSurface } from './toast'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta = {
  title: 'Design System/Components/Toast/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '複製、儲存或同步後，用 Toast 短暫回報結果。錯過訊息就無法繼續時，改用留在頁面的 Alert。' } },
  },
}
export default meta

function ResultNotifications() {
  const [report, setReport] = useState<'none' | 'ready' | 'open'>('none')
  return (
    <ExampleGroup>
      <ButtonGroup>
        <Button variant="tertiary" onClick={() => toast({ title: '檔案已複製到剪貼簿' })}>複製檔案</Button>
        <Button variant="tertiary" onClick={() => toast({ variant: 'success', title: '專案已儲存', description: '變更已同步到所有成員' })}>儲存專案</Button>
        <Button variant="tertiary" onClick={() => {
          setReport('ready')
          toast({
            variant: 'warning',
            title: '匯入部分完成',
            description: '已匯入 117 筆，略過 3 筆。',
            action: { label: '查看', onClick: () => setReport('open') },
          })
        }}>匯入資料</Button>
        <Button variant="tertiary" onClick={() => toast({ variant: 'error', title: '無法連線伺服器', description: '請檢查網路後再試一次', action: { label: '重試', onClick: () => toast({ variant: 'success', title: '已重新連線' }) } })}>同步資料</Button>
      </ButtonGroup>
      {report === 'ready' && <Button variant="link" onClick={() => setReport('open')}>查看匯入紀錄</Button>}
      {report === 'open' && <p role="status" className="text-body">第 8、17、24 列缺少電子郵件，請補齊後重送這 3 筆。</p>}
      <Toaster />
    </ExampleGroup>
  )
}

export const Interactive = {
  name: '點擊觸發通知',
  parameters: { docs: { description: { story: '一件工作只報一次結果。「匯入資料」處理 120 筆，也合成一則，寫出成功和略過的筆數。按「查看」看是哪幾筆。通知消失後，按頁面上的「查看匯入紀錄」也看得到。' } } },
  render: () => <ResultNotifications />,
}

// 同一則通知在兩種頁面主題下的外觀。欄標供 overlay-story-contract-invariant.mjs R6 讀取。
function StaticToast({ pageTheme }: { pageTheme: 'light' | 'dark' }) {
  const [shown, setShown] = useState(true)
  return (
    <ExampleGroup>
      <SpecLabel strong>{pageTheme} mode</SpecLabel>
      {/* @layout-space-magic-ok: 依 layoutSpace.spec.md「刻意固定」的視覺平衡原則，示範框留 32px 內距展示陰影，陰影來源見 toast.spec.md「Container 架構」。 */}
      <div data-theme={pageTheme} className="p-8 rounded-md bg-canvas text-foreground border border-divider">
        <div className="w-[360px]">
          {shown && (
            <ToastSurface
              variant="success"
              title="報表已匯出"
              description="「第三季營收.csv」已下載到這部裝置"
              onDismiss={() => setShown(false)}
              inverseTheme={pageTheme === 'light' ? 'dark' : 'light'}
            />
          )}
        </div>
      </div>
    </ExampleGroup>
  )
}

// 只給檢查看(test-only):淺、深兩種頁面各畫一則;讀者看的對照在設計規格頁「色彩對照表」
export const WithDescription = {
  name: '有標題與描述',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
      <StaticToast pageTheme="light" />
      <StaticToast pageTheme="dark" />
    </div>
  ),
}

// 朗讀區域互動 —— 只給閘看(test-only):Sonner 寫死的 polite 視覺區塊與 DS 自己的兩個朗讀區,連續相同訊息也要每次播報。
// 讀者看的無障礙說明在設計規格頁「無障礙與鍵盤」。
export const LiveRegionContract = {
  name: '朗讀區域互動',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Button
        data-testid="toast-live-neutral"
        onClick={() => toast({
          variant: 'neutral',
          title: '相同通知',
          description: '連續觸發仍必須播報',
          action: { label: '復原', onClick: () => {} },
          duration: 60000,
        })}
      >
        neutral
      </Button>
      <Button data-testid="toast-live-info" onClick={() => toast({ variant: 'info', title: '資訊通知', duration: 60000 })}>info</Button>
      <Button data-testid="toast-live-success" onClick={() => toast({ variant: 'success', title: '成功通知', duration: 60000 })}>success</Button>
      <Button data-testid="toast-live-warning" onClick={() => toast({ variant: 'warning', title: '警告通知', duration: 60000 })}>warning</Button>
      <Button data-testid="toast-live-error" onClick={() => toast({ variant: 'error', title: '錯誤通知', duration: 60000 })}>error</Button>
      <Toaster />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)
    const sonnerRegion = canvasElement.querySelector<HTMLElement>('section[aria-live="polite"]')
    const politeRegion = canvasElement.querySelector<HTMLElement>('[data-toast-live-region="polite"]')
    const assertiveRegion = canvasElement.querySelector<HTMLElement>('[data-toast-live-region="assertive"]')

    await expect(sonnerRegion).not.toBeNull()
    await expect(politeRegion).not.toBeNull()
    await expect(assertiveRegion).not.toBeNull()
    if (!sonnerRegion || !politeRegion || !assertiveRegion) return

    // Sonner viewport and both DS announcers must be siblings; neither DS region may be nested in
    // Sonner's hard-coded polite region.
    await expect(politeRegion.parentElement).toBe(sonnerRegion.parentElement)
    await expect(assertiveRegion.parentElement).toBe(sonnerRegion.parentElement)
    await expect(sonnerRegion.contains(politeRegion)).toBe(false)
    await expect(sonnerRegion.contains(assertiveRegion)).toBe(false)
    await expect(politeRegion).toHaveAttribute('role', 'status')
    await expect(politeRegion).toHaveAttribute('aria-live', 'polite')
    await expect(assertiveRegion).toHaveAttribute('role', 'alert')
    await expect(assertiveRegion).toHaveAttribute('aria-live', 'assertive')

    const MutationObserverCtor = canvasElement.ownerDocument.defaultView?.MutationObserver
    if (!MutationObserverCtor) throw new Error('MutationObserver is required for the Toast live-region contract')
    let politeChildMutations = 0
    const observer = new MutationObserverCtor((records) => {
      politeChildMutations += records.filter((record) => record.type === 'childList').length
    })
    observer.observe(politeRegion, { childList: true })

    await userEvent.click(canvas.getByTestId('toast-live-neutral'))
    await waitFor(() => expect(politeRegion).toHaveTextContent('相同通知。連續觸發仍必須播報'))
    const firstSequence = politeRegion.dataset.announcementSequence
    const mutationsAfterFirstTrigger = politeChildMutations

    const visualContent = await waitFor(() => {
      const node = canvasElement.querySelector<HTMLElement>('[data-toast-visual-content]')
      expect(node).not.toBeNull()
      return node
    })
    await expect(visualContent).toHaveAttribute('role', 'group')
    await expect(visualContent).toHaveAttribute('aria-live', 'off')
    await expect(visualContent?.closest('[aria-hidden="true"]')).toBeNull()
    const visualToast = visualContent?.closest<HTMLElement>('[data-sonner-toast]')
    await expect(visualToast).toHaveAttribute('tabindex', '-1')
    await expect(visualContent?.querySelector('[aria-label="關閉通知"]')).not.toBeNull()
    await expect(visualContent?.textContent).toContain('復原')
    // There may be aria-live="off" visual groups, but no active nested live region.
    await expect(sonnerRegion.querySelector('[aria-live="polite"], [aria-live="assertive"]')).toBeNull()

    await userEvent.click(canvas.getByTestId('toast-live-neutral'))
    await waitFor(() => expect(politeRegion.dataset.announcementSequence).not.toBe(firstSequence))
    await waitFor(() => expect(politeChildMutations).toBeGreaterThan(mutationsAfterFirstTrigger))

    for (const [testId, message] of [
      ['toast-live-info', '資訊通知'],
      ['toast-live-success', '成功通知'],
    ] as const) {
      await userEvent.click(canvas.getByTestId(testId))
      await waitFor(() => expect(politeRegion).toHaveTextContent(message))
    }
    await expect(assertiveRegion).toBeEmptyDOMElement()

    for (const [testId, message] of [
      ['toast-live-warning', '警告通知'],
      ['toast-live-error', '錯誤通知'],
    ] as const) {
      await userEvent.click(canvas.getByTestId(testId))
      await waitFor(() => expect(assertiveRegion).toHaveTextContent(message))
    }

    observer.disconnect()
  },
}
