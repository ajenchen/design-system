// AppShell 第二種版面(primary-header)的完整 product layout 範例 —— 與 App.stories.tsx(primary-sidebar)並列,
// fork user 在 Storybook 兩種起點都看得到(DS 自己的 app-shell.stories.tsx 不進產品的 Storybook:scenario-definition.md apps-only glob)。

import type { Meta, StoryObj } from '@storybook/react-vite'
import PrimaryHeaderApp from './PrimaryHeaderApp'

const meta: Meta<typeof PrimaryHeaderApp> = {
  title: 'Apps/template/AppShell Primary header',
  component: PrimaryHeaderApp,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '另一種起點:帳號、通知、跨頁搜尋要放在整個產品共用的一條頂部列時,用這一種。' +
          '產品只留一種起點:要用這一種,把 `main.tsx` 改成 import `./PrimaryHeaderApp`,再刪掉 `App.tsx` 與 `App.stories.tsx`。' +
          '元件一律從 `@qijenchen/design-system` 匯入,不改套件裡的檔案。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof PrimaryHeaderApp>

export const Default: Story = {
  name: '待出貨訂單:全站列在上',
}
