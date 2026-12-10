import { describe, expect, it } from 'vitest'
import data from '../training/base_sintetica_10000.csv?raw'
import parity from '../training/browser-parity.json'
import artifact from './data/precision-model.json'
import { features, infer, scenarios } from './model'
import { currentVersion, inferPrecision, inferVersion, legacyVersion, parseMeasurement, report } from './precision'

describe('Precision Update', () => {
  it('preserva a ordem das variáveis e reproduz as previsões de Python', () => {
    expect(artifact.features).toEqual(features.map(feature => feature.key))
    parity.values.forEach((values, index) => {
      expect(inferPrecision(values).probability).toBeCloseTo(parity.probabilities[index], 12)
    })
  })

  it('reproduz os cenários das duas versões', () => {
    scenarios.forEach((scenario, i) => {
      expect(inferVersion(scenario.values, legacyVersion).percentage).toBeCloseTo(scenario.expected.percentage, 10)
      expect(inferVersion(scenario.values, currentVersion).probability).toBeCloseTo(report.scenarios[i].probability, 12)
    })
  })

  it('reproduz as varreduras das seis variáveis e reduz o maior salto observado', () => {
    let maxLegacy = 0
    let maxPrecision = 0
    report.sensitivity.forEach((curve, i) => {
      scenarios.forEach(({ values }, profile) => {
        let prevLegacy: number | undefined
        let prevPrecision: number | undefined
        curve.x.forEach((measurement, j) => {
          const input = values.map((value, index) => index === i ? measurement : value)
          const legacy = infer(input).percentage
          const precision = inferPrecision(input).percentage
          expect(legacy).toBeCloseTo(curve.legacy[profile][j], 10)
          expect(precision).toBeCloseTo(curve.precision[profile][j], 10)
          if (prevLegacy !== undefined && prevPrecision !== undefined) {
            maxLegacy = Math.max(maxLegacy, Math.abs(legacy - prevLegacy))
            maxPrecision = Math.max(maxPrecision, Math.abs(precision - prevPrecision))
          }
          prevLegacy = legacy
          prevPrecision = precision
        })
      })
    })
    expect(maxLegacy).toBeCloseTo(report.comparison[0].sensitivity.max, 10)
    expect(maxPrecision).toBeCloseTo(report.comparison.find(model => model.name === report.selected)!.sensitivity.max, 10)
    expect(maxPrecision).toBeLessThan(maxLegacy)
  })

  it('mantém 10.000 IDs distintos e as três partições estratificadas', () => {
    const seen = new Set<string>()
    const counts = new Map<string, [number, number]>()
    for (const row of data.trim().split(/\r?\n/).slice(1)) {
      const fields = row.split(',')
      const id = fields[0]
      const [label, split] = fields.slice(-2)
      seen.add(id)
      const [total, positives] = counts.get(split) ?? [0, 0]
      counts.set(split, [total + 1, positives + Number(label)])
    }
    expect(seen.size).toBe(10_000)
    expect(counts).toEqual(new Map([
      ['treino', [6000, 2256]], ['calibracao', [2000, 752]], ['teste', [2000, 752]],
    ]))
  })

  it('aceita resolução decimal sem arredondar e rejeita entradas fora da faixa', () => {
    const bounds = { min: 0, max: 15 }
    expect(parseMeasurement('5,4321', bounds)).toBe(5.4321)
    expect(parseMeasurement('5.4321', bounds)).toBe(5.4321)
    for (const input of ['', 'Infinity', '5mm', '15,0001', '-0,001', '5,4.3']) {
      expect(parseMeasurement(input, bounds)).toBeUndefined()
    }
  })
})
