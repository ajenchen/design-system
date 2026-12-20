// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @anatomy-rationale:
//   ColorMatrix represented as VariantIconMap — Notice 不擁有底色 / 邊框,只
//     負責 layout + status icon 選擇。色彩由消費方(Alert subtle shell、Toast
//     solid bg + data-theme)決定;icon 色 token 由 SUBTLE_ICON_COLOR 對照表
//     提供。VariantIconMap(6.)展示 5 variant × icon × subtle text token,
//     等同於 ColorMatrix 的功能。Solid 色彩請查 alert.anatomy / toast.anatomy。
//   SizeMatrix N/A — Notice 是 Toast / Alert 共用的 layout primitive,固定
//     md tier(text-body 14px、px-4 py-3、gap-2、icon 16px),不隨 density 縮放
//     ——通知是跨 density 一致的訊息載體,業界共識(Polaris / Material 同樣
//     單一 size)。Inspector 已展示尺寸藍圖。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import {
  Info,
  CircleCheck,
  TriangleAlert,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import { SUBTLE_ICON_COLOR, type NoticeVariant } from './notice'
import { Alert } from '@/design-system/components/Alert/alert'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { H3, Desc, Td, Th, Swatch } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Notice/設計規格',
  parameters: { layout: 'padded' },
  // 範例裡的動作鈕做完跳 Toast;Toaster 是 app 層 Provider,放在 story 外層
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj

/* ═══════════════════════════════════════════════════════════════════════════
   Data
   ═══════════════════════════════════════════════════════════════════════════ */

const VARIANTS: NoticeVariant[] = ['neutral', 'info', 'success', 'warning', 'error']

const VARIANT_LABEL: Record<NoticeVariant, string> = {
  neutral: '一般訊息',
  info: '資訊提示',
  success: '操作成功',
  warning: '警告',
  error: '錯誤',
}

const VARIANT_ICON: Record<NoticeVariant, LucideIcon | null> = {
  neutral: null,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: XCircle,
}

// Notice 本身不帶底色與邊框 —— 示範一律放進真的消費者 <Alert>(低調外觀 = 淡底 + 同色邊框 + 圖示色),
// 不再手抄一份 Alert 的外殼對照表(2026-10-28 前本檔與展示頁各抄一份 SUBTLE_CONTAINER;稽核 L042,登記簿 B07 / B18)。

/**
 * 元件總覽與元件檢閱器共用的示範通知(四個槽位都在:圖示 · 標題 + 說明 · 右側動作 · 右上 ×)。
 * 動作鈕與 × 都有作用:封存 = 移除這條並跳 Toast、× = 移除(2026-10-28 前接空函式;登記簿 A16「一堆按鈕都無法正常反應」)。
 */
function DraftArchiveNotice({
  variant = 'info', withDescription = true, withAction = true, dismissible = true,
}: { variant?: NoticeVariant; withDescription?: boolean; withAction?: boolean; dismissible?: boolean }) {
  const [shown, setShown] = useState(true)
  if (!shown) return null
  return (
    <Alert
      variant={variant}
      title="3 份草稿超過 30 天沒有更新"
      description={withDescription ? '封存後仍可在「已封存」找回,不會刪除內容。' : undefined}
      endContent={withAction ? (
        <Button variant="tertiary" size="xs" onClick={() => { setShown(false); toast({ variant: 'success', title: '已封存 3 份草稿' }) }}>
          封存草稿
        </Button>
      ) : undefined}
      dismissible={dismissible}
      onDismiss={() => setShown(false)}
    />
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>通知結構</H3>
        <Desc>圖示、右側操作和關閉按鈕都與標題對齊。說明換行時，只有中間的文字區增高。</Desc>
        <DraftArchiveNotice />
      </div>

      <div>
        <H3>Slot 對照</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Slot</Th>
                <Th>內容</Th>
                <Th>對齊</Th>
                <Th>尺寸</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>status icon</Td>
                <Td>依 variant 顯示，neutral 預設省略</Td>
                <Td mono>h-[1lh] items-center</Td>
                <Td mono>16px</Td>
              </tr>
              <tr>
                <Td mono>title</Td>
                <Td>單行必填</Td>
                <Td mono>text-body(reading 1.5)</Td>
                <Td mono>14px / 有 desc 時 font-medium</Td>
              </tr>
              <tr>
                <Td mono>description</Td>
                <Td>可選輔助文字</Td>
                <Td mono>text-fg-secondary</Td>
                <Td mono>14px(reading 1.5)</Td>
              </tr>
              <tr>
                <Td mono>endContent</Td>
                <Td>action Button(tertiary xs)</Td>
                <Td mono>h-[1lh] items-center</Td>
                <Td>由 Button 控制</Td>
              </tr>
              <tr>
                <Td mono>dismiss X</Td>
                <Td>關閉按鈕(可關)</Td>
                <Td mono>h-[1lh] items-center</Td>
                <Td mono>16px icon / 24px hover bg(Button iconOnly xs)</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>Props 速查</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Prop</Th>
                <Th>Type</Th>
                <Th>Default</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>variant</Td>
                <Td mono>'neutral' | 'info' | 'success' | 'warning' | 'error'</Td>
                <Td mono>'neutral'</Td>
                <Td>決定預設圖示</Td>
              </tr>
              <tr>
                <Td mono>title</Td>
                <Td mono>ReactNode</Td>
                <Td>—(必填)</Td>
                <Td>主要訊息，超長時在行尾省略</Td>
              </tr>
              <tr>
                <Td mono>description</Td>
                <Td mono>ReactNode</Td>
                <Td mono>undefined</Td>
                <Td>加入說明時，標題改為中等字重</Td>
              </tr>
              <tr>
                <Td mono>endContent</Td>
                <Td mono>ReactNode</Td>
                <Td mono>undefined</Td>
                <Td>獨立動作使用 Button tertiary xs</Td>
              </tr>
              <tr>
                <Td mono>dismissible</Td>
                <Td mono>boolean</Td>
                <Td mono>true</Td>
                <Td>設為 false 時隱藏關閉按鈕</Td>
              </tr>
              <tr>
                <Td mono>onDismiss</Td>
                <Td mono>() =&gt; void</Td>
                <Td mono>undefined</Td>
                <Td>按下關閉時呼叫，省略時不顯示按鈕</Td>
              </tr>
              <tr>
                <Td mono>icon</Td>
                <Td mono>LucideIcon</Td>
                <Td>依 variant</Td>
                <Td>替換前綴圖示，保留原本的色彩</Td>
              </tr>
              <tr>
                <Td mono>iconClassName</Td>
                <Td mono>string</Td>
                <Td mono>undefined</Td>
                <Td>指定圖示顏色</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. Inspector
   ═══════════════════════════════════════════════════════════════════════════ */

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => {
    return <NoticeInspector />
  },
}

function NoticeInspector() {
  const [variant, setVariant] = useState<NoticeVariant>('warning')
  const [hasDescription, setHasDescription] = useState(true)
  const [hasEndContent, setHasEndContent] = useState(true)
  const [dismissible, setDismissible] = useState(true)

  return (
    <div className="grid grid-cols-[1fr_320px] gap-8 max-w-5xl">
      {/* Left: live preview */}
      <ExampleStack>
        <div>
          <H3>即時預覽</H3>
          {/* 切任何設定就重新掛上(key),按過「封存草稿」或 × 移除後切一下就回來 */}
          <DraftArchiveNotice
            key={[variant, hasDescription, hasEndContent, dismissible].join('|')}
            variant={variant}
            withDescription={hasDescription}
            withAction={hasEndContent}
            dismissible={dismissible}
          />
        </div>

        <div>
          <H3>尺寸藍圖</H3>
          <div className="border border-divider rounded-md p-4 bg-muted text-footnote text-fg-secondary">
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2">
              <dt className="font-medium text-foreground">Container</dt>
              <dd><code>px-4</code>（16px）、<code>py-3</code>（12px）、<code>gap-2</code>（8px）</dd>
              <dt className="font-medium text-foreground">Prefix icon</dt>
              <dd>16px，包在 <code>h-[1lh]</code> 對齊容器中</dd>
              <dt className="font-medium text-foreground">Content</dt>
              <dd><code>min-w-0 flex-1</code>；title 使用 medium、description 使用 regular，兩者皆為 14px <code>text-body</code></dd>
              <dt className="font-medium text-foreground">Actions</dt>
              <dd>可選的 <code>Button size="xs"</code> 與 16px dismiss icon，共用 suffix row</dd>
              <dt className="font-medium text-foreground">行高與密度</dt>
              <dd>Reading 行高 1.5（Family 2 reading-md）；固定 md tier，不隨 density 改變</dd>
            </dl>
          </div>
        </div>
      </ExampleStack>

      {/* Right: inspect panel */}
      <ExampleStack>
        <div>
          <H3>Variant</H3>
          {/* 5 個互斥選項放在 320px 右欄:SegmentedControl 連體不換行、放不下(segmented-control.spec.md「不支援 overflow…
              若選項可能超出容器寬度,代表選錯元件了」)→ ChipGroup 單選 wrap(chip.spec.md「與 SegmentedControl 的差異」)。
              取代手刻 pill:它靜止借 neutral-hover、hover 借 neutral-active(color.spec.md 成對 token 錯配)。
              Radix 單選再點已選項回傳空字串 → 忽略,維持恆有一值 */}
          <ChipGroup type="single" aria-label="Variant" value={variant} onValueChange={(v) => { if (v) setVariant(v as NoticeVariant) }}>
            {VARIANTS.map((v) => <Chip key={v} value={v}>{v}</Chip>)}
          </ChipGroup>
        </div>

        <div>
          <H3>Props</H3>
          {/* 檢閱器的開關用 DS Checkbox(原生 <input type="checkbox"> 換掉 —— 範例只用 DS 元件,登記簿 B01 / B13);
              三個開關是同一組選項 → <CheckboxGroup>,列距由 SelectionItem py 給(checkbox.spec.md「Canonical 鐵律:零外部 gap」) */}
          <CheckboxGroup aria-label="Props">
            <Checkbox size="sm" label={<span className="font-mono">description</span>} checked={hasDescription} onCheckedChange={(v) => setHasDescription(v === true)} />
            <Checkbox size="sm" label={<span className="font-mono">endContent</span>} checked={hasEndContent} onCheckedChange={(v) => setHasEndContent(v === true)} />
            <Checkbox size="sm" label={<span className="font-mono">dismissible</span>} checked={dismissible} onCheckedChange={(v) => setDismissible(v === true)} />
          </CheckboxGroup>
        </div>

        <div>
          <H3>Layout tokens</H3>
          <table className="text-caption border-collapse w-full">
            <tbody>
              <tr>
                <Td mono>px</Td>
                <Td mono>px-4 / 16px</Td>
              </tr>
              <tr>
                <Td mono>py</Td>
                <Td mono>py-3 / 12px</Td>
              </tr>
              <tr>
                <Td mono>gap</Td>
                <Td mono>gap-2 / 8px</Td>
              </tr>
              <tr>
                <Td mono>icon size</Td>
                <Td mono>16px</Td>
              </tr>
              <tr>
                <Td mono>dismiss hover bg</Td>
                <Td mono>24px(Button iconOnly xs)· rounded-md</Td>
              </tr>
              <tr>
                <Td mono>title font</Td>
                <Td mono>text-body · reading 1.5 · font-medium</Td>
              </tr>
              <tr>
                <Td mono>desc font</Td>
                <Td mono>text-body · text-fg-secondary</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </ExampleStack>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. VariantIconMap — 元件特有(取代 ColorMatrix,見 spec「為何無 ColorMatrix」)
   ═══════════════════════════════════════════════════════════════════════════ */

export const VariantIconMap: Story = {
  name: '變體 × 圖示對照',
  render: () => (
    <ExampleStack>
      <div>
        <H3>預設圖示與顏色</H3>
        <Desc>下表列出淺底 Alert 的圖示色。實心底色由外層主題決定，見<StoryLink kind="Design System/Components/Alert/設計規格" name="色彩對照表">色彩對照表</StoryLink>。</Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Variant</Th>
                <Th>Icon</Th>
                <Th>語意</Th>
                <Th>Subtle icon token</Th>
                <Th>使用情境</Th>
              </tr>
            </thead>
            <tbody>
              {VARIANTS.map((v) => {
                const Icon = VARIANT_ICON[v]
                return (
                  <tr key={v}>
                    <Td mono>{v}</Td>
                    <Td>
                      {Icon ? (
                        <Icon size={16} className={SUBTLE_ICON_COLOR[v]} aria-hidden />
                      ) : (
                        <span className="text-fg-muted font-mono">—</span>
                      )}
                    </Td>
                    <Td>{VARIANT_LABEL[v]}</Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5">
                        <Swatch
                          value={
                            v === 'neutral'
                              ? '--fg-muted'
                              : v === 'info'
                                ? '--info-text'
                                : v === 'success'
                                  ? '--success-text'
                                  : v === 'warning'
                                    ? '--warning-text'
                                    : '--error-text'
                          }
                          size="sm"
                        />
                        <span className="font-mono">{SUBTLE_ICON_COLOR[v]}</span>
                      </span>
                    </Td>
                    <Td>
                      {
                        {
                          neutral: '中性公告(維護、一般提醒)',
                          info: '未來事件、功能說明、進階方案提示',
                          success: '操作成功回饋(儲存、部署)',
                          warning: '尚可繼續但需要注意(配額、期限)',
                          error: '阻斷性失敗(付款、上傳、權限)',
                        }[v]
                      }
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. StateBehavior
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>顯示或隱藏關閉按鈕</H3>
        <Desc>提供 onDismiss 且 dismissible 不為 false 時才顯示按鈕。按下後由外層移除通知。</Desc>
        <div className="grid grid-cols-2 gap-3 max-w-3xl">
          <div>
            <p className="text-caption text-fg-muted mb-2">dismissible + onDismiss</p>
            <DraftArchiveNotice withDescription={false} withAction={false} />
          </div>
          <div>
            <p className="text-caption text-fg-muted mb-2">dismissible=false</p>
            {/* 不該被關掉的情境 = 維護公告(稽核 M011:原本拿「變更已儲存」—— 儲存成功該跳 Toast,登記簿 B26) */}
            <Alert variant="warning" title="今晚 11 點起暫停儲存一小時" dismissible={false} />
          </div>
        </div>
      </div>

      <div>
        <H3>關閉按鈕的顏色</H3>
        <Desc>按鈕使用 Button 的 dismiss 樣式，圖示為 16px。</Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>State</Th>
                <Th>Icon color</Th>
                <Th>Hover bg (24×24)</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>default</Td>
                <Td>
                  <span className="inline-flex items-center gap-1.5">
                    <Swatch value="--fg-muted" size="sm" />
                    <span className="font-mono">--fg-muted</span>
                  </span>
                </Td>
                <Td mono>transparent</Td>
              </tr>
              <tr>
                <Td mono>hover</Td>
                <Td>
                  <span className="inline-flex items-center gap-1.5">
                    <Swatch value="--fg-secondary" size="sm" />
                    <span className="font-mono">--fg-secondary</span>
                  </span>
                </Td>
                <Td>
                  <span className="inline-flex items-center gap-1.5">
                    <Swatch value="--neutral-hover" size="sm" />
                    <span className="font-mono">--neutral-hover</span>
                  </span>
                </Td>
              </tr>
              <tr>
                <Td mono>active</Td>
                <Td>
                  <span className="inline-flex items-center gap-1.5">
                    <Swatch value="--fg-secondary" size="sm" />
                    <span className="font-mono">--fg-secondary</span>
                  </span>
                </Td>
                <Td>
                  <span className="inline-flex items-center gap-1.5">
                    <Swatch value="--neutral-active" size="sm" />
                    <span className="font-mono">--neutral-active</span>
                  </span>
                </Td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>長標題與說明換行</H3>
        <Desc>標題超出一行時省略尾端，說明保留全文。</Desc>
        <div className="max-w-md">
          <Alert
            variant="warning"
            title="本月已用掉 95% 的儲存空間，預計 3 天後用完"
            description="空間用完後將無法上傳。請清空垃圾桶或升級方案。"
          />
        </div>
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
      <TutorialList>
        <li>由外層的 Alert 或 Toast 設定朗讀區域，避免重複朗讀。</li>
        <li>按 Tab 先到右側動作，再到「關閉通知」。按 Enter 或空白鍵執行。Notice 本身不處理 Esc。</li>
        <li>鍵盤焦點框為 2px 實線，使用 <code>--ring</code>。文字對比至少 4.5:1，介面元素至少 3:1。</li>
      </TutorialList>
    </div>
  ),
}
