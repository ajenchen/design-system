# orphan-tokens.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/tokens/orphan-tokens.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 2026-05-21 立規與 2026-11-15 收編原因

規則留在 `orphan-tokens.spec.md`「Orphan Token 分類設計原則(retire vs structural-keep SSOT)」。

> **Foundational context**(2026-05-21 codify:原記 user 要求(查無原話 —— 2026-12-19 改標 AI 推導,BL-269)把該退役的是否真的該退役、還是應該結構性保留全盤確認一次、做到好,之後不要再拿同一題回來問,尤其是 Palette tier —— 轉述;那段對話紀錄已不存在、登記簿查無原話):**永久解決**「audit 每次抓 X 個 orphan tokens」噪音。orphan-tokens.spec.md 明文哪些 token 結構性保留 + 自動 audit script 識別,user 不需重複確認同一題。

> **保留 / 退場分類只住這裡**(2026-11-15 收編):原 `packages/design-system/ds-canonical/references/structural-token-retention.md` 的 6 類併入orphan-tokens.spec.md,那份檔只剩一行指標。給機器讀的只有分類表 `token-registry.json` 兩處 —— `retention`(每一類的鍵與按名字歸類的規則)與各列的 `retain`(單顆名字屬哪一類,例:`--brand`);orphan-tokens.spec.md寫每一類的理由,不再寫識別規則(規則只住分類表,兩份必然漂移)。orphan-tokens.spec.md每類標題裡的反引號字 = 分類表 `retention` 的鍵,兩邊由閘 `scripts/gates/static/token-creation-invariant.mjs` C1 比對;`audit-orphan-tokens.mjs` 直接讀分類表,不內建第二份。
> **為什麼收編【AI 推導 2026-11-15】**:2026-11-15 `--brand` 被誤刪,其中一環就是保留規則住兩處 —— orphan-tokens.spec.md沒列 `--brand`,只有那份參考檔第 2 類寫「預留給 consumer-layer(`src/app` / product UI)消費的品牌色 token」;稽核只對orphan-tokens.spec.md,於是把它當成沒人保護的孤兒(經過見下方 §9)。

## 2026-05-21 起的假孤兒偵測經過與 Dim 48 誤報

規則留在 `orphan-tokens.spec.md`「為什麼會出現「假孤兒」」。

| **JS literal mirror**(2026-11-15 起沒有這種 token:原例 `--motion-delay-*` 已退場,見 §8) | 程式常數有一份、CSS 另有一份同值鏡像 | JS 端 hardcode 數字 + import constant,不讀 CSS var |
| **產品端讀取** | 產品 repo 的 `bg-brand`、`var(--radius-sm)` | 設計系統 repo 裡根本看不到;WM 也只是其中一個產品 |
| **token 檔裡一般 CSS 屬性讀 `var()`**(2026-11-20 補,偵測器 2.1b) | `layoutSpace.css` 的 `[data-layout-body] { padding-top: var(--layout-body-start) }`(容器自己算底距,值只在這條規則裡被讀) | 不是 grep 漏抓,是偵測器自己的略過規則太寬:token 檔裡 `--a: var(--b)` 只是把名字接到另一個名字,不算有人用 `--b`,所以 `var()` 掃描整個略過 token 檔 —— 連同一個檔裡真的拿來畫東西的一般屬性也一起略過,`--layout-body-start` / `-end` 因此被判成孤兒(夜間 orphan-tokens 紅) |

**修法**:`scripts/gates/static/audit-orphan-tokens.mjs` 用 comprehensive consumer detection 涵蓋 5 條消費路徑,真實 orphan count drops from 175 → 0(2026-05-21 baseline)。5 條 = `var()` 直接讀、`@theme inline`、`@utility`、class-name、JS literal;其中 `var()` 直接讀分兩半:token 檔以外的 `.tsx` / `.ts` / `.css` 全收,token 檔裡只收一般 CSS 屬性(屬性名不是 `--` 開頭)值裡的 `var()`,自訂屬性宣告 `--a: var(--b)` 不算(上表最後一列;偵測器 2.1 / 2.1b,meta-test `scripts/tests/gates/static/test-audit-orphan-tokens.mjs` 2a 兩面都驗)。表裡的「產品端」掃不到,所以產品可讀的名字另有退場規則(下方「退場流程」)。

> **Audit Dim 48 false-positive 經驗(2026-05-17,user 抓教訓;原 structural-token-retention.md)**

narrow grep(只看 utility class hit)會漏掉 `var()` 直接讀、template literal、dark mode override 與預留用途;2026-05-17 那次 58 個 retire candidate 全為 false positive 的經過與 user 當日原話 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

**任一層顯示「有 consumer / 屬結構保留」→ 從 retire report 中拿掉**(不要送 user 拍板浪費時間)。

> **永久解決承諾**

orphan-tokens.spec.md land 後**永遠不會**再回頭問 user 同樣問題(palette tier / 完整色階 / mask alpha 是否該 retire;JS literal mirror 一類 2026-11-15 依上游第 0 題撤掉,見 §8)。Audit script 自動識別,只報真實「跨 5 消費路徑都 0」的 token(2026-05-21 baseline = 0 真孤兒)。

新加 hue / state / SOP semantic → 同步分類表 `retention` 該類的歸類規則 + orphan-tokens.spec.md該類理由(per M17 SSOT;閘 C1 比對兩邊的鍵)。
