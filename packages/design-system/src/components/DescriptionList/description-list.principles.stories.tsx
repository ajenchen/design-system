// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DescriptionList, DescriptionItem } from './description-list'
import { Input } from '@/design-system/components/Input/input'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Button } from '@/design-system/components/Button/button'
import { DataTable, createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'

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
    // @layout-space-magic-ok: 值 ↔ 行內編輯鈕 8px(inline-action.spec.md:93「**間距**:`gap-2`(8px)」)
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

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / VsDataTableRule(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>讀者只需要查一筆資料的內容時，用 DescriptionList。即使只剩一組屬性，仍能保留標籤和值的關係。</p>
        <div className="max-w-md">
          <DescriptionList orientation="horizontal">
            <DescriptionItem label="最後更新">2026 年 4 月 18 日</DescriptionItem>
          </DescriptionList>
        </div>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>若按下「編輯」就會原地變成表單，平時用 <code>Field mode="view"</code>，切換時能保留同一組欄位。</p>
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
      <TutorialRule title="先看最長的一個值" note="寄送地址可能換行，直式讓地址使用整行寬度。">
        <div className="max-w-xs">
          <DescriptionList>
            <DescriptionItem label="收件地址">台北市信義區忠孝東路五段 68 號 18 樓</DescriptionItem>
          </DescriptionList>
        </div>
      </TutorialRule>
      <TutorialRule title="數值短、需要逐列核對時用橫式" note="把標籤留在左側，右側金額就能依位數對齊。長清單可加分隔線，減少看錯列的機會。">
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

export const LabelAlignmentRule: Story = {
  name: '標籤對齊與換行',
  render: () => (
    <TutorialPage>
      <p>值換到第二行時，讀者仍要能從第一行找到配對的標籤。</p>
      <TutorialList>
        <li>直式的標籤和值從同一條左邊界開始。加欄前先確認最長的值還讀得完，可參考<StoryLink kind="Design System/Components/DescriptionList/展示" name="產品規格">兩欄產品規格</StoryLink>。</li>
        <li>橫式的標籤對齊值的第一行。即使值以頭像或標籤開頭，也不需要手動調整高度，見<StoryLink kind="Design System/Components/DescriptionList/展示" name="工單詳情">工單詳情</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const NoInteractionRule: Story = {
  name: '何時改用可編輯欄位',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="需要修改資料時，用 Field 綁定標籤和輸入框"
        note="試著點擊標籤，焦點會移到對應的輸入框。"
      >
        {/* width-container-allow: 設計原則頁的規則示意框 —— 示意框寬跟本頁 DescriptionList 示意同一個(max-w-md);寬度不寫在 FieldGroup 上(field-group.spec.md「表單寬度不歸 FieldGroup」) */}
        <div className="max-w-md">
          <FieldGroup>
            <Field>
              <FieldLabel>Email</FieldLabel>
              <Input defaultValue="ada.chen@example.com" />
            </Field>
            <Field>
              <FieldLabel>職稱</FieldLabel>
              <Input defaultValue="Design Engineer" />
            </Field>
          </FieldGroup>
        </div>
      </TutorialRule>
      <TutorialRule
        title="❌ 把編輯按鈕放進資料值"
        note="即使按鈕能改值，清單裡的標籤也不會因此和輸入框建立關聯。"
      >
        <div className="max-w-md">
          <DescriptionList cols={1}>
            <DescriptionItem label="Email">
              <EditInDdCounterExample />
            </DescriptionItem>
          </DescriptionList>
        </div>
        <ExampleCaption warn>需要原地修改一個值時，使用 InlineEdit。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
