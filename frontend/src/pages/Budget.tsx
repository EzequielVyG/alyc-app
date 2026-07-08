import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getIncome, addIncome, deleteIncome,
  getExpenses, addExpense, togglePagado, deleteExpense,
  getSummary, getAnnualSummary,
} from '../api/budget'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid,
} from 'recharts'
import { Wallet, Plus, Trash2, CheckSquare, Square, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react'
import clsx from 'clsx'

const CATEGORIAS = ['Alquiler', 'Expensas', 'Servicios', 'Alimentación', 'Transporte', 'Salud', 'Educación', 'Entretenimiento', 'Ropa', 'Tecnología', 'Ahorro/Inversión', 'Otros']
const FRECUENCIAS = ['mensual', 'quincenal', 'semanal']
const MONEDAS = ['ARS', 'USD']
const MONTH_NAMES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

const CATEGORIA_COLORS: Record<string, string> = {
  Alquiler: '#6366f1', Expensas: '#8b5cf6', Servicios: '#06b6d4',
  Alimentación: '#f59e0b', Transporte: '#10b981', Salud: '#ec4899',
  Educación: '#3b82f6', Entretenimiento: '#f97316', Ropa: '#a78bfa',
  Tecnología: '#14b8a6', 'Ahorro/Inversión': '#22c55e', Otros: '#6b7280',
}
const PIE_COLORS = Object.values(CATEGORIA_COLORS)

function fmt(n: number) { return `$${Math.round(n).toLocaleString('es-AR')}` }
function fmtAxis(n: number, sym = '$') {
  if (n >= 1_000_000) return `${sym}${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `${sym}${(n / 1_000).toFixed(0)}k`
  return `${sym}${Math.round(n)}`
}
// legacy alias used by annual view (always ARS)
function fmtK(n: number) { return fmtAxis(n) }

function getMes(offset = 0) {
  const d = new Date(); d.setMonth(d.getMonth() + offset)
  return d.toISOString().slice(0, 7)
}
function mesLabel(mes: string) {
  const [y, m] = mes.split('-')
  const names = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
  return `${names[parseInt(m) - 1]} ${y}`
}

function makeTooltips(fmtFn: (n: number) => string) {
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs shadow-xl">
        <p className="text-gray-400 mb-1 font-medium">{label}</p>
        {payload.map((p: any) => (
          <p key={p.name} style={{ color: p.color }}>{p.name}: {fmtFn(p.value)}</p>
        ))}
      </div>
    )
  }
  const PieTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs shadow-xl">
        <p style={{ color: payload[0].payload.fill }}>{payload[0].name}: {fmtFn(payload[0].value)}</p>
        <p className="text-gray-500">{payload[0].payload.pct?.toFixed(1)}%</p>
      </div>
    )
  }
  return { CustomTooltip, PieTooltip }
}

// Default tooltips for annual view (ARS)
const { CustomTooltip, PieTooltip } = makeTooltips(fmt)

// ─── MONTHLY VIEW ────────────────────────────────────────────────
function MonthlyView() {
  const qc = useQueryClient()
  const [mesOffset, setMesOffset] = useState(0)
  const mes = getMes(mesOffset)
  const [currency, setCurrency] = useState<'ARS' | 'USD'>('ARS')

  const [showIncomeForm, setShowIncomeForm] = useState(false)
  const [showExpenseForm, setShowExpenseForm] = useState(false)
  const [incomeForm, setIncomeForm] = useState({ concepto: '', monto: '', moneda: 'ARS', frecuencia: 'mensual' })
  const [expenseForm, setExpenseForm] = useState({ concepto: '', monto: '', categoria: 'Alquiler', tipo: 'fijo', moneda: 'ARS', nota: '' })

  const { data: incomeData, isLoading: loadIncome } = useQuery({ queryKey: ['income'], queryFn: getIncome })
  const { data: expensesData, isLoading: loadExpenses } = useQuery({ queryKey: ['expenses', mes], queryFn: () => getExpenses(mes) })
  const { data: summaryData, isLoading: loadSummary } = useQuery({ queryKey: ['summary', mes], queryFn: () => getSummary(mes) })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['income'] })
    qc.invalidateQueries({ queryKey: ['expenses', mes] })
    qc.invalidateQueries({ queryKey: ['summary', mes] })
  }

  const addIncomeMut = useMutation({ mutationFn: addIncome, onSuccess: () => { invalidate(); setShowIncomeForm(false); setIncomeForm({ concepto: '', monto: '', moneda: 'ARS', frecuencia: 'mensual' }) } })
  const delIncomeMut = useMutation({ mutationFn: deleteIncome, onSuccess: invalidate })
  const addExpenseMut = useMutation({ mutationFn: addExpense, onSuccess: () => { invalidate(); setShowExpenseForm(false); setExpenseForm({ concepto: '', monto: '', categoria: 'Alquiler', tipo: 'fijo', moneda: 'ARS', nota: '' }) } })
  const toggleMut = useMutation({ mutationFn: ({ id, pagado }: { id: number; pagado: boolean }) => togglePagado(id, pagado), onSuccess: invalidate })
  const delExpenseMut = useMutation({ mutationFn: deleteExpense, onSuccess: invalidate })

  const income: any[] = (incomeData?.data ?? []).filter((i: any) => i.moneda === currency)
  const expenses: any[] = (expensesData?.data ?? []).filter((e: any) => e.moneda === currency)
  const summaryAll = summaryData?.data
  const summary = summaryAll?.[currency]
  const fijos = expenses.filter(e => e.tipo === 'fijo')
  const variables = expenses.filter(e => e.tipo === 'variable')

  const symbol = currency === 'USD' ? 'USD ' : '$'
  const fmtC = (n: number) => `${symbol}${Math.round(n).toLocaleString('es-AR')}`
  const fmtCK = (n: number) => fmtAxis(n, symbol)
  const { CustomTooltip: CTip, PieTooltip: PTip } = makeTooltips(fmtC)

  const pieData = (summary?.por_categoria ?? []).map((c: any) => ({
    name: c.categoria,
    value: c.total,
    pct: summary?.gastos_totales > 0 ? (c.total / summary.gastos_totales) * 100 : 0,
    fill: CATEGORIA_COLORS[c.categoria] ?? '#6b7280',
  }))

  const barData = [
    { name: 'Fijos', value: summary?.gastos_fijos ?? 0, fill: '#f97316' },
    { name: 'Variables', value: summary?.gastos_variables ?? 0, fill: '#eab308' },
    { name: 'Ingresos', value: summary?.ingresos ?? 0, fill: '#10b981' },
  ]

  return (
    <div>
      {/* Month nav + currency toggle */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setMesOffset(o => o - 1)} className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors"><ChevronLeft size={16} /></button>
          <span className="text-sm font-medium w-40 text-center">{mesLabel(mes)}</span>
          <button onClick={() => setMesOffset(o => o + 1)} disabled={mesOffset >= 0} className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-30 transition-colors"><ChevronRight size={16} /></button>
        </div>
        <div className="flex gap-1 bg-gray-900 rounded-xl p-1">
          {(['ARS', 'USD'] as const).map(c => (
            <button key={c} onClick={() => setCurrency(c)} className={clsx('px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors', currency === c ? (c === 'USD' ? 'bg-emerald-700 text-white' : 'bg-indigo-600 text-white') : 'text-gray-400 hover:text-white')}>
              {c === 'USD' ? '🇺🇸 USD' : '🇦🇷 ARS'}
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      {loadSummary ? <div className="flex items-center gap-2 text-gray-500 mb-6 text-sm"><RefreshCw size={14} className="animate-spin" /> Cargando...</div> : summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Ingresos</p>
            <p className="text-2xl font-bold font-mono text-white">{fmtC(summary.ingresos)}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Gastos Fijos</p>
            <p className="text-2xl font-bold font-mono text-orange-400">{fmtC(summary.gastos_fijos)}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Gastos Variables</p>
            <p className="text-2xl font-bold font-mono text-yellow-400">{fmtC(summary.gastos_variables)}</p>
          </div>
          <div className={clsx('border rounded-xl p-4', summary.balance >= 0 ? 'bg-emerald-950/40 border-emerald-800' : 'bg-red-950/40 border-red-800')}>
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Balance</p>
            <p className={clsx('text-2xl font-bold font-mono flex items-center gap-1', summary.balance >= 0 ? 'text-emerald-400' : 'text-red-400')}>
              {summary.balance >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
              {fmtC(summary.balance)}
            </p>
            <p className="text-xs text-gray-500 mt-1">Ahorro: {summary.ahorro_pct}%</p>
          </div>
        </div>
      )}

      {/* Charts row */}
      {summary && (summary.gastos_totales > 0 || summary.ingresos > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* Pie chart */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Gastos por Categoría</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" nameKey="name">
                  {pieData.map((entry: any, i: number) => <Cell key={i} fill={entry.fill} />)}
                </Pie>
                <Tooltip content={<PTip />} />
                <Legend formatter={(v) => <span className="text-xs text-gray-300">{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Bar chart fijos vs variables vs ingresos */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Resumen del Mes — {currency}</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtCK} tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {barData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Category breakdown bars */}
      {summary?.por_categoria?.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-6">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Distribución por Categoría</h3>
          <div className="space-y-3">
            {summary.por_categoria.map((cat: any) => {
              const pct = summary.ingresos > 0 ? (cat.total / summary.ingresos) * 100 : 0
              const color = CATEGORIA_COLORS[cat.categoria] ?? '#6b7280'
              return (
                <div key={`${cat.categoria}-${cat.tipo}`}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-300">{cat.categoria} <span className="text-gray-600">({cat.tipo})</span></span>
                    <span className="text-gray-400">{fmtC(cat.total)} · {pct.toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: color }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Income & Expenses lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* INGRESOS */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Ingresos</h2>
            <button onClick={() => setShowIncomeForm(!showIncomeForm)} className="flex items-center gap-1 text-xs bg-emerald-700 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-lg transition-colors">
              <Plus size={13} /> Agregar
            </button>
          </div>
          {showIncomeForm && (
            <form onSubmit={e => { e.preventDefault(); addIncomeMut.mutate({ concepto: incomeForm.concepto, monto: parseFloat(incomeForm.monto), moneda: incomeForm.moneda, frecuencia: incomeForm.frecuencia }) }} className="bg-gray-900 border border-gray-700 rounded-xl p-4 mb-3 space-y-3">
              <input type="text" placeholder="Ej: Sueldo, Freelance, Alquiler cobrado" required value={incomeForm.concepto} onChange={e => setIncomeForm(f => ({ ...f, concepto: e.target.value }))} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" placeholder="Monto" required value={incomeForm.monto} onChange={e => setIncomeForm(f => ({ ...f, monto: e.target.value }))} className="col-span-2 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500" />
                <select value={incomeForm.moneda} onChange={e => setIncomeForm(f => ({ ...f, moneda: e.target.value }))} className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
                  {MONEDAS.map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <select value={incomeForm.frecuencia} onChange={e => setIncomeForm(f => ({ ...f, frecuencia: e.target.value }))} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500">
                {FRECUENCIAS.map(f => <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>)}
              </select>
              <div className="flex gap-2">
                <button type="submit" disabled={addIncomeMut.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50">{addIncomeMut.isPending ? 'Guardando...' : 'Guardar'}</button>
                <button type="button" onClick={() => setShowIncomeForm(false)} className="text-gray-400 hover:text-white px-3 py-2 text-sm">Cancelar</button>
              </div>
            </form>
          )}
          {loadIncome && <div className="text-gray-500 text-sm">Cargando...</div>}
          <div className="space-y-2">
            {income.map((item: any) => (
              <div key={item.id} className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-white text-sm">{item.concepto}</p>
                  <p className="text-xs text-gray-500">{item.frecuencia} · {item.moneda}</p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-emerald-400 font-bold font-mono">{item.moneda === 'USD' ? 'USD ' : '$'}{item.monto.toLocaleString('es-AR')}</p>
                  <button onClick={() => delIncomeMut.mutate(item.id)} className="text-gray-600 hover:text-red-400 transition-colors"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
            {income.length === 0 && !loadIncome && <p className="text-gray-600 text-sm text-center py-4">No hay ingresos registrados</p>}
          </div>
        </div>

        {/* GASTOS */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Gastos — {mesLabel(mes)}</h2>
            <button onClick={() => setShowExpenseForm(!showExpenseForm)} className="flex items-center gap-1 text-xs bg-orange-700 hover:bg-orange-600 text-white px-3 py-1.5 rounded-lg transition-colors">
              <Plus size={13} /> Agregar
            </button>
          </div>
          {showExpenseForm && (
            <form onSubmit={e => { e.preventDefault(); addExpenseMut.mutate({ concepto: expenseForm.concepto, monto: parseFloat(expenseForm.monto), categoria: expenseForm.categoria, tipo: expenseForm.tipo, moneda: expenseForm.moneda, mes, nota: expenseForm.nota }) }} className="bg-gray-900 border border-gray-700 rounded-xl p-4 mb-3 space-y-3">
              <input type="text" placeholder="Ej: Alquiler, Netflix, Supermercado" required value={expenseForm.concepto} onChange={e => setExpenseForm(f => ({ ...f, concepto: e.target.value }))} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" placeholder="Monto" required value={expenseForm.monto} onChange={e => setExpenseForm(f => ({ ...f, monto: e.target.value }))} className="col-span-2 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500" />
                <select value={expenseForm.moneda} onChange={e => setExpenseForm(f => ({ ...f, moneda: e.target.value }))} className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
                  {MONEDAS.map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={expenseForm.categoria} onChange={e => setExpenseForm(f => ({ ...f, categoria: e.target.value }))} className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500">
                  {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
                </select>
                <select value={expenseForm.tipo} onChange={e => setExpenseForm(f => ({ ...f, tipo: e.target.value }))} className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
                  <option value="fijo">Fijo</option>
                  <option value="variable">Variable</option>
                </select>
              </div>
              <input type="text" placeholder="Nota (opcional)" value={expenseForm.nota} onChange={e => setExpenseForm(f => ({ ...f, nota: e.target.value }))} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500" />
              <div className="flex gap-2">
                <button type="submit" disabled={addExpenseMut.isPending} className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50">{addExpenseMut.isPending ? 'Guardando...' : 'Guardar'}</button>
                <button type="button" onClick={() => setShowExpenseForm(false)} className="text-gray-400 hover:text-white px-3 py-2 text-sm">Cancelar</button>
              </div>
            </form>
          )}
          {loadExpenses && <div className="text-gray-500 text-sm">Cargando...</div>}
          {fijos.length > 0 && (
            <div className="mb-4">
              <p className="text-xs text-orange-400 font-semibold uppercase tracking-wider mb-2">Gastos Fijos</p>
              <div className="space-y-2">
                {fijos.map((item: any) => <ExpenseRow key={item.id} item={item} onToggle={() => toggleMut.mutate({ id: item.id, pagado: !item.pagado })} onDelete={() => delExpenseMut.mutate(item.id)} />)}
              </div>
            </div>
          )}
          {variables.length > 0 && (
            <div>
              <p className="text-xs text-yellow-400 font-semibold uppercase tracking-wider mb-2">Gastos Variables</p>
              <div className="space-y-2">
                {variables.map((item: any) => <ExpenseRow key={item.id} item={item} onToggle={() => toggleMut.mutate({ id: item.id, pagado: !item.pagado })} onDelete={() => delExpenseMut.mutate(item.id)} />)}
              </div>
            </div>
          )}
          {expenses.length === 0 && !loadExpenses && <p className="text-gray-600 text-sm text-center py-4">No hay gastos en {mesLabel(mes)}</p>}
        </div>
      </div>
    </div>
  )
}

// ─── ANNUAL VIEW ─────────────────────────────────────────────────
function AnnualView() {
  const [yearOffset, setYearOffset] = useState(0)
  const year = String(new Date().getFullYear() + yearOffset)
  const { data: annualData, isLoading } = useQuery({
    queryKey: ['annual-summary', year],
    queryFn: () => getAnnualSummary(year),
  })
  const summary = annualData?.data

  const monthlyChartData = (summary?.por_mes ?? []).map((m: any, i: number) => ({
    mes: MONTH_NAMES[i],
    Ingresos: m.ingresos,
    'G. Fijos': m.fijos,
    'G. Variables': m.variables,
    Balance: m.balance,
  }))

  const pieData = (summary?.por_categoria ?? []).map((c: any) => ({
    name: c.categoria,
    value: c.total,
    pct: summary?.gastos_totales > 0 ? (c.total / summary.gastos_totales) * 100 : 0,
    fill: CATEGORIA_COLORS[c.categoria] ?? '#6b7280',
  }))

  return (
    <div>
      {/* Year nav */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => setYearOffset(o => o - 1)} className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors"><ChevronLeft size={16} /></button>
        <span className="text-sm font-semibold w-20 text-center text-white">{year}</span>
        <button onClick={() => setYearOffset(o => o + 1)} disabled={yearOffset >= 0} className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-30 transition-colors"><ChevronRight size={16} /></button>
      </div>

      {isLoading && <div className="flex items-center gap-2 text-gray-500 text-sm"><RefreshCw size={14} className="animate-spin" /> Cargando...</div>}

      {summary && (
        <>
          {/* Annual summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
            {[
              { label: 'Ingresos Anuales', value: fmt(summary.ingresos_anuales), color: 'text-white' },
              { label: 'Gastos Fijos', value: fmt(summary.gastos_fijos), color: 'text-orange-400' },
              { label: 'Gastos Variables', value: fmt(summary.gastos_variables), color: 'text-yellow-400' },
              { label: 'Gastos Totales', value: fmt(summary.gastos_totales), color: 'text-red-400' },
              { label: 'Balance Anual', value: fmt(summary.balance_anual), color: summary.balance_anual >= 0 ? 'text-emerald-400' : 'text-red-400' },
            ].map(c => (
              <div key={c.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{c.label}</p>
                <p className={clsx('text-lg font-bold font-mono', c.color)}>{c.value}</p>
              </div>
            ))}
          </div>

          {/* Savings rate */}
          {summary.ingresos_anuales > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6 flex items-center gap-4">
              <div className="flex-1">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-400">Tasa de ahorro anual</span>
                  <span className={summary.ahorro_pct >= 0 ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>{summary.ahorro_pct}%</span>
                </div>
                <div className="h-3 bg-gray-800 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.max(0, Math.min(summary.ahorro_pct, 100))}%` }} />
                </div>
              </div>
            </div>
          )}

          {/* Monthly bar chart */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-6">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Evolución Mensual {year}</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthlyChartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="mes" tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtK} tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Legend formatter={(v) => <span className="text-xs text-gray-300">{v}</span>} />
                <Bar dataKey="Ingresos" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="G. Fijos" fill="#f97316" radius={[4, 4, 0, 0]} />
                <Bar dataKey="G. Variables" fill="#eab308" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Balance line chart */}
          {monthlyChartData.some((m: any) => m.Balance !== 0) && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-6">
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Balance Mensual {year}</h3>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={monthlyChartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="mes" tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={fmtK} tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#4f46e5' }} />
                  <Line type="monotone" dataKey="Balance" stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1', r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Pie + table row */}
          {pieData.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Gastos por Categoría</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" outerRadius={90} innerRadius={40} dataKey="value" nameKey="name" paddingAngle={2}>
                      {pieData.map((entry: any, i: number) => <Cell key={i} fill={entry.fill} />)}
                    </Pie>
                    <Tooltip content={<PieTooltip />} />
                    <Legend formatter={(v) => <span className="text-xs text-gray-300">{v}</span>} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Category table */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Detalle por Categoría</h3>
                <div className="space-y-2 overflow-y-auto max-h-64">
                  {pieData.map((c: any) => (
                    <div key={c.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: c.fill }} />
                        <span className="text-sm text-gray-300">{c.name}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-mono text-white">{fmt(c.value)}</span>
                        <span className="text-xs text-gray-500 ml-2">{c.pct.toFixed(1)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Monthly breakdown table */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-800">
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Resumen Mensual</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-900/50 border-b border-gray-800">
                  <tr>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Mes</th>
                    <th className="text-right px-4 py-3 text-gray-400 font-medium">Ingresos</th>
                    <th className="text-right px-4 py-3 text-gray-400 font-medium">G. Fijos</th>
                    <th className="text-right px-4 py-3 text-gray-400 font-medium">G. Variables</th>
                    <th className="text-right px-4 py-3 text-gray-400 font-medium">Total Gastos</th>
                    <th className="text-right px-4 py-3 text-gray-400 font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {summary.por_mes.map((m: any, i: number) => {
                    const bal = m.ingresos - m.total
                    const hasData = m.total > 0 || m.ingresos > 0
                    return (
                      <tr key={m.mes} className={clsx('transition-colors', hasData ? 'hover:bg-gray-800/50' : 'opacity-40')}>
                        <td className="px-4 py-3 font-medium text-gray-300">{MONTH_NAMES[i]}</td>
                        <td className="px-4 py-3 text-right font-mono text-white">{m.ingresos > 0 ? fmt(m.ingresos) : '—'}</td>
                        <td className="px-4 py-3 text-right font-mono text-orange-400">{m.fijos > 0 ? fmt(m.fijos) : '—'}</td>
                        <td className="px-4 py-3 text-right font-mono text-yellow-400">{m.variables > 0 ? fmt(m.variables) : '—'}</td>
                        <td className="px-4 py-3 text-right font-mono text-red-400">{m.total > 0 ? fmt(m.total) : '—'}</td>
                        <td className={clsx('px-4 py-3 text-right font-mono font-semibold', bal > 0 ? 'text-emerald-400' : bal < 0 ? 'text-red-400' : 'text-gray-600')}>
                          {hasData ? fmt(bal) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// ─── EXPENSE ROW ─────────────────────────────────────────────────
function ExpenseRow({ item, onToggle, onDelete }: { item: any; onToggle: () => void; onDelete: () => void }) {
  const color = CATEGORIA_COLORS[item.categoria] ?? '#6b7280'
  return (
    <div className={clsx('bg-gray-900 border rounded-lg px-4 py-3 flex items-center justify-between transition-opacity', item.pagado ? 'border-gray-700 opacity-60' : 'border-gray-800')}>
      <div className="flex items-center gap-3">
        <button onClick={onToggle} className="text-gray-500 hover:text-emerald-400 transition-colors flex-shrink-0">
          {item.pagado ? <CheckSquare size={16} className="text-emerald-500" /> : <Square size={16} />}
        </button>
        <div>
          <p className={clsx('text-sm font-medium', item.pagado ? 'line-through text-gray-500' : 'text-white')}>{item.concepto}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs px-1.5 py-0.5 rounded" style={{ backgroundColor: `${color}22`, color }}>{item.categoria}</span>
            {item.nota && <span className="text-xs text-gray-600">{item.nota}</span>}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <p className={clsx('font-bold font-mono text-sm', item.pagado ? 'text-gray-500' : 'text-orange-400')}>
          {item.moneda === 'USD' ? 'USD ' : '$'}{item.monto.toLocaleString('es-AR')}
        </p>
        <button onClick={onDelete} className="text-gray-600 hover:text-red-400 transition-colors"><Trash2 size={14} /></button>
      </div>
    </div>
  )
}

// ─── MAIN PAGE ────────────────────────────────────────────────────
export default function Budget() {
  const [view, setView] = useState<'mensual' | 'anual'>('mensual')

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Wallet className="text-emerald-400" size={28} />
          <h1 className="text-2xl font-bold">Economía Personal</h1>
        </div>
        <div className="flex gap-1 bg-gray-900 rounded-xl p-1">
          {(['mensual', 'anual'] as const).map(v => (
            <button key={v} onClick={() => setView(v)} className={clsx('px-5 py-2 rounded-lg text-sm font-medium capitalize transition-colors', view === v ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white')}>
              {v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      </div>
      {view === 'mensual' ? <MonthlyView /> : <AnnualView />}
    </div>
  )
}
