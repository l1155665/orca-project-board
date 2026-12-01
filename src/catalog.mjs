import { isId } from './orca-local.mjs'
import { isOpen, priorities, statusOf, text } from './view-model.mjs'

const ungrouped = '未分项目'
const finishedWork = new Set(['done', 'failed', 'completed', 'canceled', 'cancelled'])
const fold = name => name.normalize('NFKC').toLowerCase()

function itemHeader(description) {
  const lines = text(description, 100_000).split(/\r?\n/)
  const reference = lines[0].match(/^Multica (YY-\d+)\b/i)?.[1] || ''
  const start = reference ? 1 : 0
  const project = text(lines[start]?.match(/^(?:项目|Project)(?:[：:]\s*|\s+(?:[：:]\s*)?)([^。]+)/iu)?.[1]?.trim(), 100)
  let meta = {}
  const metaLine = lines[start + Number(Boolean(project))]
  if (metaLine?.startsWith('看板属性：')) {
    try { const parsed = JSON.parse(metaLine.slice('看板属性：'.length)); if (parsed?.v === 1) meta = parsed } catch { /* Treat it as ordinary text. */ }
  }
  return { reference, project, meta }
}

export function projectItem(item, projects, workByDispatch) {
  const title = text(item.title, 240)
  const { project, reference, meta } = itemHeader(item.description)
  const hint = text(title.match(/^\[([^\]]{1,100})\]/)?.[1], 100)
  const group = project ? projects.get(fold(project)) || project : projects.get(fold(hint)) || ungrouped
  const linked = (Array.isArray(item.links) ? item.links : []).flatMap(link => {
    if (link?.kind !== 'dispatch') return []
    const id = link.latest || link.ref
    if (typeof id !== 'string') return []
    return [{ id, state: workByDispatch.get(id)?.state || (finishedWork.has(link.state) ? link.state : '') }]
  })
  const work = linked.find(row => ['running', 'working'].includes(row.state)) || linked[0]
  const tags = Array.isArray(meta.tags) ? meta.tags.map(value => text(value, 24)).filter(Boolean).slice(0, 8) : []
  const due = typeof meta.due === 'string' && /^\d{4}-\d\d-\d\d$/.test(meta.due) ? meta.due : ''
  return {
    id: item.uid, number: item.number, title, project: group, reference, state: statusOf(item.status),
    updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : 0,
    chatTitle: text(item.chat?.title, 160), chatKind: text(item.chat?.kind, 24),
    tags, due, priority: Object.hasOwn(priorities, meta.priority) ? meta.priority : '',
    execution: work?.state || '', hasWork: Boolean(work),
  }
}

export function makeSnapshot({ rows, projects, works, truncated }, now = Date.now()) {
  const byName = new Map()
  for (const project of projects) {
    const name = text(project?.name, 100).trim()
    if (project?.hostId === 'local' && !project.hidden && name) byName.set(fold(name), name)
  }
  // Normalize spelling even for a project represented only by Item descriptions.
  for (const item of rows) {
    const { project } = itemHeader(item.description)
    if (project && !byName.has(fold(project))) byName.set(fold(project), project)
  }
  const workByDispatch = new Map((works || []).filter(work => typeof work?.dispatchId === 'string').map(work => [work.dispatchId, work]))
  const items = rows.map(item => projectItem(item, byName, workByDispatch))
    .sort((a, b) => b.updatedAt - a.updatedAt || b.number - a.number)
  const counts = new Map([...byName.values(), ungrouped].map(label => [label, { label, active: 0, review: 0, done: 0, latestAt: 0 }]))
  const total = { active: 0, review: 0, done: 0 }
  for (const item of items) {
    const project = counts.get(item.project)
    project.latestAt = Math.max(project.latestAt, item.updatedAt)
    for (const [key, counted] of [['active', isOpen(item)], ['review', item.state === 'needs_you'], ['done', item.state === 'done']]) {
      if (counted) { project[key] += 1; total[key] += 1 }
    }
  }
  return {
    ...total, checkedAt: now, truncated, items,
    workers: works === null ? null : works.filter(work => ['running', 'working'].includes(work.state)).length,
    projects: [...counts.values()].sort((a, b) => b.latestAt - a.latestAt || a.label.localeCompare(b.label)),
  }
}

export function detailOf(item, events) {
  return {
    state: statusOf(item.status), chatTitle: text(item.chat?.title, 160), chatKind: text(item.chat?.kind, 24),
    hasChat: isId(item.chat?.id), description: text(item.description, 20_000),
    acceptance: text(item.doneMeans, 3500), question: text(item.question?.text || item.wait?.note, 2500),
    closeNote: text(item.closeNote, 2500), count: events.length,
    activity: events.slice(-16).reverse().map(event => ({
      kind: text(event?.kind, 30), at: Number.isFinite(event?.at) ? event.at : null,
      text: text(event?.data?.text || event?.data?.note || event?.data?.reason, 2000),
      from: text(event?.data?.from, 24), to: text(event?.data?.to, 24),
    })),
    links: (Array.isArray(item.links) ? item.links : []).filter(link => typeof link?.ref === 'string')
      .slice(0, 24).map(link => ({ kind: text(link.kind, 20), ref: text(link.ref, 1024), title: text(link.title, 160) })),
  }
}
