// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @overlay-open-skip: 本檔絕大多數 story 直接 render ProfileCard(內容不藏在浮層,snapshot 可見);
//   唯一 HoverCard demo 只示範「hover 整合」消費方式,open-state 內容已由同檔直接 render 的
//   stories 完整快照,forced defaultOpen 反而讓浮層蓋住旁邊的說明。
// @anatomy-rationale:
//   SizeMatrix N/A — ProfileCard 是固定寬度(320px)hover content template,
//     不提供 size prop;所有尺寸 token 已於 Overview「Layout Token」段列出
//     (avatar 64px / padding / gap)。ProfileCard 只有一種結構(spec「取消「精簡版」變體」),
//     SectionMatrix 只畫那一種完整結構。
import type { ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProfileCard, ProfileCardDefaultActions } from './profile-card'
import { PresenceDot } from '@/design-system/components/Avatar/avatar-presence-dot'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { SAMPLE_PEOPLE, demoPersonActions, samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { HOVER_CARD_SURFACE_CLASS } from '@/design-system/components/HoverCard/hover-card'
import { cn } from '@/lib/utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

// 範例人員一律讀共用名錄(stories-helpers/scene/person-card.tsx):同一個人在全 DS 範例同一組部門 / ID / 員工編號
// (2026-10-28 前本頁的 Ada Chen 是 EMP-2101,HoverCard 頁是 ADACHEN / 1048217)
const ada = SAMPLE_PEOPLE.ada

/**
 * 本頁每張卡都放在真的浮層外殼裡看 = 滑過頭像看到的那一張:外殼 = hover-card.tsx `HOVER_CARD_SURFACE_CLASS`(Avatar hoverCard 內建同一份;
 * 底色 / 字色 / 邊框 / 圓角 / elevation-200,不含內距),外殼與卡片之間不另加內距或框。`overflow-hidden` = HoverCardContent 自己的圓角裁切、
 * `w-fit` = 寬度由 ProfileCard 決定(固定 320);靜態示意,不 Portal、不定位。
 * 2026-11-29 前卡片包在 `border rounded-md p-4`(元件總覽)/ 虛線框 + 內距(其餘)裡,user 在審核頁(逐字):
 * 「我知道這個元件沒有問題，但是這個範例把這個元件的內容另外包在一個有內距又有邊框的卡片裡面在視覺上會很容易讓人誤會會不會 profile card的內距是否就是長這樣？但我知道不是」
 * (profile-card.spec.md「禁止事項」:它不是獨立卡片,缺浮層外殼)。
 */
function InHoverCardShell({ children }: { children: ReactNode }) {
  return <div className={cn(HOVER_CARD_SURFACE_CLASS, 'w-fit overflow-hidden')}>{children}</div>
}

type InspectorArgs = {
  name: string
  subtitle: string
  status: 'none' | 'online' | 'busy' | 'do-not-disturb' | 'away' | 'offline'
  withStatusMessage: boolean
  withActions: boolean
  withFields: boolean
  withViewMore: boolean
}

const meta: Meta = {
  title: 'Design System/Components/ProfileCard/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj
type InspectorStory = StoryObj<InspectorArgs>

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview — anatomy + structure + props + layout tokens
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>名片結構</H3>
        <Desc>卡寬固定為 320px。姓名、聯絡按鈕與底部的「查看更多」保持可見，中間的狀態和資訊欄位可捲動。</Desc>
        <InHoverCardShell>
          {samplePersonCard(ada)}
        </InHoverCardShell>
      </div>

      <div>
        <H3>區段與顯示條件</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>區段</Th><Th>內容</Th><Th>觸發條件</Th><Th>分隔</Th></tr></thead>
            <tbody>
              <tr><Td>個人資料</Td><Td>64px 頭像、姓名與副標</Td><Td>永遠顯示</Td><Td>—</Td></tr>
              <tr><Td>聯絡按鈕</Td><Td>傳訊息、語音通話</Td><Td mono>actions 有值</Td><Td>無</Td></tr>
              <tr><Td>狀態</Td><Td>狀態標籤 + 可選 statusMessage</Td><Td mono>status 有值</Td><Td mono>border-t border-divider</Td></tr>
              <tr><Td>資訊欄位</Td><Td>DescriptionList cols=2</Td><Td>固定顯示，缺值填「-」</Td><Td mono>border-t border-divider</Td></tr>
              <tr><Td>查看更多</Td><Td>滿寬的連結按鈕</Td><Td mono>onViewMore 有值</Td><Td mono>border-t border-divider</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['name', 'string', '必填', '姓名'],
                ['subtitle', 'string', '—', '職稱 / 位置 / 描述'],
                ['avatar', 'AvatarData', '—', 'alt 必填。未傳 avatar 時取 name。尺寸和狀態由名片決定，不再開啟另一張名片'],
                ['status', "'online' | 'busy' | 'do-not-disturb' | 'away' | 'offline'", '—', '同時更新頭像狀態點和狀態區'],
                ['statusMessage', 'ReactNode', '—', '狀態說明，過長時可捲動'],
                ['actions', 'ReactNode', '—', '聯絡按鈕，預設兩個 sm 按鈕等寬排列'],
                ['fields', '{ label: string; value: ReactNode }[]', '—', '在預設欄位後追加信箱、電話等資料'],
                ['defaultFieldValues', "Partial<Record<'id' | 'employeeNumber', ReactNode>>", '—', '填入 ID 與員工編號，避免在 fields 重複傳入同名欄位'],
                ['onViewMore', '() => void', '—', '按「查看更多」時執行'],
                ['viewMoreLabel', 'string', "'查看更多'", '查看更多按鈕文字'],
                ['labels', "Partial<ProfileCardLabels>(status 可只給部分)", '線上 / 忙碌 / 請勿打擾 / 離開 / 離線、狀態訊息、ID / 員工編號', '覆寫狀態和欄名，聯絡按鈕文案另由 ProfileCardDefaultActions.labels 指定'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>Layout Token</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>位置</Th><Th>Token / Value</Th></tr></thead>
            <tbody>
              <tr><Td>Card 寬度</Td><Td mono>w-[320px]</Td></tr>
              <tr><Td>Profile header padding</Td><Td mono>px-4 py-3</Td></tr>
              <tr><Td>Profile avatar / text gap</Td><Td mono>gap-3</Td></tr>
              <tr><Td>Avatar 大小</Td><Td mono>AVATAR_SIZE = 64px</Td></tr>
              <tr><Td>Actions padding</Td><Td mono>px-4 pb-3 + gap-2</Td></tr>
              <tr><Td>Status / Info padding</Td><Td mono>px-4 py-3</Td></tr>
              <tr><Td>View more padding</Td><Td mono>px-4 py-3</Td></tr>
              <tr><Td>Section 分隔</Td><Td mono>border-t border-divider</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. Inspector — interactive Storybook Controls inspector
   ═══════════════════════════════════════════════════════════════════════════ */

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story: '在 Controls 切換狀態或欄位，檢查各區段的顯示條件。',
      },
    },
  },
  args: {
    name: ada.name,
    subtitle: ada.subtitle,
    status: ada.status,
    withStatusMessage: true,
    withActions: true,
    withFields: true,
    withViewMore: true,
  },
  argTypes: {
    name: { control: 'text', description: '姓名' },
    subtitle: { control: 'text', description: '職稱 / 描述' },
    status: {
      control: 'select',
      options: ['none', 'online', 'busy', 'do-not-disturb', 'away', 'offline'],
      description: '頭像狀態點與狀態區。選 none 模擬載入中',
    },
    withStatusMessage: { control: 'boolean', description: '是否提供狀態訊息（需搭配 status）' },
    withActions: { control: 'boolean', description: '是否顯示「傳訊息 + 語音通話」預設動作列' },
    withFields: { control: 'boolean', description: '是否在 ID 和員工編號後追加信箱、時區' },
    withViewMore: { control: 'boolean', description: '是否顯示「查看更多」' },
  },
  render: (args) => {
    const status = args.status === 'none' ? undefined : args.status
    const { onChat, onCall, onViewProfile } = demoPersonActions(args.name)
    return (
      <InHoverCardShell>
        <ProfileCard
          name={args.name}
          subtitle={args.subtitle}
          status={status}
          avatar={{ src: ada.avatarSrc, alt: args.name }}
          statusMessage={args.withStatusMessage && status ? ada.statusMessage : undefined}
          actions={args.withActions ? <ProfileCardDefaultActions onChat={onChat} onCall={onCall} /> : undefined}
          fields={
            args.withFields
              ? [
                  { label: 'Email', value: 'ada.chen@example.com' },
                  { label: '時區', value: 'UTC+8' },
                ]
              : undefined
          }
          defaultFieldValues={{ id: ada.id, employeeNumber: ada.employeeNumber }}
          onViewMore={args.withViewMore ? onViewProfile : undefined}
        />
      </InHoverCardShell>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. SectionMatrix — ProfileCard 只有一種結構:五個區段每張卡都有
   ═══════════════════════════════════════════════════════════════════════════ */

// 2026-10-28 前這裡是「最小 → 完整」五張逐步加區段的卡(稽核 H06):規格已取消「精簡版」變體、
// 人員資料預設展示一致(spec「取消「精簡版」變體」「DS-wide PersonData 預設展示一致 canonical」;登記簿 B22
// 「所有地方的namecard預設都是秀一樣的資訊的」),所以只畫那一種完整結構。唯一會暫時少一塊的情況
// (狀態還沒讀到)放在「狀態行為」。
export const SectionMatrix: Story = {
  name: '完整結構',
  render: () => (
    <div>
      <H3>核對同一人的資料</H3>
      <Desc>副標依序列出部門、ID 和員工編號。後兩項應與下方欄位一致，頭像的狀態點也應和狀態標籤相符。</Desc>
      <InHoverCardShell>
        {samplePersonCard(ada)}
      </InHoverCardShell>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. ColorMatrix — 4 status × avatar dot + bg color mapping
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>聯絡狀態</H3>
        <Desc>頭像和狀態標籤共用同一組形狀與顏色。忙碌與請勿打擾同色，靠白色橫槓區分。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>status</Th><Th>顯示文字</Th><Th>形狀</Th><Th>狀態點</Th><Th>語意</Th></tr></thead>
            <tbody>
              <tr><Td mono>online</Td><Td>線上</Td><Td><PresenceDot status="online" size="md" /></Td><Td><TokenCell token="--status-online" /></Td><Td>正常可聯絡</Td></tr>
              <tr><Td mono>busy</Td><Td>忙碌</Td><Td><PresenceDot status="busy" size="md" /></Td><Td><TokenCell token="--status-busy" /></Td><Td>會議或通話中，可留言</Td></tr>
              <tr><Td mono>do-not-disturb</Td><Td>請勿打擾</Td><Td><PresenceDot status="do-not-disturb" size="md" /></Td><Td><TokenCell token="--status-busy" /></Td><Td>專注中，請勿打擾</Td></tr>
              <tr><Td mono>away</Td><Td>離開</Td><Td><PresenceDot status="away" size="md" /></Td><Td><TokenCell token="--status-away" /></Td><Td>暫時離開</Td></tr>
              <tr><Td mono>offline</Td><Td>離線</Td><Td><PresenceDot status="offline" size="md" /></Td><Td><TokenCell token="--status-offline" /></Td><Td>離線</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>文字與標籤</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>區域</Th><Th>Token / Class</Th><Th>色彩</Th></tr></thead>
            <tbody>
              <tr><Td>Name</Td><Td mono>text-body-lg font-medium</Td><Td><TokenCell token="--foreground" /></Td></tr>
              <tr><Td>Subtitle</Td><Td mono>text-body</Td><Td><TokenCell token="--fg-secondary" /></Td></tr>
              <tr><Td>狀態底色</Td><Td mono>bg-muted</Td><Td><TokenCell token="--muted" /></Td></tr>
              <tr><Td>狀態文字</Td><Td mono>text-body</Td><Td><TokenCell token="--foreground" /></Td></tr>
              <tr><Td>Info label</Td><Td mono>text-body(via DescriptionList)</Td><Td><TokenCell token="--fg-secondary" /></Td></tr>
              <tr><Td>Info value</Td><Td mono>text-body(via DescriptionList)</Td><Td><TokenCell token="--foreground" /></Td></tr>
              <tr><Td>查看更多</Td><Td mono>Button variant=link size=sm</Td><Td><TokenCell token="--primary" /></Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. HoverCardIntegration — 標準用法範例
   ═══════════════════════════════════════════════════════════════════════════ */

export const HoverCardIntegration: Story = {
  name: 'HoverCard 整合（觸發行為）',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>從頭像開啟名片</H3>
        <Desc>把名片傳給 Avatar 的 <code>hoverCard</code>。滑過或按 Tab 聚焦，確認名片和頭像的狀態一致。</Desc>
        <div className="border border-border rounded-md p-6 flex items-center gap-8">
          {/* 2026-10-28 前這裡手組 HoverCard + 可聚焦 span + ProfileCard(稽核 M078):Avatar hoverCard 已內建同一組
              (可聚焦、外殼、延遲),手組一份就多一個會漂的地方;名片內容走全 DS 同一支建構器 */}
          {/* alt 帶狀態字:狀態點本身 aria-hidden,狀態由 alt 念出(avatar.spec.md「A11y 預設」Status dot SR 處理) */}
          {([[SAMPLE_PEOPLE.ada, '線上'], [SAMPLE_PEOPLE.alice, '離開'], [SAMPLE_PEOPLE.bob, '忙碌']] as const).map(([p, label]) => (
            <Avatar key={p.id} src={p.avatarSrc} alt={`${p.name}(${label})`} size={40} status={p.status} hoverCard={samplePersonCard(p)} />
          ))}
        </div>
      </div>

      <div>
        <H3>互動分工</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>行為</Th><Th>負責元件</Th></tr></thead>
            <tbody>
              <tr><Td>開啟與關閉延遲</Td><Td mono>HoverCard(openDelay / closeDelay)</Td></tr>
              <tr><Td>浮層定位(align / side / sideOffset)</Td><Td mono>HoverCardContent</Td></tr>
              <tr><Td>淡入淡出與縮放</Td><Td mono>HoverCardContent</Td></tr>
              <tr><Td>五個區段的排版</Td><Td mono>ProfileCard</Td></tr>
              <tr><Td>固定 320px 寬</Td><Td mono>ProfileCard</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. StateBehavior — edge cases (empty, overflow, multiline)
   ═══════════════════════════════════════════════════════════════════════════ */

const loadingActions = demoPersonActions(ada.name)

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>長姓名換行</H3>
        <Desc>文字欄最小高度等於頭像高度。單行文字垂直置中，多行文字撐高標頭，頭像維持 64px。</Desc>
        <InHoverCardShell>
          <ProfileCard
            name="Alexander Benjamin Christopher Davidson-Williams III"
            subtitle="Senior Staff Principal Engineer"
            avatar={{ src: demoPersonPhoto('Alexander Benjamin Christopher Davidson-Williams III', 128), alt: 'Alexander Benjamin Christopher Davidson-Williams III' }}
          />
        </InHoverCardShell>
      </div>

      <div>
        <H3>長訊息可捲動</H3>
        <Desc>狀態訊息不截斷。捲動中間區域時，姓名和底部動作維持在原位。</Desc>
        <InHoverCardShell>
          <ProfileCard
            name={ada.name}
            subtitle={ada.subtitle}
            defaultFieldValues={{ id: ada.id, employeeNumber: ada.employeeNumber }}
            actions={<ProfileCardDefaultActions onChat={loadingActions.onChat} onCall={loadingActions.onCall} />}
            onViewMore={loadingActions.onViewProfile}
            avatar={{ src: ada.avatarSrc, alt: ada.name }}
            status="busy"
            statusMessage="本週在台北參加客戶工作坊，白天無法即時回覆訊息。付款服務若有異常，請先聯絡 Alice Chen，其他問題我會在每天下午五點後依序回覆。"
          />
        </InHoverCardShell>
      </div>

      <div>
        <H3>狀態載入中</H3>
        <Desc>未取得 status 前先隱藏整個狀態區，其他區段照常顯示。</Desc>
        {/* 2026-10-28 前這則是「無 status、只有 actions」+ 自訂「傳訊 / 加入團隊」(稽核 H06):規格說 status 沒值只會是載入空檔,
            動作一律用預設的傳訊息 + 語音通話(spec「Status section v12 conditional rule」「Action 行」) */}
        <InHoverCardShell>
          <ProfileCard
            name={ada.name}
            subtitle={ada.subtitle}
            avatar={{ src: ada.avatarSrc, alt: ada.name }}
            actions={<ProfileCardDefaultActions onChat={loadingActions.onChat} onCall={loadingActions.onCall} />}
            defaultFieldValues={{ id: ada.id, employeeNumber: ada.employeeNumber }}
            onViewMore={loadingActions.onViewProfile}
          />
        </InHoverCardShell>
      </div>

      <div>
        <H3>預設欄位缺值</H3>
        <Desc>未傳 defaultFieldValues 時，ID 與員工編號仍保留欄名，值顯示半形「-」。</Desc>
        <InHoverCardShell>
          <ProfileCard name="Bob Chen" subtitle="Guest User" status="offline" fields={[]} />
        </InHoverCardShell>
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      {/* 原本一整段 whitespace-pre-line 字串(開頭「詳 profile-card.spec.md」是內部檔名、清單是 markdown 字、還夾一段改名紀錄)→ 改成真的清單 */}
      <ul className="list-disc pl-5">
        <li>滑過頭像或按 Tab 聚焦就會展開名片。移開滑鼠、移走焦點或按 Esc 可關閉。</li>
        <li>焦點留在頭像。浮層內的按鈕設為 <code>tabindex="-1"</code>，若需鍵盤操作，改用 Popover 或 Dialog。</li>
        <li>預覽名片時無須主動播報，省略 <code>aria-live</code></li>
        <li>資訊欄位用 DescriptionList(<code>{'<dl> / <dt> / <dd>'}</code>),讀屏器讀成「欄名、值」</li>
        <li>只有圖示的動作鈕必帶讀屏名稱(例:「傳訊息給 Ada Chen」)</li>
        <li>狀態以形狀及文字輔助辨識，對比應符合 WCAG AA。</li>
      </ul>
    </div>
  ),
}
