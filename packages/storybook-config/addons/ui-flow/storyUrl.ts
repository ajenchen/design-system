/** The preview owns its base URL, including a deployment prefix or a composed Storybook. */
export function storyUrl(base: string, story: string, node: string, standalone = false, image?: string) {
  const url = new URL('iframe.html', base)
  url.searchParams.set('id', story)
  url.searchParams.set('viewMode', 'story')
  url.searchParams.set('args', 'node:' + node)
  if (standalone) url.searchParams.set('uf', 'play')
  if (standalone && image && /^[a-f0-9]{64}$/.test(image)) url.searchParams.set('v', image)
  return url.href
}

/** Open the owning Storybook with its toolbar, but without the list of other
 * stories, even from a composed or nested preview. */
export function playUrl(base: string, story: string, node: string, image?: string) {
  const url = new URL('./', base)
  url.searchParams.set('path', '/story/' + story)
  url.searchParams.set('args', 'node:' + node)
  url.searchParams.set('uf', 'play')
  url.searchParams.set('nav', 'false')
  url.searchParams.set('panel', 'false')
  if (image && /^[a-f0-9]{64}$/.test(image)) url.searchParams.set('v', image)
  return url.href
}
