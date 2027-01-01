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

// ── 一步一步變的組法(0.1.0-beta.170,BL-1076):元件 × 擺放 × 步驟 ─────────────────────────────────────────────
// 上面那一族只拍「打開就看得到」的樣子。0.1.0-beta.168 收尾那天找到的 30 件,多半是打開之後才變:拖窄再放寬、資料晚到、停用、開著時長高、
// 藏起再打開、換到一半就操作。這一族把同一份畫面掛著不重開,每走一步拍一次;要加一種就在 SUBJECTS 加元件、在 SEQUENCES 加步驟。
// 一張圖同時排 12 種寬(每種差 31px):差幾 px 才出錯的(例:多人欄的「+N」)不用猜是哪一個寬。
const SEQUENCE_HARNESS_SOURCE = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Button } from '@/design-system/components/Button/button'
import { BulkActionBar } from '@/design-system/components/BulkActionBar/bulk-action-bar'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { Command, CommandInput, CommandItem, CommandList } from '@/design-system/components/Command/command'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Popover, PopoverBody, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Select } from '@/design-system/components/Select/select'
const w=window as any, noop=()=>{}
const TEAM=['林雅婷','陳冠宇','王思涵','張家豪','李佩珊','黃柏翰','吳欣怡','劉志明'].map((name,i)=>({id:'p'+i,name}))
const TAGS=['待設計','待開發','待測試','已上線','客戶回報','技術債','文件','法務'].map((label,i)=>({value:'t'+i,label}))
const CITIES=Array.from({length:60},(_,i)=>({value:'c'+i,label:'門市 '+String(i+1).padStart(2,'0')}))
const COLS:any=[{accessorKey:'no',header:'單號',size:160},{accessorKey:'vendor',header:'供應商',size:220},{accessorKey:'price',header:'金額',size:120}]
const ROWS=Array.from({length:1500},(_,i)=>({id:'r'+i,no:'PO-'+i,vendor:'華東區供應商 '+i,price:i*120}))
const LEFT=['no'], act=()=><button type="button" style={{width:64}}>編輯</button>
/** 產品收到的通知寫在畫面上,讀屏樹那一格就比得到「通知給了誰、給了什麼」 */
const log=(text:string)=>{document.getElementById('log')!.textContent+=text+'。'}
const never=new Promise(()=>{})
const Late=({on}:any)=>{if(on)throw never;return null}
const Hide=(React as any).Activity
const acts=(names:string[])=><>{names.map((n)=><Button key={n} variant="tertiary" size="sm">{n}</Button>)}</>
const SUBJECTS:any={
 people:(s:any)=><PeoplePicker multiple mode={s.mode} people={TEAM} value={TEAM} onChange={noop} aria-label="審核人"/>,
 peopleFixed:(s:any)=><PeoplePicker multiple width={s.base-140} mode={s.mode} people={TEAM} value={TEAM.slice(0,5)} onChange={noop} aria-label="審核人"/>,
 tags:(s:any)=><Combobox mode={s.mode} options={TAGS} value={TAGS.slice(0,6).map((t)=>t.value)} onChange={noop} aria-label="標籤"/>,
 file:()=><FileItem name="第三季業績報告與檢討.pdf" description="2.4 MB" actions={acts(['預覽','下載','移除'])}/>,
 bulk:()=><BulkActionBar selection={['a','b']} onClearSelection={noop} actions={acts(['指派','加標籤','封存','刪除'])}/>,
 pages:()=><Pagination showTotal total={400} page={5} pageSize={20} onPageChange={noop} onPageSizeChange={noop} pageSizeOptions={[20,50]}/>,
}
const PLACES:any={
 block:(x:any)=>x, hug:(x:any)=><div className="w-fit max-w-full">{x}</div>, pad:(x:any)=><div className="px-6">{x}</div>,
 grid:(x:any)=><div className="grid grid-cols-2 gap-4">{x}<span>備註</span></div>,
 row:(x:any)=><div className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate">第三季採購單</span>{x}</div>,
}
const WIDTHS=Array.from({length:12},(_,i)=>240+i*31)
// 寫死寬的那一種比外框窄 140,拖窄 140 就剛好一樣寬(再窄欄位會跟著縮、自己重量,壞了也看不出來)。會壞的只有剛好差幾 px 露得完的寬(5 個人約 132 到 176),所以排得密
const FIXED=Array.from({length:12},(_,i)=>272+i*4)
const sweep=(subject:string,place:string)=>(s:any)=><div className="grid grid-cols-2 gap-x-6 gap-y-3">{(subject==='peopleFixed'?FIXED:WIDTHS).map((base)=><div key={base} style={{width:'max(96px,calc('+base+'px + var(--drag,0px)))'}}>{PLACES[place](SUBJECTS[subject]({...s,base}))}</div>)}</div>
const table=(s:any)=><DataTable aria-label="採購單" columns={COLS} data={ROWS.slice(0,s.rows??60)} getRowId={(r:any)=>r.id} {...(s.fill?{maxHeight:'100%'}:{maxHeight:300})} selectable={s.sel||undefined} rowActions={s.act?act:undefined} pinnedLeftColumns={s.left?LEFT:undefined} enableRowDrag={s.drag} onRowReorder={noop}/>
// 觸發鈕包得深,瀏覽器才會把同一輪改到淺層的尺寸通知丟成錯誤;包得淺壞了也不報
const deep=(x:any)=>Array.from({length:12}).reduce((kid:any)=><div>{kid}</div>,x)
const SCENES:any={
 tableFrame:(s:any)=><div style={{width:'calc(700px + var(--drag,0px))',height:400}}>{table(s)}</div>,
 tableDialog:(s:any)=><Dialog open><DialogContent width="lg" aria-describedby={undefined}><DialogHeader><DialogTitle>選擇採購單</DialogTitle></DialogHeader><DialogBody>{table({...s,fill:true})}</DialogBody></DialogContent></Dialog>,
 tablePane:(s:any)=><div data-t style={{width:700,height:500,overflow:'auto'}}><div style={{minHeight:'100%',padding:16}}>{table({...s,fill:true})}</div></div>,
 tablePeople:(s:any)=><div className="grid grid-cols-2 gap-4">{[341,372,403,434,465,496].map((width)=><div key={width} style={{width:'calc('+width+'px + var(--drag,0px))'}}><DataTable aria-label={'審核 '+width} columns={[{accessorKey:'team',header:'審核人',meta:{type:'multiPerson',people:TEAM,editable:true}}] as any} data={[{id:'r0',team:TEAM}]} getRowId={(r:any)=>r.id}/></div>)}</div>,
 popGrow:(s:any)=><Popover defaultOpen>{deep(<PopoverTrigger asChild><button type="button" style={{height:s.tall?120:32}}>篩選</button></PopoverTrigger>)}<PopoverContent align="start" collisionPadding={{top:8,right:8,bottom:8,left:8}}><PopoverBody>{TAGS.map((t)=><div key={t.value} style={{height:110}}>{t.label}</div>)}</PopoverBody></PopoverContent></Popover>,
 popSide:()=><div style={{margin:'200px 0 0 300px'}}><Popover defaultOpen><PopoverTrigger asChild><button type="button">說明</button></PopoverTrigger><PopoverContent side="right" className="by-side"><style>{'.by-side{width:120px!important}.by-side[data-side=right],.by-side[data-side=left]{width:1000px!important}'}</style>出貨前要先確認庫存</PopoverContent></Popover></div>,
 comboGrow:()=>{const[v,set]=React.useState<string[]>([]);return <div style={{width:260}}><Combobox wrap options={TAGS} value={v} onChange={set} aria-label="標籤"/></div>},
 comboAll:()=>{const[v,set]=React.useState<string[]>([]);return <div style={{width:260}}><Combobox options={TAGS} value={v} onChange={(n)=>{log('選了 '+n.length+' 個');set(n)}} aria-label="標籤"/></div>},
 selectKeys:()=><div style={{width:260}}><Select options={CITIES} value="c0" onChange={(v)=>log('選了 '+v)} aria-label="門市"/></div>,
 pending:(s:any)=><React.Suspense fallback={<p>載入中</p>}><p>{s.who??'甲'}的設定</p><SegmentedControl value="a" onValueChange={(v)=>log((s.who??'甲')+' 收到 '+v)} aria-label="通知方式"><SegmentedControlItem value="a">即時</SegmentedControlItem><SegmentedControlItem value="b">每日</SegmentedControlItem></SegmentedControl><Late on={s.who==='乙'}/></React.Suspense>,
 upload:(s:any)=><><button type="button">頁首</button><FileUpload disabled={s.off} onRemove={(id)=>log('移除 '+id)} files={['合約.pdf','報價單.xlsx','發票.pdf'].map((name,i)=>({id:'f'+i,name,size:'1.2 MB',status:'completed'})) as any}/></>,
 listHide:(s:any)=><Hide mode={s.hide?'hidden':'visible'}><Command className="h-60"><CommandInput placeholder="搜尋門市"/><CommandList>{CITIES.map((c,i)=><CommandItem key={c.value} value={c.label} disabled={i===9} onSelect={()=>log('選了 '+c.label)}>{c.label}</CommandItem>)}</CommandList></Command></Hide>,
}
for(const subject of Object.keys(SUBJECTS))for(const place of Object.keys(PLACES))SCENES[subject+'-'+place]=sweep(subject,place)
// 瀏覽器把「ResizeObserver loop」只丟成 window 的 error 事件,不算例外,要自己收
w.__errors=[];addEventListener('error',(e)=>{w.__errors.push(String(e.message).slice(0,120))})
// 底色、字色跟主題走:寫死白底,深色的淺色字與框全都看不見,比像素等於沒比
document.body.className='bg-canvas text-foreground'
const root=createRoot(document.getElementById('root')!);let n=0,put:any=noop
class Catch extends React.Component<any,any>{state={e:null as any};static getDerivedStateFromError(e:any){return{e}}render(){return this.state.e?<div data-t>ERR {String(this.state.e).slice(0,80)}</div>:this.props.children}}
function Scene({id}:any){const[s,set]=React.useState<any>({});put=set;const Body=SCENES[id];return <Body {...s}/>}
w.__drag=(px:number)=>document.documentElement.style.setProperty('--drag',px+'px')
w.__scene=(id:string)=>{document.getElementById('log')!.textContent='';w.__drag(0);w.__errors.length=0;flushSync(()=>root.render(<TooltipProvider><Catch key={n++}><Scene id={id}/></Catch></TooltipProvider>))}
w.__set=(next:any,later?:boolean)=>later?React.startTransition(()=>put((s:any)=>({...s,...next}))):flushSync(()=>put((s:any)=>({...s,...next})))
root.render(<div data-harness-ready>ready</div>)`

// 拖外框:只改 CSS,不重畫元件 —— 拖視窗、拖面板就是這樣。順便重畫的話,「沒有人通知它重量」的錯會被那次重畫蓋掉
const DRAG = [{ name: 'narrow', drag: -140 }, { name: 'back', drag: 0 }]
const LOCK = [{ name: 'readonly', set: { mode: 'readonly' } }, { name: 'disabled', set: { mode: 'disabled' } }, { name: 'edit-again', set: { mode: 'edit' } }]
// 停用時也拖一次:只有外層變窄、欄位自己的寬沒變,沒有人通知它重量(0.1.0-beta.168 真的壞過)
const LOCKED_DRAG = [{ name: 'disabled-narrow', set: { mode: 'disabled' }, drag: -140 }, { name: 'disabled-back', drag: 0 }]
const PLACE_IDS = ['block', 'hug', 'pad', 'grid', 'row']
/**
 * 每一步做完拍一格:set = 產品換了 props(later = 包在 startTransition 裡)、drag = 外框變寬變窄幾 px、press / type 鍵盤、click / hover / focus 選擇器、scroll = 把第一個捲得動的捲到底。
 * 選擇器找不到 = 這一格沒量到(missing),不當成相同。
 */
const SEQUENCES = {
  ...Object.fromEntries(['people', 'peopleFixed', 'tags'].flatMap((s) => PLACE_IDS.map((p) => [`${s}-${p}`, [...DRAG, ...LOCK, ...LOCKED_DRAG]]))),
  ...Object.fromEntries(['file', 'bulk', 'pages'].flatMap((s) => PLACE_IDS.map((p) => [`${s}-${p}`, DRAG]))),
  tableFrame: [{ name: 'select-on', set: { sel: true } }, { name: 'actions-on', set: { act: true } }, { name: 'pin-on', set: { left: true } }, { name: 'drag-on', set: { drag: true } }, ...DRAG, { name: 'all-off', set: { sel: false, act: false, left: false, drag: false } }],
  tablePeople: DRAG,
  ...Object.fromEntries(['tableDialog', 'tablePane'].map((id) => [id, [{ name: 'empty', set: { rows: 0 } }, { name: 'late-rows', set: { rows: 1500 } }, { name: 'bottom', scroll: true }]])),
  popGrow: [{ name: 'trigger-taller', set: { tall: true } }, { name: 'trigger-back', set: { tall: false } }],
  popSide: [],
  comboGrow: [{ name: 'open', click: '[role=combobox]' }, ...[1, 2, 3, 4, 5].map((i) => ({ name: `pick-${i}`, click: `[role=option]:nth-of-type(${i})` }))],
  comboAll: [{ name: 'open', click: '[role=combobox]' }, { name: 'all', click: 'button:has-text("全選")' }, { name: 'down', press: 'ArrowDown' }, { name: 'enter', press: 'Enter' }],
  selectKeys: [{ name: 'open', click: '[role=combobox]' }, { name: 'page-down', press: 'PageDown' }, { name: 'enter', press: 'Enter' }],
  pending: [{ name: 'switching', set: { who: '乙' }, later: true }, { name: 'click-while-switching', click: '[role=radio]:has-text("每日")' }],
  upload: [{ name: 'focus-row', focus: 'button[aria-label*="報價單"]' }, { name: 'disabled', set: { off: true } }, { name: 'enabled', set: { off: false } }],
  listHide: [{ name: 'hover-disabled', hover: '[cmdk-item][aria-disabled=true]' }, { name: 'hidden', set: { hide: true } }, { name: 'shown', set: { hide: false } }, { name: 'enter', focus: '[cmdk-input]', press: 'Enter' }],
}
export const SEQUENCE_HARNESS = SEQUENCE_HARNESS_SOURCE
export const SEQUENCE_HTML = COMPOSITION_HTML.replace('<div id="root"></div>', '<div id="root"></div><p id="log"></p>').replace('background:#ddd', '')
/** 每一種:{ id, steps };第一格一律是剛打開的 static */
export function sequences(filter = []) {
  return Object.entries(SEQUENCES).map(([id, steps]) => ({ id: `seq-${id}`, scene: id, steps })).filter(({ id }) => !filter.length || filter.some((f) => id.includes(f)))
}
