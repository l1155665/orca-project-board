import type { BoardSnapshot } from './protocol'

export const sample: BoardSnapshot = {
  bots: [{ id: '10000000-0000-4000-8000-000000000001', name: 'Demo Bot' }],
  selected: { id: '10000000-0000-4000-8000-000000000001', name: 'Demo Bot' },
  projects: [{ label: 'Atlas', active: 1, review: 1, done: 0 }, { label: 'Studio', active: 1, review: 0, done: 0 }],
  items: [
    { id: '10000000-0000-4000-8000-000000000019', number: 19, title: '核对移动端预览', project: 'Atlas', state: 'needs_you', execution: '' },
    { id: '10000000-0000-4000-8000-000000000020', number: 20, title: '整理设计草稿', project: 'Studio', state: 'in_progress', execution: 'working' },
  ],
  active: 2, review: 1, done: 0, workers: 1, checkedAt: 1796100000000, truncated: false,
}
