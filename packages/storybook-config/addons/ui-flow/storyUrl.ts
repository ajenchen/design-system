/** The preview owns its base URL, including a deployment prefix or a composed Storybook. */
export function storyUrl(base: string, story: string, node: string) {
  const url = new URL('iframe.html', base)
  url.searchParams.set('id', story)
  url.searchParams.set('viewMode', 'story')
  url.searchParams.set('args', 'node:' + node)
  return url.href
}

type Values = Record<string, unknown>

/** The theme and density picked in the toolbar, written the way Storybook writes
 * them in its own address: only what differs from the default. */
export function pickedLook(picked: Values = {}, defaults: Values = {}) {
  return ['theme', 'density']
    .filter((name) => picked[name] != null && picked[name] !== defaults[name])
    .map((name) => name + ':' + picked[name])
    .join(';')
}

/** Open this one state in the owning Storybook with its toolbar, but without
 * the other stories, even from a composed or nested preview. */
export function playUrl(base: string, story: string, node: string, look = '') {
  const url = new URL('./', base)
  url.searchParams.set('path', '/story/' + story)
  url.searchParams.set('args', 'node:' + node)
  url.searchParams.set('singleStory', 'true')
  url.searchParams.set('panel', 'false')
  url.searchParams.set('uf', 'play')
  if (look) url.searchParams.set('globals', look)
  return url.href
}
