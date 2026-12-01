import { execFile } from 'node:child_process'
import { access } from 'node:fs/promises'
import { homedir } from 'node:os'
import { delimiter, isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)
export const idPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
export const isId = value => typeof value === 'string' && idPattern.test(value)
export const failure = (message, code = 'unavailable') => Object.assign(new Error(message), { code })

async function executable() {
  const windows = process.platform === 'win32'
  const supplied = process.env.ORCA_CLI_COMMAND
  const names = windows ? ['orca.exe'] : process.platform === 'linux' ? ['orca-ide'] : ['orca']
  const directories = (process.env.PATH || '').split(delimiter).filter(isAbsolute)
  const candidates = supplied ? [supplied] : [
    ...(windows ? [join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'Programs', 'orca', 'resources', 'bin', 'orca.exe')] : []),
    ...directories.flatMap(dir => names.map(name => join(dir, name))),
  ]
  for (const path of candidates) {
    if (!isAbsolute(path) || (windows && !path.toLowerCase().endsWith('.exe'))) continue
    try { await access(path); return path } catch { /* Try the next standard location. */ }
  }
  throw failure('找不到本机 Orca CLI。请检查桌面端安装与 CLI 路径。')
}

export async function localOrca(args, { signal } = {}) {
  const file = await executable()
  // Read from the same local desktop profile; do not inherit remote pairing or Bot identity.
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => key === 'ORCA_USER_DATA_PATH' || !/^ORCA_/i.test(key)))
  let output
  let failed = false
  try {
    ({ stdout: output } = await exec(file, [...args, '--environment', 'local', '--json'], {
      encoding: 'utf8', windowsHide: true, timeout: 8000, maxBuffer: 12 * 1024 * 1024, env, signal,
    }))
  } catch (error) {
    if (signal?.aborted) throw failure('本次读取已取消。', 'cancelled')
    if (error.killed) throw failure('本机 Orca CLI 未及时回执，可刷新重试。', 'timeout')
    output = error.stdout
    failed = true
  }
  let response
  try { response = JSON.parse(output?.replace(/^\uFEFF/, '') || '') } catch {
    throw failure('本机 Orca CLI 没有返回有效数据。请检查桌面端是否正在运行。')
  }
  if (failed || response?.ok !== true || !response.result) {
    const code = /^[a-z_]{1,60}$/.test(response?.error?.code || '') ? response.error.code : ''
    throw failure(`本机 Orca 没有完成读取${code ? `（${code}）` : ''}。`)
  }
  return response.result
}

export async function listBots(call, signal) {
  const { bots } = await call(['bot', 'list'], { signal })
  if (!Array.isArray(bots)) throw failure('本机 Bot 清单无效。')
  return bots.filter(bot => !bot?.server && isId(bot?.id) && typeof bot.name === 'string')
    .map(bot => ({ id: bot.id, name: bot.name.slice(0, 100) }))
}

export async function listItems(call, botId, signal) {
  const rows = new Map()
  const cursors = new Set()
  let cursor
  for (let page = 0; page < 6; page += 1) {
    const args = ['bot', 'item', 'list', '--bot', botId, '--all', '--limit', '100']
    if (cursor) args.push('--cursor', cursor)
    const result = await call(args, { signal })
    if (result.botId !== botId || !Array.isArray(result.items)) throw failure('Orca 返回了不匹配的 Bot。')
    for (const item of result.items) {
      if (item?.owner?.botId !== botId || !isId(item.uid) || !Number.isSafeInteger(item.number) || item.number < 1) {
        throw failure('无法确认一条事项的来源。')
      }
      if (!rows.has(item.uid)) rows.set(item.uid, item)
    }
    cursor = result.nextCursor
    if (!cursor) break
    if (typeof cursor !== 'string' || cursors.has(cursor)) throw failure('Orca 返回了重复分页。')
    cursors.add(cursor)
  }
  return { rows: [...rows.values()], truncated: Boolean(cursor) }
}

export async function showItem(call, { id, number, botId }, signal) {
  if (!isId(id) || !isId(botId) || !Number.isSafeInteger(number) || number < 1) {
    throw failure('事项标识无效。', 'invalid_params')
  }
  const { item, events } = await call(['bot', 'item', 'show', String(number)], { signal })
  if (item?.number !== number || item.uid !== id || item.owner?.botId !== botId) {
    throw failure('无法确认是这张原卡。请刷新。', 'conflict')
  }
  return { item, events: Array.isArray(events) ? events : [] }
}
