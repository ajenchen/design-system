// Run from a consumer with Playwright installed after building storybook-config.
// No Storybook server, application code or internet access is needed.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const { chromium } = createRequire(resolve('package.json'))('playwright')
const source = await readFile(
  new URL('../dist/addons/ds-devmode/utils/token-reverse-lookup.js', import.meta.url),
)
const moduleURL = 'data:text/javascript;base64,' + source.toString('base64')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ offline: true })
  // Load the resolver in the same realm as the selected element, like the
  // preview inside a nested UI Flow replay. Outer styles must not leak in.
  await page.setContent('<style>body{--outer:red;color:var(--outer)}</style><iframe></iframe>')
  const frame = await (await page.locator('iframe').elementHandle()).contentFrame()
  await frame.setContent(`<!doctype html>
    <style>
      :root { --ink:#000; --size:19px; --one:#123456; --two:#123456; --hot:#ad1733; }
      body { color:var(--ink); }
      #storybook-root { font-size:var(--size); }
      .action:hover { color:var(--hot); }
      .action { color:var(--one); }
      .scope .strong { color:var(--one); }
      :where(#storybook-root) .strong { color:var(--two); }
      :is(#absent,.scope) .winner { color:var(--one); }
      .scope .winner.later { color:var(--two); }
      .earlier { color:var(--one); }
      .later { color:var(--two); }
      .scope .first { color:var(--one); }
      .first { color:var(--two); }
      .weak { color:var(--one); }
      .scope .weak { color:var(--two); }
      .literal { color:#123456; }
      @layer reset { * { border:0 solid; border-color:var(--ink); background-color:var(--ink); } }
      .accent { border:1px solid var(--one); background:var(--hot); }
      .accent.stronger { border-color:var(--two); }
      .priority { border-color:var(--hot) !important; }
      .nested { color:var(--one); @media (min-width:1px) { color:var(--ink); } color:var(--two); }
      .reset { color:var(--hot); font-size:var(--size); }
      .scope .reset { all:unset; }
      .restore { all:initial; color:var(--two); }
    </style>
    <div id="storybook-root" class="scope">
      <div><span id="text">Text</span></div>
      <button class="action">Action</button>
      <span class="strong">Where</span>
      <span class="winner later">Is</span>
      <span class="later earlier">Order</span>
      <span class="first">Specific first</span>
      <span class="weak">Specific</span>
      <span class="earlier" id="inline" style="color:var(--hot)">Inline</span>
      <svg style="color:var(--one)">
        <path stroke="currentColor" fill="currentColor" d="M0 0L8 8"/>
        <circle stroke="#123456" cx="8" cy="8" r="4"/>
      </svg>
      <button id="native">Native</button>
      <button id="inherits" style="color:inherit">Inherit</button>
      <span class="literal">Literal</span>
      <i class="accent"></i><i class="accent stronger"></i>
      <i class="priority" style="border:1px solid var(--one)"></i>
      <i id="dash" style="border:1px dashed var(--hot)"></i>
      <i id="red" style="border:1px solid red; background:white"></i>
      <i id="side" class="accent" style="border-left:2px solid var(--two)"></i>
      <i class="nested"></i><i class="reset"></i><i class="restore"><span>Restored</span></i>
      <i id="invalid" style="color:var(--size, var(--one))"></i>
      <i id="fallback" style="border:var(--size) solid var(--ink);background:var(--missing, var(--one))"></i>
      <i id="gradient" style="background:var(--missing,linear-gradient(var(--hot),white))"></i>
    </div>
    <section><span id="portal">Portal</span></section>`)
  const failures = []
  let checked = 0
  async function expect(selector, property, token, ancestor, levels) {
    const result = await frame.locator(selector).evaluate(
      async (el, { moduleURL, property }) => {
        const { readSources, recordSources } = await import(moduleURL)
        const source = readSources(el).vars.get(property)
        const actual = getComputedStyle(el).getPropertyValue(property).trim()
        return {
          tokens: source?.tokens ?? [],
          recorded: recordSources([el])[0].vars.get(property)?.tokens ?? [],
          resolved: source?.resolved,
          inherited: source?.inheritedFrom,
          actual,
        }
      },
      { moduleURL, property },
    )
    const expected = token ? [token] : []
    const inherited = ancestor ? { tag: ancestor, levels } : undefined
    checked++
    try {
      assert.deepEqual(result.tokens, expected)
      assert.deepEqual(result.recorded, expected)
      if (token) assert.equal(result.resolved, result.actual)
      if (inherited) assert.deepEqual(result.inherited, inherited)
    } catch {
      failures.push({ selector, property, expected, inherited, result })
    }
  }
  await expect('#text', 'color', '--ink', 'body', 3)
  await expect('#text', 'font-size', '--size', 'div', 2)
  await expect('#portal', 'color', '--ink', 'body', 2)
  await expect('.action', 'color', '--one')
  await frame.locator('.action').hover()
  await expect('.action', 'color', '--hot')
  await expect('.strong', 'color', '--one')
  await expect('.winner', 'color', '--one')
  await expect('.later.earlier', 'color', '--two')
  await expect('.first', 'color', '--one')
  await expect('.weak', 'color', '--two')
  await expect('#inline', 'color', '--hot')
  await expect('path', 'color', '--one', 'svg', 1)
  await expect('path', 'stroke', '--one')
  await expect('path', 'fill', '--one')
  await expect('circle', 'stroke', null)
  await expect('#native', 'color', null)
  await expect('#inherits', 'color', '--ink', 'body', 2)
  await expect('.literal', 'color', null)
  await expect('i:first-of-type', 'border-color', '--one')
  await expect('i:first-of-type', 'background-color', '--hot')
  await expect('.accent.stronger', 'border-color', '--two')
  await expect('.priority', 'border-color', '--hot')
  await expect('#dash', 'border-color', '--hot')
  await expect('#red', 'border-color', null)
  await expect('#red', 'background-color', null)
  await expect('#side', 'border-left-color', '--two')
  await expect('#side', 'border-right-color', '--one')
  await expect('.nested', 'color', '--two')
  await expect('.reset', 'color', '--ink', 'body', 2)
  await expect('.reset', 'font-size', '--size', 'div', 1)
  await expect('.restore span', 'color', '--two', 'i', 1)
  await expect('#invalid', 'color', null)
  await expect('#fallback', 'border-width', '--size')
  await expect('#fallback', 'border-color', '--ink')
  await expect('#fallback', 'background-color', '--one')
  await expect('#gradient', 'background-color', null)
  if (failures.length) {
    for (const failure of failures) console.error(JSON.stringify(failure))
    assert.fail(failures.length + ' of ' + checked + ' token checks failed')
  }
  console.log('PASS', checked, 'checks for Dev Mode token provenance')
} finally {
  await browser.close()
}
