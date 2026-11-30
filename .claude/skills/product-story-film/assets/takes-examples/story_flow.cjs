// Example take script for the engine's built-in example story (the fictional "Acme" launch). Routes, labels and
// demo data are illustrative: write a product's own take scripts against its real UI and keep them with that film
// under docs/film/<片名>/cap/takes/ in the product repo (scripts/bundle_project.sh collects them).
// Story 2/2 — one continuous take: Chat → Tasks → AI agent creates the task → due date → Calendar.
// Example notes: the follower / profile-card → Send message stretch below was CUT from the final film (it read as
// "硬要": shown because it exists, not because the story needs it). It stays here only as an API example of a hover
// that is the point (moveTo). Everywhere else, use c.glide(): moveTo drags the real pointer over lists and raises
// hover toolbars. Record the rects the edit needs with c.rect('NAME', locator) instead of measuring pixels later.
const REPLY = 'Thanks, Grace. I will flag the payment SDK as a launch risk and check the security review date with Ben.'
const TASK = 'Confirm the security review date for the payment SDK'
const RAIL = { chat: [24, 72], tasks: [24, 108], calendar: [24, 144] }

module.exports = {
  async run(c) {
    const p = c.page
    // ── pre-roll (not recorded): Tasks remembers the launch board; back in Chat the reply is already sent
    await c.goto('#/tasks/LAUNCH/views/board', 1500)
    await p.mouse.click(...RAIL.chat); await c.settle(600)
    await p.getByText('Acme Pay 2.0 Launch 上線準備').first().click(); await c.settle(600)
    await p.locator('[contenteditable="true"]').last().click()
    await p.keyboard.type(REPLY); await p.keyboard.press('Enter'); await c.settle(1200)

    // ── recording
    await c.place(900, 600)
    c.showCursor(true)
    await c.hold(8)
    await c.moveTo(RAIL.tasks[0], RAIL.tasks[1], 26)
    c.mark('toTasks')
    await c.click(26)
    const fab = await p.getByRole('button', { name: 'Open AI agent' }).boundingBox()
    await c.moveTo(fab.x + fab.width / 2, fab.y + fab.height / 2, 26)
    c.mark('openAgent')
    await c.click(30)
    const nc = await p.getByRole('button', { name: '新對話' }).boundingBox()
    await c.moveTo(nc.x + nc.width / 2, nc.y + nc.height / 2, 20)
    c.mark('newConv')
    await c.click(18)
    const send = await p.getByRole('button', { name: '送出' }).boundingBox()
    await c.moveTo(send.x + send.width / 2, send.y + send.height / 2, 20)
    c.mark('ask')
    await c.click(4)
    await c.hold(250)
    c.mark('answered')
    const opt1 = await p.locator('label', { hasText: 'Acme Pay 2.0 Launch' }).first().boundingBox()
    await c.moveTo(opt1.x + 80, opt1.y + opt1.height / 2, 18)
    c.mark('pickProject')
    await c.click(8)
    const next = await p.getByRole('button', { name: 'Next' }).boundingBox()
    await c.moveTo(next.x + next.width / 2, next.y + next.height / 2, 12)
    await c.click(12)
    const opt2 = await p.locator('label', { hasText: 'Draft only' }).first().boundingBox()
    await c.moveTo(opt2.x + 60, opt2.y + opt2.height / 2, 12)
    await c.click(8)
    const sub = await p.getByRole('button', { name: 'Submit' }).boundingBox()
    await c.moveTo(sub.x + sub.width / 2, sub.y + sub.height / 2, 10)
    c.mark('submit')
    await c.click(4)
    await c.hold(50)
    c.mark('created')
    // the task lands at the end of Unstarted: scroll that column into view (wheel-style)
    await c.moveTo(470, 600, 20)
    await p.evaluate(() => {
      const card = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').includes('Book the load-test window'))
      let n = card
      while (n && !(getComputedStyle(n).overflowY === 'scroll' && n.scrollHeight > n.clientHeight)) n = n.parentElement
      window.__col = n
    })
    c.mark('scroll')
    const ez = (u) => 1 - Math.pow(1 - u, 3)
    for (let i = 1; i <= 24; i++) {
      await p.evaluate((u) => { const n = window.__col; if (n) n.scrollTop = (n.scrollHeight - n.clientHeight) * u }, ez(i / 24))
      await c.hold(1)
    }
    c.mark('revealed')
    const nb = await p.getByText(TASK).first().boundingBox()
    console.log('new card title', JSON.stringify(nb))
    await c.hold(40)
    // close the agent panel, open the new task
    const close = await p.getByRole('button', { name: '關閉面板' }).boundingBox()
    await c.moveTo(close.x + close.width / 2, close.y + close.height / 2, 18)
    await c.click(16)
    const nb2 = await p.getByText(TASK).first().boundingBox()
    await c.moveTo(nb2.x + 80, nb2.y + nb2.height / 2, 20)
    c.mark('openTask')
    await c.click(30)
    // due date: open the picker, next month, the 4th
    const dueLabel = await p.evaluate(() => { const l = Array.from(document.querySelectorAll('[role="dialog"] *')).find((e) => e.children.length === 0 && (e.textContent || '').trim() === 'Due date'); const r = l.getBoundingClientRect(); return { x: r.x, y: r.y } })
    console.log('due label', JSON.stringify(dueLabel))
    await c.moveTo(dueLabel.x + 80, dueLabel.y + 30, 18)
    c.mark('duePick')
    await c.click(18)
    const nm = await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((e) => (e.getAttribute('aria-label') || '') === '下一個月' && e.getBoundingClientRect().width > 0); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    await c.moveTo(nm.x, nm.y, 14)
    await c.click(14)
    const d4 = await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((e) => /12月4日/.test(e.getAttribute('aria-label') || '') && e.getBoundingClientRect().width > 0); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    await c.moveTo(d4.x, d4.y, 14)
    c.mark('dueSet')
    await c.click(24)
    // add Ben (security) as a follower — he is who I need to ask
    const ff = await p.evaluate(() => {
      const l = Array.from(document.querySelectorAll('[role="dialog"] *')).find((e) => e.children.length === 0 && (e.textContent || '').trim() === 'Followers')
      let n = l.parentElement, t = null
      for (let k = 0; k < 4 && n && !t; k++) { t = n.querySelector('[role="combobox"]'); n = n.parentElement }
      const r = t.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }
    })
    await c.moveTo(ff.x + 60, ff.y + ff.h / 2, 16)
    c.mark('follow')
    await c.click(14)
    await c.type('Ben', 2)
    await c.hold(10)
    const so = await p.evaluate(() => { const o = Array.from(document.querySelectorAll('[role="option"], [cmdk-item]')).find((e) => /Ben/.test(e.textContent || '') && e.getBoundingClientRect().width > 0); const r = o.getBoundingClientRect(); return { x: r.x + 60, y: r.y + r.height / 2 } })
    await c.moveTo(so.x, so.y, 12)
    await c.click(12)
    await c.press('Escape')
    await c.hold(16)
    // hover Ben → profile card → Send message → our DM opens in Chat
    const sav = await p.evaluate(() => { const i = Array.from(document.querySelectorAll('[role="dialog"] img')).find((e) => /Ben/.test(e.alt) && e.getBoundingClientRect().width > 0); const r = i.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    console.log('person avatar', JSON.stringify(sav))
    await c.moveTo(sav.x, sav.y, 18)
    c.mark('hoverPerson')
    await c.hold(56) // rich hover delay (700 ms) + card enter
    const sm = await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((e) => (e.textContent || '').trim() === 'Send message' && e.getBoundingClientRect().width > 0); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    console.log('send message', JSON.stringify(sm))
    await c.moveTo(sm.x, sm.y, 8)
    await c.hold(6)
    c.mark('sendMessage')
    await c.click(40)
    console.log('hash after', await p.evaluate(() => location.hash))
    const comp2 = await p.locator('[contenteditable="true"]').last().boundingBox()
    await c.moveTo(comp2.x + 80, comp2.y + comp2.height / 2, 18)
    await c.click(4)
    c.mark('askPerson')
    await c.type("Hi Ben, when can security review the payment SDK? Launch is Dec 9.", 1)
    await c.hold(6)
    c.mark('sendPerson')
    await c.press('Enter')
    await c.hold(50)
    // Calendar: the task is already on Dec 4
    await c.moveTo(RAIL.calendar[0], RAIL.calendar[1], 24)
    c.mark('toCalendar')
    await c.click(36)
    const ci = await p.evaluate((t) => { const e = Array.from(document.querySelectorAll('*')).find((n) => n.children.length === 0 && (n.textContent || '').includes(t.slice(0, 20)) && n.getBoundingClientRect().width > 0); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } }, TASK)
    console.log('calendar item', JSON.stringify(ci))
    await c.hold(20)
    await c.moveTo(ci.x + 40, ci.y + ci.height / 2, 24)
    c.mark('openFromCalendar')
    await c.click(70)
  },
}
