// Example take script for the engine's built-in example story (the fictional "Acme" launch). Routes, labels and
// demo data are illustrative: write a product's own take scripts against its real UI and keep them with that film
// under docs/film/<片名>/cap/takes/ in the product repo (scripts/bundle_project.sh collects them).
// Story 1/2 (v2 capture; written before c.glide/c.rect existed: it jumps the pointer with place()) — Chat: Grace's @All arrives as a push banner → open the room → I reply.
// The pointer never travels across the message list (a hovered message raises its reaction toolbar):
// it rests in the composer, jumps straight into the banner to click, and jumps back to the composer.
const REPLY = 'Thanks, Grace. I will flag the payment SDK as a launch risk and check the security review date with Ben.'
module.exports = {
  async run(c) {
    const p = c.page
    await c.goto('#notification-demo', 26000)
    const dismiss = p.getByRole('button', { name: 'Dismiss notification' })
    const n = await dismiss.count()
    for (let i = 0; i < n; i++) await dismiss.nth(0).click({ force: true })
    await c.settle(850) // → ~26.9 s; the @All banner fires at 27.0 s
    const comp0 = await p.locator('[contenteditable="true"]').last().boundingBox()
    await c.place(comp0.x + comp0.width * 0.6, comp0.y + comp0.height / 2)
    c.showCursor(false)
    c.mark('bannerIn')
    await c.hold(50)
    const card = await p.getByRole('button', { name: /Acme Pay 2\.0 Launch/ }).last().boundingBox()
    console.log('banner card', JSON.stringify(card))
    await c.place(card.x + card.width * 0.62, card.y + card.height * 0.5)
    c.showCursor(true)
    await c.hold(14)
    c.mark('clickBanner')
    await c.down()
    await c.hold(4)
    await c.up()
    c.showCursor(false)
    const comp = await p.locator('[contenteditable="true"]').last().boundingBox()
    await c.place(comp.x + 80, comp.y + comp.height / 2)
    await c.hold(1)
    c.mark('roomOpen')
    await c.hold(6)
    await c.down(); await c.up()
    c.mark('compFocus')
    await c.hold(110) // reading time: the room is open, the composer is still empty
    c.mark('typeStart')
    await c.type(REPLY, 1)
    await c.hold(6)
    c.mark('send')
    await c.press('Enter')
    await c.hold(70)
  },
}
