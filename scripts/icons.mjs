import sharp from 'sharp'
const svg = `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<linearGradient id="b" x2="0" y2="1"><stop stop-color="#0ce5ff"/><stop offset="1" stop-color="#0956d2"/></linearGradient>
<linearGradient id="d" x2="0" y2="1"><stop stop-color="#fffa70"/><stop offset=".52" stop-color="#ffdb00"/><stop offset="1" stop-color="#ff9503"/></linearGradient>
</defs>
<rect width="512" height="512" fill="url(#b)"/>
<g transform="rotate(-12 256 256)" stroke="#003674" stroke-width="13" stroke-linejoin="round">
<path fill="#fff" d="M89 256Q8 143 54 151Q75 144 89 193Q101 140 112 196L432 223Q502 162 481 236L420 331L254 414L69 378L14 311Q11 270 89 307Z"/>
<path fill="url(#d)" d="M164 265C99 206 120 76 250 78Q376 86 339 241Q392 272 421 219Q449 384 253 399Q106 389 95 319Q84 263 164 265Z"/>
<ellipse fill="#12243d" stroke="none" cx="246" cy="181" rx="23" ry="31"/>
<circle fill="#fff" stroke="none" cx="252" cy="170" r="9"/>
<path fill="#ff6900" d="M180 202Q143 194 125 210Q94 218 75 199Q48 200 73 226Q104 268 160 258L210 226Z"/>
<path fill="#ffbc05" stroke="#ed8805" stroke-width="8" d="M240 321Q228 255 297 269Q330 283 366 271Q336 363 240 321Z"/>
</g>
<path d="M351 86Q385 86 385 43Q387 85 419 86Q387 90 385 129Q382 91 351 86" fill="white"/>
</svg>`
for (const [name, size, scale] of [
  ['icon-192', 192, 1],
  ['icon-512', 512, 1],
  ['maskable', 512, 0.8],
]) {
  const file = svg
    .replace('viewBox="0 0 512 512"', scale === 1 ? 'viewBox="0 0 512 512"' : 'viewBox="-64 -64 640 640"')
    .replace('<rect width="512" height="512"', '<rect x="-64" y="-64" width="640" height="640"')
  await sharp(Buffer.from(file))
    .resize(size, size)
    .png()
    .toFile('public/' + name + '.png')
}
