import forest from './data/modelo_regras.json'
import metrics from './data/metricas.json'
import profilesCsv from './data/testes.csv?raw'
import importanceCsv from './data/importancias.csv?raw'

export const featureDetails: Record<string, { label: string; unit: string; min: number; max: number; step: number }> = {
  temperatura_c: { label: 'Temperatura', unit: '°C', min: 20, max: 120, step: 1 },
  vibracao_mm_s: { label: 'Vibração', unit: 'mm/s', min: 0, max: 15, step: 0.1 },
  consumo_kw: { label: 'Consumo de energia', unit: 'kW', min: 0, max: 15, step: 0.1 },
  pressao_bar: { label: 'Pressão', unit: 'bar', min: 0, max: 12, step: 0.1 },
  horas_operacao: { label: 'Horas de operação', unit: 'h', min: 0, max: 10000, step: 100 },
  dias_desde_manutencao: { label: 'Desde a manutenção', unit: 'dias', min: 0, max: 365, step: 1 },
}

export const features = forest.variaveis.map(key => ({ key, ...featureDetails[key] }))
export const treeCount = forest.arvores.length
export const [greenLimit, yellowLimit] = forest.limiares_alerta
export { metrics }

export const recommendations = {
  Verde: 'Monitorar',
  Amarelo: 'Solicitar revisão humana e inspeção',
  Vermelho: 'Solicitar avaliação prioritária da manutenção',
} as const

type Alert = keyof typeof recommendations

export function describeProbability(probability: number) {
  const alert: Alert = probability < greenLimit ? 'Verde' : probability < yellowLimit ? 'Amarelo' : 'Vermelho'
  return {
    probability,
    percentage: probability * 100,
    classification: probability > 0.5 ? 'Anômalo' : 'Normal',
    alert,
    action: recommendations[alert],
  }
}

export function infer(values: readonly number[]) {
  if (values.length !== features.length || !values.every(Number.isFinite)) {
    throw new Error('Informe seis valores numéricos finitos.')
  }
  const input = values.map(Math.fround)
  let sum = 0
  for (const tree of forest.arvores) {
    let node = 0
    while (tree.esquerda[node] !== -1) {
      node = input[tree.variavel[node]] <= tree.limiar[node] ? tree.esquerda[node] : tree.direita[node]
    }
    sum += tree.p_anomalia[node]
  }
  return describeProbability(sum / treeCount)
}

export const scenarios = profilesCsv.trim().split(/\r?\n/).slice(1).map(row => {
  const [name, ...fields] = row.split(',')
  const values = fields.slice(0, features.length).map(Number)
  const [classification, percentage, alert, action] = fields.slice(features.length)
  return { name, values, expected: { classification, percentage: Number(percentage), alert, action } }
})

export const importance = importanceCsv.trim().split(/\r?\n/).slice(1).map(row => {
  const [key, value] = row.split(',')
  return { name: featureDetails[key].label, importance: Number(value) * 100 }
}).sort((a, b) => b.importance - a.importance)

// Valores transcritos de matriz_confusao.png, linhas reais e colunas previstas.
export const confusion = [[13, 0], [0, 7]] as const
