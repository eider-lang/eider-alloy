// js/helpers/command.ts by itself: errors, and calls that overlap. Run by scripts/templates.sh.
import assert from 'node:assert/strict'
import { runner } from '../../js/helpers/command.ts'

let state = { pending: false }
const waiting = []
const run = runner(
  (name) => new Promise((resolve, reject) => waiting.push({ name, resolve, reject })),
  (change) => { state = { ...state, ...change } },
)

const one = run('one')
assert.deepEqual(state, { pending: true, error: undefined })
const two = run('two')
waiting[1].resolve(2)
await two
assert.deepEqual(state, { pending: false, error: undefined, data: 2 })
waiting[0].reject(new Error('late'))
await one // an earlier call that ends later changes nothing
assert.deepEqual(state, { pending: false, error: undefined, data: 2 })

const three = run('three')
waiting[2].reject('no')
await three
assert.equal(state.error.message, 'no')
assert.equal(state.data, 2)
run('four')
assert.equal(state.error, undefined)
console.log('ok   command.ts')
