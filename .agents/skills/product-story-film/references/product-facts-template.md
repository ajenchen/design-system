# 產品事實檔的範本（複製到產品 repo 的 `docs/film/product-facts.md`）

這個 skill 是設計系統出貨、每個產品 repo 都會鏡像到的通用版本。**每個產品 repo 專屬的事只寫在產品自己的 `docs/film/product-facts.md`**：
- 鏡像更新只會覆蓋 skill 自己的資料夾，不會動到 `docs/film/`，所以這份檔案由產品 repo 擁有、由產品 repo 的 PR 修改。
- 產品 repo 還沒有這份檔案時：把下方「範本」那一段複製過去，依產品填好，交給 repo 擁有者確認後跟著 PR 進 repo。不知道的欄位寫「未定」，不要自己編。
- skill 的其他檔案都是通用的；換到另一個產品 repo，只需要那個 repo 有自己的一份。

讀的順序：負責人（這次要求拍片的人）說的 → `docs/film/product-facts.md` → 產品對外的文件 → repo 裡的字串。前面的跟後面的不一樣時，用前面的，並在簡報裡提一句。

## 兩類欄位

- **品牌（名稱、logo、tagline）是預設值。** 負責人可以決定換掉，說了就照負責人的；沒說就用預設。不要把它當成問題去問。（repo 擁有者 2026-11-30：「產品名和 logo 可以讓 skill 使用者自行決定是否更換」）
- **其他各條，是 repo 擁有者已經決定的事。** 不要再推翻，也不要再問一次。每一條都要寫出處：誰、哪一天、原話。

## 範本

```markdown
# 這個 repo 的產品事實（拍產品宣傳影片前先讀）

由 product-story-film skill 讀取。品牌三欄是預設值，負責人（這次要求拍片的人）可以換；其他各條是 repo 擁有者已經決定的事。
repo 的內容跟這裡不一樣時，以這裡為準。

| 項目 | 決定 | 出處 |
|---|---|---|
| 產品名稱（預設，可換） | 影片的旁白、字幕和畫面上用的名稱。repo 的程式或瀏覽器標題用的是內部代號時，在這裡寫明「不要用哪個寫法」 | |
| logo（預設，可換） | 產品 logo 圖檔的位置（例：`docs/film/brand/logo.svg`）。拍片時放到 `cap/out/brand/`，設定這支片故事檔的 `brand.logo`，顏色一起調 `brand.accent`（logo 下的光暈、tagline 的強調色） | |
| tagline（預設，可換） | 旁白和畫面上的收尾句。換故事時，收尾要呼應這支片的痛點（story.md 第 5 節） | |
| 觀眾 | 例：公司內部同仁，只在內部觀看；或對外公開 | |
| 旁白 | 例：免費的 edge-tts；或付費服務（要寫是誰決定的） | |
| 優先講的產品 | 這支片優先講哪幾個產品或功能。repo 裡其他的 app 都列進產品檔案，但只有故事真的需要時才放進片子 | |
| 示範內容的依據 | repo 裡示範資料的來源檔。它通常是為了讓每個 app 都有示範內容而寫的，不是為了拍片寫的，所以只當素材用 | |
| 已經認可的成片 | 片名、版本、長度、故事一句話、文字原始碼的位置（`docs/film/<片名>/`）、風格一句話。新片的風格不必相同 | |
| 開 PR 的流程 | 交付時，文字原始碼照哪一份流程開 PR（例：repo 的 SOP 文件哪一節） | |

**新片不要重拍已經認可的故事。** 除非負責人明確說要重拍同一個故事，否則新片要選不同的痛點或角度。候選故事如果跟已認可的成片同骨架，評分表裡的「跟既有成片不重複」就給 1 分；它仍然可以列為候選，但要在簡報裡標明。
```

## 從舊的複製版搬過來

產品 repo 以前若把這個 skill 整份複製在 repo 裡（例：`tools/product-story-film/`），升級到設計系統出貨的版本後：
1. 把舊的 `references/product-facts.md` 搬到 `docs/film/product-facts.md`，內容照舊，並把裡面指向 `tools/product-story-film/…` 的路徑改成 skill 名稱（`product-story-film`）。
2. 舊複製版的引擎裡若有已認可成片的故事檔或 take 腳本（`assets/engine/src/`、`assets/takes-examples/`），先放進那支片的 `docs/film/<片名>/video/src/` 和 `docs/film/<片名>/cap/takes/`（也就是 `scripts/bundle_project.sh` 會收的位置）；logo 圖檔放到 `docs/film/product-facts.md` 寫的位置。
3. 刪掉舊的複製版資料夾，並把 repo 文件裡指向它的地方改成指向 skill 名稱。
