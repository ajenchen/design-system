/**
 * DesignSystemDocs 只排版本庫設計系統的自動文件。
 *
 * ── 消費的 SSOT ──
 * - components: [Storybook Title, Description, Primary, Controls, Stories]
 * - patterns: [文件正文暫接 Workspace 文件版，移交條件見 docs-page.css]
 * - tokens: [--font-h2-size, --font-body-lg-size, --layout-space-tight, --foreground, --canvas]
 * - spec refs: ds-canonical/rules/story-rules.md、tokens/color/color.spec.md「主題」
 */
import { useSyncExternalStore, type ComponentProps, type ReactNode } from 'react'
import {
  Anchor,
  Controls,
  Description,
  HeaderMdx,
  Heading,
  Primary,
  Stories,
  Subtitle,
  Title,
  useOf,
} from '@storybook/addon-docs/blocks'
import { sharedParameters } from '@qijenchen/storybook-config/preview'
import { ensure, ThemeProvider, themes, useTheme } from 'storybook/theming'
import './docs-page.css'

// 共用 decorator 負責寫入主題。Storybook 的工具列、程式碼和參數表只跟著讀。
const darkTheme = ensure(themes.dark)
const isDark = () => document.documentElement.dataset.theme === 'dark'
function subscribeToTheme(update: () => void) {
  const observer = new MutationObserver(update)
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

function DocsTheme({ children }: { children: ReactNode }) {
  const inherited = useTheme()
  const dark = useSyncExternalStore(subscribeToTheme, isDark)
  return <ThemeProvider theme={dark ? darkTheme : inherited}>{children}</ThemeProvider>
}

// Storybook 的 Stories 也會呼叫 Description。只鎖定說明文字，不能讓範例與 Controls 繼承文件密度。
export function DocumentDescription(props: ComponentProps<typeof Description>) {
  return (
    <div data-ds-prose="" data-layout-space="md">
      <Description {...props} />
    </div>
  )
}

function Examples({ onlyPrimary }: { onlyPrimary: boolean }) {
  const { story } = useOf('story', ['story'])
  // Primary 不套用 Stories 的篩選。第一則若只供測試，交給 Stories 列出公開範例。
  if (!sharedParameters.docs.stories.filter(story) || story.usesMount) {
    return <Stories title={onlyPrimary ? '範例' : <HeaderMdx as="h2" id="stories">範例</HeaderMdx>} />
  }

  return (
    <>
      {/* 同一個互動預覽保留原本的範例連結與 Primary 的連結。 */}
      <Anchor storyId={story.id}>
        <Heading>{story.name}</Heading>
        <Description of="story" />
        <Primary />
      </Anchor>
      <Controls />
      <Stories
        includePrimary={false}
        title={<HeaderMdx as="h2" id="stories">其他範例</HeaderMdx>}
      />
    </>
  )
}

export default function DesignSystemDocs() {
  const { preparedMeta, csfFile } = useOf('meta', ['meta'])
  const { title } = preparedMeta

  // 側欄中的「展示」是頁面類型。頁首保留元件、模式或設計變數本身的名稱。
  const name = title.replace(/\/展示$/, '').split('/').pop()
  // 僅剩首則時沒有「其他範例」段落。原來的 #stories 連結仍可回到這頁的範例。
  const stories = Object.values(csfFile.stories)
  const onlyPrimary = stories.filter(sharedParameters.docs.stories.filter).length === 1
  return (
    <DocsTheme>
      <div data-ds-docs="" lang="zh-Hant">
        <header id={onlyPrimary ? 'stories' : undefined}>
          <Title>{name}</Title>
          <Subtitle />
          <Description of="meta" />
        </header>
        <Examples onlyPrimary={onlyPrimary} />
      </div>
    </DocsTheme>
  )
}
