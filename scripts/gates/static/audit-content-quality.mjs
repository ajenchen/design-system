#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「| 只供截圖、量測或自動測試 | 標為測試專用，保留直接網址。 |」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#規格與範例雙向檢閱 「檢閱器的值須與所選條件及實際顯示的部位一致。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#規格與範例雙向檢閱 「改名、調整程式排版或改寫文件介紹，不能讓同一示範算兩次。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「同頁公開範例應有不同名稱與內容。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「說不出，或同元件別的公開頁已經寫過、畫過，就合併。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「至少一例，不指定 `Default`。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「總覽必備，其餘依適用性逐章檢閱。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#三層定位 「一則完整的 `UsageGuidance` 即可。既有分篇須回答至少兩種不同的判斷問題。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 story 「初始狀態由範例明確傳入。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#禁止自製控制項 「若父層已透過原生選單處理，`role="option"` 不重複綁定。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「| 公開元件與內部零件 | `Design System/{Components 或 Internal}/{Name}/{展示、設計規格或設計原則}` |」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「| 設計代碼與模式 | `Design System/{Tokens、Patterns 或 Internal Patterns}/{Name}` |」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「元件用 PascalCase，子頁不重複元件名。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「模式的英文單字以空格分開，如 `Action Bar`。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「設計代碼沿用資料夾的構詞，如 `LayoutSpace`。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「保留英文 PascalCase 匯出名稱」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「在單一測試範例標 `tags: ['test-only']`。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Storybook 版本與匯入路徑 「版本跟隨根目錄 `package.json` 的 `storybook`，相關套件統一精確版號。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Storybook 版本與匯入路徑 「主設定與附加套件預設檔使用 ESM，初值用 `initialGlobals`，收尾用 `afterEach`。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Storybook 版本與匯入路徑 「型別從 `@storybook/react-vite` 匯入。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Storybook 版本與匯入路徑 「測試工具在檔頭從 `storybook/test` 靜態匯入，動態匯入可能讓 `play` 失敗。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名 「每個 `title` 只屬於一個檔案。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名 「除設計規格頁外，啟用 `autodocs` 的頁面須在 `parameters.docs.description.component` 用一至三句說明用途與選用條件。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名 「公開範例不可用 `!dev` 或 `test-only` 隱藏。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 story 「截圖、無障礙和互動測試需要的開啟快照集中在 `test-only` 的 `OpenSnapshot`，避免同頁的遮罩和焦點互相干擾。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名 「側欄與文件頁不顯示，清單、直接網址、無障礙與互動測試仍保留。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名 「不得以 `!autodocs` 取代，也不得搭配 `!dev` 或 `!test`。」
// @implements packages/design-system/ds-canonical/skills/story-writing/references/anatomy-standard.md#為什麼強制 `name:` 覆寫 「側欄用中文 `name:` 顯示章名，不加序號。」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group O — Storybook content quality(2026-05-15 user-mandated,gap 補) 「| 40 | **Title 命名 quality** | 依 `story-rules.md`「Title 命名」區分類別。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#禁止自製控制項 「可能放不下的表格包 `ScrollArea` 加一條橫向 `ScrollBar`，不手寫 `overflow-x-auto`。」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group O — Storybook content quality 「| 41 | **Story name jargon**」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group O — Storybook content quality 「| 42 | **範例佔位符 / 抽象代號**」
// @implements packages/design-system/src/components/Button/button.spec.md#danger prop — 語意意圖 「| `primary` + `danger` | **立即且不可逆**」
// @implements packages/design-system/src/tokens/color/color.spec.md#文字色 Step 原則 「白底、灰底上用 step-6(`text-info` / `text-success` / `text-error`」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#何時不用 「沒有側欄、只有這一排當主導覽 → `size="lg"` 的 Tabs(見「Size」)」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#何時不用 「產品要不要有側欄:主功能 3 個以上就用側欄」
// Periodic content-quality audit for Storybook stories.
/**
 * @gate-contract
 *   保證: Storybook story 的內容品質不漂移 —— 非 anatomy 的序號名、literal Markdown / 反引號、Autodocs 缺說明、
 *         anatomy 顯示名漂移、兩個 CSF 共用 title、同一個元件兩頁寫了同一句、複製到剪貼簿的 Toast 用了 success、範例的做法跟規格相反等(下面 Detects 清單逐條),
 *         --check 在 PR 必過跑(2026-11-04 起,原本只在夜間 meta lane)
 *   紅: 注入任一條違規(序號名、literal 反引號、缺 Autodocs 說明、複製類 Toast 寫 success…)→ --check 必須指名該檔並 exit 1;
 *       對照組在 scripts/tests/gates/static/test-audit-content-quality.mjs
 *   綠: 現況 0 筆時 exit 0;純靜態、不讀時間,同一棵樹重複跑結果相同
 */
// Catches drift that write-time hooks miss — runs across ALL files, not single edit.
//
// Modes:
//   --check : report violations(exit 1 if any)
//   --fix   : auto-fix mechanical drift(numbering),report content-judgement issues
//
// Detects:
//   1. Story names with unnecessary numbering
//   2. Principles cross-references in plain text without LinkTo(對照X頁 / 見X / 跳X)
//   3. Auto-generated stub patterns(`<X> 場景` CamelCase split without real content)
//   4. Missing `name:` zh-TW on stories(showcase / principles)
//   5. Storybook technical-probe visibility drift(`test-only` semantics);清單 scripts/data/storybook-probe-inventory.json
//      裡的每一則都要在、標籤恰好是 test-only。範本的頁不開文件頁,匯入檢查頁的元件數要取自實際匯出。
//      同頁範例同名或僅改名複製、展示頁重放規格矩陣、以隱藏測試充當公開範例。
//   6. Literal Markdown in JSX canvas: **emphasis** and `code` backticks on every story page —— the canvas shows them as-is
//   7. 複製到剪貼簿的 Toast 用了 success(2026-11-26):toast.spec.md 變體表 neutral 那一列的例子就是「已複製到剪貼簿」。
//      範圍 = story 檔 + stories-helpers(範例共用的 done / DemoMenu 也會畫進 story)。
//      認三種寫法:toast({ variant: 'success', title }) / done(title)(stories-helpers/examples/demo-actions.tsx 的 done 預設 success,
//      第二個參數不是 neutral 等其他變體就算)/ DemoMenu 選單項 { done: title }(沒給 doneVariant 或給 success)。
//      「複製類」= 標題提到剪貼簿,或「複製 / 拷貝」連同「連結 / 網址」—— 只認讀者在 Toast 上看得到的那句話;
//      「已複製一份」「已複製專案範本」(另做一份新的東西)不是剪貼簿,不收。
//   8. 退役的密度用字「一般密度 / 大密度」寫回來(2026-12-11 BL-165):BL-126 已統一成「標準 / 寬鬆」(density.spec.md「預設同步(density convenience)」)。
//      範圍 = packages/design-system/src 底下的規格(.md)、story 與元件原始碼(.tsx / .ts / .css,含註解 —— 註解也是下一個人讀到的說法)。
//      白名單 = RETIRED_DENSITY_ALLOW:user 逐字原話引文與 density.spec.md 的歷史說明,各以「檔案 + 那一行必有的一段原文」認,
//      不認行號(上面加一行就漂);同一行另寫一個沒被白名單包住的舊用字照樣紅。
//   9. story 名稱讀者看不懂:內部代號、佔位文字、整個英文、夾了不是元件名或品牌的英文、驗證備註、CSS 術語。
//  10. 手寫的表格捲動區:`overflow-x-auto` 包 `<table>` → 改用 ScrollArea + 橫向 ScrollBar(BL-780;停點由元件量)。
//      9、10 原是 audit-story-quality.mjs(2026-05-23),2026-12-23 併進來。
//  11. 範例的做法跟規格相反(BL-968)。範圍 = src 底下的 story 檔、`_*.tsx` 示範檔與 stories-helpers,三種:
//      a. 救得回來的刪除(文案寫移到垃圾桶,或「可以…還原 / 復原」)確認鈕用紅底主按鈕:`<ConfirmAction>` 沒寫 `danger={false}`、
//         或 `<Button variant="primary" danger>` 的字就是移到垃圾桶。紅底留給救不回來的(button.spec.md「danger prop — 語意意圖」)。
//      b. 狀態圖示用了字的顏色:同一個物件有 `icon` 又有 `text-{狀態}-text`,而且沒有同色淡底(`-subtle`)。白底、灰底上用 `text-{狀態}`
//         (color.spec.md「文字色 Step 原則」)。
//      c. 拿主功能(訂單 / 顧客 / 產品 / 商品)當頁籤:要在說明寫「沒有側欄」、用 `size="lg"`、不到 3 個;標題是 ❌ 的反例不算
//         (tabs.spec.md「何時不用」、sidebar.spec.md「何時不用」)。
//  12. 同一個元件的兩則公開範例寫了同一句。只看說明(文件頁描述、ExampleSection 的說明、DocText、清單、對照表格子),不看示範資料;
//      去掉標點空白後 10 字以上、一字不差才算,比整句,也比逗號後面那半句(前半句常是條件,同一個條件可以有兩種結果)。
//      抓不到的:換個講法說同一件事(靠寫的人照 story-rules.md「範例最高準則」比)、寫在 story 物件外面同檔小元件裡的字。
//
// Usage from Stop hook: `node scripts/gates/static/audit-content-quality.mjs --check` (silent if OK, warn if drift).

import { existsSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import ts from 'typescript';
import { realMarkers } from '../../lib/real-marker.mjs';
import { maskComments } from '../../lib/source-comments.mjs';

// Storybook also exposes token and pattern stories; a content gate limited to
// components would let reader-visible drift ship through those two IA branches.
const STORIES_DIR = 'packages/design-system/src';
const fix = process.argv.includes('--fix');

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) yield* walk(p);
    else if (p.endsWith('.stories.tsx')) yield p;
  }
}

const markdownEmphasisPattern = /\*\*[^*\s](?:(?!\*\*)[\s\S])*?\*\*/g;
// 2026-10-20(T12):Markdown 反引號在 canvas 一樣原樣顯示。每一頁都是 0 個,沒有既有欠債。
const markdownCodePattern = /`[^`\n]+`/g;
const isTeachingPage = file => /\.principles\.stories\.tsx$/.test(file) || /\/src\/(?:tokens|patterns)\//.test(file);
// 不會顯示在畫面上的屬性(class / 識別 / 值)。只用在教學頁 <code> 裡面的屬性:其他地方的屬性一律看
const nonRenderedAttribute = /^(?:className|class|kind|name|key|id|src|href|value|defaultValue|variant|size|type|align|side|mode|layout|role|style|data-.*)$/;

function propertyName(node) {
  if (!node.name) return null;
  if (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) return node.name.text;
  return null;
}

function isDocsDescriptionMarkdown(node) {
  const ancestorProperties = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isPropertyAssignment(parent)) ancestorProperties.push(propertyName(parent));
  }
  return ancestorProperties.some(name => name === 'component' || name === 'story')
    && ancestorProperties.includes('description')
    && ancestorProperties.includes('docs');
}

function findLiteralMarkdownEmphasis(file, content, pattern = markdownEmphasisPattern) {
  const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const samples = new Set();
  const addSample = value => {
    for (const match of value.matchAll(pattern)) {
      samples.add(match[0].replace(/\s+/g, ' ').trim().slice(0, 100));
    }
  };
  const visit = node => {
    if (ts.isJsxElement(node)) {
      let directTextSegment = '';
      const flushDirectText = () => {
        addSample(directTextSegment);
        directTextSegment = '';
      };
      for (const child of node.children) {
        if (ts.isJsxText(child)) {
          directTextSegment += child.text;
        } else if (
          ts.isJsxExpression(child)
          && child.expression
          && (
            ts.isIdentifier(child.expression)
            || ts.isStringLiteral(child.expression)
            || ts.isNoSubstitutionTemplateLiteral(child.expression)
            || ts.isTemplateExpression(child.expression)
          )
        ) {
          directTextSegment += child.expression.getText(sourceFile);
        } else {
          flushDirectText();
        }
      }
      flushDirectText();
    } else if (ts.isJsxText(node)) {
      addSample(node.text);
    } else if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      && !isDocsDescriptionMarkdown(node)
    ) {
      addSample(node.text);
    } else if (ts.isTemplateExpression(node) && !isDocsDescriptionMarkdown(node)) {
      addSample(node.getText(sourceFile));
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return [...samples];
}

/**
 * 畫面上的 Markdown 反引號(T12 / F8):看「會顯示的文字」—— JSX 文字,加上**所有字串**(引號字串、樣板字串的文字段)。
 * 字串不管是直接寫在 JSX 裡、當屬性,還是先放進資料陣列 / 物件再 map 出來,都會原樣到畫面上(2026-10-21 r1b fields 複驗 D1:
 * Field 設計規格 Props 表的說明欄是陣列字串,經 `<Td>{desc}</Td>` 顯示,舊版只看 JSX 子節點與屬性,看不到)。
 * 只排除讀者看不到原字、或會被渲染成程式碼的位置:docs description 與 argTypes description(Storybook 以 Markdown 渲染,反引號變成 code)、
 * docs.source(以程式碼區塊顯示)、<code> / <pre> 裡、className / style / data-* 屬性。樣板字串的分隔符本身是程式碼(不算)。
 */
function findLiteralMarkdownCode(file, content) {
  const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hits = [];
  // 教學頁只認直接包著這段字的那一層 <code> / <pre>:中間再隔一個元素、或寫在會顯示的屬性上,都是給人讀的字
  //(原 tutorial-page-invariant R10 的判法,2026-12-23 併進來)。其他頁整個 <code> 裡都算程式碼。
  const inCode = node => {
    let nearestOnly = isTeachingPage(file);
    for (let p = node.parent; p; p = p.parent) {
      if (nearestOnly && ts.isJsxAttribute(p)) {
        if (!nonRenderedAttribute.test(p.name.getText(sourceFile))) return false;
        nearestOnly = false;
      }
      if (!ts.isJsxElement(p)) continue;
      if (/^(?:code|pre)$/.test(p.openingElement.tagName.getText(sourceFile))) return true;
      if (nearestOnly) return false;
    }
    return false;
  };
  // 字串所屬的 JSX 屬性名(字串在子節點裡 = null)
  const owningJsxAttribute = node => {
    for (let p = node.parent; p; p = p.parent) {
      if (ts.isJsxAttribute(p)) return p.name.getText(sourceFile);
      if (ts.isJsxElement(p) || ts.isJsxSelfClosingElement(p) || ts.isJsxFragment(p)) return null;
    }
    return null;
  };
  const renderedAsMarkdownOrCode = node => {
    const ancestors = [];
    for (let p = node.parent; p; p = p.parent) if (ts.isPropertyAssignment(p)) ancestors.push(propertyName(p));
    const isArgTypesDescription = ancestors[0] === 'description' && ancestors.includes('argTypes');
    const isDocsSource = ancestors.includes('source') && ancestors.includes('docs');
    return isDocsDescriptionMarkdown(node) || isArgTypesDescription || isDocsSource;
  };
  const add = (node, value) => {
    if (renderedAsMarkdownOrCode(node) || inCode(node)) return;
    if (/^(?:className|class|style|data-.*)$/.test(owningJsxAttribute(node) ?? '')) return;
    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    for (const match of value.matchAll(markdownCodePattern)) hits.push({ line: line + 1, sample: match[0].slice(0, 100) });
  };
  const visit = node => {
    if (ts.isJsxText(node)) add(node, node.text);
    else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) add(node, node.text);
    else if (ts.isTemplateExpression(node)) add(node, [node.head.text, ...node.templateSpans.map(span => span.literal.text)].join('\n'));
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return hits;
}

// Detects 7:複製到剪貼簿的 Toast 不得用 success(說明見檔頭)
const isClipboardCopyTitle = text => /剪貼簿|clipboard/i.test(text) || (/複製|拷貝|copied/i.test(text) && /連結|網址|URL|link/i.test(text));
const literalText = node => {
  const n = unwrapExpression(node);
  if (!n) return null;
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
  if (ts.isTemplateExpression(n)) return [n.head.text, ...n.templateSpans.map(span => span.literal.text)].join('');
  return null;
};
const objectProperty = (objectLiteral, name) => {
  const property = objectLiteral.properties.find(p => ts.isPropertyAssignment(p) && propertyName(p) === name);
  return property ? property.initializer : undefined;
};
function findCopyToastSuccess(file, content) {
  const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hits = [];
  const record = (node, title, how) => {
    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    hits.push({ line: line + 1, title: title.slice(0, 60), how });
  };
  const visit = node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const callee = node.expression.text;
      const [first, second] = node.arguments;
      if (callee === 'toast' && first && ts.isObjectLiteralExpression(unwrapExpression(first))) {
        const options = unwrapExpression(first);
        const title = literalText(objectProperty(options, 'title'));
        if (title !== null && literalText(objectProperty(options, 'variant')) === 'success' && isClipboardCopyTitle(title)) record(node, title, "toast({ variant: 'success' })");
      } else if (callee === 'done' && first) {
        const title = literalText(first);
        const variant = second === undefined ? 'success' : literalText(second);
        if (title !== null && variant === 'success' && isClipboardCopyTitle(title)) record(node, title, second === undefined ? 'done(title)(預設 success)' : "done(title, 'success')");
      }
    } else if (ts.isObjectLiteralExpression(node)) {
      const doneInit = objectProperty(node, 'done');
      const title = doneInit === undefined ? null : literalText(doneInit);
      // DemoMenu 選單項 = 同一個物件有 label 與 done
      if (title !== null && objectProperty(node, 'label') !== undefined) {
        const variantInit = objectProperty(node, 'doneVariant');
        const variant = variantInit === undefined ? 'success' : literalText(variantInit);
        if (variant === 'success' && isClipboardCopyTitle(title)) record(node, title, variantInit === undefined ? 'DemoMenu { done }(沒給 doneVariant = success)' : "DemoMenu { doneVariant: 'success' }");
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return hits;
}
// Detects 11:範例的做法跟規格相反(說明見檔頭)
const RECOVERABLE = /移(?:到|至|入|進)垃圾桶|(?<!不)可以.{0,8}(?:還原|復原)/; // 「清空垃圾桶」救不回來,不算
const STATUS_TEXT_COLOR = /(?:^|\s)text-(?:info|success|warning|error)-text(?:\s|$)/;
const MAIN_FEATURES = new Set(['訂單', '顧客', '產品', '商品']);
const jsxOpening = node => (ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null);
const jsxTag = node => { const opening = jsxOpening(node); return opening && ts.isIdentifier(opening.tagName) ? opening.tagName.text : null; };
const jsxProp = (node, name) => jsxOpening(node).attributes.properties.find(a => ts.isJsxAttribute(a) && a.name.getText() === name);
/** 屬性裡看得到的字:字串、模板,或 JSX 片段裡的文字 */
const jsxPropText = (node, name) => {
  const init = jsxProp(node, name)?.initializer;
  if (!init) return '';
  return literalText(ts.isJsxExpression(init) ? init.expression : init) ?? jsxText(init);
};
function jsxText(node) {
  if (ts.isJsxText(node)) return node.text;
  let text = '';
  ts.forEachChild(node, child => { if (!ts.isJsxAttributes(child)) text += jsxText(child); });
  return text;
}
/** 布林屬性是不是開著:沒寫 = false、只寫名字 = true、`={false}` = false,其他運算式當開著 */
const jsxFlag = (node, name) => {
  const attribute = jsxProp(node, name);
  if (!attribute) return false;
  const init = attribute.initializer;
  return !(init && ts.isJsxExpression(init) && init.expression?.kind === ts.SyntaxKind.FalseKeyword);
};
function findAgainstSpecExamples(file, content) {
  const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hits = [];
  const record = (node, issue) => hits.push({ line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1, issue });
  const visit = node => {
    const tag = jsxTag(node);
    if (tag === 'ConfirmAction' && RECOVERABLE.test(['title', 'body', 'confirmLabel'].map(name => jsxPropText(node, name)).join('\n'))
      && (!jsxProp(node, 'danger') || jsxFlag(node, 'danger'))) record(node, '救得回來的刪除,確認鈕要是一般主按鈕:加 danger={false}');
    if (tag === 'Button' && jsxPropText(node, 'variant') === 'primary' && jsxFlag(node, 'danger') && RECOVERABLE.test(jsxText(node) + jsxPropText(node, 'aria-label'))) {
      record(node, '救得回來的刪除用了紅底主按鈕:拿掉 danger');
    }
    if (tag === 'TabsList') {
      const labels = [];
      const collect = child => { if (jsxTag(child) === 'TabsTrigger') labels.push(jsxText(child).trim()); else ts.forEachChild(child, collect); };
      ts.forEachChild(node, collect);
      if (labels.filter(label => MAIN_FEATURES.has(label)).length >= 2) {
        let rule = node.parent; // 沒有教學外框就看整則 story 的字
        while (jsxTag(rule) !== 'TutorialRule' && rule.parent !== sourceFile) rule = rule.parent;
        const isRule = jsxTag(rule) === 'TutorialRule';
        if (!isRule || !jsxPropText(rule, 'title').startsWith('❌')) {
          const missing = [
            jsxPropText(node, 'size') !== 'lg' && '用 size="lg"',
            labels.length > 2 && `主功能不到 3 個(現在 ${labels.length} 個;3 個以上用側欄)`,
            !/沒有側欄/.test(isRule ? jsxPropText(rule, 'note') + jsxPropText(rule, 'title') : rule.getText(sourceFile)) && '在說明寫「沒有側欄」',
          ].filter(Boolean);
          if (missing.length) record(node, `主功能當頁籤,要${missing.join('、')}`);
        }
      }
    }
    if (ts.isObjectLiteralExpression(node) && objectProperty(node, 'icon') !== undefined) {
      const classes = node.properties.filter(ts.isPropertyAssignment).map(p => literalText(p.initializer) ?? '');
      if (classes.some(text => STATUS_TEXT_COLOR.test(text)) && !classes.some(text => /-subtle\b/.test(text))) record(node, '狀態圖示用了字的顏色:白底、灰底上改 text-{狀態}(拿掉結尾的 -text)');
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return hits;
}
// Detects 9:story 名稱。一行一行讀 `name:`,每一則都看,不抽樣 —— 2026-05-23 永久 anti-sample mechanism per user verbatim「我他媽你確定 deep audit cross codex
// 跑完了?我不信現在所有的範例都有講具體言簡意賅的中文任何也不相信所有範例標題都有合規,你他媽如果
// 又被發現你他媽又再偷懶又再抽樣他媽該怎麼幹死你避免你下次再犯?」
const NAME_JARGON = [
  ['layer-code', /\bL[1-9]\b/],
  ['canonical-leak', /\bcanonical\b/i],
  ['spec-code', /\bspec\s+[A-Z0-9]/i],
  ['stream-code', /\bStream\s[A-Z]/],
  ['phase-code', /\bPhase\s+\d/i],
  ['w-rule', /\bW[1-9]\b/],
  ['dim-code', /\bDim\s*[0-9]+/i],
  ['m-rule', /\bM[0-9]+\b(?!\w)/],
];
const NAME_PLACEHOLDER = [
  ['lorem-ipsum', /Lorem\s*ipsum/i],
  ['hello-world', /Hello\s*World/i],
  ['option-letter', /Option\s+[ABC]\b/],
  ['foo-bar', /\b(Foo|Bar|Baz)\b/],
  ['chinese-numeric-button', /按鈕[一二三四五六]/],
  ['test-numeric', /\bTest\s+\d\b/],
];
// 驗證備註(2026-07-16,user 抓「(Tag 對齊)」):story name 是 reader-facing 場景標籤,**不是**寫給自己看的驗證備註。
// 對照 / vs 是合法的比較情境,不收;失焦驗證 / 表單驗證 / 驗證時機是真的表單功能,前綴詞不在清單所以不中。
const NAME_VERIFICATION_NOTE = [
  ['paren-verify-note', /[(（][^)）]{0,24}(驗證|測試|檢查|確認|零跳|零偏|pixel|zero[- ]?jump|regression)[^)）]{0,10}[)）]/i],
  ['paren-element-align-note', /[(（]\s*(Tag|標籤|Avatar|頭像|Icon|icon|文字|baseline|prefix|前綴|value|值)\s*(對齊|置中|偏移)\s*[)）]/],
  ['qa-verify-compound', /(對齊|位置|結構|公式|尺寸|視覺|行高|置中|間距|互動|排版)(驗證|測試)/],
  ['verify-verb-name', /^\s*(測試|驗證|檢查|對齊測試|回歸|regression)\s*$/],
];
// CSS 術語(2026-07-16,user 抓「禁 CSS 術語當 caption」):story name 是給設計師看的人話,不塞 Tailwind class / CSS 屬性名。
const NAME_CSS = [
  ['tailwind-class', /(?:^|\s|[(（])(!?p[xytrbl]?-\d|!?px-\[|items-(?:center|start|end)|justify-\w+|gap-\d|flex-\w+|min-h-|max-w-|leading-\[|text-\[|rounded-(?:md|lg|sm|full)|bg-(?:surface|transparent|neutral))/],
  ['css-property', /\b(white-space|box-sizing|line-height|padding-(?:top|left|right|bottom)|margin-(?:top|left|right|bottom))\b/i],
];
// 整個名稱就是這幾個字可以全英文(只看展示頁)
const ENGLISH_NAMES = new Set(['Default', 'Primary', 'Secondary', 'FAQ', 'AppShell', 'MenuItem', 'Avatar', 'Tooltip', 'Button', 'API', 'UI', 'UX', 'URL', 'OK', 'PDF', 'CSV', 'JSON', 'XML', 'HTML', 'CSS', 'JS', 'TS', 'React']);
// 中文名稱裡可以夾的英文(2026-06-05 反抽樣 gap closure,user 抓 Compact 混合 / Upload manager):
// 元件名、零件名、格式縮寫、品牌、真的 prop / token 名、示範人名;駝峰字與 Q1–Q4、版號也放行。
const NAME_WORDS = new Set([
  ...readdirSync(join(STORIES_DIR, 'components')).filter(entry => entry !== 'README.md'),
  'MenuItem', 'SidebarMenu', 'SidebarMenuButton', 'FieldGroup', 'FieldControlGroup', 'ChartConfig', 'PersonValue', 'DateGrid', 'SelectMenu', 'ButtonGroup', 'AppShell', 'ItemAnatomy', 'ChromeHeader', 'SurfaceHeader', 'OverflowTagList', 'ResizeHandle', 'ActionBar', 'Link', 'Ellipsis', 'Thumb', 'Affix', 'Filmstrip', 'Prefix',
  'API', 'ARIA', 'FAQ', 'MVP', 'PR', 'UI', 'UX', 'URL', 'URI', 'ID', 'PDF', 'CSV', 'JSON', 'XML', 'HTML', 'CSS', 'JS', 'TS', 'JSX', 'TSX', 'SVG', 'PNG', 'JPG', 'WebP', 'HTTP', 'HTTPS', 'OK', 'CTA', 'SEO', 'N', 'X', 'A11y', 'a11y', 'RTL', 'LTR', 'DOM', 'px',
  'Figma', 'GitHub', 'Gmail', 'Jira', 'Linear', 'Notion', 'Slack', 'Stripe', 'Google', 'Apple', 'Spotify', 'Trello', 'Asana', 'Dropbox', 'Outlook', 'Zoom', 'Shopify', 'Airtable', 'Polaris', 'Carbon', 'Material', 'Atlassian', 'Ant', 'Radix', 'React', 'Storybook', 'Tailwind', 'Vite', 'Next', 'js', 'Router',
  'files', 'bordered', 'true', 'ratio', 'children', 'Rows', 'rows', 'Wrap', 'wrap', 'Side', 'side', 'right', 'Locale', 'locale', 'Media', 'media', 'field', 'divider', 'border', 'muted', 'tree', 'vs',
  'Ada', 'Chen', 'Alice', 'Bob', 'Lin', 'Charlie', 'Wu', 'Diana', 'Huang', 'Eric', 'Tsai', 'Fiona', 'Lee',
]);
const isNameWord = word => NAME_WORDS.has(word) || /^Q[1-4]$/.test(word) || /[a-z][A-Z]/.test(word) || /^v?\d+$/.test(word);
// 檔名、樣板字串、兩個字的英文人名、單一英文代號 = 範例資料的 name 欄,不是 story 名稱
const isDataName = name =>
  /\.(png|jpe?g|pdf|csv|json|zip|docx?|xlsx?|svg|gif|webp|mp4|txt|md|ts|tsx)$/i.test(name)
  || /\$\{/.test(name) || /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(name) || /^[a-z0-9-]+$/i.test(name);
// `export const X … { … }` 佔的行(數大括號)
function exportedBlockLines(lines) {
  const inside = new Set();
  let start = -1;
  let depth = 0;
  lines.forEach((line, i) => {
    if (/^export const \w+\s*(:|=)/.test(line)) start = i;
    if (start < 0) return;
    for (const ch of line) {
      if (ch === '{') depth++;
      if (ch !== '}') continue;
      depth--;
      if (depth !== 0 || start < 0) continue;
      for (let n = start; n <= i; n++) inside.add(n);
      start = -1;
    }
  });
  return inside;
}
function findStoryNameIssues(content, showcase) {
  const lines = content.split('\n');
  const inStory = showcase ? exportedBlockLines(lines) : new Set();
  const hits = [];
  lines.forEach((line, i) => {
    const name = line.match(/^\s*name:\s*['"`]([^'"`]+)['"`]/)?.[1];
    if (!name) return;
    const flag = issue => hits.push({ line: i + 1, name, issue });
    if (inStory.has(i)) {
      for (const [rule, re] of NAME_JARGON) if (re.test(name)) flag(`內部代號(${rule})`);
      for (const [rule, re] of NAME_PLACEHOLDER) if (re.test(name)) flag(`佔位文字(${rule})`);
      if (!/[\u4e00-\u9fff]/.test(name) && !ENGLISH_NAMES.has(name.trim()) && name.length < 30) flag('整個名稱只有英文');
    }
    if (isDataName(name)) return;
    const mixed = (name.match(/[A-Za-z][A-Za-z0-9]*/g) ?? []).filter(word => !isNameWord(word));
    if (mixed.length) flag(`夾了英文 ${mixed.join('、')}(不是元件名、格式縮寫或品牌)`);
    for (const [rule, re] of NAME_VERIFICATION_NOTE) if (re.test(name)) flag(`寫成驗證備註(${rule})`);
    for (const [rule, re] of NAME_CSS) if (re.test(name)) flag(`塞了 CSS 術語(${rule})`);
  });
  return hits;
}
// Detects 10(BL-780):<div … overflow-x-auto …> 裡第一個東西就是 <table>。停點寫不寫死都只在量到的那個寬度成立
const HAND_WRITTEN_TABLE_SCROLL = /<div\b(?=[^>]*\boverflow-(?:x-)?(?:auto|scroll)\b)[^>]*>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)*<table\b/g;
// Detects 8(BL-165):退役的密度用字。白名單每筆 = 檔案 + 那一行裡被允許的原文片段(片段本身含舊用字);
// 判法:把該行裡每個白名單片段挖掉後,還剩舊用字 → 紅。
const RETIRED_DENSITY_WORDING = /一般密度|大密度/g;
export const RETIRED_DENSITY_ALLOW = Object.freeze([
  // density.spec.md 說明為什麼退役「大密度」(歷史說明)
  { file: 'packages/design-system/src/tokens/density/density.spec.md', quote: '「大密度」字面讀起來是更擠' },
]);
export function findRetiredDensityWording(file, content, allow = RETIRED_DENSITY_ALLOW) {
  const quotes = allow.filter(a => a.file === file).map(a => a.quote);
  const hits = [];
  content.split('\n').forEach((line, i) => {
    let rest = line;
    for (const q of quotes) rest = rest.split(q).join('');
    const words = rest.match(RETIRED_DENSITY_WORDING);
    if (words) hits.push({ line: i + 1, words: [...new Set(words)].join(' / ') });
  });
  return hits;
}
function* walkDensityScope(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) yield* walkDensityScope(p);
    else if (/\.(?:md|tsx|ts|css)$/.test(p)) yield p;
  }
}
function* walkTsx(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) yield* walkTsx(p);
    else if (p.endsWith('.tsx')) yield p;
  }
}

// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group D — Story layer (designer-facing, P1 priority) 「核對章節、顯示名、略過理由」
const anatomyCanonicalDisplayNames = Object.freeze({
  Overview: '元件總覽',
  Inspector: '元件檢閱器',
  ColorMatrix: '色彩對照表',
  SizeMatrix: '尺寸對照表',
  StateBehavior: '狀態行為',
  Accessibility: '無障礙與鍵盤',
});

function unwrapExpression(node) {
  let current = node;
  while (
    current
    && (
      ts.isParenthesizedExpression(current)
      || ts.isAsExpression(current)
      || ts.isSatisfiesExpression(current)
    )
  ) {
    current = current.expression;
  }
  return current;
}

function storyTags(node) {
  const array = unwrapExpression(node);
  return array && ts.isArrayLiteralExpression(array)
    ? array.elements.filter(ts.isStringLiteralLike).map(element => element.text)
    : [];
}

// 只展開同檔已宣告的常數和物件字面量。依宣告順序存結果，連續複製不必反覆走訪，
// 尚未宣告或循環參照的來源也不會被當成已知物件。後寫的欄位依 JS 規則取代前值。
function exampleProperties(node, known) {
  const expr = unwrapExpression(node);
  if (!expr) return null;
  if (ts.isIdentifier(expr)) return known.get(expr.text) ?? null;
  if (!ts.isObjectLiteralExpression(expr)) return null;
  if (!expr.properties.some(ts.isSpreadAssignment)) return expr.properties;
  const merged = new Map();
  for (const prop of expr.properties) {
    const entries = ts.isSpreadAssignment(prop) ? exampleProperties(prop.expression, known) : [prop];
    if (!entries) return null;
    for (const entry of entries) {
      const key = propertyName(entry);
      if (!key || ts.isGetAccessorDeclaration(entry) || ts.isSetAccessorDeclaration(entry)) return null;
      merged.set(key, entry);
    }
  }
  return [...merged.values()];
}

function exportedStoryDefinitions(sourceFile) {
  const stories = new Map();
  const known = new Map();
  for (const statement of sourceFile.statements) {
    // CSF2 以函式匯出，再指派 storyName（例如 Header Anatomy）。
    if (ts.isExpressionStatement(statement) && ts.isBinaryExpression(statement.expression)) {
      const { left, right, operatorToken } = statement.expression;
      if (operatorToken.kind !== ts.SyntaxKind.EqualsToken || !ts.isPropertyAccessExpression(left) || !ts.isIdentifier(left.expression)) continue;
      const story = stories.get(left.expression.text);
      if (left.name.text === 'storyName' && ts.isStringLiteralLike(right)) {
        if (story) story.displayName = right.text;
        continue;
      }
      // play、參數等在物件外被改寫，不能再以初始化時的內容判定相同。
      known.delete(left.expression.text);
      if (!story) continue;
      if (left.name.text === 'tags') story.tags = storyTags(right);
      story.definition = null;
      story.example = null;
      continue;
    }
    if (!ts.isVariableStatement(statement)) continue;
    const exported = statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword);
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name)) continue;
      const initializer = unwrapExpression(declaration.initializer);
      const example = exampleProperties(initializer, known);
      if (example && (statement.declarationList.flags & ts.NodeFlags.Const)) known.set(declaration.name.text, example);
      if (!exported) continue;
      const definition = initializer && ts.isObjectLiteralExpression(initializer) ? initializer : null;
      const name = definition && unwrapExpression(objectProperty(definition, 'name'));
      stories.set(declaration.name.text, {
        displayName: name && ts.isStringLiteralLike(name) ? name.text : null,
        tags: definition ? storyTags(objectProperty(definition, 'tags')) : [],
        definition,
        example,
      });
    }
  }
  return stories;
}

// 只移除文件介紹。保留 play、裝飾器、佈局、控制項等可能改變行為的內容。
// 用 TypeScript 輸出正規排版，避免移除字串或 JSX 子節點中有意義的空白。
const printer = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });
function exampleKey(props) {
  if (!props || props.some(p => !propertyName(p)) || !props.some(p => ['args', 'render'].includes(propertyName(p)))) return null;
  const source = props[0].getSourceFile();
  const visible = [];
  for (const p of props) {
    if (propertyName(p) === 'name') continue;
    if (propertyName(p) === 'parameters' && ts.isPropertyAssignment(p)) {
      const params = unwrapExpression(p.initializer);
      // 不猜函式、展開物件或自訂 docs 頁的用途。
      if (ts.isObjectLiteralExpression(params) && params.properties.every(ts.isPropertyAssignment)) {
        const keep = params.properties.filter(entry => {
          if (propertyName(entry) !== 'docs') return true;
          const docs = unwrapExpression(entry.initializer);
          if (!ts.isObjectLiteralExpression(docs) || docs.properties.length !== 1) return true;
          const description = objectProperty(docs, 'description');
          if (!description || !ts.isObjectLiteralExpression(description) || description.properties.length !== 1) return true;
          const story = objectProperty(description, 'story');
          return !story || !ts.isStringLiteralLike(story);
        });
        if (keep.length === 0) continue;
        visible.push(ts.factory.updatePropertyAssignment(p, p.name, ts.factory.updateObjectLiteralExpression(params, keep)));
        continue;
      }
    }
    visible.push(p);
  }
  // CSF 按欄名讀取設定。只排序最外層，保留 args、裝飾器與 JSX 內容的順序。
  return JSON.stringify(visible.map(p => printer.printNode(ts.EmitHint.Unspecified, p, source)).sort());
}

// 一個 CSF 一頁（跨檔 title 重複另查）。只抓可直接確認的複製，不猜語意相近程度。
function checkReaderStories(file, stories) {
  const names = new Map();
  const examples = new Map();
  for (const [exportName, { displayName, example }] of stories) {
    const label = displayName?.normalize('NFC').trim().replace(/\s+/gu, ' ');
    if (!label) continue;
    if (names.has(label)) {
      violations.duplicateStories.push({ file, issue: `${names.get(label)} 與 ${exportName} 同名「${label}」，請說清兩者的用途` });
    } else names.set(label, exportName);

    const body = exampleKey(example);
    if (!body) continue;
    if (examples.has(body)) {
      violations.duplicateStories.push({ file, issue: `${examples.get(body)} 與 ${exportName} 除名稱外完全相同，請合併或示範不同情境` });
    } else examples.set(body, exportName);
  }
}

// Detects 12:同一個元件的公開範例,同一句說明寫了兩次(說明見檔頭)
const EXPLAINING_TAGS = new Set(['DocText', 'li', 'Td', 'ExampleCaption']);
const toldBefore = new Map(); // 元件資料夾 → Map(去標點的一句 → 第一次寫的那一則)
function explainingTexts(definition) {
  const texts = [];
  const visit = node => {
    if (ts.isJsxElement(node) && EXPLAINING_TAGS.has(jsxTag(node))) { texts.push(jsxText(node)); return; }
    if (jsxTag(node) === 'ExampleSection') texts.push(jsxPropText(node, 'description'));
    if (ts.isPropertyAssignment(node) && propertyName(node) === 'story') texts.push(literalText(node.initializer) ?? '');
    // 屬性表也有寫成 [[名稱, 型別, 預設, 說明], …] 的
    if (ts.isArrayLiteralExpression(node) && ts.isArrayLiteralExpression(node.parent)) texts.push(...node.elements.filter(ts.isStringLiteralLike).map(cell => cell.text));
    ts.forEachChild(node, visit);
  };
  visit(definition);
  return texts;
}
function checkRepeatedSentences(file, stories) {
  const told = toldBefore.get(dirname(file)) ?? new Map();
  toldBefore.set(dirname(file), told);
  const page = file.endsWith('.anatomy.stories.tsx') ? '設計規格' : file.endsWith('.principles.stories.tsx') ? '設計原則' : '展示';
  for (const [exportName, { displayName, definition }] of stories) {
    if (!definition) continue;
    const here = `${page}「${displayName ?? exportName}」`;
    for (const sentence of explainingTexts(definition).join('。').replace(/\s+/gu, '').split(/[。；]/u)) {
      for (const part of [sentence, ...sentence.split('，').slice(1)]) {
        const key = part.replace(/[^\p{L}\p{N}]/gu, '');
        if (key.length < 10 || !/\p{Script=Han}{5}/u.test(key)) continue;
        const before = told.get(key) ?? here;
        told.set(key, before);
        if (before === here) continue;
        violations.duplicateStories.push({ file, issue: `${before} 與 ${here} 寫了同一句:${part}。留一處;每頁都要的操作提示,抽成同檔共用的一段` });
        break;
      }
    }
  }
}

function anatomyRationaleHeader(content) {
  const firstImport = content.search(/^import\s/m);
  const header = content.slice(0, firstImport < 0 ? content.length : firstImport);
  const marker = realMarkers(header).indexOf('@anatomy-rationale:');
  return marker < 0 ? '' : header.slice(marker);
}

// 只讀有明確分隔符的同一行。支援多章共用同一理由，不能向下一章借理由。
function hasScopedAnatomyRationale(rationaleHeader, section) {
  return rationaleHeader.split(/\r?\n/).some(line => {
    const text = line.replace(/^\s*(?:\/\/|\/\*+|\*)?\s*(?:@anatomy-rationale:\s*)?/, '');
    const match = text.match(/^([A-Z]\w*(?:\s*[/+,、]\s*[A-Z]\w*)*)(?:\s+N\/A)?\s+(?:—+|covered by|represented (?:as|by)|集中在|以)\s*(.+)$/);
    return match && match[1].split(/\s*[/+,、]\s*/).includes(section)
      && match[2].replace(/\*\/$/, '').trim().length >= 8;
  });
}

// 全部內容若只由靜態表格和排版標籤組成，讀者沒有可檢閱的元件。
// 外部元件、動態內容與含有控制項的表格無法由這裡判定，留給操作驗收。
function tableWithoutPreview(body) {
  let hasTable = false;
  let other = false;
  const source = body.getSourceFile();
  const seen = new Set();
  function visit(node) {
    if (other) return;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText();
      if (tag === 'table') hasTable = true;
      if (!/^(div|section|article|main|span|h[1-6]|p|code|strong|table|caption|thead|tbody|tfoot|th|td|tr)$/.test(tag)) {
        // 本檔的簡單表格列可由回傳的 tr 辨認，不依賴元件名或中文標題。
        const decl = source.statements.find(s => ts.isFunctionDeclaration(s) && s.name?.text === tag);
        const stmt = decl?.body?.statements.length === 1 && decl.body.statements[0];
        const row = stmt && ts.isReturnStatement(stmt) && unwrapExpression(stmt.expression);
        if (!row || !ts.isJsxElement(row) || row.openingElement.tagName.getText() !== 'tr') other = true;
        else if (!seen.has(decl)) {
          seen.add(decl);
          visit(row);
        }
      }
      if (node.attributes.properties.some(p => ts.isJsxSpreadAttribute(p) || /^on[A-Z]/.test(propertyName(p)))) other = true;
    }
    if (ts.isJsxExpression(node) && node.expression
        && !ts.isStringLiteralLike(node.expression) && !ts.isIdentifier(node.expression)) other = true;
    if (!other) ts.forEachChild(node, visit);
  }
  visit(body);
  return hasTable && !other;
}

// 檢閱器既可用內嵌控制項，也可用 Storybook args。只檢查可直接證明的失配。
function checkInspector(file, definition) {
  if (!definition) return;
  const fail = issue => violations.anatomyCanonicalName.push({ file: basename(file), issue: 'Inspector ' + issue });
  const render = unwrapExpression(objectProperty(definition, 'render'));
  if (render && (ts.isArrowFunction(render) || ts.isFunctionExpression(render))) {
    const value = unwrapExpression(render.body);
    if (!render.parameters.length && tableWithoutPreview(value)) fail('只有屬性表，請加上可操作的實際元件');
    if (value.kind === ts.SyntaxKind.NullKeyword || value.kind === ts.SyntaxKind.FalseKeyword
      || (ts.isJsxFragment(value) && value.children.length === 0)) fail('不能只有空預覽');
  }
  // 不強迫使用 args。若兩份控制宣告都在，靜態選單必須能表示其初始值。
  const args = unwrapExpression(objectProperty(definition, 'args'));
  const types = unwrapExpression(objectProperty(definition, 'argTypes'));
  if (!args || !types || !ts.isObjectLiteralExpression(args) || !ts.isObjectLiteralExpression(types)) return;
  const literal = v => ts.isStringLiteralLike(v) || ts.isNumericLiteral(v)
    || v.kind === ts.SyntaxKind.TrueKeyword || v.kind === ts.SyntaxKind.FalseKeyword;
  const key = v => JSON.stringify([ts.isStringLiteralLike(v) ? 'string' : v.kind, v.text]);
  for (const p of types.properties) {
    if (!ts.isPropertyAssignment(p) || !ts.isObjectLiteralExpression(p.initializer)) continue;
    const opts = objectProperty(p.initializer, 'options');
    const value = objectProperty(args, propertyName(p));
    if (opts && value && ts.isArrayLiteralExpression(opts) && literal(value)
        && opts.elements.every(literal) && !opts.elements.some(o => key(value) === key(o))) {
      fail(propertyName(p) + ' 的初始值不在可選項內');
    }
  }
}

const violations = {
  numbering: [],          // anatomy stories 不該有序號(2026-04-26 起 deprecated)
  nonAnatomyNumbering: [], // showcase/principles 不該有 numbering
  linkTo: [],
  stub: [],
  missingName: [],
  placeholderContent: [],  // Option A/B/C / Lorem / 抽象代號
  emptyStory: [],          // story render returns empty
  englishPlaceholder: [],  // 中文 stories 內 hardcoded English placeholder
  // === New(2026-04-26 rules-derived audit gap fix)===
  anatomyCanonicalName: [], // anatomy 6-canonical export / 中文顯示名 / omission rationale 漂移
  showcaseRepresentative: [], // showcase 缺任何 reader-facing representative story
  duplicateStories: [],     // 同頁同名或僅改名複製;同一個元件兩頁寫了同一句(Detects 12)
  showcaseMatrix: [],       // 規格對照表錯放在展示頁
  perSizeSplit: [],         // hasSizes 卻拆 Small/Medium/Large(該放設計規格 SizeMatrix)
  principlesCore: [],       // principles 缺完整 integrated 或 split decision core
  asciiArt: [],             // 視覺符號(│─└┤ box drawing / ASCII arrow flow)
  // === 「人話」 proxies(2026-04-26 補)===
  noRealBrand: [],          // showcase story render 缺真實業務 brand reference
  thinDescription: [],      // parameters.docs.description.{component,story} stub / 太短 / 缺
  abstractName: [],         // story name 抽象代號(無描述性)
  literalMarkdownEmphasis: [], // JSX canvas 會原樣顯示 **星號**,不是 Markdown renderer
  literalMarkdownCode: [],  // JSX canvas 會原樣顯示 `反引號`(2026-10-20 T12)
  storyContract: [],
  storyVisibility: [],     // technical probes 必保留 index/test 但退出 sidebar + Autodocs
  copyToastSuccess: [],    // 複製到剪貼簿的 Toast 用了 success(Detects 7,2026-11-26)
  retiredDensityWording: [], // 「一般密度 / 大密度」舊用字(Detects 8,2026-12-11 BL-165)
  storyName: [],           // story 名稱讀者看不懂(Detects 9)
  tableScroll: [],         // 手寫的表格捲動區(Detects 10,BL-780)
  againstSpec: [],         // 範例的做法跟規格相反(Detects 11,BL-968)
};
let autoFixed = 0;

const probeInventory = new Map(Object.entries(JSON.parse(readFileSync('scripts/data/storybook-probe-inventory.json', 'utf8')).stories));
function checkStoryVisibility(file, content, meta, exportedStories) {
  const { title, tags } = meta;
  const internal = /^Design System\/Internal(?: Patterns)?\//.test(title);
  const fail = issue => violations.storyVisibility.push({ file, issue });
  if (tags.includes('test-only')) fail('test-only 只能標在個別測試範例，不能隱藏整頁');
  for (const [name, story] of [['meta', meta], ...exportedStories]) {
    const own = story.tags;
    if (own.includes('!autodocs')) fail(name + ' 不可用 !autodocs 取代 test-only');
    if (own.includes('test-only') && (own.includes('!dev') || own.includes('!test') || tags.includes('!test'))) {
      fail(name + ' 測試範例須保留直接網址與測試能力');
    } else if (!internal && own.includes('!dev')) {
      fail(name + ' 不可用 !dev 隱藏公開範例');
    }
  }
  // 寫在共用物件裡再展開的標籤,上面逐則看不到,所以另看原文(註解不算)
  if (/tags:\s*\[[^\]]*['"]!autodocs['"]/.test(maskComments(content, { path: file })) && ![meta, ...exportedStories.values()].some(story => story.tags.includes('!autodocs'))) {
    fail('共用設定不可用 !autodocs 取代 test-only');
  }
  for (const name of probeInventory.get(file) ?? []) {
    const own = exportedStories.get(name)?.tags;
    if (!own) fail(name + ' 在測試範例清單裡,檔案卻沒有這一則');
    else if (own.length !== 1 || own[0] !== 'test-only') fail(name + " 是測試範例,標籤須恰好是 ['test-only'],現在是 " + JSON.stringify(own));
  }
  probeInventory.delete(file);
}

// 一個 title 只能有一個 CSF 檔(2026-10-13):Storybook 把同 title 的檔併成同一頁,而那一頁的文件頁(Autodocs)與側欄節點
// 只從其中**一個**檔建 —— 挑到只放 test-only probe 的那一個時,整頁文件只剩 probe、側欄把它當 test-only 藏掉
//(Field/展示 曾被 field-contracts.stories.tsx 這樣接管;獨立驗證從 index.json 的 docs entry importPath 與側欄抓到)。
// probe 元件要搬出 story 檔時,搬到非 story 的 `_*.tsx`(AppShell/_demo-helpers.tsx 慣例),story 匯出留在原檔。
const filesByTitle = new Map(); // title → file[]
/** CSF 預設匯出(meta)的 title —— 讀語法樹,不靠排版(`export default meta` 或 `export default { … }`) */
function defaultObject(sourceFile) {
  let metaNode = null;
  for (const statement of sourceFile.statements) {
    const alias = ts.isExportDeclaration(statement) && !statement.moduleSpecifier && statement.exportClause
      && ts.isNamedExports(statement.exportClause) && statement.exportClause.elements.find(e => e.name.text === 'default');
    const expr = alias ? alias.propertyName ?? alias.name
      : ts.isExportAssignment(statement) && !statement.isExportEquals ? unwrapExpression(statement.expression) : null;
    if (expr && ts.isObjectLiteralExpression(expr)) metaNode = expr;
    else if (expr && ts.isIdentifier(expr)) {
      for (const st of sourceFile.statements) {
        if (!ts.isVariableStatement(st)) continue;
        for (const d of st.declarationList.declarations) {
          const init = unwrapExpression(d.initializer);
          if (ts.isIdentifier(d.name) && d.name.text === expr.text && init && ts.isObjectLiteralExpression(init)) metaNode = init;
        }
      }
    }
  }
  return metaNode;
}
function csfMeta(sourceFile) {
  const metaNode = defaultObject(sourceFile);
  const field = (...keys) => keys.reduce((node, key) =>
    node && ts.isObjectLiteralExpression(node) ? unwrapExpression(objectProperty(node, key)) : undefined, metaNode);
  const text = node => node && ts.isStringLiteralLike(node) ? node.text : undefined;
  return {
    title: text(field('title')),
    tags: storyTags(field('tags')),
    filtersExports: Boolean(field('includeStories') || field('excludeStories')),
    description: text(field('parameters', 'docs', 'description', 'component')),
  };
}

// Use the CSF tree already parsed for visibility. Data titles, comments and strings are not imports or page titles.
function checkStoryContract(file, source, meta, names, hasDefault) {
  const fail = issue => violations.storyContract.push({ file, issue });
  const [group, ...path] = file.slice(STORIES_DIR.length + 1).split('/');
  const tokenNames = [path[0], path.at(-2)].filter(Boolean).map(dir => dir[0].toUpperCase() + dir.slice(1));
  if (hasDefault) {
    const [root, kind, label, layer, ...extra] = (meta.title ?? '').split('/');
    const page = file.endsWith('.anatomy.stories.tsx') ? '設計規格' : file.endsWith('.principles.stories.tsx') ? '設計原則' : '展示';
    // stories-helpers 裡的 story 不是某個元件的頁,是給自動量測打開的固定畫面:只掛 Internal,而且整檔都標 test-only(下面 Check 5c 驗)。
    const valid = group === 'components' || group === 'stories-helpers'
      ? (group === 'components' ? ['Components', 'Internal'] : ['Internal']).includes(kind) && /^[A-Z][A-Za-z0-9]*$/.test(label ?? '') && layer === page
      : group === 'tokens'
        ? kind === 'Tokens' && tokenNames.includes(label) && layer === undefined
        : group === 'patterns' && ['Patterns', 'Internal Patterns'].includes(kind) && layer === undefined
          && /^[A-Z][A-Za-z0-9]*(?: [A-Za-z0-9]+)*$/.test(label ?? '') && !/[a-z][A-Z]/.test(label);
    if (root !== 'Design System' || extra.length || !valid) fail('Story title 與來源或子頁不符：' + meta.title);
  }
  for (const name of names) {
    if (!/^[A-Z][a-zA-Z0-9]*$/.test(name)) fail('Story 匯出須用 PascalCase：' + name);
  }
  // Bind only files that need lexical identity. Resolve local aliases and shadowing without loading dependencies.
  let checker;
  function declaration(node) {
    if (!checker) {
      const opts = { noLib: true, noResolve: true, jsx: ts.JsxEmit.Preserve };
      const host = { ...ts.createCompilerHost(opts), getSourceFile: f => f === file ? source : undefined,
        fileExists: f => f === file, readFile: () => undefined, directoryExists: () => false };
      checker = ts.createProgram([file], opts, host).getTypeChecker();
    }
    return checker.getSymbolAtLocation(node)?.declarations?.[0];
  }
  function staticValue(node, seen = new Set()) {
    const n = unwrapExpression(node && ts.isJsxExpression(node) ? node.expression : node);
    if (!n || !ts.isIdentifier(n)) return n;
    const d = declaration(n);
    if (!d || !ts.isVariableDeclaration(d) || !(d.parent.flags & ts.NodeFlags.Const) || seen.has(d)) return n;
    seen.add(d);
    return staticValue(d.initializer, seen);
  }
  const stringValue = node => {
    const n = staticValue(node);
    return n && ts.isStringLiteralLike(n) ? n.text : null;
  };
  const docks = new Set();
  for (const s of source.statements) {
    if (!ts.isImportDeclaration(s) || !/(?:^@qijenchen\/design-system$|^@\/design-system$|\/agent-panel-fab(?:\.tsx?)?$)/.test(s.moduleSpecifier.text)) continue;
    const bindings = s.importClause?.namedBindings;
    if (!bindings) continue;
    if (ts.isNamespaceImport(bindings)) docks.add(bindings);
    else for (const e of bindings.elements) if ((e.propertyName ?? e.name).text === 'AgentPanelDock') docks.add(e);
  }
  function isDock(tag) {
    if (!docks.size) return false;
    tag = staticValue(tag);
    if (!tag) return false;
    const member = ts.isPropertyAccessExpression(tag);
    if (member && tag.name.text !== 'AgentPanelDock') return false;
    const binding = declaration(member ? tag.expression : tag);
    return docks.has(binding) && member === ts.isNamespaceImport(binding);
  }
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attr = name => node.attributes.properties.find(a => ts.isJsxAttribute(a) && a.name.getText(source) === name);
      if (isDock(node.tagName) && !attr('open') && !attr('defaultOpen') && !node.attributes.properties.some(a => {
        if (!ts.isJsxSpreadAttribute(a)) return false;
        const props = staticValue(a.expression);
        return !props || !ts.isObjectLiteralExpression(props) || props.properties.some(p =>
          ts.isSpreadAssignment(p) || !propertyName(p) || ['open', 'defaultOpen'].includes(propertyName(p)));
      })) {
        fail('AgentPanelDock 須明確傳入 open 或 defaultOpen');
      }
      if (stringValue(attr('role')?.initializer) === 'option' && (attr('onKeyDown') || attr('onKeyUp'))) {
        for (let p = node.parent; p; p = p.parent) {
          if (ts.isJsxElement(p) && p.openingElement.tagName.getText(source) === 'select') {
            fail('原生選單內的 option 不應重複綁定鍵盤事件');
            break;
          }
        }
      }
    }
    if (ts.isImportDeclaration(node)) {
      const from = node.moduleSpecifier.text;
      const names = node.importClause?.namedBindings;
      if (from === '@storybook/test' || from === '@storybook/testing-library') fail('測試工具須從 storybook/test 靜態匯入');
      if (from.startsWith('@storybook/') && from !== '@storybook/react-vite' && names && ts.isNamedImports(names)
          && names.elements.some(e => ['Meta', 'StoryObj', 'StoryFn'].includes((e.propertyName ?? e.name).text))) {
        fail('Story 型別須從 @storybook/react-vite 匯入');
      }
    }
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword
        || (ts.isIdentifier(node.expression) && node.expression.text === 'require' && !declaration(node.expression)))
        && ['storybook/test', '@storybook/test', '@storybook/testing-library'].includes(stringValue(node.arguments[0]))) {
      fail('測試工具須從 storybook/test 靜態匯入');
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

function checkStorybookConfig(preview) {
  const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
  const owner = 'packages/storybook-config/preview.tsx';
  const config = defaultObject(ts.createSourceFile(owner, preview, ts.ScriptTarget.Latest, true));
  for (const key of ['initialGlobals', 'afterEach']) {
    if (!config || !config.properties.some(p => propertyName(p) === key)) violations.storyContract.push({ file: owner, issue: '共用預覽缺少 ' + key });
  }
  const deps = { ...manifest.dependencies, ...manifest.devDependencies };
  const fail = (file, issue) => violations.storyContract.push({ file, issue });
  if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(deps.storybook ?? '')) fail('package.json', 'storybook 須指定精確版號');
  for (const [name, version] of Object.entries(deps)) {
    if (name.startsWith('@storybook/') && version !== deps.storybook) fail('package.json', name + ' 應與 storybook 版號一致');
  }
  // 列資料夾 + 看檔在不在,不用 globSync:回合結束那次「讀的東西沒變就不跑」(scripts/tools/skip-when-inputs-unchanged.mjs)
  // 量不出 globSync 讀了什麼,用了它就每次都整支重跑
  const addons = 'packages/storybook-config/addons';
  const presets = readdirSync(addons).sort().map((name) => `${addons}/${name}/preset.ts`).filter((file) => existsSync(file));
  for (const file of ['.storybook/main.ts', 'packages/storybook-config/addons-preset.ts', ...presets]) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const esm = source.statements.some(s => ts.isExportDeclaration(s) || (ts.isExportAssignment(s) && !s.isExportEquals)
      || s.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword));
    if (!esm) fail(file, 'Storybook 設定須使用 ESM 匯出');
  }
}


for (const file of walk(STORIES_DIR)) {
  const isAnatomy = file.endsWith('.anatomy.stories.tsx');
  const isPrinciples = file.endsWith('.principles.stories.tsx');
  let content = readFileSync(file, 'utf-8');
  let modified = false;
  const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const exportedStories = exportedStoryDefinitions(sourceFile);
  const meta = csfMeta(sourceFile);
  const hasDefault = sourceFile.statements.some(s => ts.isExportAssignment(s)
    || (ts.isExportDeclaration(s) && s.exportClause && ts.isNamedExports(s.exportClause)
      && s.exportClause.elements.some(e => e.name.text === 'default')));
  let names = exportedStories.keys();
  if (meta.filtersExports || (hasDefault && (!meta.title || sourceFile.statements.some(s =>
    ts.isExportDeclaration(s) || (ts.isFunctionDeclaration(s) && s.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)))))) {
    // 匯出的範例資料也可能有 name 欄位。由 Storybook 決定哪些匯出會出現在清單。
    const { loadCsf } = await import('storybook/internal/csf-tools');
    const csf = loadCsf(content, { fileName: file, makeTitle: title => title }).parse();
    meta.title ??= csf.meta.title;
    const included = new Set(csf.indexInputs.map(story => story.exportName));
    names = included;
    for (const name of exportedStories.keys()) if (!included.has(name)) exportedStories.delete(name);
  }
  checkStoryContract(file, sourceFile, meta, names, hasDefault);
  checkStoryVisibility(file, content, meta, exportedStories);
  const readerStories = new Map([...exportedStories].filter(([name, story]) =>
    /^[A-Z]/.test(name) && !story.tags.includes('test-only')
  ));
  const readerExports = [...readerStories.keys()];
  checkReaderStories(file, readerStories);
  checkRepeatedSentences(file, readerStories);
  for (const hit of findCopyToastSuccess(file, content)) violations.copyToastSuccess.push({ file, ...hit });
  for (const hit of findStoryNameIssues(content, !isAnatomy && !isPrinciples)) violations.storyName.push({ file, ...hit });
  for (const m of content.matchAll(HAND_WRITTEN_TABLE_SCROLL)) violations.tableScroll.push({ file, line: content.slice(0, m.index).split('\n').length });
  const csfTitle = meta.title;
  if (csfTitle) filesByTitle.set(csfTitle, [...(filesByTitle.get(csfTitle) ?? []), file]);

  // === Check 1: Anatomy numbering — DEPRECATED 2026-04-26 ===
  // user 反饋:序號(`'1. 元件總覽'` 等)無價值且容易跳號。改成 anatomy story name
  // 一律不加序號(`'元件總覽'` 等)。--fix 自動 strip 已有序號;--check report violation。
  if (isAnatomy) {
    const lines = content.split('\n');
    let stripped = false;
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/(name:\s*['"])(\d+)\.\s*([^'"]+)(['"])/);
      if (m) {
        if (fix) {
          lines[i] = lines[i].replace(/(name:\s*['"])(\d+)\.\s*/, '$1');
          stripped = true;
          autoFixed++;
        } else {
          violations.numbering.push({ file: basename(file), name: `${m[2]}. ${m[3]}` });
        }
      }
    }
    if (stripped) { content = lines.join('\n'); modified = true; }
  }

  // === Check 2: Cross-reference plain text without LinkTo(only principles)===
  if (isPrinciples) {
    // 2026-10-20:教學頁的 story 連結收成 StoryLink(tutorial-page.tsx 包 LinkTo),各頁不再直接 import addon-links
    const linkToImported = /from\s+['"]@storybook\/addon-links/.test(content) || /<StoryLink\b/.test(content);
    const refPatterns = [
      /對照「展示」頁/g,
      /對照展示頁/g,
      /見「展示」/g,
      /見\s*Vs\*Rule/g,
      /跳到展示頁/g,
    ];
    let refCount = 0;
    for (const re of refPatterns) {
      const m = content.match(re);
      if (m) refCount += m.length;
    }
    if (refCount > 0 && !linkToImported) {
      violations.linkTo.push({ file: basename(file), refs: refCount });
    }
  }

  // === Check 3: Auto-generated stub pattern detection(showcase / principles)===
  // Signature: list items with CamelCase split format like「Foo Bar 場景」
  const stubPattern = /<li>\s*<strong>([A-Z]\w+)<\/strong>\s*—\s*\1\s*場景/g;
  const stubs = [...content.matchAll(stubPattern)];
  if (stubs.length > 0) {
    violations.stub.push({ file: basename(file), count: stubs.length });
  }

  // === Check 4a: 展示和設計原則的名稱也不加序號===
  if (!isAnatomy) {
    const numberedNames = [...content.matchAll(/name:\s*['"](\d+\.\s*[^'"]+)['"]/g)];
    if (numberedNames.length > 0) {
      violations.nonAnatomyNumbering.push({
        file: basename(file),
        names: numberedNames.slice(0, 5).map(m => m[1])
      });
    }
  }

  // === Check 4b: Placeholder / abstract content(forbidden per CLAUDE.md `# Story`)===
  // Mask comments first to avoid false positives when rules are *referenced* in comments.
  // 字串裡的註解記號不算註解,後面的程式照樣看得到(lib/source-comments.mjs)。
  const stripped = maskComments(content, { path: file });

  // === Check 4e: JSX canvas 中的 literal Markdown emphasis ===
  // Storybook canvas renders JSX text/attributes as plain text. Writing
  // `<DocText>這是**重點**</DocText>` or `note="這是**重點**"` leaks the asterisks
  // to readers; use React markup(<strong>)or concise plain text instead.
  const markdownEmphasisSamples = findLiteralMarkdownEmphasis(file, content);
  if (markdownEmphasisSamples.length > 0) {
    violations.literalMarkdownEmphasis.push({
      file: basename(file),
      count: markdownEmphasisSamples.length,
      samples: markdownEmphasisSamples.slice(0, 3),
    });
  }
  // === Check 4f: JSX canvas 中的 literal Markdown 反引號 ===
  for (const hit of findLiteralMarkdownCode(file, content)) violations.literalMarkdownCode.push({ file, ...hit });

  const forbiddenPatterns = [
    { re: /Option\s+[A-Z](?:\s|<|"|')/g, label: 'Option A/B/C' },
    { re: /Variant\s+[A-Z](?:\s|<|"|')/g, label: 'Variant X' },
    { re: /\bLorem ipsum/gi, label: 'Lorem ipsum' },
    { re: /\bfoo\s*bar\b/gi, label: 'foo bar' },
    // 序號後面還接著中文字的不是序號名(「跟一般按鈕一樣」「按鈕一直顯示」)
    { re: /按鈕[一二三四五](?![\u4e00-\u9fa5])/g, label: '按鈕一/二/三' },
  ];
  for (const { re, label } of forbiddenPatterns) {
    const matches = stripped.match(re);
    if (matches && matches.length > 0) {
      violations.placeholderContent.push({ file: basename(file), label, count: matches.length });
    }
  }

  // === Check 4d: English placeholder text in JSX(中文 DS 內英文 demo text)===
  // 偵測 JSX 內的 hardcoded English UI text(只 1-3 個英文單字 + space):
  //   `>Hover me<` / `>Click me<` / `>Test 123<` / `>Submit<`(等)
  // 若 file 含 ≥ 1 中文字符(說明本是中文 stories),且 JSX 內出現此 pattern → flag
  if (!isAnatomy || file.endsWith('.anatomy.stories.tsx')) {
    const hasChinese = /[\u4e00-\u9fa5]/.test(stripped);
    if (hasChinese) {
      // JSX text node pattern: `>{2-3 short English words}<`
      // Match e.g. "Hover me", "Click me", "Test 123", "Try it"
      const englishJsxPattern = />\s*((?:Hover|Click|Try|Press|Submit|Cancel|Save|OK|Close|Open|Toggle|Tap)\s+(?:me|here|now|it|this|that)|(?:Hello|Hi)\s+world|Test\s+\d+|Lorem\s+\w+)\s*</gi;
      const placeholders = [...stripped.matchAll(englishJsxPattern)];
      if (placeholders.length > 0) {
        violations.englishPlaceholder.push({
          file: basename(file),
          samples: placeholders.slice(0, 3).map(m => m[1])
        });
      }
    }
  }

  // === Check 4c: Empty story render(無 visible JSX)===
  if (!isAnatomy) {
    const renderEmpty = /render:\s*\(\s*\)\s*=>\s*\(\s*<\s*(div|>)\s*\/>\s*\)/g;
    if (renderEmpty.test(content)) {
      violations.emptyStory.push({ file: basename(file) });
    }
  }

  // === Check 5a: Anatomy 6-canonical export + exact reader-facing names ===
  // Present sections require the exact canonical `name:`. A genuinely N/A section
  // must be named in the file-header @anatomy-rationale block with a non-empty reason;
  // a broad file-level marker never exempts unrelated sections.
  if (isAnatomy) {
    checkInspector(file, readerStories.get('Inspector')?.definition);
    const rationaleHeader = anatomyRationaleHeader(content);
    for (const [exportName, expectedDisplayName] of Object.entries(anatomyCanonicalDisplayNames)) {
      const story = readerStories.get(exportName);
      if (!story && exportedStories.has(exportName)) {
        violations.anatomyCanonicalName.push({ file: basename(file), issue: `${exportName} 不可用 test-only 隱藏規格` });
        continue;
      }
      if (story) {
        if (story.displayName !== expectedDisplayName) {
          violations.anatomyCanonicalName.push({
            file: basename(file),
            issue: `${exportName} name=${JSON.stringify(story.displayName)}; expected ${JSON.stringify(expectedDisplayName)}`,
          });
        }
      } else if (exportName === 'Overview' || !hasScopedAnatomyRationale(rationaleHeader, exportName)) {
        violations.anatomyCanonicalName.push({
          file: basename(file),
          issue: exportName === 'Overview'
            ? 'missing required Overview export'
            : `missing ${exportName} without scoped @anatomy-rationale reason`,
        });
      }
    }
  }

  // === Check 5c: 至少一則公開情境，不限 Default。元件展示頁不重放設計規格的整軸對照表。 ===
  if (!isAnatomy && !isPrinciples) {
    if (file.startsWith(`${STORIES_DIR}/stories-helpers/`)) {
      for (const name of readerExports) violations.storyContract.push({ file, issue: `${name} 放在 stories-helpers,只供自動量測,須標 test-only;給讀者看的範例放回元件資料夾` });
    } else if (readerExports.length === 0) {
      violations.showcaseRepresentative.push({ file: basename(file) });
    }
    if (file.startsWith(`${STORIES_DIR}/components/`)) {
      const matrices = readerExports.filter(name => /^(AllVariants|AllSizes|AllStates|ColorMatrix|SizeMatrix|StateBehavior|VariantMatrix|StateMatrix)$/.test(name));
      if (matrices.length) violations.showcaseMatrix.push({ file, matrices });
    }
  }

  // === Check 5d: Per-size split anti-pattern ===
  // 依 category-templates.md， ❌ 禁止 per-size 拆 `Small`+`Medium`+`Large`
  if (!isAnatomy) {
    const sizesSplit = readerExports.filter(e => /^(Small|Medium|Large|SizeSm|SizeMd|SizeLg|XSmall|XLarge)$/.test(e));
    if (sizesSplit.length >= 2) {
      violations.perSizeSplit.push({
        file: basename(file),
        sizes: sizesSplit
      });
    }
  }

  // === Check 5e: Principles decision guidance ===
  // ONE complete integrated `UsageGuidance` is sufficient. Split style needs at
  // least two distinct decision dimensions; arbitrary extra stories do not earn
  // compliance merely by increasing the export count.
  if (isPrinciples) {
    const hasIntegrated = readerExports.includes('UsageGuidance');
    const decisionDimensions = new Set();
    for (const exportName of readerExports) {
      if (exportName === 'WhenToUse' || exportName === 'WhatItIs' || exportName === 'UsageScenarioRule') decisionDimensions.add('when-to-use');
      if (exportName === 'WhenNotToUse' || /^(Forbidden|Donts|Pitfalls|Prohibitions|NonGoals|VisualDonts)/.test(exportName)) decisionDimensions.add('when-not-to-use');
      if (/^Vs[A-Z]/.test(exportName) || /[A-Z][a-z]+Vs[A-Z]/.test(exportName)) decisionDimensions.add('sibling-boundary');
      if (exportName === 'ContentGuidelines') decisionDimensions.add('content-guidelines');
    }
    const valid = hasIntegrated || decisionDimensions.size >= 2;
    if (!valid) {
      violations.principlesCore.push({
        file: basename(file),
        coreCount: decisionDimensions.size,
        exports: readerExports
      });
    }
  }

  // === Check 5f: ASCII art / box drawing in JSX ===
  // 偵測 ≥ 2 個連續 box-drawing chars(真 ASCII art)而非單個 dash/divider 文字裝飾
  const noCodeBlocks = stripped.replace(/`[^`]*`/g, '').replace(/\{[\s\S]*?\}/g, '');
  // Real ASCII art:連 2+ box drawing chars(╔══╗ / ─── 連續 / │ │ 框)
  const realArt = /[│┌┐└┘├┤┬┴┼╔╗╚╝╠╣╦╩╬═║]{2,}/;
  if (realArt.test(noCodeBlocks)) {
    violations.asciiArt.push({
      file: basename(file),
      sample: (noCodeBlocks.match(/[^\n]{0,30}[│┌┐└┘├┤┬┴┼╔╗╚╝╠╣╦╩╬═║]{2,}[^\n]{0,30}/) || [''])[0].trim().slice(0, 60)
    });
  }

  // === Check 5g: noRealBrand check DROPPED ===
  // 原規則檢查 scenario stories 缺 brand,但太多 false positive(視覺軸 demo
  // 如 Badge Dot / Avatar Shapes 不該需要 brand)。改靠 abstractName 為更精準
  // proxy(description 化命名 = 人話 / camelCase identifier copy = 抽象)。

  // === Check 5h: 「人話」proxy — Autodocs 導讀缺漏 / 太薄 / stub ===
  // Reader-facing Autodocs owner 必有 component 導讀：先說這個單元解決什麼，再說何時使用。
  // 機械層能可靠驗「存在 + 非 stub + 最低資訊量」；語意品質仍由 Storybook content audit 判斷。
  if (!isAnatomy) {
    const hasAutodocs = meta.tags.includes('autodocs');
    const desc = meta.description;
    if (hasAutodocs && desc === undefined) {
      violations.thinDescription.push({
        file: basename(file),
        where: 'component',
        desc: '[missing Autodocs component description]',
      });
    } else if (desc !== undefined) {
      // Stub indicators:< 15 chars,純英技術詞,只 component name
      const readableDesc = desc.replace(/[`*_#>-]/g, '').trim();
      if (readableDesc.length < 15 || /^\s*(TODO|draft|FIXME)/i.test(readableDesc)) {
        violations.thinDescription.push({
          file: basename(file),
          where: 'component',
          desc: readableDesc.slice(0, 40),
        });
      }
    }
  }

  // === Check 5i: 「人話」proxy — story name 抽象代號 ===
  // name 是純 PascalCase identifier copy(沒中文 + 沒空格 + ≥ 2 連續大寫詞)
  // e.g. `name: 'MultiStepTour'`(直接 copy export id)vs `name: '多步驟導覽'`
  if (!isAnatomy && !file.endsWith('.principles.stories.tsx')) {
    const names = [...content.matchAll(/name:\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
    const abstractNames = names.filter(n =>
      // No Chinese, no space, looks like CamelCase identifier
      !/[\u4e00-\u9fa5]/.test(n) && !/\s/.test(n) && /^[A-Z][a-z]+[A-Z]/.test(n)
    );
    if (abstractNames.length > 0) {
      violations.abstractName.push({
        file: basename(file),
        names: abstractNames.slice(0, 4),
      });
    }
  }

  // 只認該則範例自己的名稱。巢狀資料或下一則範例的 name 不能補位。
  if (!isAnatomy) {
    const unnamed = [...readerStories].filter(([, story]) => !story.displayName?.trim()).map(([key]) => key);
    if (unnamed.length) violations.missingName.push({ file: basename(file), unnamed });
  }

  if (modified) writeFileSync(file, content);
}

for (const [title, files] of filesByTitle) {
  if (files.length < 2) continue;
  violations.storyVisibility.push({
    file: files.join(' + '),
    issue: `title "${title}" is shared by ${files.length} CSF files — Storybook builds that page's Autodocs and sidebar entry from only one of them; keep one story file per title and move probe components to a non-story _*.tsx module`,
  });
}

// Detects 7 另掃範例共用的 stories-helpers(done / DemoMenu / 場景元件裡寫死的 Toast 也會畫進 story;story 檔上面已掃過)
for (const file of walkTsx(join(STORIES_DIR, 'stories-helpers'))) {
  for (const hit of findCopyToastSuccess(file, readFileSync(file, 'utf-8'))) violations.copyToastSuccess.push({ file, ...hit });
}

// Detects 11:story 檔、`_*.tsx` 示範檔、stories-helpers 一起掃。0 個檔 = 量具失效,不讀成通過。
let exampleFilesScanned = 0;
for (const file of walkTsx(STORIES_DIR)) {
  if (!file.endsWith('.stories.tsx') && !basename(file).startsWith('_') && !file.includes('/stories-helpers/')) continue;
  exampleFilesScanned++;
  for (const hit of findAgainstSpecExamples(file, readFileSync(file, 'utf-8'))) violations.againstSpec.push({ file, ...hit });
}
if (exampleFilesScanned === 0) violations.againstSpec.push({ file: STORIES_DIR, line: 0, issue: '掃到 0 個檔(量具失效)' });

// Detects 8:規格 / story / 元件原始碼的退役密度用字(BL-165)。先數掃到幾個檔,0 個 = 量具失效,不讀成通過。
let densityScanned = 0;
for (const file of walkDensityScope(STORIES_DIR)) {
  densityScanned++;
  for (const hit of findRetiredDensityWording(file, readFileSync(file, 'utf-8'))) violations.retiredDensityWording.push({ file, ...hit });
}
if (densityScanned === 0) violations.retiredDensityWording.push({ file: STORIES_DIR, line: 0, words: '掃到 0 個檔(量具失效)' });

// Consumer-template technical probes share the same Storybook runtime but are
// outside the DS content corpus above. Scan their tags without applying DS prose
// or three-layer requirements.
for (const file of walk('apps/template/src')) {
  const content = readFileSync(file, 'utf-8');
  const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  checkStoryVisibility(file, content, csfMeta(sourceFile), exportedStoryDefinitions(sourceFile));
  const code = maskComments(content, { path: file });
  if (/tags:\s*\[[^\]]*['"]autodocs['"]/.test(code)) violations.storyVisibility.push({ file, issue: '範本的頁不開文件頁(autodocs)' });
  if (basename(file) === 'DsImportSmoke.stories.tsx' && /\b(\d{2,})\/\1\b/.test(code)) violations.storyContract.push({ file, issue: '元件數寫死了,要取自實際匯出' });
}
for (const file of probeInventory.keys()) violations.storyVisibility.push({ file, issue: '測試範例清單列了這個檔,實際沒有掃到' });

const sharedPreview = readFileSync('packages/storybook-config/preview.tsx', 'utf-8');
checkStorybookConfig(sharedPreview);
if (!/stories:\s*\{[\s\S]*filter:[\s\S]*!story\.tags\?\.includes\('test-only'\)/.test(sharedPreview)) {
  violations.storyVisibility.push({
    file: 'packages/storybook-config/preview.tsx',
    issue: 'shared Autodocs test-only filter missing',
  });
}
const sharedManager = readFileSync('packages/storybook-config/addons/ds-devmode/manager.tsx', 'utf-8');
if (!/sidebar:\s*\{[\s\S]*filters:[\s\S]*!item\.tags\?\.includes\('test-only'\)/.test(sharedManager)) {
  violations.storyVisibility.push({
    file: 'packages/storybook-config/addons/ds-devmode/manager.tsx',
    issue: 'shared sidebar test-only filter missing',
  });
}

const totalViolations = Object.values(violations).reduce((s, arr) => s + arr.length, 0);

console.log('=== Content quality audit ===\n');
console.log(`Mode: ${fix ? 'fix' : 'check'}`);
if (autoFixed > 0) console.log(`Auto-fixed: ${autoFixed} numbering drift`);

if (violations.numbering.length > 0) {
  console.log(`\n[P1] Anatomy stories 不該有序號(2026-04-26 deprecated): ${violations.numbering.length}`);
  console.log(`  跑 --fix 自動 strip 序號`);
  violations.numbering.slice(0, 10).forEach(v => console.log(`  • ${v.file}: "${v.name}"`));
}

if (violations.nonAnatomyNumbering.length > 0) {
  console.log(`\n[P0] Stories with numbering(序號全 deprecated 2026-04-26): ${violations.nonAnatomyNumbering.length} files`);
  violations.nonAnatomyNumbering.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.names.join(', ')}`));
}

if (violations.placeholderContent.length > 0) {
  console.log(`\n[P0] Placeholder / abstract content(forbidden per CLAUDE.md # Story): ${violations.placeholderContent.length}`);
  violations.placeholderContent.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.count}× "${v.label}"`));
}

if (violations.emptyStory.length > 0) {
  console.log(`\n[P0] Empty story render: ${violations.emptyStory.length}`);
  violations.emptyStory.slice(0, 10).forEach(v => console.log(`  • ${v.file}`));
}

if (violations.englishPlaceholder.length > 0) {
  console.log(`\n[P0] English placeholder in 中文 stories: ${violations.englishPlaceholder.length} files`);
  violations.englishPlaceholder.slice(0, 10).forEach(v =>
    console.log(`  • ${v.file}: ${v.samples.map(s => `"${s}"`).join(', ')}`)
  );
}

if (violations.anatomyCanonicalName.length > 0) {
  console.log(`\n[P0] Anatomy canonical names violation: ${violations.anatomyCanonicalName.length}`);
  violations.anatomyCanonicalName.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.issue}`));
}

if (violations.showcaseRepresentative.length > 0) {
  console.log(`\n[P1] Showcase missing a representative reader-facing story: ${violations.showcaseRepresentative.length}`);
  violations.showcaseRepresentative.slice(0, 10).forEach(v => console.log(`  • ${v.file}`));
}

if (violations.duplicateStories.length > 0) {
  console.log(`\n[P0] 公開範例重複: ${violations.duplicateStories.length}`);
  violations.duplicateStories.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.issue}`));
}

if (violations.showcaseMatrix.length > 0) {
  console.log(`\n[P0] 元件展示頁的完整對照表請移到設計規格（ColorMatrix / SizeMatrix / StateBehavior）: ${violations.showcaseMatrix.length}`);
  violations.showcaseMatrix.slice(0, 10).forEach(v => console.log(`  • ${v.file}: [${v.matrices.join(', ')}]`));
}

if (violations.perSizeSplit.length > 0) {
  console.log(`\n[P0] Per-size split anti-pattern(use SizeMatrix in design specs): ${violations.perSizeSplit.length}`);
  violations.perSizeSplit.slice(0, 10).forEach(v => console.log(`  • ${v.file}: [${v.sizes.join(', ')}]`));
}

if (violations.principlesCore.length > 0) {
  console.log(`\n[P0] Principles missing integrated UsageGuidance or ≥2 split decision dimensions: ${violations.principlesCore.length}`);
  violations.principlesCore.slice(0, 10).forEach(v => console.log(`  • ${v.file}: decision dimensions=${v.coreCount}/2 exports=[${v.exports.join(', ')}]`));
}

if (violations.asciiArt.length > 0) {
  console.log(`\n[P0] ASCII art / box-drawing chars in JSX: ${violations.asciiArt.length}`);
  violations.asciiArt.slice(0, 10).forEach(v => console.log(`  • ${v.file}: "${v.sample}"`));
}

if (violations.noRealBrand.length > 0) {
  console.log(`\n[P1] Showcase scenarios 缺真實業務 brand(human-readable proxy): ${violations.noRealBrand.length}`);
  violations.noRealBrand.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.missingBrand.length}/${v.total} stories no brand: [${v.missingBrand.join(', ')}]`));
}

if (violations.thinDescription.length > 0) {
  console.log(`\n[P1] Autodocs component description missing / thin / stub: ${violations.thinDescription.length}`);
  violations.thinDescription.slice(0, 10).forEach(v => console.log(`  • ${v.file}: "${v.desc}..."`));
}

if (violations.abstractName.length > 0) {
  console.log(`\n[P1] Story name 抽象代號(直接 copy identifier): ${violations.abstractName.length}`);
  violations.abstractName.slice(0, 10).forEach(v => console.log(`  • ${v.file}: [${v.names.join(', ')}]`));
}

if (violations.literalMarkdownEmphasis.length > 0) {
  console.log(`\n[P1] Literal Markdown emphasis visible in JSX canvas: ${violations.literalMarkdownEmphasis.length} files`);
  violations.literalMarkdownEmphasis.slice(0, 10).forEach(v =>
    console.log(`  • ${v.file}: ${v.count}× ${v.samples.map(s => `"${s}"`).join(', ')}`)
  );
}

if (violations.literalMarkdownCode.length > 0) {
  console.log(`\n[P1] 畫面上會原樣顯示的 Markdown 反引號(改用 <code>;title / note 都收 ReactNode): ${violations.literalMarkdownCode.length}`);
  violations.literalMarkdownCode.forEach(v => console.log(`  • ${v.file}:${v.line} ${v.sample}`));
}

for (const { file, issue } of violations.storyContract) console.log('  • ' + file + ': ' + issue);
if (violations.storyVisibility.length > 0) {
  console.log(`\n[P0] Storybook technical-probe visibility drift: ${violations.storyVisibility.length}`);
  violations.storyVisibility.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.issue}`));
}

if (violations.storyName.length > 0) {
  console.log(`\n[P0] Story 名稱讀者看不懂(改成中文的使用情境,內部代號、佔位文字、驗證備註、CSS 術語都不寫): ${violations.storyName.length}`);
  violations.storyName.forEach(v => console.log(`  • ${v.file}:${v.line}「${v.name}」${v.issue}`));
}

if (violations.tableScroll.length > 0) {
  console.log(`\n[P0] 手寫捲動區包表格(改用 <ScrollArea>…<ScrollBar orientation="horizontal" /></ScrollArea>): ${violations.tableScroll.length}`);
  violations.tableScroll.forEach(v => console.log(`  • ${v.file}:${v.line}`));
}

if (violations.retiredDensityWording.length > 0) {
  console.log(`\n[P0] 退役的密度用字「一般密度 / 大密度」(BL-126 已統一成「標準 / 寬鬆」,density.spec.md 歷史說明): ${violations.retiredDensityWording.length}`);
  console.log(`  改成「標準密度 / 寬鬆密度」;user 逐字原話與歷史說明才進 RETIRED_DENSITY_ALLOW(檔案 + 原文片段)`);
  violations.retiredDensityWording.slice(0, 20).forEach(v => console.log(`  • ${v.file}:${v.line} ${v.words}`));
}

if (violations.copyToastSuccess.length > 0) {
  console.log(`\n[P0] 複製到剪貼簿的 Toast 用了 success(toast.spec.md 變體表 neutral 例「已複製到剪貼簿」): ${violations.copyToastSuccess.length}`);
  console.log(`  改成 variant: 'neutral' / done(title, 'neutral') / DemoMenu 項加 doneVariant: 'neutral'`);
  violations.copyToastSuccess.slice(0, 20).forEach(v => console.log(`  • ${v.file}:${v.line} ${v.how}「${v.title}」`));
}

if (violations.againstSpec.length > 0) {
  console.log(`\n[P0] 範例的做法跟規格相反(檔頭 Detects 11): ${violations.againstSpec.length}`);
  violations.againstSpec.forEach(v => console.log(`  • ${v.file}:${v.line} ${v.issue}`));
}

if (violations.linkTo.length > 0) {
  console.log(`\n[P1] Cross-ref plain text(should use LinkTo): ${violations.linkTo.length} files`);
  violations.linkTo.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.refs} refs`));
}

if (violations.stub.length > 0) {
  console.log(`\n[P0] Auto-generated stub pattern(non-human content): ${violations.stub.length} files`);
  violations.stub.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.count} stubs`));
}

if (violations.missingName.length > 0) {
  console.log(`\n[P1] 公開範例缺少名稱: ${violations.missingName.length} files`);
  violations.missingName.slice(0, 10).forEach(v => console.log(`  • ${v.file}: ${v.unnamed.join(" / ")}`));
}

if (totalViolations === 0) {
  console.log('\n✅ No content drift detected');
  process.exit(0);
} else {
  console.log(`\n⚠️  Total: ${totalViolations} violation(s)${fix ? ` (${autoFixed} auto-fixed)` : ''}`);
  process.exit(fix ? 0 : 1);
}
