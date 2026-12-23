# AgentLogo 設計原則(AgentPanel 家族附屬資產;獨立 SSOT)

> **本 spec 是 AgentPanel 家族標誌的獨立 SSOT**。品牌色階常數 `AGENT_BRAND`、動畫的值(循環「起 / 收」兩條曲線 = `agent-panel-logo.tsx` 的 `SWELL` / `SETTLE`)與動畫總表住 `./agent-panel.spec.md`「動畫的值」;程式碼對應 `agent-panel-logo.tsx`,機械閘 `scripts/gates/browser/agent-logo-continuity-invariant.mjs` / `scripts/gates/static/agent-logo-brand-scale-invariant.mjs`。
>
> **Layout Family**:同 `agent-panel.spec.md`(self-contained 容器家族);標誌是 SVG 資產,無 row / pill / field anatomy,本檔不另立 family。

## AgentLogo(標誌;附屬資產)

- **造型** = user 提供黃金比例莫比烏斯 SVG 定稿(內橢圓長短軸比 φ、軸角 121.717°);產品用尺寸 16-48(展示 story 放大到 72 只為逐格檢視動畫,不是新的產品級距)。**所有尺寸同一造型**(4 層:面 + 底面陰影 + 面 + 提亮),不設簡化檔(2026-09-02 user 拍板,原話(逐字)「另外我覺得 ai agent logo 不需要多一個簡化的版本，目前的形狀其實很規則」)。
- **一息 3 秒**(文字微光 2s 另計);緩動 = swell(吸/起)/ settle(呼/收)/ exit(加速起步);swell / settle 是本家族自己的值(見檔頭),exit 是共用 token `--motion-easing-exit`。
- **呼吸包絡(招喚與思考共用)**:0 靜 → **35% 吸頂**(脹 1.07、白疊層 14%)→ **85% 回落到底** → **85–100% 靜止空拍**;呼出去的波 0–35% 貼邊聚亮 → 35% 離體 → **90% 散盡**(比本體多 0.15s 餘韻)。節奏照人靜息時的呼吸:一息 3–5s、呼比吸長、呼完停一下([NCBI StatPearls](https://www.ncbi.nlm.nih.gov/books/NBK537306/)、[Deranged Physiology](https://derangedphysiology.com/main/cicm-primary-exam/respiratory-system/Chapter-539/inspiratory-pause-ie-ratio-and-inspiratory-rise-time))。
  **亮暗用白疊層做,不用透明度**:本體不透明度恆 1 —— 在白面上變淡看起來像停用,跟縮放疊加還是前庭誘因([MDN prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion))。
- **每次進入狀態從靜止起跑**:SMIL `begin="indefinite"` + 掛載當下 `beginElement()`(寫 `begin="0s"` 的話,晚掛的動畫會從半途起跑);同一 commit 掛上的標誌本體與 FAB 光圈同相。
  **起跑鍵必含 exit 段**:think → 減速段新掛的洞形變與亮度淡出同樣是 `begin="indefinite"`,鍵不含該段就永不起跑,停定瞬間會跳一下;已起跑的呼吸疊層由 `data-begun` 守衛不重啟。
  閘 `scripts/gates/browser/agent-logo-continuity-invariant.mjs`:C6 量這一條;C7 / C8 只讀原始碼、任何環境都跑 —— C7 從定稿 path 反解圓心比對 `LOGO_CX/LOGO_CY` 並掃把 627 當中心的殘留,C8 擋轉速寫死:ω 必須由 `BREATH_S / SPIN_TURNS_PER_BREATH` 推出,且一息必須切成整數圈。
- **狀態**(prop `state`;「招喚/漣漪」為本家族新造狀態名,定義唯一住所=本節):
  - **still 靜止(=待機)**:完全不動。2026-09-02 user 原話(逐字)「我認為 ai agent logo的待機狀態的動畫一律改成靜止」;不另立呼吸態、狀態分類收斂為三態是 AI 推導。
  - **attract 招喚**(空狀態/FAB 有新訊):呼吸包絡上的脹 1.07+吸氣微亮(白疊層 0→14%→0→0)
    +遮罩單波(雙色放射盤內藍 .5→靛 .44→紫 .34→邊緣 0;行程 560→830;0–35% 貼邊聚亮(swell)、
    35% 離體擴散(settle)、90% 散盡;遮罩護負空間、無模糊)。`ripple={false}` 供 FAB 光圈代位。
  - **think 思考**(=回覆中),三段接起來速度都連續:
    靜止起步 → 加速 0.25s(= 半圈,exit 曲線,位移 126°)→ 等速 **720°/s(0.5s/圈 = 一息/6)**,linear,**持續到離開思考,一直思考就不停** → 離開思考 → **減速段**:從當下角度以 exit 曲線的時間鏡像 (0,0,0.7,1) 續轉最小 ≥252° 且落回正位 0° 的角度(時長 Δ/(ω·0.7) ∈ 0.50–1.21s),**停定即接靜止、不淡入**(見「轉場」)。加速未完即離開 → 等加速段結束再減速;<1 影格直接切。
    **轉速為什麼是 0.5s/圈**:各家出貨的轉圈最快一檔是 0.45–0.69s([Chakra v2](https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/spinner/spinner.tsx#L68)、[Carbon](https://github.com/carbon-design-system/carbon/blob/f577d3573ab87b97fb774a3482402ffed375aa1b/packages/styles/scss/components/loading/_animation.scss#L13)),實心雙緞帶比細弧線更吃轉速,所以取這一檔;不取 0.45s,因為一息除不盡整數圈。整圈才重複一次 = 2.0 Hz,低於 [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) 的 3 次/秒。
    **負空間形變跟著轉速**:起步 0.25s 洞由橢圓變正圓(同 exit 曲線),等速時持圓,減速段變回橢圓(同減速曲線與時長),停定 0° 時正好回定稿形。形狀說速度、亮度說呼吸(2026-09-02 user 拍板,原話(逐字)「此外之前應該也有定義過中間的負空間會有形變的效果從原本的橢圓變成圓形之類的,我認為這個很適合用在速度很快的時候」)。另加吸氣微亮(亮度 6s=2 息,峰值 14% 與招喚統一)與色流動(色場定錨畫布=漸層同構逆轉,減速段同步)。
- **轉心 = 外輪廓圓心 (634.671, 604.106),不是 viewBox 中心 (627, 627)**:旋轉 / 縮放 / 波源全部用它。墨色區是圓盤(r=505.300)減內橢圓,圓盤的圓心跟 viewBox 中心差 24.145 單位;繞 viewBox 中心轉,思考態外緣每圈晃一次(24px 下約 0.9px)、招喚態的光暈會跟本體錯開。也不移到洞心:外緣晃得更多。
- **負空間不置中**:轉最快時洞已是正圓,跟圓盤同心就成了完美圓環 = 看不出在轉,恰好在最需要速度感的一刻把速度訊號關掉;而且洞心與圓盤心的距離是定稿造型的一部分,要歸零只能改寫定稿路徑。
- **轉場**:狀態切換=新狀態 0.15s 淡入(`--motion-duration-overlay`,只動 opacity),禁跳切;**例外:still ↔ think
  不淡入** —— 兩邊交接那一刻本來就長得一模一樣,淡入會讓整顆先變透明再回來 = 斷層。淡入只留給形態真的不同的交接(招喚 ↔ 其他)。減速段的色場基底亦設為當下角度,否則起跑前一影格會閃回 0°。
  **減動作**:互動觸發必可停(WCAG 2.3.3);常駐 loop 全停(嚴於條文),一律回靜止、淡入亦停。
- 多實例安全:漸層/遮罩 id 以 useId 唯一化。

本檔修訂沿革(兩條緩動 2026-11-15 前的 token 名、移除的簡化檔、轉速依據 2026-09-02 → 09-05 的更正與撤除的引用)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/agent-panel-logo.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel-fab.spec.md`
- `agent-panel.spec.md`
