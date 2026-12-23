// @principles-rationale: UsageGuidance merges WhenToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Settings, Bell, Home, FaceSlightlySmiling, CircleUser } from 'lucide-react'
import { Avatar } from './avatar'
import { PresenceDot } from './avatar-presence-dot'
import { MenuItem, MenuGroup } from '@/design-system/components/Menu/menu-item'
import { ItemAvatar } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { SAMPLE_PEOPLE, samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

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
const { ada, alice, alex, ben, bella, dave } = SAMPLE_PEOPLE

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>在<StoryLink kind="Design System/Components/Avatar/展示" name="成員選單">成員選單</StoryLink>或留言旁用圓形頭像，方便認出同事。</li>
          <li>辨識組織或專案時，改用<StoryLink kind="Design System/Components/Avatar/展示" name="頭像內容與缺少資料時的顯示">方形標誌</StoryLink>。</li>
          <li>沒有照片或<StoryLink kind="Design System/Components/Avatar/展示" name="備援顯示">圖片失效</StoryLink>時，保留姓名讓頭像顯示首字。</li>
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
        <TutorialRule
          title="人員與組織用頭像，功能用圖示"
          note="同一個選單可以同時出現人員、團隊和功能。"
        >
          {/* 選單 → 解讀它的圖例 = labeling(tight);兩者成一組,與 Rule 內其他範例並列(loose 由 Rule 擁有) */}
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <div className="border border-divider rounded-md bg-surface">
              <MenuGroup aria-label="身份與功能圖示對照">
                {/* 人員 → 真實人像;團隊 / 組織 → 方形 + 首字 + 色彩(非人臉;首字標記讓團隊 / 組織一眼可辨,又不會被誤認成某個人)。
                    `avatar` 參數只畫圓形(人員),方形用 `ItemAvatar` 放 `startContent`;尺寸跟著這一列(24),兩列文字對齊 */}
                <MenuItem role="presentation" avatar={{ src: demoPersonPhoto('Ada Chen', 48), alt: ada.name, hoverCard: samplePersonCard(ada) }}>Ada Chen 的留言</MenuItem>
                {/* @example-basis: 團隊是實體,不接人員名片(avatar.spec.md「Avatar HoverCard 原則」的例外第一條:「不代表人員」) */}
                <MenuItem role="presentation" startContent={<ItemAvatar alt="Engineering Team" shape="square" color="blue" />}>Engineering Team 專案</MenuItem>
              </MenuGroup>
            </div>
            {/* 視覺圖例(legend),非 list item;四個並列圖例 → loose */}
            <div className="flex items-center gap-[var(--layout-space-loose)] flex-wrap">
              {/* @anatomy-exempt-next  @layout-space-magic-ok: 圖例 頭像 / 圖示 ↔ 名稱 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2">
                <Avatar src={demoPersonPhoto('Ada Chen', 48)} alt={ada.name} size={24} hoverCard={samplePersonCard(ada)} />
                <SpecLabel>人員</SpecLabel>
              </div>
              {/* @layout-space-magic-ok: 圖例 頭像 / 圖示 ↔ 名稱 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2">
                <Home size={16} />
                <SpecLabel>首頁(概念)</SpecLabel>
              </div>
              {/* @anatomy-exempt-next  @layout-space-magic-ok: 圖例 頭像 / 圖示 ↔ 名稱 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2">
                <Avatar alt="ABC Corp" size={24} shape="square" color="purple" />
                <SpecLabel>組織</SpecLabel>
              </div>
              {/* @layout-space-magic-ok: 圖例 頭像 / 圖示 ↔ 名稱 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2">
                <Bell size={16} />
                <SpecLabel>通知(動作)</SpecLabel>
              </div>
            </div>
          </div>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const FallbackRule: Story = {
  name: '後備順序',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="姓名首字相同時，保留完整姓名"
        note={<>圖片載入失敗時，Avatar 優先顯示指定的圖示。沒有圖示才會取 <code>alt</code> 的第一個字，英文字母轉為大寫。</>}
      >
        {/* 同樣以 A 開頭的兩人都沒有照片時，需要旁邊的姓名才能分辨。 */}
        <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
          <Avatar alt={ada.name} size={40} src={demoPersonPhoto('Ada Chen', 80)} hoverCard={samplePersonCard(ada)} />
          <Avatar alt={ada.name} size={40} hoverCard={samplePersonCard({ ...ada, avatarSrc: undefined })} />
          <Avatar alt={alice.name} size={40} hoverCard={samplePersonCard({ ...alice, avatarSrc: undefined })} />
        </div>
        <ExampleCaption>左邊是 Ada Chen 的照片。沒有照片時，Ada Chen 和 Alice Chen 都只顯示 A。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const WithBadgeOverlayRule: Story = {
  name: '頭像疊加層:在線小點 / 計數徽章',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="右下角顯示人員狀態"
        note={<>用 <code>status</code> 標記是否方便聯絡，並在 <code>alt</code> 的姓名後寫入狀態，讓螢幕閱讀器也能讀到。</>}
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar src={ada.avatarSrc} alt={`${ada.name}(線上)`} size={40} status={ada.status} hoverCard={samplePersonCard(ada)} />
          <Avatar src={dave.avatarSrc} alt={`${dave.name}(忙碌)`} size={40} status={dave.status} hoverCard={samplePersonCard(dave)} />
          <Avatar src={alex.avatarSrc} alt={`${alex.name}(請勿打擾)`} size={40} status="do-not-disturb" hoverCard={samplePersonCard({ ...alex, status: 'do-not-disturb' })} />
          <Avatar src={ben.avatarSrc} alt={`${ben.name}(離開)`} size={40} status={ben.status} hoverCard={samplePersonCard(ben)} />
          <Avatar src={bella.avatarSrc} alt={`${bella.name}(離線)`} size={40} status={bella.status} hoverCard={samplePersonCard(bella)} />
        </div>
        <ExampleCaption>依序為線上、忙碌、請勿打擾、離開和離線。忙碌是實心圓，請勿打擾多一道白線。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="右上角顯示未讀數"
        note={<>把對話的未讀數傳給 <code>badgeCount</code>。超過 99 則時顯示 99+。</>}
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar src={ada.avatarSrc} alt={ada.name} size={40} badgeCount={3} hoverCard={samplePersonCard(ada)} />
          <Avatar src={ben.avatarSrc} alt={ben.name} size={40} badgeCount={128} hoverCard={samplePersonCard(ben)} />
        </div>
      </TutorialRule>

      <TutorialRule
        title="同一段對話可以同時顯示兩種資訊"
        note="Ada 在線，對話還有 3 則未讀。兩者分佔不同角落，避免把新訊息誤認為在線狀態。"
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar src={ada.avatarSrc} alt={`${ada.name}(線上)`} size={40} status={ada.status} badgeCount={3} hoverCard={samplePersonCard(ada)} />
          <Avatar src={alex.avatarSrc} alt={`${alex.name}(忙碌)`} size={40} status={alex.status} badgeCount={12} hoverCard={samplePersonCard(alex)} />
          <Avatar src={ben.avatarSrc} alt={`${ben.name}(離開)`} size={40} status={ben.status} badgeCount={128} hoverCard={samplePersonCard(ben)} />
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const HoverCardIntegrationRule: Story = {
  name: 'Avatar + ProfileCard 整合',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="人員頭像附上名片"
        note={<>將 ProfileCard 傳給 <code>hoverCard</code>。滑過頭像或按 Tab 聚焦，即可查看聯絡方式和狀態。</>}
      >
        <Avatar src={ada.avatarSrc} alt={ada.name} size={40} hoverCard={samplePersonCard(ada)} />
      </TutorialRule>
      {/* 2026-10-28 拿掉「❌ 關鍵資訊只靠 hover 顯示(觸控裝置看不到)」這則(D3 甲「D3照你建議」):這條規則只留在 HoverCard,
          理由照 F8 甲換成桌機事實 */}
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

export const PresenceDotPlacementRule: Story = {
  name: '在線狀態點:放在哪,大小就照哪裡',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="頭像上的狀態點隨頭像縮放"
        note={<>設定 Avatar 的 <code>status</code> 即可。狀態點直徑為頭像的 28%，最小 8 px，最大 28 px。</>}
      >
        <div className="flex items-end gap-[var(--layout-space-loose)]">
          {[24, 32, 48, 64, 96].map((size) => (
            <Avatar key={size} src={ada.avatarSrc} alt={`${ada.name}(線上)`} size={size} status="online" hoverCard={samplePersonCard(ada)} />
          ))}
        </div>
        <ExampleCaption>頭像由 24 px 增至 96 px，狀態點依序為 8、9、13、18、27 px。</ExampleCaption>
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
