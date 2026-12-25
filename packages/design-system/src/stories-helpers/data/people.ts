/**
 * 範例人員照片名冊 —— 全 DS 範例裡「人」的臉只住這一份(M17;對外入口是 `stories-helpers/scene/person-card.tsx`)。
 *
 * 由來:user 2026-11-11「此外avatar的部分是否可以盡量都用真實圖片？目前的呈現方式也合規，但希望除了 avatar 本身元件與範例之外的範例可以美觀一點」。
 * 之前各檔自己寫 `https://i.pravatar.cc/48?u=<字串>`,字串雜湊到哪張臉沒人看過:目前登入者 Alan Chen 是女性臉、Alice 是男性鬼臉、
 * 設計原則頁的 Bob Lin 是幼兒、同一個 `u=bob` 同時給 Bob Lin 與 Bob Christopher Chen;另有 19 處只顯示縮寫。
 *
 * 規則(閘 `scripts/gates/static/demo-people-roster-invariant.mjs` 機械檢查):
 * 1. 網址一律 `https://i.pravatar.cc/<px>?img=<n>` —— px 只能一段數字且 ≤ 1000(取顯示尺寸 ×2),瀏覽器閘的本機替身
 *    (`scripts/lib/launch-browser.mjs` pravatarRoute)才接得上;不得省參數、不得亂數或時間(story-determinism)。
 * 2. 同一個人全 DS 同一張臉(名字 → 編號只有這一張表);同一支 story 檔裡不同人不共用臉。
 *    跨檔可以共用(可用的臉比名字少):例 Dialog 成員清單 25 人各一張,其中有些臉在別支檔是另一個人。
 * 3. 臉要在 24–32px 也認得出來:正面或四分之三側臉、看得到眼睛、單一成人、沒被杯子 / 手 / 帽子 / 墨鏡遮住、不是重度藝術處理;
 *    臉的性別觀感配名字(名字性別不明確的 Alex / Jamie / Yuki 依原頁用法)。不合格的臉列在 `DEMO_FACE_UNUSABLE`,名冊不得引用。
 * 4. 字串型人員值只會顯示縮寫(PeoplePicker/person-display.tsx `toPersonData`)—— 要顯示照片就傳人員物件(`demoPersonData`)。
 *
 * Avatar 元件自己的頁(components/Avatar/**)也走本名冊(2026-11-15 起;之前寫死 `?u=` 照片、不歸本名冊管):user 2026-11-11
 * 回覆第三批成品頁原話「第一題照你建議」= 採 AI 建議的甲(選項文字「Avatar 自己的頁面也改用名冊照片」)。示範「照片載入失敗」
 * 的那幾顆照舊用載不到的網址(RFC 保留網域 / 同源 404)或不給照片,那是在示範失敗,不是人員照片。
 */
export const DEMO_PERSON_PHOTO = {
  // ── 高曝光(目前登入者與名錄常客):各給最清楚的彩色正面臉 ──
  'Alan Chen': 59,
  'Ada Chen': 32,
  'Alice Chen': 26,
  'Bob Lin': 8,
  'Betty Wu': 45,
  張美真: 23,
  林伯彥: 13,
  // ── SAMPLE_PEOPLE 名錄其餘成員(Avatar 頁名片也吃這份) ──
  'Bob Wang': 51,
  'Carol Lee': 16,
  'Dave Lin': 60,
  'Alex Wang': 21,
  'Ben Liu': 54, // 2026-11-17:原 66 照剔除表不合格(手托腮擋臉)→ 換用到 Ben Liu 的檔裡沒人用的合格臉
  'Bella Wu': 36,
  // ── AppShell 示範 ──
  'Jamie Lin': 18,
  'Sophia Wang': 34,
  // ── DataTable 人員欄 ──
  'Alice Wonderland Wang': 21,
  'Bob Christopher Chen': 68,
  'Carol Liu': 34,
  'Alexander Hamilton Zhang': 69,
  'David Wu': 18,
  'Elizabeth Montgomery Johnson': 16,
  'Charlie Wu': 60,
  'Diana Huang': 43,
  // ── PeoplePicker ──
  'Eric Tsai': 12,
  'Fiona Lee': 47,
  'Carol Wu': 32, // 2026-11-17:原 19 照剔除表不合格(手指抵唇)→ 換同檔(PeoplePicker 設計原則)沒人用的合格臉
  'David Lee': 17,
  'Emma Yang': 5,
  // ── Menu ──
  'Carol Lin': 25,
  // ── HoverCard / OverflowIndicator / SelectMenu / SelectionItem 中文名錄 ──
  黃怡君: 47,
  王文彬: 18,
  李思妤: 44,
  吳冠霆: 54,
  蔡佳芸: 36,
  陳俊宇: 12,
  周思涵: 43,
  // ── Sidebar / Skeleton / motion token ──
  林雅婷: 44,
  陳柏翰: 51,
  張詠晴: 5,
  王俊傑: 70,
  陳小明: 64,
  陳美惠: 21,
  // ── ProfileCard 長姓名換行 ──
  'Alexander Benjamin Christopher Davidson-Williams III': 17,
  // ── Dialog 成員清單(25 人,清單內一人一張臉;其中 Ada Chen / Bob Wang / Carol Lee / Dave Lin 就是同一支檔「設定」對話框的四人,見 scene/project-members.tsx) ──
  'Charlie Lee': 70, // 2026-11-17:原 63 照剔除表不合格(黑白、深色眼鏡、畫面有第二人)→ 接手 70(原 Tom Liang;Charlie Lee 在 Dialog 的任務 / 留言範例也出現,留在清單)
  'Diana Kim': 43,
  'Ethan Park': 12,
  'Hana Yu': 47,
  'Ivan Sun': 8,
  'Julia Shen': 44,
  'Kevin Hsu': 54,
  'Lydia Cao': 36,
  'Nina Pan': 26,
  'Oscar Lo': 68,
  'Ray Tang': 69,
  'Uma Jiang': 34,
  'Victor Ren': 13,
  'Wendy Xia': 21,
  'Xavier Ma': 64,
  'Yuki Du': 23,
  'Zach Feng': 17,
  'Brad Fan': 18,
  'Cathy Miao': 25,
} as const satisfies Record<string, number>

/** 名冊裡的人名 —— 打錯字編譯就紅(`npm run build:lib` / typecheck:stories)。 */
export type DemoPersonName = keyof typeof DEMO_PERSON_PHOTO

/**
 * 不得用的臉(pravatar `?img=1..70` 逐張看過,2026-11-11;2026-11-15 依規則 3 重篩,每張看 128 / 32px,拿不準的加看 24 / 300px):
 * 24–32px 認不出人、或不適合當商務範例的人像。名冊引用其中任何一張,閘就紅。理由逐字寫在這裡,換臉前先看這張表。
 * 2026-11-15 新增 3 / 9 / 27 / 28 的理由是 AI 看圖判讀【AI 推導 2026-11-15】。28 列入後合格的臉剛好 29 張:dialog.stories.tsx 成員清單
 * 原本 30 人(同檔不得撞臉),同日拿掉用 28 的 Peggy Qin、改 29 人 —— 清單長度只是「長到要捲」,29 / 30 沒有差別,而 user 要的是
 *「盡量都用真實圖片」(2026-11-11),比讓其中一人改顯示縮寫更貼近【AI 推導 2026-11-15】。
 * 2026-11-17 依本表判 A14 列為拿不準的 19 / 44 / 63 / 64 / 66(每張打開 300px 看,AI 看圖判讀【AI 推導 2026-11-17】):
 * 19 / 63 / 66 不合格(理由見各列,判準照本表既有的 28「手指遮住嘴與下巴」、1 / 53「畫面有第二人」);44(帽子沒遮眼、臉清楚,
 * 年齡觀感年輕但不是 42 那種兒童)與 64(黑白、毛帽在眉毛以上,正面看得到雙眼)照本表每一條都不擋,留用。
 * 起因:重拍前確認流程看到 Dialog 成員清單第 3 列 Charlie Lee(63)黑白、深色眼鏡、左邊切到第二個人。
 * 剔除後合格的臉 26 張:照 2026-11-15 同一個做法(「盡量都用真實圖片」,不改顯示縮寫),Dialog 成員清單改 26 人 —— 拿掉 Mark Tseng /
 * Sophia Fei / Tom Liang(Charlie Lee 在同檔任務與留言範例也出現,留下並接手 Tom Liang 的 70);Carol Wu / Ben Liu 換成各自檔裡
 * 沒人用的合格臉 32 / 54【AI 推導 2026-11-17】。
 * 2026-12-24 同一個做法:dialog.stories.tsx 的「設定」對話框當時有一位候選人用 5,26 張臉都有人用、沒有第 27 張可換 → 成員清單拿掉用 5 的
 * Elena Xu、改 25 人【AI 推導 2026-12-24】。同日候選人改成清單裡的同事,那個人不在這支檔了;清單維持 25 人。
 * 2026-12-25 清單裡四位換成「設定」對話框的那四人(原本各跟他們同臉),人數不變。
 */
export const DEMO_FACE_UNUSABLE = {
  1: '兩人同框',
  2: '幼兒',
  3: '半張臉被煙霧蓋住、裸上身(重度藝術處理)',
  4: '兒童',
  6: '誇張鬼臉',
  7: '黑白、戴帽低頭,臉被遮',
  9: '頭髮蓋住一眼 + 拳頭抵下巴(黑白)',
  10: '墨鏡 + 雙手捧臉',
  11: '墨鏡',
  14: '墨鏡 + 棒球帽',
  15: '墨鏡、吐舌',
  19: '手指抵在嘴唇上(同 28 手遮嘴)、魅惑造型,不適合商務範例(2026-11-17)',
  20: '側臉低頭,看不到眼睛',
  22: '喬裝眼鏡加假鬍子',
  24: '杯子遮住下半臉',
  27: '低頭垂眼,看不到眼睛',
  28: '手指遮住嘴與下巴',
  29: '草帽遮住一眼',
  30: '大笑閉眼',
  31: '飛行員墨鏡',
  33: '墨鏡',
  35: '與 34 同一人(同一畫面會像同一個人)',
  37: '兒童',
  38: '臉轉開',
  39: '小黃瓜片蓋眼',
  40: '角色扮演服裝、雙手擋在臉前',
  41: '側臉、毛帽,小尺寸看不到眼睛',
  42: '兒童 / 青少年',
  46: '兒童',
  48: '側臉',
  49: '墨鏡',
  50: '喬裝眼鏡加假鬍子',
  52: '鏡面墨鏡',
  53: '畫面有第二人 + 逆光',
  55: '黑白側臉、樂器擋臉',
  56: '極暗,臉在陰影裡',
  57: '黑白高反差、臉朝上看不到正臉',
  58: '相機擋臉',
  61: '側臉、叼菸斗、逆光',
  62: '閉眼、泡在水中',
  63: '黑白、深色有色眼鏡 + 草帽,左邊切到第二個人(同 1 / 53 畫面有第二人)(2026-11-17)',
  65: '牛仔帽裝扮,且疑似公眾人物',
  66: '手托腮擋住半邊臉頰與下巴(同 28 手遮臉)、頭巾(2026-11-17)',
  67: '相機擋臉',
} as const satisfies Record<number, string>

/** pravatar 照片網址;px = 顯示尺寸 ×2(高 DPI),只能一段整數且 ≤ 1000(本機替身的形狀)。 */
export function demoPersonPhoto(name: DemoPersonName, px: number): string {
  if (!Number.isInteger(px) || px < 1 || px > 1000) {
    throw new Error(`demoPersonPhoto(${name}): px 必須是 1–1000 的整數,收到 ${px}`)
  }
  return `https://i.pravatar.cc/${px}?img=${DEMO_PERSON_PHOTO[name]}`
}
