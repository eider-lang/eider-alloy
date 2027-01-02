// What keeps people from using a page who have a screen reader or only a keyboard, or see less well: for `alloy test` and `alloy page`,
// in js/drive.js, where that says ACCESS. It tells only what is surely wrong, each with a way to fix it. `every` finds elements, also in shadow
// roots, and `visible` says whether one can be seen. It is in no program: the command hands it over.
((every, visible) => {
  const up = (e) => e.assignedSlot ?? e.parentElement ?? e.getRootNode().host ?? null
  const chain = (e) => { const all = []; for (; e; e = up(e)) all.push(e); return all }
  const short = (text, most = 60) => text.length > most ? `${text.slice(0, most - 2)}..` : text

  // ---- the name that a screen reader says
  const clean = (text) => (text ?? '').replace(/\p{Co}/gu, '').trim().replace(/\s+/g, ' ') // without the signs of icon fonts
  const drawn = (e, side) => { const c = getComputedStyle(e, side).content; return /^["']/.test(c) ? c.slice(1, -1) : '' }
  const inside = (e) => e.shadowRoot ? e.shadowRoot.childNodes : e.localName === 'slot' && e.assignedNodes().length ? e.assignedNodes({ flatten: true }) : e.childNodes
  const words = (node) => {
    if (node.nodeType === 3) return node.data
    if (node.nodeType !== 1 || node.getAttribute('aria-hidden') === 'true' || ['style', 'script', 'template'].includes(node.localName) || getComputedStyle(node).display === 'none') return ''
    return clean(node.getAttribute('aria-label')) || (node.localName === 'img' ? node.alt : node.localName === 'svg' ? node.querySelector('title')?.textContent ?? ''
      : `${drawn(node, '::before')}${[...inside(node)].map(words).join(' ')}${drawn(node, '::after')}`) || node.getAttribute('title') || ''
  }
  const FIELDS = 'input, select, textarea'
  const name = (e) => clean((e.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean).map((id) => e.getRootNode().getElementById(id)?.textContent ?? '').join(' '))
    || clean(e.getAttribute('aria-label'))
    || (e.labels?.length ? clean([...e.labels].map(words).join(' ')) : '')
    || (e.localName === 'input' && ['submit', 'reset'].includes(e.type) ? clean(e.value) || e.type : e.type === 'image' ? clean(e.alt) : e.localName === 'input' && e.type === 'button' ? clean(e.value) : '')
    || (e.matches(FIELDS) ? '' : clean(words(e)))
    || clean(e.title) || clean(e.placeholder)

  // ---- colors: [red, green, blue, alpha], as they are seen
  const point = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const known = new Map()
  const color = (css) => {
    if (!known.has(css)) {
      point.clearRect(0, 0, 1, 1)
      point.fillStyle = css
      point.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = point.getImageData(0, 0, 1, 1).data
      known.set(css, [r, g, b, a / 255])
    }
    return known.get(css)
  }
  const mix = (a, b, part) => [0, 1, 2].map((i) => a[i] * part + b[i] * (1 - part))
  const light = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
  const hex = (c) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
  /** The color nearest to `c` that can be read on `on`. */
  const better = (c, on, least) => {
    for (let part = 0.02; part <= 1; part += 0.02) for (const to of [[0, 0, 0], [255, 255, 255]]) { const d = mix(to, c, part).map(Math.round); if (contrast(d, on) >= least) return d }
    return undefined
  }
  // What the system draws by itself has its own colors, which these are not.
  const bare = document.createElement('div')
  const plain = (e) => {
    if (!e.matches(`button, ${FIELDS}`)) return false
    const fresh = bare.shadowRoot.appendChild(document.createElement(e.localName))
    if (e.localName === 'input') fresh.type = e.type
    const [a, b] = [e, fresh].map((one) => { const s = getComputedStyle(one); return `${s.color} ${s.backgroundColor} ${s.backgroundImage}` })
    fresh.remove()
    return a === b
  }
  /** The colors of the text of `e` and of what is behind it, or undefined when that cannot be told: a picture, or a thing of another place. */
  const seen = (e, box, canvas, laid) => {
    const page = [document.documentElement, document.body]
    let all = chain(e)
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    const over = (one, r = one.getBoundingClientRect()) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { // nobody can say what is there before one scrolls to it
      for (const [one, r] of laid) if (over(one, r) && !all.includes(one) && !e.contains(one)) return undefined
      all = all.filter((one) => page.includes(one) || getComputedStyle(one).display === 'contents' || over(one))
    } else if (e.getRootNode() === document) {
      const at = document.elementsFromPoint(x, y)
      const from = at.indexOf(e)
      if (from >= 0) {
        all = all.filter((one) => at.includes(one) || page.includes(one) || getComputedStyle(one).pointerEvents === 'none')
        for (const one of at.slice(from + 1)) {
          const s = getComputedStyle(one)
          if (all.includes(one)) { if (color(s.backgroundColor)[3] === 1) break } else if (s.backgroundImage !== 'none' || color(s.backgroundColor)[3] > 0 || one.matches('img, video, canvas, svg, iframe')) return undefined
        }
      } else if (at.length && getComputedStyle(e).pointerEvents !== 'none') return undefined // something covers it
    }
    for (const one of all) {
      const s = getComputedStyle(one)
      for (const side of ['::before', '::after']) { // laid under the text, it is its background
        const p = getComputedStyle(one, side)
        if (p.content !== 'none' && p.content !== 'normal' && ['absolute', 'fixed'].includes(p.position) && (p.backgroundImage !== 'none' || color(p.backgroundColor)[3] > 0)) return undefined
      }
      if (s.backgroundImage !== 'none' || s.filter !== 'none' || s.mixBlendMode !== 'normal' || s.backgroundClip === 'text') return undefined
      if (color(s.backgroundColor)[3] === 1 && s.opacity === '1') break
    }
    const layers = all.reverse().map((one) => { const s = getComputedStyle(one); return [color(s.backgroundColor), Number(s.opacity)] })
    const s = getComputedStyle(e)
    const ink = color(s.webkitTextFillColor || s.color)
    const paint = (i, behind, text) => {
      if (i === layers.length) return text ? mix(ink, behind, ink[3]) : behind
      const [back, opacity] = layers[i]
      return mix(paint(i + 1, mix(back, behind, back[3]), text), behind, opacity)
    }
    return [paint(0, canvas, true), paint(0, canvas, false)]
  }

  // ---- what an element is called here
  const tag = (e) => `<${e.localName}${[...e.attributes].filter((a) => a.name !== 'style').map((a) => ` ${a.name}${a.value ? `="${short(a.value, 40)}"` : ''}`).join('')}>`
  const path = (e) => {
    const out = []
    for (; e; e = e.parentElement) {
      if (e.id) { out.unshift(`#${CSS.escape(e.id)}`); break }
      const same = [...(e.parentElement?.children ?? [])].filter((one) => one.localName === e.localName)
      out.unshift(same.length > 1 ? `${e.localName}:nth-of-type(${same.indexOf(e) + 1})` : e.localName)
      if (e === document.body) break
    }
    return out.join(' > ')
  }

  const NAMED = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=link], [role=checkbox], [role=switch], [role=radio], [role=tab], [role=menuitem], [role=slider], [role=textbox], [role=combobox], [contenteditable=""], [contenteditable=true]'
  const REACHED = '[role=button], [role=link], [role=checkbox], [role=switch], [role=slider], [role=textbox], [role=combobox]'
  const MOVED = '[role=tab], [role=option], [role=radio], [role=treeitem], [role=gridcell], [role^=menuitem]' // the arrow keys go to them, as to what has tabindex="-1" in a toolbar
  // Not by tabIndex alone: that of an <a> is 0 in WebKit also when it leads nowhere.
  const reached = (e) => e.hasAttribute('tabindex') ? e.tabIndex >= 0 : e.isContentEditable || e.matches('a[href], area[href], button, input:not([type=hidden]), select, textarea, summary, iframe, audio[controls], video[controls]')
  const holds = (root) => [...root.querySelectorAll('*')].some((one) => reached(one) || (one.shadowRoot && holds(one.shadowRoot)))
  const off = (e) => chain(e).some((one) => one.matches(':disabled, [aria-disabled=true], [inert]'))

  // Not to be seen: clear, or made for screen readers alone.
  const gone = (e) => {
    const s = getComputedStyle(e)
    return s.opacity === '0' || (s.clip !== 'auto' && s.position === 'absolute') || /^inset\((50|100)%/.test(s.clipPath) || (s.overflowX !== 'visible' && s.display !== 'inline' && s.display !== 'contents' && (e.offsetWidth < 2 || e.offsetHeight < 2) && ![document.body, document.documentElement].includes(e))
  }

  /** The problems of the page as it is now: `{ rule, at, element, why, fix, more }`, `more` counting others of the kind. `except` is a CSS selector of what to leave out. */
  return async (except) => {
    // What is still fading in has other colors in a moment.
    const moving = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
    await Promise.race([Promise.allSettled(moving.map((a) => a.finished)), new Promise((done) => setTimeout(done, 1000))])
    const found = new Map()
    const tell = (rule, e, why, fix, kind = `${e.localName} ${e.getAttribute('class')}`) => {
      const key = `${rule} ${kind}`
      const old = found.get(key)
      if (old) old.more++
      else found.set(key, { rule, at: path(e), element: tag(e), text: e === document.documentElement ? undefined : short(clean(e.textContent), 40) || undefined, why, fix, more: 0 })
    }
    const ours = (e) => chain(e).some((one) => one.localName.startsWith('alloy-') || (except && one.matches(except)))
    const shown = every('*').filter((e) => !['html', 'head', 'body', 'option', 'optgroup'].includes(e.localName) && !e.closest('head') && visible(e) && !ours(e))
    const quiet = (e) => chain(e).some((one) => one.getAttribute('aria-hidden') === 'true')

    if (!document.documentElement.lang.trim()) tell('language', document.documentElement, 'the page does not say its language, so a screen reader may speak it as another', '<html lang="en">, or whichever it is')
    if (!document.title.trim()) tell('title', document.documentElement, 'the page has no title', '<title> in the head, or document.title')

    for (const e of shown) {
      if (e.matches('label[for]') && !e.control) tell('label', e, `it is for "${e.htmlFor}", and no field has that id`, `give the field id="${e.htmlFor}"`)
      if (quiet(e)) {
        if (reached(e) && !off(e)) tell('hidden', e, 'the Tab key comes to it, but aria-hidden keeps it from a screen reader', 'take aria-hidden away, or keep the keys out as well: `inert` in place of aria-hidden')
        continue
      }
      if (e.matches(NAMED) && !name(e)) {
        const field = e.matches(FIELDS)
        tell('name', e, 'it has no name: a screen reader says only what kind of control it is', field ? 'a <label> for it, or aria-label="what goes in"' : 'text in it, or aria-label="what it does" when it shows only an icon')
      }
      if ((e.matches('img') && !e.hasAttribute('alt') && !e.matches('[role=none], [role=presentation]') || e.matches('[role=img]')) && !name(e) && !up(e)?.closest('button, a[href]')) {
        tell('picture', e, 'nothing says what the picture shows', 'alt="what it shows" (aria-label on an svg), or alt="" when it is only decoration')
      }
      const pointed = getComputedStyle(e).cursor === 'pointer' && getComputedStyle(up(e) ?? e).cursor !== 'pointer' && !e.closest('label')
      if ((pointed || e.matches(REACHED)) && !off(e) && !e.matches(MOVED) && e.getAttribute('tabindex') !== '-1' && !chain(e).some(reached) && !holds(e) && !(e.shadowRoot && holds(e.shadowRoot))) {
        tell('keyboard', e, pointed ? 'it looks as if one can click it, but the Tab key does not come to it, and a screen reader does not say that it does something' : 'the Tab key does not come to it', e.localName === 'a' ? 'href="..", or a <button> when it leads nowhere' : 'a <button> in its place; CSS can make it look like anything')
      }
    }

    document.documentElement.append(bare)
    if (!bare.shadowRoot) bare.attachShadow({ mode: 'open' })
    try {
      const canvas = color((bare.style.background = 'Canvas', getComputedStyle(bare).backgroundColor))
      // What could lie behind a text and is not around it.
      const laid = new Map(shown.filter((e) => e.matches('img, video, canvas, svg, iframe') || color(getComputedStyle(e).backgroundColor)[3] > 0 || getComputedStyle(e).backgroundImage !== 'none').map((e) => [e, e.getBoundingClientRect()]))
      for (const e of shown) {
        const text = [...e.childNodes].find((n) => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.data))
        const typed = !text && e.matches('input, textarea') && e.value && !['checkbox', 'radio', 'range', 'color', 'file', 'image'].includes(e.type)
        if ((!text && !typed) || quiet(e) || off(e) || (e.localName === 'label' && e.control?.disabled) || plain(e)) continue
        const range = document.createRange()
        if (text) range.selectNodeContents(text)
        const box = text ? [...range.getClientRects()].find((r) => r.width > 1 && r.height > 1) : e.getBoundingClientRect()
        const own = e.getBoundingClientRect()
        const s = getComputedStyle(e)
        const size = parseFloat(s.fontSize)
        if (!box || box.right + scrollX < 0 || box.bottom + scrollY < 0 || size < 1 || chain(e).some(gone) || (s.display !== 'contents' && s.display !== 'inline' && (own.width < 2 || own.height < 2))) continue
        const colors = seen(e, box, canvas, laid)
        if (!colors) continue
        const [ink, back] = colors
        const least = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5
        const ratio = contrast(ink, back)
        if (ratio >= least - 0.005) continue
        const to = better(ink, back, least)
        tell('contrast', e, `its text is ${hex(ink)} on ${hex(back)}, a contrast of ${(Math.floor(ratio * 100) / 100).toFixed(2)}; it needs ${least} to be read`, to ? `a text color such as ${hex(to)}, or another background` : 'another background', `${hex(ink)} ${hex(back)} ${least}`)
      }
    } finally { bare.remove() }
    return [...found.values()]
  }
})
