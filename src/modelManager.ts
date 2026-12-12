import config from '../models/kaggle/configuracao.json'
import { infer } from './model'
export { config }
export const models = {
  original: { name: 'Original · Colab', version: '1.0.0', origin: 'base_limpa.csv · 99 registros fictícios', limitations: 'Índice não calibrado para falhas reais.' },
  kaggle: { name: 'Kaggle · Experimental', version: config.versao, origin: 'AI4I 2020 · 10.000 registros sintéticos', limitations: 'Não validado em máquinas reais. Calibração Isotonic pode produzir patamares e saltos.' },
}
export type ModelId = keyof typeof models
export type KaggleValues = Record<string, number | string>
export type Prediction = { model: 'kaggle'; version: string; probability: number; threshold: number; classification: string }
export function toKelvin(value: number, unit: 'C' | 'K') {
  if (!Number.isFinite(value)) throw new Error('Temperatura inválida.')
  const kelvin = unit === 'C' ? value + 273.15 : value
  if (kelvin <= 0) throw new Error('Temperatura deve ser maior que zero Kelvin.')
  return kelvin
}
export const modelManager = {
  original: infer,
  async kaggle(values: KaggleValues, signal?: AbortSignal): Promise<Prediction> {
    const response = await fetch('/api/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'kaggle', values }), signal })
    if (!response.ok) throw new Error('Modelo Kaggle indisponível ou entradas inválidas. Nenhuma previsão gerada.')
    const result = await response.json() as Prediction
    if (result.model !== 'kaggle' || result.version !== config.versao || !Number.isFinite(result.probability) || result.probability < 0 || result.probability > 1 || result.threshold !== config.limite_decisao || result.classification !== (result.probability >= result.threshold ? 'Falha' : 'Sem falha')) throw new Error('Resposta inválida do modelo.')
    return result
  },
}
export type KaggleEntry = { id: string; date: string; values: KaggleValues; result: Prediction }
export function readKaggleHistory(): KaggleEntry[] {
  try {
    const entries = JSON.parse(localStorage.getItem('nexus-ai.history.kaggle.v1') ?? '[]')
    return Array.isArray(entries) ? entries.filter(e => e && typeof e.id === 'string' && Number.isFinite(Date.parse(e.date)) && e.result?.model === 'kaggle' && e.result.version === config.versao && Number.isFinite(e.result.probability) && e.result.probability >= 0 && e.result.probability <= 1 && e.result.threshold === config.limite_decisao && e.result.classification === (e.result.probability >= e.result.threshold ? 'Falha' : 'Sem falha') && e.values && Object.keys(e.values).length === 6 && config.variaveis.slice(0,5).every(k => typeof e.values[k] === 'number' && Number.isFinite(e.values[k]) && e.values[k] >= 0) && ['L','M','H'].includes(e.values.Type)) : []
  } catch { return [] }
}
