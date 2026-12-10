import { expect, it } from 'vitest'
import { loadHistory, storeHistory } from './history'

it('persiste e restaura valores de uma análise pelo contrato do localStorage', () => {
  const saved = new Map<string, string>()
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value) },
  }
  const analysis = { id: 'a', date: '2026-12-10T00:00:00Z', values: [60, 2, 4, 5.5, 2500, 15] }
  expect(loadHistory(storage)).toEqual([])
  storeHistory(storage, [analysis])
  expect(loadHistory(storage)).toEqual([analysis])
})

it('ignora armazenamento inválido ou indisponível', () => {
  expect(loadHistory({ getItem: () => 'invalid' })).toEqual([])
  expect(loadHistory({ getItem: () => '[{},{"id":"bad","date":"NaN","values":[]}]' })).toEqual([])
  expect(loadHistory({ getItem: () => { throw new Error('indisponível') } })).toEqual([])
})
