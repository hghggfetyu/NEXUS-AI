import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { featureDetails, importance } from './model'
import { report } from './precision'

const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export default function ImportancePlot({ legacy }: { legacy: boolean }) {
  const data = legacy ? importance : Object.entries(report.importance).map(([key, value]) => ({
    name: featureDetails[key].label, importance: value * 100,
  })).sort((a, b) => b.importance - a.importance)
  const unit = legacy ? '%' : ' p.p.'
  return (
  <ResponsiveContainer width="100%" height={234}>
    <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
      <CartesianGrid horizontal={false} stroke="#202d40" strokeDasharray="3 5" />
      <XAxis type="number" domain={[legacy ? 0 : (min: number) => Math.min(min, 0), 'auto']} tickFormatter={v => `${v}${unit}`} tick={{ fill: '#91a3ba', fontSize: 11 }} axisLine={false} tickLine={false} />
      <YAxis type="category" dataKey="name" width={126} tick={{ fill: '#b8c7d8', fontSize: 11 }} axisLine={false} tickLine={false} />
      <Tooltip cursor={{ fill: '#17283a' }} contentStyle={{ background: '#101a2a', borderColor: '#31465c', color: '#e8f1fc', borderRadius: 8 }}
        labelStyle={{ color: '#e8f1fc' }} itemStyle={{ color: '#58e4f7' }} formatter={v => [`${number.format(Number(v))}${unit}`, 'Importância']} />
      <Bar dataKey="importance" name="Importância" fill="#28c8e0" radius={[0, 5, 5, 0]} barSize={13} isAnimationActive={false} />
    </BarChart>
  </ResponsiveContainer>
  )
}
