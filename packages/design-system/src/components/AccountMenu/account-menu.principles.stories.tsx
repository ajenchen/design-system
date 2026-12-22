// @benchmark-cited: usage 分界與 placement 由 account-menu.spec.md「Benchmark(M8 / M22 cite)」表收斂(各家一手來源只住該表,這裡不抄);
// 本檔只投影 canonical，不新增 email、account switcher 或其他 aspirational contract。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AccountMenu } from './account-menu'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { fn } from 'storybook/test'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/AccountMenu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const DEMO_USER = {
  name: 'Alan Chen',
  avatar: { src: demoPersonPhoto('Alan Chen', 48), color: 'blue' as const },
}

const TutorialRule = createTutorialRule({ examples: true, naturalWidth: true })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>登入者從固定入口管理帳號。選單先列姓名，方便登出前核對身分。每個畫面只留一個入口。</DocText>
        <TutorialList>
          <li>以標頭為主時，品牌靠左，<StoryLink kind="Design System/Components/AccountMenu/展示" name="全域標頭帳號入口">頭像靠右</StoryLink>。左側選單蓋住標頭時，把入口移到選單右上角，關閉後回到標頭。</li>
          <li>以側欄為主時，用<StoryLink kind="Design System/Components/AppShell/展示" name="主側欄佈局 — Linear 式議題追蹤">側欄底部的帳號列</StoryLink>，點整列都能開啟選單。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>留言旁的頭像代表留言者。要看他的資料或聯絡他，用 ProfileCard。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>只需標示身分時用 Avatar。排序和匯出等動作跟著資料走，用 DropdownMenu。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CompositionRule: Story = {
  name: '換語言時保留帳號與動作分組',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="只改用字時沿用預設項目"
        note="打開英文選單核對姓名與登出位置。用字表翻譯動作，登出仍獨立成組。需要加入切換帳號等新動作時，再自訂選單內容。"
      >
        <I18nProvider labels={{ 'account-menu': {
          triggerAriaLabel: 'Account and settings', profile: 'Profile', settings: 'Settings', signOut: 'Sign out',
        } }}>
          <AccountMenu
            user={DEMO_USER}
            align="start"
            onViewProfile={fn().mockName('Profile')}
            onOpenSettings={fn().mockName('Settings')}
            onSignOut={fn().mockName('Sign out')}
          />
        </I18nProvider>
      </TutorialRule>
    </TutorialPage>
  ),
}
