import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DescriptionList, DescriptionItem } from './description-list'
import { Input } from '@/design-system/components/Input/input'
import { Button } from '@/design-system/components/Button/button'
import { DataTable, createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/DescriptionList/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true })

// 反例:dd 裡放「編輯」鈕。按下真的換成輸入框、Enter 或離開欄位存回(user 2026-09-08「一堆按鈕都無法正常反應」:畫面上看得到的按鈕都要能動;
// 這則教的是「dd 放互動元件會讓讀屏分不清是屬性還是動作」,不是「這顆鈕沒作用」)。
function EditInDdCounterExample() {
  const [editing, setEditing] = React.useState(false)
  const [email, setEmail] = React.useState('ada.chen@example.com')
  if (editing) {
    return (
      <Input autoFocus aria-label="Email" defaultValue={email}
        onBlur={(e) => { setEmail(e.currentTarget.value); setEditing(false) }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    )
  }
  return (
    // @layout-space-magic-ok: 值 ↔ 行內編輯鈕 8px(inline-action.spec.md「多個 Inline Action 並排」:間距 8px)
    <div className="flex items-center gap-2">
      <span>{email}</span>
      <Button variant="text" size="xs" onClick={() => setEditing(true)}>編輯</Button>
    </div>
  )
}

// ── DataTable 範例資料(「多個使用者的同結構屬性」)───────────────────────────
type Member = { name: string; email: string; team: string }
const MEMBERS: Member[] = [
  { name: 'Ada Chen', email: 'ada.chen@example.com', team: 'Design' },
  { name: '王小明', email: 'ming@example.com', team: 'Engineering' },
]
const memberCol = createDataTableColumnHelper<Member>()
const MEMBER_COLUMNS = [
  memberCol.accessor('name', { header: '姓名', meta: { type: 'string', width: 140 } }),
  memberCol.accessor('email', { header: 'Email', meta: { type: 'string', width: 220 } }),
  memberCol.accessor('team', { header: '團隊', meta: { type: 'string', width: 140 } }),
]

// ── Stories ───────────────────────────────────────────────────────────────────

// ── WhenToUse — 何時使用 DescriptionList ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親
// 合併自舊 WhenToUse / VsDataTableRule(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>讀者只需要查一筆資料的內容時，用 DescriptionList。即使只剩一組屬性，仍能保留標籤和值的關係。</DocText>
        <div className="max-w-md">
          <DescriptionList orientation="horizontal">
            <DescriptionItem label="最後更新">2026 年 4 月 18 日</DescriptionItem>
          </DescriptionList>
        </div>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>整塊資料按「編輯」就原地變成表單，平時用 <code>Field mode="view"</code>，切換時能保留同一組欄位（<StoryLink kind="Design System/Components/Field/展示" name="四種模式怎麼選">四種模式怎麼選</StoryLink>）。</li>
          <li>點一下值就能改，用 <StoryLink kind="Design System/Components/InlineEdit/設計原則" name="使用指引">InlineEdit</StoryLink>。同一塊裡有幾個值不能改，也留在原位，設成 <code>{'editable={false}'}</code>，不要另外拆成一份 DescriptionList。</li>
        </TutorialList>
        <TutorialRule
          title="❌ 把編輯按鈕放進資料值"
          note="即使按鈕能改值，清單裡的標籤也不會和輸入框建立關聯。人員、Tag 和連結可以放進值裡。"
        >
          <div className="max-w-md">
            <DescriptionList cols={1}>
              <DescriptionItem label="Email">
                <EditInDdCounterExample />
              </DescriptionItem>
            </DescriptionList>
          </div>
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialRule
          title="跨成員比較時改用 DataTable"
          note="當每位成員都有姓名、信箱與團隊，把相同屬性放在同一欄，更容易逐列核對。"
        >
          {/* 範例消費它要讀者去用的那個元件(M23):最小的 DataTable —— 兩列、無虛擬捲動 / 拖曳 / 篩選 */}
          <div className="w-full max-w-xl">
            <DataTable columns={MEMBER_COLUMNS} data={MEMBERS} getRowId={(m) => m.email} maxHeight="none" />
          </div>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const LayoutRule: Story = {
  name: '直式與橫式怎麼選',
  render: () => (
    <TutorialPage>
      <TutorialRule title="先看最長的一個值" note={<>直式讓長地址使用整行寬度。若要像<StoryLink kind="Design System/Components/DescriptionList/展示" name="按用途分組的訂單詳情">按用途分組的訂單詳情</StoryLink>分成兩欄，先確認最長的值仍讀得完。</>}>
        <div className="max-w-xs">
          <DescriptionList>
            <DescriptionItem label="收件地址">台北市信義區忠孝東路五段 68 號 18 樓</DescriptionItem>
          </DescriptionList>
        </div>
      </TutorialRule>
      <TutorialRule title="數值短、需要逐列核對時用橫式" note={<>金額靠右方便比較。這裡只有三列，不加分隔線。四列以上、標籤長短差很多，或像檔案資訊要逐列查時，打開列間分隔線，見<StoryLink kind="Design System/Components/DescriptionList/展示" name="工單詳情">工單詳情</StoryLink>。</>}>
        <div className="max-w-xs">
          <DescriptionList orientation="horizontal">
            <DescriptionItem label="商品金額">NT$ 1,280</DescriptionItem>
            <DescriptionItem label="運費">NT$ 60</DescriptionItem>
            <DescriptionItem label="應付總額">NT$ 1,340</DescriptionItem>
          </DescriptionList>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}
