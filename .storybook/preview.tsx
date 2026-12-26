// 2026-05-22 Phase 2 team-distribution-roadmap:dogfood `@qijenchen/storybook-config`
// 共用設定沿用套件，只有這個 repo 的設計系統文件換版面。
// 2026-05-26 改 npm package import path(`@qijenchen/storybook-config/preview`),同 consumer code path
import './storybook.css'
import preview, { sharedParameters } from '@qijenchen/storybook-config/preview'
import { DocumentLevelProvider } from '@/design-system/stories-helpers/examples/section-heading'
import { addComponentSource, plainAvatar } from '@qijenchen/storybook-config/dist/addons/ds-devmode/utils/component.js'

// 設計系統的 story 直接載入原始碼，apps 的畫面用安裝的套件。兩份都登記，Dev Mode 才都認得出元件。
addComponentSource(() => import('@/design-system/index'))
addComponentSource(() => import('@/design-system/components/Avatar/avatar').then(plainAvatar))

// Keep the default export statically object-shaped so Storybook's config parser can inspect it
// without emitting a false CSF parsing warning for an imported identifier.
export default {
  ...preview,
  decorators: [
    // 範例嵌在自動文件頁裡時，上面那個標題是範例名稱（標題 2），範例裡的說明標題往下接。
    (Story, context) => context.viewMode === 'docs' ? <DocumentLevelProvider level={2}><Story /></DocumentLevelProvider> : <Story />,
    ...[preview.decorators ?? []].flat(),
  ],
  parameters: {
    ...preview.parameters,
    docs: {
      ...sharedParameters.docs,
      // 文件與共用 renderer 一起載入，Canvas 不必載入 Docs。首次掛載就要有完整的
      // 標題與錨點，讓 DocsContainer 能依網址捲動。沿用共用 renderer 的切頁守衛。
      renderer: async () => {
        const [renderer, { default: page, DocumentDescription, DocumentStory }] = await Promise.all([
          sharedParameters.docs.renderer(),
          import('./docs-page'),
        ])
        const render = renderer.render
        renderer.render = (context, parameters, element) => {
          if (parameters?.page || !context.componentStories()[0]?.title.startsWith('Design System/')) {
            return render(context, parameters, element)
          }
          const components = { Description: DocumentDescription, DocsStory: DocumentStory, ...parameters?.components }
          return render(context, { ...parameters, page, components }, element)
        }
        return renderer
      },
    },
  },
}
