# form-validation.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Field/form-validation.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 只有一個必填欄位時停用送出鈕的原話與追問(2026-11-17)

規則留在 `form-validation.spec.md`「Submit Button 狀態」。

- **依據**:user 2026-11-17 原話(逐字;同一則訊息最前面一段談表格底部留白,另案,不引):
  > 另外我好奇如何定義何謂不是表單送出？如何區別表單送出？
  >
  > 我沒有要全然反對送出按鈕為何停用
  > 但我想補充，「不用 Toast 取代 error validation」此情境應該是在表單的情境吧？就是內含有很多欄位的情境，因為有很多錯的話，會難以知道到底是哪個欄位錯，但如果是在永遠只會一個輸入的地方就不會有此問題吧？
  >
  > 此外當初會永遠enable表單的送出按鈕也是因為想要讓使用者可以無腦點擊然後知道到底還缺哪些，不用一個一個檢查半天，不確定這是否是合理理由
  >
  > 但若是合理理由的話，推論到永遠只有一個輸入的地方的情境，其實非常明確地可以知道到底缺什麼，用不著先點送出按鈕來試錯就可以很明確知道到底該填什麼了，換言之，此情境確實用 disable 也沒差？
  >
  > 若上述推論合理，那是否應該是依此來定義SSOT?

  (整段是問句;AI 同日回覆推論成立,跟上方「不讓使用者猜「為什麼按不了」」的理由一致。)同日兩則追問(逐字):
  > "2.	送出鈕就在它旁邊。"跟位置沒啥關係吧？？

  —— AI 原本多擬的「送出鈕在欄位旁邊」條件因此撤回。
  > '1.	畫面上只有一個輸入。'
  > 各種 field control 都算是這邊所謂的輸入？

  —— AI 回答:算,即上方判準 ①(Switch / Slider、附件鈕、格式工具列除外)。
- 【AI 推導 2026-11-17】「只限空白」與「一律停用」:user 的原意是「用 disable 也沒差」(可以停用,沒說必須)。這裡收成「兩條都成立就一律空白時停用」,免得同一種情境兩種做法;停用條件只限空白,格式、長度不停用 —— 那些要按下去才能在欄位下方說清楚哪裡錯,理由同新建表單一律可按。user 要改成「可以停用、不強制」時改這一條。

## 離開欄位的驗證延到按完才跑的修前實測(2026-10-01,N67)

規則留在 `form-validation.spec.md`「尚未出錯的欄位」。

(可執行層 bug fix,2026-10-01,待辦總帳 N67:因滑鼠按下 / 觸控點一下別的東西而離開時,這一格的驗證延到這一下按壓完成、click 已送出之後才跑;按住連結 / 圖片拖一段(原生拖曳,不會有 click)則在瀏覽器取消這一下按壓或拖曳結束時就補驗,「按著」不會卡住 —— 當場驗的話錯誤訊息在按下與放開之間長出來、把下方的按鈕推走,這一下點擊落空,送出 / 取消都沒發生(實測 CreateProjectForm 送出鈕被推 25px、對話框 footer 271.6 → 321.6);按到的是送出或重設就由它們接手,焦點回到這一格就不驗,鍵盤離開照舊立刻驗)

## 「設計哲學」與「禁止事項」改寫前的句子

規則留在 `form-validation.spec.md`「設計哲學」。

Ant Design 預設 `validateTrigger` 是 `'onChange'`([form/index.en-US.md#L91](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/form/index.en-US.md#L91))對使用者 aggressive — 才打「user@」就跳「invalid email」碎念,reader 思路被打斷。Carbon 指引在離開欄位時才驗(「should happen as soon as the field loses focus」,[forms pattern](https://www.carbondesignsystem.com/building-blocks/core/patterns/forms)),讓使用者「先表達完意圖再評斷」。
已出錯後若每打一字就重驗(改第 1 字 error 又跳回)會給使用者壓力;所以採「edit 清 + blur 重驗」:給使用者完整修正空間,離開時才再判決。
Email 格式 / URL 格式 / 必填等「single-field 純 syntax」blur 即可判斷;名稱重複(API 查)/ 結束日 ≥ 開始日(跨欄位)等「business / async」必須 submit 才能判 — 強行 blur 觸發 API 對使用者體驗差(每換 field 一次 API call)。
- ❌ 在 onChange 即時 re-validate(已出錯後)— 違反「edit 清 error + blur 重驗」哲學,給使用者壓力
- ❌ 不同 validation 來源用不同視覺(blur 黃框 / submit 紅框)— 視覺必一致,user 不需區分「為什麼是 blur 來的」
