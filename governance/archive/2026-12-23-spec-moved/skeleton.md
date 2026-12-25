# skeleton.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Skeleton/skeleton.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 整頁載入那一格(2026-12-09)與列殼關掉脈動的實測(2026-09-09)

規則留在 `skeleton.spec.md`「何時不用」。

| 整頁 / overlay loading | 具名的 `role="status"` 包 `<CircularProgress>`;有文字說明在載入什麼時才用 `<Empty icon={<CircularProgress size={48}/>} description="…" />` compose(只有轉圈不得用 Empty,`packages/design-system/src/components/Empty/empty.spec.md`「禁止事項」第 1 條;2026-12-09 前本格寫只有轉圈的 Empty,稽核 H-04) | Skeleton 是內容佔位,不是頁面遮罩 |

- **動畫**:`prefers-reduced-motion: reduce` 用戶自動 stop pulse 動畫(`skeleton.tsx` `Skeleton` class 的 `motion-reduce:animate-none`)。**例外(2026-09-09)**:一次數百格、只活幾十到幾百毫秒的佔位(DataTable 快速捲動的列殼,`packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md`「快速捲動的列殼」)傳 `className="animate-none"` 關掉脈動 —— 幾百個透明度動畫會讓光柵每幀重畫、合成器追不上(真實呈現幀消融實測空白幀 42 → 20);形狀、底色、元件都仍是本 Skeleton,只關動畫。pulse 是自動播放的循環動畫,歸 WCAG 2.2.2 Pause, Stop, Hide(Level A);honor `prefers-reduced-motion` 即滿足。注意非 2.3.3 Animation from Interactions(該 SC 是 Level AAA,僅涵蓋由互動 / 捲動觸發的位移動畫,不適用 auto-play loop)
