import type { Meta } from '@storybook/react-vite'
import { Building2 } from 'lucide-react'
import { Avatar } from './avatar'
import { MenuItem, MenuGroup } from '@/design-system/components/Menu/menu-item'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SAMPLE_PEOPLE, samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

// 人員頭像一律帶名片(avatar.spec.md「Avatar HoverCard 原則」;登記簿 B21「我說所有」),名片讀共用名錄、走全 DS 同一支建構器。
// 名片裡的頭像與觸發點是同一張臉(或同樣沒有圖),滑過前後看到的是同一個人(2026-10-28 前本頁人員頭像都沒接名片,稽核 L001 / M004)。
// 照片一律走照片名冊(stories-helpers/data/people.ts;觸發點網址取顯示尺寸 ×2,名片用名錄自己那一份):2026-11-15 前本頁寫死
// `?u=` 照片(A14),觸發點與名片是兩張不同的臉(實測 Bob Wang:觸發點女性臉、名片男性臉)。
// 沒有任何身分資料的頭像(無 alt、無 src)本身就是在示範「沒有資料時長怎樣」,沒有人可以接名片,維持原樣。
const { alice, bob, bobWang, carol, dave } = SAMPLE_PEOPLE

// Fallback story 的失敗路徑用同源 404:每個環境都一樣載不到,不靠網路。成功路徑 2026-11-15 起是名冊照片(之前是內嵌 SVG 人形;
// 換成照片是【AI 推導 2026-11-15】—— user 選的是「Avatar 自己的頁面也改用名冊照片」,這一顆原本是示意圖、不是寫死的照片)——
// 當初怕外部照片讓 a11y / visual runner 的 networkidle 不穩;現在瀏覽器閘一律經 scripts/lib/launch-browser.mjs 的 openStory 等圖片就緒,
// i.pravatar.cc 由本機同尺寸替身供圖(demoImages 'local';跟基準圖比的才向真站要),已不等 networkidle。
const missingAvatarImage = '/__avatar-fallback-missing__.jpg'

const meta: Meta = {
  title: 'Design System/Components/Avatar/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '在留言和成員清單裡，用頭像辨識人員。團隊或專案則用方形標誌，方便與成員區分。' } },
  },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   1. 四模式
   ═══════════════════════════════════════════════════════════════════════════ */

export const Modes = {
  name: '四模式',
  render: () => (
    // 標題 ↔ 說明 2px、標題區 → 範例 loose(ExampleSection;2026-10-28 A4,之前兩層 tight 疊 12 / 16)
    <ExampleSection title="四種內容模式" description="滑過人員照片或姓名首字即可查看名片。">
      <div className="flex items-center gap-[var(--layout-space-loose)]">
        {/* 刻意示範內容模式優先序:姓名首字 / 預設 User icon 兩項**必須**無 src(fallback 行為
            示範 story,2026-07-08 demo 人像真實化 sweep 豁免保留) */}
        {[
          { label: '人員照片', el: <Avatar size={40} src={demoPersonPhoto('Alice Chen', 80)} alt={alice.name} hoverCard={samplePersonCard(alice)} /> },
          { label: '組織圖示', el: <Avatar size={40} icon={Building2} shape="square" color="blue" alt="Acme Inc" /> },
          { label: '姓名首字', el: <Avatar size={40} alt={bob.name} color="purple" hoverCard={samplePersonCard({ ...bob, avatarSrc: undefined })} /> },
          { label: '缺少身分資料', el: <Avatar size={40} /> },
        ].map(({ label, el }) => (
          <ExampleGroup key={label} align="center">
            {el}
            <span className="text-caption text-fg-muted">{label}</span>
          </ExampleGroup>
        ))}
      </div>
    </ExampleSection>
  ),
}

/* @story-history: Shapes / Colors / AllSizes retired 2026-05-17 per audit Dim 24 —
 *   anatomy.stories.tsx SizeMatrix(含 circle/square shape axis)+ ColorMatrix(12 hue + neutral × subtle/solid)
 *   已 cover trait grids。展示層保留 typical real-product 情境(Modes / Fallback / Status / Count badge 等),
 *   避免跟 anatomy trait grid 重複。 */

/* ═══════════════════════════════════════════════════════════════════════════
   5. Fallback 行為
   ═══════════════════════════════════════════════════════════════════════════ */

export const Fallback = {
  name: '備援顯示',
  render: () => (
    <ExampleSection title="照片載入失敗" description="若沒有另設圖示，頭像會改用姓名首字。缺少姓名時，只能顯示通用人像。">
      <div className="flex items-center gap-[var(--layout-space-loose)]">
        <ExampleGroup align="center">
          <Avatar size={40} src={demoPersonPhoto('Alice Chen', 80)} alt={alice.name} hoverCard={samplePersonCard(alice)} />
          <span className="text-caption text-fg-muted">Alice 的照片</span>
        </ExampleGroup>
        <ExampleGroup align="center">
          <Avatar size={40} src={missingAvatarImage} alt={bob.name} color="green" hoverCard={samplePersonCard({ ...bob, avatarSrc: missingAvatarImage })} />
          <span className="text-caption text-fg-muted">Bob 的姓名首字</span>
        </ExampleGroup>
        <ExampleGroup align="center">
          <Avatar size={40} src={missingAvatarImage} color="yellow" />
          <span className="text-caption text-fg-muted">缺少姓名</span>
        </ExampleGroup>
      </div>
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. In Context — MenuItem
   ═══════════════════════════════════════════════════════════════════════════ */

export const InContext = {
  name: '情境用例',
  render: () => (
    <ExampleSection title="成員選單" description="MenuItem 會根據姓名下方有沒有職稱，自動調整頭像大小。">
      <div className="flex gap-[var(--layout-space-loose)]">
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <span className="text-caption font-medium text-fg-secondary">無 description（inline）</span>
          <div className="w-[280px] border border-divider rounded-md bg-surface">
            <MenuGroup aria-label="無說明文字的成員選單">
              <MenuItem role="presentation" avatar={{ src: demoPersonPhoto('Alice Chen', 48), alt: alice.name, hoverCard: samplePersonCard(alice) }}>
                Alice Chen
              </MenuItem>
              <MenuItem role="presentation" avatar={{ src: demoPersonPhoto('Bob Wang', 48), alt: bobWang.name, color: "blue", hoverCard: samplePersonCard(bobWang) }}>
                Bob Wang
              </MenuItem>
              <MenuItem role="presentation" avatar={{ src: demoPersonPhoto('Carol Lee', 48), alt: carol.name, color: "purple", hoverCard: samplePersonCard(carol) }}>
                Carol Lee
              </MenuItem>
            </MenuGroup>
          </div>
        </div>
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <span className="text-caption font-medium text-fg-secondary">有 description（block）</span>
          <div className="w-[320px] border border-divider rounded-md bg-surface">
            <MenuGroup aria-label="含職稱說明的成員選單">
              <MenuItem role="presentation"
                avatar={{ src: demoPersonPhoto('Alice Chen', 64), alt: alice.name, hoverCard: samplePersonCard(alice) }}
                description="前端工程師"
              >
                Alice Chen
              </MenuItem>
              <MenuItem role="presentation"
                avatar={{ src: demoPersonPhoto('Carol Lee', 64), alt: carol.name, color: "magenta", hoverCard: samplePersonCard(carol) }}
                description="產品設計師"
              >
                Carol Lee
              </MenuItem>
              <MenuItem role="presentation"
                avatar={{ src: demoPersonPhoto('Dave Lin', 64), alt: dave.name, color: "turquoise", hoverCard: samplePersonCard(dave) }}
                description="產品經理"
              >
                Dave Lin
              </MenuItem>
            </MenuGroup>
          </div>
        </div>
      </div>
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   size="fill" 填滿父容器(test-only,2026-11-27,workspace H 組 H14)
   給 scripts/gates/browser/avatar-anchor-box-invariant.mjs 的 fill 那一格量「最外層 = 父容器的寬高、看得見的圓 = 最外層」:
   產品自己排的成員格由父層決定 40×40,三種內容(照片 / 姓名首字 / 團隊圖示)各一顆。修前最外層沒有寬高、內層是 inline-size 容器查詢 → 整顆 0×0。
   ═══════════════════════════════════════════════════════════════════════════ */

export const FillParent = {
  name: '填滿父容器',
  tags: ['test-only'],
  render: () => (
    <div className="flex items-center gap-[var(--layout-space-loose)]">
      <div data-avatar-fill-case="image" style={{ width: 40, height: 40 }}>
        <Avatar size="fill" src={demoPersonPhoto('Alice Chen', 80)} alt={alice.name} hoverCard={samplePersonCard(alice)} />
      </div>
      <div data-avatar-fill-case="text" style={{ width: 40, height: 40 }}>
        <Avatar size="fill" alt={bob.name} color="purple" hoverCard={samplePersonCard({ ...bob, avatarSrc: undefined })} />
      </div>
      <div data-avatar-fill-case="icon" style={{ width: 40, height: 40 }}>
        <Avatar size="fill" icon={Building2} color="blue" alt="設計中心" />
      </div>
    </div>
  ),
}
