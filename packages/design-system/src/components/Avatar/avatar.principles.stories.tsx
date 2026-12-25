// @principles-rationale: UsageGuidance merges WhenToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Settings, FaceSlightlySmiling, CircleUser } from 'lucide-react'
import { Avatar } from './avatar'
import { PresenceDot } from './avatar-presence-dot'
import { MenuItem, MenuGroup } from '@/design-system/components/Menu/menu-item'
import { SAMPLE_PEOPLE, samplePersonCard } from '@/design-system/stories-helpers/scene/person-card'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Avatar/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// 人員頭像一律帶名片(avatar.spec.md「Avatar HoverCard 原則」;登記簿 B21「我說所有」),名片讀共用名錄;名片裡的頭像與觸發點是同一張臉
// (或同樣沒有圖)。2026-10-28 前本頁只有「Avatar + ProfileCard 整合」那一顆接了名片(稽核 L001)。
// 照片一律走照片名冊(stories-helpers/data/people.ts):2026-11-15 前「後備順序」第一顆 Ada Chen 寫死 img=1(兩人同框),
// 與本檔其他 story 的 Ada Chen(名冊的臉)不是同一張臉(A14)。
const { ada, alex, ben } = SAMPLE_PEOPLE

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>在<StoryLink kind="Design System/Components/Avatar/展示" name="成員選單">成員選單</StoryLink>或留言旁用圓形頭像，方便認出同事。</li>
          <li>辨識組織或專案時，改用<StoryLink kind="Design System/Components/Avatar/設計規格" name="元件總覽">方形標誌</StoryLink>。</li>
          <li>沒有照片或<StoryLink kind="Design System/Components/Avatar/設計規格" name="元件總覽">圖片失效</StoryLink>時，保留姓名讓頭像顯示首字。兩個人的首字可能一樣，旁邊仍要寫出姓名。</li>
          <li>人員頭像把 <StoryLink kind="Design System/Components/ProfileCard/展示" name="懸停展開 ProfileCard">名片</StoryLink>傳給 <code>hoverCard</code>，滑過或按 Tab 聚焦就看得到聯絡方式，但鍵盤按不到名片裡的按鈕。團隊、組織和專案不接名片。</li>
          <li>一排頭像放不下時，其餘的人收成最後一個<StoryLink kind="Design System/Components/PeoplePicker/設計規格" name="狀態行為">「+N」</StoryLink>。滑過會浮出這些人的清單，再滑過其中一人就看得到他的名片。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="功能選單用圖示"
        >
          <div className="border border-divider rounded-md bg-surface">
            <MenuGroup aria-label="Avatar 誤用範例">
              {/* 真實誤用:把功能名「設定」直接當 avatar 的 alt,fallback 渲染首字「設」的色塊,看起來像某個成員或群組 */}
              {/* @story-counter-example: 反例本身 —— 功能名當成頭像(avatar.spec.md「何時不用」:「Avatar 代表實體身份，icon 代表動作 / 概念」) */}
              <MenuItem role="presentation" avatar={{ alt: '設定' }}>設定</MenuItem>
            </MenuGroup>
          </div>
          <ExampleCaption warn>「設」容易被誤認為群組名稱。</ExampleCaption>
          <div className="border border-divider rounded-md bg-surface">
            <MenuGroup aria-label="功能圖示正確用法">
              <MenuItem role="presentation" startIcon={Settings}>設定</MenuItem>
            </MenuGroup>
          </div>
          <ExampleCaption>齒輪提示這裡可以調整設定。</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>只寫名字、不放照片時，用 Tag 或純文字。</li>
          <li>要直接看到職稱和聯絡方式，用 <StoryLink kind="Design System/Components/ProfileCard/設計原則" name="使用指引">ProfileCard</StoryLink>。</li>
          <li>未讀數用 Badge，和在線狀態一起<StoryLink kind="Design System/Components/Avatar/設計原則" name="頭像疊加層:在線小點 / 計數徽章">疊在頭像上</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

// ── 在線狀態點的大小跟著位置(BL-426,user 2026-12-19「共用零件 可以」;avatar.spec.md「PresenceDot(公開零件)」)──
// 頭像上:Avatar `status`,點 = 頭像 × 0.28 夾 8–28。字前面那一格:PresenceDot,點 = 圖示格 − 2(一般選單 14、大選單 18),
// 放在圖示格正中間 —— 跟同一欄的圓形圖示(笑臉、個人檔案:lucide 24 格裡 r 10 的圓)外緣同大,字的起點跟有圖示的列對齊。
// 情境 = 帳號選單裡設定自己的在線狀態;MenuItem 單獨用(不在選單容器裡),所以 PresenceDot 照列的 size 傳。
const STATUS_OPTIONS = [
  ['online', '線上'],
  ['busy', '忙碌'],
  ['do-not-disturb', '請勿打擾'],
  ['away', '離開'],
  ['offline', '顯示為離線'],
] as const

export const WithBadgeOverlayRule: Story = {
  name: '頭像疊加層:在線小點 / 計數徽章',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="在線狀態放右下角，未讀數放右上角"
        note={<>同一段對話可以同時顯示兩種資訊，分開放才不會把新訊息誤認為在線狀態。未讀數傳給 <code>badgeCount</code>，超過 99 則顯示 99+。五種狀態的樣子和大小見<StoryLink kind="Design System/Components/Avatar/設計規格" name="狀態行為">設計規格</StoryLink>。</>}
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar src={ada.avatarSrc} alt={`${ada.name}(線上)`} size={40} status={ada.status} badgeCount={3} hoverCard={samplePersonCard(ada)} />
          <Avatar src={alex.avatarSrc} alt={`${alex.name}(忙碌)`} size={40} status={alex.status} badgeCount={12} hoverCard={samplePersonCard(alex)} />
          <Avatar src={ben.avatarSrc} alt={`${ben.name}(離開)`} size={40} status={ben.status} badgeCount={128} hoverCard={samplePersonCard(ben)} />
        </div>
      </TutorialRule>

      <TutorialRule
        title="選單文字前的狀態點與圖示對齊"
        note={<>把 PresenceDot 放在 <code>startContent</code>，旁邊寫出狀態。DropdownMenu 會提供尺寸，單獨使用時請傳入與 MenuItem 相同的 <code>size</code>。</>}
      >
        <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
          {(['md', 'lg'] as const).map((size) => (
            <div key={size} className="border border-divider rounded-md bg-surface">
              <MenuGroup aria-label={size === 'md' ? '設定狀態(一般選單)' : '設定狀態(大選單)'}>
                {STATUS_OPTIONS.map(([status, label]) => (
                  <MenuItem key={status} role="presentation" size={size} startContent={<PresenceDot status={status} size={size} />}>{label}</MenuItem>
                ))}
              </MenuGroup>
              <MenuGroup aria-label={size === 'md' ? '帳號(一般選單)' : '帳號(大選單)'}>
                <MenuItem role="presentation" size={size} startIcon={FaceSlightlySmiling}>設定狀態訊息</MenuItem>
                <MenuItem role="presentation" size={size} startIcon={CircleUser}>個人檔案</MenuItem>
              </MenuGroup>
            </div>
          ))}
        </div>
        <ExampleCaption>一般選單的狀態點為 14 px，大選單為 18 px。「個人檔案」前面沒有狀態點，文字仍和其他選項從同一欄開始。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
