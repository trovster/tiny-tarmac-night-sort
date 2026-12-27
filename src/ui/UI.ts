import { CSS, icons, takesIcon, takesWords } from './icons'
import { LOGO } from './logo'
import { clockAt, FULL_TRUCKS, STREAK, STRIKES } from '../game/Night'
import type { Night } from '../game/Night'
import { loadBest, today } from '../game/Storage'
import type { Mode } from '../game/Storage'

export const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`
export interface Actions { start(mode: Mode): void; resume(): void; restart(): void; overtime(): void; menu(): void; pause(): void; mute(): void }
const MODES: { mode: Mode; name: string; about: string }[] = [
  { mode: 'night', name: 'Night shift', about: 'Match the colour. Arms close themselves' },
  { mode: 'rota', name: 'Tonight’s rota', about: 'Colour and shape. The same for everyone' },
  { mode: 'peak', name: 'Peak season', about: 'Colour and shape, on a faster belt' },
]
const starRow = (stars: boolean[]) => `<span class="stars" role="img" aria-label="${stars.filter(Boolean).length} of 3 stars">${stars.map(s => `<span class="${s ? 'on' : ''}">${icons.star}</span>`).join('')}</span>`
export const shareText = (n: Night, stars: boolean[], address: string) =>
  `Tiny Tarmac: Night Sort, ${new Date(today() + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}\n${pounds(n.score)} · ${n.overtime ? 'made it to sunrise 🌅' : `lights out at ${clockAt(n.time)} 💡`}\n${'🚚'.repeat(Math.min(20, n.full))} ${stars.map(s => s ? '⭐' : '☆').join('')}\n${address}`

export class UI {
  readonly root = document.createElement('div')
  readonly field: HTMLElement
  private $ = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!
  private seen: Record<string, string> = {}
  private boards: HTMLElement[]
  private toastTimer = 0
  constructor(parent: HTMLElement, actions: Actions) {
    this.root.className = 'ui'
    this.root.innerHTML = `
      <div class="field" aria-label="The depot. 1, 2 and 3 open and close the arms."></div>
      <div class="boards">${[1, 2, 3].map(n => `<div class="board none"><kbd>${n}</kbd><span class="what"></span><span class="where"></span><span class="count"></span><span class="left"><i></i></span></div>`).join('')}<div class="nomatch">No match</div><div class="pops" aria-hidden="true"></div></div>
      <div class="flash"></div>
      <section class="title" aria-label="Title screen">
        <h1 class="lockup">${LOGO}</h1>
        <div class="modes">${MODES.map(m => `<button class="mode ${m.mode}"><b>${m.name}</b><small>${m.about}</small><i></i></button>`).join('')}</div>
        <p class="keys"><span><kbd>1 2 3</kbd> Open and close the arms</span><span><kbd>Space</kbd> Close them all</span></p>
      </section>
      <section class="hud" aria-label="Score">
        <div class="score"><div class="card total"><b>£0</b><span class="streak"></span></div>
        <div class="card shift"><span class="clock"></span><span class="lamps" role="img">${'<i></i>'.repeat(STRIKES)}</span></div></div>
        <div class="toast" role="status" aria-live="polite"></div>
        <div class="hint" role="status"></div>
      </section>
      <nav class="tools" aria-label="Game controls"><button class="mute"></button><button class="pause" aria-label="Pause">${icons.pause}</button></nav>
      <section class="sheet paused" aria-label="Paused" hidden><div>
        <h2>Cocoa break</h2>
        <button class="big resume">${icons.play} Carry on</button>
        <button class="big plain restart">${icons.reset} Start again</button>
        <button class="link menu">Clock off</button>
      </div></section>
      <section class="sheet results" aria-label="Results" hidden><div>
        <h2></h2>
        <p class="sum"></p>
        <ol class="won"></ol>
        <dl></dl>
        <button class="big overtime">${icons.play} Overtime</button>
        <button class="big share">${icons.share} <span>Share</span></button>
        <button class="big plain again">${icons.reset} Again</button>
        <button class="link menu">Clock off</button>
      </div></section>`
    parent.append(this.root)
    this.field = this.$('.field'); this.boards = [...this.root.querySelectorAll<HTMLElement>('.board')]
    const on = (s: string, f: () => void) => this.root.querySelectorAll(s).forEach(el => el.addEventListener('click', f))
    on('.resume', actions.resume); on('.restart, .again', actions.restart); on('.overtime', actions.overtime); on('.menu', actions.menu); on('.pause', actions.pause); on('.mute', actions.mute)
    MODES.forEach(m => on(`.mode.${m.mode}`, () => actions.start(m.mode)))
    const touch = () => document.body.classList.add('touch')
    if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).get('touch') === '1') touch()
    addEventListener('touchstart', touch, { once: true, passive: true })
    this.root.addEventListener('contextmenu', e => e.preventDefault())
  }
  private screen(name: 'title' | 'playing' | 'paused' | 'results') {
    document.body.dataset.screen = name
    this.$('.paused').hidden = name !== 'paused'; this.$('.results').hidden = name !== 'results'
    this.$('.title').inert = name !== 'title'; this.$('.hud').inert = name !== 'playing'
  }
  /** Room to leave round the depot, in pixels: top, right, bottom and left. */
  get room() {
    const w = this.root.clientWidth, h = this.root.clientHeight, tall = h > w, box = (s: string) => this.$(s).getBoundingClientRect()
    if (document.body.dataset.screen === 'title') return tall ? [box('.lockup').bottom - h * 0.02, 8, h - box('.modes').top, 8] : [h * 0.05, -w * 0.04, h * 0.06, w * 0.36]
    return tall ? [box('.score').bottom + 4, 0, 8, 0] : [6, 6, 8, 6]
  }
  title() {
    this.screen('title')
    for (const { mode } of MODES) { const best = loadBest(mode); this.$(`.mode.${mode} i`).innerHTML = best ? `${pounds(best.total)} ${starRow(best.stars)}` : '' }
  }
  play() { this.screen('playing'); this.toast(''); this.$('.pops').innerHTML = ''; this.blur() }
  resume() { this.screen('playing'); this.blur() }
  private blur() { if (document.activeElement instanceof HTMLElement) document.activeElement.blur() }
  pause() { this.screen('paused'); this.$('.resume').focus({ preventScroll: true }) }
  results(n: Night, mode: Mode, stars: boolean[], best: number, record: boolean, onStar: (i: number) => void) {
    this.screen('results'); this.hint('')
    const el = this.$('.results'), alive = n.phase !== 'over'
    el.querySelector('h2')!.textContent = record ? 'New best!' : alive ? 'Sunrise!' : 'Lights out'
    el.querySelector('.sum')!.textContent = pounds(n.score)
    el.querySelector('.won')!.innerHTML = ['Made it to sunrise', `${FULL_TRUCKS} full trucks`, 'Not a lamp lost'].map((t, i) => `<li class="${stars[i] ? 'on' : ''}" style="--i:${i}"><i>${icons.star}</i>${t}</li>`).join('')
    el.querySelector('dl')!.innerHTML = [
      ...(alive ? [] : [['Lights out at', clockAt(n.time)]]), ['Full trucks', `${n.full} of ${n.sent}`], ['Sorted', n.right], ['Best run', n.best], ...(best > n.score ? [['Best', pounds(best)]] : []),
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    this.$('.overtime').hidden = !alive; this.$('.again').classList.toggle('plain', alive)
    const share = this.$<HTMLButtonElement>('.share')
    share.hidden = mode !== 'rota'; share.querySelector('span')!.textContent = 'Share'
    share.onclick = async () => {
      const text = shareText(n, stars, location.origin + location.pathname)
      try {
        if (navigator.share && document.body.classList.contains('touch')) await navigator.share({ text })
        else { await navigator.clipboard.writeText(text); share.querySelector('span')!.textContent = 'Copied' }
      } catch { /* they changed their mind */ }
    }
    stars.forEach((s, i) => { if (s) setTimeout(() => { if (document.body.dataset.screen === 'results') onStar(i) }, 350 + i * 260) })
    this.$(alive ? '.overtime' : '.again').focus({ preventScroll: true })
  }
  muted(on: boolean) { const b = this.$('.mute'); b.innerHTML = on ? icons.muted : icons.sound; b.setAttribute('aria-label', on ? 'Unmute' : 'Mute') }
  toast(text: string, warn = false) {
    const el = this.$('.toast')
    clearTimeout(this.toastTimer)
    el.className = 'toast'; void el.offsetWidth
    el.textContent = text; if (!text) return
    el.classList.add('show'); el.classList.toggle('warn', warn)
    this.toastTimer = window.setTimeout(() => el.classList.remove('show'), 2200)
  }
  /** Stays until it is done, or there is another. */
  hint(text: string) { this.set('.hint', text) }
  /** Something going up from the depot, `x` and `y` in pixels. */
  pop(text: string, x: number, y: number, kind = '') {
    const el = document.createElement('div')
    el.className = `pop ${kind}`; el.textContent = text; el.style.left = `${x}px`; el.style.top = `${y}px`
    el.addEventListener('animationend', () => el.remove()); this.$('.pops').append(el)
  }
  flash() { const el = this.$('.flash'); el.className = 'flash'; void el.offsetWidth; el.classList.add('on') }
  private set(s: string, text: string) { if (this.seen[s] !== text) this.$(s).textContent = this.seen[s] = text }
  /** Puts the boards in the scene. `scale` suits the size it is drawn at. */
  place(spots: [number, number][], chute: [number, number], scale: number, sideways: boolean) {
    const w = this.root.clientWidth
    this.boards.forEach((el, i) => {
      el.style.fontSize = `${scale}px`; const half = el.offsetWidth / 2 + 4
      el.style.left = `${Math.min(w - half, Math.max(half, spots[i][0] + (sideways ? 0 : half - 4)))}px`; el.style.top = `${Math.max(el.offsetHeight / 2 + 4, spots[i][1])}px`
    })
    const el = this.$('.nomatch'); el.style.fontSize = `${scale}px`; el.style.left = `${Math.min(w - el.offsetWidth / 2 - 4, chute[0] + (sideways ? 0 : el.offsetWidth / 2))}px`; el.style.top = `${chute[1]}px`
  }
  /** Called every frame; only touches the page when something has changed. */
  update(n: Night) {
    this.set('.total b', pounds(n.score)); this.set('.streak', n.streak > 1 ? `×${n.streak}` : n.run ? '•'.repeat(Math.ceil(n.run % STREAK / 2)) : '')
    this.set('.clock', clockAt(n.time))
    const lamps = `${n.strikes}`
    if (this.seen.lamps !== lamps) {
      const el = this.$('.lamps'); this.seen.lamps = lamps; el.setAttribute('aria-label', `${STRIKES - n.strikes} of ${STRIKES} lamps lit`)
      ;[...el.children].forEach((l, i) => { const out = i >= STRIKES - n.strikes; l.classList.toggle('new', out && !l.classList.contains('out')); l.classList.toggle('out', out) })
    }
    n.bays.forEach((b, i) => {
      const el = this.boards[i], t = b.truck, here = !!t && b.state !== 'out', key = `${i}`, q = (s: string) => el.querySelector<HTMLElement>(s)!
      const state = here ? `${JSON.stringify(t.takes)}${t.district}${t.loaded.length}/${t.capacity}${b.wanted}${n.dark}${b.state}` : 'none'
      if (this.seen[key] !== state) {
        this.seen[key] = state
        el.classList.toggle('none', !here); el.classList.toggle('open', b.wanted); el.classList.toggle('dark', n.dark)
        if (here) {
          el.style.setProperty('--c', CSS[t.takes.colour])
          const takes = JSON.stringify(t.takes)
          if (el.dataset.takes !== takes) { el.dataset.takes = takes; q('.what').innerHTML = takesIcon(t.takes) }
          q('.where').textContent = t.district; q('.count').innerHTML = `${t.loaded.length}/${t.capacity}<small>${clockAt(t.leaves)}</small>`
          el.setAttribute('aria-label', `Bay ${i + 1}, ${t.district}: ${takesWords(t.takes)}, ${t.loaded.length} of ${t.capacity}`)
        }
      }
      if (here) {
        const left = Math.max(0, t.leaves - n.time), share = (left / (t.leaves - t.arrived)).toFixed(2)
        if (this.seen[key + 'left'] !== share) { this.seen[key + 'left'] = share; el.style.setProperty('--left', share); el.classList.toggle('late', left < 9) }
      }
    })
  }
}
