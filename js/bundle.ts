// Run by the build (tool/bao.ei): puts the places of the source before the bundled backend, for js/backend.ts to name them in stacks.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'

const [from, to] = process.argv.slice(2) as [string, string]
const { sources, mappings } = JSON.parse(readFileSync(`${from}.map`, 'utf8'))
const map = JSON.stringify({ sources, mappings })
// In the program a NUL ends it.
const code = readFileSync(from, 'utf8').replaceAll('\0', '\\x00')
// In one step: a running app reads it.
writeFileSync(`${to}.new`, `globalThis.__alloy_map=${map};${code}`)
renameSync(`${to}.new`, to)
