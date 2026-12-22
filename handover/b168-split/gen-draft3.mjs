// 第三步:覆蓋表理由逐列先引原話片段、問根因那則補落實處、使用端影響表沿用已修好的版本
import { readFileSync, writeFileSync } from 'node:fs'
const path = process.argv[2]
const d = JSON.parse(readFileSync(path, 'utf8'))
const reasons = [
  '「這題先放在 backlog 之後再做」:原本暫緩;2026-12-21 user 說要開啟這個設計(source[1])解除暫緩,規格出處記擱置與重開',
  '「我的ds待辦是否有一個 split button 的設計」是問句;答:有,即本項 BL-008,規格出處逐字記下',
  '「目前有其他人正在本機修改ds」:只加新資料夾與一個字表鍵、不改既有元件,在獨立分支 pkg/b168-split 做,不碰別人在改的檔',
  '「我目前想要開啟這個設計」:當天解除暫緩開工;「應該很獨立不影響本機才對」:只新增 components/SplitButton/ 與一個字表鍵,不改任何既有元件',
  '「支援 primary, secondary, tertiary 和 icon only 的 text 按鈕」:四型都做,有字的 variant primary / secondary / tertiary,只有圖示的 variant text(iconOnly),規格「四型的組成」表逐型寫',
  '「之間間隔1px」:primary 兩半是有字的 Button 加只有圖示的箭頭鈕,整組 gap-px(瀏覽器實測接縫 +1)',
  '「且交接處沒有圓角」:主鈕 rounded-e-none、箭頭鈕 rounded-s-none,只有交接處兩邊是直角',
  '「之間視覺上看其來是共用粘接處的邊框」:箭頭鈕 -ms-px 往回疊 1px,兩半共用交接處那一條框(瀏覽器實測接縫 −1)',
  '「不需要有間隔」「寬度直接取決於 icon 寬度，不會再有多餘內距」:text 型不留間隔,箭頭鈕寬 = 箭頭寬(10;lg 12)、高 = 按鈕高、沒有內距(瀏覽器實測 10×28)',
  '「你可以研究查證」:世界級對照逐家讀一手原始碼並附連結(benchmark-citation 綠),規格出處逐字記下',
  '「以上是 ds 的範疇不是workspace」:落在 DS repo,workspace 不改',
  '「圖示型的感覺要用小的」「查證一下」:查證後提案四型都用 DS 下拉箭頭(盒 10 / lg 12,與有字的選單鈕同一顆),user 回可以(source[4])',
  '「可以」:同意上一則 AI 提案「四型都用 DS 下拉箭頭」,照做',
  '「所以目前的定義都合理嗎」是問句;答:逐條附一手來源,沒有 user 原話的(滑過往上疊、選單最窄的讀法、只停整組、不提供載入中)標【AI 推導】',
  '「誰說最窄跟觸發按鈕一樣寬」是質疑;改正:選單最窄不是觸發鈕寬,是 DS 動作選單最窄 180 與整組寬取大',
  '「有一個最小寬度在吧」:有,DS 動作選單最窄 180(DROPDOWN_MENU_MIN_WIDTH_PX),規格「選單」寫明',
  '「你有查證過」:Carbon 原始碼讀過(選單寬 = 整組寬、整組最窄 160),出處連結在對照表',
  '「carbon真的跟我們情境類似」「就參考他的」:參考 Carbon 的主要型空 1px、選單以整組為基準;不照抄的(浮層間距 8、最窄 180、內容長再變寬)照 DS 既有定案',
  '「主鈕永遠做主動作，箭頭會打開下拉選單」:主鈕點了直接執行,只有箭頭那一半是選單的觸發鈕、開選單',
  '「選單可以與整組為定為基準」:選單量整組的位置,往回移到整組起始邊(alignOffset)、最窄 = 整組寬(minWidth)',
  '「寬度就是按照ds規則」:寬度照 DS 動作選單的規則(最窄 180、內容長再變寬),只把基準換成整組',
  '「讓他在版本168安排這個元件」「確認一下這個元件的分類和命名」:排 0.1.0-beta.168(變更帳本 0.1.0-beta.168/SplitButton);分類 = Button 家族、名字 SplitButton,理由與三重 test 寫在規格',
  '「我已經給你repo了」:照做,由 TT session 在 DS repo 實作並合回,不再交給別的 session',
]
const qc = d.backlog[0].quoteCoverage
if (qc.length !== reasons.length) throw new Error(`覆蓋表 ${qc.length} 列、理由 ${reasons.length} 條`)
qc.forEach((row, i) => { row.reason = reasons[i] })
// 規格核對判定寫回(work-process「每一包」第 2 點):報告第一節表逐列判「做到」,列號 = 覆蓋表順序;寫回前逐列對報告節錄的原話(…分段,每段都要在那一列的 sentence 裡)
const REVIEW_PATH = 'tmp/merge168/split/split-review.md'
const reviewText = readFileSync(`/home/user/ajenchen/design-system/${REVIEW_PATH}`, 'utf8')
const reviewHeading = (reviewText.match(/^## (一、[^\n]*逐句覆蓋判定)\s*$/m) ?? [])[1]
if (!reviewHeading) throw new Error('核對報告找不到第一節(逐句覆蓋判定)')
const reviewSection = reviewText.split(`## ${reviewHeading}`)[1].split(/^## /m)[0]
const reviewRows = reviewSection.split('\n').map((l) => l.match(/^\| (\d+) \| (.+?) \| (做到|漏做|做錯|做多) \|/)).filter(Boolean)
if (reviewRows.length !== qc.length) throw new Error(`核對報告第一節 ${reviewRows.length} 列、覆蓋表 ${qc.length} 列`)
const REVIEWER = '規格核對者(work-process「每一包」第 2 點;沒參與 split 實作;ad916b2dcb381f1a0,2026-12-21)'
reviewRows.forEach(([, n, quote, verdict], i) => {
  if (Number(n) !== i + 1) throw new Error(`核對報告第 ${i + 1} 列的列號寫 ${n}`)
  if (verdict !== '做到') throw new Error(`核對報告第 ${n} 列判「${verdict}」,不是做到 —— 不寫回`)
  const miss = quote.split('…').map((q) => q.trim()).filter(Boolean).filter((q) => !qc[i].sentence.includes(q))
  if (miss.length) throw new Error(`核對報告第 ${n} 列的原話節錄對不上覆蓋表第 ${i + 1} 列:${miss.join(' / ')}`)
  qc[i].review = { verdict: '做到', by: `${REVIEWER}:${REVIEW_PATH}「${reviewHeading}」第 ${n} 列` }
})
// 問根因那則:根因(撐滿的欄位在對話框最後時拿到結論留白 48)落在版面間距規則第 2 條(BL-775)
const ROOT = /root ?cause|根因/i
const LANDING = 'packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md'
const landLine = readFileSync(`/home/user/ajenchen/design-system/${LANDING}`, 'utf8').split('\n').findIndex((l) => l.includes('**撐滿剩下高度的欄位**是唯一一格只看底的')) + 1
if (!landLine) throw new Error('落實處找不到')
for (const mark of d.nonTaskPrompts) {
  if (!ROOT.test(mark.quote)) continue
  mark.landing = `${LANDING}:${landLine}`
  mark.reason = 'workspace 訊息中心批次匯入對話框底部間距(TT session 在 workspace 處理,PR #190 改成 16);追問的根因 = DS 對話框主體只看最後一個東西,撐滿剩下高度的欄位不算一整塊而拿到結論留白 48,由 DS 登記 BL-775,落在版面間距規則第 2 條;不是本項任務'
}
// 句型像追問的非任務標記逐則確認(正本號 = 正本現有長度 + 本草稿裡的位置)
const baseLen = JSON.parse(readFileSync('/home/user/ajenchen/design-system/governance/backlog/items.json', 'utf8')).nonTaskPrompts.length
const idx = (start) => { const i = d.nonTaskPrompts.findIndex((m) => m.quote.startsWith(start)); if (i < 0) throw new Error('找不到:' + start); return baseLen + i }
const NOT = [
  ['那為何 header沒有放排序的 icon', 'workspace 訊息中心表格示意圖的設計提問;查出的是訊息中心自己的事(表格沒宣告排序、只重送沒收到的人會開新單,歸訊息中心負責人),DS 表格照規格運作,DS 沒有要追的事'],
  ['我不是說過樣式先不要動嗎', 'workspace 的糾正:TT session 誤開改寄件人字重的 PR(workspace #187,已關、通知負責人);DS 沒有要追的事'],
  ['為何不用#?', 'workspace 重送示意圖的設計提問;查到 DS 步驟元件規格本來就寫「時間軸的歷史紀錄不用步驟元件」、Timeline 是規格已記的未做元件,沒有新的 DS 缺陷'],
  ['為何分水嶺是23px', '問 DS 表格第一行高度 23 與前綴槽 24 的由來;回答照既有規格解釋,實量吻合,沒有查出缺陷'],
  ['用24,此外為何等待中的skeleton', 'workspace Edit with AI 等待中灰條的間距:TT session 在 workspace 把灰條包進一行字高的格子造成不等距,已在 workspace 修;DS 段落灰條照規格,DS 沒有要追的事'],
  ['為何不能只要點擊按鈕就是開著選單', 'workspace Edit with AI 按鈕行為的設計提問;採用 user 的做法,只改 workspace(PR #198);DS 下拉選單觸發鈕的慣例針對不能打字的選單,不變'],
  ['「我剛查完 Storybook', 'workspace Storybook 產品資料夾層級的討論(貼回 AI 回覆再問);只改 workspace(PR #201),DS 沒有要追的事'],
  ['為何流程只有一個範例但可以用資料夾樣式', 'workspace Storybook 舊版截圖的提問;已改回,只動 workspace(PR #201),DS 沒有要追的事'],
]
d.backlog[0].evidenceAdd.push(...NOT.map(([q, why]) => `found-by/not-user-followup:nonTaskPrompts[${idx(q)}] ${why}`))
const layoutIdx = idx('你確定你有按照 layout space設計原則')
d.backlog.push({ id: 'BL-775', evidenceAdd: [`found-by/user-followup:nonTaskPrompts[${layoutIdx}] workspace 批次匯入對話框底部間距被追問(同 session 接著兩則再追問到根因):查出 DS 對話框主體最後是撐滿剩下高度的欄位時拿到結論留白 48,應跟左右一樣 16;即本項,落在 packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md 規則 2「撐滿剩下高度的欄位」那句`] })
// 使用端影響:變更帳本在 packages/design-system/package.json 的 files 裡、隨套件發,照列;沒 GitHub / 只有 npm 兩欄寫完整
const NOGH = '跟有 GitHub 時一樣:檔案在 npm 套件裡,不需要 GitHub'
const NPM = '跟有 GitHub 時一樣:檔案在 npm 套件裡,只連得到 npm 也拿得到、行為相同'
d.consumerImpact = d.consumerImpact.map((r, i) => ({ ...r, noGithub: i === 0 ? '同 GitHub 環境(元件在 npm 套件裡,不需要 GitHub)' : NOGH, npmOnly: NPM }))
writeFileSync(path, JSON.stringify(d, null, 2) + '\n')
console.log('ok', qc.length, d.nonTaskPrompts.filter((m) => m.landing).map((m) => m.at + ' ' + m.landing))
