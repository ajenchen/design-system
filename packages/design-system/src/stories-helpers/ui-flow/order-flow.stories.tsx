import type { Meta } from '@storybook/react-vite'
import { userEvent, waitFor, within } from 'storybook/test'
import { createUiFlow, defineUiFlow } from '@qijenchen/storybook-config/ui-flow'
import { BoardCard } from '../../components/AppShell/_board-card'
import { BOARD_ITEMS, BOARD_STATUSES, BOARD_TYPES } from '../../components/AppShell/_board-data'
import { OrderFlow } from './order-flow'

const button = (name: string) => ({ role: 'button', name })
const list = { role: 'list', name: '訂單清單' }
const see = (doc: Document, role: string, name: string) => within(doc.body).findByRole(role, { name })
const press = async (doc: Document, name: string) => userEvent.click(await see(doc, 'button', name))

const flow = defineUiFlow({
  title: '管理訂單',
  start: 'list',
  nodes: {
    list: {
      title: '訂單清單',
      detail: '查看處理中的訂單',
      notes: [
        { target: { visibleText: 'A-1025', scope: list }, text: '封存後就不在這裡，要到歷史紀錄查看。' },
        { target: button('新增訂單'), text: '沒有建立權限就看不到。' },
      ],
      run: (doc) => see(doc, 'heading', '訂單'),
    },
    form: {
      title: '新增訂單',
      detail: '輸入訂單名稱',
      notes: [
        {
          target: { role: 'textbox', name: '訂單名稱' },
          text: `離開欄位時檢查。
- 沒有填：請輸入訂單名稱。
- 名稱重複：這個名稱已經用過。
寫法見[欄位範例](?path=/docs/design-system-components-field-展示--docs)`,
        },
        { target: button('儲存'), text: '儲存中不能再按，避免重複建立。' },
      ],
      from: 'list',
      action: '新增訂單',
      trigger: button('新增訂單'),
      run: async (doc) => {
        await press(doc, '新增訂單')
        const input = await see(doc, 'textbox', '訂單名稱')
        await waitFor(() => {
          if (doc.activeElement !== input) input.focus()
          if (doc.activeElement !== input) throw Error('等待焦點')
        })
        return see(doc, 'dialog', '新增訂單')
      },
      links: [{ to: 'list', action: '取消', trigger: button('取消') }],
    },
    saved: {
      title: '儲存完成',
      detail: '通知說明結果',
      from: 'form',
      action: '儲存',
      trigger: button('儲存'),
      keepToast: true,
      journey: { id: 'add', title: '新增訂單', goal: '建立一筆訂單' },
      run: async (doc) => {
        await userEvent.type(await see(doc, 'textbox', '訂單名稱'), 'A-1026')
        await press(doc, '儲存')
        const [message] = await within(doc.body).findAllByText('已儲存訂單')
        return message
      },
    },
    first: {
      title: '封存第一筆',
      detail: '確認要封存的訂單',
      from: 'list',
      action: '封存第一筆',
      trigger: { ...button('封存 A-1024'), scope: list, hoverText: 'A-1024' },
      journey: { id: 'first', title: '封存第一筆', goal: '移出處理中的清單', branchOf: 'add' },
      run: async (doc) => {
        await press(doc, '封存 A-1024')
        return see(doc, 'dialog', '封存 A-1024')
      },
    },
    second: {
      title: '封存第二筆',
      detail: '確認要封存的訂單',
      from: 'list',
      action: '封存第二筆',
      trigger: { ...button('封存 A-1025'), scope: list, hoverText: 'A-1025' },
      journey: { id: 'second', title: '封存第二筆', goal: '移出處理中的清單', branchOf: 'add' },
      run: async (doc) => {
        await press(doc, '封存 A-1025')
        return see(doc, 'dialog', '封存 A-1025')
      },
    },
  },
})
const story = createUiFlow({ ...flow, prototype: OrderFlow })
// 沒有備註的流程。畫布不留備註的空間，也不顯示備註的按鈕與說明。
const plain = createUiFlow({
  ...defineUiFlow({
    title: '查看訂單',
    start: 'list',
    nodes: {
      list: {
        title: '訂單清單',
        detail: '查看處理中的訂單',
        run: (doc) => see(doc, 'heading', '訂單'),
      },
      archive: {
        title: '確認封存',
        detail: '確認要封存的訂單',
        from: 'list',
        action: '封存',
        trigger: { ...button('封存 A-1024'), scope: list, hoverText: 'A-1024' },
        journey: { id: 'view', title: '查看訂單', goal: '移出處理中的清單' },
        run: async (doc) => {
          await press(doc, '封存 A-1024')
          return see(doc, 'dialog', '封存 A-1024')
        },
      },
    },
  }),
  prototype: OrderFlow,
})

// 兩條和四條任務。每條任務各一列，起點和標題齊左。
const several = (title: string, ids: string[]) => {
  const archive = (id: string, order: string) => ({
    title: `封存 ${order}`,
    detail: '確認要封存的訂單',
    from: 'list',
    action: `封存 ${order}`,
    trigger: { ...button(`封存 ${order}`), scope: list, hoverText: order },
    journey: { id, title: `封存 ${order}`, goal: '移出處理中的清單' },
    run: async (doc: Document) => {
      await press(doc, `封存 ${order}`)
      return see(doc, 'dialog', `封存 ${order}`)
    },
  })
  const all = {
    form: {
      title: '新增訂單',
      detail: '輸入訂單名稱',
      from: 'list',
      action: '新增訂單',
      trigger: button('新增訂單'),
      journey: { id: 'form', title: '新增訂單', goal: '打開表單' },
      run: async (doc: Document) => {
        await press(doc, '新增訂單')
        return see(doc, 'dialog', '新增訂單')
      },
    },
    cancelled: {
      title: '取消新增',
      detail: '回到訂單清單',
      from: 'form',
      action: '取消',
      trigger: button('取消'),
      journey: { id: 'cancelled', title: '取消新增', goal: '不留下訂單' },
      run: async (doc: Document) => {
        await press(doc, '取消')
        return see(doc, 'heading', '訂單')
      },
    },
    first: archive('first', 'A-1024'),
    second: archive('second', 'A-1025'),
  }
  return createUiFlow({
    ...defineUiFlow({
      title,
      start: 'list',
      nodes: {
        list: { title: '訂單清單', detail: '查看處理中的訂單', run: (doc) => see(doc, 'heading', '訂單') },
        ...Object.fromEntries(Object.entries(all).filter(([id]) => ids.includes(id))),
      },
    }),
    prototype: OrderFlow,
  })
}
const two = several('兩條任務', ['first', 'second'])
const four = several('四條任務', ['form', 'cancelled', 'first', 'second'])

// 標題按鈕的可點範圍蓋滿整張卡片。畫布上仍要點得到卡片裡的狀態。
const board = createUiFlow({
  ...defineUiFlow({
    title: '查看看板',
    start: 'board',
    nodes: {
      board: {
        title: '工作看板',
        detail: '依狀態查看工作',
        run: (doc) => see(doc, 'button', 'Group notifications by project'),
      },
    },
  }),
  // 不畫負責人:範例頭像來自外部網站,取景不連外。
  prototype: () => (
    <div className="flex w-80 flex-col gap-[var(--layout-space-tight)] p-[var(--layout-space-loose)]">
      {BOARD_ITEMS.filter((item) => item.priority && item.statusId === 'st-todo').map((item) => (
        <BoardCard
          key={item.id}
          item={item}
          type={BOARD_TYPES.find((type) => type.id === item.typeId)}
          status={BOARD_STATUSES.find((status) => status.id === item.statusId)}
          assignees={[]}
          onOpen={() => {}}
        />
      ))}
    </div>
  ),
})

export default {
  title: 'Design System/Internal/UiFlow/展示',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export const ManageOrders = {
  ...story,
  name: '管理訂單',
  tags: ['ui-flow', 'test-only'],
  play: story.play,
}

export const ViewOrders = {
  ...plain,
  name: '查看訂單',
  tags: ['ui-flow', 'test-only'],
  play: plain.play,
}

export const TwoTasks = {
  ...two,
  name: '兩條任務',
  tags: ['ui-flow', 'test-only'],
  play: two.play,
}

export const FourTasks = {
  ...four,
  name: '四條任務',
  tags: ['ui-flow', 'test-only'],
  play: four.play,
}

export const CoveredCards = {
  ...board,
  name: '整張可點的卡片',
  tags: ['ui-flow', 'test-only'],
  play: board.play,
}
