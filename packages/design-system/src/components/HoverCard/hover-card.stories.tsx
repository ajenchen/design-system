// @story-history: HoverCard 是「行為 primitive」非視覺 variant — `isOverlay` trait
//   要求的 OpenSnapshot/defaultOpen 用 hover trigger 真實情境(MultiAvatarTooltip / Avatar
//   滑過顯人物卡 / DateContextOnHover 等)展示遠比 forced-open snapshot 更貼近 user 真實
//   體驗。Default/AllVariants N/A — HoverCard 自身無視覺(bg/border/shadow 由 consumer 決定),
//   無 variant API,Default story 等於 consumer canonical wrapper(ProfileCard / OverflowIndicator
//   各有自己的 Default 範例)。
// @story-trait-allow: missing-default missing-opensnapshot
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExternalLink, Calendar } from 'lucide-react'
import { cn } from '@/lib/utils'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_SURFACE_CLASS } from './hover-card'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { SAMPLE_PEOPLE, samplePersonCard } from '@/design-system/stories-helpers/scene/person-card'
import { demoNavigate } from '@/design-system/stories-helpers/scene/demo-actions'

const meta: Meta = {
  title: 'Design System/Internal/HoverCard/展示',
  tags: ['!dev'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          '滑過或聚焦時預覽名片、文件或被收起的清單。卡內的按鈕只能用滑鼠操作，若要讓鍵盤也能進入浮層，請用 Popover。',
      },
    },
  },
}
export default meta
type Story = StoryObj

/* ═══════════════════════════════════════════════════════════════════════════
   人員頭像 + ProfileCard(亮色樣式)—— 測試專用:讀者看 ProfileCard 展示「懸停展開 ProfileCard」;這一則留給 visual-assertions.json 的基準圖,
   scripts/gates/browser/overlay-story-contract-invariant.mjs 也在這裡量亮色卡的陰影。
   ═══════════════════════════════════════════════════════════════════════════ */

export const PersonProfileCard: Story = {
  name: '人員頭像 ProfileCard',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xl">
      {/* @layout-space-magic-ok: 行內「Reviewer:」標籤 ↔ 頭像值 12px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
      <div className="flex items-center gap-3">
        <span className="text-caption text-fg-muted">程式碼審查人</span>
        {/* 人員頭像一律走 Avatar 的 hoverCard(avatar.spec.md「Avatar HoverCard 原則」;外殼 / 可聚焦 / 主題由 Avatar 內建)。
            名片走全 DS 同一支建構器與同一份人員名錄(stories-helpers/scene/person-card.tsx;稽核 M041 / 登記簿 B22「所有地方的namecard預設都是秀一樣的資訊的」)——
            2026-10-28 前這裡自己組一張、多一欄「時區」、三顆動作接空函式 */}
        <Avatar
          src={SAMPLE_PEOPLE.ada.avatarSrc}
          alt={SAMPLE_PEOPLE.ada.name}
          color="indigo"
          size={28}
          hoverCard={samplePersonCard(SAMPLE_PEOPLE.ada)}
        />
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   連結預覽(亮色樣式 + 自訂內容)
   ═══════════════════════════════════════════════════════════════════════════ */

const documentUrl = 'https://wiki.example.com/platform-team/q2-okr-roadmap'

async function copyDocumentLink() {
  try {
    await navigator.clipboard.writeText(documentUrl)
    toast({ variant: 'neutral', title: '已複製文件連結' })
  } catch {
    toast({ variant: 'error', title: '無法存取剪貼簿，請在文件連結上按右鍵複製' })
  }
}

export const LinkPreview: Story = {
  name: '連結預覽卡',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xl">
      <Toaster />
      <p className="text-body">
        請平台團隊在週五前確認
        <HoverCard>
          <HoverCardTrigger asChild>
            {/* 句子裡的連結:平常有底線、滑過換色(color.spec.md「連結 hover = 換色(text-primary-hover),不用底線」講的是滑過狀態,不是拿掉平常的底線;corrections E;PE6);
                點下去 = 前往文件(範例裡記到 Actions 面板,demoNavigate) */}
            <a
              href={documentUrl}
              onClick={demoNavigate('第二季目標與時程')}
              // @layout-space-magic-ok: 句子裡的行內連結左右 4px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d))
              className="text-primary underline underline-offset-2 hover:text-primary-hover mx-1"
            >
              第二季目標與時程
            </a>
          </HoverCardTrigger>
          <HoverCardContent
            className={cn(HOVER_CARD_SURFACE_CLASS, 'px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]')}
            style={{ width: 320 }}
          >
            {/* 預覽卡各段之間 = tight(layoutSpace 規則 3:來源與 meta 都在說明同一則標題);
                標題 ↔ 摘要是同一個文字塊 = --item-gap-label-desc-scanning(item-anatomy.spec.md「兩種閱讀模式」;body 14 + caption 12 = scanning) */}
            <div className="flex flex-col gap-[var(--layout-space-tight)]">
              {/* @layout-space-magic-ok: 圖示 ↔ 來源文字 8px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-2 text-footnote text-fg-muted">
                <ExternalLink size={12} />
                <span>wiki.example.com / platform-team</span>
              </div>
              <div>
                <h3 className="text-h6 font-medium text-foreground">第二季目標與時程</h3>
                <p className="text-caption text-fg-secondary">
                  各小組預計在六月底前完成多工作區、單一登入及稽核紀錄三項功能。
                </p>
              </div>
              {/* @layout-space-magic-ok: meta 行內兩段(更新時間 · 閱讀時間)12px 是範例原值(與已發布版同值,F-S8),規格沒寫(放行章 (d)) */}
              <div className="flex items-center gap-3 text-footnote text-fg-muted">
                <span className="inline-flex items-center gap-1">
                  <Calendar size={12} /> 更新於 2 天前
                </span>
                <span>· 閱讀約 5 分鐘</span>
              </div>
              <div>
                <Button variant="tertiary" size="sm" onClick={copyDocumentLink}>複製文件連結</Button>
              </div>
            </div>
          </HoverCardContent>
        </HoverCard>
        。
      </p>
    </div>
  ),
}
