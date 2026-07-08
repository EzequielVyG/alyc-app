import { useQuery } from '@tanstack/react-query'
import { getDollars } from '../api/market'
import StatCard from '../components/StatCard'
import { TrendingUp, AlertCircle, RefreshCw } from 'lucide-react'
import clsx from 'clsx'
import api from '../api/client'

const getIndicesRava = () => api.get('/market/indices/rava').then(r => r.data)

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
  const w = 60, h = 20
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ')
  const isUp = data[data.length - 1] >= data[0]
  return (
    <svg width={w} height={h} className="shrink-0">
      <polyline points={pts} fill="none" stroke={isUp ? '#4ade80' : '#f87171'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const GROUP_COLORS: Record<string, string> = {
  Argentina: 'text-sky-400',
  Globales: 'text-indigo-400',
  Commodities: 'text-yellow-400',
  Tasas: 'text-purple-400',
}

function IndexCard({ item }: { item: any }) {
  const pos = item.variacion > 0, neg = item.variacion < 0
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center justify-between gap-3 hover:border-gray-700 transition-colors">
      <div className="min-w-0">
        <p className="text-xs text-gray-400 font-medium truncate">{item.nombre}</p>
        <p className="text-base font-bold text-white font-mono mt-0.5">
          {item.ultimo?.toLocaleString('es-AR', { maximumFractionDigits: 2 })}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <VarBadge value={item.variacion} />
          {item.varYTD !== 0 && (
            <span className="text-xs text-gray-600">YTD <VarBadge value={item.varYTD} /></span>
          )}
        </div>
      </div>
      <Sparkline data={item.sparkline30d} />
    </div>
  )
}

export default function Dashboard() {
  const { data: dollars, isLoading: loadingDollars, error: errDollars } = useQuery({
    queryKey: ['dollars'],
    queryFn: getDollars,
  })
  const { data: indicesData, isLoading: loadingIndices, refetch: refetchIndices } = useQuery({
    queryKey: ['indices-rava'],
    queryFn: getIndicesRava,
  })

  const groups: Record<string, any[]> = indicesData?.data ?? {}

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <TrendingUp className="text-indigo-400" size={28} />
        <h1 className="text-2xl font-bold">Mercado</h1>
      </div>

      {/* Dollar rates */}
      <section className="mb-8">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Tipos de Cambio</h2>
        {loadingDollars && (
          <div className="flex items-center gap-2 text-gray-500"><RefreshCw size={16} className="animate-spin" /> Cargando...</div>
        )}
        {errDollars && (
          <div className="flex items-center gap-2 text-red-400"><AlertCircle size={16} /> Error al cargar cotizaciones</div>
        )}
        {dollars?.data && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {Object.entries(dollars.data as Record<string, any>).map(([key, val]) => (
              !val?.error && (
                <StatCard
                  key={key}
                  label={val?.name ?? key}
                  value={val?.sell != null ? `$${val.sell.toLocaleString('es-AR')}` : 'N/A'}
                  sub={val?.buy != null ? `Compra: $${val.buy.toLocaleString('es-AR')}` : ''}
                  trend="neutral"
                />
              )
            ))}
          </div>
        )}
      </section>

      {/* Indices */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Índices</h2>
          <button onClick={() => refetchIndices()} className="text-gray-600 hover:text-white transition-colors">
            <RefreshCw size={13} />
          </button>
        </div>

        {loadingIndices && (
          <div className="flex items-center gap-2 text-gray-500"><RefreshCw size={16} className="animate-spin" /> Cargando...</div>
        )}

        {Object.entries(groups).map(([grupo, items]) => (
          items.length > 0 && (
            <div key={grupo} className="mb-6">
              <h3 className={clsx('text-xs font-semibold uppercase tracking-wider mb-2', GROUP_COLORS[grupo] ?? 'text-gray-400')}>
                {grupo}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2">
                {items.map((item: any) => <IndexCard key={item.nombre} item={item} />)}
              </div>
            </div>
          )
        ))}

        {!loadingIndices && Object.keys(groups).length > 0 && (
          <p className="text-xs text-gray-700 mt-1">Fuente: Rava Bursátil · Precios diferidos</p>
        )}
      </section>
    </div>
  )
}
