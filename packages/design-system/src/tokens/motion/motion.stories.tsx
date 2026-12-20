// @story-baseline: components/HoverCard/hover-card.stories.tsx#LinkPreview — 延遲體感 demo 消費真實 consumer(Button iconOnly auto-Tooltip + HoverCard 預設 delay),非手刻浮層
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useLayoutEffect, useRef, useState } from 'react'
import { fn } from 'storybook/test'
import { Download } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import {
  HoverCard,
  HoverCardTrigger,
  HoverCardContent,
  HOVER_CARD_SURFACE_CLASS,
} from '@/design-system/components/HoverCard/hover-card'
import { TutorialPage, TutorialSection, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { MOTION_DELAY_PLAIN_MS, MOTION_DELAY_RICH_MS, MOTION_DELAY_CLOSE_MS, MOTION_DELAY_SKIP_MS } from '@/design-system/tokens/motion/motion'

// 規則的內容是一段示範,子節點照順序以 tight 排
const TutorialRule = createTutorialRule()

const meta: Meta = {
  title: 'Design System/Tokens/Motion',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '延遲決定多久後觸發，時長與速度曲線決定畫面怎麼動。可在「延遲體感」試著快速滑過，再停下來比較。',
      },
    },
  },
}

export default meta
type Story = StoryObj

function MotionRow({ label, token, value }: { label: string; token: string; value?: string }) {
  const readout = useRef<HTMLSpanElement>(null)
  const [computed, setComputed] = useState('')
  useLayoutEffect(() => {
    if (value == null && readout.current) {
      setComputed(getComputedStyle(readout.current).getPropertyValue(token).trim())
    }
  }, [token, value])

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-[var(--layout-space-tight)] border-b border-border py-[var(--layout-space-tight)] last:border-0">
      <div className="min-w-0">
        <p>{label}</p>
        <code className="block whitespace-normal wrap-anywhere text-caption text-fg-secondary">{token}</code>
      </div>
      <span ref={readout} className="font-mono text-caption">{value ?? (computed || '未定義')}</span>
    </div>
  )
}

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <TutorialPage>
      <TutorialSection title="等多久才顯示或關閉">
        <div className="max-w-2xl">
          <MotionRow label="顯示文字提示" token="MOTION_DELAY_PLAIN_MS" value={`${MOTION_DELAY_PLAIN_MS}ms`} />
          <MotionRow label="顯示預覽卡" token="MOTION_DELAY_RICH_MS" value={`${MOTION_DELAY_RICH_MS}ms`} />
          <MotionRow label="移出預覽卡後，等一會再關閉" token="MOTION_DELAY_CLOSE_MS" value={`${MOTION_DELAY_CLOSE_MS}ms`} />
          <MotionRow label="文字提示關閉後，這段時間內移到下一個提示可立即顯示" token="MOTION_DELAY_SKIP_MS" value={`${MOTION_DELAY_SKIP_MS}ms`} />
        </div>
      </TutorialSection>
      <TutorialSection title="動畫持續多久">
        <div className="max-w-2xl">
          <MotionRow label="提示、選單等小浮層進出" token="--motion-duration-overlay" />
          <MotionRow label="樹狀清單或摺疊區塊展開與收合" token="--motion-duration-disclosure" />
          <MotionRow label="對話框、側板進出或對話框變寬" token="--motion-duration-surface" />
        </div>
        <p>系統開啟「減少動態」時，略過這些動畫。</p>
      </TutorialSection>
      <TutorialSection title="速度怎麼變">
        <div className="max-w-2xl">
          <MotionRow label="進場時先快後慢" token="--motion-easing-enter" />
          <MotionRow label="離場時加速" token="--motion-easing-exit" />
          <MotionRow label="原地展開或調整寬度時，起步和結束都較慢" token="--motion-easing-standard" />
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}

/* 延遲體感 — 用真實 consumer 展示三個 token 的實際時序(非模擬動畫):
   Tooltip 走全域 TooltipProvider delayDuration=500(= plain);
   HoverCard Root 預設 openDelay=700 / closeDelay=200(= rich / close)。
   示範裡看得到的按鈕與連結都有反應(登記簿 A16「一堆按鈕都無法正常反應」):下載 = 跳 Toast(下載的結果本來就不在畫面上);
   人名連結 = 在 Storybook「Actions」面板記一筆要去哪(讀者點了不會真的離開 Storybook)。用 Storybook action 是 AI 推導:
   稽核 M102 說「展示層可以接 Storybook action」講的是 ProfileCard 的預設動作鈕,這裡比照用在人名連結上。 */
const openMeihuiProfile = fn().mockName('前往 陳美惠 的個人頁')

export const DelayFeel: Story = {
  name: '延遲體感',
  render: () => (
    <>
    {/* 規則外框 = 共用教學頁元件(2026-10-20 T7 甲 / T8:原本手寫 section + h3 + 說明段落的教學框) */}
    <TutorialPage>
      <TutorialRule
        paragraph={false}
        title="文字提示"
        note={`快速滑過下載按鈕，再停留 ${MOTION_DELAY_PLAIN_MS}ms，看看提示何時出現。`}
      >
        <div>
          <Button
            iconOnly
            variant="text"
            size="sm"
            startIcon={Download}
            aria-label="下載簡報"
            onClick={() => toast({ title: '已開始下載', description: 'Q3 產品簡報.pdf' })}
          />
        </div>
      </TutorialRule>

      <TutorialRule
        title="人名預覽"
        note={`在人名上停留 ${MOTION_DELAY_RICH_MS}ms。移開後在 ${MOTION_DELAY_CLOSE_MS}ms 內回到名片，名片會保持開啟。`}
      >
        <p className="text-body">
          新手導覽的設計稿請找
          {/* defaultOpen:讓 visual snapshot 看得到卡片(M15 OpenSnapshot);移開再 hover 即體驗 700/200ms 時序 */}
          <HoverCard>
            <HoverCardTrigger asChild>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault()
                  openMeihuiProfile()
                }}
                // 滑過 = 換色(color.spec.md「連結 hover = 換色」,不是滑過才加底線);句子裡的連結平常就畫底線
                // (agent-panel.spec.md 內文連結「+ 底線,長文閱讀需要底線可掃描」;只靠顏色分不出它是連結 = a11y link-in-text-block)
                // @layout-space-magic-ok: 句子裡的行內人名連結左右 4px(行內文字 micro) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
                className="text-primary hover:text-primary-hover underline underline-offset-2 mx-1 cursor-pointer"
              >
                陳美惠
              </a>
            </HoverCardTrigger>
            {/* 人員預覽卡 = 全 DS 同一張名片(登記簿 B22「所有地方的namecard預設都是秀一樣的資訊的」):走共用樣本
                samplePersonCard(建構器 buildPersonProfileCard,與 Avatar / PeoplePicker / DataTable 人員格同一支),
                欄位只有預設的帳號 ID / 員工編號,不另加「所在地 / 上班時間」。
                外殼 = hover-card.tsx HOVER_CARD_SURFACE_CLASS(與 Avatar hoverCard 內建同一份):不設內距、不設寬度 —— 寬度由 ProfileCard 自己決定 */}
            <HoverCardContent className={HOVER_CARD_SURFACE_CLASS}>
              {/* 句子叫讀者「請找她確認」→ 名片要是在線的(共用樣本預設是「離開 / 休假中,週一回來」,跟句子自相矛盾;tokens 審查第 11 則);
                  在線訊息沿用名錄 SAMPLE_PEOPLE 既有的同一句,不另寫 */}
              {samplePersonCard({ name: '陳美惠', avatarSrc: demoPersonPhoto('陳美惠', 128), subtitle: 'Design｜MEIHUI｜2048731', id: 'MEIHUI', employeeNumber: '2048731', status: 'online', statusMessage: '在座位上,可以直接找我' })}
            </HoverCardContent>
          </HoverCard>
          確認,她負責這一季的設計系統整合。
        </p>
      </TutorialRule>
    </TutorialPage>
    {/* 「下載簡報」的回饋 Toast(toast.spec.md:每個獨立 story root 一個 Toaster) */}
    <Toaster />
    </>
  ),
}
