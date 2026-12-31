/** A parcel with its top left corner at (x, y), and the shape that says which truck it wants. */
const parcel = (x: number, y: number, colour: string, shape: string) => `<g transform="translate(${x} ${y})"><rect width="70" height="64" rx="6" fill="${colour}"/><g fill="#fff" stroke-width="5">${shape}</g></g>`
/** The truck's load: one parcel for each of the three trucks. */
const LOAD = parcel(4, 54, '#2f8fe0', '<circle cx="35" cy="32" r="18"/>') + parcel(78, 54, '#f0a51f', '<path d="M18 15h34v34H18z"/>') + parcel(40, -10, '#3fae5a', '<path d="M35 11 56 48H14z"/>')
/** A new moon over the cab, on the icons only. */
const EXTRA = '<path fill="#ffe08a" stroke="#1d1e23" stroke-width="6" stroke-linejoin="round" d="M214-16a29 29 0 1 0 25 43a25 25 0 0 1-25-43z"/>'
const FONT = 'font-family="Barlow, sans-serif" font-weight="900" font-style="italic"'
/** The truck seen from the side, about 250 × 175, wheels on y = 175. The same one as on every Tiny Tarmac. */
const truck = (load: string) => `
  <g stroke="#1d1e23" stroke-width="7" stroke-linejoin="round">
    ${load}
    <path fill="#df3b30" d="M4 118h148V52q0-12 12-12h38q12 0 18 10l22 40q4 7 4 16v38H4z"/>
    <path fill="#9fd0d8" d="M174 58h24q7 0 10 6l14 26h-48z"/>
    <path fill="#fff" stroke-width="5" d="M234 108h12v16h-12z"/><path fill="none" stroke-width="5" d="M8 131h142"/>
    <circle cx="48" cy="148" r="24" fill="#2f3138"/><circle cx="196" cy="148" r="24" fill="#2f3138"/><circle cx="48" cy="148" r="8" fill="#f3ead6"/><circle cx="196" cy="148" r="8" fill="#f3ead6"/>
  </g>`
/** The app icons: the loaded truck, about 250 × 196, from y = -20: it stands where every Tiny Tarmac icon has it. */
export const ICON = truck(LOAD) + EXTRA
/** The Arcade badge, a joystick beside the truck, and the white border that goes behind it. The same on every Arcade game. */
const STICK = 'M832 126h118l18 74H814z'
const BADGE = `<g stroke="#1d1e23" stroke-width="7" stroke-linejoin="round"><path fill="#8f949c" d="M882 70h18v58h-18z"/><circle cx="891" cy="52" r="30" fill="#6fd3f2"/><path fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" d="M874 48q3-12 14-14"/><path fill="#7a4fd0" d="${STICK}"/></g>
    <text x="891" y="181" text-anchor="middle" ${FONT} font-size="42" fill="#fff" textLength="122" lengthAdjust="spacingAndGlyphs">ARCADE</text>`
/** The tagline, and again with a narrower outline: the wide one alone leaves see-through specks inside letters like o. */
const outlined = (text: string) => text + text.replace('stroke-width="14"', 'stroke-width="7"')
/** The title lockup: Tiny Tarmac's road-sign slabs and truck, with the Arcade badge and a plate for the game's name. */
export const LOGO = `<svg class="logo-art" viewBox="0 -20 1000 640" role="img" aria-label="Tiny Tarmac: Night Sort">
  <g transform="rotate(-3 500 300)">
    <g fill="#fff" stroke="#fff" stroke-width="34" stroke-linejoin="round"><path d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/><g transform="translate(560 27)"><path d="M2 40 30-12h70l54 50 50-2 46 66v60H4z"/></g><path d="${STICK}M882 70h18v58h-18z"/><circle cx="891" cy="52" r="30"/><path d="M130 414h772l-14 102H114z"/></g>
    <path fill="#26272d" d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/>
    <path fill="#34353d" d="M66 372h880l-8 52H18l4-24z"/>
    <g fill="#f3ead6"><path d="M66 387h70l-2 12H64zM186 387h70l-2 12h-70zM306 387h70l-2 12h-70zM426 387h70l-2 12h-70zM546 387h70l-2 12h-70zM666 387h70l-2 12h-70zM786 387h70l-2 12h-70z"/></g>
    <g ${FONT}>
      <text x="92" y="190" font-size="156" fill="#ffbe3d" textLength="372" lengthAdjust="spacingAndGlyphs">TINY</text>
      <text x="58" y="364" font-size="216" fill="#fff" textLength="872" lengthAdjust="spacingAndGlyphs">TARMAC</text>
    </g>
    <g transform="translate(562 26)">${truck(LOAD)}</g>
    ${BADGE}
    <path fill="#6fd3f2" stroke="#26272d" stroke-width="8" stroke-linejoin="round" d="M130 414h772l-14 102H114z"/>
    <text x="500" y="499" text-anchor="middle" ${FONT} font-size="96" fill="#26272d" textLength="700" lengthAdjust="spacingAndGlyphs">NIGHT SORT</text>
    ${outlined(`<text x="500" y="588" text-anchor="middle" ${FONT} font-size="42" fill="#fff" stroke="#26272d" stroke-width="14" stroke-linejoin="round" paint-order="stroke">Sort it out.</text>`)}
  </g></svg>`
