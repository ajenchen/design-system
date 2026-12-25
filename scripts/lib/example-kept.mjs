// 範例的樣子有沒有變:新版每一塊範例,在舊版那一頁找不找得到同一副骨架(BL-540)
//
// 為什麼要:說明頁的字換大換小、改短,會把下面的範例推上推下、把表格欄撐寬;示範文字也可能換成另一個商品名。元件與範例的
// 結構一筆沒動,整張圖卻差好幾 %。規則只要 user 看「元件畫面 / 互動、範例 UI 結構有變的」(propose-options SKILL
// 「給 user 的決策頁」第 2 點),所以這裡比骨架,不比像素:像素會被半個像素的位移與換過的字干擾,分不出是哪一種變。
//
// 資料由 example-roots-probe.mjs 在頁面裡量(同一台機器、兩份建置各量一次):
//   head.roots[].part = 新版每一塊範例的指紋;base.outline = 舊版整頁每個元素的指紋,照文件順序。
//   指紋有兩種(不看字的 s、連字與量到的寬度也算的 same),有一種相同就是沒變。
// 找法:照順序往下找,同一處不重複配。範例檔自己寫的排列用 div 對不上時,改要求它裡面的每一個都找得到。
// 多一塊、少一塊看 census(按鈕、圖示、有底色的塊 … 的個數):骨架只問「新的在舊的找不找得到」,多一顆一樣的按鈕找得到。
// 量不到(沒記、頁上沒有範例)回 null,呼叫端不當成「沒變」。兩面測試:user-review-page.mjs --selftest「BL-540」。

/** 舊版有、新版少了的東西。回 [{ kind, before, after }];任一邊沒量 → null。 */
export function piecesLost(base, head) {
  if (!base || !head) return null
  return Object.keys(base).sort().filter((kind) => (head[kind] ?? 0) < base[kind]).map((kind) => ({ kind, before: base[kind], after: head[kind] ?? 0 }))
}

/** measured = { roots, outline, census }(兩份建置各一份)。回 { kept: true | false | null, detail }。 */
export function examplesKept(base, head) {
  const roots = head?.roots
  if (!Array.isArray(base?.outline) || !Array.isArray(roots) || roots.some((r) => !r.part)) return { kept: null, detail: '量測沒記範例的骨架' }
  // 整頁只有說明字與色樣(沒有任何元件):說明字量得到才算量到了
  if (!roots.length && !(head.docText > 0)) return { kept: null, detail: '頁上沒有量到範例' }
  let from = 0
  const find = (part) => {
    for (let i = from; i < base.outline.length; i++) if (base.outline[i]?.[0] === part.s || (part.same && base.outline[i]?.[2] === part.same)) { from = i + base.outline[i][1]; return true }
    if (!part.kids?.length) return false
    const back = from
    if (part.kids.every(find)) return true
    from = back
    return false
  }
  const changed = roots.map((r, i) => (find(r.part) ? null : `第 ${i + 1} 塊(${r.tag} ${r.w}×${r.h})`)).filter(Boolean)
  if (changed.length) return { kept: false, detail: `${changed.length} / ${roots.length} 塊範例的樣子或結構跟舊版不同:${changed.slice(0, 3).join('、')}` }
  const lost = piecesLost(base.census, head.census)
  if (!lost) return { kept: null, detail: '量測沒數範例裡的東西,看不出舊版的範例有沒有被拿掉' }
  const gained = piecesLost(head.census, base.census)
  if (gained.length) return { kept: false, detail: `這一版的範例多了:${gained.slice(0, 4).map((l) => `${l.kind} ${l.after} → ${l.before}`).join('、')}` }
  if (lost.length) return { kept: false, detail: `舊版有的範例少了:${lost.slice(0, 4).map((l) => `${l.kind} ${l.before} → ${l.after}`).join('、')}` }
  return { kept: true, detail: roots.length ? `${roots.length} 塊範例的樣子與結構都跟舊版一樣` : '這一頁只有說明,沒有範例' }
}
