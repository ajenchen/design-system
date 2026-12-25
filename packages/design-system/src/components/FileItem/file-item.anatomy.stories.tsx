// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { X, Download } from 'lucide-react'
import { FileItem } from './file-item'
import { useFileDemo, type DemoFile } from './_demo-files'
import { Button } from '@/design-system/components/Button/button'
import { Toaster } from '@/design-system/components/Toast/toast'
import { DocTable, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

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
    <ExampleStack>
      <ExampleSection title="檔案列結構" description="豐富樣式用縮圖辨認檔案，大小與說明一直顯示。緊湊樣式用迴紋針，只在失敗時顯示說明。兩種樣式的列尾都放狀態與操作。">
        <div className="grid grid-cols-2 gap-6 max-md:grid-cols-1">
          <ExampleGroup>
            <SpecLabel as="div">豐富樣式</SpecLabel>
            <div className="flex flex-col gap-2">
              <FileItem name="Q1-report.pdf" description="2.4 MB · 上傳中 75%" status="uploading" progress={75} mode="rich" />
              <FileItem name="Alan Profile.png" description="7.5 MB" mode="rich" thumbnailSrc={ALAN_PROFILE_PNG} />
            </div>
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="div">緊湊樣式</SpecLabel>
            <div className="flex flex-col gap-1">
              <FileItem name="本月訂單.csv" status="uploading" progress={42} />
              <FileItem name="客戶名單.csv" status="error" description="網路連線逾時。" />
              <FileItem name="上月訂單.csv" />
            </div>
          </ExampleGroup>
        </div>
      </ExampleSection>

      <ExampleSection title="屬性速查">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['name', 'string', '必填', '檔名'],
                ['mode', "'compact' | 'rich'", "'compact'", '緊湊以 16px 迴紋針標示檔案，豐富以 48px 縮圖呈現。'],
                ['surface', "'form' | 'upload-manager'", "'form'", '表單中的豐富樣式有邊框。上傳管理器由面板提供外框，每列自行留出左右內距。'],
                ['status', "'uploading' | 'completed' | 'error'", '—', '上傳狀態(不傳=已上傳靜態)'],
                ['progress', 'number', '0', '範圍 0 到 100。完成時固定為 100。'],
                ['description', 'ReactNode', '—', '豐富樣式皆可顯示，緊湊樣式僅在失敗時顯示。'],
                ['thumbnailSrc', 'string', '—', '豐富樣式的縮圖網址。沒有提供或載入失敗時，顯示代表那種檔案的圖示。'],
                ['actions', 'ReactNode', '—', '列尾操作，例如取消或移除。'],
                ['onDownload', '() => void', '—', '完成時，移入指標或聚焦後可下載。'],
                ['onRetry', '() => void', '—', '失敗時，移入指標或聚焦後可重試。'],
                ['onClick', '() => void', '—', '讓整列可開啟檔案。可點擊的列才會在滑過時改變底色。'],
                ['actionAriaLabel', 'string', '開啟 {name}', '整列可以點開時，讀屏念出的名稱。'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  // 設定的初值 = 元件預設
  args: {
    name: 'Alan Profile.png',
    mode: 'compact',
    status: undefined,
    progress: 0,
    description: '7.5 MB',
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
    <ExampleSection title="切換樣式與狀態" description={<>在 Controls 將 <code>mode</code> 改成 <code>rich</code>，查看縮圖和說明。再切換上傳狀態、調整進度。完成時無論輸入多少，進度條都會填滿。</>}>
      <div className="max-w-lg">
        <FileItem {...args} />
      </div>
    </ExampleSection>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="各狀態的文字與圖示" description="上傳狀態改變進度條與狀態圖示的顏色。失敗時會加強錯誤說明，檔名和整列底色維持原樣。">
        <DocTable>
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>檔名字色</Th>
                <Th>說明字色</Th>
                <Th>進度條填色</Th>
                <Th>狀態圖示</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>無 status(已上傳)</Td>
                <Td><TokenCell token="--foreground" /></Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
                <Td>沒有進度條</Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td mono>uploading</Td>
                <Td><TokenCell token="--foreground" /></Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
                <Td><TokenCell token="--info" display="--info(inProgress)" /></Td>
                <Td>豐富樣式顯示百分比 <TokenCell token="--fg-secondary" />，緊湊樣式只有進度條</Td>
              </tr>
              <tr>
                <Td mono>completed</Td>
                <Td><TokenCell token="--foreground" /></Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
                <Td><TokenCell token="--success" /></Td>
                <Td><TokenCell token="--success" display="StatusSuccessIcon text-success" /></Td>
              </tr>
              <tr>
                <Td mono>error</Td>
                <Td><TokenCell token="--foreground" /></Td>
                <Td><TokenCell token="--error-text" display="--error-text(加強)" /></Td>
                <Td><TokenCell token="--error" /></Td>
                <Td><TokenCell token="--error" display="StatusErrorIcon text-error" /></Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection
        title="列與按鈕的滑過底色"
        description={<>只有提供 <code>onClick</code> 的列才會改變底色。指標移到按鈕時，按鈕自己的滑過色疊在列底色上。</>}
      >
        <DocTable>
            <thead>
              <tr><Th>樣式與狀態</Th><Th>底色</Th><Th>原因</Th></tr>
            </thead>
            <tbody>
              <tr><Td mono>rich + surface=form(所有狀態)</Td><Td><TokenCell token="--surface" /> + <TokenCell token="--border" /></Td><Td>附件放在表單或訊息裡，靠邊框讓每個檔案各自成一張卡片。</Td></tr>
              <tr><Td mono>rich + surface=upload-manager(所有狀態)</Td><Td>沒有邊框和底色，直角。列鋪滿面板寬。</Td><Td>面板本身就是容器，列再加邊框會變成兩層。檔案之間靠左側的縮圖分開。</Td></tr>
              <tr><Td mono>compact 無 status</Td><Td><TokenCell token="--secondary" /> (= neutral-3)</Td><Td>用灰底標出一個檔案的範圍。和 Badge 的 low、進度條的軌道同色。</Td></tr>
              <tr><Td mono>compact 有 status</Td><Td><code>transparent</code></Td><Td>列底的進度條一直看得到，已經標出這一列，不再加底色。</Td></tr>
              <tr><Td mono>滑過:rich + surface=form + onClick</Td><Td><TokenCell token="--surface" /> + 疊 <TokenCell token="--neutral-hover" />(bg-interaction-hover)</Td><Td>卡片的底色不變，滑過時在上面疊一層。</Td></tr>
              <tr><Td mono>滑過:compact 無 status + onClick</Td><Td><TokenCell token="--secondary-hover" /></Td><Td>本來就有灰底，滑過時換成下一階的灰。</Td></tr>
              <tr><Td mono>滑過:透明的列(compact 有 status、upload-manager)+ onClick</Td><Td><TokenCell token="--neutral-hover" /></Td><Td>本來沒有底色，滑過時才出現。upload-manager 的底色鋪滿面板寬。</Td></tr>
              <tr><Td mono>滑過:沒有 onClick</Td><Td><code>無變化</code></Td><Td>點這一列沒有反應，所以不變色。滑過時換成下載或重試的按鈕，仍有自己的滑過色。</Td></tr>
              <tr><Td mono>error</Td><Td><code>容器不變</code></Td><Td>只有說明、進度條和圖示變紅。整列不變色，免得蓋過其他資訊。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="兩種模式的尺寸" description={<>兩種模式共用檔名字級，差異在縮圖、進度條和內距。下表的內距是表單用的（<code>surface="form"</code>，預設）。上傳管理器（<code>surface="upload-manager"</code>）的左右內距改用 <code>--layout-space-loose</code>，跟面板標題對齊，上下內距也跟著密度調整。</>}>
        <DocTable>
            <thead>
              <tr>
                <Th>項目</Th>
                <Th>compact(預設)</Th>
                <Th>rich</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td>左側圖示或縮圖</Td><Td>16px 迴紋針，顏色是 fg-muted。</Td><Td>48px 方形縮圖。沒有縮圖時，裡面放 28px 檔案圖示。</Td></tr>
              <tr><Td>列高（沒有進度條）</Td><Td>一行檔名的高度，加上下內距各 8px。左右內距各 12px。</Td><Td>文字區至少跟縮圖一樣高（48px），加上下內距各 12px。</Td></tr>
              <tr><Td>檔名字級</Td><Td>text-body，行高 1.3，方便快速找檔案。</Td><Td>跟 compact 相同。</Td></tr>
              <tr><Td>進度條</Td><Td>粗 2px，貼在列底。</Td><Td>粗 4px，放在文字下方，底部對齊縮圖底部。</Td></tr>
              <tr><Td>操作按鈕</Td><Td>放在右側，只有圖示的 xs 按鈕，固定 24px，不會撐高這一列。</Td><Td>放在右側，只有圖示的 xs 按鈕，固定 24px，這也是列內按鈕的上限。有多顆時橫排。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

    </ExampleStack>
  ),
}

// 狀態行為的四張卡各自接上真的反應:取消 / 移除 = 那一列拿掉;完成、失敗的狀態圖示在滑過 / 聚焦時換成下載、重試(不另放一顆);
// 重試 = 回到上傳中、跑完變完成;「報名須知.pdf」點列用 FileViewer 開,它的下載鈕跳通知。
const STATE_FILES: DemoFile[] = [
  { uid: 'state-uploading', name: '場地平面圖.pdf', mimeType: 'application/pdf', status: 'uploading', progress: 60, uploadingText: '2.4 MB · 上傳中 60%', size: '2.4 MB' },
  { uid: 'state-completed', name: '活動企劃書.pdf', mimeType: 'application/pdf', status: 'completed', size: '2.4 MB', description: '2.4 MB · 已上傳' },
  { uid: 'state-error', name: '場地租借合約.pdf', mimeType: 'application/pdf', status: 'error', size: '2.4 MB', errorText: '網路中斷，請重試。', errorLog: false },
  { uid: 'state-static', name: '報名須知.pdf', mimeType: 'application/pdf', size: '1.2 MB', description: '已儲存 · 1.2 MB' },
]

export const StateBehavior: Story = {
  name: '狀態行為',
  render: function StateBehaviorStory() {
    const demo = useFileDemo(STATE_FILES, { clickable: false })
    return (
      <>
        <Toaster />
        {/* 兩則有標題的範例上下疊:距離由標題級數決定(共用 ExampleStack;typography.spec.md「文件樣式」) */}
        <ExampleStack className="max-w-lg">
          <ExampleSection title="上傳中、完成、失敗與已儲存" description="把指標移到完成的檔案，勾號會換成下載。移到失敗的檔案，叉號會換成重試。沒有提供下載或重試時，圖示維持原樣。只有最後一列能點開，所以只有它會整列變色。">
            <div className="flex flex-col gap-2">
              {demo.files.map((f) => {
                const base = demo.itemProps(f)
                if (f.status === 'uploading') {
                  return <FileItem key={f.uid} mode="rich" {...base} actions={<Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`取消上傳 ${f.name}`} onClick={() => demo.remove(f.uid)} />} />
                }
                if (f.status === 'completed') return <FileItem key={f.uid} mode="rich" {...base} actions={undefined} />
                if (f.status === 'error') {
                  return <FileItem key={f.uid} mode="rich" {...base} actions={<Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`移除 ${f.name}`} onClick={() => demo.remove(f.uid)} />} />
                }
                return (
                  <FileItem key={f.uid} mode="rich" {...base} onClick={() => demo.open(f.uid)}
                    actions={<Button variant="text" size="xs" iconOnly startIcon={Download} aria-label={`下載 ${f.name}`} onClick={() => demo.download(f)} />} />
                )
              })}
            </div>
          </ExampleSection>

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
    <ExampleSection title="無障礙設計" paragraph>
      <TutorialList>
        <li>進度條的語音標籤會包含檔名，不額外取得焦點。</li>
        <li>狀態圖示不會被朗讀。替換成按鈕後會提供名稱，自訂列內操作也要帶上檔名，例如「下載 report.pdf」。</li>
        <li>傳入 <code>onClick</code> 後，按 Tab 可聚焦整列，按 Enter 或空白鍵開啟。列內操作按鈕各自取得焦點。</li>
        <li>放在 FileUpload 可操作的內建清單時，整份清單只占一個 Tab 停靠點。用上下鍵換列，右鍵進入操作區。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
