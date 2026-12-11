const icons = {
  sound: '<path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  muted: '<path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor"/><path d="m17 10 5 5m0-5-5 5"/>',
  settings:
    '<path fill="currentColor" stroke-width=".8" fill-rule="evenodd" d="M10 1h4l.8 3 2 .8 2.7-1.4 2.4 3.3-1.9 2.4.5 2.2 2.5 1.8-1.2 3.9-3.1-.1-1.5 1.7.2 3-3.9 1.3-1.8-2.6-2.2-.3-2.4 1.8-3.2-2.5 1.3-2.8-.8-2L1 14v-4l3-.9 1-2-1.3-2.6 3.1-2.4 2.4 1.8ZM16.4 12a4.4 4.4 0 1 0-8.8 0 4.4 4.4 0 1 0 8.8 0"/>',
  shirt:
    '<path d="m8 3-6 4 2.5 5L7 11v10h10V11l2.5 1L22 7l-6-4q-4 5-8 0Z" fill="#10b9fe"/><path d="M9 15h6" stroke="white"/>',
  play: '<path d="M5 4Q5 1 8 3L21 11Q23 12 21 13L8 21Q5 23 5 20Z" fill="currentColor"/>',
  pause: '<path stroke-width="5" d="M7.5 5v14m9-14v14"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 0v3m7 2 2-2m-9 9 3-4"/>',
  trophy:
    '<g stroke="#ffae17" fill="#ffdf30" stroke-width="1.4"><path d="M6 5H1q1 8 8 8M18 5h5q-1 8-8 8"/><path d="M5 2h14q0 11-6 13v3l5 2v2H6v-2l5-2v-3Q5 13 5 2Z"/></g><path stroke="white" stroke-width="1.7" d="M8 5q0 3 1 4"/>',
  close: '<path stroke-width="4" d="M5 5l14 14M5 19 19 5"/>',
  flag: '<path d="M4 3v19"/><path d="M5 4q4-3 8-1t8 0v11q-4 2-8 0t-8 1Z" fill="currentColor"/>',
  buoy: '<circle cx="12" cy="12" r="8.6" stroke="#043876" stroke-width="6.5"/><circle cx="12" cy="12" r="8.6" stroke="white" stroke-width="4"/><circle cx="12" cy="12" r="8.6" stroke="#ff5234" stroke-width="4.5" stroke-dasharray="6.75" stroke-linecap="butt" transform="rotate(23 12 12)"/>',
  left: '<path stroke-width="4" d="m15.5 5-7 7 7 7"/>',
  right: '<path stroke-width="4" d="m8.5 5 7 7-7 7"/>',
  up: '<path stroke-width="4.5" d="m4 12 8-8 8 8M12 5v15"/>',
  retry: '<path d="M4 10a8 8 0 1 1 .7 7M3.5 4v7h7" stroke-width="3.3"/>',
  home: '<path d="M2 11 12 2l10 9h-3v10h-5v-7h-4v7H5V11Z" fill="currentColor"/>',
}
export const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`
export function artwork() {
  for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon)
  // Lettering is real vector text with separate bevels, extrusion and spray.
  const line = (value, x, y, size, width, fill, shade) => {
    const word = (offset, color, stroke = 0) =>
      `<text x="${x}" y="${y + offset}" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="${color}" stroke="${color}" stroke-width="${stroke}">${value}</text>`
    return (
      word(15, '#00265e', 24) +
      word(6, '#00347b', 27) +
      word(0, '#013678', 23) +
      word(8, shade, 5) +
      word(0, fill, 3)
    )
  }
  const star = (x, y, k) =>
    `<path transform="translate(${x} ${y}) scale(${k})" fill="#fff" d="M0-21 Q3-2 17 0 Q3 2 0 21 Q-2 2 -17 0Q-3-2 0-21"/>`
  const splash = `<path d="M97 273C80 236 5 240 17 214C29 192 69 231 64 211C55 185 0 163 20 143C42 124 61 182 71 181Q79 180 73 147Q123 187 128 228Z"/><ellipse cx="18" cy="115" rx="9" ry="15" transform="rotate(-38 18 115)"/><circle cx="8" cy="188" r="7"/>`
  document.querySelector('#logo').innerHTML =
    `<svg viewBox="-6 0 625 365" role="img" aria-label="Splash Dash">
   <defs>
    <linearGradient id="ice" x2="0" y2="1"><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#adf6ff"/></linearGradient>
    <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fff986"/><stop offset=".31" stop-color="#ffed23"/><stop offset="1" stop-color="#ffad09"/></linearGradient>
    <linearGradient id="wave" x2="0" y2="1"><stop stop-color="#75ffff"/><stop offset="1" stop-color="#058bff"/></linearGradient>
   </defs>
   <g transform="rotate(-7 300 175)">
    <g fill="url(#wave)" stroke="white" stroke-width="5" stroke-linejoin="round">${splash}<g transform="translate(610 0) scale(-1 1)">${splash}</g>
    <path d="M93 280 Q155 354 349 338 Q485 333 565 249 Q470 307 345 296 Z"/></g>
    <g stroke-linejoin="round" transform="translate(35 0) skewX(-10)">
      ${line('SPLASH', 19, 160, 161, 539, 'url(#ice)', '#16b8fb')}
      ${line('DASH', 68, 298, 193, 478, 'url(#sun)', '#f3600c')}
    </g>
    ${star(120, 52, 1.4)}${star(146, 30, 0.5)}${star(492, 168, 1.24)}${star(99, 269, 0.85)}${star(538, 271, 0.86)}
   </g></svg>`
}
