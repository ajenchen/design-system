// PeoplePicker — pure helpers extracted from `people-picker.tsx`(2026-05-18 file-size refactor)
//
// 抽出原因:`people-picker.tsx` 達 P1 file-size budget (500 lines)。本檔收 **不消費 component
// closure** 的純 helper（constant / pure function），讓主檔 ≤ 480。視覺 / behavior /
// user-facing API 完全未動 — 只是 module-level 邊界搬家。
//
// SSOT-bearing render logic(tagRenderer / selectedItemRenderer / 多人 stack 視覺等）仍留在
// `people-picker.tsx`,因為消費 Combobox / Select / state 等 closure。
//
// Hook `post_edit_contract_dispatcher.sh` 的 PeoplePicker 規則(lib `_peoplepicker_ssot_drift.sh`)不檢查本檔 — 因規則 cite spec.md row 的義務
// 在主檔 SSOT-bearing API 邊界處,本檔屬機械搬移。
import { nakedCellRowModeAlign } from '@/design-system/components/Field/field-wrapper'
import type { SelectOption } from '@/design-system/components/Select/select'
import { buildPersonProfileCard, resolvePerson, type PersonValue } from './person-display'

// ── Tag wrapper className SSOT ──────────────────────────────────────────────
//
// **2026-05-15 Bug 1 fix(Claude+Codex Step 5 比稿 consensus)**:length=1 走 PersonDisplay
// (avatar+人名+ellipsis,per spec.md §C row 1)需要 width constraint chain;length>=2 走
// PersonAvatarTag stack overlap(per spec.md §D row 1)需要 negative margin overlap visual。
// 一個 static wrapper class 涵蓋兩 contract 不可能 — Combobox `OverflowTagList` 把 result 包
// `shrink-0`,如果 wrapper 還疊 `inline-flex` 就 intrinsic content-width → PersonDisplay
// truncate 無效(Bug 1 user 抓到越界蓋住 indicator)。
//
// **Why centralize**:M14 mechanical guard against future drift。任何人未來改 stack mode 邏輯,
// 必經此 helper(people-picker.tsx 動 `tagWrapperClassName` 時,hook `post_edit_contract_dispatcher.sh` 的 PeoplePicker 規則要求引用規格那一列)。
//
// **2026-05-15 SSOT alignment**(user 問單選 people picker 沒壞,難道沒有 SSOT):
// 單選 picker wrapper(`select.tsx#CustomSelectTriggerContent` selectedItemRenderer wrapper)= `flex-1 min-w-0 inline-flex items-center +
// nakedCellRowModeAlign` — proven working,canonical SSOT。本 helper 對齊 single SSOT,
// **不**自定一套(spec.md §C row 1 +「length=1 視覺 = 跟單人 closed 一致」+ §E「PersonDisplay
// 共享 renderer」)。
//
// `inline-flex items-center` 提供:wrapper 對 PersonDisplay flex container 適當 vertical centering,
//   不靠外層 tagArea items-center cascade(避免 wrapper 高度 collapse 不可控)。
// `nakedCellRowModeAlign` 提供:autoRow cell 內 first-line align(對齊既有 row geometry SSOT)。
//
// **禁加 overflow-hidden**:inner `<span truncate>` 自帶 overflow-hidden + text-overflow:ellipsis,
//   wrapper overflow-hidden 反而 clip 24px avatar(ItemPrefix h-[1lh]~20px slot 容不下)+ break inner
//   ellipsis trigger(圖一 + 圖二 root cause)。

// code-quality-allow: dead-export — SSOT primitive 公開供 future cross-file 消費 + hook
// `post_edit_contract_dispatcher.sh`(lib `_peoplepicker_ssot_drift.sh`)守 people-picker.tsx 的 tagWrapperClassName 改動
export const PEOPLE_PICKER_LENGTH1_WRAPPER_CLASS = `flex-1 min-w-0 inline-flex items-center ${nakedCellRowModeAlign}`
// 同一份、但只拿自己要的寬(`flex: 0 1 auto`,不撐 flex-1):旁邊有欄位內搜尋框時(getPeoplePickerTagWrapperClass 第二個參數)用。
// 單選欄位那一格是這一列唯一會長的東西,flex-1 = 吃滿;多人 1 位 × 欄位內搜尋時同一列還有搜尋框那一格(Combobox `flex-auto`,恆在),
// flex-1(基準寬 0)會跟它**平分**剩下的空間 —— 欄位稍窄名字就被切成「Alice C…」,旁邊明明還空著一大段(2026-10-07 實測:192px 欄位名字只拿到 37px,要 69px);
// 依內容寬時更只剩「A…」。只拿自己要的寬:放得下就整個名字、放不下才省略(= 單人關著的樣子,spec.md §C closed 列),剩下的給搜尋框。
// 名字讓位給搜尋框時(打開)這一格只剩頭像 + 原本名字前的間距,同一個 class 照樣成立;讓位後名字的寬由 Combobox `yieldedTagText` 併進搜尋框那一格。
const PEOPLE_PICKER_LENGTH1_BESIDE_SEARCH_WRAPPER_CLASS = `flex-initial min-w-0 inline-flex items-center ${nakedCellRowModeAlign}`

// code-quality-allow: dead-export — paired helper for SSOT primitive(同上 hook + future use rationale)
export function getPeoplePickerTagWrapperClass(selectedCount: number, besideInlineSearch = false): string {
  // 多人只選 1 位、搜尋框在欄位內(`searchIn='trigger'`)→ 名字那一格只拿自己要的寬(spec.md §C closed / open + inline-search 列,2026-10-07 待辦總帳 K4)
  if (selectedCount === 1 && besideInlineSearch) return PEOPLE_PICKER_LENGTH1_BESIDE_SEARCH_WRAPPER_CLASS
  return selectedCount === 1
    ? PEOPLE_PICKER_LENGTH1_WRAPPER_CLASS  // SSOT aligned to single picker wrapper(select.tsx#CustomSelectTriggerContent selectedItemRenderer wrapper)
    // length>=2 stack 視覺(spec.md §D row 1):圓形 avatar overlap + group/avatar selector for dismiss overlay。
    // 疊的量走 token `--avatar-stack-overlap`(components/Avatar/avatar.css;JS 雙生 avatar.tsx `AVATAR_STACK_OVERLAP_PX`),
    // 這裡不再寫字面值(2026-09-26 前是 「-ml-0.5」,與常數各寫一份、註解要求「兩處同改」= 假 SSOT)。
    // 疊放順序與「聚焦時升到最上層」由 Tag 列的 wrapper 負責(OverflowIndicator/overflow-tag-list.tsx `--overflow-tag-stack-z`;列容器 `TAG_ROW_CONTAINER_CLASS` 圈住)。
    : '-ml-[var(--avatar-stack-overlap)] first:ml-0 relative inline-flex group/avatar'
}

// ── Person → SelectOption mapping ───────────────────────────────────────────
//
// Issue 4(2026-05-10):forward person 的 description + avatar 給 Select(SelectOption schema
// 已 unified with SelectMenuOption per Issue 4)。先前 PeoplePicker single mode 透過 Select 開
// menu 時 dropdown row 只顯純文字 name(資訊弱)— 現透過 wrapper schema unify 直接帶 avatar /
// description 給 SelectMenu primitive 渲。
//
// 2026-05-18 fix(per user directive:所有 avatar hover 都要 ProfileCard + avatar.spec.md
// DS-wide canonical):dropdown menu items Avatar 必帶 hoverCard,跟 PersonDisplay / Tag
// avatar 對齊。漏掉 = user 抓到 PeoplePicker 選單內 avatar 沒有 namecard。
export function personToSelectOption(person: PersonValue, key: string = resolvePerson(person).name): SelectOption {
  const p = resolvePerson(person)
  return {
    value: key,
    label: p.name,
    avatar: { src: p.avatarUrl, alt: p.name, hoverCard: buildPersonProfileCard(p) },
    description: p.description,
    // 停用某一位(BL-059):照選單停用項同一套(select-menu.spec.md「邊界案例」Disabled option;原因不寫進 description)
    disabled: p.disabled,
    disabledReason: p.disabledReason,
  }
}

// ── 誰是誰 ──────────────────────────────────────────────────────────────────
//
// 兩邊都有 `id` 就比 `id`,否則比姓名(值可以只給姓名字串;people-picker.spec.md「邊界案例」同名)。
export function isSamePerson(a: PersonValue, b: PersonValue): boolean {
  const x = resolvePerson(a)
  const y = resolvePerson(b)
  return x.id && y.id ? x.id === y.id : x.name === y.name
}

/**
 * 同一位的兩筆(值與名單裡的,或值與記住的)→ 欄位與表單用的那一筆:名字相同就用名單那一筆;名字不同時照值,值沒寫的才用名單的補
 * (產品只存編號與名字,照片仍在)。
 */
export function mergeSamePerson(value: PersonValue, listed: PersonValue): PersonValue {
  if (typeof value === 'string' || value.name === resolvePerson(listed).name) return listed
  const written = Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined))
  return { ...resolvePerson(listed), ...written }
}

/**
 * 選單選項的識別值。平常就是姓名(表單送出、移除播報沿用);名單裡有兩位以上同名、`id` 不同的人時,那幾位改用 `id`,否則點第二位會選到第一位。
 * `unlisted` = 已選但不在這次名單裡的人:姓名沒被占用就留姓名;被同名的人占用了才改用 `id`。他的名字與頭像由 `selectedOptions`
 * 帶給欄位(選單沒有他那一列,Combobox / Select 查不到就會把識別值當名字畫出來、念出來,也沒有頭像)。
 * `isRemembered` = 這位在名單裡出現過、照 `id` 記住了:之後名單怎麼變都帶他本人的 —— 不看名單此刻有沒有同名的人,清單清空時就看不出來。
 * `selected` = 已選的值:同一位(同 `id`)的名字跟名單寫的不同時,欄位與表單照值,選單那一列照名單(people-picker.spec.md「邊界案例」)。
 */
export function indexPeople(listed: PersonValue[], unlisted: PersonValue[] = [], isRemembered: (person: PersonValue) => boolean = () => false, selected: PersonValue[] = []) {
  // 名單裡的那一筆 → 欄位要用的那一筆;只放名字不同的
  const renamed = new Map<PersonValue, PersonValue>()
  for (const value of selected) {
    for (const person of listed) {
      const own = isSamePerson(person, value) ? mergeSamePerson(value, person) : person
      if (own !== person) renamed.set(person, own)
    }
  }
  const idsByName = new Map<string, Set<string>>()
  for (const { name, id } of [...listed, ...renamed.values()].map(resolvePerson)) {
    if (id) idsByName.set(name, (idsByName.get(name) ?? new Set()).add(id))
  }
  const byKey = new Map<string, PersonValue>()
  const keyOf = (person: PersonValue): string => {
    const { name, id } = resolvePerson(renamed.get(person) ?? person)
    return id && (idsByName.get(name)?.size ?? 0) > 1 ? id : name
  }
  for (const person of listed) if (!byKey.has(keyOf(person))) byKey.set(keyOf(person), person)
  const renamedByKey = new Map([...renamed].map(([person, own]) => [keyOf(person), own]))
  const unlistedKeys = unlisted.map((person) => {
    const { name, id } = resolvePerson(person)
    const key = byKey.has(name) && id ? id : name
    if (!byKey.has(key)) byKey.set(key, person)
    return key
  })
  return {
    /** 名單裡的人 → 識別值 */
    keyOf,
    /** 已選的值 → 識別值 */
    keyOfValue(value: PersonValue): string {
      const match = listed.find((person) => isSamePerson(person, value))
      if (match) return keyOf(match)
      const at = unlisted.findIndex((person) => isSamePerson(person, value))
      return at >= 0 ? unlistedKeys[at] : resolvePerson(value).name
    },
    /**
     * 已選的人自己帶給欄位的名字與頭像(識別值相同時勝過選單那一列):名字跟名單寫的不同的;不在名單,而且記住過或有同名的別人
     * (在名單裡,或同樣已選)的。值自己帶的、從沒在名單出現過又沒有同名的人不算。停用與否照名單,不在名單的人拿得掉
     */
    selectedOptions: [
      ...[...renamed].map(([person, own]) => {
        const { disabled, disabledReason } = resolvePerson(person)
        return { ...personToSelectOption(own, keyOf(person)), disabled, disabledReason }
      }),
      ...unlisted.map((person, i): [string, PersonValue] => [unlistedKeys[i], person])
        .filter(([key, person]) => isRemembered(person) || key !== resolvePerson(person).name || listed.some((other) => resolvePerson(other).name === key))
        .map(([key, person]) => ({ ...personToSelectOption(person, key), disabled: undefined, disabledReason: undefined })),
    ],
    /** 識別值 → 欄位與表單用的人;找不到時就是那串字(值只給了姓名) */
    personOf: (key: string): PersonValue => renamedByKey.get(key) ?? byKey.get(key) ?? key,
    /** 識別值 → 選單那一列的人(照名單) */
    listedOf: (key: string): PersonValue => byKey.get(key) ?? key,
  }
}
