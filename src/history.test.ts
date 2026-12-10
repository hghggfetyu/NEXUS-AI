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

it('preserva a versão usada nas análises novas e permite registros legados', () => {
  const old = { id: 'old', date: '2026-12-10T00:00:00Z', values: [60, 2, 4, 5.5, 2500, 15] }
  const current = { ...old, id: 'new', version: '1.1.0' as const, values: [60.1234, 2, 4, 5.5, 2500, 15] }
  const storage = { getItem: () => JSON.stringify([current, old, { ...old, version: '9.0.0' }]) }
  expect(loadHistory(storage)).toEqual([current, old])
})
