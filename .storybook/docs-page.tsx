/**
 * DesignSystemDocs 只排版本庫設計系統的自動文件。
 *
 * ── 消費的 SSOT ──
 * - components: [Storybook Title, Description, Primary, Controls, Stories]
 * - 文件樣式: packages/design-system/src/stories-helpers/document.css，docs-page.css 只寫節點對應
 * - 標題幾級: 元件名 = 標題 1、每一則範例名稱 = 標題 2，範例裡的說明由 stories-helpers/examples/section-heading.tsx 往下接
 * - spec refs: tokens/typography/typography.spec.md「文件樣式」、ds-canonical/rules/story-rules.md、tokens/color/color.spec.md「主題」
 */
import { useContext, useSyncExternalStore, type ComponentProps, type ReactNode } from 'react'
import {
  Anchor,
  Canvas,
  Controls,
  Description,
  DocsContext,
  DocsStory,
  Heading,
  Primary,
  Stories,
  Subtitle,
  Title,
  anchorBlockIdFromId,
  useOf,
} from '@storybook/addon-docs/blocks'
import { linkTo } from '@storybook/addon-links'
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

// Docs 不會自動執行 play。共用起點只畫一次，個別結果連回可操作的 Story。
// 須明確指定相同的 docs.previewGroup 和 render，避免把不同參數的範例自動歸在一起。
// 每一則範例名稱都是同一級標題，範例裡的段落與規則才有兩級可以往下排。
function StoryBlock(props: ComponentProps<typeof DocsStory>) {
  const { story } = useOf(props.of, ['story'])
  // 首則由 Examples 自己排標題與說明
  if (props.expanded === false) return <DocsStory {...props} />
  return (
    <Anchor storyId={story.id}>
      <Heading>{story.name}</Heading>
      <Description of={props.of} />
      <Canvas
        of={props.of}
        withToolbar={story.parameters.docs?.canvas?.withToolbar ?? props.withToolbar}
        story={{ __forceInitialArgs: props.__forceInitialArgs, __primary: props.__primary }}
        source={{ __forceInitialArgs: props.__forceInitialArgs }}
      />
    </Anchor>
  )
}

export function DocumentStory(props: ComponentProps<typeof DocsStory>) {
  const { story } = useOf(props.of, ['story'])
  const stories = useContext(DocsContext).componentStories()
  const group = story.parameters.docs?.previewGroup
  if (!group) return <StoryBlock {...props} />

  const keys = Object.keys(story.initialArgs)
  const variants = stories.filter(item =>
    item.parameters.docs?.previewGroup === group && item.originalStoryFn === story.originalStoryFn &&
    Object.keys(item.initialArgs).length === keys.length &&
    keys.every(key => Object.is(item.initialArgs[key], story.initialArgs[key])) &&
    sharedParameters.docs.stories.filter(item) && item.tags.includes('autodocs') &&
    !item.usesMount && !item.parameters.docs?.disable && !item.parameters.docs?.story?.autoplay,
  )
  // 主範例有自己的標題與 Controls，保留 Storybook 原本的呈現。
  if (variants.length < 2 || variants[0] === stories[0] || !variants.includes(story)) {
    return <StoryBlock {...props} />
  }
  if (variants[0] !== story) return null

  return (
    <Anchor storyId={story.id}>
      <Heading>{group}</Heading>
      <div data-ds-prose="" data-layout-space="md">
        <ul>
          {variants.map(item => (
            <li key={item.id} id={item === story ? undefined : anchorBlockIdFromId(item.id)}>
              <a
                href={`./?path=/story/${item.id}`}
                onClick={event => {
                  if (window.parent === window || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
                  event.preventDefault()
                  linkTo(item.id)()
                }}
              >
                {item.name}
              </a>
              <Description of={item.moduleExport} />
            </li>
          ))}
        </ul>
      </div>
      <Canvas
        of={props.of}
        story={{ __forceInitialArgs: props.__forceInitialArgs }}
        source={{ __forceInitialArgs: props.__forceInitialArgs }}
      />
    </Anchor>
  )
}

function Examples({ onlyPrimary }: { onlyPrimary: boolean }) {
  const { story } = useOf('story', ['story'])
  // Primary 不套用 Stories 的篩選。第一則若只供測試，交給 Stories 列出公開範例。
  if (!sharedParameters.docs.stories.filter(story) || story.usesMount) {
    return <Stories title={onlyPrimary ? <></> : <span id="stories" />} />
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
        // 每一則範例名稱已經是標題 2，這裡只留 #stories 連結的落點
        title={<span id="stories" />}
      />
    </>
  )
}

export default function DesignSystemDocs() {
  const { preparedMeta, csfFile } = useOf('meta', ['meta'])
  const { title } = preparedMeta

  // 側欄中的「展示」是頁面類型。頁首保留元件、模式或設計變數本身的名稱。
  const name = title.replace(/\/展示$/, '').split('/').pop()
  // 僅剩首則時沒有其他範例。原來的 #stories 連結仍可回到這頁的範例。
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
