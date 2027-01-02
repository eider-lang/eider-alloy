// What stands in for the desktop in a test, and files that the user chooses. scripts/tools.sh runs it on all systems.
const refused = async (call) => { try { await call } catch (error) { return error.message } return 'done' }

test('a chosen file is read and written, by an id', async (app) => {
  await app.answer(['target/chosen/a.txt', 'target/chosen/b.txt'])
  const [a, b] = await alloy.invoke('pick')
  app.equal([a.name, b.name], ['a.txt', 'b.txt'])
  app.equal(await alloy.invoke('read', a.id), 'of a')
  await alloy.invoke('write', { id: a.id, text: 'new' })
  app.equal(await alloy.invoke('read', a.id), 'new')
  app.equal(await (await fetch(`/chosen/${b.id}`)).text(), 'of b')
  // nothing else, whatever the page says
  app.equal(await refused(alloy.invoke('read', 'b.txt')), 'this file was not chosen')
  app.equal((await fetch('/chosen/a.txt')).status, 404)
  await alloy.invoke('forget', a.id)
  app.equal(await refused(alloy.invoke('read', a.id)), 'this file was not chosen')
})

test('a chosen folder, and nothing outside', async (app) => {
  await app.answer('target/chosen')
  app.equal(await alloy.invoke('folder', 'b.txt'), 'of b')
  await app.answer('target/chosen')
  app.equal(await refused(alloy.invoke('folder', '../outside.txt')), 'cannot open ../outside.txt')
  app.equal(await alloy.invoke('folder', 'b.txt'), null) // the user closes the dialog
  app.equal(await alloy.invoke('pick'), [])
})

test('the clipboard', async (app) => {
  app.equal(await app.clipboard(), null)
  await alloy.invoke('copy', 'two\nlines')
  app.equal(await app.clipboard(), 'two\nlines')
  await app.clipboard('from "elsewhere"\n')
  app.equal(await alloy.invoke('paste'), 'from "elsewhere"\n')
})

test('a notice, and clicks on it', async (app) => {
  const clicked = []
  const off = alloy.on('clicked', (what) => clicked.push(what))
  const number = await alloy.invoke('remind', 'tea')
  app.equal(await app.notices(), [{ number, title: 'Reminder', body: 'tea', actions: ['later'] }])
  await app.notice('Reminder')
  await app.wait(() => clicked.length === 1)
  await app.notice('Reminder', 'later')
  await app.wait(() => clicked.length === 2)
  off()
  app.equal(clicked, [`${number} default`, `${number} later`])
  app.equal(await refused(app.notice('Reminder', 'never')), 'the notice "Reminder" has no button "never", only: later')
  await alloy.invoke('enough', number)
  app.equal(await app.notices(), [])
})

test('the time', async (app) => {
  await app.clock('2030-12-24T18:00:00Z')
  app.equal(new Date().toISOString().slice(0, 16), '2030-12-24T18:00')
  app.equal(new Date(0).getTime(), 0)
  app.equal(Date.now() > 1924365600000 - 1, true)
})

test('it is over with the test', async (app) => { app.equal(new Date().getFullYear() < 2030, true) })

test('the console', async (app) => {
  console.warn('late', { by: 3 })
  app.equal(await app.console(), [{ level: 'warn', text: 'late {"by":3}' }])
})

test('who can use the page', async (app) => {
  const has = async (html, except) => {
    const at = document.body.appendChild(document.createElement('main'))
    at.innerHTML = html
    at.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>'
    try { await app.accessible(except) } catch (error) { return error.problems.map((p) => p.rule + (p.more || '')).join(' ') } finally { at.remove() }
    return ''
  }
  document.documentElement.lang = 'en'
  const fine = [
    '<button aria-label="Close"><svg></svg></button> <button><img src="/x.png" alt="Close"></button> <a href="/x" title="Next">\ue001</a>',
    '<label>Name <input></label> <label for="f">File</label><input id="f" type="file"> <input placeholder="Search"> <input type="submit">',
    '<label style="cursor: pointer"><input type="checkbox"> Yes</label> <a href="/x" style="cursor: pointer"><b>in a link</b></a>',
    '<div tabindex="0" role="button" style="cursor: pointer">can be reached</div> <p role="tab" tabindex="-1" style="cursor: pointer">by arrows</p>',
    '<p style="background: #000; color: #fff">white on black <b style="background: linear-gradient(#fff, #fff)">on a picture</b></p>',
    '<button disabled style="background: #fff; color: #eee">off</button> <h1 style="background: #fff; color: #888; font-size: 30px">large</h1>',
    '<button>as the system draws it</button> <p hidden style="color: #fff; background: #fff">not there</p> <img src="/x.png" alt="">',
  ]
  fine.push('<style>.bar { position: relative; z-index: 0; color: #fff } .bar::after { content: ""; position: absolute; inset: 0; z-index: -1; background: #000 }</style><p class="bar">on what CSS has drawn</p>')
  fine.push('<div role="toolbar"><button tabindex="0">A</button> <button tabindex="-1" style="cursor: pointer">B</button></div>')
  fine.push('<div style="margin-top: 3000px; position: relative; color: #fff"><img src="/x.png" alt="" style="position: absolute; inset: 0; width: 100%; height: 40px"><b style="position: relative">on a picture, further down</b></div>')
  fine.push('<h1 style="position: absolute; width: 1px; height: 1px; overflow: hidden; color: #fff; background: #fff">for screen readers</h1> <p style="background: #fff; color: #ccc">•</p>')
  fine.push('<h1 style="position: absolute; left: -9999px; color: #fff">far away</h1>')
  for (const html of fine) app.equal(await has(html), '')
  app.equal(await has('<button><svg></svg></button> <button>\ue001</button> <input> <a href="/x"><img src="/x.png"></a>'), 'name1 name name')
  app.equal(await has('<img src="/x.png"> <label for="nowhere">Name</label>'), 'picture label')
  app.equal(await has('<div style="cursor: pointer"><b>Open</b></div> <a style="cursor: pointer">More</a> <i role="switch" aria-label="Dark"></i>'), 'keyboard keyboard keyboard')
  app.equal(await has('<div aria-hidden="true"><button>Lost</button></div>'), 'hidden')
  const pale = '<p class="pale" style="background: #fff; color: #999">pale</p>'
  app.equal(await has(pale + pale + '<div style="background: #fff; opacity: .4"><p style="color: #000c">half</p></div>'), 'contrast1 contrast')
  app.equal(await has(pale, '.pale'), '')
  document.documentElement.lang = ''
  app.equal(await has(''), 'language')
})

test('a picture', async (app) => { console.log(await app.picture('the page')) })

test('fails, to see what it tells', async (app) => {
  console.error('something odd')
  app.equal(1, 2)
})
