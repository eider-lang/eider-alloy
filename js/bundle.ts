// Run by the build (tool/bao.ei): puts the places of the source behind the bundled backend, for bao to name them in stacks. The source itself stays out.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'

const [from, to] = process.argv.slice(2) as [string, string]
const { version, sources, names, mappings } = JSON.parse(readFileSync(`${from}.map`, 'utf8'))
// They are below the directory of the script. In the program they are below that of the app, where this runs.
const own = (sources as string[]).map((s) => relative(process.cwd(), resolve(dirname(from), s)).replaceAll(sep, '/'))
const map = Buffer.from(JSON.stringify({ version, sources: own, names, mappings })).toString('base64')
// In the program a NUL ends it.
const code = readFileSync(from, 'utf8').replaceAll('\0', '\\x00').replace(/^\/\/# sourceMappingURL=.*$/gm, '')
// In one step: a running app reads it.
writeFileSync(`${to}.new`, `${code}\n//# sourceMappingURL=data:application/json;base64,${map}\n`)
renameSync(`${to}.new`, to)
