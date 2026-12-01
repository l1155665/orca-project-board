import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeSnapshot } from './catalog.mjs'
import { filterItems } from './view-model.mjs'
import { register } from './worker.mjs'

const bot = { id: '10000000-0000-4000-8000-000000000001', name: 'Sample' }
const other = { id: '10000000-0000-4000-8000-000000000002', name: 'Another Bot' }
const remote = { id: '10000000-0000-4000-8000-000000000003', name: 'Paired', server: { name: 'Example' } }
const row = {
  uid: '10000000-0000-4000-8000-000000000019', number: 19, owner: { botId: bot.id }, status: 'in_progress',
  title: 'Review mobile preview', description: 'Project: Atlas\n\nExample item', updatedAt: 20,
  chat: { title: 'Review mobile preview', kind: 'branch', id: '10000000-0000-4000-8000-000000000099' },
}

test('project grouping retains empty projects and separates item state from real execution', () => {
  const snapshot = makeSnapshot({ rows: [row, { ...row, number: 190, status: 'cancelled' }], works: null, truncated: false,
    projects: [{ name: 'Atlas', hostId: 'local' }, { name: 'Studio', hostId: 'local' }, { name: 'Remote', hostId: 'ssh:example' }] })
  assert.deepEqual(snapshot.projects.map(project => project.label).sort(), ['Atlas', 'Studio', '未分项目'])
  assert.equal(snapshot.projects.find(project => project.label === 'Atlas').active, 1)
  assert.equal(snapshot.items[0].execution, '')
  assert.deepEqual(filterItems(snapshot.items, { scope: 'all', query: '＃19' }).map(item => item.number), [19])
  assert.equal(snapshot.workers, null)
})

test('read-only worker accepts only the selected local Bot and rechecks Item identity', async () => {
  const handlers = new Map()
  const calls = []
  let selection = null
  register({
    panels: { handle: (method, handler) => handlers.set(method, handler) },
    storage: { get: async () => selection, set: async (_, value) => { selection = value } },
    host: { call: async method => { assert.equal(method, 'project.list'); return { projects: [] } } },
  }, async args => {
    const operation = args.slice(0, args[1] === 'list' ? 2 : 3).join(' ')
    calls.push(operation)
    if (operation === 'bot list') return { bots: [bot, other, remote] }
    if (operation === 'bot item list') {
      assert.equal(args[4], bot.id)
      return { botId: bot.id, items: [row] }
    }
    if (operation === 'bot work list') return { items: [] }
    if (operation === 'bot item show') return { item: row, events: [] }
    assert.fail(`Unexpected operation ${operation}`)
  })
  let snapshot = await handlers.get('board.snapshot')()
  assert.equal(snapshot.selected, null)
  assert.deepEqual(snapshot.bots.map(item => item.id), [bot.id, other.id])
  await assert.rejects(handlers.get('board.select')({ botId: remote.id }), { code: 'conflict' })
  await handlers.get('board.select')({ botId: bot.id })
  snapshot = await handlers.get('board.snapshot')()
  assert.equal(snapshot.items[0].project, 'Atlas')
  const target = { id: row.uid, number: row.number, botId: bot.id }
  assert.equal((await handlers.get('board.detail')(target)).hasChat, true)
  await assert.rejects(handlers.get('board.detail')({ ...target, id: other.id }), { code: 'conflict' })
  await assert.rejects(handlers.get('board.detail')({ ...target, botId: other.id }), { code: 'conflict' })
  assert.ok(calls.every(operation => ['bot list', 'bot item list', 'bot item show', 'bot work list'].includes(operation)))
})
