// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Chip, ChipGroup } from './chip'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Badge } from '@/design-system/components/Badge/badge'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Chip/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [period, setPeriod] = React.useState('week')
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialList>
            <li>文章可同時符合多個分類，用<StoryLink kind="Design System/Components/Chip/展示" name="預設">多選篩選</StoryLink>。再按一次就能取消，不需要移除鈕。</li>
            <li>每次只顯示一種語言的範例，用<StoryLink kind="Design System/Components/Chip/展示" name="單選">單選</StoryLink>。篩選用的 Chip 要放在 ChipGroup 裡，讓鍵盤能在選項間移動。</li>
            <li>訊息裡的附件可用 <StoryLink kind="Design System/Components/Chip/展示" name="按鈕語意附件">assist</StoryLink>，直接開啟檔案。</li>
          </TutorialList>
        </UsageSection>

        <UsageSection kind="whenNot">
          <TutorialList>
            <li>單一功能的開關用 Button 的 <code>pressed</code>。</li>
            <li>只讀的商品分類用 Tag，未讀數量用 Badge。收件人等已輸入的值留在輸入欄位內。</li>
          </TutorialList>
        </UsageSection>

        <UsageSection kind="siblings">
          <TutorialRule title="同一個檢視的不同時間範圍" note="日、週、月只能擇一。兩到五個互斥選項需要緊密並排時，用 SegmentedControl 表達彼此的關聯。">
            <SegmentedControl value={period} onValueChange={setPeriod} aria-label="時間範圍">
              <SegmentedControlItem value="day">日</SegmentedControlItem>
              <SegmentedControlItem value="week">週</SegmentedControlItem>
              <SegmentedControlItem value="month">月</SegmentedControlItem>
            </SegmentedControl>
          </TutorialRule>
        </UsageSection>
      </TutorialPage>
    )
  },
}


// ── Layout ────────────────────────────────────────────────────────────────

export const LayoutRule: Story = {
  name: '超出處理:換行 vs 捲動 vs 選單',
  render: () => {
    const [tagsW, setTagsW] = React.useState<string[]>(['react'])
    const [tagsS, setTagsS] = React.useState<string[]>(['react'])
    const [tagsM, setTagsM] = React.useState<string[]>(['react'])
    const options = ['react', 'vue', 'svelte', 'angular', 'solid', 'qwik', 'ember', 'backbone', 'knockout']
    const labels: Record<string, string> = {
      react: 'React', vue: 'Vue', svelte: 'Svelte', angular: 'Angular',
      solid: 'Solid', qwik: 'Qwik', ember: 'Ember', backbone: 'Backbone', knockout: 'Knockout',
    }
    return (
      <TutorialPage>
        <TutorialRule
        title="空間充足時換行（wrap）"
        note="設定頁可向下延伸，讓所有框架一次看得見。"
        >
          <div className="max-w-md border border-border rounded-md p-[var(--layout-space-loose)]">
            <ChipGroup type="multiple" value={tagsW} onValueChange={(v) => setTagsW(v as string[])}>
              {options.map(o => <Chip key={o} value={o}>{labels[o]}</Chip>)}
            </ChipGroup>
          </div>
        </TutorialRule>

        <TutorialRule
        title="高度固定時橫向捲動（scroll）"
        note="工具列只能排一行時，用左右箭頭查看後面的框架。"
        >
          {/* 捲動區撐到框線:框只留上下內距,左右那一份放進捲動內容(className 加在被捲的內容上;scroll-area.spec.md「捲動區撐到邊界」) */}
          <div className="max-w-md border border-border rounded-md py-[var(--layout-space-loose)]">
            <ChipGroup type="multiple" layout="scroll" value={tagsS} onValueChange={(v) => setTagsS(v as string[])} className="px-[var(--layout-space-loose)]">
              {options.map(o => <Chip key={o} value={o}>{labels[o]}</Chip>)}
            </ChipGroup>
          </div>
        </TutorialRule>

        <TutorialRule
        title="要直接跳到遠處的選項時用選單（menu）"
        note="單行放不下時，右側選單會列出所有框架。試著選取最後一項。"
        >
          {/* 捲動區撐到框線:框只留上下與右邊(⌄ 外側)內距,左邊那一份放進捲動內容(className 加在被捲的內容上;scroll-area.spec.md「捲動區撐到邊界」) */}
          <div className="max-w-md border border-border rounded-md py-[var(--layout-space-loose)] pr-[var(--layout-space-loose)]">
            <ChipGroup type="multiple" layout="menu" value={tagsM} onValueChange={(v) => setTagsM(v as string[])} className="pl-[var(--layout-space-loose)]">
              {options.map(o => <Chip key={o} value={o}>{labels[o]}</Chip>)}
            </ChipGroup>
          </div>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

// ── 選中視覺 ─────────────────────────────────────────────────────────────

export const SelectedStyleRule: Story = {
  name: '選中狀態：文字與邊框同染，不用背景強調',
  render: () => (
    <TutorialPage>
      <TutorialRule title="同時選取多個條件，仍看得清每項的筆數" note="試著勾選 Vue。選取後文字與邊框變色，底色維持不變。末端的數字表示符合條件的文章數。">
        <ChipGroup type="multiple" defaultValue={['react']}>
          <Chip value="react" badge={<Badge count={24} />}>React</Chip>
          <Chip value="vue" badge={<Badge count={8} />}>Vue</Chip>
          <Chip value="svelte" badge={<Badge count={3} />}>Svelte</Chip>
        </ChipGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}
