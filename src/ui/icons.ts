import { PauseIcon, PlayIcon, RefreshIcon, VolumeHighIcon, VolumeMute02Icon, Share01Icon } from '@hugeicons/core-free-icons'

type Icon = readonly (readonly [string, { readonly [key: string]: string | number }])[]
/** Hugeicons are `[tag, attributes][]` trees: render one to an inline SVG string that inherits `currentColor` and the font size. */
const svg = (icon: Icon) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" aria-hidden="true" focusable="false">${icon
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${v}"`).join(' ')}/>`)
    .join('')}</svg>`

export const icons = {
  pause: svg(PauseIcon), play: svg(PlayIcon), sound: svg(VolumeHighIcon), muted: svg(VolumeMute02Icon), reset: svg(RefreshIcon), share: svg(Share01Icon),
  star: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m12 2.8 2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.5l-5.8 3.1 1.1-6.4-4.7-4.6 6.5-.9z"/></svg>',
}
/** The four shapes, on a 24-unit square. */
const SHAPES = ['<circle cx="12" cy="12" r="9.5"/>', '<path d="M3.500 3.500h17v17h-17z"/>', '<path d="M12 2.500 22 20.500H2z"/>', '<path d="m12 1.500 3.200 6.800 7.400 1-5.400 5.200 1.300 7.400L12 18.300l-6.500 3.600 1.300-7.400L1.400 9.300l7.400-1z"/>']
/** Each colour's tape: plain, striped, dotted and checked. */
const TAPE = ['<path d="M0 10h24v4H0z"/>', '<path d="M3 0h3v24H3zM10.500 0h3v24h-3zM18 0h3v24h-3z"/>', [5, 12, 19].map(x => [5, 12, 19].map(y => `<circle cx="${x}" cy="${y}" r="2"/>`).join('')).join(''), '<path d="M0 0h6v6H0zM12 0h6v6h-6zM6 6h6v6H6zM18 6h6v6h-6zM0 12h6v6H0zM12 12h6v6h-6zM6 18h6v6H6zM18 18h6v6h-6z"/>']
const NAMES = ['circles', 'squares', 'triangles', 'stars']
export const COLOUR_NAMES = ['Blue', 'Amber', 'Green', 'Pink'], CSS = ['#2f8fe0', '#f0a51f', '#3fae5a', '#e0508f']
/** What a truck takes, as a picture and in words. */
export const takesIcon = ({ colour, shapes }: { colour?: number; shapes?: number[] }) => (shapes ?? [-1]).map(s => `<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">${
  s < 0 ? `<g><rect width="24" height="24" rx="2" fill="${CSS[colour!]}"/><g fill="#000" fill-opacity=".4">${TAPE[colour!]}</g></g>` : `<g fill="${colour === undefined ? '#fff6e4' : CSS[colour]}">${SHAPES[s]}</g>`}</svg>`).join('')
export const takesWords = ({ colour, shapes }: { colour?: number; shapes?: number[] }) => {
  const words = !shapes ? `${COLOUR_NAMES[colour!]} parcels` : `${colour === undefined ? '' : COLOUR_NAMES[colour] + ' '}${shapes.map(s => NAMES[s]).join(' and ')}${colour === undefined ? ' of any colour' : ''}`
  return words[0].toUpperCase() + words.slice(1)
}
