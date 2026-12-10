import { useState } from 'react'
import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts'
import { featureDetails, scenarios } from './model'
import { formatIndex, report } from './precision'

const measures = [
  ['precision', 'Precisão'], ['recall', 'Recall'], ['f1', 'F1'],
  ['roc', 'ROC-AUC'], ['ap', 'PR-AUC (AP)'], ['brier', 'Brier Score'],
] as const

const tooltip = { background: '#101a2a', borderColor: '#31465c', color: '#e8f1fc', borderRadius: 8 }
const ticks = { fill: '#a8bdd1', fontSize: 11 }
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 6 })

export default function PrecisionCharts() {
  const [metric, setMetric] = useState<typeof measures[number][0]>('ap')
  const [variable, setVariable] = useState(0)
  const [profile, setProfile] = useState(0)
  const curve = report.sensitivity[variable]
  const feature = featureDetails[curve.feature]
  const baseline = report.comparison[0]
  const selected = report.comparison.find(row => row.name === report.selected)!
  const comparison = report.comparison.map(row => ({ name: row.name, valor: row.test[metric] }))
  const samples = (values: number[]) => curve.x.map((x, i) => ({ x, index: values[i] }))
  const legacy = baseline.sensitivity.features[variable]
  const precision = selected.sensitivity.features[variable]

  return <>
    <section className="panel">
      <h2 className="comparison-title">Comparação entre modelos</h2>
      <p className="chart-caption">Mesmo teste sintético de {report.counts.test} registros para todos os modelos, incluindo o Random Forest original.</p>
      <div className="chart-controls">
        <label className="chart-control">Métrica
          <select value={metric} onChange={event => setMetric(event.target.value as typeof metric)}>
            {measures.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {metric === 'brier' && <p className="chart-caption">Menor valor indica menor erro quadrático probabilístico.</p>}
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height={246}>
          <BarChart data={comparison} layout="vertical" margin={{ right: 14 }}>
            <CartesianGrid stroke="#28394e" horizontal={false} />
            <XAxis type="number" domain={[0, 1]} tick={ticks} />
            <YAxis type="category" dataKey="name" width={123} tick={ticks} />
            <Tooltip cursor={{ fill: '#17283a' }} contentStyle={tooltip} itemStyle={{ color: '#71e8f5' }}
              formatter={value => decimal.format(Number(value))} />
            <Bar dataKey="valor" name={measures.find(([key]) => key === metric)?.[1]} fill="#28c8e0" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="table-wrap">
        <table className="comparison-table">
          <caption className="sr-only">Métricas por modelo no conjunto de teste comum</caption>
          <thead><tr><th scope="col">Modelo</th>{measures.map(([key, label]) => <th key={key} scope="col">{label}</th>)}<th scope="col">Maior salto (p.p.)</th></tr></thead>
          <tbody>{report.comparison.map(row => <tr key={row.name} className={row.name === report.selected ? 'selected' : undefined}>
            <th scope="row">{row.name}</th>
            {measures.map(([key]) => <td key={key}>{decimal.format(row.test[key])}</td>)}
            <td>{decimal.format(row.sensitivity.max)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
    <section className="panel">
      <h2 className="comparison-title">Sensibilidade do índice</h2>
      <p className="chart-caption">Altere uma variável por vez. Os pontos são previsões medidas, com as outras cinco entradas fixas no cenário escolhido.</p>
      <div className="chart-controls">
        <label className="chart-control">Variável
          <select value={variable} onChange={event => setVariable(Number(event.target.value))}>
            {report.sensitivity.map(({ feature }, i) => <option key={feature} value={i}>{featureDetails[feature].label}</option>)}
          </select>
        </label>
        <label className="chart-control">Cenário
          <select value={profile} onChange={event => setProfile(Number(event.target.value))}>
            {scenarios.map(({ name }, i) => <option key={name} value={i}>{name}</option>)}
          </select>
        </label>
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height={300}>
          <ScatterChart margin={{ right: 16 }}>
            <CartesianGrid stroke="#28394e" strokeDasharray="3 5" />
            <XAxis type="number" dataKey="x" name={feature.label} unit={` ${feature.unit}`} domain={['dataMin', 'dataMax']} tick={ticks} />
            <YAxis type="number" dataKey="index" name="Índice" domain={[0, 100]} unit="%" tick={ticks} />
            <Tooltip contentStyle={tooltip} itemStyle={{ color: '#dbe9f3' }}
              formatter={(value, key) => key === 'Índice' ? [`${formatIndex(Number(value))}%`, key] : [decimal.format(Number(value)), key]} />
            <Legend />
            <Scatter name="Random Forest 1.0.0" data={samples(curve.legacy[profile])} fill="#a48af4" isAnimationActive={false} />
            <Scatter name={`${report.selected} 1.1.0`} data={samples(curve.precision[profile])} fill="#49dbef" isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <p className="chart-caption">Incremento de {decimal.format(precision.step)} {feature.unit}. Nesta variável, considerando os três cenários, maior salto de {decimal.format(legacy.max)} p.p. na 1.0.0 e {decimal.format(precision.max)} p.p. na 1.1.0.</p>
    </section>
  </>
}
