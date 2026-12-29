// 2026-05-22 Phase 2 team-distribution-roadmap:dogfood `@qijenchen/storybook-config`
// 共用 addons + framework + docs config 從 package import；canonical ds-devmode 亦由 shared preset 單一路徑載入
// 2026-05-26 改用 npm package path(`@qijenchen/storybook-config/preset`)而非 monorepo relative —
// 真正 dogfood consumer code path,確保 published package 也跑得起來(monorepo `workspaces:` 自動 resolve)
import { fileURLToPath } from 'node:url'
import type { StorybookConfig } from '@storybook/react-vite'
import {
  sharedAddons,
  sharedFeatures,
  sharedFramework,
  sharedDocsConfig,
  sharedTypescriptConfig,
  sharedStoryGlobs,
} from '@qijenchen/storybook-config/preset'

const config: StorybookConfig = {
  // 2026-05-29 Phase 2 monorepo 2-scenario arch:
  // DS-internal stories(sharedStoryGlobs)+ product apps stories(apps/**)。
  // Scenario A(直 fork DS)在同個 Storybook 看 DS docs + 自己產品 apps。
  // Namespace 區隔:`Design System/...`(DS internal)vs `Apps/<name>/...`(per check_consumer_app_story_title.sh enforced)。
  stories: [...sharedStoryGlobs, '../apps/**/*.stories.@(tsx|mdx)'],

  // 2026-12-10 拿掉 @whitespace/storybook-addon-html(看 HTML 的側欄):它是 AGPL-3.0 授權,
  // 程式會隨對外部署的 Storybook 送到訪客瀏覽器。不要再加回來;要看 HTML 用瀏覽器開發者工具。
  // 本機 workspace 入口不走 node_modules。將 DS 和管理介面兩份套件聲明交給同一個外掛。
  addons: sharedAddons.map((addon) =>
    addon === '@qijenchen/storybook-config/addons/third-party-notices/preset'
      ? {
          name: addon,
          options: {
            strict: true, // 自己出貨:授權核對不了就中止(使用端預設只警告,見該外掛檔頭)
            extraNotices: [{
              title: '@qijenchen/design-system: third-party material adapted into its own source',
              path: fileURLToPath(new URL('../packages/design-system/THIRD_PARTY_NOTICES.md', import.meta.url)),
            }, {
              title: '@qijenchen/storybook-config: theme control icons',
              path: fileURLToPath(new URL('../packages/storybook-config/THIRD_PARTY_NOTICES.md', import.meta.url)),
            }],
          },
        }
      : addon,
  ),

  features: sharedFeatures,
  framework: sharedFramework,
  docs: sharedDocsConfig,
  typescript: sharedTypescriptConfig,
}

export default config
