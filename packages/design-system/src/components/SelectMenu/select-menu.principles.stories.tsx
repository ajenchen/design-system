// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// v3 canonical(2026-05-01):≥ 2 stories(UsageGuidance + CompositionRules)取代原
// escape rationale,對齊 Polaris/Material/Ant 共識 internal primitive 仍應教 consumer pattern。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, TutorialSection, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SelectMenu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <div className="max-w-prose">
          <p>適合 SelectMenu 的真實業務場景(點擊跳轉「展示」頁範例):</p>
          <TutorialList>
            <li><StoryLink kind="Design System/Components/SelectMenu/展示" name="單選">議題狀態欄位擇一指派(單選)</StoryLink></li>
            <li><StoryLink kind="Design System/Components/SelectMenu/展示" name="搜尋">數百人組織選負責人,輸入過濾(搜尋)</StoryLink></li>
            <li><StoryLink kind="Design System/Components/SelectMenu/展示" name="多選">工單同時貼多個標籤(多選)</StoryLink></li>
            <li><StoryLink kind="Design System/Components/SelectMenu/展示" name="多選 + 搜尋">大量標籤庫中過濾並複選(多選 + 搜尋)</StoryLink></li>
            <li><StoryLink kind="Design System/Components/SelectMenu/展示" name="按鈕觸發">議題清單工具列的「標籤」篩選:勾了就生效、可搜尋、底部「管理標籤」(按鈕觸發,直接用 SelectMenu)</StoryLink></li>
          </TutorialList>
        </div>
      </UsageSection>

      <UsageSection kind="whenNot">
        <div className="max-w-prose">
          <p>觸發點是欄位 → 用 Select / Combobox / PeoplePicker;只有觸發點是按鈕時才直接用 SelectMenu。直接使用前先確認:</p>
          <TutorialList>
            <li>結果寫回表單欄位 → 透過 Select / Combobox 等欄位元件,不直接用 SelectMenu</li>
            <li>每一列都是動作或開關、也不需要搜尋框或底部按鈕 → 用 DropdownMenu</li>
            <li>要「組好再按套用」才生效,或需要拖曳排序、列內按鈕 → 用 Popover 面板(判準:Popover 設計規格「按鈕彈出的清單:選單、選單型清單、面板」)</li>
          </TutorialList>
        </div>
      </UsageSection>

      <UsageSection kind="siblings">
        <div className="max-w-prose">
          <p>SelectMenu vs Command — 兩者都 keyboard-navigable + 搜尋,但 mental model 不同:</p>
          <TutorialList>
            <li><strong>SelectMenu(本元件)</strong>—form-input dropdown;結果寫回 form value(read selected)</li>
            <li><strong>Command</strong>—命令面板;結果是執行某 action(non-form)</li>
          </TutorialList>
          <p className="text-fg-muted">判斷:結果回 form value → SelectMenu;結果觸發 action → Command。</p>
        </div>
      </UsageSection>
    </TutorialPage>
  ),
}

// ── CompositionRules — SelectMenu 三個 consumer pattern(對齊 Material Select / Polaris Combobox idiom)──────

export const CompositionRules: Story = {
  name: '組合規則',
  render: () => (
    <TutorialPage>
      <TutorialSection title="Select:單選下拉">
        <div className="max-w-prose">
          <p>已知選項清單 + 單選回 form → <StoryLink kind="Design System/Components/Select/展示" name="四模式">Select</StoryLink>(內部 SelectMenu + cmdk + MenuItem)。對齊 Material <code>Select</code> / Ant <code>Select</code> idiom。</p>
          <TutorialList>
            <li>典型場景:Country picker / Status selector / Priority dropdown</li>
            <li>判斷:選項 ≤ 20 + 不需搜尋 → Select(可選 searchable mode 啟用搜尋)</li>
          </TutorialList>
        </div>
      </TutorialSection>

      <TutorialSection title="Combobox:多選 + 搜尋 + 可建立新值">
        <div className="max-w-prose">
          <p>多選 + 大量選項需搜尋 + 可創新 tag → <StoryLink kind="Design System/Components/Combobox/展示" name="四模式">Combobox</StoryLink>。對齊 GitHub Label picker / Linear Multi-assignee / Notion Multi-select idiom。</p>
          <TutorialList>
            <li>典型場景:Tag picker / Multi-assignee / Filter chips multi-value</li>
            <li>單行模式自動接 OverflowIndicator(<code>+N</code>)避免 tag wrap</li>
          </TutorialList>
        </div>
      </TutorialSection>

      <TutorialSection title="PeoplePicker:選人員 + 頭像">
        <div className="max-w-prose">
          <p>選人員(單 / 多)+ 渲染 avatar + 名稱 + role → <StoryLink kind="Design System/Components/PeoplePicker/展示" name="單人">PeoplePicker</StoryLink>。對齊 Slack mention / Linear assignee / Asana people-search idiom。</p>
          <TutorialList>
            <li>典型場景:Task assignee / Document collaborator / Workspace member invite</li>
          </TutorialList>
        </div>
      </TutorialSection>

      <TutorialSection title="按鈕觸發:直接用 SelectMenu">
        <div className="max-w-prose">
          <p>工具列上一顆按鈕打開一份「從一組值裡挑、勾了就生效」的清單,而且要搜尋框或底部按鈕 → <StoryLink kind="Design System/Components/SelectMenu/展示" name="按鈕觸發">直接用 SelectMenu</StoryLink>,按鈕放在它裡面當觸發點。對齊 Primer 非 modal SelectPanel(勾了自動儲存、底部可放附加動作的按鈕或連結)。</p>
          <TutorialList>
            <li>典型場景:議題清單的「標籤」篩選、行事曆的「來源」(顯示 / 隱藏各個來源)</li>
            <li>底部只放附加動作(新增來源、管理標籤);不放「套用」—— 要套用就是 Popover 面板</li>
            <li>全選對這份清單沒有意義(例如顯示 / 隱藏來源)時關掉全選</li>
          </TutorialList>
        </div>
      </TutorialSection>

      <TutorialSection title="禁止 — 欄位觸發卻直接用 SelectMenu">
        <div className="max-w-prose">
          <p>觸發點是表單欄位時,一律透過 Select / Combobox / PeoplePicker —— 欄位的標籤、錯誤、清除鈕、已選值顯示都在它們身上。也不要自己用 Popover + Command 拼出一份長得像 SelectMenu 的清單(2026-12-03 前行事曆「來源」就是這樣拼的,列的左右內距與 SelectMenu 不同)。</p>
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}
