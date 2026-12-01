import { defineCheck } from 'orca/testing'
import { sample } from './fixture'

export default defineCheck({
  selected: { requests: { 'board.snapshot': sample } },
  selectBot: { requests: { 'board.snapshot': { ...sample, selected: null, items: [], projects: [] } } },
})
