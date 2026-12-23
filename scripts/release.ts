import { cpSync } from 'node:fs'
import { sep } from 'node:path'
import { MATCH_SHEETS } from '@render/flat/atlas'

const SPRITES = ['public', 'art', 'sprites', ''].join(sep)
const sheet = new RegExp(`^(${MATCH_SHEETS.join('|')})(_\\d+)?\\.(json|page)$`)

cpSync('public', 'dist-site', {
  recursive: true,
  filter: (path: string): boolean => !path.startsWith(SPRITES) || sheet.test(path.slice(SPRITES.length)),
})
