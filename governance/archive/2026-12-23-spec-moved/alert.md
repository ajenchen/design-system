# alert.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Alert/alert.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 「與 Toast / Notice 的分界」改成判準表前的判斷法

規則留在 `alert.spec.md`「與 Toast / Notice 的分界」。

**判斷法**：問「這個訊息重要到需要使用者 acknowledge 嗎？」

- 是（方案到期、帳戶未驗證、系統維護中、錯誤需要處理）→ **Alert**
- 否（儲存成功、已複製、上傳完成）→ **Toast**

## subtle 邊框的出處

規則留在 `alert.spec.md`「Appearance」。

(邊框採 `--{hue}-text` = icon 同色;neutral 用 `--border`,2026-06-15 原記 user 拍板〔UD-J16〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)
