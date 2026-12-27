import './style.css'
import { Game } from './game/Game'

// iOS home-screen apps can lay out one status bar short of the screen: size the page from the screen (--app-h). See the trovster-games skill.
if ((navigator as Navigator & { standalone?: boolean }).standalone) {
  const root = document.documentElement
  root.classList.add('standalone')
  const fit = () => {
    const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height), w = root.clientWidth
    root.style.setProperty('--app-h', w === short ? `${long}px` : w === long ? `${short}px` : '100%')
  }
  new ResizeObserver(fit).observe(root)
  addEventListener('load', fit)
}

const app = document.querySelector<HTMLDivElement>('#app')!, splash = document.getElementById('splash')
app.innerHTML = '<canvas aria-hidden="true"></canvas>'
try {
  const game = new Game(app.querySelector('canvas')!, app)
  // ?mode=night, rota or peak starts straight away. ?hour=3 starts at 01:00, and ?seed= picks the parcels and trucks.
  const query = new URLSearchParams(location.search), mode = (['night', 'rota', 'peak'] as const).find(m => m === query.get('mode')), hour = Number(query.get('hour')), seed = Number(query.get('seed'))
  if (mode || hour > 0) game.start(mode ?? 'night', seed || undefined, Math.min(7, Math.max(0, Math.floor(hour))))
  if (import.meta.env.DEV) Object.assign(window, { game })
  if (import.meta.hot) import.meta.hot.dispose(() => game.dispose())
  void document.fonts.ready.then(() => {
    const fill = document.getElementById('splash-fill')
    if (fill) Object.assign(fill.style, { transition: 'width .2s ease-out', width: '100%' })
    setTimeout(() => { splash?.classList.add('done'); setTimeout(() => splash?.remove(), 500) }, 250)
  })
} catch (error) {
  splash?.remove()
  app.innerHTML = '<div class="boot">Tiny Tarmac: Night Sort needs WebGL.<span>Turn on graphics acceleration and reload to play.</span></div>'
  console.error(error)
}

// Offline: sw.js (emitted by the build) precaches the whole game. Needs https or localhost.
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
