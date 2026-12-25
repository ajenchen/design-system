// @story-trait-rationale: isInputLike -> ErrorText — 離開欄位後,不是網址的內容會出現紅框與下方一行修正提示,開始輸入就先消失(link-input.spec.md「錯誤說明」)。
// @story-history: isInputLike WithError 由 Field 消費者處理(LinkInput 在 Field 內透過 fieldCtx.invalid 自動套 error border);showcase 不重複 Field state machine 覆蓋的 case。
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FileCheck, FileText } from 'lucide-react'
import { LinkInput } from './link-input'
import { Field, FieldGroup, FieldLabel, FieldError } from '@/design-system/components/Field/field'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'
import { DocText, ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta<typeof LinkInput> = {
  title: 'Design System/Components/LinkInput/展示',
  tags: ['autodocs'],
  component: LinkInput,
  parameters: {
    docs: {
      description: {
        component: 'LinkInput 可填寫、檢查和開啟一個網址。需要檢查網址格式時使用。信箱、站內路徑和一般文字用 Input。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof LinkInput>

/* ── 錯誤說明:不是網址時框下那一行 ── */
// link-input.spec.md「錯誤說明」:網址不合法時框下自帶一行說明,`errorText` 換字;照 blur 驗證(form-validation.spec.md「驗證時機」),
// 外面存進來的值一掛上不驗、離開欄位後才出現。兩欄只差說明的字;不放 FieldDescription(user 確認頁留言:這則主要展示錯誤狀態怎麼顯示,化繁為簡)。
export const ErrorText: Story = {
  name: '錯誤說明',
  parameters: { layout: 'fullscreen', docs: { description: { story: '點進欄位再按 Tab 查看錯誤。開始輸入就會清除提示，離開時再檢查。公司網站用內建的說法。會議連結用 `errorText` 換成自己的說法，告訴填寫的人去哪裡找。' } } },
  render: () => <ErrorTextDemo />,
}

function ErrorTextDemo() {
  const [website, setWebsite] = React.useState('官網還在架設中')
  const [meetingLink, setMeetingLink] = React.useState('週三下午三點 3F 會議室')
  return (
    <WidthContainer maxWidth={384} data-layout-body="hug">
      <FieldGroup>
        <Field>
          <FieldLabel>公司網站</FieldLabel>
          <LinkInput value={website} onChange={setWebsite} />
        </Field>
        <Field>
          <FieldLabel>線上會議連結</FieldLabel>
          <LinkInput value={meetingLink} onChange={setMeetingLink} errorText="請貼上會議邀請裡的連結" />
        </Field>
      </FieldGroup>
    </WidthContainer>
  )
}

/* ── 可清除 ── */
// link-input.spec.md「可清除(clearable)」:選填的網址欄位開 clearable;× 只在打字狀態、框裡有字時出現,連結狀態照舊只有鉛筆。
export const Clearable: Story = {
  name: '可清除',
  parameters: { docs: { description: { story: '選填的網址可用 × 清空。' } } },
  render: () => <ClearableDemo />,
}

function ClearableDemo() {
  const [designLink, setDesignLink] = React.useState('https://www.figma.com/design/checkout-flow')
  const [specLink, setSpecLink] = React.useState('結帳流程需求文件 v3')
  return (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="已有連結" description="按鉛筆後按 × 清空。輸入 acme.com，按一次 Tab 移到清除鍵，再按一次離開欄位，網址會補上 https://。">
        <LinkInput clearable value={designLink} onChange={setDesignLink} placeholder="例如 acme.com" aria-label="設計稿連結" />
      </ExampleSection>
      <ExampleSection title="貼錯內容" description="按 × 後貼上 docs.example.com。按 Enter 儲存後，點文件圖示即可開啟連結。編輯時按 Escape 可還原。">
        <LinkInput clearable icon={FileText} value={specLink} onChange={setSpecLink} aria-label="需求文件連結" />
      </ExampleSection>
    </ExampleStack>
  )
}

/* ── 基本用法:有網址時的樣子 ── 測試專用:讀者看設計原則「使用指引」;這一則給 link-input-clear-invariant.mjs 與基準圖量 */
export const Default: Story = {
  name: '基本用法',
  tags: ['test-only'],
  render: () => {
    const [value, setValue] = React.useState('https://github.com')
    return (
      <ExampleGroup className="max-w-sm">
        <DocText>點網域或旁邊的空白處，在新分頁開啟網站。按鉛筆修改網址。</DocText>
        <LinkInput value={value} onChange={setValue} aria-label="程式碼倉庫" />
      </ExampleGroup>
    )
  },
}

/* ── 儲存時查出的錯:使用端自己給的錯 ── */
// link-input.spec.md「錯誤說明」「跟使用端的錯誤誰優先」、「可清除」「按下」:LinkInput 只檢查是不是網址;其他規則由使用端查,
// 錯誤照 Field 家族的寫法交給 Field(`invalid` + `<FieldError>`)。一開始編輯就收掉(form-validation.spec.md 規則 5):
// 打字與按 × 都送出 input 事件,接 onInput 當下清(onChange 要等離開欄位結算才呼叫)。
// 量測依據:scripts/gates/browser/link-input-clear-invariant.mjs(按 × 時使用端的錯跟著收掉);讀者看 Field 展示「建立與更新時的表單驗證」。
export const SaveError: Story = {
  name: '儲存時查出的錯',
  tags: ['test-only'],
  render: () => <SaveErrorDemo />,
}

function SaveErrorDemo() {
  const [landingPage, setLandingPage] = React.useState('https://shop.acme.com/spring-sale')
  // 示範用:按下儲存後伺服器回報的錯,一進頁就帶著
  const [saveError, setSaveError] = React.useState('這個網址已經登記在「春季檔期」專案')
  return (
    <ExampleGroup className="max-w-sm">
      <DocText>這個網址已被其他專案使用。按鉛筆後開始打字或按 ×，儲存時收到的錯誤提示就會消失。</DocText>
      <Field invalid={!!saveError}>
        <FieldLabel>活動頁網址</FieldLabel>
        <LinkInput clearable value={landingPage} onChange={setLandingPage} onInput={() => setSaveError('')} />
        <FieldError>{saveError}</FieldError>
      </Field>
    </ExampleGroup>
  )
}

/* ── 四模式 ── */
// mode 四個值並排對照;段標題 = mode 的值,Field 家族各展示頁「四模式」同一套(field-view-font-size-invariant 以 edit / view 段標題找段落、
// 拿 edit 段當 view 段字級的對照組)。2026-11-23 範例稽核:這則不動;它的 view 段讓原本的「檢視樣式」只剩 label 這件新事(改成「自訂顯示文字」)。
// 量測依據:上面那支與 readonly-focus-pointer-invariant.mjs、data-table-link-cell-invariant.mjs;讀者看 Field 展示「四種模式怎麼選」,連結的顏色與能不能開啟看設計規格「色彩對照表」。
export const Modes: Story = {
  name: '四模式',
  tags: ['test-only'],
  render: () => <ModesDemo />,
}

function ModesDemo() {
  const [value, setValue] = React.useState('https://github.com')
  return (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="edit">
        <LinkInput value={value} onChange={setValue} aria-label="程式碼倉庫" />
      </ExampleSection>
      <ExampleSection title="view">
        <LinkInput mode="view" value="https://github.com" />
      </ExampleSection>
      <ExampleSection title="readonly">
        <LinkInput mode="readonly" value="https://github.com" />
      </ExampleSection>
      <ExampleSection title="disabled">
        <LinkInput mode="disabled" value="https://github.com" />
      </ExampleSection>
      <ExampleSection title="readonly(空值)">
        <LinkInput mode="readonly" value={null} />
      </ExampleSection>
    </ExampleStack>
  )
}

// 量測依據:scripts/gates/browser/data-table-link-cell-invariant.mjs(檢視模式 + label 的連結範圍);讀者看設計原則「使用指引」的「同一個網站有多份文件」。
export const CustomLabel: Story = {
  name: '自訂顯示文字',
  tags: ['test-only'],
  render: () => (
    <ExampleGroup className="max-w-sm">
      <ExampleCaption>同一個網站有多份文件時，用名稱區分連結，不必讀網址。</ExampleCaption>
      <LinkInput mode="view" value="https://github.com/acme/storefront" label="前台網站原始碼" />
    </ExampleGroup>
  ),
}

/* ── 值的前綴圖示 量測(test-only)── */
// 只給 scripts/gates/browser/data-table-link-cell-invariant.mjs L11 量:每一種狀態各一格(data-probe = 狀態)，展示頁的「可清除」可操作帶圖示的連結。
export const ValueIconProbe: Story = {
  name: '值的前綴圖示(量測)',
  tags: ['test-only'],
  parameters: { chromatic: { disableSnapshot: true } },
  render: () => <ValueIconProbeDemo />,
}

function ValueIconProbeDemo() {
  const [contract, setContract] = React.useState('https://drive.acme.com/contracts/PO-2026-0417.pdf')
  const [contractLg, setContractLg] = React.useState('https://drive.acme.com/contracts/PO-2026-0417.pdf')
  const [pending, setPending] = React.useState('合約還在法務審閱')
  const approval = 'https://erp.acme.com/approvals/AP-2026-1182'
  return (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="編輯模式的連結狀態(md)">
        <div data-probe="edit"><LinkInput value={contract} onChange={setContract} label="採購合約(已簽署)" icon={FileText} /></div>
      </ExampleSection>
      <ExampleSection title="編輯模式的連結狀態(lg)">
        <div data-probe="edit-lg"><LinkInput size="lg" value={contractLg} onChange={setContractLg} label="採購合約(已簽署)" icon={FileText} /></div>
      </ExampleSection>
      <ExampleSection title="唯讀">
        <div data-probe="readonly"><LinkInput mode="readonly" value={approval} label="AP-2026-1182 採購核准單" icon={FileCheck} /></div>
      </ExampleSection>
      <ExampleSection title="檢視">
        <div data-probe="view"><LinkInput mode="view" value={approval} label="AP-2026-1182 採購核准單" icon={FileCheck} /></div>
      </ExampleSection>
      <ExampleSection title="檢視(外框)">
        <div data-probe="view-shell"><LinkInput mode="view" showDisplayEndIcon value={approval} label="AP-2026-1182 採購核准單" icon={FileCheck} /></div>
      </ExampleSection>
      <ExampleSection title="停用">
        <div data-probe="disabled"><LinkInput mode="disabled" value={approval} label="AP-2026-1182 採購核准單" icon={FileCheck} /></div>
      </ExampleSection>
      <ExampleSection title="唯讀、字太長被截斷">
        <div data-probe="truncated"><LinkInput mode="readonly" width={200} value={approval} label="AP-2026-1182 採購核准單(第二季設備採購,含三家報價比較)" icon={FileCheck} /></div>
      </ExampleSection>
      <ExampleSection title="唯讀、值不是網址">
        <div data-probe="plain"><LinkInput mode="readonly" value="合約還在法務審閱" icon={FileText} /></div>
      </ExampleSection>
      <ExampleSection title="唯讀、空值">
        <div data-probe="empty"><LinkInput mode="readonly" value={null} icon={FileText} /></div>
      </ExampleSection>
      <ExampleSection title="編輯模式的打字狀態(值不是網址)">
        <div data-probe="typing"><LinkInput value={pending} onChange={setPending} icon={FileText} aria-label="合約檔案" /></div>
      </ExampleSection>
    </ExampleStack>
  )
}
