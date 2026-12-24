/* Manager styles stay inside the addon. The inspected page owns its own theme. */
export const panelStyles = `
.ds-devmode-root {
  --ink:#182231; --sub:#526174; --muted:#5d697b; --line:#e1e6ec; --paper:#fff; --tint:#f3f5f8;
  --link:#075bc9; --selected:#e8f2ff; --token:#6535bc; --chip:#f4efff; --dist:#b72524; --red-bg:#fff0ef;
  --mono:ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",monospace;
  --gutter:16px;
  height:100%; container-type:inline-size; box-sizing:border-box; overflow:auto; isolation:isolate;
  color:var(--ink); background:var(--paper); font:12px/1.45 system-ui,sans-serif;
  font-variant-numeric:tabular-nums; overflow-wrap:anywhere; scrollbar-width:thin; color-scheme:light;
}
.ds-devmode-root[data-dark=true] {
  color-scheme:dark; --ink:#f2f5fa; --sub:#c0c8d5; --muted:#acb8cb; --line:#3d4858; --paper:#1c222c;
  --tint:#293240; --link:#8dbfff; --selected:#203c61; --token:#c8acff; --chip:#352956; --dist:#ff9a91; --red-bg:#47292d;
}
.ds-devmode-root {
  & * {box-sizing:border-box;min-width:0}
  & svg {flex:none;vertical-align:middle}
  & button, & input {font:inherit;color:inherit;border:0;border-radius:5px;background:none;padding:4px 7px}
  & button, & summary {cursor:pointer}
  & button {display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:26px}
  & button:disabled {cursor:default;opacity:.5}
  & button:focus-visible, & summary:focus-visible, & input:focus-visible {outline:2px solid var(--link);outline-offset:1px}
  & code, & pre {font:12px/1.5 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;color:inherit}
  & .bar, & .path, & .origin, & .row, & .segment, & .head, & .parts, & .part-list, & .pager, & .edges {display:flex;align-items:center;gap:6px}
  & .bar {padding:7px var(--gutter);border-bottom:1px solid var(--line);position:relative;z-index:3;flex-wrap:wrap;background:var(--paper)}
  & .segment {background:var(--tint);border-radius:7px;padding:2px;gap:1px}
  & .segment button {white-space:nowrap;padding:3px 7px;min-height:24px;font-size:12px;font-weight:500;color:var(--sub)}
  & button[aria-pressed=true] {background:var(--paper);color:var(--ink);font-weight:650;box-shadow:0 1px 4px #14264122}
  & .push {margin-left:auto}
  & .mode-menu {position:relative}
  & .mode-menu > summary {display:flex;align-items:center;gap:4px;min-height:28px;white-space:nowrap;list-style:none;color:var(--link);padding:4px;border-radius:5px;font-weight:600}
  & .mode-menu > summary::-webkit-details-marker {display:none}
  & .mode-options {position:absolute;top:calc(100% + 4px);left:0;display:grid;gap:5px;background:var(--paper);border:1px solid var(--line);border-radius:9px;box-shadow:0 6px 22px #14264124;padding:10px;min-width:212px;max-width:240px}
  & .mode-options .segment {flex-wrap:wrap}
  & .mode-options .segment button {flex:1;padding-inline:4px}
  & .mode-options small {font-size:11px;color:var(--sub);padding:0 4px}
  & .copy {background:#085cc8;color:white;font-weight:600;min-height:28px;white-space:nowrap;padding:4px 9px}
  & [role=status]:empty {display:none}
  & .copied {position:relative}
  & .notice {position:absolute;z-index:2;top:calc(100% + 4px);right:0;min-width:max-content;border-radius:5px;padding:4px 8px;box-shadow:0 2px 8px #0002;background:var(--ink);color:var(--paper);font:12px/1.5 system-ui;pointer-events:none}
  & .layers {padding:10px var(--gutter);border-bottom:1px solid var(--line)}
  & .path {gap:7px;min-height:27px}
  & .path > svg {color:var(--token)}
  & .path button {white-space:nowrap;font-weight:500;flex:none;padding:3px 4px;color:var(--sub);gap:3px}
  & .path strong {font-weight:670;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;outline:none}
  & .component {flex:0 1 auto;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  & .path .component {min-width:56px}
  & .origin {flex-wrap:wrap;margin-top:4px;padding-left:24px}
  /* Names that arrive after the pick share the one line kept for them. */
  & .origin[data-late] {flex-wrap:nowrap;min-height:calc(11px*1.4 + 4px)}
  & .origin[data-late]:has([role=status]) {padding:0}
  & .origin[data-late] span.note {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  & .dims {color:var(--sub);white-space:nowrap;flex:none}
  & .trail {display:grid;gap:1px;max-height:195px;overflow:auto;margin-block:6px;border:1px solid var(--line);border-radius:7px;padding:4px}
  & .trail button, & .trail [aria-current] {display:flex;align-items:center;justify-content:start;gap:6px;text-align:left;padding:5px 8px}
  & .trail [aria-current] {color:var(--token);background:var(--chip);border-radius:5px;font-weight:600}
  & .trail [aria-current] .component {background:var(--paper)}
  & .trail small {color:var(--sub);margin-left:auto;white-space:nowrap;font-size:11px}
  & .trail code {color:var(--sub);font-size:11px}
  & .trail .name ~ * {flex:none}
  & .parts {margin-top:7px;gap:9px}
  & .parts > .note {white-space:nowrap;flex:none}
  & .part-list {flex-wrap:wrap;flex:1}
  & .part-list button {max-width:100%;gap:6px;border:1px solid var(--line);border-radius:6px;padding:4px 8px;font-weight:550}
  & .part-list svg {color:var(--token)}
  & .part-list span, & .trail .name {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  & .part-list small {flex:none;color:var(--sub);white-space:nowrap;font-size:11px;font-weight:400}
  & .pager {gap:2px;color:var(--sub)}
  & .pager button {font-size:18px;line-height:1;min-width:24px}
  & .grid {display:grid;grid-template-columns:minmax(0,1fr)}
  & section {padding:10px var(--gutter) 12px;border-bottom:1px solid var(--line)}
  & .head {font-size:13px;font-weight:650;justify-content:space-between;min-height:26px;margin-bottom:5px}
  & .head svg {margin-right:6px;color:var(--sub)}
  & .head button, & .unit {font-size:11px;color:var(--sub);font-weight:500}
  & .head button {gap:3px;padding:3px 4px}
  & .head button svg {margin:0}
  & .box {display:grid;grid-template-columns:minmax(24px,auto) minmax(0,1fr) minmax(24px,auto);align-items:center;text-align:center;
    border:1px solid color-mix(in srgb,currentColor 28%,transparent);border-radius:6px;font:11px/16px var(--mono)}
  & .box small {font:11px/16px system-ui;justify-self:start;padding-left:5px;white-space:nowrap;max-width:18px;overflow:visible}
  & .box span {padding-inline:2px;font-weight:600}
  & .box .zero {font-weight:400}
  & .box .inside {display:flex;align-items:center;justify-content:center;gap:6px;color:var(--ink);background:var(--paper);padding:5px 2px;border-radius:4px;font-weight:650;font-size:12px}
  & .box .inside i {font:11px/1.4 system-ui;color:var(--sub)}
  & .edges {margin-top:7px;gap:4px 10px;flex-wrap:wrap;color:var(--sub);font-size:12px}
  & .edges > :first-child {margin-right:auto}
  & .edges span {white-space:nowrap}
  & .measure {color:var(--dist);font-weight:650;background:var(--red-bg);padding:5px 8px;border-radius:6px}
  & [data-ds-spacing] {display:flex;flex-wrap:wrap;gap:5px 24px;padding-block:7px}
  & [data-ds-spacing] .edges {margin:0;align-items:baseline;max-width:100%}
  & [data-ds-spacing] .edges > span {flex:none}
  & [data-ds-spacing] .edges > div {display:flex;flex-wrap:wrap;gap:4px 10px;color:var(--dist);font-weight:650}
  & [data-ds-spacing] [data-side] {flex:none}
  & .notes {display:grid;gap:2px;padding:6px calc(var(--gutter) - 8px)}
  & .notes > div {display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border-radius:6px;font-size:13px;line-height:20px;color:var(--sub)}
  & .notes > [data-on=true] {background:var(--selected);color:var(--ink)}
  & .notes button {flex:none;min-width:24px;min-height:24px;margin:-2px 0 0 -4px;padding:0;color:inherit;background:none;box-shadow:none}
  & .notes b {display:grid;place-items:center;min-width:16px;height:16px;padding:0 4px;border-radius:4px;background:var(--ink);color:var(--paper);font-size:10px;font-weight:650;line-height:1;font-variant-numeric:tabular-nums}
  & .notes button[aria-pressed=true] b {background:var(--link)}
  & .notes :is(p,ul,ol) {margin:0}
  & .notes :is(p,ul,ol) + * {margin-top:4px}
  & .notes :is(ul,ol) {padding-left:18px}
  & .notes a {color:var(--link)}
  & .props {display:grid;grid-template-columns:minmax(68px,27%) minmax(0,1fr);align-items:baseline;column-gap:8px}
  & .key {color:var(--sub)}
  & .note {color:var(--sub);font-size:12px}
  & .val {padding:4px 0;display:flex;align-items:center;flex-wrap:wrap;gap:3px 7px}
  & .val code {font-weight:550}
  & .inherit {font-size:11px;color:var(--sub)}
  & .token {display:inline-block;padding:2px 6px;border-radius:5px;background:var(--chip);color:var(--token);font:11px/1.4 var(--mono);overflow-wrap:anywhere}
  & .swatch {display:inline-block;vertical-align:-3px;width:14px;height:14px;border-radius:4px;box-shadow:inset 0 0 0 1px #80808066;margin-right:6px}
  & summary {color:var(--sub);padding:4px 0}
  & .more {margin-top:3px}
  & .more summary {font-size:12px}
  & .val summary {padding:0;color:var(--link)}
  & .val summary code {color:var(--ink)}
  & .extras {padding-block:3px}
  & .extras > details {padding:6px 0}
  & .extras > details+details {border-top:1px solid var(--line)}
  & .extras summary {font-weight:550;color:var(--ink)}
  & .extras details[open] > summary {margin-bottom:5px}
  & .row {flex-wrap:wrap;margin-block:9px}
  & .row button {background:var(--tint);color:var(--link)}
  & input {border:1px solid var(--line);flex:1;min-width:80px}
  & .rules {margin:10px 0;display:grid;gap:12px}
  & .rules > div {border-left:2px solid var(--line);padding-left:10px}
  & .rules small {display:block;color:var(--sub);font:11px/1.5 var(--mono)}
  & .rules strong {display:block;font:500 12px/1.6 var(--mono);color:var(--token)}
  & .help {display:grid;gap:8px;line-height:1.6;padding-bottom:6px}
  & kbd {display:inline-block;background:var(--tint);border:1px solid var(--line);border-radius:4px;padding:1px 4px;font:11px/1.4 var(--mono)}
  & pre {background:var(--tint);padding:14px;border-radius:8px;margin:0 0 9px;line-height:1.75}
  & .syntax {color:var(--token)}
  & .prop-key {color:var(--link)}
  & .empty {display:flex;align-items:center;gap:14px;padding:22px var(--gutter);border:0}
  & .empty > svg {padding:8px;background:var(--chip);color:var(--token);border-radius:10px}
  & .empty button {color:var(--link);background:var(--selected);font-weight:600}
  & .empty strong {display:block;font-size:14px;margin-bottom:3px}
  & button:hover:not(:disabled), & summary:hover, & .mode-menu[open]>summary {background:var(--selected);color:var(--link)}
  & .part-list button:hover {border-color:var(--link)}
  & .copy:hover:not(:disabled) {background:#074aab;color:#fff}
}
@container (max-width:849px) {
  .ds-devmode-root [data-ds-spacing] .edges {width:100%}
  .ds-devmode-root [data-ds-spacing] .edges > div {justify-content:flex-end}
}
@container (min-width:850px) {
  .ds-devmode-root .bar {position:sticky;top:0;gap:10px;padding-block:6px}
  .ds-devmode-root .layers {display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding-block:6px}
  .ds-devmode-root .path {max-width:44%}
  .ds-devmode-root .origin {margin:0;padding:0}
  .ds-devmode-root .origin[data-late] {flex:99 1 100px;max-width:max-content}
  .ds-devmode-root .parts {flex:1 1 200px;min-width:0;margin:0;border-left:1px solid var(--line);padding-left:16px}
  /* One part fits beside any name. More of them would be squeezed onto new lines, so they start on their own. */
  .ds-devmode-root .layers:has(> .origin[data-late]) {row-gap:6px}
  .ds-devmode-root .origin[data-late] + .parts {min-width:min-content}
  .ds-devmode-root .origin[data-late] + .parts:has(button ~ button) {flex-basis:100%;border:0;padding:0}
  .ds-devmode-root .trail {order:3;flex-basis:100%;margin:0}
  .ds-devmode-root .part-list button {max-width:200px}
  .ds-devmode-root .grid {grid-template-columns:minmax(282px,30%) minmax(0,1fr) minmax(0,1fr)}
  .ds-devmode-root .grid > * + * {border-left:1px solid var(--line)}
  .ds-devmode-root .grid section {padding-block:6px}
  .ds-devmode-root .grid .head {min-height:24px;margin-bottom:3px}
  .ds-devmode-root .box {line-height:14px}
  .ds-devmode-root .box small {line-height:14px}
  .ds-devmode-root .box .inside {padding-block:3px}
  .ds-devmode-root .val {padding-block:3px}
}
@container (max-width:374px) {
  .ds-devmode-root > * {--gutter:10px}
  .ds-devmode-root .bar {gap:4px}
  .ds-devmode-root .bar .segment button {padding-inline:5px}
  .ds-devmode-root .path {gap:5px;flex-wrap:wrap}
  .ds-devmode-root .path:has(+ .origin[data-late]) {flex-wrap:nowrap}
  .ds-devmode-root .path strong {max-width:44%}
  .ds-devmode-root .box .inside i, .ds-devmode-root .copy span.copy-text {display:none}
  .ds-devmode-root .copy {padding-inline:7px}
  .ds-devmode-root .part-list button {padding-inline:5px;gap:4px}
  .ds-devmode-root .part-list svg {display:none}
  .ds-devmode-root .parts {gap:6px}
  .ds-devmode-root .part-list small {font-size:11px}
}
@container (max-width:309px) {
  .ds-devmode-root .mode-menu>summary .mode-label {display:none}
  .ds-devmode-root .path {display:grid;grid-template-columns:auto minmax(0,1fr) auto auto auto}
  .ds-devmode-root .path strong {max-width:none}
  .ds-devmode-root .path .component {grid-row:2;grid-column:2/-1;justify-self:start}
  .ds-devmode-root .path .push {display:none}
  .ds-devmode-root .path button {padding-inline:1px}
  .ds-devmode-root .box {grid-template-columns:minmax(20px,auto) minmax(0,1fr) minmax(20px,auto)}
}
`
