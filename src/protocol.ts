export type Bot = { id: string; name: string }
export type BoardProject = { label: string; active: number; review: number; done: number }
export type BoardItem = { id: string; number: number; title: string; project: string; state: string; execution: string }
export type BoardSnapshot = {
  bots: Bot[]
  selected: Bot | null
  projects: BoardProject[]
  items: BoardItem[]
  active: number
  review: number
  done: number
  workers: number | null
  checkedAt: number
  truncated: boolean
}

declare module 'orca' {
  interface PluginRequests {
    'board.select': { input: { botId: string }; output: { selected: string } }
    'board.snapshot': { output: BoardSnapshot }
    'board.detail': {
      input: { botId: string; id: string; number: number }
      output: { state: string; chatTitle: string; chatKind: string; hasChat: boolean; question: string; acceptance: string }
    }
  }
}
