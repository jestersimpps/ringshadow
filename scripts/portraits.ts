import { execFileSync } from 'node:child_process'
import { spritePortraits } from '@ui/portraits'

const files = [...spritePortraits('public/').values()]
execFileSync('magick', ['montage', ...files, '-background', '#2a2431', '-tile', '7x', '-geometry', '176x176+0+0', process.argv[2] ?? 'portraits.png'])
