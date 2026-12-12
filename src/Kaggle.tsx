import { useState } from 'react'
import metrics from '../models/kaggle/metricas.json'
import { config, modelManager, readKaggleHistory, toKelvin, type KaggleValues, type Prediction } from './modelManager'
const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 6 })
const defaults: KaggleValues = { 'Air temperature [K]': 300, 'Process temperature [K]': 310, 'Rotational speed [rpm]': 1500, 'Torque [Nm]': 40, 'Tool wear [min]': 100, Type: 'L' }
export function KaggleMetrics() {
  return <><header className="page-intro"><h1>Validação Kaggle</h1><p>Métricas importadas do metricas.json, sem reavaliação do conjunto de teste. Datasets diferentes não permitem comparação direta com o modelo original.</p></header>
    <div className="metric-grid">{Object.entries(metrics).map(([name, value]) => <section className="panel metric" key={name}><h2>{name}</h2><strong>{format.format(value)}</strong></section>)}</div>
    <section className="panel"><h2>Matriz de confusão · 2.000 registros</h2><table className="matrix"><caption>Contagens fornecidas para validação; real nas linhas, previsto nas colunas.</caption><thead><tr><th>Real / Previsto</th><th>Sem falha</th><th>Falha</th></tr></thead><tbody><tr><th>Sem falha</th><td>TN = 1894</td><td>FP = 38</td></tr><tr><th>Falha</th><td>FN = 13</td><td>TP = 55</td></tr></tbody></table><p>Random Forest · 500 árvores · Isotonic · 8.000 registros de treino.</p></section></>
}
export function KaggleHistory() {
  const entries = readKaggleHistory()
  return <section className="panel history"><h1>Histórico Kaggle · experimental</h1><p>Entradas em Kelvin e probabilidades salvas no momento da inferência, neste navegador.</p><div className="table-wrap"><table><thead><tr><th>Data / versão</th><th>Probabilidade</th><th>Limite</th><th>Classe</th><th>Simulação</th></tr></thead><tbody>{entries.map(e => <tr key={e.id}><td>{new Date(e.date).toLocaleString('pt-BR')} · {e.result.version}</td><td>{format.format(e.result.probability * 100)}%</td><td>{format.format(e.result.threshold * 100)}%</td><td>{e.result.classification}</td><td><a className="text-link" href={`/?modelo=kaggle&analise=${encodeURIComponent(e.id)}`}>Reabrir</a></td></tr>)}</tbody></table></div>{!entries.length && <p>Nenhuma previsão salva.</p>}</section>
}
export default function KaggleSimulator() {
  const [values, setValues] = useState<KaggleValues>(() => readKaggleHistory().find(e => e.id === new URLSearchParams(location.search).get('analise'))?.values ?? { ...defaults })
  const [unit, setUnit] = useState<'C' | 'K'>('K')
  const [result, setResult] = useState<Prediction | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function predict() {
    setResult(null); setMessage(''); setBusy(true)
    try {
      const input = { ...values }
      for (const key of config.variaveis.slice(0, 5)) {
        if (typeof input[key] !== 'number' || !Number.isFinite(input[key])) throw new Error('Preencha todos os campos numéricos.')
        if (key.includes('[K]')) input[key] = toKelvin(input[key] as number, unit)
      }
      const prediction = await modelManager.kaggle(input)
      setResult(prediction)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Falha de inferência.') }
    finally { setBusy(false) }
  }
  function save() {
    if (!result) return
    try {
      const input = { ...values }
      for (const key of config.variaveis.slice(0, 2)) input[key] = toKelvin(input[key] as number, unit)
      localStorage.setItem('nexus-ai.history.kaggle.v1', JSON.stringify([{ id: crypto.randomUUID(), date: new Date().toISOString(), values: input, result }, ...readKaggleHistory()]))
      setMessage('Previsão salva.')
    } catch { setMessage('Não foi possível salvar o histórico.') }
  }
  return <><header className="page-intro"><h1>Simulador Kaggle <span>· experimental</span></h1><p>Seis variáveis AI4I. A classificação não prevê o instante de uma falha futura.</p></header><div className="work-grid"><section className="panel"><fieldset disabled={busy}><legend>Condições da máquina</legend><label>Unidade de temperatura <select value={unit} onChange={e => {
    const next = e.target.value as 'C' | 'K'; const converted = { ...values }
    for (const key of config.variaveis.slice(0, 2)) if (typeof converted[key] === 'number') converted[key] = (converted[key] as number) + (next === 'C' ? -273.15 : 273.15)
    setValues(converted); setUnit(next); setResult(null); setMessage('')
  }}><option value="K">Kelvin</option><option value="C">Celsius</option></select></label><div className="kaggle-fields">{config.variaveis.slice(0, 5).map(key => <label key={key}>{key.includes('[K]') && unit === 'C' ? key.replace('[K]', '[°C]') : key}<input type="number" step="any" value={values[key]} onChange={e => { setValues({ ...values, [key]: e.target.value === '' ? '' : e.target.valueAsNumber }); setResult(null); setMessage('') }} /></label>)}<label>Type<select value={values.Type} onChange={e => { setValues({ ...values, Type: e.target.value }); setResult(null); setMessage('') }}>{['L','M','H'].map(t => <option key={t}>{t}</option>)}</select></label></div><div className="simulator-actions"><button className="primary" onClick={predict}>{busy ? 'Calculando…' : 'Calcular probabilidade'}</button><button className="secondary" onClick={() => { setValues({ ...defaults }); setUnit('K'); setResult(null); setMessage('') }}>Restaurar</button></div></fieldset></section><section className="panel"><h2>Probabilidade estimada</h2>{result ? <><p className="kaggle-probability">{format.format(result.probability * 100)}%</p><p>Classe: <strong>{result.classification}</strong></p><button className="primary" onClick={save}>Salvar previsão</button></> : <p>{busy ? 'Aguardando o modelo…' : 'Nenhuma previsão para estas entradas.'}</p>}<hr /><p>Limite de classificação: <strong>{format.format(config.limite_decisao * 100)}%</strong></p><p className="result-note">Valor integral: {config.limite_decisao}. Falha quando p ≥ limite. A exibição arredonda; o cálculo preserva a precisão.</p><p role="status">{message}</p></section></div><aside className="notice">Isotonic pode gerar patamares e saltos. Probabilidades exibidas sem suavização artificial. Dados sintéticos; não validado em máquinas reais; não é uma solução industrial certificada.</aside></>
}
