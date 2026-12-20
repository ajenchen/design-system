// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Plus, Trash2, Settings,
  MoreVertical, Maximize2, Share2,
  ChevronDown, Download, Bell,
} from 'lucide-react'
import { Button } from './button'
import { ButtonGroup } from './button-group'
import { Badge } from '@/design-system/components/Badge/badge'
import { Toaster } from '@/design-system/components/Toast/toast'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { done, DemoToggle, DemoMenu, ConfirmAction, ConfirmDelete } from '@/design-system/stories-helpers/examples/demo-actions'

const meta: Meta = {
  title: 'Design System/Components/Button/設計原則',
  parameters: { layout: 'padded' },
  // Toaster 是 app 層 Provider(toast.spec.md:consumer 在 app root 放一次)—— 放在 story 外層
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


// 並列的獨立範例之間 loose、說明貼著它說的範例 tight(CaptionedExamples);同一組動作的鈕用 ButtonGroup(鈕距由群組擁有); items-center 維持本頁原本的垂直置中(不同尺寸的鈕並排時對齊中線)
const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap', examplesClassName: 'items-center' })

// 2026-10-28 BA-specimen:範例裡的按鈕接上按鈕本來的行為(stories-helpers/examples/demo-actions.tsx):結果本來就不在畫面上的
// 一次性動作(送出 / 儲存 / 匯出…)跳 Toast、開關切 pressed、帶下拉 / 溢出的打開選單、後面還有確認的危險動作先開確認框
// (button.spec.md「danger prop — 語意意圖」表)。結果應該出現在畫面上、這裡卻沒有那個畫面的(取消、開啟、前往、預覽、查看更多)
// 不接,不替它編一句「已…」(登記簿 A13;要不要有反應等 user 決定,見 demo-actions.tsx 檔頭)。
const NOTIFICATIONS = [
  { label: '張雅婷在「Q3 行銷預算」提到你', description: '10 分鐘前' },
  { label: '「官網改版」的截止日改為 11/15', description: '1 小時前' },
  { label: '李建宏把「首頁輪播圖更新」指派給你', description: '昨天' },
]
const SETTINGS_MENU = ['通知設定', '帳號設定']

/** secondary + danger「放棄變更」= 後面還有一層確認(button.spec.md「danger prop — 語意意圖」表);按鈕本身寫在原位(變體閘看得到配對) */
const DISCARD = { title: '是否放棄變更', body: '這份文件還有沒儲存的變更,放棄後無法復原。', confirmLabel: '放棄', doneTitle: '已放棄沒儲存的變更' }

/**
 * 「三種連結怎麼選」的對齊示範:審核意見的內文(最多兩行)+ 下方自己一行的「查看全部」。
 * 「查看全部」點了是展開整段意見 = 動作 → 原生 button;結果該出現在畫面上、這裡沒有那個畫面,不接(檔頭 demo-actions 慣例)。
 */
function CommentExcerpt({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex max-w-sm flex-col items-start gap-[var(--layout-space-tight)]">
      <p className="text-body line-clamp-2">差旅費比上季多了 18%,請補上出差行程與核銷單據;廠商報價只附了一家,依採購辦法需要三家比價,補齊後我再簽核。</p>
      {children}
    </div>
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

// ── WhenToUse — 何時使用 Button ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / WhenNotToUse(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Button/展示" name="預設">送出申請或儲存草稿</StoryLink>時，先決定哪個動作最重要。</li>
          <li>空間有限且圖示容易辨識，可用<StoryLink kind="Design System/Components/Button/展示" name="純圖示">純圖示按鈕</StoryLink>，並提供讀屏名稱。</li>
          <li>尚未符合條件時<StoryLink kind="Design System/Components/Button/展示" name="停用">說明原因</StoryLink>。送出後仍在處理時，顯示<StoryLink kind="Design System/Components/Button/展示" name="載入中">載入進度</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>純粹前往其他頁面時，用帶有網址的連結，保留另開分頁等操作。</li>
          <li>無法點擊的頭像或圖示直接顯示，避免讓人誤以為按下有反應。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>同一層內容分頁用 Tabs。清單與看板擇一，用 SegmentedControl。</li>
          <li>「已解決」等狀態用 Tag，未讀數量用 Badge。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const VariantRule: Story = {
  name: '變體選擇',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="主要動作用 primary"
        note="每個操作區最多一個，讓使用者一眼找到下一步。"
      >
        <Button variant="primary" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
      </TutorialRule>

      <TutorialRule
        title="保留或放棄並列時用 secondary"
        note="兩個選項同等重要，會失去資料的那一項再加 danger。"
      >
        <ButtonGroup>
          <Button variant="secondary" onClick={done('已儲存草稿')}>儲存草稿</Button>
          <ConfirmAction {...DISCARD}>{(open) => <Button variant="secondary" danger onClick={open}>放棄變更</Button>}</ConfirmAction>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="一般動作預設用 tertiary"
        note="取消、匯出或卡片上的重複操作都不需要和主要動作爭取注意。"
      >
        <Button variant="tertiary" startIcon={Download} onClick={done('已匯出「Q3 訂單.csv」')}>匯出</Button>
      </TutorialRule>

      <TutorialRule
        title="工具列的輔助動作用 text"
        note="操作位置已經清楚時，可以省去按鈕外框。"
      >
        {/* 範例列靠左 → 選單 align="start"(elevation.spec.md「擺放」第 2 條) */}
        <DemoMenu align="start" items={SETTINGS_MENU}><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></DemoMenu>
      </TutorialRule>

      <TutorialRule
        title="可反覆開關的功能用 pressed"
        note="按一下全螢幕圖示，再按一次即可取消。切換互斥的檢視模式則用 SegmentedControl。"
      >
        <DemoToggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Maximize2} pressed={on} onClick={flip} aria-label="全螢幕" />}</DemoToggle>
      </TutorialRule>

      <TutorialRule
        title="內容中的文字動作用 link"
        note={<>依按鈕組、句中或獨立一行選外觀，詳見<StoryLink kind="Design System/Components/Button/設計原則" name="三種連結怎麼選">三種連結怎麼選</StoryLink>。工具列不用 link。</>}
      />
    </TutorialPage>
  ),
}

// 連結的三種樣子(button.spec.md「連結的三種樣子」,BL-432):依擺的位置選樣子,依點了做什麼選元素。
export const LinkShapeRule: Story = {
  name: '三種連結怎麼選',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="跟其他按鈕並排時用 link"
        note="保留和同列按鈕相同的高度與左右內距。"
      >
        <ButtonGroup>
          <Button variant="primary" startIcon={Plus} onClick={done('已建立「未命名專案」')}>建立專案</Button>
          <Button variant="link">匯入既有專案</Button>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="句子中加上 inline"
        note="字級和行高跟著內文，底線讓讀者不靠顏色也能找到可點的文字。"
      >
        <p className="text-body">
          已選取本頁全部 50 個。{' '}
          <Button variant="link" inline onClick={done('已選取全部 5,370 個項目')}>點此選取全部 5,370 個項目</Button>
        </p>
      </TutorialRule>

      <TutorialRule
        title="單獨一行時加上 standalone"
        note="拿掉左右內距，讓連結和上一段的文字靠齊。"
      >
        <CommentExcerpt><Button variant="link" standalone>查看全部</Button></CommentExcerpt>
        <ExampleCaption>✅ 審核意見下方的「查看全部」跟內文對齊</ExampleCaption>
        <CommentExcerpt><Button variant="link">查看全部</Button></CommentExcerpt>
        <ExampleCaption warn>❌ 按鈕型連結多了左右內距，文字會往內縮。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="展開內容用按鈕，前往別頁用連結"
        note={<>預設按鈕可執行展開、選取等動作。要前往別頁，用 <code>asChild</code> 包住 <code>&lt;a href&gt;</code>，讀屏會報讀為連結，也能開新分頁。</>}
      />
    </TutorialPage>
  ),
}

export const PrimaryRule: Story = {
  name: '主要按鈕限制',
  render: () => (
    <TutorialPage>
      <TutorialRule title="✅ 正確 — 唯一的 primary" note="儲存是主要動作，另存新檔是另一條路徑。">
        <ButtonGroup>
          <Button variant="primary" onClick={done('已儲存')}>儲存</Button>
          <Button variant="tertiary" onClick={done('已另存新檔')}>另存新檔</Button>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule title="❌ 兩個按鈕同樣突出" note="兩者都用 primary，就看不出預設的儲存方式。">
        <ButtonGroup>
          <Button variant="primary" onClick={done('已儲存')}>儲存</Button>
          <Button variant="primary" onClick={done('已另存新檔')}>另存新檔</Button>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="重複出現的操作用 tertiary"
        note="每張卡片都能開啟，把主要按鈕留給整頁的動作。"
      >
        {['官網改版', '設計系統'].map(name => (
          // 有框卡片列:左右 loose、上下 tight(同 chrome band 的內距組合,layoutSpace.spec.md 規則 1 / 規則 6)
          // 稽核 L055:有字的按鈕不用 xs(button.spec.md「xs 的專屬用途」:有 label 的 compact button 直接用 sm)
          // @layout-space-magic-ok: 卡片列內 名稱 ↔ 行內按鈕 12px(名稱 flex-1 撐滿、按鈕貼右,只在名稱很長時才當最小間隔)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
          <div key={name} className="border border-border rounded-md px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] flex items-center gap-3 min-w-40">
            <span className="text-body flex-1">{name}</span>
            <Button variant="tertiary" size="sm">開啟</Button>
          </div>
        ))}
      </TutorialRule>
    </TutorialPage>
  ),
}

export const DangerRule: Story = {
  name: '危險時機',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="確認後立即生效且無法復原"
        note="最後一步才使用 primary 搭配 danger。"
      >
        <ButtonGroup>
          <Button variant="primary" danger startIcon={Trash2} onClick={done('已永久刪除「舊版官網素材」')}>永久刪除</Button>
          <Button variant="tertiary">取消</Button>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="按下後還要再確認"
        note="用 secondary 搭配 danger。試著按「放棄變更」，仍可在確認框取消。"
      >
        <ButtonGroup>
          <Button variant="secondary" onClick={done('已儲存草稿')}>儲存草稿</Button>
          <ConfirmAction {...DISCARD}>{(open) => <Button variant="secondary" danger onClick={open}>放棄變更</Button>}</ConfirmAction>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="工具列裡的刪除"
        note="用 text 搭配 danger，保留後續確認。"
      >
        <ConfirmDelete noun="檔案" target="「舊版官網素材」">{(open) => <Button variant="text" danger size="sm" iconOnly startIcon={Trash2} aria-label="刪除" onClick={open} />}</ConfirmDelete>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const IconRule: Story = {
  name: '圖示語意',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="動作圖示放在文字前方"
        note="用 startIcon 表示「匯出」這個動作。"
      >
        <Button variant="tertiary" startIcon={Download} onClick={done('已匯出「Q3 訂單.csv」')}>匯出</Button>
      </TutorialRule>

      <TutorialRule
        title="展開箭頭放在文字後方"
        note="用 endIcon 表示按下後會有更多選項。"
      >
        <DemoMenu align="start" items={['只看我負責的', '只看未完成']}><Button variant="tertiary" endIcon={ChevronDown}>篩選條件</Button></DemoMenu>
      </TutorialRule>

      <TutorialRule
        title="純圖示選單省略箭頭"
        note="用 aria-label 說明用途，滑過或聚焦時自動顯示提示。"
      >
        <DemoMenu align="start" items={SETTINGS_MENU}><Button variant="tertiary" iconOnly startIcon={Settings} aria-label="設定選項" /></DemoMenu>
      </TutorialRule>

      <TutorialRule
        title="純圖示按鈕把計數疊在圖示右上角"
        note="使用 overlayBadge。若按鈕有文字，改用 badge 把數字排在文字旁。"
      >
        <DemoMenu align="start" title="通知 · 3 則" items={NOTIFICATIONS}>
          <Button
            variant="tertiary"
            size="sm"
            iconOnly
            startIcon={Bell}
            aria-label="通知 (3)"
            overlayBadge={<Badge count={3} variant="critical" />}
          />
        </DemoMenu>
      </TutorialRule>

      <TutorialRule
        title="更多操作放在群組末端"
        note={<>使用 MoreVertical，左側不加分隔線。哪些動作要收進選單，見<StoryLink kind="Design System/Patterns/Action Bar" name="溢出機制">操作列的溢出機制</StoryLink>。</>}
      >
        <ButtonGroup>
          <Button variant="text" size="sm" iconOnly startIcon={Download} aria-label="匯出" onClick={done('已匯出「Q3 訂單.csv」')} />
          <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
          {/* 群組在範例區靠左 → 溢出選單 align="start"(預設 end 時選單往左伸出畫面、被推回 8px,左緣對不齊觸發鈕) */}
          <DemoMenu align="start" items={['移動到資料夾', { label: '複製一份', done: '已複製一份' }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" /></DemoMenu>
        </ButtonGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const OrderRule: Story = {
  name: '排序與對齊',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先排主要動作，再排輔助動作" note="按強調程度排序。同一等級內，危險動作排在一般動作之後。"
      >
        <ButtonGroup>
          <Button variant="primary" onClick={done('已發布文件')}>發布</Button>
          <Button variant="secondary" onClick={done('已儲存草稿')}>儲存草稿</Button>
          <ConfirmAction {...DISCARD}>{(open) => <Button variant="secondary" danger onClick={open}>放棄變更</Button>}</ConfirmAction>
          <Button variant="tertiary">預覽</Button>
          <Button variant="text">查看歷史</Button>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="水平排列時，主要按鈕靠外側"
        note="按鈕靠左就把主要動作放在最左，靠右時順序反過來。"
      >
        {/* 2026-10-20 R1b-T8:原本的說明是「靠左:表單送出;靠右:對話框底部」,不是 SSOT 的判準 —— 判準是這一列有沒有標題
            (patterns/action-bar/action-bar.spec.md:109),浮層頁腳靠右另由 dialog.spec.md:235 / overlay-surface.spec.md:237 規定 */}
        {/* 兩種對齊並列 = loose;每一列的 群組 ↔ 旁邊的說明 = tight(說明在替那一組命名,layoutSpace.spec.md 規則 3) */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] w-full">
          <div className="flex items-center gap-[var(--layout-space-tight)]">
            <ButtonGroup align="start">
              <Button variant="primary" onClick={done('已確認送出')}>確認</Button>
              <Button variant="tertiary">取消</Button>
            </ButtonGroup>
            <ExampleCaption>沒有標題 → 靠左，primary 最左（表單頁底、頁面步驟列）</ExampleCaption>
          </div>
          <div className="flex items-center justify-between w-full">
            <ExampleCaption>有標題（標題在左）或浮層頁腳 → 靠右，primary 最右</ExampleCaption>
            <ButtonGroup align="end">
              <Button variant="tertiary">取消</Button>
              <Button variant="primary" onClick={done('已確認送出')}>確認</Button>
            </ButtonGroup>
          </div>
        </div>
      </TutorialRule>

      <TutorialRule
        title="垂直排列時，主要動作放最上方" note="整組按鈕撐滿容器，方便從上往下操作。"
      >
        <div className="w-[200px]">
          <ButtonGroup orientation="vertical">
            <Button variant="primary" onClick={done('已確認送出')}>確認送出</Button>
            <Button variant="tertiary">取消</Button>
          </ButtonGroup>
        </div>
      </TutorialRule>

      <TutorialRule
        title="工具列的分組與排序"
        note={<>分隔線與更多操作的位置見 <StoryLink kind="Design System/Patterns/Action Bar" name="排列與結構">操作列的排列與結構</StoryLink></>}
      />
    </TutorialPage>
  ),
}
