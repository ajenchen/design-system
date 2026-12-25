/**
 * 產品會這樣寫的組法:會捲的那一塊 × 產品自己加的 class / style / 內容(0.1.0-beta.168,BL-1070)。
 * 公開範例沒有這些寫法,改壞了範例照樣一模一樣;`scripts/tools/state-compare.mjs --shoot --source=<樹>` 用它在改前、改後兩棵原始碼上各拍一次。
 * 只放產品真的會寫、而且曾經被改壞的寫法;要加一種就加在下面三張表,十二種容器自動各拍一次。
 */
/** 產品加在那一塊上的 class */
const CLASSES = { plain:'', abs:'absolute inset-0', absB:'absolute inset-x-0 bottom-0 h-40', sticky:'sticky top-0', rel:'relative', fixed:'fixed inset-8', round:'rounded-xl', roundB:'rounded-xl border-2 border-[red]', shadow:'rounded-lg shadow-lg', ring:'rounded-lg ring-2 ring-[red]', rnone:'rounded-none', half:'bg-[rgb(0,0,255,.15)]', bg:'bg-muted', grad:'bg-linear-to-b from-[yellow] to-[cyan]',
 before:"relative before:content-[''] before:absolute before:inset-0 before:-z-10 before:bg-[yellow]", beforeIso:"relative isolate before:content-[''] before:absolute before:inset-0 before:-z-10 before:bg-[yellow]", beforeBar:"relative before:content-[''] before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-[red]", afterBar:"relative after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-[red]", afterFade:"relative after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:h-10 after:bg-linear-to-t after:from-[white] after:pointer-events-none",
 ovis:'overflow-visible', ohid:'overflow-hidden', mt:'mt-6', mx:'mx-4', negm:'-mx-4', p0:'p-0', p6:'p-6', scale:'scale-95', tf:'translate-x-4', op:'opacity-60', blur:'backdrop-blur', maxh:'max-h-40', h:'h-40', minh:'min-h-0 flex-1', w:'w-60', flex:'flex flex-col gap-4', grid:'grid grid-cols-2 gap-4', space:'space-y-4', divide:'divide-y divide-[red]', kidP:'[&>*]:p-2', kidBg:'[&>div]:bg-[rgb(255,0,0,.1)]', vp:'[&_[data-radix-scroll-area-viewport]]:bg-[lightyellow]', vpP:'[&_[data-radix-scroll-area-viewport]]:p-4', vpD:'[&_[data-radix-scroll-area-viewport]>div]:!block', z:'relative z-50', iso:'isolate', mask:'[mask-image:linear-gradient(black_80%,transparent)]', clip:'[clip-path:inset(0_round_12px)]', outline:'outline-2 outline-[red]', text:'text-center text-[20px]' }
/** 產品加在那一塊上的行內 style */
const STYLES = { sAbs:{position:'absolute',inset:0}, sFixed:{position:'fixed',inset:40}, sBg:{background:'linear-gradient(yellow,cyan)'}, sRad:{borderRadius:20}, sBord:{border:'2px solid red'}, sShadow:{boxShadow:'0 0 0 4px red'}, sPad:{padding:24}, sMaxH:{maxHeight:160}, sH:{height:160}, sZ:{position:'relative',zIndex:30}, sVar:{'--x':1} }
/** 產品放進去的內容(tsx 片段;`L(n)` = n 列字) */
const CONTENTS = { kFixed:`<><div className="fixed inset-x-0 bottom-0 h-10 bg-[orange]">固定列</div>{L(40)}</>`, kFixedS:`<><div style={{position:'fixed',top:0,right:0,width:80,height:80,background:'orange'}}>角落</div>{L(40)}</>`, kFixedCss:`<><div className="pfix">自己樣式表</div>{L(40)}</>`, kFixedDeep:`<div><div><div className="fixed inset-0 bg-[rgb(0,0,0,.2)]"/>{L(40)}</div></div>`, kAbsBg:`<div className="relative"><div className="absolute inset-0 -z-10 bg-[yellow]"/>{L(40)}</div>`, kAbsBgNoRel:`<><div className="absolute inset-0 -z-10 bg-[yellow]"/>{L(40)}</>`, kAbsTR:`<><div className="absolute right-2 top-2 size-10 bg-[orange]"/>{L(40)}</>`, kAbsBR:`<><div className="absolute bottom-2 right-2 size-10 bg-[orange]"/>{L(40)}</>`,
 kSticky:`<><div className="sticky top-0 z-10 bg-[lightblue] h-10">黏頂</div>{L(40)}</>`, kStickyB:`<>{L(40)}<div className="sticky bottom-0 bg-[lightblue] h-10">黏底</div></>`, kWrapFlex:`<div className="flex min-h-full flex-col"><div className="flex-1 bg-[lightyellow]">短</div><div className="h-10 bg-[orange]">底</div></div>`, kHFull:`<div className="h-full bg-[lightyellow]">撐滿</div>`, kGrid:`<div className="grid h-full place-items-center">置中</div>`, kCenter:`<div className="m-auto w-40 bg-[lightyellow]">置中</div>`, kBleed:`<><div className="-mx-6 bg-[yellow] h-20"/>{L(40)}</>`, kImg:`<><div className="h-40 bg-linear-to-r from-[red] to-[blue]"/>{L(40)}</>`, kWide:`<div className="w-[900px] bg-linear-to-r from-[red] to-[blue]">{L(30)}</div>`, kNegZ:`<div className="relative -z-10 bg-[yellow]">{L(30)}</div>`, kHiZ:`<><div className="relative z-50 bg-[yellow] h-10">高</div>{L(40)}</>`,
 kRound:`<div className="m-2 rounded-xl border-2 border-[red] overflow-hidden"><div className="h-20 bg-[yellow]"/>{L(30)}</div>`, kNest:`<><div className="h-32 overflow-auto rounded-lg border bg-[lightyellow]">{L(20)}</div>{L(30)}</>`, kFirst:`<>{Array.from({length:30},(_,i)=><div key={i} className="mt-4 first:mt-0 last:mb-8 only:p-9">列 {i}</div>)}</>`, kBlend:`<><div className="mix-blend-multiply bg-[cyan] h-20"/>{L(40)}</>`, kBackdrop:`<><div className="sticky top-0 z-10 h-10 backdrop-blur bg-[rgb(255,255,255,.5)]">霧</div>{L(40)}</>`, kFrag:`<>{'文字'}{L(40)}</>`, kInline:`<span className="bg-[yellow]">只有一行</span>`, kMarginCol:`<div className="my-8 bg-[yellow]">{L(40)}</div>`, kFloat:`<><div className="float-right size-24 bg-[orange]"/>{L(40)}</>`, kPct:`<><div className="h-1/2 bg-[yellow]">一半高</div>{L(10)}</>`, kFocus:`<>{L(3)}<button type="button" className="absolute left-0 top-0 focus:ring-2">左上鈕</button>{L(40)}</>` }

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody } from '@/design-system/components/Sheet/sheet'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { SurfaceBody } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { SidebarProvider, Sidebar, SidebarContent, SidebarHeader } from '@/design-system/components/Sidebar/sidebar'
import { DataTable } from '@/design-system/components/DataTable/data-table'
const w=window as any
const L=(n:number)=>Array.from({length:n},(_,i)=><div key={i} className="px-2 leading-6">第 {i+1} 列內容</div>)
const KID:any={ ${Object.entries(CONTENTS).map(([k,v])=>k+':()=>'+v).join(',\n')} }
const Box=({children,c=''}:any)=><div className={'relative flex h-[300px] w-[420px] flex-col bg-surface '+c}>{children}</div>
const cols:any=[{accessorKey:'a',header:'名稱'},{accessorKey:'b',header:'狀態'},{accessorKey:'c',header:'負責人'}], rows=Array.from({length:40},(_,i)=>({id:String(i),a:'專案 '+i,b:'進行中',c:'林雅婷'}))
const H:any={
 sa:(p:any,k:any)=><Box><ScrollArea {...p} data-t className={'min-h-0 flex-1 '+(p.className??'')}>{k??L(40)}</ScrollArea></Box>,
 saCard:(p:any,k:any)=><Box c="rounded-xl border overflow-hidden"><ScrollArea {...p} data-t className={'min-h-0 flex-1 '+(p.className??'')}>{k??L(40)}</ScrollArea></Box>,
 saR:(p:any,k:any)=><Box><ScrollArea {...p} data-t className={'h-[260px] rounded-lg border '+(p.className??'')}>{k??L(40)}</ScrollArea></Box>,
 dlgBody:(p:any,k:any)=><Dialog open><DialogContent width="sm" aria-describedby={undefined}><DialogHeader><DialogTitle>編輯專案</DialogTitle></DialogHeader><DialogBody {...p} data-t>{k??L(40)}</DialogBody><DialogFooter><button type="button">儲存</button></DialogFooter></DialogContent></Dialog>,
 dlg:(p:any,k:any)=><Dialog open><DialogContent width="sm" aria-describedby={undefined} {...p} data-t><DialogHeader><DialogTitle>編輯專案</DialogTitle></DialogHeader>{k??<DialogBody>{L(40)}</DialogBody>}</DialogContent></Dialog>,
 dlgSa:(p:any,k:any)=><Dialog open><DialogContent width="sm" aria-describedby={undefined}><DialogHeader><DialogTitle>編輯專案</DialogTitle></DialogHeader><ScrollArea {...p} data-t className={'min-h-0 flex-1 '+(p.className??'')}>{k??L(40)}</ScrollArea></DialogContent></Dialog>,
 sheet:(p:any,k:any)=><Sheet open><SheetContent aria-describedby={undefined}><SheetHeader><SheetTitle>詳細資料</SheetTitle></SheetHeader><SheetBody {...p} data-t>{k??L(40)}</SheetBody></SheetContent></Sheet>,
 popSa:(p:any,k:any)=><Popover open><PopoverTrigger asChild><button type="button">開</button></PopoverTrigger><PopoverContent align="start" width="hug" className="flex h-[300px] w-[300px] flex-col p-0"><ScrollArea {...p} data-t className={'min-h-0 flex-1 '+(p.className??'')}>{k??L(40)}</ScrollArea></PopoverContent></Popover>,
 popBody:(p:any,k:any)=><Popover open><PopoverTrigger asChild><button type="button">開</button></PopoverTrigger><PopoverContent align="start" className="flex h-[300px] flex-col p-0"><SurfaceBody {...p} data-t>{k??L(40)}</SurfaceBody></PopoverContent></Popover>,
 tabs:(p:any,k:any)=><Box><Tabs value="a" className="flex min-h-0 flex-1 flex-col"><TabsList><TabsTrigger value="a">總覽</TabsTrigger><TabsTrigger value="b">成員</TabsTrigger></TabsList><TabsContent value="a" {...p} data-t className={'mt-0 min-h-0 flex-1 overflow-y-auto '+(p.className??'')}>{k??L(40)}</TabsContent></Tabs></Box>,
 side:(p:any,k:any)=><div className="relative h-[300px] w-[420px]"><SidebarProvider className="h-full min-h-0"><Sidebar><SidebarHeader>工作區</SidebarHeader><SidebarContent {...p} data-t>{k??L(40)}</SidebarContent></Sidebar></SidebarProvider></div>,
 tbl:(p:any)=><Box><DataTable {...p} data-t columns={cols} data={rows} maxHeight="280px"/></Box> }
const r=createRoot(document.getElementById('root')!);let n=0
class E extends React.Component<any,any>{state={e:null as any};static getDerivedStateFromError(e:any){return{e}}render(){return this.state.e?<div data-t>ERR {String(this.state.e).slice(0,80)}</div>:this.props.children}}
w.__show=(h:string,p:any,k:string|null)=>r.render(<TooltipProvider><E key={n++}>{H[h](p,k?KID[k]():null)}</E></TooltipProvider>)
r.render(<div data-harness-ready>ready</div>)`

/** 樣式要編進來的字(表裡的 class 不在 DS 原始碼裡) */
export const COMPOSITION_CSS_SOURCES = [HARNESS, ...Object.values(CLASSES).map((c) => `<i class="${c}">`)]
/** 一直在變的東西停掉,同一份原始碼拍兩次才會一模一樣;`.pfix` = 產品自己樣式表裡的固定區塊 */
export const COMPOSITION_CSS = '\n.pfix{position:fixed;left:0;top:0;width:90px;height:60px;background:orange}*,*::before,*::after{caret-color:transparent!important;transition:none!important}'
export const COMPOSITION_HTML = '<!doctype html><html lang="zh-Hant"><body style="margin:0;padding:20px;background:#ddd"><div id="root"></div></body></html>'
export const COMPOSITION_HARNESS = HARNESS

const HOSTS = ['sa', 'saCard', 'saR', 'dlgBody', 'dlg', 'dlgSa', 'sheet', 'popSa', 'popBody', 'tabs', 'side', 'tbl']
/** 每一種組法:{ id, args },args 照原樣交給頁面的 `__show(容器, props, 內容名)`。表格的內容由欄位定義決定,不吃 CONTENTS。 */
export function compositions(filter = []) {
  const all = HOSTS.flatMap((host) => [
    ...Object.entries(CLASSES).map(([name, className]) => ({ id: `${host}_${name}`, args: [host, className ? { className } : {}, null] })),
    ...Object.entries(STYLES).map(([name, style]) => ({ id: `${host}_${name}`, args: [host, { style }, null] })),
    ...(host === 'tbl' ? [] : Object.keys(CONTENTS).map((name) => ({ id: `${host}_${name}`, args: [host, {}, name] }))),
  ])
  return filter.length ? all.filter(({ id }) => filter.some((f) => id.includes(f))) : all
}
