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
