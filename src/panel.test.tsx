import { assert, mockHost, mount, test } from 'orca/testing'
import { sample } from './fixture'
import * as panel from './panel'

test('side panel filters projects and shows the original Item locator', async () => {
  const host = mockHost({ requests: {
    'board.snapshot': sample,
    'board.detail': input => {
      assert.equal(input.number, 19)
      assert.equal(input.botId, sample.selected?.id)
      return { state: 'needs_you', chatTitle: 'Atlas review', chatKind: 'branch', hasChat: true, question: '确认预览？', acceptance: '' }
    },
  } })
  const view = await mount(panel, { host })
  try {
    assert.equal(view.findAll({ type: 'ListItem' }).length, 2)
    await view.select({ label: '项目' }, 'project:Atlas')
    assert.equal(view.findAll({ type: 'ListItem' }).length, 1)
    await view.select({ label: '范围' }, 'review')
    await view.press({ label: '#19 核对移动端预览' })
    assert.ok(view.find({ text: 'Demo Bot · #19 · Atlas review' }))
    assert.ok(view.find({ text: '在 Orca Items 打开原卡，再点 Chat。' }))
    assert.deepEqual(view.errors, [])
    assert.deepEqual(view.refusals, [])
  } finally { await view.unmount() }
})
