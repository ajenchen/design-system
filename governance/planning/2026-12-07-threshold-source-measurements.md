<!-- Authority/status: governance/planning/registry.json -->
# 門檻出處實測:示範圖主機的真站上限(2026-12-07,BL-279 剩餘 (2),0.1.0-beta.161 trig2c)

> 這一份是 `@value-source` 指得到的**實測紀錄**(`skills/design-system-audit/references/rule-placement.md`「觸發層級」落地「門檻出處」)。
> 只收「一次實測就立得起出處」的門檻:量的是外部主機本身的行為,值就是量到的那個數。量不到、或值是 AI 取的餘量的門檻不寫在這裡,
> 留在 `scripts/data/gate-reachability-baseline.json` 的 `unsourcedThresholds`(只准縮;寫不出真出處就不編,M36)。

## 量什麼、誰引用

| 門檻 | 值 | 引用處 | 量的問題 |
|---|---|---|---|
| `PICSUM_MAX_EDGE` | 5000 | `scripts/lib/launch-browser.mjs`(示範圖本機替身的真站模型) | picsum 真站接受的最大邊長 |
| `PRAVATAR_MAX_EDGE` | 1000 | `scripts/lib/launch-browser.mjs`(頭像本機替身的真站模型) | pravatar 要求超過上限的尺寸時回幾 px |
| `MAX_PX` | 1000 | `scripts/gates/static/demo-people-roster-invariant.mjs`(名冊網址的 px 上限) | 同上 |
| `MAX_IMG` | 70 | `scripts/gates/static/demo-people-roster-invariant.mjs`(名冊 `?img=` 編號上限) | pravatar 的 `?img=` 有幾張 |
| `PIXEL_DIFF_THRESHOLD` | 0.1 | `scripts/gates/browser/visual-audit.mjs`(pixelmatch 的顏色差門檻) | repo 鎖定的 pixelmatch 預設 threshold 是多少(2026-12-07 規格核對補量) |

## 方法(可重跑)

在任何連得到這兩個主機的機器上(本次:macOS,`curl` + `sips` 讀圖片尺寸;沙箱網路白名單 `picsum.photos`、`fastly.picsum.photos`、`i.pravatar.cc`):

```sh
for spec in "picsum-5000|https://picsum.photos/5000" "picsum-5001|https://picsum.photos/5001" \
            "pravatar-1000|https://i.pravatar.cc/1000?img=70" "pravatar-1001|https://i.pravatar.cc/1001?img=70" \
            "pravatar-img70|https://i.pravatar.cc/48?img=70" "pravatar-img71|https://i.pravatar.cc/48?img=71"; do
  n=${spec%%|*}; u=${spec#*|}
  out=$(curl -s -L -o "$n.bin" -w '%{http_code} %{content_type} %{size_download} %{num_redirects}' --max-time 60 "$u")
  dims=$(sips -g pixelWidth -g pixelHeight "$n.bin" 2>/dev/null | awk '/pixel/{printf "%s=%s ", $1, $2}')
  echo "$u -> $out $dims"
done
```

## 結果(2026-12-07T00:55:56Z,原樣)

```
https://picsum.photos/5000 -> 200 image/jpeg 2850932 1 pixelWidth:=5000 pixelHeight:=5000
https://picsum.photos/5001 -> 400 text/plain; charset=utf-8 13 0 pixelWidth:=<nil> pixelHeight:=<nil>
https://i.pravatar.cc/1000?img=70 -> 200 image/jpeg 266917 0 pixelWidth:=1000 pixelHeight:=1000
https://i.pravatar.cc/1001?img=70 -> 200 image/jpeg 266917 0 pixelWidth:=1000 pixelHeight:=1000
https://i.pravatar.cc/48?img=70 -> 200 image/jpeg 1540 0 pixelWidth:=48 pixelHeight:=48
https://i.pravatar.cc/48?img=71 -> 404 text/html; charset=utf-8 0 0
```

## 判讀

- **picsum 最大邊長 = 5000**:`/5000` 轉址一次後回 5000 × 5000 的圖;`/5001` 直接回 400。與 `scripts/lib/launch-browser.mjs` 檔內 2026-10-14 的 curl 紀錄(「5000 → 200、5001 → 400」)一致。
- **pravatar 尺寸上限 = 1000**:要 1001 回的是 1000 × 1000(與要 1000 的那張同一個檔,位元組數相同)—— 超過 1000 不會更大。
- **pravatar `?img=` 上限 = 70**:`?img=70` 回 200 的 48 × 48 圖,`?img=71` 回 404。
- 這三個數都是**外部主機的行為**,主機改了就要重量;重量結果不同 → 改常數與這一份,不改一邊。

## 補量:pixelmatch 預設 threshold(2026-12-07,規格核對必修 1)

在 repo 根目錄(依賴已裝)讀套件本身:

```sh
node -e 'console.log(require("./node_modules/pixelmatch/package.json").version)'
grep -n 'threshold' node_modules/pixelmatch/index.js | head -3
```

結果(原樣):

```
7.1.0
11: * @param {number} [options.threshold=0.1] Matching threshold (0 to 1); smaller is more sensitive.
23:        threshold = 0.1,
56:    const maxDelta = 35215 * threshold * threshold;
```

判讀:`package.json` 宣告 `"pixelmatch": "^7.1.0"`,裝到的 7.1.0 預設 `threshold = 0.1`;`scripts/gates/browser/visual-audit.mjs` 的 `PIXEL_DIFF_THRESHOLD = 0.1` 就是套件預設值,不是另訂。升 pixelmatch 時重跑這兩行,預設變了就改常數與這一段。
