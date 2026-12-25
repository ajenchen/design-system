// @story-baseline: packages/design-system/src/patterns/element-anatomy/item-anatomy.stories.tsx#RowRemovalFocus
import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Empty } from '@/design-system/components/Empty/empty'
import { Field, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Tag } from '@/design-system/components/Tag/tag'
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'
import { ItemAvatar, ItemContent, ItemSuffix, ROW_TEXT_PADDING } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { done } from '@/design-system/stories-helpers/examples/demo-actions'
import { demoPersonPhoto, samplePersonCard, type DemoPersonName } from '@/design-system/stories-helpers/scene/person-card'
import { cn } from '@/lib/utils'

/**
 * 專案成員:邀請欄 + 已加入的人,每人一列的名單 —— 範例裡「把東西分享給誰」時用這一份;整張資料表的成員管理見 Dialog「專案設定」的「成員」。
 *
 * 消費者:Item Anatomy「分享名單:角色選擇器與移除確認」(整塊 `ProjectMembers`)、「列後面的三個位置」成員名單
 * (`InviteRow` + `RemoveMemberConfirm`,列尾是 ×)、Dialog「專案設定」(角色選項 `MEMBER_ACCESS_OPTIONS`、名單資料、`RemoveMemberConfirm`)。
 *
 * 放進對話框時不配頁尾:改權限、移除都是改了就生效,沒有要一起確認的動作;關閉靠標題列 ×
 * (user 2026-12-12「我認為圖二不用footer」,BL-448;dialog.spec.md「Footer 按鈕」)。
 *
 * ── 消費的 SSOT ──
 * - 規格:patterns/element-anatomy/row-suffix.spec.md「列尾移除:要不要先確認」、item-anatomy.spec.md「兩種閱讀模式」、components/Dialog/dialog.spec.md「疊層」
 * - 元件:ItemAvatar / ItemContent / ItemSuffix、DropdownMenu(角色)、Field + Input(邀請)、Dialog(移除前確認)
 */
export type MemberAccess = 'admin' | 'editor' | 'viewer'
const ACCESS_LABEL: Record<MemberAccess, string> = { admin: '管理員', editor: '編輯者', viewer: '檢視者' }
/** 角色選項(名單的選單與表格的角色格同一份) */
export const MEMBER_ACCESS_OPTIONS = (['viewer', 'editor', 'admin'] as const).map((value) => ({ value, label: ACCESS_LABEL[value] }))

/** 說明那一行 = 辨認用的短資料(職稱 · 信箱;外部協作者加到期日)→ 快速找(item-anatomy.spec.md「兩種閱讀模式」) */
export type ProjectMember = { id: string; name: DemoPersonName; role: string; email: string; access: MemberAccess; external?: boolean; joined: string; expires?: string }

export const PROJECT_MEMBERS: ProjectMember[] = [
  { id: 'ada', name: 'Ada Chen', role: '設計主管', email: 'ada.chen@acme.com', access: 'admin', joined: '2026-03-02' },
  { id: 'bob', name: 'Bob Wang', role: '後端工程師', email: 'bob.wang@acme.com', access: 'editor', joined: '2026-03-09' },
  // 外部協作者:名字後面一枚「外部」標籤;說明多一段到期日(窄的容器裡會換成兩行,頭像與列尾仍留在前兩行中間)
  { id: 'carol', name: 'Carol Lee', role: '品牌顧問', email: 'carol.lee@northwind.studio', access: 'viewer', external: true, joined: '2026-09-14', expires: '2026-12-31' },
  { id: 'dave', name: 'Dave Lin', role: 'QA 工程師', email: 'dave.lin@acme.com', access: 'viewer', joined: '2026-05-18' },
]
export const memberDescription = (m: ProjectMember) => [m.role, m.email, m.expires && `${m.expires.slice(5).replace('-', '/')} 到期`].filter(Boolean).join(' · ')
export const externalTag = (m: ProjectMember) => (m.external ? <Tag size="sm">外部</Tag> : undefined)

// 名單每一列的接力落點 = 角色選擇器(移除後焦點接到下一列的角色選擇器;collection-removal-focus.ts 的 selector)
const MEMBER_ROLE_SELECTOR = '[data-member-role]'

/**
 * 移除成員的確認框:只有一件事 → sm;開著時內容不變 → hug;後果句綁成說明(dialog.spec.md「A11y 預設」)。
 * 取消 / Esc:焦點回到開啟它的那一顆(Dialog 預設;開啟者在已收起的選單裡 → 還給選單的觸發鈕)。
 * 標題寫動作 + 對象、內文寫後果、寫名字不用代名詞(row-suffix.spec.md「列尾移除:要不要先確認」的「確認框怎麼寫」)。
 */
export function RemoveMemberConfirm({ project = '官網改版', member, open, onOpenChange, onConfirm }: {
  project?: string
  member: ProjectMember | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (event: React.MouseEvent<HTMLButtonElement>) => void
}) {
  const consequenceId = React.useId()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent height="hug" width="sm" aria-describedby={consequenceId}>
        <DialogHeader>
          <DialogTitle>移除 {member?.name}？</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p id={consequenceId} className="text-body">{member?.name} 將無法再開啟「{project}」，之後要重新邀請才能加回。</p>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" danger onClick={onConfirm}>移除</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 邀請欄:一個 Email 欄位 + 「邀請」。需要填的只有 Email、唯一擋住送出的是它空白 → 表單 + 送出鈕,
 * 空白時「邀請」停用(form-validation.spec.md「Submit Button 狀態」第三列「需要填的欄位只有一個」,寫法照同段:hook 的 soleRequiredField 算、
 * `type="submit"`;在欄位裡按 Enter 也送出);寄出後清空,接著邀下一位。
 * - 格式不對照樣可按,在這一欄下面報錯(同段「格式、長度等其他條件一律可按」);`noValidate` 關掉瀏覽器自己的提示,只留這一則。
 *   空白不報錯:邀請只是這一塊的其中一件事,經過這一欄不等於要邀請。
 * - 欄位 → 「邀請」= tight(layoutSpace.spec.md 總原則 ①「操作它」:「邀請」送出的就是這一欄),不是 action-bar.spec.md「搜尋框 / 標題」那種並列的操作群。
 *   `items-start`:錯誤長在欄位下面時,「邀請」留在欄位那一行。
 */
export function InviteRow({ inputRef, placeholder }: { inputRef: React.Ref<HTMLInputElement>; placeholder: string }) {
  const form = useFormValidation({
    initialValues: { email: '' },
    soleRequiredField: 'email',
    validate: { email: (v) => (!String(v).trim() || /^\S+@\S+\.\S+$/.test(String(v)) ? undefined : 'Email 格式不正確') },
    onSubmit: (): void => { done('已寄出邀請')(); form.reset() },
  })
  return (
    <form noValidate onSubmit={form.handleSubmit} className="flex items-start gap-[var(--layout-space-tight)]">
      <Field invalid={!!form.errors.email} className="flex-1">
        <Input ref={inputRef} type="email" aria-label="以 Email 邀請成員" placeholder={placeholder} {...form.getInputProps('email')} />
        <FieldError>{form.errors.email}</FieldError>
      </Field>
      <Button type="submit" variant="tertiary" disabled={form.submitDisabled}>邀請</Button>
    </form>
  )
}

/**
 * 整塊:上方邀請欄,下方每一列 = 大頭像 + 名字(medium;外部協作者名字後面一枚「外部」)+ 職稱 · 信箱 + 列尾的角色選擇器。
 * 直接放進 `DialogBody` 或分頁內容;四邊留白由它們給。名單住在放它的地方:對話框關掉、切到別的分頁都會卸載這一塊,改過的角色要留著。
 * - 對話框本身就是看得出邊界的容器:邀請欄與名單在同一個容器裡,名單外不再另外包框(像選單)。
 * - 列:成員名單 = 快速找 → `ROW_TEXT_PADDING.scanning.md`(上下 = (欄位高 − 第一行行高)/2)、ItemContent `mode="scanning"`、
 *   頭像查表 32、頭像到文字 12、左右 0(留白歸對話框主體)。
 * - 角色選擇器:檢視者 / 編輯者 / 管理員 單選,最下面隔一條線放「移除」(破壞性,紅字)→ 疊一層確認框,按「移除」才移出;
 *   沒有草稿可以反悔(改了就生效),所以移除一定先確認(row-suffix.spec.md「列尾移除:要不要先確認」)。
 * - 焦點:確認移除 → 下一列的角色選擇器 → 上一列的 → 邀請欄;取消 / Esc → 回到開啟它的那個角色選擇器(Dialog 預設還給開啟者)。
 */
export function ProjectMembers({ project = '官網改版', members, onMembersChange }: {
  project?: string
  members: ProjectMember[]
  onMembersChange: React.Dispatch<React.SetStateAction<ProjectMember[]>>
}) {
  const [pending, setPending] = React.useState<ProjectMember | null>(null)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const listRef = React.useRef<HTMLUListElement>(null)
  const inviteRef = React.useRef<HTMLInputElement>(null)
  const setAccess = (member: ProjectMember, access: MemberAccess) => {
    onMembersChange((list) => list.map((m) => (m.id === member.id ? { ...m, access } : m)))
    done(`${member.name} 改為${ACCESS_LABEL[access]}`, 'neutral')()
  }
  const askRemove = (member: ProjectMember) => {
    setPending(member)
    setConfirmOpen(true)
  }
  const remove = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!pending) return
    // 確認框還開著時呼叫:以「確認框關閉後焦點要回去的那一顆」(這一列的角色選擇器)為基準,落點交給確認框關閉那一步 ——
    // 下一列的角色選擇器 → 上一列的 → 邀請欄(ds-canonical/references/keyboard-model-canonical.md「鍵盤移除接力」)
    focusAfterCollectionRemoval(listRef.current, { removed: event.currentTarget, fallback: inviteRef.current, selector: MEMBER_ROLE_SELECTOR })
    onMembersChange((list) => list.filter((m) => m.id !== pending.id))
    setConfirmOpen(false)
    done(`已將 ${pending.name} 移出「${project}」`, 'neutral')()
  }
  return (
    <>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <InviteRow inputRef={inviteRef} placeholder="輸入同事的 Email 邀請加入專案" />
        {members.length > 0 && (
          <ul ref={listRef} aria-label={`已加入「${project}」的人`} className="flex flex-col">
            {/* 列的 key 用資料 id(用索引當 key,移除前面的列後焦點會停在另一筆資料的選擇器上 —— keyboard-model-canonical.md「鍵盤移除接力」) */}
            {members.map((member) => (
              // 頭像到文字 12、左右 0(item-anatomy.spec.md「消費元件預設」頁面列表);上下 = 快速找那一排的共用寫法
              <li key={member.id} className={cn('flex items-start gap-3', ROW_TEXT_PADDING.scanning.md)}>
                <ItemAvatar mode="block" src={demoPersonPhoto(member.name, 64)} alt={member.name} hoverCard={samplePersonCard({ name: member.name, subtitle: member.role, avatarSrc: demoPersonPhoto(member.name, 96) })} />
                <ItemContent mode="scanning" className="flex-1" label={member.name} labelClassName="font-medium" labelEndContent={externalTag(member)} description={memberDescription(member)} />
                {/* 與字的最小距離 = 右邊的留白(列給 0,由對話框主體給 loose);列距 12(gap-3)→ 兩個都傳(spec「列的右端後綴與內容的最小距離」) */}
                <ItemSuffix rowPaddingEnd="var(--layout-space-loose)" rowColumnGap="0.75rem">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="text" size="sm" endIcon={ChevronDown} data-member-role aria-label={`${member.name} 的權限:${ACCESS_LABEL[member.access]}`}>
                        {ACCESS_LABEL[member.access]}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuRadioGroup value={member.access} onValueChange={(v) => setAccess(member, v as MemberAccess)}>
                        {/* 只列角色名:權限的解釋是要讀完的句子,不放進這份快速找的選單(item-anatomy.spec.md「兩種閱讀模式」) */}
                        {MEMBER_ACCESS_OPTIONS.map((o) => <DropdownMenuRadioItem key={o.value} value={o.value}>{o.label}</DropdownMenuRadioItem>)}
                      </DropdownMenuRadioGroup>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-error" onSelect={() => askRemove(member)}>移除</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </ItemSuffix>
              </li>
            ))}
          </ul>
        )}
      </div>
      {/* 清空:空狀態那一塊的上緣是邀請欄(別的內容)→ 靠上、上下各 2 × --layout-space-bottom,由 Empty 給(empty.spec.md「垂直定位」無框那一列)。
          放在上面那層間距容器的外面:邀請欄底 → 空狀態頂只有 Empty 自己的那一段,不再疊一個清單間距 */}
      {members.length === 0 && <Empty placement="page" title="還沒有其他人加入" description="在上方輸入同事的 Email 邀請加入。" />}
      {/* 確認框疊在所在的對話框上(dialog.spec.md「疊層」;Esc 只關最上層) */}
      <RemoveMemberConfirm project={project} member={pending} open={confirmOpen} onOpenChange={setConfirmOpen} onConfirm={remove} />
    </>
  )
}
