import { detailOf, makeSnapshot } from './catalog.mjs'
import { failure, isId, listBots, listItems, localOrca, showItem } from './orca-local.mjs'

const selectionKey = 'board.bot'
const empty = () => makeSnapshot({ rows: [], projects: [], works: null, truncated: false })

export function register(orca, call = localOrca) {
  async function selection(signal) {
    const [bots, prior] = await Promise.all([listBots(call, signal), orca.storage.get(selectionKey)])
    const selected = bots.find(bot => bot.id === prior) || (bots.length === 1 ? bots[0] : null)
    return { bots, selected }
  }

  orca.panels.handle('board.select', async (input, { signal } = {}) => {
    if (!isId(input?.botId)) throw failure('请选择清单中的本机 Bot。', 'invalid_params')
    const bots = await listBots(call, signal)
    if (!bots.some(bot => bot.id === input.botId)) throw failure('该 Bot 已不可用。', 'conflict')
    await orca.storage.set(selectionKey, input.botId)
    return { selected: input.botId }
  })

  orca.panels.handle('board.snapshot', async (_, { signal } = {}) => {
    const { bots, selected } = await selection(signal)
    if (!selected) return { ...empty(), bots, selected }
    const [{ rows, truncated }, projects, works] = await Promise.all([
      listItems(call, selected.id, signal),
      orca.host.call('project.list').then(result => result.projects || []).catch(() => []),
      call(['bot', 'work', 'list', '--bot', selected.id], { signal }).then(result => result.items || []).catch(() => null),
    ])
    const snapshot = { ...makeSnapshot({ rows, truncated, projects, works }), bots, selected }
    if (Buffer.byteLength(JSON.stringify(snapshot), 'utf8') > 950_000) throw failure('事项视图超过 Orca 插件响应上限。', 'too_large')
    return snapshot
  })

  orca.panels.handle('board.detail', async (input, { signal } = {}) => {
    const { selected } = await selection(signal)
    if (!selected || input?.botId !== selected.id) throw failure('当前 Bot 已变化。请刷新看板。', 'conflict')
    const { item, events } = await showItem(call, input, signal)
    return detailOf(item, events)
  })
}

export default function activate(orca) {
  register(orca)
}
