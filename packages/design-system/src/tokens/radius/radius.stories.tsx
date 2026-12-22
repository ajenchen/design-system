import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/design-system/components/Button/button'
import { Input } from '@/design-system/components/Input/input'
import { Tag } from '@/design-system/components/Tag/tag'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { Badge } from '@/design-system/components/Badge/badge'
import { Switch } from '@/design-system/components/Switch/switch'
import { Plus } from 'lucide-react'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { DocText, TutorialPage, TutorialSection, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SAMPLE_PEOPLE, samplePersonCard } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta = {
  title: 'Design System/Tokens/Radius',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '依用途選圓角。一般元件用 4px，浮層外框用 8px，另有小色塊與圓形的專用尺寸。',
      },
    },
  },
}

export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '總覽',
  render: () => (
    // 段落 = 共用教學頁元件 TutorialSection(2026-10-20 T7 甲,與 Elevation / Color / UI Size 等 token 頁同一種段落):
    // 段落之間 loose × 2(md 32 / lg 48)、段落標題 h2 + 淺分隔線 —— 原本 space-y-loose 讓四個圓角段之間只剩 16px,
    // 與段內「名稱 → 樣本」幾乎一樣近;名稱列原本是 12px 的 code + 說明(手刻的段落標題)
    <TutorialPage>
      <TutorialSection title="小色塊（短邊 ≤ 10px） · rounded-sm · 2px">
        <div className="flex flex-wrap gap-[var(--layout-space-tight)] items-center">
          <div className="flex gap-[var(--layout-space-loose)] items-center">
            <div aria-hidden="true" className="rounded-sm bg-primary h-2 w-2" />
            <div aria-hidden="true" className="rounded-sm bg-success h-2 w-2" />
            <div aria-hidden="true" className="rounded-sm bg-error h-2 w-2" />
          </div>
          <SpecLabel>8 × 8px 的圖例用 2px 圓角，仍看得出方形。</SpecLabel>
        </div>
      </TutorialSection>

      <TutorialSection title="一般元件 · rounded-md · 4px">
        <div className="flex flex-wrap gap-[var(--layout-space-loose)] items-center">
          {/* 2026-10-01:Input / Tag 原為手刻仿製(自帶 12px / 8px 水平內距),改消費真元件 —— 圓角樣本必須就是元件本身,
              元件改了這裡跟著變,不會出現「token 頁的 Tag 與真 Tag 長得不一樣」的漂移。
              樣本字用真實情境(example-selection.md「把理由寫給讀者」);DS 沒有 Card 元件,原本那個手畫的「Card」框拿掉(登記簿 B01 不亂造 DS 沒有的元件)。
              「新增任務」是圓角樣本、這頁沒有任務清單:按了跳「已新增任務」會宣稱一件畫面上沒發生的事(登記簿 A13),先不接;
              點了要不要有反應,跟「純比外觀的按鈕格」併成同一題等 user 決定(在那之前不替它編結果) */}
          <Button variant="primary" startIcon={Plus}>新增任務</Button>
          <div className="w-40"><Input placeholder="搜尋專案" aria-label="搜尋專案" /></div>
          <Tag>設計稿</Tag>
        </div>
      </TutorialSection>

      <TutorialSection title="浮層外框 · rounded-lg · 8px">
        {/* 原本是手畫的「Popover」浮層殼(M23 手刻浮層殼子規則 / 登記簿 B35:浮層一律消費 Popover);token 頁不開真浮層蓋住下方段落,改連到 Popover 頁看實物 */}
        <DocText>
          提示文字（Tooltip）沿用 4px。8px 的外框請見{' '}
          <StoryLink kind="Design System/Components/Popover/展示" name="篩選面板">篩選面板</StoryLink>。
        </DocText>
      </TutorialSection>

      <TutorialSection title="膠囊與圓形 · rounded-full · 9999px">
        <div className="flex gap-[var(--layout-space-loose)] items-center">
          {/* 2026-10-01:原為手刻仿製 —— 計數「3」自帶 20px 高 / 6px 內距(真 Badge 是 16px 高、4px 內距,樣本與元件已漂移)、
              「Badge」文字膠囊在 DS 裡根本沒有對應元件(DS 的 Badge 是計數指示器)。改消費真元件,
              並換成 radius.spec.md「rounded-full」列出的 Avatar / Switch */}
          {/* 人員頭像滑過一律出名片(登記簿 B21「我說所有」;avatar.spec.md「Avatar HoverCard 原則」) */}
          <Avatar
            size={32}
            src={SAMPLE_PEOPLE.alice.avatarSrc}
            alt="Alice Chen"
            hoverCard={samplePersonCard(SAMPLE_PEOPLE.alice)}
          />
          <Badge variant="critical" count={3} />
          <Switch defaultChecked aria-label="接收通知" />
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}
