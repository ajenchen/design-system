import * as React from 'react'
import { flushSync } from 'react-dom'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import useEmblaCarousel, { type UseEmblaCarouselType } from 'embla-carousel-react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { HIDE_AT_END_UNLESS_KEYBOARD } from '@/design-system/lib/focusable-disabled'
import { isTextEntryElement, nestedCompositeOf } from '@/design-system/lib/roving-list-keyboard'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { formatCount } from '@/design-system/lib/format-count'
import { hasModifier } from '@/design-system/lib/modifier-keys'
import { watchSpacing } from '@/design-system/lib/watch-child-sizes'
import { isLaidOut } from '@/design-system/lib/when-laid-out'

/**
 * Carousel — 圖片 / 內容水平(或垂直)輪播
 *
 * 實作基礎:`embla-carousel-react` v8 engine + 本 DS token。
 *
 *
 * ── 視覺慣例(user 指示) ──
 * 預設「hover 上去」左右兩邊才出現 prev/next 按鈕,不打擾主視覺;
 * 指示器(dots)在底部中央,clickable。
 *
 * ── API ──
 * <Carousel opts plugins orientation>
 *   <CarouselContent>
 *     <CarouselItem>...</CarouselItem>
 *     <CarouselItem>...</CarouselItem>
 *   </CarouselContent>
 *   <CarouselPrevious />  ← 左箭頭
 *   <CarouselNext />       ← 右箭頭
 *   <CarouselDots />       ← 本 DS 擴充
 * </Carousel>
 */

type CarouselApi = UseEmblaCarouselType[1]
type UseCarouselParameters = Parameters<typeof useEmblaCarousel>
type CarouselOptions = UseCarouselParameters[0]
type CarouselPlugin = UseCarouselParameters[1]

interface CarouselProps {
  opts?: CarouselOptions
  plugins?: CarouselPlugin
  orientation?: 'horizontal' | 'vertical'
  /**
   * 箭頭放哪,同時決定配色:`inside`(預設)疊在照片、影片上,滑過或鍵盤聚焦才出現,箭頭與指示點固定白色、箭頭有深色底;
   * `outside` 放在內容外側(左右各讓出一顆箭頭的位置)、一直看得到,到端點顯示停用,配色跟著頁面走。投影片是文字卡時用。
   * 只有一個停靠位置時沒有東西可換,兩種都收掉箭頭,`outside` 讓出的位置也一起收掉。
   */
  arrowPlacement?: 'inside' | 'outside'
  setApi?: (api: CarouselApi) => void
}

interface CarouselContextProps extends CarouselProps {
  carouselRef: ReturnType<typeof useEmblaCarousel>[0]
  api: ReturnType<typeof useEmblaCarousel>[1]
  scrollPrev: () => void
  scrollNext: () => void
  scrollTo: (i: number) => void
  canScrollPrev: boolean
  canScrollNext: boolean
  selectedIndex: number
  scrollSnaps: number[]
  orientation: 'horizontal' | 'vertical'
  arrowPlacement: 'inside' | 'outside'
}

const CarouselContext = React.createContext<CarouselContextProps | null>(null)

function useCarousel() {
  const ctx = React.useContext(CarouselContext)
  if (!ctx) throw new Error('useCarousel 必須在 <Carousel> 內使用')
  return ctx
}

/** 捲動、拖曳、循環每一格都在改 transform,它不動版面:只有它變的那一筆不必重量 */
const withoutTransform = (style: string | null) => style?.replace(/(^|;)\s*transform:[^;]*/, '$1')
const onlyMoved = ({ target, attributeName, oldValue }: MutationRecord) => attributeName === 'style' && withoutTransform(oldValue) === withoutTransform((target as Element).getAttribute('style'))

// ── Root ────────────────────────────────────────────────────────────────────

/** 焦點所在的東西自己要用方向鍵 → 根容器不接手。組合元件用全 DS 那一份判斷;原生單選 / 滑桿與下拉的觸發欄位不是組合元件的角色,另列。 */
const ownsArrowKeys = (root: Element, el: Element) =>
  !root.contains(el) || nestedCompositeOf(root, el) !== null || el.matches('input[type="radio"], input[type="range"], [role="combobox"], [role="menu"], [role="menu"] *')

const Carousel = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & CarouselProps
>(
  (
    {
      orientation = 'horizontal',
      arrowPlacement = 'inside',
      opts,
      setApi,
      plugins,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const [carouselRef, api] = useEmblaCarousel(
      // 減少動態:換張直接到位、不滑(motion.spec.md);使用端自己的斷點照留
      // 整塊藏著(例:切到別的分頁)時尺寸全是 0,不重算:圓點與停的那一張留著,切回來第一格就對
      { watchResize: (embla) => isLaidOut(embla.rootNode()), ...opts, axis: orientation === 'horizontal' ? 'x' : 'y', breakpoints: { ...opts?.breakpoints, '(prefers-reduced-motion: reduce)': { ...opts?.breakpoints?.['(prefers-reduced-motion: reduce)'], duration: 0 } } },
      plugins,
    )
    const [canScrollPrev, setCanScrollPrev] = React.useState(false)
    const [canScrollNext, setCanScrollNext] = React.useState(false)
    const [selectedIndex, setSelectedIndex] = React.useState(0)
    const [scrollSnaps, setScrollSnaps] = React.useState<number[]>([])

    const onSelect = React.useCallback((a: CarouselApi) => {
      if (!a) return
      setCanScrollPrev(a.canScrollPrev())
      setCanScrollNext(a.canScrollNext())
      setSelectedIndex(a.selectedScrollSnap())
    }, [])

    // reInit(動態 slide 增減 / options 變更)必刷新 scrollSnaps —— onSelect 只讀 select
    // 狀態不含 scrollSnapList;若不在此補,dots 數量 stale(舊 dots 殘留 / 縮減不更新)。
    const onReInit = React.useCallback((a: CarouselApi) => {
      if (!a) return
      setScrollSnaps(a.scrollSnapList())
      onSelect(a)
    }, [onSelect])

    const { t } = useI18n()
    const scrollPrev = React.useCallback(() => api?.scrollPrev(), [api])
    const scrollNext = React.useCallback(() => api?.scrollNext(), [api])
    const scrollTo = React.useCallback((i: number) => api?.scrollTo(i), [api])

    React.useEffect(() => {
      if (!api || !setApi) return
      setApi(api)
    }, [api, setApi])

    React.useEffect(() => {
      if (!api) return
      setScrollSnaps(api.scrollSnapList())
      onSelect(api)
      api.on('reInit', onReInit)
      // 尺寸通知在繪製前送達:當場重畫,一開始藏著、第一次打開那一格圓點就對
      const onResize = (a: CarouselApi) => flushSync(() => onReInit(a))
      api.on('resize', onResize)
      api.on('select', onSelect)
      return () => {
        api?.off('select', onSelect)
        api?.off('resize', onResize)
        api?.off('reInit', onReInit) // D3 fix: previously leaked — stale closure on remount
      }
    }, [api, onSelect, onReInit])

    // 間距變了、尺寸沒變時 embla 不會重算停靠點,會停在舊的位置(BL-1316)→ 自己看,每一張的位置或外框真的變了才重算。
    // 讀 offset 系列:捲動與循環只寫 transform,這些值不變;最後一張後面的外距另外讀,embla 也算它
    React.useEffect(() => {
      if (!api) return
      const read = () => api.slideNodes().map((el, i, all) => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight, i === all.length - 1 && getComputedStyle(el).margin]).join()
      let last = ''
      let stop = () => {}
      const start = () => {
        stop()
        last = read()
        stop = watchSpacing([api.containerNode(), ...api.slideNodes()], (records) => {
          if (records?.every(onlyMoved)) return
          if (read() !== last) api.reInit()
        })
      }
      start()
      api.on('reInit', start)
      return () => { api.off('reInit', start); stop() }
    }, [api])

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      // 投影片裡的文字輸入(輸入框 / 多行框 / 下拉 / 可編輯區)保留自己的方向鍵:它們的 ←→ / ↑↓ 是移插入點、換選項,
      // 根容器在捕獲階段搶走等於讓表單打不了字(carousel.spec.md「A11y 預設」鍵盤條;判斷式 = 全 DS 唯一那份
      // isTextEntryElement,與「列上有小按鈕的一串」的「項目裡的輸入框保留自己的方向鍵」同一條)。
      if (isTextEntryElement(e.target as Element)) return
      // 其他本來就用方向鍵的控件(單選鈕、滑桿、分頁列、清單…)與投影片開出來的浮層(React 事件會穿過 portal 冒上來)也一樣
      if (ownsArrowKeys(e.currentTarget, e.target as Element)) return
      // 帶修飾鍵的組合留給瀏覽器(例:Alt+← 上一頁)
      if (hasModifier(e)) return
      // 鍵盤方向對齊內容捲動方向:horizontal → ←/→;vertical → ↑/↓
      const prevKey = orientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp'
      const nextKey = orientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown'
      if (e.key === prevKey) { e.preventDefault(); scrollPrev() }
      else if (e.key === nextKey) { e.preventDefault(); scrollNext() }
    }

    const contextValue = React.useMemo(
      () => ({
        carouselRef,
        api,
        opts,
        orientation,
        arrowPlacement,
        scrollPrev,
        scrollNext,
        scrollTo,
        canScrollPrev,
        canScrollNext,
        selectedIndex,
        scrollSnaps,
      }),
      [
        carouselRef,
        api,
        opts,
        orientation,
        arrowPlacement,
        scrollPrev,
        scrollNext,
        scrollTo,
        canScrollPrev,
        canScrollNext,
        selectedIndex,
        scrollSnaps,
      ]
    )

    return (
      <CarouselContext.Provider value={contextValue}>
        <div
          ref={ref}
          onKeyDownCapture={handleKeyDown}
          className={cn('group/carousel relative', arrowPlacement === 'outside' && scrollSnaps.length !== 1 && (orientation === 'horizontal' ? 'px-[calc(var(--field-height-md)+var(--layout-space-loose))]' : 'py-[calc(var(--field-height-md)+var(--layout-space-loose))]'), className)}
          role="region"
          aria-roledescription="carousel"
          aria-label={t('carousel', 'regionLabel', '輪播')}
          {...props}
        >
          {children}
        </div>
      </CarouselContext.Provider>
    )
  },
)
Carousel.displayName = 'Carousel'

// ── Content / Item ──────────────────────────────────────────────────────────

const CarouselContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  const { carouselRef, orientation } = useCarousel()
  // 2026-07-18 決策5:注入 slide index/total 給 CarouselItem 自動產生「第 N 張，共 M 張」a11y 位置名
  //   (WAI-ARIA APG carousel「N of M」https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)。total 數
  //   children(可靠,不依賴 embla init 後的 scrollSnaps),不數條件渲染的空位。
  const slides = flattenChildren(children) // 只數真的會畫出來的圖
  const total = slides.filter((child) => React.isValidElement(child)).length
  let slideIndex = 0
  return (
    <div ref={carouselRef} className="overflow-hidden">
      <div
        ref={ref}
        className={cn(
          'flex',
          orientation === 'horizontal' ? '-ml-4' : '-mt-4 flex-col',
          className,
        )}
        {...props}
      >
        {slides.map((child) =>
          React.isValidElement(child)
            ? React.cloneElement(child as React.ReactElement<CarouselItemInternalProps>, { _slideIndex: slideIndex++, _slideTotal: total })
            : child,
        )}
      </div>
    </div>
  )
})
CarouselContent.displayName = 'CarouselContent'

interface CarouselItemInternalProps extends React.HTMLAttributes<HTMLDivElement> {
  /** @internal CarouselContent 注入 —— 用於自動 slide 位置名。 */
  _slideIndex?: number
  _slideTotal?: number
}

const CarouselItem = React.forwardRef<HTMLDivElement, CarouselItemInternalProps>(
  ({ className, _slideIndex, _slideTotal, 'aria-label': ariaLabel, ...props }, ref) => {
    const { orientation } = useCarousel()
    const { t } = useI18n()
    // 無 consumer aria-label 時自動位置名(第 N 張，共 M 張;I18nProvider `carousel.slideLabel` 可換);consumer 傳 aria-label 優先(可自訂內容名)。
    const autoLabel =
      ariaLabel ?? (_slideIndex != null && _slideTotal != null
        ? t('carousel', 'slideLabel', (position: number, total: number) => `第 ${formatCount(position)} 張，共 ${formatCount(total)} 張`)(_slideIndex + 1, _slideTotal)
        : undefined)
    return (
      <div
        ref={ref}
        role="group"
        aria-roledescription="slide"
        aria-label={autoLabel}
        className={cn(
          'min-w-0 shrink-0 grow-0 basis-full',
          orientation === 'horizontal' ? 'pl-4' : 'pt-4',
          className,
        )}
        {...props}
      />
    )
  },
)
CarouselItem.displayName = 'CarouselItem'

// ── Arrow buttons(hover 才顯示)────────────────────────────────────────────
// 使用 DS Button (tertiary + iconOnly size md);hover-only 顯示由 wrapper 的
// opacity 控制(Button 本身不負責),**瞬間出現、不淡入**(滑過造成的變化一律不做過渡,
// tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 待辦總帳 L9「全部瞬間」延伸,
// user:「確定這樣才是一致設計語言就做」)。此 wrapper 管絕對定位、
// hover/focus 可見性與照片上的深色主題;按鈕只換形狀與照片上的配色(見 arrowButtonClass)。

// 2026-07-18 決策14(user 授權 B 案:開放完整 Button props + wrapperClassName):
// `className` 指**箭頭按鈕本身**(非定位 wrapper),
// consumer 可換 variant/size、綁 analytics onClick、傳 data-* 等完整 Button props。
// 定位層(絕對定位 + hover-only 顯示)的 className 走新 `wrapperClassName`。
// **BREAKING**:`className` 語義由「定位 wrapper」改為「按鈕」(遷移:定位覆寫改傳 wrapperClassName)。
// onClick/disabled 內部與 carousel 導覽 compose(scrollPrev/Next + 邊界 disable 保留,consumer 疊加)。
type ArrowProps = Omit<React.ComponentPropsWithoutRef<typeof Button>, 'iconOnly'> & {
  /** 定位層 wrapper 的 className(絕對定位 + hover-only 顯示層);箭頭按鈕樣式走 `className`。 */
  wrapperClassName?: string
}

// 疊在照片上:固定深色主題、半透明的浮層底、沒有邊框,圖示永遠跟現張的指示點同色(color.spec.md「Surface 分層」);放外側的就是一般的 tertiary,只換成圓形。
// 產品換了 variant 就照那個 variant 自己的底與框,也不換主題:別的 variant 沒有這片深色底,換成深色主題的白字只會看不清楚
const arrowTheme = (outside: boolean, variant: ArrowProps['variant']) => (!outside && variant === 'tertiary' ? 'dark' : undefined)
const arrowButtonClass = (outside: boolean, variant: ArrowProps['variant']) =>
  cn(
    'rounded-full',
    !outside && variant === 'tertiary' &&
      'border-0 bg-surface-raised/85 hover:bg-interaction-hover active:bg-interaction-active hover:text-foreground active:text-foreground aria-disabled:bg-none',
  )
// 疊在照片上才藏起來;放外側不蓋內容,一直看得到,到端點顯示停用、不消失(user 2026-12-22「我認為輪播元件可以照你建議」)
const arrowWrapperClass = cn(
  'opacity-0 group-hover/carousel:opacity-100',
  // 鍵盤聚焦強制顯示用 has-[:focus-visible] 不用 focus-within(2026-10-21,r1b DT-06 同族):滑鼠點箭頭 focus-within 就成立,
  // 指標移開後箭頭一直蓋在圖上;滑鼠按的不留、鍵盤按的留,與下面「到端點」那兩行同一個判準(理由的住所 = item-anatomy.tsx `SUFFIX_HOVER_REVEAL_BY_GROUP` 的 JSDoc)
  'has-[:focus-visible]:opacity-100',
  HIDE_AT_END_UNLESS_KEYBOARD,
)

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const CarouselPrevious = React.forwardRef<HTMLButtonElement, ArrowProps>(
  (
    {
      className,
      wrapperClassName,
      onClick,
      disabled,
      variant = 'tertiary',
      size = 'md',
      'aria-label': ariaLabelProp,
      ...props
    },
    ref,
  ) => {
    const { orientation, arrowPlacement, scrollPrev, canScrollPrev, scrollSnaps } = useCarousel()
    const outside = arrowPlacement === 'outside'
    const { t } = useI18n()
    // aria-label prop → I18nProvider `carousel.previous` → DS 預設
    const ariaLabel = ariaLabelProp ?? t('carousel', 'previous', '上一張')
    return (
      <div
        data-theme={arrowTheme(outside, variant)}
        className={cn(
          'absolute z-10 text-foreground',
          !outside && arrowWrapperClass,
          // 只有一個停靠位置:放外側的也收起(carousel.spec.md「邊界狀態」)
          outside && scrollSnaps.length === 1 && HIDE_AT_END_UNLESS_KEYBOARD,
          orientation === 'horizontal'
            ? cn(outside ? 'left-0' : 'left-3', 'top-1/2 -translate-y-1/2')
            : cn(outside ? 'top-0' : 'top-3', 'left-1/2 -translate-x-1/2 rotate-90'),
          wrapperClassName,
        )}
      >
        <Button
          ref={ref}
          variant={variant}
          size={size}
          startIcon={ChevronLeft}
          aria-label={ariaLabel}
          {...props}
          iconOnly
          disabled={!canScrollPrev || disabled}
          onClick={(e) => { scrollPrev(); onClick?.(e) }}
          // documented exception:視覺取向的 media carousel 箭頭用 rounded-full 圓形,
          // 不用 DS default rounded-md:圓形減少視覺方塊感壓迫內容。spec「箭頭視覺規格」有明示。
          // consumer className 疊加在後可覆寫(決策14)。
          className={cn(arrowButtonClass(outside, variant), className)}
        />
      </div>
    )
  },
)
CarouselPrevious.displayName = 'CarouselPrevious'

// code-quality-allow: long-function — 與 CarouselPrevious 結構對稱的 JSX-heavy arrow(方向/位置/邊界三態 className 組合),拆 helper 會破壞兩支對讀性
const CarouselNext = React.forwardRef<HTMLButtonElement, ArrowProps>(
  (
    {
      className,
      wrapperClassName,
      onClick,
      disabled,
      variant = 'tertiary',
      size = 'md',
      'aria-label': ariaLabelProp,
      ...props
    },
    ref,
  ) => {
    const { orientation, arrowPlacement, scrollNext, canScrollNext, scrollSnaps } = useCarousel()
    const outside = arrowPlacement === 'outside'
    const { t } = useI18n()
    // aria-label prop → I18nProvider `carousel.next` → DS 預設
    const ariaLabel = ariaLabelProp ?? t('carousel', 'next', '下一張')
    return (
      <div
        data-theme={arrowTheme(outside, variant)}
        className={cn(
          'absolute z-10 text-foreground',
          !outside && arrowWrapperClass,
          // 只有一個停靠位置:放外側的也收起(carousel.spec.md「邊界狀態」)
          outside && scrollSnaps.length === 1 && HIDE_AT_END_UNLESS_KEYBOARD,
          orientation === 'horizontal'
            ? cn(outside ? 'right-0' : 'right-3', 'top-1/2 -translate-y-1/2')
            : cn(outside ? 'bottom-0' : 'bottom-3', 'left-1/2 -translate-x-1/2 rotate-90'),
          wrapperClassName,
        )}
      >
        <Button
          ref={ref}
          variant={variant}
          size={size}
          startIcon={ChevronRight}
          aria-label={ariaLabel}
          {...props}
          iconOnly
          disabled={!canScrollNext || disabled}
          onClick={(e) => { scrollNext(); onClick?.(e) }}
          // documented exception:同 Previous,媒體導向 carousel 箭頭圓形;consumer className 疊加可覆寫。
          className={cn(arrowButtonClass(outside, variant), className)}
        />
      </div>
    )
  },
)
CarouselNext.displayName = 'CarouselNext'

// ── Dots indicator(水平:底部中央;垂直:右側中央直排)───────────────────────────────────────────────

const CarouselDots = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  const { orientation, arrowPlacement, scrollSnaps, selectedIndex, scrollTo } = useCarousel()
  const { t } = useI18n()
  if (scrollSnaps.length <= 1) return null
  const goToSlide = t('carousel', 'goToSlide', (position: number) => `跳至第 ${formatCount(position)} 張`)
  return (
    <div
      ref={ref}
      // 照片上固定深色主題 = 白點,不跟頁面的深淺色變;放外側(文字卡)跟著頁面走
      data-theme={arrowPlacement === 'outside' ? undefined : 'dark'}
      className={cn(
        'absolute z-10 flex items-center gap-1.5 text-foreground',
        // 垂直:底部中央是「下一張」箭頭的位置(CarouselNext bottom-3),疊著會互相遮住、按不到 → 改到右側中央、直排(carousel.spec.md「Orientation」)
        orientation === 'horizontal' ? 'bottom-3 left-1/2 -translate-x-1/2' : 'right-3 top-1/2 -translate-y-1/2 flex-col',
        className,
      )}
      // 2026-06-12 a11y(deep-audit R2 verdict b):APG grouped carousel 模型,非 tabs 模型。
      // APG:「picker buttons 收在 group 容器;現張的 picker button aria-disabled=true」
      // (https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)+ Embla 官方 Accessibility plugin
      // 同採 plain button + label、無 tab roles(https://www.embla-carousel.com/docs/plugins/accessibility)。
      // 為何不用完整 tabs 模型(slide=tabpanel + dot aria-controls):
      // (1) Embla snap ≠ slide — 「basis-1/3」 多張並排時 1 dot 控多張,tab↔tabpanel 1:1 不成立
      // (2) tabs 鍵盤契約(方向鍵移 tablist 內 focus)與根容器方向鍵=切張(本檔 handleKeyDown)衝突
      // (3) compound API 下 CarouselItem 不知 index,aria-controls id 接線需額外 registration
      // 舊實作 role="tablist"/"tab" + aria-selected 是半套 tabs(無 aria-controls、slide 非 tabpanel)= 非法混血。
      // 現張標記用 aria-current(非 APG 原文的 aria-disabled)— M23 DS 既有 canonical 優先:
      // FileViewer filmstrip(file-viewer.tsx aria-current={active ? 'true' : undefined})同類
      // 「視覺項導航 + 現張標記」已 codify group + button + aria-current。
      role="group"
      aria-label={t('carousel', 'dotsLabel', '輪播指示器')}
      {...props}
    >
      {scrollSnaps.map((_, i) => (
        <button
          key={i}
          type="button"
          // 現張 dot aria-current(告知 SR「你在這張」;仍可 focus / 點擊為 no-op)
          aria-current={i === selectedIndex ? 'true' : undefined}
          aria-label={goToSlide(i + 1)}
          onClick={() => scrollTo(i)}
          className={cn(
            // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」);只留選中指示點的寬度變化 —— 在畫面上變化的兩頭緩曲線(motion.spec.md「在畫面上變化」,BL-083);150ms = 改前 Tailwind 預設時長、只有指示點讀,不開 token;只在 motion-safe 底下過渡
            // 點用畫圖示的方式上色(字色 + bg-current),三階字色:現張 foreground(繼承)、滑過 fg-secondary、其他 fg-muted
            // `hc-edge`:點是拿底色畫的,強制高對比會換成按鈕底色(深色配色 = 黑),疊在深色照片或同色的頁面底上看不見 → 那個模式加一圈輪廓(forced-colors.spec.md)
            'hc-edge rounded-full bg-current',
            orientation === 'horizontal'
              ? 'h-1.5 motion-safe:[transition:width_150ms_var(--motion-easing-standard)]'
              : 'w-1.5 motion-safe:[transition:height_150ms_var(--motion-easing-standard)]',
            // 2026-06-11 a11y(R2;Phase B codex 修重疊):hit-area 垂直擴至 24px、水平 ±3px(dot 6px+gap 6px → 中心距 12px,±3 恰相切零重疊;再寬必互搶點擊)
            // — 視覺 dot 維持 6×6 不變,僅點擊目標擴大(anatomy story 原宣稱的 hit-area 機制補真)
            // 垂直直排:兩軸對調(水平擴至 24px、垂直 ±3px)
            "relative before:absolute before:content-['']",
            orientation === 'horizontal' ? 'before:-inset-y-[9px] before:-inset-x-[3px]' : 'before:-inset-x-[9px] before:-inset-y-[3px]',
            i !== selectedIndex && 'text-fg-muted hover:text-fg-secondary',
            orientation === 'horizontal' ? (i === selectedIndex ? 'w-6' : 'w-1.5') : (i === selectedIndex ? 'h-6' : 'h-1.5'),
          )}
        />
      ))}
    </div>
  )
})
CarouselDots.displayName = 'CarouselDots'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const carouselMeta = {
  component: 'Carousel',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  // 'active' 移除 — 全檔無按壓視覺(prev/next 按壓屬內嵌 Button meta,同 Notice/Alert 排除慣例;
  // 2026-07-07 詞彙統一 DS-wide 交叉掃補修)。dot hover 為自有 hover 態(字色換一階)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-surface-raised'], // 疊在照片上的箭頭;放外側的底由 Button 出(見 buttonMeta)
    fg: ['text-fg-muted', 'text-fg-secondary', 'text-foreground'], // 指示點三階
    ring: ['--ring'],
  },
} as const

export {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
  type CarouselApi,
}
