// @benchmark-unverified-blanket: file-level retraction per M22 (d) — 本檔 brand 引用(Jira/Linear/Notion)為真實業務場景示意(mindset #4),非 URL-citable 的 DS 行為 benchmark claim。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { InlineEdit } from './inline-edit'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { cn } from '@/lib/utils'
import { TutorialPage, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * InlineEdit 設計原則(principles)—— 何時用 / 何時不用 / 近親分界 / 內容準則。
 */
const meta: Meta<typeof InlineEdit> = {
  title: 'Design System/Components/InlineEdit/設計原則',
  component: InlineEdit,
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof InlineEdit>

// 規則外框 = 共用教學頁元件:適用 / 不適用寫在規則標題(✅ / ❌),說明 = 規則的 note,範例放在規則的範例區
// (2026-10-20 T5 / N4:原本自畫的 Card 教學框把可編輯的示範值包在 fg-secondary 的說明文字裡,示範值看起來像說明文字)
const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

/** 近親分界表(資料驅動:每欄的儲存格內距只寫一次,同 file-viewer.principles 快捷鍵表) */
const SIBLING_HEADERS = ['用它', '場景', '可編 / 入口'] as const
const SIBLING_ROWS = [
  ['InlineEdit', '詳情面板、可原地改的值', 'view↔edit,hover 入口(editable=true)'],
  ['InlineEdit editable=false', '有就地編輯的區塊裡不能改的值(訂單編號、沒有權限改的欄位)', '純 view,無入口、不灰化、滑過不出鎖頭'],
  ['<Control mode="view">', '區塊裡沒有就地編輯時的唯讀值', '純展示,無互動'],
  ['<Field> + 控件', '表單填寫(一次多欄)', '恆 edit,label + error'],
] as const

function Stateful({ value: initial, ...props }: Omit<React.ComponentProps<typeof InlineEdit>, 'onCommit'>) {
  const [value, setValue] = React.useState(initial)
  return <InlineEdit {...props} value={value} onCommit={setValue} />
}

export const WhenToUse: Story = {
  name: '何時用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="✅ 詳情面板的可編欄位"
        note="Jira / Linear issue 詳情、Notion property —— 值平常是純內容,原地點擊即可改,不跳表單。"
      >
        <Stateful value="修正 Safari 上結帳 e2e 測試偶發失敗" label="標題" />
      </TutorialRule>
      <TutorialRule
        title="✅ 標題型就地編輯"
        note={<>用 <code>as</code> 指定標題標籤,保留文件大綱(頁面主標用 <code>h1</code>;本範例位在規則底下,用 <code>h4</code>),同時可點擊改名。</>}
      >
        <Stateful as="h4" value="Q3 產品路線圖" readClassName="text-h5 font-medium" label="文件標題" />
      </TutorialRule>
      <TutorialRule
        title="✅ 唯讀值同場並列(editable=false)"
        note={<>有就地編輯的區塊裡不能改的值(系統產生的訂單編號、沒有權限改的欄位)一律用 <code>editable=false</code>,不用 <code>disabled</code>、不直接寫 <code>mode="view"</code> —— 視覺一致但無編輯入口、不灰化,滑過不出鎖頭。要告訴使用者為什麼不能改,在標籤旁放 ⓘ(<code>&lt;FieldLabel info&gt;</code>)。</>}
      >
        <Stateful value="PROJ-482" label="編號" editable={false} />
      </TutorialRule>
      <TutorialRule
        title="✅ 格式化值就地編輯"
        note={<>狀態 Tag / 日期 / 負責人頭像 —— <code>renderRead</code> 委派控件 view mode,edit 換該控件 edit mode。</>}
      />
    </TutorialPage>
  ),
}

export const WhenNotToUse: Story = {
  name: '何時不用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="❌ 整張表單填寫"
        note={<>新增 / 建立流程要一次填多欄 —— 用 <code>&lt;Field&gt; + 控件</code> 明確表單,不用逐欄就地編輯。</>}
      >
        <Field><FieldLabel>Email</FieldLabel><Input placeholder="you@company.com" /></Field>
      </TutorialRule>
      <TutorialRule
        title="❌ 永久唯讀、區塊裡沒有就地編輯"
        note={<>純展示頁(唯讀報表)—— 直接用 <code>&lt;Control mode="view"&gt;</code> 或純文字,不需就地編輯的 hover 入口成本。區塊裡只要有一個值能就地改,不能改的值就回到上面的 <code>editable=false</code>。</>}
      />
      <TutorialRule
        title="❌ 需要即時驗證 / 複雜互動"
        note="密碼、需即時錯誤回饋、multi-step 的欄位 —— 用完整 Field + FieldError,不塞進二態就地編輯。"
      />
      <TutorialRule
        title="❌ 條件停用的欄位"
        note={<>「選國家前城市不可填」這種表單條件停用 —— 用 <code>&lt;Field mode="disabled"&gt;</code>,不是 InlineEdit(就地編輯無 disabled 態;鎖定 = editable=false 純 view)。</>}
      />
    </TutorialPage>
  ),
}

export const VsControlView: Story = {
  name: '近親分界:就地編輯 vs 唯讀展示 vs 表單',
  render: () => (
    <TutorialPage>
      {/* 表格寬 820:原本整頁 max-w-[820px],頁根不再自訂寬之後寫在表格自己的容器上(BA-tutorial-width) */}
      <div className="max-w-[820px]">
        <table className="w-full">
          <thead>
            <tr className="border-b-2 border-border text-left text-caption font-semibold text-fg-muted">
              {SIBLING_HEADERS.map((header, c) => (
                // @layout-space-magic-ok: 說明表格的儲存格內距:上下 8px、欄與欄之間右 16px(最後一欄不加)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值)
                <th key={header} className={cn('py-2', c < SIBLING_HEADERS.length - 1 && 'pr-4')}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="text-body text-fg-secondary">
            {SIBLING_ROWS.map((row, r) => (
              <tr key={row[0]} className={cn('align-top', r < SIBLING_ROWS.length - 1 && 'border-b border-divider')}>
                {row.map((cell, c) => (
                  // @layout-space-magic-ok: 說明表格的儲存格內距:上下 8px、欄與欄之間右 16px(最後一欄不加)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值)
                  <td key={c} className={cn('py-2', c < row.length - 1 && 'pr-4', c === 0 && 'font-medium text-foreground')}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </TutorialPage>
  ),
}

export const ContentGuidelines: Story = {
  name: '內容準則',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="✅ placeholder 用行動語氣"
        note="空值提示寫「指派負責人…」「新增說明…」,告訴使用者能做什麼,而非「無」。"
      >
        <Stateful value="" label="負責人" placeholder="指派負責人…" />
      </TutorialRule>
      <TutorialRule
        title="✅ label 傳人類可讀名稱"
        note={<><code>label</code> 組出 aria-label「編輯 負責人」—— 傳欄位真名,別傳代號。</>}
      />
      <TutorialRule
        title="❌ 別把格式化 Tag 自刻"
        note={<>狀態值要顯示 Tag,<code>renderRead</code> 必須渲染 <code>&lt;Select mode="view" display="tag"&gt;</code> —— 自己拼 <code>&lt;Tag&gt;</code> 會與 edit 態格式漂移。</>}
      />
      <TutorialRule
        title="多行用 multiline"
        note={<>Jira description 類長文字傳 <code>multiline</code> —— view 保留換行、edit 換 Textarea,上下 padding 一致。</>}
      />
    </TutorialPage>
  ),
}
