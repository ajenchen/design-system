import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Checkbox } from './checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

const meta: Meta = {
  title: 'Design System/Components/Checkbox/設計原則',
  parameters: { layout: 'padded' },
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [saved, setSaved] = React.useState({ agree: false, newsletter: false })
    const [draft, setDraft] = React.useState(saved)
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialList>
            <li>同意條款或訂閱電子報可各自勾選，送出前都能改。</li>
            <li>複選項目附說明時用<StoryLink kind="Design System/Components/Checkbox/展示" name="直式群組">直式群組</StoryLink>，幾個短選項可以<StoryLink kind="Design System/Components/Checkbox/展示" name="水平排列">並排</StoryLink>。</li>
            <li>部分項目已勾選時，讓<StoryLink kind="Design System/Components/Checkbox/展示" name="全選與部分勾選">全選框顯示橫槓</StoryLink>，保留一按全選的操作。</li>
          </TutorialList>
        </UsageSection>
        <UsageSection kind="whenNot">
          <TutorialList>
            <li>付款方式只能選一種，用 RadioGroup。超過五個選項或空間有限時，單選用 Select，複選用 Combobox。</li>
            <li>部門與子部門有上下層關係，用 TreeView 呈現層級。</li>
          </TutorialList>
        </UsageSection>
        <UsageSection kind="siblings">
          <TutorialRule
            title="✅ 同意條款要等儲存才生效"
            note="試著改變勾選再按「取消」，兩項都會回復到上次儲存的選擇。"
          >
            <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
              {/* @checkbox-group-handcraft-ok: checkbox.spec.md:49「單一同意」—— 同意條款和訂閱通知是獨立的決定。 */}
              <div className="flex flex-col gap-[var(--layout-space-loose)]">
                <Checkbox
                  label="我同意服務條款與隱私政策"
                  checked={draft.agree}
                  onCheckedChange={(v) => setDraft({ ...draft, agree: v === true })}
                />
                <Checkbox
                  label="訂閱電子報"
                  description="每月最多 2 封，可隨時取消"
                  checked={draft.newsletter}
                  onCheckedChange={(v) => setDraft({ ...draft, newsletter: v === true })}
                />
              </div>
              <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
                <Button variant="primary" onClick={() => { setSaved(draft); toast({ variant: 'success', title: '設定已儲存' }) }}>儲存</Button>
                <Button variant="tertiary" onClick={() => setDraft(saved)}>取消</Button>
              </ButtonGroup>
            </div>
          </TutorialRule>
          <TutorialRule
            title="❌ 開關容易讓人以為已經同意"
            note="Switch 適合切換就生效的設定，例如開啟藍牙。把同意條款做成開關，使用者可能忽略「送出」這一步。"
          >
            <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
              <Switch label="我同意服務條款" />
              {/* 錯在用 Switch,不在間距:欄位 → 送出鈕照樣是 loose × 2(layoutSpace.spec.md 規則 3「組 ↔ 組」) */}
              <div className="mt-[calc(var(--layout-space-loose)*2)]">
                <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已送出' })}>送出</Button>
              </div>
            </div>
          </TutorialRule>
        </UsageSection>
      </TutorialPage>
    )
  },
}

export const ClampPolicyRule: Story = {
  name: '標籤與說明不截斷',
  render: () => {
    const consent = '我同意將姓名和電子郵件地址提供給活動主辦單位，用於寄發入場券及活動異動通知'
    return (
      <TutorialPage>
        <TutorialRule title="✅ 讓同意範圍完整換行" note="讀者需要看見資料會交給誰、用在哪裡，才能決定是否勾選。">
          <div className="max-w-xs">
            <Checkbox label={consent} />
          </div>
        </TutorialRule>
        <TutorialRule title="❌ 限制為一行會藏起用途" note="同樣的寬度下，省略號遮住了寄發入場券和異動通知的說明。">
          <div className="max-w-xs">
            <Checkbox label={<span className="line-clamp-1">{consent}</span>} />
          </div>
        </TutorialRule>
      </TutorialPage>
    )
  },
}
