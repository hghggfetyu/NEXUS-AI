import { afterEach, expect, it, vi } from 'vitest'
import { config, modelManager, toKelvin } from './modelManager'
afterEach(() => vi.unstubAllGlobals())
it('converte Celsius corretamente, preserva Kelvin e rejeita temperaturas inválidas', () => {
  expect(toKelvin(26.85, 'C')).toBe(300)
  expect(toKelvin(300, 'K')).toBe(300)
  expect(() => toKelvin(NaN, 'C')).toThrow()
  expect(() => toKelvin(-273.15, 'C')).toThrow()
})
it('preserva probabilidade e limite integrais', async () => {
  const result = { model: 'kaggle', version: config.versao, probability: 0.123456789012345, threshold: config.limite_decisao, classification: 'Sem falha' }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => result }))
  expect(await modelManager.kaggle({})).toEqual(result)
})
it('não retorna previsão fictícia em erro HTTP, rede ou resposta inválida', async () => {
  for (const response of [{ok:false}, {ok:true,json:async()=>({probability:NaN})}]) {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
    await expect(modelManager.kaggle({})).rejects.toThrow()
  }
  vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')))
  await expect(modelManager.kaggle({})).rejects.toThrow('offline')
})
