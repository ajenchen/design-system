// @anatomy-rationale:
//   ColorMatrix N/A — 欄位外框的顏色見 Field 設計規格「色彩對照表」,選單列見 Menu 設計規格「色彩對照表」;本元件沒有自己的顏色(people-picker.spec.md §A 繼承表)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { useState, type ComponentProps } from 'react'
import { SAMPLE_PEOPLE as PEOPLE_DIRECTORY, samplePersonData } from '@/design-system/stories-helpers/scene/person-card'
import { PeoplePicker } from './people-picker'
import type { PersonData } from './person-display'
import { DocPre, DocTable, SpecLabel, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/PeoplePicker/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LivePeoplePicker({ value: initial, ...rest }: ComponentProps<typeof PeoplePicker>) {
  const [value, setValue] = useState(initial)
  return <PeoplePicker {...rest} value={value} onChange={(next) => setValue(Array.isArray(initial) ? next : next[0] ?? null)} />
}


// 範例人員走全 DS 同一份名錄(stories-helpers/scene/person-card.tsx 的 SAMPLE_PEOPLE:同一個人在每一頁是同一組 ID / 員工編號 / 狀態,
// 名片內容與預設動作也由那裡統一給)—— 登記簿 B22(user 2026-04-23)。之前本頁自己寫一份(ADA001 / EMP-2001 這類編號),跟其他頁的同一個人對不上。
const SAMPLE_PEOPLE: PersonData[] = [PEOPLE_DIRECTORY.ada, PEOPLE_DIRECTORY.alice, PEOPLE_DIRECTORY.bob, PEOPLE_DIRECTORY.carol].map(samplePersonData)

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="人員欄位" description="單選在欄位內搜尋，多選預設在選單內搜尋。已選一人時顯示頭像和姓名，多人時預設堆疊頭像。">
        <DocPre>{`PeoplePicker
  欄位  一位：頭像和姓名
        多位：堆疊頭像，放不下收成 +N；multiDisplay="pill" 改成每人一個標籤
        右側：清空按鈕（開啟 clearable 且已有人）、箭頭
  選單  搜尋框（多選時預設放這裡）
        人員清單；載入中或沒有符合的人時，改成一列提示
        全選（多選時）`}</DocPre>
      </ExampleSection>

      <ExampleSection title="值與回傳格式" description={<><code>value</code> 的型別決定單選或多選。<code>onChange</code> 一律回傳陣列，清空後回傳空陣列。放進表單驗證時，單選要取陣列的第一位。</>}>
        <div className="flex flex-col gap-3 max-w-md">
          <ExampleGroup>
            <SpecLabel as="p">單選負責人（PersonValue | null）</SpecLabel>
            <LivePeoplePicker
              people={SAMPLE_PEOPLE}
              value={SAMPLE_PEOPLE[0]}
              aria-label="指派對象(單選 assignee 範例)"
            />
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="p">多選協作者（PersonValue[]）</SpecLabel>
            <LivePeoplePicker
              people={SAMPLE_PEOPLE}
              value={[SAMPLE_PEOPLE[0], SAMPLE_PEOPLE[1]]}
              aria-label="專案協作者(多選 reviewers 範例)"
            />
          </ExampleGroup>
        </div>
      </ExampleSection>

      <ExampleSection title="人員資料" description="名單裡的每一位可以只給姓名，也可以給完整資料。">
        <DocTable>
            <thead><tr><Th>格式</Th><Th>型別</Th><Th>用途</Th></tr></thead>
            <tbody>
              <tr><Td>姓名</Td><Td mono>string</Td><Td>只提供姓名時，頭像用姓名縮寫。</Td></tr>
              <tr><Td>人員資料</Td><Td mono>PersonData</Td><Td>提供姓名、頭像網址和部門等說明。</Td></tr>
              <tr><Td mono>PersonData.id</Td><Td mono>string</Td><Td>名單裡有兩位同名時，每一位都要給，才選得到，也認得出是哪一位。</Td></tr>
              <tr><Td mono>PersonData.disabled</Td><Td mono>boolean</Td><Td>這一位不能選，仍留在名單裡。</Td></tr>
              <tr><Td mono>PersonData.disabledReason</Td><Td mono>string</Td><Td>不能選的原因，滑過或用方向鍵移到該列時顯示。</Td></tr>
            </tbody>
          </DocTable>
        <div className="max-w-md">
          <ExampleGroup>
            <SpecLabel as="p">只給姓名</SpecLabel>
            <LivePeoplePicker
              people={SAMPLE_PEOPLE.slice(0, 3).map((p) => p.name)}
              value={SAMPLE_PEOPLE[0].name}
              aria-label="負責人（字串值）"
            />
          </ExampleGroup>
        </div>
      </ExampleSection>

      <ExampleSection title="常用屬性">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['value', 'PersonValue | PersonValue[] | null', '—', '人員、名單或空值'],
                ['onChange', '(value: PersonValue[]) => void', '—', '選取後回傳新名單'],
                ['people', 'PersonValue[]', '[]', '可選人員。名錄還沒載入時，已選的人照常顯示'],
                ['mode', "'edit' | 'view' | 'readonly' | 'disabled'", "'edit'", '編輯、檢視、唯讀或停用'],
                ['size', "'sm' | 'md' | 'lg'", "'md'", '欄位、頭像和箭頭尺寸'],
                ['clearable', 'boolean', 'false', '允許清空全部人選'],
                ['placeholder', 'string', "'請選擇人員'", '未選人時的欄位提示'],
                ['searchIn', "'menu' | 'trigger'", "'menu'", '多選搜尋位置。選單內會保留搜尋詞，欄位內則在每次選取後清空。'],
                ['searchPlaceholder', 'string', "'搜尋人員…'", '多選時，選單內搜尋框的提示'],
                ['emptyText', 'string', "'沒有人員'", '查無結果時的提示'],
                ['loading', 'boolean', 'false', '正在讀取或儲存已選人員，欄位顯示載入圖示'],
                ['optionsLoading', 'boolean', 'false', '名錄載入中，提示出現在選單內'],
                ['filterOption', 'boolean', 'true', '遠端搜尋時設為 false，保留伺服器結果'],
                ['onSearchChange', '(value: string) => void', '—', '搜尋詞改變時呼叫'],
                ['suggestions', 'PersonValue[]', '—', '遠端搜尋尚未輸入時的建議名單'],
                ['suggestionsLabel', 'string', "'建議'", '建議群組標題'],
                ['searchHintText', 'string', "'輸入關鍵字搜尋'", '沒有建議名單時的搜尋提示'],
                ['multiDisplay', "'stack' | 'pill'", "'stack'", '多選時堆疊頭像或逐人顯示標籤'],
                ['pillShowAvatar', 'boolean', 'true', '在標籤內顯示頭像'],
                ['pillWrap', 'boolean', 'true', '允許標籤換行'],
                ['showDisplayEndIcon', 'boolean', 'false', '檢視模式顯示尾端箭頭'],
                ['maxHeight', 'number | string', '—', '清單高度的上限，超出時捲動'],
                ['minWidth', 'number', '—', '選單最小寬度，只能比欄位更寬'],
                ['defaultOpen', 'boolean', 'false', '一開始就展開選單'],
                ['onOpenChange', '(open: boolean) => void', '—', '選單開關時呼叫'],
                ['disabled', 'boolean', 'false', '停用整欄'],
                ['aria-label', 'string', '—', '讀屏名稱'],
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
  args: {
    mode: 'edit',
    variant: 'default',
    size: 'md',
    disabled: false,
    showDisplayEndIcon: false,
    loading: false,
    optionsLoading: false,
    value: SAMPLE_PEOPLE[0],
    people: SAMPLE_PEOPLE,
    searchPlaceholder: '搜尋指派對象…',
    emptyText: '沒有人員',
  },
  argTypes: {
    mode: { control: 'radio', options: ['edit', 'view', 'readonly', 'disabled'] },
    variant: { control: 'radio', options: ['default', 'naked'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    disabled: { control: 'boolean' },
    showDisplayEndIcon: { control: 'boolean' },
    loading: { control: 'boolean' },
    optionsLoading: { control: 'boolean' },
    searchPlaceholder: { control: 'text' },
    emptyText: { control: 'text' },
  },
  render: function Render(args) {
    const [{ value }, updateArgs] = useArgs<ComponentProps<typeof PeoplePicker>>()
    return (
      <ExampleSection
        title="元件檢閱器"
        description={<>
          選取人員後，Controls 的 <code>value</code> 會同步更新。切換 <code>mode</code> 和 <code>size</code> 比較外觀，或分別開啟 <code>loading</code> 與 <code>optionsLoading</code> 觀察載入提示出現的位置。高度、外框色與四種模式是輸入欄位共用的，對照見 Field 的<StoryLink kind="Design System/Components/Field/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>、<StoryLink kind="Design System/Components/Field/設計規格" name="色彩對照表">色彩對照表</StoryLink>和「<StoryLink kind="Design System/Components/Field/展示" name="四種模式怎麼選">四種模式怎麼選</StoryLink>」。選單列見 Menu 的<StoryLink kind="Design System/Internal/Menu/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>和<StoryLink kind="Design System/Internal/Menu/設計規格" name="色彩對照表">色彩對照表</StoryLink>。
        </>}
      >
        <div className="max-w-md">
          <PeoplePicker
            {...args}
            onChange={(next) => updateArgs({ value: Array.isArray(value) ? next : next[0] ?? null })}
            aria-label="負責人(Inspector 範例)"
          />
        </div>
      </ExampleSection>
    )
  },
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleSection title="單行高度與頭像尺寸" description={<>欄位高度依密度 md、lg 排列。頭像與箭頭依尺寸調整。選單頭像的兩個數字，依序是沒有說明、有說明時的大小。只要有一人帶說明，整份選單都用較大的頭像。單選頭像和堆疊的第一個頭像距左側 <code>--field-px</code>（12 px）。</>}>
      <DocTable>
          <thead>
            <tr>
              <Th>尺寸</Th>
              <Th>高度變數</Th>
              <Th>欄高（px）</Th>
              <Th>欄位頭像（px）</Th>
              <Th>選單頭像（px）</Th>
              <Th>箭頭（px）</Th>
              <Th>字級</Th>
            </tr>
          </thead>
          <tbody>
            <tr><Td mono>sm</Td><Td mono>--field-height-sm</Td><Td>28 / 32</Td><Td>20</Td><Td>20 / 32</Td><Td>16</Td><Td mono>text-body</Td></tr>
            <tr><Td mono>md（預設）</Td><Td mono>--field-height-md</Td><Td>32 / 36</Td><Td>24</Td><Td>24 / 32</Td><Td>16</Td><Td mono>text-body</Td></tr>
            <tr><Td mono>lg</Td><Td mono>--field-height-lg</Td><Td>36 / 40</Td><Td>24</Td><Td>24 / 40</Td><Td>20</Td><Td mono>text-body-lg</Td></tr>
          </tbody>
        </DocTable>
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md">
        {(['sm', 'md', 'lg'] as const).map(size => (
          <ExampleGroup key={size}>
            <SpecLabel as="p" mono>size="{size}"</SpecLabel>
            <LivePeoplePicker
              size={size}
              people={SAMPLE_PEOPLE}
              value={SAMPLE_PEOPLE[0]}
              aria-label={`負責人（${size} 尺寸）`}
            />
          </ExampleGroup>
        ))}
      </div>
    </ExampleSection>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="頭像放不下" description={<>欄位放不下所有頭像時，其餘人數寫成 <code>+N</code>。滑過 <code>+N</code> 可看到其他成員，也能在那裡移除。</>}>
        {/* 欄寬 128px 放得下三個圓:兩位成員加 +2 */}
        <div className="w-32">
          <LivePeoplePicker
            people={SAMPLE_PEOPLE}
            value={SAMPLE_PEOPLE}
            aria-label="審核者"
          />
        </div>
      </ExampleSection>

      <ExampleSection title="唯讀時查看名片" description="聚焦頭像可查看名片，焦點框只出現在頭像上。">
        <PeoplePicker
          mode="readonly"
          people={SAMPLE_PEOPLE}
          value={SAMPLE_PEOPLE[0]}
        />
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>按 Tab 移到欄位，按 Enter 或空白鍵展開。輸入姓名後，按 ↑ 或 ↓ 移動，按 Enter 選取或取消。</li>
      <li>多選時，先收起選單，焦點留在欄位上，再按 Backspace 移除最後一位。改為欄位內搜尋時，搜尋詞空白就能按，不必收起選單。焦點在選單的搜尋框時，按了不會移除。</li>
      <li>單選需開啟 <code>clearable</code>，搜尋詞空白時按 Backspace 才能清空。移除後，讀屏會播報「已移除『X』」。</li>
      <li>單選時，Tab 或 Shift+Tab 會選定反白的人員，收起選單，再移到下一個或上一個元件。</li>
      <li>多選時，Tab 在選單內的搜尋框、清單和全選按鈕之間移動。改為欄位內搜尋時，Tab 會移出欄位。</li>
      <li>在選單搜尋框的字尾按 → 可移到反白人員的頭像並查看名片，按 ← 回到搜尋框。頭像不佔選單的 Tab 順序。</li>
      <li>唯讀時可聚焦已選人員的頭像，焦點以 2 px 外框標示。停用時不開啟名片。</li>
    </TutorialList>
  ),
}
