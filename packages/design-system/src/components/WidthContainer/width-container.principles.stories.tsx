// @principles-rationale:(依據 width-container.spec.md)單一 `UsageGuidance`(何時用 / 何時不用 / 和相近元件怎麼選)。WidthContainer 只有一個決策維度
// (這塊內容要不要最大寬、掛在哪一層),寬窄的版面關係住設計規格頁「寬窄對照」,不另開原則 story。
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { WidthContainer } from './width-container'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * WidthContainer 設計原則 —— 何時用 / 何時不用 / 和相近的寬度設定怎麼選。完整規則見 `width-container.spec.md`。
 */
const meta: Meta = {
  title: 'Design System/Components/WidthContainer/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true })

/** 一個內容區(虛線框 = 區塊邊,模擬主區或右側面板的寬)。 */
const Region = ({ width, children }: { width: number; children: React.ReactNode }) => (
  <div style={{ width }} className="rounded-md border border-dashed border-border py-[var(--layout-space-loose)]">{children}</div>
)

const ProfileFields = () => (
  <FieldGroup>
    <Field>
      <FieldLabel>顯示名稱</FieldLabel>
      <Input defaultValue="Sophia Wang" />
    </Field>
    <Field>
      <FieldLabel>職稱</FieldLabel>
      <Input defaultValue="產品設計師" />
    </Field>
  </FieldGroup>
)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule
          title="✅ 使用 — 頁面主區的表單要最大寬"
          note="主區常比表單寬很多,欄位撐滿整個主區會太長、難掃讀。包 WidthContainer 給一個最大寬:區塊夠寬時表單停在最大寬、水平置中"
        >
          <Region width={720}>
            <WidthContainer maxWidth={400}><ProfileFields /></WidthContainer>
          </Region>
          <ExampleCaption>↑ maxWidth=400、區塊 720:表單停在 400,左右留白相等</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="✅ 使用 — 同一個最大寬放進窄的右側面板"
          note="區塊比「最大寬 + 2 × loose」窄時表單跟著縮,兩側固定 loose。同一個產品的表單共用一個最大寬,不用替面板另寫一份"
        >
          <Region width={320}>
            <WidthContainer maxWidth={400}><ProfileFields /></WidthContainer>
          </Region>
          <ExampleCaption>↑ maxWidth=400、區塊 320:表單 = 320 − 2 × loose,兩側各 loose</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="✅ 使用 — 浮層裡有一頁比浮層窄很多"
          note="浮層的寬照最寬的那一頁選(例:成員表要超大檔),只有幾個欄位的那一頁撐滿會太長。WidthContainer 直接放進浮層的 body:body 已經給了兩側 loose,它不再多加一層 —— 夠寬時置中,窄了兩側仍只有一個 loose"
        />
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 在 FieldGroup 或外層 div 寫 max-w-*"
          note="各寫各的 max-w-* 只限了寬:沒有置中,寬螢幕上右邊空一大塊;窄了兩側留多少也沒人保證。要最大寬就包 WidthContainer"
        >
          <Region width={720}>
            <div className="px-[var(--layout-space-loose)]">
              <FieldGroup className="max-w-[400px]">{/* width-container-allow: 反例 —— 設計原則頁「何時不用」示範各寫各的 max-w-* */}
                <Field>
                  <FieldLabel>顯示名稱</FieldLabel>
                  <Input defaultValue="Sophia Wang" />
                </Field>
                <Field>
                  <FieldLabel>職稱</FieldLabel>
                  <Input defaultValue="產品設計師" />
                </Field>
              </FieldGroup>
            </div>
          </Region>
          <ExampleCaption warn>↑ 寬度寫在 FieldGroup 上:靠左,跟同一頁其他置中的內容不齊</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 寬度照內容選好的對話框、側滑面板裡再包一層"
          note="浮層預設填滿:對話框的檔位、側滑面板的寬本來就照內容選,表單填滿 body 就好;要整個浮層更窄,改浮層自己的 width(Dialog 檔位或數字、Sheet 數字)"
        />

        <TutorialRule
          title="❌ 放進自己寫了 px-loose 的那一層"
          note="WidthContainer 自己就是左右內距那一層。外面那一層再給 loose,窄的時候兩側會變成 2 × loose —— 同一段距離只由一層給:把外層的 px 拿掉。DialogBody / SheetBody / PopoverBody 不必拿:它們已經讓裡面的 WidthContainer 不再多加"
        />
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="和其他寬度設定怎麼選"
          note={<>
            整塊內容(不分種類:表單、設定頁、文件文章、總覽卡片清單、長段說明)在主區或面板裡要最大寬 → WidthContainer;
            單一欄位要短一點(郵遞區號、數量)→ 欄位自己的 <code>width</code>;
            對話框 / 側滑面板多寬 → 浮層的 <code>width</code>;浮層裡某一頁比浮層窄很多 → 那一頁放進 body 的 WidthContainer;
            主區、面板本身多寬 → AppShell 的寬度設定。版面關係見{' '}
            <StoryLink kind="Design System/Components/WidthContainer/設計規格" name="寬窄對照">設計規格 → 寬窄對照</StoryLink>。
          </>}
        />
      </UsageSection>
    </TutorialPage>
  ),
}
