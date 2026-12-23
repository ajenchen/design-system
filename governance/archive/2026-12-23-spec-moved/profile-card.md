# profile-card.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/ProfileCard/profile-card.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 狀態區「沒給就整塊隱藏」的出處紀錄

規則留在 `profile-card.spec.md`「結構」。

2026-05-14 記為 user 拍板,`profile-card.tsx` 註解的引文夾英文術語、是轉述,原始紀錄查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導

## 欄位值超長的斷行:改之前的畫面與兩種寫法的比較(2026-10-20)

規則留在 `profile-card.spec.md`「邊界案例」。

- **欄位值超長**:值在自己那一欄內斷行,不畫進旁邊那一欄;有空白的值(「Engineering / Platform」「Senior Product Designer」)只在空白處斷,沒有空白的長字串(email / URL)放不下時才在字中斷 —— 值外包 `break-words`(`overflow-wrap: break-word`)。依據 `packages/design-system/src/components/DescriptionList/description-list.spec.md`「無障礙」長值換行的直式兩條:自然流文字依字詞換行;無空白長字串由 consumer 讓它能斷。那一句寫的 `break-all` 是給「整個值就是一串無空白 token」的 consumer;ProfileCard 的欄位是 consumer 任意傳的值、兩種都有,`break-all` 會讓多字值從字中間斷,所以用 `break-words` 同時守兩條。(例:DataTable 就地編輯滑過 Bob Lin 的名片,`break-all` 會畫成「Engineering / Platfor」+「m」)。2026-10-20 前沒加 → 設計規格頁的 `ada.chen@example.com` 疊在「團隊」那欄上(閘 `scripts/gates/browser/overlay-story-contract-invariant.mjs` R13 不畫進旁欄 + R14 多字值只在空白處斷)
