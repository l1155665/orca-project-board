import { activeStates, closedStates, executionLabels, filterItems, priorities, states, timestamp } from './view-model.mjs'

const byId = id => document.getElementById(id)
const frame = globalThis.orca
const results = byId('results')
const drawer = byId('detail')
const settingsKey = 'project-board:filters'
const eventNames = { made: '创建', edited: '编辑', status: '状态变更', commented: '留言', linked: '关联', question: '提出问题' }
const ui = { snapshot: null, project: '', view: matchMedia('(max-width: 700px)').matches ? 'list' : 'board', detail: null, busy: false }

function el(tag, value, className) {
  const node = document.createElement(tag)
  if (value != null) node.textContent = value
  if (className) node.className = className
  return node
}

function button(label, className, onClick) {
  const node = el('button', label, className)
  node.type = 'button'
  node.addEventListener('click', onClick)
  return node
}

function pill(state) {
  const node = el('span', states[state] || states.unknown, 'pill')
  node.dataset.state = state
  return node
}

function card(item, className) {
  const node = button(null, className, () => showDetail(item))
  node.dataset.itemNumber = String(item.number)
  const number = el('span', [`#${item.number}`, item.reference].filter(Boolean).join(' · '), 'mini tabular')
  const markers = el('span', null, 'chips')
  for (const value of [priorities[item.priority], item.due, ...item.tags.slice(0, 2)]) {
    if (value) markers.append(el('span', value, 'mini'))
  }
  if (item.execution) markers.append(el('span', executionLabels[item.execution] || '有执行记录', 'pill'))
  const context = el('span', ui.project ? '' : item.project, className === 'card' ? 'mini' : 'mini row-context')
  node.append(number, el('span', item.title, 'title'), context, markers)
  return node
}

function lanes(items, scope, filter) {
  const columns = el('div', null, 'lanes')
  const visible = scope === 'history' ? closedStates : scope === 'review' ? ['needs_you'] :
    scope === 'all' ? [...activeStates, ...closedStates] : activeStates
  for (const state of visible) {
    if (filter && state !== filter) continue
    const inState = items.filter(item => item.state === state)
    if (state === 'unknown' && !inState.length && filter !== state) continue
    const lane = el('section', null, 'lane')
    const heading = el('header', null, 'lane-head')
    heading.append(el('h2', states[state]), el('span', inState.length, 'mini tabular'))
    const body = el('div', null, 'lane-body')
    body.append(...(inState.length ? inState.map(item => card(item, 'card')) : [el('p', '暂无事项', 'empty')]))
    lane.append(heading, body)
    columns.append(lane)
  }
  return columns
}

function list(items) {
  const wrap = el('div', null, 'table-wrap')
  const table = el('table')
  const head = table.createTHead().insertRow()
  for (const [key, label] of [['title', '事项'], ['project', '项目'], ['status', '状态'], ['updated', '更新时间']]) {
    const th = el('th', label)
    th.scope = 'col'
    th.dataset.column = key
    head.append(th)
  }
  const rows = table.createTBody()
  for (const item of items) {
    const row = rows.insertRow()
    row.insertCell().append(card(item, 'row-title'))
    const project = row.insertCell()
    project.dataset.column = 'project'
    project.textContent = item.project
    const status = row.insertCell()
    status.dataset.column = 'status'
    status.append(pill(item.state))
    const updated = row.insertCell()
    updated.dataset.column = 'updated'
    updated.textContent = timestamp(item.updatedAt)
  }
  wrap.append(table)
  return wrap
}

function scopeStatuses(scope) {
  if (scope === 'history') return closedStates
  if (scope === 'review') return ['needs_you']
  return scope === 'all' ? [...activeStates, ...closedStates] : activeStates
}

function syncStatus() {
  const select = byId('status')
  const current = select.value
  const options = scopeStatuses(byId('scope').value)
  select.replaceChildren(new Option('不限制状态', ''), ...options.map(key => new Option(states[key], key)))
  if (options.includes(current)) select.value = current
}

function saveFilters() {
  if (!ui.snapshot?.selected) return
  try {
    sessionStorage.setItem(settingsKey, JSON.stringify({ bot: ui.snapshot.selected.id, project: ui.project, view: ui.view,
      scope: byId('scope').value, status: byId('status').value }))
  } catch { /* Filters still work when frame storage is unavailable. */ }
}

function restoreFilters(selected, projects) {
  try {
    const settings = JSON.parse(sessionStorage.getItem(settingsKey))
    if (!settings || settings.bot !== selected?.id) return
    if (projects.some(project => project.label === settings.project)) ui.project = settings.project
    if (['board', 'list'].includes(settings.view)) ui.view = settings.view
    if (['active', 'review', 'history', 'all'].includes(settings.scope)) byId('scope').value = settings.scope
    syncStatus()
    if (scopeStatuses(byId('scope').value).includes(settings.status)) byId('status').value = settings.status
  } catch { /* Defaults are already set. */ }
}

function render() {
  const snapshot = ui.snapshot
  if (!snapshot) return
  byId('title').textContent = ui.project || '全部项目'
  const current = ui.project ? snapshot.projects.find(project => project.label === ui.project) : snapshot
  for (const key of ['active', 'review', 'done']) byId(key).textContent = snapshot.selected ? current?.[key] ?? '—' : '—'
  byId('worker-label').textContent = ui.project ? '有运行证据的事项' : 'Worker 在跑'
  const verified = snapshot.items.filter(item => item.project === ui.project && ['working', 'running'].includes(item.execution)).length
  byId('workers').textContent = snapshot.workers == null ? '—' : ui.project ? verified : snapshot.workers
  byId('project').value = ui.project
  for (const node of byId('projects').querySelectorAll('button')) node.setAttribute('aria-current', String(node.dataset.project === ui.project))
  for (const node of document.querySelectorAll('[data-view]')) node.setAttribute('aria-pressed', String(node.dataset.view === ui.view))
  const scope = byId('scope').value
  const status = byId('status').value
  const items = filterItems(snapshot.items, { project: ui.project, scope, status, query: byId('search').value })
  byId('result-count').textContent = snapshot.selected ? `显示 ${items.length} 条${snapshot.truncated ? ' · 仅最近一批' : ''}` : ''
  if (!snapshot.selected) {
    const tip = snapshot.bots.length ? '先选择一个 Bot，再浏览它的事项。' : '本机 Orca 尚未列出 Bot。可先在 Orca 中创建或打开 Bot，再刷新。'
    results.replaceChildren(el('p', tip, 'empty'))
  } else if (!items.length) results.replaceChildren(el('p', '没有符合当前筛选的事项。', 'empty'))
  else results.replaceChildren(ui.view === 'list' ? list(items) : lanes(items, scope, status))
}

function selectProject(value) {
  ui.project = value
  render()
  saveFilters()
}

function applySnapshot(snapshot) {
  const previous = ui.snapshot
  if (!previous) restoreFilters(snapshot.selected, snapshot.projects)
  if (!snapshot.projects.some(row => row.label === ui.project)) ui.project = ''
  ui.snapshot = snapshot
  const bot = byId('bot')
  bot.replaceChildren(new Option('选择本机 Bot', ''), ...snapshot.bots.map(row => new Option(row.name, row.id)))
  bot.value = snapshot.selected?.id || ''
  byId('project').replaceChildren(new Option('全部项目', ''), ...snapshot.projects.map(row => new Option(row.label, row.label)))
  const projects = byId('projects')
  const groups = snapshot.selected ? [{ label: '全部项目', filter: '', active: snapshot.active },
    ...snapshot.projects.map(row => ({ ...row, filter: row.label }))] : []
  projects.replaceChildren(...groups.map(row => {
    const item = button(null, 'project-row', () => selectProject(row.filter))
    item.dataset.project = row.filter
    item.append(el('span', row.label), el('span', row.active, 'mini tabular'))
    return item
  }))
}

async function refresh(newBot = '') {
  if (ui.busy) return
  ui.busy = true
  byId('refresh').disabled = true
  byId('bot').disabled = true
  results.setAttribute('aria-busy', 'true')
  const notice = byId('connection')
  notice.textContent = '正在读取本机 Orca…'
  try {
    if (newBot) await frame.plugin.request('board.select', { botId: newBot })
    const snapshot = await frame.plugin.request('board.snapshot', undefined, { timeoutMs: 60_000 })
    if (newBot) {
      ui.project = ''
      byId('search').value = ''
      byId('scope').value = 'active'
      syncStatus()
      byId('status').value = ''
    }
    applySnapshot(snapshot)
    render()
    saveFilters()
    notice.textContent = snapshot.selected ? `Orca Items · ${timestamp(snapshot.checkedAt)} 更新` : '待选择事项来源'
  } catch (error) {
    byId('bot').value = ui.snapshot?.selected?.id || ''
    const message = error instanceof Error ? error.message : '读取失败，可刷新重试。'
    notice.textContent = ui.snapshot?.selected ? `${message} 当前保留上次读取的事项。` : message
    if (!ui.snapshot) results.replaceChildren(el('p', '读取失败，可刷新重试。', 'empty'))
  } finally {
    ui.busy = false
    byId('bot').disabled = !ui.snapshot?.bots.length
    byId('refresh').disabled = false
    results.setAttribute('aria-busy', 'false')
  }
}

function section(parent, title, body) {
  if (!body) return
  const group = el('section')
  group.append(el('h3', title), typeof body === 'string' ? el('p', body) : body)
  parent.append(group)
}

function addLocator(parent, item, detail, botName) {
  const body = el('div')
  if (!detail.hasChat) {
    body.append(el('p', '这张事项没有可确认的原会话。可在 Orca Items 按编号查找原卡。', 'muted'))
  } else {
    body.append(el('p', detail.chatKind === 'automation' ? '来源是自动化会话。' : '这是登记该事项的 Bot 会话。'))
    body.append(el('p', '在 Orca Items 中打开原卡，再点 Chat。', 'muted'))
  }
  const locator = el('input', null, 'locator')
  locator.value = [botName, `#${item.number}`, detail.chatTitle].filter(Boolean).join(' · ')
  locator.readOnly = true
  locator.setAttribute('aria-label', '原事项与会话定位')
  const status = el('p', null, 'mini')
  status.setAttribute('role', 'status')
  body.append(locator, button('复制定位', '', async () => {
    try {
      await navigator.clipboard.writeText(locator.value)
      status.textContent = '定位已复制。'
    } catch {
      locator.focus()
      locator.select()
      status.textContent = '定位已选中，可按 Ctrl+C 或 ⌘C 复制。'
    }
  }), status)
  section(parent, '会话定位', body)
}

async function showDetail(item) {
  const selected = ui.snapshot?.selected
  if (!selected) return
  ui.detail?.abort()
  const request = new AbortController()
  ui.detail = request
  byId('detail-key').textContent = [`#${item.number}`, item.reference, item.project].filter(Boolean).join(' · ')
  byId('detail-title').textContent = item.title
  const body = byId('detail-body')
  body.replaceChildren(el('p', '正在读取原事项…', 'empty'))
  body.scrollTop = 0
  if (!drawer.open) drawer.showModal()
  try {
    const detail = await frame.plugin.request('board.detail', { id: item.id, number: item.number, botId: selected.id }, { signal: request.signal, timeoutMs: 25_000 })
    if (request.signal.aborted || ui.detail !== request) return
    const content = document.createDocumentFragment()
    section(content, '事项状态', [states[detail.state] || states.unknown, executionLabels[item.execution]].filter(Boolean).join(' · '))
    addLocator(content, item, detail, selected.name)
    section(content, '需要处理', detail.question)
    section(content, '验收标准', detail.acceptance)
    section(content, '事项说明', detail.description)
    section(content, '结单说明', detail.closeNote)
    if (detail.links.length) {
      const links = el('ul')
      for (const link of detail.links) links.append(el('li', [link.title || link.kind, link.ref].filter(Boolean).join(' · ')))
      section(content, '关联与交付引用', links)
    }
    if (detail.activity.length) {
      const events = el('div')
      for (const activity of detail.activity) {
        const row = el('div', null, 'event')
        row.append(el('p', `${eventNames[activity.kind] || '活动'} · ${timestamp(activity.at)}`, 'mini'))
        if (activity.to) row.append(el('p', `${states[activity.from] || '—'} → ${states[activity.to] || activity.to}`))
        if (activity.text) row.append(el('p', activity.text))
        events.append(row)
      }
      section(content, `近期活动（${detail.activity.length}/${detail.count}）`, events)
    }
    body.replaceChildren(content)
  } catch (error) {
    if (!request.signal.aborted && ui.detail === request) body.replaceChildren(el('p', error?.message || '原事项暂不可读。', 'empty'))
  }
}

byId('refresh').addEventListener('click', () => refresh())
byId('close').addEventListener('click', () => drawer.close())
drawer.addEventListener('close', () => ui.detail?.abort())
byId('bot').addEventListener('change', () => {
  const value = byId('bot').value
  if (value) void refresh(value)
  else byId('bot').value = ui.snapshot?.selected?.id || ''
})
byId('project').addEventListener('change', () => selectProject(byId('project').value))
byId('search').addEventListener('input', render)
byId('scope').addEventListener('change', () => { syncStatus(); render(); saveFilters() })
byId('status').addEventListener('change', () => { render(); saveFilters() })
byId('clear').addEventListener('click', () => {
  byId('search').value = ''
  byId('scope').value = 'active'
  byId('status').value = ''
  syncStatus()
  selectProject('')
})
for (const node of document.querySelectorAll('[data-view]')) node.addEventListener('click', () => {
  ui.view = node.dataset.view
  render()
  saveFilters()
})
syncStatus()
if (frame?.document && frame?.plugin) {
  void frame.document.get().catch(() => {})
  void refresh()
} else {
  byId('connection').textContent = '请在 Orca 桌面端打开 .projectboard 文件。'
  results.replaceChildren(el('p', '项目看板需要 Orca 桌面端。', 'empty'))
  results.setAttribute('aria-busy', 'false')
  byId('refresh').disabled = true
}
