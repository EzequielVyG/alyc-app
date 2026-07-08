import { useQuery } from '@tanstack/react-query'
import { Landmark, RefreshCw, Search } from 'lucide-react'
import { useState, useMemo } from 'react'
import clsx from 'clsx'
import api from '../api/client'

const getRentaFija = () => api.get('/market/renta-fija/rava').then(r => r.data)

type Subtab = 'soberanos' | 'corporativos'
type Moneda = 'ARS' | 'USD' | 'EXT' | 'todos'

function VarBadge({ value }: { value: number }) {
  const pos = value > 0, neg = value < 0
  return (
    <span className={clsx('font-mono text-xs', pos ? 'text-green-400' : neg ? 'text-red-400' : 'text-gray-500')}>
      {pos ? '+' : ''}{value?.toFixed(2)}%
    </span>
  )
}

function Sparkline({ data }: { data: number[] }) {
  if (!data || data.length < 2) return null
  const min = Math.min(...data), max = Math.max(...data)
  const range = max - min || 1
  const w = 70, h = 24
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ')
  const isUp = data[data.length - 1] >= data[0]
  return (
    <svg width={w} height={h}>
      <polyline points={pts} fill="none" stroke={isUp ? '#4ade80' : '#f87171'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function BondTable({ items, isLoading }: { items: any[]; isLoading: boolean }) {
  const [search, setSearch] = useState('')
  const [moneda, setMoneda] = useState<Moneda>('todos')
  const [sortBy, setSortBy] = useState<'simbolo' | 'variacion' | 'varYTD' | 'volEfectivo'>('volEfectivo')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const monedas = useMemo(() => {
    const m = new Set(items.map(x => x.moneda))
    return ['todos', ...Array.from(m).sort()] as Moneda[]
  }, [items])

  const filtered = useMemo(() => {
    let r = items
    if (moneda !== 'todos') r = r.filter(x => x.moneda === moneda)
    if (search) r = r.filter(x => x.simbolo?.toLowerCase().includes(search.toLowerCase()))
    return [...r].sort((a, b) => {
      const va = a[sortBy] ?? 0, vb = b[sortBy] ?? 0
      return sortDir === 'desc' ? vb - va : va - vb
    })
  }, [items, moneda, search, sortBy, sortDir])

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    else { setSortBy(col); setSortDir('desc') }
  }

  const SortTh = ({ col, label }: { col: typeof sortBy; label: string }) => (
    <th
      className="text-right px-4 py-3 text-gray-400 font-medium cursor-pointer hover:text-white select-none whitespace-nowrap"
      onClick={() => toggleSort(col)}
    >
      {label}{sortBy === col ? (sortDir === 'desc' ? ' ↓' : ' ↑') : ''}
    </th>
  )

  const curSymbol = (m: string) => m === 'ARS' ? '$' : m === 'USD' ? 'USD ' : m === 'EXT' ? 'USD ' : ''

  if (isLoading) return (
    <div className="flex items-center gap-2 text-gray-500 py-8">
      <RefreshCw size={16} className="animate-spin" /> Cargando...
    </div>
  )

  return (
    <>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        {/* Moneda filter */}
        <div className="flex gap-1 bg-gray-900 rounded-lg p-1">
          {monedas.map(m => (
            <button key={m} onClick={() => setMoneda(m)}
              className={clsx('px-2.5 py-1 rounded text-xs font-medium transition-colors',
                moneda === m ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white')}>
              {m === 'todos' ? 'Todos' : m === 'EXT' ? 'USD (ext)' : m}
            </button>
          ))}
        </div>
        {/* Search */}
        <div className="relative flex-1 min-w-48">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="Buscar ticker..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg pl-8 pr-4 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <span className="text-xs text-gray-600">{filtered.length} instrumentos</span>
      </div>

      {filtered.length === 0 && (
        <div className="text-center text-gray-500 py-12 text-sm">Sin resultados</div>
      )}

      {filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full text-sm">
            <thead className="bg-gray-900 border-b border-gray-800">
              <tr>
                <th className="text-left px-4 py-3 text-gray-400 font-medium cursor-pointer hover:text-white" onClick={() => toggleSort('simbolo')}>
                  Ticker{sortBy === 'simbolo' ? (sortDir === 'desc' ? ' ↓' : ' ↑') : ''}
                </th>
                <th className="text-center px-4 py-3 text-gray-400 font-medium">Moneda</th>
                <th className="text-right px-4 py-3 text-gray-400 font-medium">Último</th>
                <th className="text-right px-4 py-3 text-gray-400 font-medium">Compra</th>
                <th className="text-right px-4 py-3 text-gray-400 font-medium">Venta</th>
                <SortTh col="variacion" label="Var%" />
                <SortTh col="varYTD" label="YTD" />
                <th className="text-right px-4 py-3 text-gray-400 font-medium whitespace-nowrap">52w Rango</th>
                <SortTh col="volEfectivo" label="Vol $" />
                <th className="text-right px-4 py-3 text-gray-400 font-medium">Ops</th>
                <th className="px-4 py-3 text-gray-400 font-medium">30d</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {filtered.map((c: any, i: number) => {
                const cur = curSymbol(c.moneda)
                const fmtPrice = (v: number) => v > 0
                  ? `${cur}${v.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`
                  : '—'
                return (
                  <tr key={i} className="hover:bg-gray-900/50 transition-colors">
                    <td className="px-4 py-2.5 font-bold text-yellow-300">{c.simbolo}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={clsx('text-xs px-1.5 py-0.5 rounded font-mono',
                        c.moneda === 'ARS' ? 'bg-blue-900/50 text-blue-300' :
                        c.moneda === 'USD' ? 'bg-green-900/50 text-green-300' :
                        'bg-purple-900/50 text-purple-300')}>
                        {c.moneda === 'EXT' ? 'USD ext' : c.moneda}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-white">{fmtPrice(c.ultimoPrecio)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-gray-400 text-xs">{fmtPrice(c.precioCompra)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-gray-400 text-xs">{fmtPrice(c.precioVenta)}</td>
                    <td className="px-4 py-2.5 text-right"><VarBadge value={c.variacion} /></td>
                    <td className="px-4 py-2.5 text-right"><VarBadge value={c.varYTD} /></td>
                    <td className="px-4 py-2.5 text-right text-gray-500 font-mono text-xs whitespace-nowrap">
                      {fmtPrice(c.min52w)} – {fmtPrice(c.max52w)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-400 font-mono text-xs">
                      {c.volEfectivo > 0
                        ? c.volEfectivo >= 1e6
                          ? `$${(c.volEfectivo / 1e6).toFixed(1)}M`
                          : `$${(c.volEfectivo / 1e3).toFixed(0)}K`
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-600 font-mono text-xs">{c.operaciones}</td>
                    <td className="px-4 py-2.5"><Sparkline data={c.sparkline30d} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

export default function RentaFija() {
  const [subtab, setSubtab] = useState<Subtab>('soberanos')
  const { data, isLoading, refetch } = useQuery({ queryKey: ['renta-fija-rava'], queryFn: getRentaFija })

  const soberanos: any[] = data?.data?.soberanos ?? []
  const corporativos: any[] = data?.data?.corporativos ?? []

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Landmark className="text-yellow-400" size={28} />
          <h1 className="text-2xl font-bold">Renta Fija</h1>
          <span className="bg-yellow-900/50 text-yellow-300 text-xs px-2 py-0.5 rounded-full">Rava Bursátil</span>
        </div>
        <button onClick={() => refetch()} className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors">
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      <div className="flex gap-1 bg-gray-900 rounded-xl p-1 w-fit mb-6">
        <button
          onClick={() => setSubtab('soberanos')}
          className={clsx('px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2',
            subtab === 'soberanos' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white')}>
          Soberanos
          {soberanos.length > 0 && (
            <span className={clsx('text-xs px-1.5 py-0.5 rounded font-mono',
              subtab === 'soberanos' ? 'bg-indigo-500 text-indigo-100' : 'bg-gray-800 text-gray-500')}>
              {soberanos.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setSubtab('corporativos')}
          className={clsx('px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2',
            subtab === 'corporativos' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white')}>
          Corporativos (ONs)
          {corporativos.length > 0 && (
            <span className={clsx('text-xs px-1.5 py-0.5 rounded font-mono',
              subtab === 'corporativos' ? 'bg-indigo-500 text-indigo-100' : 'bg-gray-800 text-gray-500')}>
              {corporativos.length}
            </span>
          )}
        </button>
      </div>

      {subtab === 'soberanos' && <BondTable items={soberanos} isLoading={isLoading} />}
      {subtab === 'corporativos' && <BondTable items={corporativos} isLoading={isLoading} />}

      <p className="text-xs text-gray-700 mt-3">Fuente: Rava Bursátil · T+2 · Precios diferidos</p>
    </div>
  )
}
