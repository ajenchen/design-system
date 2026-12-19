// @principles-rationale: UsageGuidance merges WhenToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Settings, Bell, Home, FaceSlightlySmiling, CircleUser } from 'lucide-react'
import { Avatar } from './avatar'
import { PresenceDot } from './avatar-presence-dot'
import { MenuItem, MenuGroup } from '@/design-system/components/Menu/menu-item'
import { SAMPLE_PEOPLE, samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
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
const { ada, alice, alex, ben, bella, dave } = SAMPLE_PEOPLE

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <div className="max-w-prose">
          <p>Avatar 代表「誰」——人、團隊、組織、專案的視覺身份。適合的真實業務場景(點擊跳轉「展示」頁範例):</p>
          <TutorialList>
            <li>留言者、指派者、團隊成員列表的人員識別;workspace / 組織 / App 的身份標識 —— 見 <StoryLink kind="Design System/Components/Avatar/展示" name="四模式">四模式</StoryLink></li>
            <li>成員沒上傳照片、或頭像圖片載入失敗時,以名字首字 + 色彩維持可辨識 —— 見 <StoryLink kind="Design System/Components/Avatar/展示" name="備援顯示">備援顯示</StoryLink></li>
            <li>通訊錄、成員選單、chat 列表等列表項目的主視覺 prefix —— 見 <StoryLink kind="Design System/Components/Avatar/展示" name="情境用例">情境用例</StoryLink></li>
          </TutorialList>
        </div>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 代表抽象概念:用 Lucide Icon"
          note="「設定」「通知」「首頁」這類功能 / 動作 / 概念不是「誰」,是「做什麼」。Icon 更適合——Avatar 用在這裡會讓使用者以為是某個人的頭像"
        >
          <div className="border border-divider rounded-md bg-surface">
            <MenuGroup aria-label="Avatar 誤用範例">
              {/* 真實誤用:把功能名「設定」直接當 avatar 的 alt,fallback 渲染首字「設」的色塊,看起來像某個成員或群組 */}
              {/* @story-counter-example: 反例本身 —— 功能名當成頭像(avatar.spec.md:39「Avatar 代表實體身份，icon 代表動作 / 概念」) */}
              <MenuItem role="presentation" avatar={{ alt: '設定' }}>設定</MenuItem>
            </MenuGroup>
          </div>
          <ExampleCaption warn>↑ ❌ 「設定」是功能不是「誰」,套 Avatar 後 fallback 渲染首字「設」的色塊,使用者誤以為是某位成員或群組。功能導覽應用 Lucide icon</ExampleCaption>
          <div className="border border-divider rounded-md bg-surface">
            <MenuGroup aria-label="功能圖示正確用法">
              <MenuItem role="presentation" startIcon={Settings}>設定</MenuItem>
            </MenuGroup>
          </div>
          <ExampleCaption>↑ ✅ 功能 / 動作 / 概念用 Lucide icon,語義清楚不會誤認身份</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ src 壞掉又沒 name → 空 avatar(不可辨識)"
          note="Avatar 的核心是識別身份,沒 name 又沒 src 等於失去意義。必須至少有 name"
        >
          {/* @story-counter-example: 反例本身 —— 沒有名字的頭像(avatar.spec.md「空值 / 驗證 / 邊界」段:「alt 必傳 canonical」),沒有人可以接名片 */}
          <Avatar alt="" size={40} src="https://invalid-url.example/fail.jpg" />
          <ExampleCaption warn>↑ 空 avatar → 使用者不知道是誰</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="Avatar 代表身份,Icon 代表概念"
          note="判斷法:「這代表『誰』還是『做什麼』?」誰 / 什麼實體 → Avatar;做什麼 / 某個概念 → Icon"
        >
          {/* 選單 → 解讀它的圖例 = labeling(tight);兩者成一組,與 Rule 內其他範例並列(loose 由 Rule 擁有) */}
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <div className="border border-divider rounded-md bg-surface">
              <MenuGroup aria-label="身份與功能圖示對照">
                {/* 人員 → 真實人像;團隊 / 組織 → 首字 + 色彩(非人臉;首字標記讓團隊 / 組織一眼可辨,又不會被誤認成某個人)*/}
                <MenuItem role="presentation" avatar={{ src: demoPersonPhoto('Ada Chen', 48), alt: ada.name, hoverCard: samplePersonCard(ada) }}>Ada Chen 的留言</MenuItem>
                {/* @example-basis: 團隊是實體,不接人員名片(avatar.spec.md:78「不代表人員」) */}
                <MenuItem role="presentation" avatar={{ alt: 'Engineering Team', color: 'blue' }}>Engineering Team 專案</MenuItem>
              </MenuGroup>
            </div>
            {/* 視覺圖例(legend),非 list item;四個並列圖例 → loose */}
            <div className="flex items-center gap-[var(--layout-space-loose)] flex-wrap">
              {/* @anatomy-exempt-next  @layout-space-magic-ok: 圖例 頭像 / 圖示 ↔ 名稱 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2">
                <Avatar src={demoPersonPhoto('Ada Chen', 48)} alt={ada.name} size={24} hoverCard={samplePersonCard(ada)} />
                <span className="text-footnote text-fg-muted">人員</span>
              </div>
              {/* @layout-space-magic-ok: 圖例 頭像 / 圖示 ↔ 名稱 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2">
                <Home size={16} />
                <span className="text-footnote text-fg-muted">首頁(概念)</span>
              </div>
              {/* @anatomy-exempt-next  @layout-space-magic-ok: 圖例 頭像 / 圖示 ↔ 名稱 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2">
                <Avatar alt="ABC Corp" size={24} color="purple" />
                <span className="text-footnote text-fg-muted">組織</span>
              </div>
              {/* @layout-space-magic-ok: 圖例 頭像 / 圖示 ↔ 名稱 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2">
                <Bell size={16} />
                <span className="text-footnote text-fg-muted">通知(動作)</span>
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
        title="有 src → 顯示圖片;沒有 src / 圖片載入失敗 → 顯示 initials"
        note={<>Fallback 用 <code>alt</code> 取首字母(一律取第一個字元並轉大寫,不分中英)。背景色由 <code>color</code> prop 決定</>}
      >
        {/* 刻意示範 initials fallback:後三顆**必須**無 src(fallback 順序示範,
            2026-07-08 demo 人像真實化 sweep 豁免保留) */}
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar alt={ada.name} size={40} src={demoPersonPhoto('Ada Chen', 80)} hoverCard={samplePersonCard(ada)} />
          <Avatar alt={ada.name} size={40} hoverCard={samplePersonCard({ ...ada, avatarSrc: undefined })} />
          <Avatar alt={alice.name} size={40} hoverCard={samplePersonCard({ ...alice, avatarSrc: undefined })} />
          <Avatar alt="ABC Corp" size={40} color="blue" />
        </div>
        <ExampleCaption>↑ 依序:有圖 / 無 src 取首字母 / 英文取首字母 / 組織首字 + 色彩</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const WithBadgeOverlayRule: Story = {
  name: '頭像疊加層:在線小點 / 計數徽章',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="Avatar 右下角 status dot — presence(線上 / 忙碌 / 請勿打擾 / 離開 / 離線)"
        note={<>用 Avatar 的 <code>status</code> prop(不是手刻 <code>&lt;Badge dot&gt;</code>)—— 五種狀態各一個形狀(綠底白勾 / 實心 / 忙碌的顏色加一條白橫槓 / 黃底深色時鐘 / 灰色空心圈加叉),看不出顏色也分得出來;顏色走 presence semantic token(<code>--status-online</code> 等,獨立於 success / error / warning),位置固定 avatar 右下角,尺寸程式化 28%</>}
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar src={ada.avatarSrc} alt={`${ada.name}(線上)`} size={40} status={ada.status} hoverCard={samplePersonCard(ada)} />
          <Avatar src={dave.avatarSrc} alt={`${dave.name}(忙碌)`} size={40} status={dave.status} hoverCard={samplePersonCard(dave)} />
          <Avatar src={alex.avatarSrc} alt={`${alex.name}(請勿打擾)`} size={40} status="do-not-disturb" hoverCard={samplePersonCard({ ...alex, status: 'do-not-disturb' })} />
          <Avatar src={ben.avatarSrc} alt={`${ben.name}(離開)`} size={40} status={ben.status} hoverCard={samplePersonCard(ben)} />
          <Avatar src={bella.avatarSrc} alt={`${bella.name}(離線)`} size={40} status={bella.status} hoverCard={samplePersonCard(bella)} />
        </div>
        <ExampleCaption>↑ Ada 線上 / Dave 客戶會議中(忙碌)/ Alex 專心處理上線問題(請勿打擾)/ Ben 午休(離開)/ Bella 已下班(離線)── 狀態點本身不另發語音標籤,在線狀態整合進頭像的 alt 文字(例 alt="Ada Chen(線上)"),避免一長串成員名單同時朗讀造成讀屏洪水</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="Avatar 右上角 count badge — 未讀訊息(chat / messenger 場景)"
        note={<>用 Avatar 的 <code>badgeCount</code> prop(不是手刻 <code>&lt;Badge count&gt;</code>)—— 內部消費 DS Badge critical variant,與頭像之間的縫從圓上挖出來(不畫外圈),max=99 自動處理 99+</>}
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar src={ada.avatarSrc} alt={ada.name} size={40} badgeCount={3} hoverCard={samplePersonCard(ada)} />
          <Avatar src={alex.avatarSrc} alt={alex.name} size={40} badgeCount={12} hoverCard={samplePersonCard(alex)} />
          <Avatar src={ben.avatarSrc} alt={ben.name} size={40} badgeCount={128} hoverCard={samplePersonCard(ben)} />
        </div>
        <ExampleCaption>↑ count 3 / 12 / 128(超過 99 顯示 "99+")</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="✅ status(右下 presence)+ badgeCount(右上 count)可並存"
        note="兩者是不同角、不同語義的 slot(presence=這個人的線上狀態,右下;count=此對話未讀量,右上),與 Badge 的「Avatar 可疊狀態點 + 計數」一致——「這個人在不在線」與「這段對話有幾則未讀」是要分開掃視的兩個訊號。signal crowding 只禁「同一角疊兩個同類 indicator」(如右上同時 count + dot),不禁不同角不同語義的兩個訊號"
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar src={ada.avatarSrc} alt={`${ada.name}(線上)`} size={40} status={ada.status} badgeCount={3} hoverCard={samplePersonCard(ada)} />
          <Avatar src={alex.avatarSrc} alt={`${alex.name}(忙碌)`} size={40} status={alex.status} hoverCard={samplePersonCard(alex)} />
          <Avatar src={ben.avatarSrc} alt={ben.name} size={40} badgeCount={12} hoverCard={samplePersonCard(ben)} />
        </div>
        <ExampleCaption>↑ Ada 同時 presence(右下)+ count(右上)並存;Alex 只 presence;Ben 只 count</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const HoverCardIntegrationRule: Story = {
  name: 'Avatar + ProfileCard 整合',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="人員 Avatar 的 hover 預覽必須用 ProfileCard"
        note="ProfileCard 是 DS 設計準則 人員 hover 內容元件(avatar + name + subtitle + actions + status + fields 統一佈局)。Avatar 的 hoverCard prop 接 ProfileCard,不可手刻 JSX — 手刻會漂移出 ProfileCard 對齊 / 間距 / status token 規則"
      >
        <Avatar src={ada.avatarSrc} alt={ada.name} size={40} hoverCard={samplePersonCard(ada)} />
        <ExampleCaption>↑ hover avatar 彈出 ProfileCard(action 列:傳訊息 + 語音通話 設計準則)</ExampleCaption>
      </TutorialRule>
      {/* 2026-10-28 拿掉「❌ 關鍵資訊只靠 hover 顯示(觸控裝置看不到)」這則(D3 甲「D3照你建議」):這條規則只留在 HoverCard,
          理由照 F8 甲換成桌機事實 */}
    </TutorialPage>
  ),
}

// ── 在線狀態點的大小跟著位置(BL-426,user 2026-12-19「共用零件 可以」;avatar.spec.md「PresenceDot(公開零件)」)──
// 頭像上:Avatar `status`,點 = 頭像 × 0.28 夾 8–16。字前面那一格:PresenceDot,點 = 圖示格 − 2(一般選單 14、大選單 18),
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
        title="頭像右下角 — 用 Avatar 的 status,點 = 頭像 × 0.28(8–16)"
        note={<>點跟著頭像走:小頭像不被點蓋住臉、大頭像的點不會大到搶戲。不要在頭像上另外疊 <code>PresenceDot</code> —— 頭像上一律用 <code>status</code></>}
      >
        <div className="flex items-end gap-[var(--layout-space-loose)]">
          {[24, 32, 48, 64].map((size) => (
            <Avatar key={size} src={ada.avatarSrc} alt={`${ada.name}(線上)`} size={size} status="online" hoverCard={samplePersonCard(ada)} />
          ))}
        </div>
        <ExampleCaption>↑ 24 / 32 / 48 / 64 的頭像,點 8 / 9 / 13 / 16</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="字前面那一格 — 用 PresenceDot,點 = 圖示格 − 2(一般選單 14、大選單 18)"
        note={<>點跟同一欄的圓形圖示一樣大,外框就是圖示格,所以有點的列與有圖示的列字的起點對齊。點本身不念,狀態一定寫成旁邊的字。選單項放 <code>startContent</code>;在 DropdownMenu 裡不用傳 <code>size</code>(跟著選單),單獨用 MenuItem 時照它的 <code>size</code> 傳</>}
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
        <ExampleCaption>↑ 左:一般選單(16 的圖示格,點 14)/ 右:大選單(20 的圖示格,點 18)。點跟「設定狀態訊息」「個人檔案」的圓形圖示同一欄、外緣同大;名片的狀態列也是這一格(跟一般選單同大,點 14)</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
