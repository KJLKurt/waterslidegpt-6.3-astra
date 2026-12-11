import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => (f.parentPath + '/' + f.name).slice(5))
  .sort()
const template = await readFile('scripts/sw.template.js', 'utf8')
const hash = createHash('sha256').update(template)
for (const name of files) hash.update(name).update(await readFile('dist/' + name))
const version = hash.digest('hex').slice(0, 16)
await writeFile(
  'dist/sw.js',
  template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)),
)
console.log('Precached build', version, '(' + files.length + ' files)')
