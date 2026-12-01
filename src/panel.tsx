import { atom, Badge, Button, Callout, Heading, List, ListItem, plugin, read, RelativeTime, Row, Select, set, Stack, Text, type PanelContext } from 'orca'
import type { BoardItem, BoardSnapshot } from './protocol'

const snapshot = atom<BoardSnapshot | null>(null)
const project = atom('')
const scope = atom('active')
const busy = atom(false)
const error = atom('')
const selectedItem = atom<BoardItem | null>(null)
const locator = atom<string[] | null>(null)
const stateLabels: Record<string, string> = { planned: '待办', in_progress: '进行中', waiting: '等待', needs_you: '待你处理', done: '已完成', canceled: '已取消' }
const allProjects = 'all-projects'

async function refresh(botId?: string, signal?: AbortSignal) {
  if (read(busy)) return
  set(busy, true)
  set(error, '')
  set(selectedItem, null)
  try {
    if (botId) await plugin.request('board.select', { botId }, { signal })
    const next = await plugin.request('board.snapshot', undefined, { signal, timeoutMs: 60_000 })
    if (botId || !next.projects.some(row => row.label === read(project))) set(project, '')
    set(snapshot, next)
  } catch (cause) {
    if (!signal?.aborted) set(error, cause instanceof Error ? cause.message : '未能读取本机 Orca。')
  } finally {
    set(busy, false)
  }
}

export function setup(ctx: PanelContext) {
  void refresh(undefined, ctx.signal)
}

async function showItem(item: BoardItem) {
  const bot = read(snapshot)?.selected
  if (!bot) return
  set(error, '')
  set(locator, null)
  set(selectedItem, item)
  try {
    const detail = await plugin.request('board.detail', { botId: bot.id, id: item.id, number: item.number }, { timeoutMs: 25_000 })
    if (read(selectedItem)?.id !== item.id) return
    set(locator, [
      [bot.name, `#${item.number}`, detail.chatTitle].filter(Boolean).join(' · '),
      detail.hasChat ? '在 Orca Items 打开原卡，再点 Chat。' : '暂未找到可确认的原会话。',
      detail.question || detail.acceptance,
    ].filter(Boolean))
  } catch (cause) {
    if (read(selectedItem)?.id !== item.id) return
    set(selectedItem, null)
    set(error, cause instanceof Error ? cause.message : '事项暂不可读。')
  }
}

export default function Panel() {
  const value = read(snapshot)
  const filteringProject = read(project)
  const reviewOnly = read(scope) === 'review'
  const item = read(selectedItem)
  const detail = read(locator)
  const message = read(error)
  const rows = value?.items.filter(row => (!filteringProject || row.project === filteringProject) &&
    (reviewOnly ? row.state === 'needs_you' : !['done', 'canceled'].includes(row.state))) || []
  return (
    <Stack gap="sm">
      <Row gap="sm" justify="between" wrap>
        <Heading level={2}>项目看板</Heading>
        <Button icon="refresh" variant="ghost" disabled={read(busy)} onPress={() => refresh()}>刷新</Button>
      </Row>
      {message && <Callout tone="warning" title="读取未完成">{message}</Callout>}
      {value && value.bots.length > 0 && <Select label="事项来源" placeholder="选择本机 Bot"
        value={value.selected?.id ?? ''} options={value.bots.map(bot => ({ value: bot.id, label: bot.name }))}
        disabled={read(busy)} onChange={botId => { void refresh(botId) }} />}
      {value?.selected ? <Stack gap="sm">
        <Row gap="sm" wrap>
          <Badge>{value.active} 活跃</Badge><Badge tone="warning">{value.review} 待你处理</Badge>
          <Badge>{value.workers === null ? '执行状态未知' : `${value.workers} Worker 在跑`}</Badge>
        </Row>
        <Select label="项目" value={filteringProject ? `project:${filteringProject}` : allProjects}
          options={[{ value: allProjects, label: '全部项目' }, ...value.projects.map(row => ({
            value: `project:${row.label}`, label: `${row.label} · ${row.active} 活跃`,
          }))]}
          onChange={name => { set(project, name === allProjects ? '' : name.slice('project:'.length)); set(selectedItem, null) }} />
        <Select label="范围" value={read(scope)} options={[{ value: 'active', label: '活跃事项' }, { value: 'review', label: '仅待你处理' }]}
          onChange={name => { set(scope, name); set(selectedItem, null) }} />
        <Text muted size="xs">{rows.length > 8 ? `显示前 8 / ${rows.length} 条` : `${rows.length} 条`} · <RelativeTime at={value.checkedAt} /></Text>
        {value.truncated && <Text tone="warning">已达读取上限，仅显示最近一批。</Text>}
        {item ? <Stack gap="sm">
          <Button variant="ghost" onPress={() => { set(selectedItem, null) }}>返回事项</Button>
          <Heading level={3}>#{item.number} {item.title}</Heading>
          {detail ? detail.map((line, index) => <Text key={index}>{line}</Text>) : <Text muted>正在读取原事项…</Text>}
        </Stack> : rows.length ? <List label="近期事项">
          {rows.slice(0, 8).map(row => <ListItem key={row.id} title={`#${row.number} ${row.title}`}
            description={`${stateLabels[row.state] || '未确认'} · ${row.project}`}
            onPress={() => showItem(row)} />)}
        </List> : <Text muted>这个范围暂无事项。</Text>}
        <Text muted size="xs">完整看板：在 Orca 标签栏「+」选「项目看板」。</Text>
      </Stack> : <Text muted>{read(busy) ? '正在读取本机 Orca…' : value?.bots.length ? '选择 Bot 查看它的事项。' : '未读到本机 Bot。'}</Text>}
    </Stack>
  )
}
