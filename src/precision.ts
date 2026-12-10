import model from './data/precision-model.json'
import report from './data/precision-report.json'
import { describeProbability, features, infer } from './model'

export type ModelVersion = '1.0.0' | '1.1.0'
export const currentVersion: ModelVersion = '1.1.0'
export const legacyVersion: ModelVersion = '1.0.0'
export { report }

function sigmoid(value: number) {
  return value >= 0 ? 1 / (1 + Math.exp(-value)) : Math.exp(value) / (1 + Math.exp(value))
}

export function inferPrecision(values: readonly number[]) {
  if (values.length !== features.length || !values.every(Number.isFinite)) {
    throw new Error('Informe seis valores numéricos finitos.')
  }
  let state = model.means.map((mean, i) => (values[i] - mean) / model.scales[i])
  for (let layer = 0; layer < model.weights.length; layer++) {
    const weights = model.weights[layer]
    const isOutput = layer === model.weights.length - 1
    state = model.biases[layer].map((bias, column) => {
      const value = state.reduce((sum, input, row) => sum + input * weights[row][column], bias)
      return isOutput ? value : Math.tanh(value)
    })
  }
  const p = sigmoid(state[0])
  if (model.calibration.kind === 'Bruto') return describeProbability(p)
  const clipped = Math.min(1 - 1e-12, Math.max(1e-12, p))
  const logOdds = Math.log(clipped / (1 - clipped))
  return describeProbability(sigmoid(model.calibration.scale * logOdds + model.calibration.offset))
}

export function inferVersion(values: readonly number[], version: ModelVersion) {
  return version === legacyVersion ? infer(values) : inferPrecision(values)
}

export function parseMeasurement(raw: string, bounds: { min: number; max: number }) {
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw.trim())) return undefined
  const value = Number(raw.replace(',', '.'))
  return value >= bounds.min && value <= bounds.max ? value : undefined
}

export function formatIndex(percentage: number) {
  return String(percentage).replace('.', ',')
}
