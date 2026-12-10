import { lazy, Suspense, useState, type ReactNode } from 'react'
import {
  Activity, ArrowRight, BarChart3, BookmarkPlus, ChevronRight, CircleHelp, Clock3,
  Cpu, Database, Gauge, LayoutDashboard, RotateCcw, ShieldAlert, SlidersHorizontal,
  Thermometer, Timer, Wrench, Zap,
} from 'lucide-react'
import { confusion, features, greenLimit, infer, metrics, scenarios, treeCount, yellowLimit } from './model'
import { currentVersion, formatIndex, inferVersion, legacyVersion, parseMeasurement, report, type ModelVersion } from './precision'
import { loadHistory, storeHistory, type Analysis } from './history'

const links = [
  { href: '/', label: 'Visão geral', icon: LayoutDashboard },
  { href: '/metricas', label: 'Métricas do modelo', icon: BarChart3 },
  { href: '/historico', label: 'Histórico', icon: Clock3 },
]
const icons = [Thermometer, Activity, Zap, Gauge, Timer, Wrench]
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const timestamp = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })
const severity = { Verde: 'green', Amarelo: 'amber', Vermelho: 'red' } as const
const classes = ['Normal', 'Anômalo']

function readHistory() {
  try { return loadHistory(window.localStorage) } catch { return [] }
}

function CardTitle({ icon, children, detail }: { icon: ReactNode; children: ReactNode; detail?: string }) {
  return <div className="card-title"><span className="card-icon">{icon}</span><div><h2>{children}</h2>{detail && <p>{detail}</p>}</div></div>
}

function Notice() {
  return <aside className="notice"><ShieldAlert size={19} /><div><strong>Uso educacional · dados fictícios</strong><p>Revisão humana obrigatória. O índice não é calibrado para falhas reais e não substitui avaliação técnica.</p></div></aside>
}

const ImportancePlot = lazy(() => import('./ImportancePlot'))
const PrecisionCharts = lazy(() => import('./PrecisionCharts'))

function ImportanceChart({ legacy }: { legacy: boolean }) {
  return <section className="panel">
    <CardTitle icon={<BarChart3 size={18} />} detail={legacy ? "Contribuição relativa no Random Forest" : "Importância por permutação · perda em PR-AUC no teste"}>Importância das variáveis</CardTitle>
    <div className="chart">
      <Suspense fallback={<div className="h-[234px]" role="status">Carregando gráfico…</div>}><ImportancePlot legacy={legacy} /></Suspense>
    </div>
  </section>
}

function ConfusionMatrix({ legacy }: { legacy: boolean }) {
  const matrix = legacy ? confusion : report.confusion
  const n = legacy ? metrics.n_teste : report.counts.test
  return <section className="panel">
    <CardTitle icon={<Database size={18} />} detail={`${n} registros no conjunto de teste`}>Matriz de confusão</CardTitle>
    <table className="matrix">
      <caption className="sr-only">Classes reais nas linhas e classes previstas nas colunas</caption>
      <thead><tr><th scope="col">Real / Previsto</th>{classes.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{matrix.map((row, i) => <tr key={classes[i]}><th scope="row">{classes[i]}</th>{row.map((count, j) => <td className={i === j ? 'correct' : ''} key={classes[j]}>{count}</td>)}</tr>)}</tbody>
    </table>
  </section>
}

function ResultCard({ result }: { result: ReturnType<typeof infer> }) {
  const { percentage, classification, alert, action } = result
  const arc = 'M 26 124 A 98 98 0 0 1 222 124'
  return <section className={`panel result ${severity[alert]}`}>
    <CardTitle icon={<Gauge size={18} />} detail="Estimativa do modelo para as condições atuais">Índice de anomalia</CardTitle>
    <div className="gauge" role="meter" aria-label="Índice de anomalia" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}>
      <svg viewBox="0 0 248 135" aria-hidden="true">
        <path d={arc} className="gauge-track" fill="none" strokeWidth="14" strokeLinecap="round" />
        <path d={arc} className="gauge-ranges" fill="none" strokeWidth="3" pathLength="100" strokeDasharray={`${greenLimit * 100 - 1} 1 ${(yellowLimit - greenLimit) * 100 - 1} 1 ${(1 - yellowLimit) * 100}`} />
        {percentage > 0 && <path d={arc} className="gauge-progress" fill="none" strokeWidth="10" strokeLinecap="round" pathLength="100" strokeDasharray={`${percentage} 100`} />}
      </svg>
      <div className="gauge-value"><strong className={formatIndex(percentage).length > 8 ? "precise-value" : undefined}>{formatIndex(percentage)}<span>%</span></strong><small>ÍNDICE DE ANOMALIA</small></div>
      <div className="gauge-ends"><span>0%</span><span>100%</span></div>
    </div>
    <div className="result-state"><span className="status"><i /> Alerta {alert.toLowerCase()}</span><span>Classe <strong>{classification}</strong></span></div>
    <div className="action"><CircleHelp size={17} /><div><strong>Ação recomendada</strong><p>{action}</p></div></div>
    <p className="result-note">Dados fictícios · revisão humana obrigatória.</p>
  </section>
}

function ModelPicker({ version, setVersion }: { version: ModelVersion; setVersion: (version: ModelVersion) => void }) {
  return <label className="model-picker"><Cpu size={16} /> Modelo
    <select value={version} onChange={event => setVersion(event.target.value as ModelVersion)}>
      <option value={currentVersion}>1.1.0 · {report.selected}</option>
      <option value={legacyVersion}>1.0.0 · Random Forest</option>
    </select>
  </label>
}

function NumericInput({ feature, value, onChange }: {
  feature: typeof features[number]; value: number; onChange: (value: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const invalid = draft !== null && parseMeasurement(draft, feature) === undefined
  return <span className="numeric-control">
    <input type="text" inputMode="decimal" aria-label={`${feature.label} (${feature.unit}), valor numérico`}
      aria-invalid={invalid} title={`De ${feature.min} a ${feature.max}`}
      value={draft ?? String(value).replace('.', ',')}
      onChange={event => {
        const raw = event.target.value
        setDraft(raw)
        const next = parseMeasurement(raw, feature)
        if (next !== undefined) onChange(next)
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur() }} />
    <span>{feature.unit}</span>
  </span>
}

function Dashboard() {
  const initial = new URLSearchParams(window.location.search).get('analise')
  const [saved] = useState(() => readHistory().find(entry => entry.id === initial))
  const [values, setValues] = useState(() => saved?.values ?? scenarios[0].values)
  const [version, setVersion] = useState<ModelVersion>(saved ? saved.version ?? legacyVersion : currentVersion)
  const legacy = version === legacyVersion
  const modelName = legacy ? 'Random Forest' : report.selected
  const [message, setMessage] = useState('')
  const result = inferVersion(values, version)

  function updateValue(index: number, value: number) {
    setValues(previous => previous.map((item, i) => i === index ? value : item))
    setMessage('')
  }

  function save() {
    try {
      const id = window.crypto.randomUUID?.() ?? Array.from(window.crypto.getRandomValues(new Uint32Array(4))).join('-')
      storeHistory(window.localStorage, [{ id, date: new Date().toISOString(), values, version }, ...readHistory()])
      setMessage('Análise salva no histórico.')
    } catch {
      setMessage('O navegador não permitiu salvar a análise.')
    }
  }

  return <>
    <section className="hero">
      <div className="hero-content">
        <p className="eyebrow"><Activity size={15} /> MONITORAMENTO INDUSTRIAL</p>
        <h1>Simulador de <span>anomalias</span></h1>
        <p>Ajuste as condições da máquina e explore como o modelo responde a cada combinação de sinais.</p>
      </div>
      <div className="hero-decoration" aria-hidden="true"><div className="orbit"><div className="orbit-inner"><Activity /></div><i /><b /></div></div>
      <div className="hero-model"><Cpu size={16} /> {modelName} <span>{legacy ? `${treeCount} árvores` : "Precision Update"}</span></div>
    </section>

    <div className="model-toolbar"><ModelPicker version={version} setVersion={setVersion} /></div>

    <div className="work-grid">
      <section className="panel simulator">
        <div className="simulator-heading">
          <CardTitle icon={<SlidersHorizontal size={18} />} detail="Use os sliders ou digite um valor dentro da faixa">Condições da máquina</CardTitle>
          <button className="secondary" onClick={() => { setValues(scenarios[0].values); setMessage('') }}><RotateCcw size={15} /> Restaurar</button>
        </div>
        <div className="sliders">{features.map((feature, index) => {
          const Icon = icons[index]
          const value = values[index]
          const progress = (value - feature.min) / (feature.max - feature.min) * 100
          return <div className="slider" key={feature.key}>
            <div className="slider-head"><label htmlFor={feature.key}><Icon size={16} />{feature.label}</label><NumericInput feature={feature} value={value} onChange={next => updateValue(index, next)} /></div>
            <input id={feature.key} type="range" min={feature.min} max={feature.max} step="any" value={value}
              aria-valuetext={`${number.format(value)} ${feature.unit}`} style={{ background: `linear-gradient(to right, #25cbe4 ${progress}%, #243249 ${progress}%)` }}
              onChange={event => updateValue(index, event.target.valueAsNumber)} />
            <div className="slider-limits"><span>{number.format(feature.min)}</span><span>{number.format(feature.max)}</span></div>
          </div>
        })}</div>
        <div className="simulator-actions"><button className="primary" onClick={save}><BookmarkPlus size={17} /> Salvar análise</button><span role="status">{message}</span></div>
      </section>
      <ResultCard result={result} />
    </div>

    <section className="panel scenario-section">
      <CardTitle icon={<Zap size={18} />} detail={legacy ? "Resultados originais exportados do Colab" : "Mesmas entradas dos perfis originais, avaliadas pelo modelo 1.1.0"}>Cenários predefinidos</CardTitle>
      <div className="scenarios">{scenarios.map(({ name, values: preset }, i) => {
        const expected = inferVersion(preset, version)
        const active = preset.every((value, index) => value === values[index])
        return <button className={`scenario ${severity[expected.alert]}`} aria-pressed={active} key={name}
          onClick={() => { setValues(preset); setMessage('') }}>
          <span className="scenario-letter">{String.fromCharCode(65 + i)}</span><span className="scenario-copy"><strong>{name.split(' — ')[1]}</strong><small><i /> {expected.alert} · {formatIndex(expected.percentage)}%</small></span><ChevronRight size={16} />
        </button>
      })}</div>
    </section>
    <div className="work-grid analytics"><ImportanceChart legacy={legacy} /><ConfusionMatrix legacy={legacy} /></div>
  </>
}

function Metrics() {
  const [version, setVersion] = useState<ModelVersion>(currentVersion)
  const legacy = version === legacyVersion
  const selected = report.comparison.find(row => row.name === report.selected)!
  const score = selected.test
  const cards = [
    ['Acurácia', legacy ? metrics.acuracia : score.accuracy],
    ['Precisão', legacy ? metrics.precisao : score.precision],
    ['Recall', legacy ? metrics.recall : score.recall],
    ['F1', legacy ? metrics.f1 : score.f1],
    ...(!legacy ? [['ROC-AUC', score.roc], ['PR-AUC (AP)', score.ap]] as const : []),
  ] as const
  return <>
    <header className="page-intro"><h1>Métricas do modelo</h1><p>Avaliação em dados sintéticos. As duas versões usam conjuntos originais distintos.</p></header>
    <div className="model-toolbar"><ModelPicker version={version} setVersion={setVersion} /></div>
    <div className="metric-grid">{cards.map(([name, value]) => <section className="panel metric" key={name}><h2>{name}</h2><strong>{number.format(value * 100)}%</strong></section>)}</div>
    <div className="work-grid analytics"><ImportanceChart legacy={legacy} /><ConfusionMatrix legacy={legacy} /></div>
    <section className="panel model-info">
      <CardTitle icon={<Cpu size={18} />} detail="Resultados desta base sintética não estimam desempenho em máquinas reais.">{legacy ? 'Random Forest' : report.selected}</CardTitle>
      <dl>
        {legacy && <div><dt>Árvores</dt><dd>{treeCount}</dd></div>}
        <div><dt>Registros de treino</dt><dd>{legacy ? metrics.n_treino : report.counts.train}</dd></div>
        {!legacy && <div><dt>Registros de calibração</dt><dd>{report.counts.calibration}</dd></div>}
        <div><dt>Registros de teste</dt><dd>{legacy ? metrics.n_teste : report.counts.test}</dd></div>
        {!legacy && <div><dt>Brier Score</dt><dd>{score.brier.toLocaleString('pt-BR', { maximumFractionDigits: 6 })}</dd></div>}
      </dl>
    </section>
    <Suspense fallback={<p role="status">Carregando comparativos…</p>}><PrecisionCharts /></Suspense>
  </>
}

function History() {
  const entries = readHistory()
  return <>
    <header className="page-intro"><h1>Histórico de análises</h1><p>Simulações salvas neste navegador.</p></header>
    <section className="panel history">
      {entries.length ? <div className="table-wrap"><table>
        <thead><tr><th scope="col">Data</th><th scope="col">Índice</th><th scope="col">Alerta</th><th scope="col">Classe</th><th scope="col">Modelo</th><th scope="col">Simulação</th></tr></thead>
        <tbody>{entries.map(entry => {
          const version = entry.version ?? legacyVersion
          const result = inferVersion(entry.values, version)
          return <tr key={entry.id} className={severity[result.alert]}>
            <td>{timestamp.format(new Date(entry.date))}</td><td>{formatIndex(result.percentage)}%</td><td><span className="status"><i /> {result.alert}</span></td><td>{result.classification}</td><td>{version}</td>
            <td><a className="text-link" href={`/?analise=${encodeURIComponent(entry.id)}`}>Reabrir <ArrowRight size={15} /></a></td>
          </tr>
        })}</tbody>
      </table></div> : <div className="empty"><Clock3 size={30} /><h2>Nenhuma análise salva</h2><p>Salve uma análise no simulador para consultá-la aqui.</p><a className="primary" href="/">Abrir simulador <ArrowRight size={16} /></a></div>}
    </section>
  </>
}

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '') || '/'
  const current = links.find(link => link.href === path) ?? links[0]
  return <div className="shell min-h-screen">
    <aside className="sidebar">
      <a href="/" className="brand"><span className="brand-icon"><Activity size={25} /></span><span>NEXUS <em>AI</em><small>MONITORAMENTO INDUSTRIAL</small></span></a>
      <nav aria-label="Navegação principal">
        <p>PAINEL</p>
        {links.map(({ href, label, icon: Icon }) => <a href={href} key={href} aria-current={href === current.href ? 'page' : undefined}><Icon size={18} /><span>{label}</span></a>)}
      </nav>
      <div className="sidebar-bottom"><div><Cpu size={16} /><span>{report.selected}<small>Precision Update</small></span></div><small>NEXUS AI v1.1.0</small></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><span><LayoutDashboard size={16} /> Painel <ChevronRight size={13} /> <strong>{current.label}</strong></span><span className="environment"><i /> Ambiente educacional</span></header>
      <main className="content">
        {current.href === '/metricas' ? <Metrics /> : current.href === '/historico' ? <History /> : <Dashboard />}
        <Notice />
        <footer><span>NEXUS AI 1.1.0</span><span>Detecção de anomalias industriais</span></footer>
      </main>
    </div>
  </div>
}
