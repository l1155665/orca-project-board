export const states = {
  planned: '待办', in_progress: '进行中', waiting: '等待', needs_you: '待你处理',
  done: '已完成', canceled: '已取消', unknown: '未确认状态',
}
export const activeStates = ['planned', 'in_progress', 'waiting', 'needs_you', 'unknown']
export const closedStates = ['done', 'canceled']
export const executionLabels = {
  working: 'Worker 在跑', running: 'Worker 在跑', completed: 'Worker 已交付', done: 'Worker 已结束',
  failed: 'Worker 失败', canceled: 'Worker 已取消', cancelled: 'Worker 已取消',
  waiting: 'Worker 等待', blocked: 'Worker 受阻',
}
export const priorities = { urgent: '紧急', high: '高', normal: '普通', low: '低' }
export const isOpen = item => !closedStates.includes(item.state)
export const text = (value, max) => typeof value === 'string' ? value.slice(0, max) : ''
export const statusOf = status => status === 'cancelled' ? 'canceled' : Object.hasOwn(states, status) ? status : 'unknown'

export function filterItems(items, { project = '', scope = 'active', query = '', status = '' } = {}) {
  const terms = query.normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter(item => {
    if (project && item.project !== project) return false
    if (scope === 'active' && !isOpen(item)) return false
    if (scope === 'history' && isOpen(item)) return false
    if (scope === 'review' && item.state !== 'needs_you') return false
    if (status && item.state !== status) return false
    const haystack = [item.title, item.project, item.reference, ...item.tags].join(' ').normalize('NFKC').toLowerCase()
    return terms.every(term => /^#\d+$/.test(term) ? term === `#${item.number}` : haystack.includes(term))
  })
}

const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
export const timestamp = value => Number.isFinite(value) && value > 0 ? dateFormat.format(value) : '—'
