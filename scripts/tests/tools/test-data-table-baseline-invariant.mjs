#!/usr/bin/env node
// meta-test for data-table-baseline-invariant —— 現況必綠 + 對照組必紅。兩個執行面:
//   ① CI job verify-browser-datatable-baseline:候選 = storybook-static、基準 = tmp/ref-storybook(合併基底的乾淨副本上建;CI 參考建置那一步)。
//      --shard=k/n 原樣轉給閘(CI matrix)。
//   ② 夜間 gate-meta 的 storybook: "lane-build" lane(infra/governance/providers/harness-source-inventory.json):只建候選一份、在 main 上跑 ——
//      候選建自合併基底(HEAD = origin/main)、建置輸入乾淨 → 閘把候選當基準,現況只判「生效的宣告是空的」,對照組照跑
//      (lib/data-table-baseline-judge.mjs resolveBaseBuild)。分支請求(governance-harnesses.yml push 觸發,HEAD 有合併基底之後的提交)
//      照 ① 由 workflow 先在合併基底建 tmp/ref-storybook、runner 帶進快照(run-gate-meta-tests.mjs bringReferenceBuild)。不放 storybook: "absent" 的 lane:那裡缺建置會印「略過」= 放錯 lane(2026-12-04 規格核對必修 M1)。
// 現況:有變的範例集合 = scripts/data/data-table-baseline-declared.json 這一次生效的筆數(候選有、合併基底那一份沒有的)。
// 對照組(--selftest):判定表 13 格(全部相同 / 沒宣告卻變 / 宣告了沒變 / 宣告且變 / 量不到 / 有變 + 量不到 / 一則都沒比到 /
// 計畫內沒有結果 / 宣告的鍵不在範圍(全範圍、縮小範圍)/ Map 形式的宣告 / 分片時宣告的鍵在別片、哪一片都沒有)+ 宣告清單 13 格(取差、
// 同則換一件、同則生效兩筆、清單形狀、repo 裡的清單讀得懂、寫法替換、新加裝飾元素與拿掉的空外層的形狀與取差)+ 寫法替換(寫明的那一則套到 / 沒套到 / 在別片 / 哪一片都沒有 / 沒寫)
// 與宣告的數字(相同 / 沒記 / 位置、class、style、元素各多一筆 / 像素超出那一塊的四邊 / 記 0 卻變 / 記一塊卻沒變);
// 再在候選建置上跑儀器對照組 ——
// 自己比自己 0 則有變、注入「每列 +1px」與「內容下移 0.5px」每一則都判成有變;對位置的三種登記(新加的裝飾元素、整段搬到爸爸身上、拿掉的空外層)
// 登記的那一種 0 則有變,沒登記、佔位 1px、多出第二個、裡面有字、搬過去的數字少 1px、外層的樣式沒搬到裡面、多拿掉一層、
// class 只對得上開頭都判成有變;用 data 值指名的好幾條 0 則有變,同一個值多出第二條、佔位、指名別的值判成有變;寫法替換登記了 0 則有變,沒登記、同一顆又多換一個別的 class 判成有變。
// 出處:governance/planning/2026-12-01-datatable-row-height.md 第 5.1 節(BL-168 第 0 項);跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
//
// @gate-contract
//   保證: 候選建置裡畫面有變的 DataTable 範例集合,正好等於這一次宣告的集合(scripts/data/data-table-baseline-declared.json 這一次生效的 entries;
//         只改寫法、畫面不變的 class / style 由同檔 rewrites 換回舊寫法再比,新加的裝飾元素由同檔 added 略過、拿掉的空外層由同檔 unwrapped 從基準拿掉再對位置)—— 沒宣告的畫面改變進不了 main,宣告了卻沒變的清單也進不了;
//         宣告過的那幾則,量到的數字(元素、位置、class、style 各幾筆不同,像素在哪一塊)也要跟宣告記的相同
//   紅: 沒宣告卻有變、宣告了卻沒變、宣告的鍵不在範圍、寫法替換或新元素在它寫明的那一則沒套到(分片跑照判)、宣告過的那一則又變了 → 閘指名那一則並 exit 1;有一則量不到 → exit 2;
//       --selftest 的判定表每一格與儀器對照組(候選注入每列 +1px、內容下移 0.5px)都必須紅,任一格沒紅 = 本 meta-test 紅
//   綠: 宣告與實際一致時必須綠;同一份建置自己比自己必須 0 則有變 —— 單一 origin 切換供檔根目錄、每則開前清 storage 與關快取、
//       截圖前等列的滑過狀態真的清掉(不睡固定時間),所以重跑不會抽籤(2026-12-04 兩份畫面相同的建置全跑 770 則有變 2 則 = 進編輯截到滑過殘留;
//       修好後只重跑進編輯那 63 則 0 則有變;另一對建置 D2 對 E 全跑,宣告以外 0 則有變)
import { runGateSelftestMeta } from '../../lib/gate-selftest-meta.mjs'

const shardArgs = process.argv.slice(2).filter((a) => a.startsWith('--shard='))
runGateSelftestMeta('scripts/tools/data-table-baseline-invariant.mjs', { baseArgs: shardArgs, selftestArgs: ['--selftest', ...shardArgs] })
