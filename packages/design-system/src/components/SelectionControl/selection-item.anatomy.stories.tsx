// @anatomy-rationale:
//   ColorMatrix represented as PrefixAlignment — SelectionItem 是 layout
//     primitive,本身無色彩變體;label / description 色彩繼承 foreground /
//     fg-secondary,disabled 統一 fg-disabled。實際視覺決策面向是 prefix 對齊
//     規則(24px 閾值,inline vs block),由 PrefixAlignment(3.)涵蓋。
//   StateBehavior N/A — disabled 是唯一視覺狀態(已於 Inspector 切換),hover /
//     focus 由 control(Checkbox / Radio)承擔,不在 SelectionItem layout 範疇。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Mail, Folder, Shield } from 'lucide-react'
import { SelectionItem } from './selection-item'
import { samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { AVATAR_SIZE, blockAvatarSize } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/SelectionControl/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

type SizeKey = 'sm' | 'md' | 'lg'

const SIZES: SizeKey[] = ['sm', 'md', 'lg']

const SIZE_SPECS: Record<
  SizeKey,
  {
    fieldHeight: string
    fieldHeightPx: number
    text: string
    textPx: number
    iconPx: number
  }
> = {
  sm: {
    fieldHeight: '--field-height-sm',
    fieldHeightPx: 28,
    text: 'text-body',
    textPx: 14,
    iconPx: 16,
  },
  md: {
    fieldHeight: '--field-height-md',
    fieldHeightPx: 32,
    text: 'text-body',
    textPx: 14,
    iconPx: 16,
  },
  lg: {
    fieldHeight: '--field-height-lg',
    fieldHeightPx: 36,
    text: 'text-body-lg',
    textPx: 16,
    iconPx: 20,
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. Overview
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>選項列結構</H3>
        <Desc>選項控件在最前方，圖示或頭像放在控件與文字之間。單行列高對齊同尺寸的 Input。</Desc>
        <Checkbox defaultChecked icon={Mail} label="讀取電子郵件地址" description="用於寄送登入通知" />
      </div>

      <div>
        <H3>Slot 對照</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Slot</Th>
                <Th>內容</Th>
                <Th>對齊規則</Th>
                <Th>共用容器</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>control</Td>
                <Td>Checkbox 或 RadioGroupItem</Td>
                <Td>與圖示或頭像同高</Td>
                <Td mono>h-[1lh] · block: text-block height (1lh + gap + desc)</Td>
              </tr>
              <tr>
                <Td mono>prefix(icon)</Td>
                <Td>LucideIcon</Td>
                <Td>對齊標籤首行</Td>
                <Td mono>h-[1lh]</Td>
              </tr>
              <tr>
                <Td mono>prefix(avatar)</Td>
                <Td>AvatarData，組內統一尺寸</Td>
                <Td>有說明時與文字區塊置中</Td>
                <Td mono>h-[1lh] 或 blockAlignClass</Td>
              </tr>
              <tr>
                <Td mono>content · label</Td>
                <Td>主要文字，預設完整換行</Td>
                <Td mono>text-body / text-body-lg</Td>
                <Td mono>min-w-0 flex-1</Td>
              </tr>
              <tr>
                <Td mono>content · description</Td>
                <Td>閱讀模式的說明文字（14px）</Td>
                <Td mono>text-fg-secondary · line-height 1.5</Td>
                <Td mono>mt-[var(--item-gap-label-desc-reading)]（lg → -reading-lg）</Td>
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
                <Td mono>control</Td>
                <Td mono>ReactNode</Td>
                <Td>—(必填)</Td>
                <Td>Checkbox / Radio element</Td>
              </tr>
              <tr>
                <Td mono>label</Td>
                <Td mono>ReactNode</Td>
                <Td>—(必填)</Td>
                <Td>主要文字</Td>
              </tr>
              <tr>
                <Td mono>description</Td>
                <Td mono>ReactNode</Td>
                <Td mono>undefined</Td>
                <Td>輔助文字,有值時 avatar 進 block 模式</Td>
              </tr>
              <tr>
                <Td mono>icon</Td>
                <Td mono>LucideIcon</Td>
                <Td mono>undefined</Td>
                <Td>圖示與頭像擇一</Td>
              </tr>
              <tr>
                <Td mono>avatar</Td>
                <Td mono>AvatarData</Td>
                <Td mono>undefined</Td>
                <Td>同組有頭像搭配說明時，全部用大頭像</Td>
              </tr>
              <tr>
                <Td mono>size</Td>
                <Td mono>'sm' | 'md' | 'lg'</Td>
                <Td mono>'md'</Td>
                <Td>調整文字、內距、圖示與頭像</Td>
              </tr>
              <tr>
                <Td mono>disabled</Td>
                <Td mono>boolean</Td>
                <Td mono>false</Td>
                <Td>標籤、說明與圖示改用 text-fg-disabled，控件也要一併停用</Td>
              </tr>
              <tr>
                <Td mono>htmlFor</Td>
                <Td mono>string</Td>
                <Td mono>undefined</Td>
                <Td>label for,指向 control 的 id</Td>
              </tr>
              <tr>
                <Td mono>labelMaxLines</Td>
                <Td mono>number | 'none'</Td>
                <Td mono>'none'</Td>
                <Td>標籤最多顯示 1 至 6 行，預設不限</Td>
              </tr>
              <tr>
                <Td mono>descMaxLines</Td>
                <Td mono>number | 'none'</Td>
                <Td mono>'none'</Td>
                <Td>說明最多顯示 1 至 6 行，預設不限</Td>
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
  render: () => <SelectionInspector />,
}

function SelectionInspector() {
  const [size, setSize] = useState<SizeKey>('md')
  const [prefix, setPrefix] = useState<'none' | 'icon' | 'avatar'>('icon')
  const [hasDesc, setHasDesc] = useState(true)
  const [disabled, setDisabled] = useState(false)

  const spec = SIZE_SPECS[size]
  const useBlock = prefix === 'avatar' && hasDesc

  return (
    <div className="grid grid-cols-[1fr_320px] gap-8 max-w-5xl">
      <ExampleStack>
        <div>
          <H3>即時預覽</H3>
          <div className="border border-divider rounded-md p-4 bg-muted">
            <SelectionItem
              size={size}
              control={
                <Checkbox
                  size={size}
                  defaultChecked
                  disabled={disabled}
                  aria-label="管理成員權限"
                />
              }
              icon={prefix === 'icon' ? Shield : undefined}
              avatar={prefix === 'avatar' ? { src: demoPersonPhoto('Ada Chen', 64), alt: 'Ada Chen', color: 'indigo', hoverCard: samplePersonCard({ name: 'Ada Chen', avatarSrc: demoPersonPhoto('Ada Chen', 128) }) } : undefined}
              label="管理成員權限"
              description={hasDesc ? '僅限工作區擁有者授權' : undefined}
              disabled={disabled}
            />
          </div>
        </div>

        <div>
          <H3>尺寸藍圖</H3>
          <div className="border border-divider rounded-md p-4 bg-muted text-footnote text-fg-secondary">
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2">
              <dt className="font-medium text-foreground">設定</dt>
              <dd><code>size={size}</code>、<code>prefix={prefix}</code>、<code>block={String(useBlock)}</code></dd>
              <dt className="font-medium text-foreground">外框節奏</dt>
              <dd><code>py = ({spec.fieldHeight} - 1lh) / 2</code>；單行總高 {spec.fieldHeight}（{spec.fieldHeightPx}px）</dd>
              <dt className="font-medium text-foreground">排列</dt>
              <dd><code>flex items-start gap-2</code>；control、{prefix === 'none' ? '無 prefix' : `${prefix} prefix`}、content 依序排列</dd>
              <dt className="font-medium text-foreground">文字</dt>
              <dd><code>{spec.text}</code>（{spec.textPx}px）；label 使用 <code>text-body{size === 'lg' ? '-lg' : ''}</code>{hasDesc ? '，description 使用 text-fg-secondary 14px' : ''}</dd>
              {prefix === 'avatar' && <><dt className="font-medium text-foreground">Avatar</dt><dd>{useBlock ? blockAvatarSize('reading', size) : AVATAR_SIZE.inline[size]}px（{useBlock ? 'block' : 'inline'}）</dd></>}
              {prefix === 'icon' && <><dt className="font-medium text-foreground">Icon</dt><dd>{spec.iconPx}px</dd></>}
            </dl>
          </div>
        </div>
      </ExampleStack>

      <ExampleStack>
        <div>
          <H3>Size</H3>
          {/* 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項);取代手刻 pill:它靜止借 neutral-hover、hover 借 neutral-active(color.spec.md 成對 token 錯配) */}
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>

        <div>
          <H3>Prefix</H3>
          <SegmentedControl size="sm" aria-label="Prefix" value={prefix} onValueChange={(v) => setPrefix(v as 'none' | 'icon' | 'avatar')}>
            {(['none', 'icon', 'avatar'] as const).map((p) => <SegmentedControlItem key={p} value={p}>{p}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>

        <div>
          <H3>Props</H3>
          {/* DS Checkbox 取代原生 checkbox(稽核 L054「有元件就用元件」);兩個開關是同一組選項 → <CheckboxGroup>,
              列距由 SelectionItem py 給、外層不加 gap(checkbox.spec.md「Canonical 鐵律:零外部 gap」) */}
          <CheckboxGroup aria-label="Props">
            <Checkbox size="sm" checked={hasDesc} onCheckedChange={(v) => setHasDesc(v === true)} label={<span className="font-mono">description</span>} />
            <Checkbox size="sm" checked={disabled} onCheckedChange={(v) => setDisabled(v === true)} label={<span className="font-mono">disabled</span>} />
          </CheckboxGroup>
        </div>

        <div>
          <H3>Inspect</H3>
          <table className="text-caption border-collapse w-full">
            <tbody>
              <tr>
                <Td mono>field-height</Td>
                <Td mono>{spec.fieldHeight} · {spec.fieldHeightPx}px</Td>
              </tr>
              <tr>
                <Td mono>font-size</Td>
                <Td mono>{spec.text} · {spec.textPx}px</Td>
              </tr>
              <tr>
                <Td mono>gap</Td>
                <Td mono>gap-2 · 8px</Td>
              </tr>
              <tr>
                <Td mono>align</Td>
                <Td mono>items-start</Td>
              </tr>
              {prefix === 'icon' && (
                <tr>
                  <Td mono>icon size</Td>
                  <Td mono>{spec.iconPx}px</Td>
                </tr>
              )}
              {prefix === 'avatar' && (
                <tr>
                  <Td mono>avatar size</Td>
                  <Td mono>
                    {useBlock ? blockAvatarSize('reading', size) : AVATAR_SIZE.inline[size]}px · {useBlock ? 'block' : 'inline'}
                  </Td>
                </tr>
              )}
              <tr>
                <Td mono>py</Td>
                <Td mono>(field-height - 1lh) / 2</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </ExampleStack>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. PrefixAlignment — 元件特有(取代 ColorMatrix,見 spec「為何無 ColorMatrix」)
   ═══════════════════════════════════════════════════════════════════════════ */

export const PrefixAlignment: Story = {
  name: 'Prefix 對齊規則（24px 閾值）',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>規則摘要</H3>
        <Desc>
          SelectionItem 跟 MenuItem 共用 item-anatomy 的 24px 閾值規則:prefix 高度 ≤ 24px → inline(跟 control
          一起對齊 label 第一行);{'>'} 24px → block(control 跟 avatar 一起走 block 高度,都在 text block
          center)。Block 模式的 control 不固定在 label 第一行是 SelectionItem 特有規則——因為「selection +
          identity」是一組視覺單元,不能歪斜。
        </Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>條件</Th>
                <Th>prefix 尺寸</Th>
                <Th>對齊模式</Th>
                <Th>control 對齊</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>icon(永遠)</Td>
                <Td mono>16 / 16 / 20px</Td>
                <Td mono>inline</Td>
                <Td mono>label 第一行</Td>
              </tr>
              <tr>
                <Td>avatar + 無 desc</Td>
                <Td mono>20 / 24 / 24px</Td>
                <Td mono>inline</Td>
                <Td mono>label 第一行</Td>
              </tr>
              <tr>
                <Td>avatar + 有 desc</Td>
                <Td mono>36 / 40 / 44px</Td>
                <Td mono>block</Td>
                <Td mono>text block center(跟 avatar 同高)</Td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>Inline vs Block 實際對照</H3>
        <Desc>左:inline(control 在 label 第一行)· 右:block(control 跟 32px avatar 一起走 block center)。</Desc>
        <div className="grid grid-cols-2 gap-6 max-w-4xl">
          <div className="flex flex-col gap-2">
            <span className="text-footnote text-fg-muted font-mono">
              inline — avatar 20 / 24 / 24px · control 在第一行
            </span>
            <div className="border border-divider rounded-md p-4 bg-muted">
              <SelectionItem
                control={<Checkbox defaultChecked aria-label="選取 Ada Chen（單行）" />}
                avatar={{ src: demoPersonPhoto('Ada Chen', 48), alt: 'Ada Chen', color: 'indigo', hoverCard: samplePersonCard({ name: 'Ada Chen', avatarSrc: demoPersonPhoto('Ada Chen', 128) }) }}
                label="Ada Chen"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-footnote text-fg-muted font-mono">
              block — avatar 36 / 40 / 44px · control + avatar 在 text block center
            </span>
            <div className="border border-divider rounded-md p-4 bg-muted">
              <SelectionItem
                control={<Checkbox defaultChecked aria-label="選取 Ada Chen（含職稱）" />}
                avatar={{ src: demoPersonPhoto('Ada Chen', 64), alt: 'Ada Chen', color: 'indigo', hoverCard: samplePersonCard({ name: 'Ada Chen', avatarSrc: demoPersonPhoto('Ada Chen', 128) }) }}
                label="Ada Chen"
                description="Design Engineer · Frontend team"
              />
            </div>
          </div>
        </div>
      </div>

      <div>
        <H3>Icon prefix 永遠 inline</H3>
        <Desc>
          icon 不走 24px 閾值——永遠 inline。因為 LucideIcon 最大 20px(lg),本來就在閾值內。
        </Desc>
        <div className="grid grid-cols-2 gap-6 max-w-4xl">
          <div className="border border-divider rounded-md p-4 bg-muted">
            <SelectionItem
              control={<Checkbox defaultChecked aria-label="存取 Drive 檔案（單行）" />}
              icon={Folder}
              label="存取 Drive 檔案"
            />
          </div>
          <div className="border border-divider rounded-md p-4 bg-muted">
            <SelectionItem
              control={<Checkbox defaultChecked aria-label="存取 Drive 檔案（含說明）" />}
              icon={Folder}
              label="存取 Drive 檔案"
              description="讀取並修改你授權的資料夾"
            />
          </div>
        </div>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. SizeMatrix
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>Size token 對照</H3>
        <Desc>
          單行總高 = 同 size 的 field-height。Padding 公式
          <code className="font-mono text-footnote mx-1">py = (field-height - 1lh) / 2</code>
          讓 SelectionItem 永遠對齊 Input。
        </Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Size</Th>
                <Th>Field height</Th>
                <Th>Text tier</Th>
                <Th>Icon</Th>
                <Th>小頭像</Th>
                <Th>大頭像（閱讀）</Th>
              </tr>
            </thead>
            <tbody>
              {SIZES.map((s) => {
                const spec = SIZE_SPECS[s]
                return (
                  <tr key={s}>
                    <Td mono>{s}</Td>
                    <Td mono>{spec.fieldHeight} · {spec.fieldHeightPx}px</Td>
                    <Td mono>{spec.text} · {spec.textPx}px</Td>
                    <Td mono>{spec.iconPx}px</Td>
                    <Td mono>{AVATAR_SIZE.inline[s]}px</Td>
                    <Td mono>{blockAvatarSize('reading', s)}px</Td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <H3>三 size 視覺對照</H3>
        <div className="flex flex-col gap-6 max-w-lg">
          {SIZES.map((s) => (
            <div key={s} className="flex flex-col gap-2">
              <span className="text-footnote text-fg-muted font-mono">{s}</span>
              <div className="border border-divider rounded-md bg-muted flex flex-col">
                <SelectionItem
                  size={s}
                  control={<Checkbox size={s} defaultChecked aria-label={`${s} 尺寸產品更新電子報`} />}
                  icon={Mail}
                  label="產品更新電子報"
                />
                <SelectionItem
                  size={s}
                  control={<Checkbox size={s} aria-label={`${s} 尺寸安全性警告`} />}
                  icon={Shield}
                  label="安全性警告"
                  description="登入裝置變動、密碼變更等重要事件"
                />
              </div>
            </div>
          ))}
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
    <TutorialList>
      <li>Checkbox 與 RadioGroupItem 自動將標籤的 <code>htmlFor</code> 連到控件的 <code>id</code>，點文字也能選取。</li>
      <li>Tab 移到控件，空白鍵選取。單選群組裡用方向鍵換項目。</li>
      <li>焦點框由控件繪製，寬 2px、外距 2px。選項列本身不增加 Tab 停留點。</li>
    </TutorialList>
  ),
}
