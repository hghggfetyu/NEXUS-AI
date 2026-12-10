import { describe, expect, it } from 'vitest'
import { confusion, describeProbability, features, importance, infer, metrics, scenarios, treeCount } from './model'

describe('Exportação do Colab', () => {
  it('carrega as 50 árvores e as seis variáveis na ordem de treino', () => {
    expect(treeCount).toBe(50)
    expect(features.map(feature => feature.key)).toEqual([
      'temperatura_c', 'vibracao_mm_s', 'consumo_kw', 'pressao_bar',
      'horas_operacao', 'dias_desde_manutencao',
    ])
    expect(scenarios).toHaveLength(3)
  })

  it.each(scenarios)('reproduz o perfil $name', ({ values, expected }) => {
    const actual = infer(values)
    expect(actual.percentage).toBeCloseTo(expected.percentage, 10)
    expect(actual.classification).toBe(expected.classification)
    expect(actual.alert).toBe(expected.alert)
    expect(actual.action).toBe(expected.action)
  })

  it('mantém a matriz consistente com as métricas exportadas', () => {
    const [[tn, fp], [fn, tp]] = confusion
    expect(tn + fp + fn + tp).toBe(metrics.n_teste)
    expect((tn + tp) / metrics.n_teste).toBe(metrics.acuracia)
    expect(tp / (tp + fp)).toBe(metrics.precisao)
    expect(tp / (tp + fn)).toBe(metrics.recall)
    expect(2 * tp / (2 * tp + fp + fn)).toBe(metrics.f1)
    expect(importance.reduce((sum, item) => sum + item.importance, 0)).toBeCloseTo(100, 10)
  })
})

describe('Regras de interpretação exportadas', () => {
  it.each([
    [0.299999, 'Verde', 'Normal'],
    [0.30, 'Amarelo', 'Normal'],
    [0.50, 'Amarelo', 'Normal'],
    [0.500001, 'Amarelo', 'Anômalo'],
    [0.649999, 'Amarelo', 'Anômalo'],
    [0.65, 'Vermelho', 'Anômalo'],
  ])('interpreta p=%s como alerta %s e classe %s', (value, alert, classification) => {
    expect(describeProbability(value)).toMatchObject({ alert, classification })
  })

  it('rejeita vetores incompletos e valores não finitos', () => {
    expect(() => infer([1, 2])).toThrow()
    expect(() => infer([1, 2, 3, 4, 5, Number.NaN])).toThrow()
  })
})
