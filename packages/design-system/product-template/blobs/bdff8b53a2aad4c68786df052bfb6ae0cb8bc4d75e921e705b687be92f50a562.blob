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
          '第二種起點:全站列橫跨頂部,品牌在左、帳號選單在右,側欄與主內容在它下方,主內容有自己的標題列。' +
          '導覽與主內容跟 `App.tsx` 那一種相同,產品只留一種:要用這一種,把 `main.tsx` 改成 import `./PrimaryHeaderApp`,再刪掉 `App.tsx` 與 `App.stories.tsx`。' +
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
