// @anatomy-exempt: 設計規格 anatomy 文件用 token-matrix / props doc 表格(教學對照,非 list-item raw-table 反 pattern)
// @anatomy-rationale:(依據 file-upload.spec.md)
// SizeMatrix N/A — 沒有尺寸選項,四周內距、圓角與框線粗細列在元件檢閱器的「拖放區尺寸」。
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Image as ImageIcon } from 'lucide-react'
import { FileUpload, type FileUploadStatus } from './file-upload'
import { LiveFileUpload } from './_file-upload-demo'
import { Empty } from '@/design-system/components/Empty/empty'
import { Field, FieldError, FieldLabel } from '@/design-system/components/Field/field'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DocTable, LivePx, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/FileUpload/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 2026-06-03:loading 從 showcase 移除 — 其唯一用途(無清單單檔/頭像替換)deferred(待定義);
// 有清單的上傳進度走 FileItem 自身 progress bar(status=uploading)。loading prop 在 tsx 保留供未來該場景,但不在此 3-state showcase 呈現。
type StateKey = 'idle' | 'drag-over' | 'disabled'

const STATE_DESC: Record<StateKey, string> = {
  idle: '使用者未互動(預設)',
  'drag-over': '使用者拖檔進入區塊內',
  disabled: 'disabled 屬性為 true',
}

// ── Inspector 的「假」state 版本 ── 直接用 data-state 覆寫,避免真的要拖檔才能看
// 選了檔案照樣列出來(LiveFileUpload),不接空函式
const MockDropzone = ({ state }: { state: StateKey }) => (
  <LiveFileUpload
    data-state={state}
    disabled={state === 'disabled'}
  />
)

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="選檔入口" description="預設拖放區可點擊，也能接收檔案。按鈕模式只開啟選檔視窗。兩者共用同一套格式和大小檢查。">
        <div className="flex max-w-lg flex-col gap-[var(--layout-space-loose)]">
          <LiveFileUpload />
          <LiveFileUpload variant="button" />
        </div>
      </ExampleSection>

      <ExampleSection title="自訂內容" description="要換圖示時，把 Empty 放進拖放區。只改文字用 title 和 description。">
        <div className="max-w-lg">
          <LiveFileUpload accept="image/*,.svg,.fig" multiple>
            <Empty icon={ImageIcon} title="匯入你的設計資產" description="支援 SVG、PNG、.fig 檔案，一次最多 50 個" />
          </LiveFileUpload>
        </div>
      </ExampleSection>

      <ExampleSection title="屬性速查">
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
                ['onUpload', '(files: File[]) => void', '—', '收到通過檢查的檔案。'],
                ['onReject', "(files: File[], reason: 'size' | 'type') => void", '—', '依原因分批回報被拒絕的檔案。'],
                ['multiple', 'boolean', 'false', '單檔模式只取第一個通過檢查的檔案。'],
                ['accept', 'string', '—', '可使用副檔名或 MIME 類型，例如 .pdf、image/*。'],
                ['maxSize', 'number', '—', '單檔上限，單位為位元組。'],
                ['disabled', 'boolean', 'false', '停用選檔及拖曳操作，清單上的檔案也不能移除。沒有傳時，跟著所在的欄位。'],
                ['variant', "'dropzone' | 'button'", "'dropzone'", '拖放區支援拖曳或點擊，按鈕只支援選檔。'],
                ['buttonLabel', 'string', "'選擇檔案'", <>按鈕文字，也可透過 <StoryLink kind="Design System/Components/Pagination/展示" name="換成其他語言">I18nProvider</StoryLink> 設定。</>],
                ['title', 'string', "'拖曳檔案到這裡，或點擊選取'", '拖放區的主標題，也可透過 I18nProvider 設定。'],
                ['description', 'string', '單/多檔字串自動切換', '拖放區的說明文字。'],
                ['children', 'ReactNode', '—', '取代整個拖放區內容，按鈕模式不使用。'],
                ['loading', 'boolean', 'false', '處理時阻止選檔，並標記忙碌狀態。'],
                ['loadingTitle', 'string', "'上傳中…'", '載入中的提示文字。'],
                ['files', 'FileUploadStatus[]', '—', '提供清單時，由 FileItem 呈現每一列。'],
                ['fileListMode', "'compact' | 'rich'", "'compact'", '選 rich 時顯示縮圖、檔案大小與進度條。'],
                ['onRemove', '(id: string) => void', '—', '提供時，在每一列末端顯示移除按鈕。'],
                ['openRef', 'React.Ref<() => void>', '—', '讓外部按鈕開啟選檔視窗，停用或載入時不會開啟。'],
                ['fileActions', '(file: FileUploadStatus) => ReactNode', '—', '在移除按鈕之前加入下載等操作。移除仍由 onRemove 處理。'],
                ['removeAriaLabel', '(name: string) => string', '移除 {name}', '自訂每個移除按鈕的無障礙名稱。'],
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
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: function InspectorRender() {
    const [state, setState] = React.useState<StateKey>('idle')
    return (
      <ExampleStack>
        <ExampleSection title="比較拖放區狀態" description="切換一般、拖入和停用三種狀態，對照邊框、文字與底色。停用時即使拖入檔案也不會接受。">
          {/* 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項)。取代手刻 pill:
              它在不透明的 bg-surface 上換成透明底專用的 neutral-hover,深色主題滑過反而變暗(#1D1D1D→#141414,
              color.spec.md 成對 token 錯配);SegmentedControl 底色恆為 surface、滑過只換邊框與字色 */}
          <SegmentedControl size="sm" aria-label="拖放區狀態" value={state} onValueChange={(v) => setState(v as StateKey)}>
            {(['idle', 'drag-over', 'disabled'] as StateKey[]).map((s) => (
              <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>
            ))}
          </SegmentedControl>

          <div className="grid grid-cols-2 gap-6 max-md:grid-cols-1">
            <ExampleGroup>
              <SpecLabel as="div">預覽 ({STATE_DESC[state]})</SpecLabel>
              <MockDropzone state={state} />
            </ExampleGroup>
            <ExampleGroup>
              <SpecLabel as="div">隨狀態改變的 token</SpecLabel>
              <SpecLabel as="div" tone="foreground" mono className="border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] flex flex-col gap-1">
                <div className="flex items-center gap-1.5 max-md:flex-wrap">
                  bg: <TokenCell token={state === 'disabled' ? '--bg-disabled' : '--surface'} />
                  <SpecLabel mono>(hover/drag-over 底維持 surface,不變)</SpecLabel>
                </div>
                <div className="flex items-center gap-1.5 max-md:flex-wrap">
                  border:{' '}
                  <TokenCell token={state === 'drag-over' ? '--primary-hover' : '--border'} />
                  <SpecLabel mono>(一般狀態用 <code>--border</code>，指標移入和拖入檔案都用 <code>--primary-hover</code>，只換邊框的顏色)</SpecLabel>
                </div>
                <div className="flex items-center gap-1.5 max-md:flex-wrap">
                  icon glyph: <TokenCell token={state === 'disabled' ? '--fg-disabled' : '--foreground'} />
                  <SpecLabel mono>(圖示和 Empty 相同，停用時改用 <code>--fg-disabled</code>)</SpecLabel>
                </div>
                <div className="flex items-center gap-1.5 max-md:flex-wrap">
                  icon bg circle: <TokenCell token="--muted" />
                  <SpecLabel mono>(disabled 時不變)</SpecLabel>
                </div>
                <div className="flex items-center gap-1.5 max-md:flex-wrap">
                  text(title): <TokenCell token={state === 'disabled' ? '--fg-disabled' : '--foreground'} />
                </div>
                <div className="flex items-center gap-1.5 max-md:flex-wrap">
                  text(desc): <TokenCell token={state === 'disabled' ? '--fg-disabled' : '--fg-secondary'} />
                </div>
                {state === 'disabled' && (
                  <SpecLabel as="div" mono>停用時只換成停用的底色、文字和圖示，不會整塊變淡。游標顯示禁止符號，點擊和拖入檔案都沒有反應。</SpecLabel>
                )}
              </SpecLabel>
            </ExampleGroup>
          </div>
        </ExampleSection>

        <ExampleSection title="拖放區尺寸" description="寬度與最小高度由外層決定，四周內距隨密度改變。">
          <DocTable>
            <thead><tr><Th>項目</Th><Th>Token</Th><Th>尺寸</Th></tr></thead>
            <tbody>
              <tr><Td>四周內距</Td><Td mono>--layout-space-loose</Td><Td><LivePx length="--layout-space-loose" /></Td></tr>
              <tr><Td>圓角</Td><Td mono>rounded-md</Td><Td>4 px</Td></tr>
              <tr><Td>框線</Td><Td mono>border-2 border-dashed</Td><Td>2 px 虛線</Td></tr>
              <tr><Td>圖示</Td><Td mono>Avatar neutral</Td><Td>48 px，沿用 Empty</Td></tr>
              <tr><Td>標題</Td><Td mono>text-body-lg font-medium</Td><Td>沿用 Empty</Td></tr>
              <tr><Td>說明</Td><Td mono>text-body</Td><Td>沿用 Empty</Td></tr>
              <tr><Td>圖示到標題、標題到說明</Td><Td mono>mb-4 / --item-gap-label-desc-reading-lg</Td><Td>沿用 Empty</Td></tr>
            </tbody>
          </DocTable>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="各狀態的顏色" description="虛線框在各狀態都會保留。指標移入和拖入檔案共用同一種邊框色。欄位出錯時邊框改用錯誤色，停用時另改底色、文字和圖示。">
        <DocTable>
            <thead>
              <tr>
                <Th>State</Th>
                <Th>Border</Th>
                <Th>Background</Th>
                <Th>Icon / text color</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>idle ★default</Td>
                <Td>
                  <TokenCell token="--border" />
                </Td>
                <Td>
                  <TokenCell token="--surface" />
                </Td>
                <Td>
                  <TokenCell token="--foreground" />
                </Td>
                <Td>還沒拖入檔案時的樣子。</Td>
              </tr>
              <tr>
                <Td mono>hover / drag-over</Td>
                <Td>
                  <TokenCell token="--primary-hover" />
                </Td>
                <Td>
                  <TokenCell token="--surface" />
                </Td>
                <Td>
                  <TokenCell token="--foreground" />
                </Td>
                <Td>指標移入和拖入檔案時一樣：只換邊框顏色，底色不變。</Td> {/* 對齊 Ant Dragger:hover 與拖入同一條規則、只換 borderColor。來源:https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/upload/style/dragger.ts#L12-L49 */}
              </tr>
              <tr>
                <Td mono>error</Td>
                <Td>
                  <TokenCell token="--error" />
                </Td>
                <Td>
                  <TokenCell token="--surface" />
                </Td>
                <Td>
                  <TokenCell token="--foreground" />
                </Td>
                <Td>放在 <code>{'<Field invalid>'}</code> 裡才會出現。指標移入或拖入檔案時，邊框改用 <code>--error-hover</code>，底色和文字不變。</Td>
              </tr>
              <tr>
                <Td mono>disabled</Td>
                <Td>
                  <TokenCell token="--border" />
                </Td>
                <Td>
                  <TokenCell token="--bg-disabled" />
                </Td>
                <Td>
                  <TokenCell token="--fg-disabled" />
                </Td>
                <Td>語意 token(非 opacity):bg→<code>--bg-disabled</code>、邊框不變色、文字 + icon glyph → <code>--fg-disabled</code>(icon-circle 維持 muted)+ <code>cursor-not-allowed</code></Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

    </ExampleStack>
  ),
}

const SIGNED_CONTRACT: FileUploadStatus[] = [{ id: 'signed', name: '簽署頁.pdf', size: 182_000, status: 'completed' }]

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="上傳流程事件" description="拖放與選檔使用同一套檢查。先回報不合格的檔案，再交出符合條件的檔案。">
        <DocTable>
            <thead>
              <tr>
                <Th>事件</Th>
                <Th>觸發</Th>
                <Th>結果</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>dragenter</Td>
                <Td>檔案拖入區塊</Td>
                <Td><code>data-state="drag-over"</code>，虛線變成藍色，底色不變。</Td>
              </tr>
              <tr>
                <Td mono>dragleave</Td>
                <Td>檔案拖出區塊</Td>
                <Td>回 <code>data-state="idle"</code></Td>
              </tr>
              <tr>
                <Td mono>drop</Td>
                <Td>放開檔案</Td>
                <Td>檢查大小和格式，再依結果呼叫 <code>onReject</code> 與 <code>onUpload</code></Td>
              </tr>
              <tr>
                <Td mono>click / Enter / Space</Td>
                <Td>鍵盤或點擊</Td>
                <Td>觸發隱藏 input → 瀏覽器開檔案選取浮窗</Td>
              </tr>
              <tr>
                <Td mono>change(input)</Td>
                <Td>使用者從浮窗選定檔案</Td>
                <Td>和放開檔案做同一套檢查。</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection
        title="檔案篩選順序"
        description={<>每個檔案先檢查大小，再檢查格式。兩者都不符合時只回報大小。一次選取若有兩種錯誤，<code>onReject</code> 會分別收到兩批檔案。</>}
      >
        <DocTable>
            <thead>
              <tr>
                <Th>狀況</Th>
                <Th>進 onUpload</Th>
                <Th>進 onReject</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>通過 accept + maxSize</Td>
                <Td>✓</Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td>超過 maxSize</Td>
                <Td>—</Td>
                <Td mono>reason='size'</Td>
              </tr>
              <tr>
                <Td>不符 accept</Td>
                <Td>—</Td>
                <Td mono>reason='type'</Td>
              </tr>
              <tr>
                <Td>multiple=false 但拖入多檔</Td>
                <Td>只取第一個合格檔案</Td>
                <Td>—</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="停用、唯讀與出錯" description={<>停用或正在處理時，拖曳、點擊、鍵盤和外部按鈕都不能開啟選檔視窗，停用的樣子見<StoryLink kind="Design System/Components/FileUpload/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>。外層 Field 設成唯讀時，只留檔案清單，不能移除，下載這類列上動作照常可用。沒有檔案就顯示「-」。停用時同樣不能移除，下載照常可用。出錯時拖放區的虛線變紅，按鈕不變色，原因寫在欄位下方。</>}>
        <div className="flex max-w-lg flex-col gap-[var(--layout-space-loose)]">{/* width-container-allow: 只展示單一欄位的不同狀態(各自獨立,不是一張表單),欄寬是文件排版 */}
          <Field mode="readonly">
            <FieldLabel>已簽署的合約（唯讀）</FieldLabel>
            <FileUpload files={SIGNED_CONTRACT} />
          </Field>
          <Field mode="readonly">
            <FieldLabel>補充文件（唯讀，沒有檔案）</FieldLabel>
            <FileUpload />
          </Field>
          <Field invalid>
            <FieldLabel>身分證影本（出錯）</FieldLabel>
            <LiveFileUpload />
            <FieldError>請上傳身分證影本</FieldError>
          </Field>
          <Field invalid>
            <FieldLabel>報價單（出錯，按鈕模式）</FieldLabel>
            <LiveFileUpload variant="button" />
            <FieldError>請上傳報價單</FieldError>
          </Field>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計">
      <TutorialList>
        <li>拖放區使用 <code>role="button"</code>。按 Enter 或空白鍵可選檔，停用或載入時移出 Tab 順序。</li>
        <li>預設內容或自訂文字提供拖放區名稱，也可用 <code>aria-label</code>。按鈕模式由 <code>buttonLabel</code> 命名。隱藏的檔案輸入框不重複取得焦點。</li>
        <li>有移除或自訂動作時，整份清單只占一個 Tab 停靠點。上下鍵換列，右鍵進入列內動作，左右鍵切換動作。在第一顆按鈕按左鍵回到檔案列，Tab 離開清單。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
