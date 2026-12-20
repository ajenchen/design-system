// @story-baseline: packages/design-system/src/components/AppShell/_demo-helpers.tsx#GlobalHeader
// (WorkspaceBrand + AccountMenu archetype;_demo-helpers 依 naming-conventions 只供同資料夾消費,
//  故本檔照 M23(d) 抄 production baseline 結構 + cite,不 cross-folder import demo helper)
import * as React from 'react'
import { fn } from 'storybook/test'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AccountMenu } from './account-menu'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'

const meta: Meta = {
  title: 'Design System/Components/AccountMenu/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '在全域標頭放置登入者的頭像，點開即可查看個人資料、調整設定或登出。查看同事資料請用 ProfileCard。' } },
  },
}
export default meta

// 選單在 Storybook 記錄操作，不執行實際帳號變更。
const accountActions = {
  onViewProfile: fn().mockName('查看個人資料'),
  onOpenSettings: fn().mockName('開啟設定'),
  onSignOut: fn().mockName('登出'),
}

// 示範資料對齊 AppShell demo baseline(Alan Chen / EMP-1001,真實業務場景)
const DEMO_USER = {
  name: 'Alan Chen',
  avatar: { src: demoPersonPhoto('Alan Chen', 48), color: 'blue' as const },
}

// ── 全域標頭帳號入口(primary-header globalHeader 右側 canonical 位置)──
// 結構抄 _demo-helpers.tsx GlobalHeader archetype:ChromeHeader(top-level chrome 自畫 bg-surface,
// header-canonical.spec.md 規則 6)+ brand 左(raw <Avatar size={24}> per 4.5 canonical)+ flex-1
// + AccountMenu 右。放置 SSOT → app-shell.spec.md「帳號入口(Account entry)放置 SSOT」。
// 兩則(一般 / 帶在線狀態)只差 user,共用這一份標頭
function GlobalHeaderWithAccount({ user }: { user: React.ComponentProps<typeof AccountMenu>['user'] }) {
  return (
    <ChromeHeader className="bg-surface">
      {/* 品牌 Avatar ↔ 工作區名稱 8px = 同一個行內標記(圖示 + 名稱)內部的間距:inline-flex 行內群,utility-registry canonical_micro_geometry 的分類器認得,
          不需要放行章(值沿用已發布版)。這一格是 ChromeHeader 的 flex 子項,inline-flex 在 flex 容器裡照樣算成 flex,畫面不變 */}
      <div className="inline-flex items-center gap-2 min-w-0">
        {/* 24 per header-canonical.spec.md 4.5 chrome header avatar canonical; sync with --chrome-header-avatar-size */}
        <Avatar size={24} shape="square" color="blue" solid alt="Acme Inc" />
        <span className="text-body-lg font-medium truncate">Acme Inc</span>
      </div>
      <div className="flex-1" />
      <AccountMenu
        user={user}
        {...accountActions}
      />
    </ChromeHeader>
  )
}

export const GlobalHeaderEntry: StoryObj = {
  name: '全域標頭帳號入口',
  parameters: { docs: { description: { story: '點開右側頭像即可核對目前帳號。此範例只記錄選到的動作，不會真的登出。' } } },
  render: () => <GlobalHeaderWithAccount user={DEMO_USER} />,
}

// ── 頭像帶在線狀態(BL-423)──
// user.avatar.status 原樣傳給觸發鈕裡的頭像 = Avatar 既有的右下狀態點(24px 頭像 → 8px 點);
// 讀屏名 = 「帳號與設定,線上」(account-menu.spec.md「A11y 預設」在線狀態那一條)
export const WithPresence: StoryObj = {
  name: '頭像帶在線狀態',
  parameters: {
    docs: { description: { story: '頭像右下角顯示線上狀態，讀屏時會連同「帳號與設定」一起讀出。' } },
  },
  render: () => <GlobalHeaderWithAccount user={{ ...DEMO_USER, avatar: { ...DEMO_USER.avatar, status: 'online' } }} />,
}

// ── 展開快照(M15 visual-audit coverable:不需真人點擊即可截圖選單內容)──
export const OpenSnapshot: StoryObj = {
  name: '展開快照',
  tags: ['test-only'],
  render: () => (
    // @layout-space-magic-ok: 展開快照在下方保留 256px 畫布高度,讓開著的選單落在 story 畫布內 —— 這是截圖畫布的留白,不是兩個元素之間的間距,layoutSpace 規則管不到;規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值
    <div className="flex justify-end pb-64">
      <AccountMenu
        user={DEMO_USER}
        {...accountActions}
        defaultOpen
      />
    </div>
  ),
}
