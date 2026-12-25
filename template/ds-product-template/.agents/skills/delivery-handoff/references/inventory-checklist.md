# Inventory Checklist — 元件 / token / a11y grep pattern

## 先設定範圍

在 repo 根目錄執行，後面三段共用這幾個變數。`target` 可以列好幾個資料夾。story 和測試檔不算進去，它們不是產品畫面。

```bash
target="apps/{app}/src/{功能資料夾}"
files=$(mktemp)
find $target -type f \( -name '*.tsx' -o -name '*.ts' -o -name '*.css' \) ! -name '*.stories.*' ! -name '*.test.*' -print0 > "$files"
scan() { xargs -0 grep "$@" < "$files"; }
```

## Component Inventory

先取出從設計系統匯入的名字，再數每個名字在 JSX 出現幾次、在哪些檔。

```bash
xargs -0 perl -0777 -ne 'while (/import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+["\x27]\@qijenchen\/design-system["\x27\/]/g) { for (split /,/, $1) { print "$1\n" if /^\s*(?:type\s+)?([A-Za-z]\w*)/ } }' < "$files" | sort -u > "$files.names"

while read -r name; do
  n=$(scan -ohE "<$name\b" | wc -l)
  echo "$n $name $(scan -lE "<$name\b" | sed 's|.*/||' | sort | paste -sd, -)"
done < "$files.names" | sort -rn
```

輸出一張表：元件、次數、檔案，由多到少。數字是 0 的不要刪，逐一看是哪一種：函式或 hook（例如 `toast`）也會畫出畫面，照樣列進元件表；改過名字的匯入用新名字重數；型別不用列。

版面用法不用另外掃，從同一張表挑出來：空白狀態 `Empty`、捲動 `ScrollArea`、固定比例 `AspectRatio`、清單列 `Item*` 與 `TreeItem`、浮層的 Header / Body / Footer。

## Token Inventory

設計代碼有兩種寫法，分開數，再依顏色、文字、圓角、間距、陰影各列一張表。間距和陰影只有變數寫法（`--layout-space-*`、`--elevation-*`），看第一個指令的結果；`gap-2`、`shadow-md` 不是設計代碼，不列。

```bash
# 直接寫變數
scan -ohE -e '--[a-z][a-z0-9-]*' | sort | uniq -c | sort -rn

# 寫成 class：顏色名稱從已安裝的設計系統讀，不手抄；讀不到就停
css=node_modules/@qijenchen/design-system/src/tokens/color/semantic.css
colors=$(sed -nE 's/^[[:space:]]*--color-([a-z][a-z0-9-]*):.*/\1/p' "$css" | sort -u | paste -sd'|' -)
if [ -n "$colors" ]; then
  scan -ohE "\b(bg|text|border|fill|stroke|ring|divide|outline)-($colors)\b" | sort | uniq -c | sort -rn
  scan -ohE '\b(text-(h[1-6]|body(-lg)?|caption|footnote)|rounded-(sm|md|lg|full))\b' | sort | uniq -c | sort -rn
else
  echo "停：讀不到 $css。先安裝套件再重跑，這次的結果不能用" >&2; false
fi
```

## A11y Checklist

先掃程式裡看得出來的三種錯。沒有輸出才算過，有輸出就打開那一行確認：

```bash
xargs -0 perl -0777 -ne '
  sub at { 1 + (substr($_, 0, $_[0]) =~ tr/\n//) }
  while (/<Button\b((?:[^<>]|=>|<[^<>]*>)*)>/g) { my ($t, $p) = ($1, $-[0]); print "$ARGV:", at($p), " 只有圖示的按鈕沒有 aria-label\n" if $t =~ /\biconOnly\b/ && $t !~ /aria-label/ }
  while (/<(div|span)\b(?:[^<>]|=>)*\bonClick=/g) { print "$ARGV:", at($-[0]), " $1 綁了 onClick\n" }
  for my $o (qw(Dialog Sheet)) { print "$ARGV: ${o}Content 沒有 ${o}Title\n" if /<${o}Content\b/ && !/<${o}Title\b/ }
' < "$files"
```

再跑 `npm run build` 和 `npm run audit:a11y`。它用 axe 量建置後的畫面，包含文字對比，但只量入口頁與 `apps/{app}/audit-pages.json`、`audit-states.json` 列出的畫面。這個功能的畫面沒列進去，就等於沒量。

這兩份檔由產品自己寫。有畫面要列、檔還沒有就建一份，列進去再重跑；沒有要列的就不要建檔，空清單會被工具擋下：

- `audit-pages.json` 列入口頁以外的頁面，例如 `[{"id":"projects","path":"#/projects","role":"heading","name":"Projects"}]`。`role` 和 `name` 填只有那一頁才有的元素，工具看到它才開始量。
- `audit-states.json` 列入口頁上要操作才出現的畫面，例如 `[{"id":"search","trigger":"Search","role":"dialog","name":"Search"}]`。其他頁面的，寫進 `audit-pages.json` 那一筆的 `states`。

下面幾項工具判不出來，一定要有人實際操作，沒做就寫「還沒驗」，不能寫通過：

- `audit:a11y` 印「待人工確認」的，一項一項看（例：背景有圖片，量不出對比）。
- 只用鍵盤走完整條流程，順序合理，焦點看得見。
- 用螢幕閱讀器聽一次，名稱、狀態變化和錯誤都念得出來。
- 自己組的浮層會鎖住焦點、按 Esc 會關。設計系統的對話框已經處理好。

## 新增的元件 / token

這個功能帶動設計系統新增了元件或設計代碼時，另列一張表：名稱、哪個版本加入、為什麼需要。讀者才看得到這筆成本。

## 範本輸出順序

規模（幾個畫面、幾個對話框）→ 元件 → 設計代碼 → 版面用法 → 無障礙（工具量的、人驗的各一張）→ 新增項目（有才列）。
