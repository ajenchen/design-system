import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FileViewer, type FileInfo } from './file-viewer'
import { Button } from '@/design-system/components/Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { DocPre, DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/FileViewer/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const sampleFiles: FileInfo[] = [
  { id: 'doc-1', url: 'https://picsum.photos/seed/demo-1977/1600/1000', name: '筆電使用情境.jpg', mimeType: 'image/jpeg', size: 612_000, description: '封面用圖，請保留雙手與鍵盤。', metadata: { 攝影師: 'Claire Wu', 建立日期: '2026-04-17' } },
  { id: 'doc-2', url: 'https://picsum.photos/seed/demo-693/1600/1000', name: '桌面俯視.jpg', mimeType: 'image/jpeg', size: 484_000, description: '跨頁照片。' },
  { id: 'doc-3', url: 'https://picsum.photos/seed/demo-129/1600/1000', name: '機身側面.jpg', mimeType: 'image/jpeg', size: 392_000 },
]

// ─── 1. Overview ─────────────────────────────────────────────────────────────

// 檢閱器的開關一律用 DS 的 SegmentedControl(之前是瀏覽器原生 checkbox / <select>,長相跟 DS 不同,
// 滑鼠開原生選單還會吃到全域焦點框;同批 DropdownMenu / Select 規格頁檢閱器都用 SegmentedControl)。
// 定義在模組層:元件函式定義在 render() 裡會每次 setState 都換身分、整棵樹卸載重掛(2026-09-17 全 DS 掃描抓到的同一類)。
const InspectorControl = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center gap-2">
    <SpecLabel tone="foreground" mono className="w-28 shrink-0">{label}</SpecLabel>
    {children}
  </div>
)
const OnOff = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <InspectorControl label={label}>
    <SegmentedControl size="sm" aria-label={label} value={value ? 'on' : 'off'} onValueChange={(v) => onChange(v === 'on')}>
      <SegmentedControlItem value="off">關</SegmentedControlItem>
      <SegmentedControlItem value="on">開</SegmentedControlItem>
    </SegmentedControl>
  </InspectorControl>
)

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="檢視器的四個區域" description="開啟後，工具列固定在上方，檔案填滿剩餘空間。按 I 展開右側資訊面板，多檔瀏覽時可在下方加上縮圖列。">
        <DocTable>
            <thead>
              <tr>
                <Th>區塊</Th>
                <Th>條件</Th>
                <Th>尺寸與樣式</Th>
                <Th>作用</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>工具列</Td>
                <Td>永遠顯示</Td>
                <Td mono>--chrome-header-height, bg-surface-raised, border-b</Td>
                <Td>顯示檔名，依序放置縮放、資訊、下載與關閉。</Td>
              </tr>
              <tr>
                <Td mono>檢視區</Td>
                <Td>永遠顯示</Td>
                <Td mono>flex-1</Td>
                <Td>顯示目前檔案，左右兩側放換檔箭頭。</Td>
              </tr>
              <tr>
                <Td mono>資訊面板</Td>
                <Td mono>infoOpen === true</Td>
                <Td mono>w-80 shrink-0, border-l</Td>
                <Td>包含說明欄和檔案資料，預設收起。</Td>
              </tr>
              <tr>
                <Td mono>縮圖列</Td>
                <Td mono>showFilmstrip && files.length &gt; 1</Td>
                <Td mono>h-24, bg-surface-raised, border-t, pt-px</Td>
                <Td>水平捲動，可直接跳到指定檔案。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="FileViewer 屬性">
        <DocTable>
            <thead>
              <tr>
                <Th>屬性</Th>
                <Th>型別</Th>
                <Th>預設值</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              {([
                ['files', 'FileInfo[]', '—', '可預覽的檔案清單。空清單不會開啟檢視器。'],
                ['open', 'boolean', '—', '從外部控制開關，與 defaultOpen 擇一使用。'],
                ['defaultOpen', 'boolean', 'false', '由檢視器管理開關時設定初始值。'],
                ['onOpenChange', '(open: boolean) => void', '—', '通知開關變化。'],
                ['persistentElements', '() => Element[]', '—', '檢視器開啟時仍可操作的區域，例如常駐評論欄。'],
                ['portalContainer', 'HTMLElement | null', '—', '指定檢視器掛載的容器。'],
                ['maskContainer', 'HTMLElement | null', '—', '與常駐區域並存時，指定遮罩覆蓋的容器。'],
                ['initialIndex', 'number', '0', '初始檔案位置，從 0 開始。'],
                ['index', 'number', '—', '從外部指定目前檔案，省略時由檢視器管理。'],
                ['onIndexChange', '(index: number) => void', '—', '換檔時回傳新位置。'],
                ['onDescriptionChange', '(fileId, description) => void', '—', '修改說明並移開焦點時回傳檔案識別碼與文字。'],
                ['readOnly', 'boolean', 'false', '說明可選取和複製，不能修改。'],
                ['showFilmstrip', 'boolean', 'false', '開啟後，至少有兩個檔案才會顯示縮圖列。'],
                ['allowDownload', 'boolean', 'true', '是否顯示工具列的下載按鈕。'],
                ['onDownload', '(file: FileInfo) => void', '—', '自訂下載方式。檔案放在別的網域時一定要傳，否則按下載只會另開分頁。'],
                ['labels', 'FileViewerLabels', 'DEFAULT_LABELS', <>可逐項覆寫按鈕與欄位提示。未指定時沿用 <StoryLink kind="Design System/Components/Pagination/展示" name="換成其他語言">I18nProvider</StoryLink> 或預設文字。</>],
              ] as const).map(([p, t, d, desc]) => (
                <tr key={p}>
                  <Td mono>{p}</Td>
                  <Td mono>{t}</Td>
                  <Td mono>{d}</Td>
                  <Td>{desc}</Td>
                </tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="FileInfo 檔案資料">
        <DocTable>
            <thead>
              <tr>
                <Th>欄位</Th>
                <Th>型別</Th>
                <Th>必要</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              {([
                ['id', 'string', '必要', '唯一識別碼，修改說明時用來對應檔案。'],
                ['url', 'string', '必要', '載入檔案的網址。'],
                ['name', 'string', '必要', '工具列與下載時使用的檔名。'],
                ['mimeType', 'string', '必要', '用來判斷預覽方式。'],
                ['thumbnailSrc', 'string', '選用', '縮圖列裡的縮圖網址，哪種檔案都能給。沒有提供時，圖片檔用原圖，其他檔案顯示圖示和副檔名。載入失敗時也顯示圖示和副檔名。'],
                ['size', 'number', '選用', '檔案大小，單位為位元組。'],
                ['description', 'string', '選用', '資訊面板中的說明初值。'],
                ['metadata', 'Record<string, string | number>', '選用', '資訊面板中的其他資料，每組名稱和值各占一列。'],
              ] as const).map(([f, t, req, desc]) => (
                <tr key={f}>
                  <Td mono>{f}</Td>
                  <Td mono>{t}</Td>
                  <Td>{req}</Td>
                  <Td>{desc}</Td>
                </tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ─── 2. Inspector ────────────────────────────────────────────────────────────

export const Inspector: Story = {
  name: '元件檢閱器',
  decorators: [(Story) => (<><Story /><Toaster /></>)],
  render: () => {
    const [showFilmstrip, setShowFilmstrip] = React.useState(true)
    const [readOnly, setReadOnly] = React.useState(false)
    const [allowDownload, setAllowDownload] = React.useState(true)
    const [filesCount, setFilesCount] = React.useState(3)
    const [open, setOpen] = React.useState(false)

    const [photos, setPhotos] = React.useState(sampleFiles)
    const files = photos.slice(0, filesCount)

    return (
      <ExampleStack className="max-w-[1080px]">
        <ExampleSection title="互動預覽" description="開啟縮圖列，分別以一個和三個檔案預覽。再切換唯讀與下載設定，檢查說明欄和工具列的變化。">
          {/* 一列一個設定、控制項左緣對齊,同其他元件檢閱器 */}
          <div className="flex flex-col gap-2.5">
            <OnOff label="showFilmstrip" value={showFilmstrip} onChange={setShowFilmstrip} />
            <OnOff label="readOnly" value={readOnly} onChange={setReadOnly} />
            <OnOff label="allowDownload" value={allowDownload} onChange={setAllowDownload} />
            <InspectorControl label="filesCount">
              <SegmentedControl size="sm" aria-label="filesCount" value={String(filesCount)} onValueChange={(v) => setFilesCount(Number(v))}>
                {['1', '2', '3'].map((n) => <SegmentedControlItem key={n} value={n}>{n}</SegmentedControlItem>)}
              </SegmentedControl>
            </InspectorControl>
          </div>
          <ExampleGroup align="start">
            {/* 單獨的觸發鈕一律 tertiary(story-rules.md「按鈕 variant 的選擇」;之前是 primary) */}
            <Button variant="tertiary" onClick={() => setOpen(true)}>
              開啟檢視器
            </Button>
            <FileViewer
              files={files}
              onDescriptionChange={(id, description) =>
                setPhotos(prev => prev.map(file => file.id === id ? { ...file, description } : file))
              }
              open={open}
              onOpenChange={setOpen}
              // 照片在別的網域 → 必須自己接(file-viewer.spec.md「右 Action」);範例用通知代替
              onDownload={(file) => { toast({ title: `已開始下載 ${file.name}` }) }}
              showFilmstrip={showFilmstrip}
              readOnly={readOnly}
              allowDownload={allowDownload}
            />
            <DocText>只有一個檔案時，縮圖與換檔箭頭都會隱藏。按 I 讀取或編輯說明，修改只保留在這個頁面。</DocText>
          </ExampleGroup>
        </ExampleSection>

        <ExampleSection
          title="設定結果"
          description={<>{files.length} 個檔案，{showFilmstrip && files.length > 1 ? '顯示縮圖列' : '隱藏縮圖列'}，
            {readOnly ? '說明唯讀' : '可編輯說明'}，{allowDownload ? '顯示下載按鈕' : '隱藏下載按鈕'}。</>}
        />
      </ExampleStack>
    )
  },
}

// ─── 3. ColorMatrix ──────────────────────────────────────────────────────────

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="檢視器固定使用深色"
        description={<>遮罩和檢視器使用 <code>data-theme="dark"</code>，頁面保留自己的主題。工具列、資訊面板與縮圖列都有不透明底色，讓文字與按鈕保持清楚。</>}
      >
        {/* 表格放在檢視器自己的深色底上:色塊才會是檢視器裡實際看到的顏色,不跟著頁面主題變 */}
        <div data-theme="dark" className="w-fit max-w-full rounded-md bg-surface-raised text-foreground">
          <DocTable>
              <thead>
                <tr>
                  <Th>區塊</Th>
                  <Th>Token</Th>
                  <Th>說明</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td>頁面遮罩</Td>
                  <Td>
                    <TokenCell token="--overlay" display="bg-overlay" />
                  </Td>
                  <Td>與 Dialog 共用</Td>
                </tr>
                <tr>
                  <Td>檢視區背景</Td>
                  <Td>
                    <TokenCell token="--overlay" display="bg-overlay" />
                  </Td>
                  <Td>檢視區透明，圖片周圍可見下層遮罩。</Td>
                </tr>
                <tr>
                  <Td>圖片後面</Td>
                  <Td>
                    <div data-theme="light" className="w-fit rounded-md bg-surface text-foreground">
                      <TokenCell token="--surface" display='data-theme="light" bg-surface' />
                    </div>
                  </Td>
                  <Td>背景透明的圖墊白底，深色線條才看得到。縮圖也一樣。</Td>
                </tr>
                <tr>
                  <Td>看不到內容時的檢視區</Td>
                  <Td>
                    <TokenCell token="--surface-raised" display="bg-surface-raised" />
                  </Td>
                  <Td>圖片載入失敗或無法預覽時，整塊改成不透明，背後的頁面不會跟說明混在一起。</Td>
                </tr>
                <tr>
                  <Td>工具列、資訊面板與縮圖列</Td>
                  <Td>
                    <TokenCell token="--surface-raised" display="bg-surface-raised" />
                  </Td>
                  <Td>隔開控制項與背景圖片。</Td>
                </tr>
                <tr>
                  <Td>分隔線</Td>
                  <Td>
                    <TokenCell token="--divider" display="border-divider" />
                  </Td>
                  <Td>工具列下方、資訊面板左側、縮圖列上方。</Td>
                </tr>
                <tr>
                  <Td>主要文字</Td>
                  <Td>
                    <TokenCell token="--foreground" display="text-foreground" />
                  </Td>
                  <Td>檔名用 text-body-lg，內文用 text-body。</Td>
                </tr>
                <tr>
                  <Td>次要文字</Td>
                  <Td>
                    <TokenCell token="--fg-secondary" display="text-fg-secondary" />
                  </Td>
                  <Td>檔案資訊中的欄位名稱。</Td>
                </tr>
                <tr>
                  <Td>輔助文字與圖示</Td>
                  <Td>
                    <TokenCell token="--fg-muted" display="text-fg-muted" />
                  </Td>
                  <Td>沒有預覽圖的縮圖以圖示和副檔名表示。</Td>
                </tr>
                <tr>
                  <Td>目前縮圖</Td>
                  <Td>
                    <TokenCell token="--primary" display="ring-primary" />
                  </Td>
                  <Td>以 2 px 外框標示目前檔案。</Td>
                </tr>
                <tr>
                  <Td>其他縮圖</Td>
                  <Td>
                    <TokenCell token="--border" display="ring-border" />
                  </Td>
                  <Td>預設 1 px 外框，指標移入改用 ring-border-hover。</Td>
                </tr>
                <tr>
                  <Td>沒有預覽圖的縮圖底色</Td>
                  <Td>
                    <TokenCell token="--muted" display="bg-muted" />
                  </Td>
                  <Td>襯托檔案圖示。</Td>
                </tr>
              </tbody>
            </DocTable>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ─── 4. SizeMatrix ───────────────────────────────────────────────────────────

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="框架尺寸"
        description="檢視器填滿可用空間，沒有尺寸選項。工具列高度、按鈕和間距隨密度調整。資訊面板固定寬 320 px，縮圖列固定高 96 px，剩餘區域留給檔案。"
      >
        <DocTable>
            <thead>
              <tr>
                <Th>區塊</Th>
                <Th>值</Th>
                <Th>理由</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>檢視器</Td>
                <Td mono>fixed inset-0</Td>
                <Td>填滿可用範圍。</Td>
              </tr>
              <tr>
                <Td>工具列高度</Td>
                <Td mono>--chrome-header-height</Td>
                <Td>隨頁面密度調整，md 為 48 px，lg 為 56 px。</Td>
              </tr>
              <tr>
                <Td>資訊面板寬度</Td>
                <Td mono>w-80(320px)</Td>
                <Td>固定寬度，檔案說明長短不影響檢視區。</Td>
              </tr>
              <tr>
                <Td>縮圖列高度</Td>
                <Td mono>h-24(96px)</Td>
                <Td>容納縮圖、上框線與上下留白。</Td>
              </tr>
              <tr>
                <Td>單張縮圖</Td>
                <Td mono>64×64 px</Td>
                <Td>超出寬度時可水平捲動。</Td>
              </tr>
              <tr>
                <Td>縮圖裡的檔案圖示</Td>
                <Td mono>20 px</Td>
                <Td>沒有預覽圖時才出現，下面寫副檔名。</Td>
              </tr>
              <tr>
                <Td>縮圖間距</Td>
                <Td mono>gap-[var(--layout-space-tight)]</Td>
                <Td>隨密度調整。</Td>
              </tr>
              <tr>
                <Td>工具列按鈕</Td>
                <Td mono>Button size="sm" iconOnly</Td>
                <Td>使用文字樣式，保留空間顯示長檔名。</Td>
              </tr>
              <tr>
                <Td>縮放欄寬度</Td>
                <Td mono>width="hug"</Td>
                <Td>隨百分比字數調整，欄位末端提供縮放選單。</Td>
              </tr>
              <tr>
                <Td>換檔箭頭</Td>
                <Td mono>Button size="md" iconOnly</Td>
                <Td>按鈕比工具列按鈕大一級。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="資訊面板尺寸">
        <DocTable>
            <thead>
              <tr>
                <Th>區塊</Th>
                <Th>值</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>標題列高度</Td>
                <Td mono>--chrome-header-height</Td>
                <Td>與工具列等高。</Td>
              </tr>
              <tr>
                <Td>左右內距</Td>
                <Td mono>px-[var(--layout-space-loose)]</Td>
                <Td>隨密度調整為 16 或 24 px。</Td>
              </tr>
              <tr>
                <Td>上下內距</Td>
                <Td mono>data-layout-body="fill"</Td>
                <Td>頂端使用 tight，檔案資訊下方留 48 px。</Td>
              </tr>
              <tr>
                <Td>區塊間距</Td>
                <Td mono>2 × --layout-space-loose</Td>
                <Td>說明與檔案資訊相隔 32 或 48 px。</Td>
              </tr>
              <tr>
                <Td>檔案資訊</Td>
                <Td mono>DescriptionList</Td>
                <Td>標籤和值水平排列，每列上下內距使用 tight。</Td>
              </tr>
              <tr>
                <Td>說明欄</Td>
                <Td mono>rows=5</Td>
                <Td>預留五行，超過時可捲動。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ─── 5. StateBehavior ────────────────────────────────────────────────────────

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="圖片縮放與平移">
        <DocTable>
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>觸發</Th>
                <Th>結果</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>初始</Td>
                <Td mono>開啟或換檔</Td>
                <Td>圖片載入後自動置中，調整到符合頁面的比例。</Td>
              </tr>
              <tr>
                <Td>放大</Td>
                <Td mono>+ / = 鍵 / ＋ 按鈕</Td>
                <Td>往上選一級，預設比例為 10、25、50、75、100、125、150、200、400%。</Td>
              </tr>
              <tr>
                <Td>縮小</Td>
                <Td mono>- 鍵 / − 按鈕</Td>
                <Td>往下選一級。</Td>
              </tr>
              <tr>
                <Td>連續縮放</Td>
                <Td mono>滾輪或輸入百分比</Td>
                <Td>可使用預設級距之外的比例。滾輪一格約縮放 3%。</Td>
              </tr>
              <tr>
                <Td>原始尺寸</Td>
                <Td mono>0 鍵</Td>
                <Td>回到 100%。</Td>
              </tr>
              <tr>
                <Td>切換比例</Td>
                <Td mono>雙擊圖片</Td>
                <Td>目前比例與符合頁面相差不到 5 個百分點時放到 100%，其他情況回到符合頁面。</Td>
              </tr>
              <tr>
                <Td>符合頁面或寬度</Td>
                <Td mono>F 鍵或縮放選單</Td>
                <Td>F 讓整張圖片完整可見。要填滿寬度，從選單選擇符合寬度。</Td>
              </tr>
              <tr>
                <Td>平移</Td>
                <Td mono>圖片超出檢視區時拖曳</Td>
                <Td>查看超出邊界的部分。</Td>
              </tr>
              <tr>
                <Td>限制</Td>
                <Td mono>最小與最大值</Td>
                <Td>超出範圍時限制在 10% 至 400% 之間。</Td>
              </tr>
              <tr>
                <Td>檢視區變小</Td>
                <Td mono>開啟資訊面板或調整視窗</Td>
                <Td>自己調過比例，就維持原本的比例和位置。沒調過，就重新縮到整張都看得見。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="控制項的顯示條件">
        <DocTable>
            <thead>
              <tr>
                <Th>區域</Th>
                <Th>顯示條件</Th>
                <Th>行為</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>資訊面板</Td>
                <Td mono>infoOpen === true</Td>
                <Td>預設收起。按 I 或點資訊按鈕切換。</Td>
              </tr>
              <tr>
                <Td>縮圖列</Td>
                <Td mono>showFilmstrip && files.length &gt; 1</Td>
                <Td>單檔自動隱藏。放不下時可以左右捲動，換檔後目前的縮圖會捲到中間。</Td>
              </tr>
              <tr>
                <Td>換檔箭頭</Td>
                <Td mono>files.length &gt; 1</Td>
                <Td>指標移動時出現，停住 2.5 秒就淡出。第一張沒有往前箭頭，最後一張沒有往後箭頭。</Td>
              </tr>
              <tr>
                <Td>下載按鈕</Td>
                <Td mono>allowDownload === true</Td>
                <Td>關閉後隱藏按鈕。</Td>
              </tr>
              <tr>
                <Td>縮放欄</Td>
                <Td mono>capabilities.zoom === true</Td>
                <Td>檔案無法預覽時自動隱藏。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="快捷鍵與畫面操作" description="在說明欄、縮放輸入框或其他可編輯區域打字時，不會換檔、縮放或切換資訊面板。按 Esc 仍可關閉檢視器。">
        <DocTable>
            <thead>
              <tr>
                <Th>鍵</Th>
                <Th>行為</Th>
                <Th>生效條件</Th>
                <Th>對應操作</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>Esc</Td>
                <Td>關閉檢視器</Td>
                <Td>檢視器開啟時</Td>
                <Td>工具列「關閉檢視器」</Td>
              </tr>
              <tr>
                <Td mono>←</Td>
                <Td>上一個檔案</Td>
                <Td mono>files.length &gt; 1</Td>
                <Td>畫面左側「上一個檔案」</Td>
              </tr>
              <tr>
                <Td mono>→</Td>
                <Td>下一個檔案</Td>
                <Td mono>files.length &gt; 1</Td>
                <Td>畫面右側「下一個檔案」</Td>
              </tr>
              <tr>
                <Td mono>+ / =</Td>
                <Td>放大一級</Td>
                <Td mono>capabilities.zoom</Td>
                <Td>工具列「放大」、縮放選單的百分比</Td>
              </tr>
              <tr>
                <Td mono>-</Td>
                <Td>縮小一級</Td>
                <Td mono>capabilities.zoom</Td>
                <Td>工具列「縮小」、縮放選單的百分比</Td>
              </tr>
              <tr>
                <Td mono>0</Td>
                <Td>重設為 100%</Td>
                <Td mono>capabilities.zoom</Td>
                <Td>縮放比例輸入 100%</Td>
              </tr>
              <tr>
                <Td mono>F</Td>
                <Td>符合頁面</Td>
                <Td mono>capabilities.zoom</Td>
                <Td>縮放選單「符合頁面」</Td>
              </tr>
              <tr>
                <Td mono>I</Td>
                <Td>展開 / 收合詳細資訊面板</Td>
                <Td>焦點不在文字輸入區</Td>
                <Td>工具列「展開 / 收合詳細資訊面板」</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="關閉與再次開啟">
        <DocTable>
            <thead>
              <tr>
                <Th>情況</Th>
                <Th>觸發</Th>
                <Th>結果</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>關閉</Td>
                <Td>Esc、關閉按鈕、點圖片以外的暗色處</Td>
                <Td>點圖片、選取文字或拖曳圖片都不會關閉。圖片載入失敗或無法預覽時，點哪裡都不會關閉。</Td>
              </tr>
              <tr>
                <Td>說明還沒存</Td>
                <Td>在說明欄按 Esc</Td>
                <Td>第一下回到原本的說明，再按一下才關閉。要留住修改，先移開焦點。</Td>
              </tr>
              <tr>
                <Td>再次開啟</Td>
                <Td>關閉後再打開</Td>
                <Td>資訊面板維持上次的開合，圖片重新縮到整張都看得見。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="載入、空清單與錯誤">
        <DocTable>
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>處理方</Th>
                <Th>備註</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>圖片載入中</Td>
                <Td>圖片預覽元件</Td>
                <Td>檢視器不顯示全頁載入畫面。</Td>
              </tr>
              <tr>
                <Td>檔案清單為空</Td>
                <Td>檢視器不顯示</Td>
                <Td>可同步將 open 設為 false。</Td>
              </tr>
              <tr>
                <Td>預覽發生錯誤</Td>
                <Td>各預覽元件</Td>
                <Td>檢視器不另行攔截。</Td>
              </tr>
              <tr>
                <Td>不支援的檔案類型</Td>
                <Td>FallbackRenderer</Td>
                <Td>顯示檔名及下載提示。沒有下載按鈕時，只說無法預覽。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ─── 6. Extras:Renderer Registry ─────────────────────────────────────────────

export const RendererRegistry: Story = {
  name: '延伸機制（registerFileRenderer）',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="預覽方式的選擇順序"
        description={<>要支援 PDF 等其他格式，可用 <code>registerFileRenderer</code> 註冊預覽元件。檢視器依序測試 <code>canRender</code>，採用第一個符合條件的元件。</>}
      >
        <DocTable>
            <thead>
              <tr>
                <Th>優先序</Th>
                <Th>Renderer</Th>
                <Th>canRender 規則</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>1</Td>
                <Td>自訂元件，依註冊順序</Td>
                <Td>依各自的檔案條件判斷</Td>
              </tr>
              <tr>
                <Td>2</Td>
                <Td>內建的 ImageRenderer</Td>
                <Td mono>mimeType.startsWith('image/') || ext in IMAGE_EXTS</Td>
              </tr>
              <tr>
                <Td>3</Td>
                <Td>FallbackRenderer</Td>
                <Td mono>其他所有檔案</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="註冊 PDF 預覽元件">
        <DocPre>{`import { registerFileRenderer } from '@/design-system/components/FileViewer/file-viewer'
import { PDFRenderer } from './pdf-renderer'

registerFileRenderer({
  id: 'pdf',
  canRender: (f) => f.mimeType === 'application/pdf',
  component: PDFRenderer,
})`}</DocPre>
        <DocText>
          預覽元件透過 <code>{'onCapabilitiesChange({ zoom })'}</code> 回報能否縮放。支援時才顯示縮放控制項，並啟用 +、−、0 和 F 鍵。內容最外層加上 <code>data-file-content</code>，點內容或選取文字時就不會關閉檢視器。
        </DocText>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
// 出處(不給讀者看):file-viewer.spec.md「A11y 預設」
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>開啟時，焦點預設落在檢視器本身。螢幕閱讀器會讀出對話框標題和檔名。一般模式下焦點留在檢視器內，按 Esc 關閉後回到開啟位置。</DocText>
      <DocText>縮圖列用 <code>role="group"</code> 標示，每個按鈕都有位置與檔名，目前檔案以 <code>aria-current</code> 標記。資訊面板是有名稱的側欄，圖示按鈕也各有可讀名稱。</DocText>
      <DocText>指定常駐區域後，焦點可移到該區域。在那裡按方向鍵不會切換檔案。</DocText>
    </ExampleSection>
  ),
}
