import type { ModelVersion } from './precision'

export type Analysis = { id: string; date: string; values: number[]; version?: ModelVersion }
const key = 'nexus-ai.history.v1'

function isAnalysis(entry: unknown): entry is Analysis {
  if (!entry || typeof entry !== 'object') return false
  const { id, date, values, version } = entry as Partial<Analysis>
  return typeof id === 'string' && typeof date === 'string' && Number.isFinite(Date.parse(date))
    && (version === undefined || version === '1.0.0' || version === '1.1.0')
    && Array.isArray(values) && values.length === 6 && values.every(Number.isFinite)
}

export function loadHistory(storage: Pick<Storage, 'getItem'>): Analysis[] {
  try {
    const items: unknown = JSON.parse(storage.getItem(key) ?? '[]')
    return Array.isArray(items) ? items.filter(isAnalysis) : []
  } catch {
    return []
  }
}

export function storeHistory(storage: Pick<Storage, 'setItem'>, entries: Analysis[]) {
  storage.setItem(key, JSON.stringify(entries))
}
