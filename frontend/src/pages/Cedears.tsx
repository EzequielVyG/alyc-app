import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCedears, getCedearsRava, getCedearsYahoo } from '../api/market'
import { BarChart2, RefreshCw, Search, TrendingUp, TrendingDown, ChevronDown, ChevronRight } from 'lucide-react'
import { useState, useMemo } from 'react'
import clsx from 'clsx'
import api from '../api/client'

const getRentaFija   = () => api.get('/market/renta-fija/rava').then(r => r.data)
const getCaracteristicas = () => api.get('/market/caracteristicas').then(r => r.data)

type Tab        = 'byma' | 'rava' | 'yahoo'
type RavaSubtab = 'cedears' | 'soberanos' | 'corporativos'
type InstrTipo  = 'cedear' | 'bono' | 'accion'

const TABS = [
  { key: 'byma'   as Tab, label: 'BYMA',          badge: 'ARS'       },
  { key: 'rava'   as Tab, label: 'Rava Bursátil',  badge: 'ARS + USD' },
  { key: 'yahoo'  as Tab, label: 'Yahoo Finance',  badge: 'USD'       },
]

// ── helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—'
    : `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
}

function fmtCap(v: number) {
  if (!v) return '—'
  if (v >= 1e12) return `$${(v/1e12).toFixed(1)}T`
  if (v >= 1e9)  return `$${(v/1e9 ).toFixed(1)}B`
  if (v >= 1e6)  return `$${(v/1e6 ).toFixed(1)}M`
  return `$${v}`
}

function fmtVol(v: number) {
  if (!v) return '—'
  if (v >= 1e9) return `$${(v/1e9).toFixed(1)}B`
  if (v >= 1e6) return `$${(v/1e6).toFixed(1)}M`
  if (v >= 1e3) return `$${(v/1e3).toFixed(0)}K`
  return `$${v}`
}

function fmtPrice(v: number, m: string) {
  if (!v) return '—'
  const prefix = m === 'ARS' ? '$' : 'u$s '
  return `${prefix}${v.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`
}

// ── micro components ─────────────────────────────────────────────────────────

function Sparkline({ data, w = 64, h = 22 }: { data: number[]; w?: number; h?: number }) {
  if (!data || data.length < 2) return <span className="text-gray-700 text-xs">—</span>
  const min = Math.min(...data), max = Math.max(...data), range = max - min || 1
  const pts = data.map((v, i) => `${(i/(data.length-1))*w},${h - ((v-min)/range)*h}`).join(' ')
  const up  = data[data.length-1] >= data[0]
  return (
    <svg width={w} height={h} className="overflow-visible shrink-0">
      <polyline points={pts} fill="none" stroke={up ? '#4ade80' : '#f87171'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}

function Pct({ v, bold }: { v: number; bold?: boolean }) {
  const c = v > 0 ? 'text-green-400' : v < 0 ? 'text-red-400' : 'text-gray-600'
  return <span className={clsx('font-mono text-xs', bold && 'font-semibold', c)}>{v > 0 ? '+' : ''}{v?.toFixed(2)}%</span>
}

function MonBadge({ m }: { m: string }) {
  return (
    <span className={clsx('text-xs px-1.5 py-0.5 rounded font-mono',
      m === 'ARS' ? 'bg-blue-900/40 text-blue-300' : 'bg-emerald-900/40 text-emerald-300')}>
      {m === 'EXT' ? 'USD' : m}
    </span>
  )
}

function LeyBadge({ ley }: { ley: string }) {
  if (!ley) return <span className="text-gray-600">—</span>
  return (
    <span className={clsx('text-xs px-1.5 py-0.5 rounded font-mono font-medium',
      ley === 'NY' ? 'bg-indigo-900/50 text-indigo-300' : 'bg-amber-900/40 text-amber-300')}>
      {ley}
    </span>
  )
}

function RsiBadge({ v }: { v: number }) {
  if (!v) return <span className="text-gray-600 font-mono text-xs">—</span>
  const color = v >= 70 ? 'text-red-400' : v <= 30 ? 'text-green-400' : 'text-gray-300'
  return <span className={clsx('font-mono text-xs font-medium', color)}>{v.toFixed(0)}</span>
}

function SignalBadge({ estado }: { estado: string }) {
  if (!estado) return null
  const buy = estado === 'C'
  return (
    <span className={clsx('text-xs px-1 py-0.5 rounded font-medium',
      buy ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400')}>
      {buy ? '▲' : '▼'}
    </span>
  )
}

function ParidadBadge({ v }: { v: number }) {
  if (!v) return <span className="text-gray-600 font-mono text-xs">—</span>
  const color = v >= 100 ? 'text-green-400' : v >= 80 ? 'text-yellow-400' : 'text-red-400'
  return <span className={clsx('font-mono text-xs font-medium', color)}>{v.toFixed(1)}%</span>
}

// ── expanded detail panel (secondary data) ───────────────────────────────────

function DetailPanel({ car, tipo, cols }: { car: any; tipo: InstrTipo; cols: number }) {
  if (!car) return null

  if (tipo === 'bono') {
    const b   = car.bono
    const ind = car.indicadores
    if (!b) return null
    return (
      <tr>
        <td colSpan={cols} className="p-0 border-t border-gray-800/40">
          <div className="px-6 py-4 bg-[#0b0f17] space-y-3">
            {/* Nombre completo */}
            {car.nombre && (
              <p className="text-xs text-gray-400 font-medium leading-snug">{car.nombre}</p>
            )}
            {/* Analytics grid */}
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-x-6 gap-y-3">
              {b.tir         > 0 && <Stat label="TIR"          v={`${b.tir.toFixed(2)}%`}
                vColor={b.tir > 15 ? 'text-red-400' : b.tir > 8 ? 'text-yellow-400' : 'text-green-400'} />}
              {b.dm          > 0 && <Stat label="Dur. Mod."    v={b.dm.toFixed(3)} />}
              {b.duration    > 0 && <Stat label="Duration"     v={b.duration.toFixed(3)} />}
              {b.convexity   > 0 && <Stat label="Convexity"    v={b.convexity.toFixed(2)} />}
              {b.valorTecnico> 0 && <Stat label="Val. Técnico" v={b.valorTecnico.toFixed(4)} />}
              {b.paridad     > 0 && <Stat label="Paridad"      v={`${b.paridad.toFixed(2)}%`}
                vColor={b.paridad >= 100 ? 'text-green-400' : b.paridad >= 80 ? 'text-yellow-400' : 'text-red-400'} />}
              {b.vencimiento       && <Stat label="Vencimiento" v={fmtDate(b.vencimiento)} vColor="text-sky-300" />}
              {b.ley               && <Stat label="Ley"          v={b.ley}
                vColor={b.ley === 'NY' ? 'text-indigo-400' : 'text-amber-300'} />}
              {b.tipo              && <Stat label="Tipo"         v={b.tipo} />}
            </div>
            {/* Indicadores */}
            {ind && (ind.rsi > 0 || ind.ma200 > 0) && (
              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1 border-t border-gray-800/50">
                {ind.rsi    > 0 && <Stat label="RSI"    v={ind.rsi.toFixed(1)}
                  vColor={ind.rsi >= 70 ? 'text-red-400' : ind.rsi <= 30 ? 'text-green-400' : 'text-gray-300'} />}
                {ind.ma200  > 0 && <Stat label="MA 200" v={ind.ma200.toLocaleString('es-AR',{maximumFractionDigits:0})} />}
                {ind.ma50   > 0 && <Stat label="MA 50"  v={ind.ma50 .toLocaleString('es-AR',{maximumFractionDigits:0})} />}
                {ind.macdEstado && <Stat label="MACD" v={ind.macdEstado === 'C' ? 'Compra' : 'Venta'}
                  vColor={ind.macdEstado === 'C' ? 'text-green-400' : 'text-red-400'} />}
                {ind.emaEstado  && <Stat label="EMA"  v={ind.emaEstado  === 'C' ? 'Compra' : 'Venta'}
                  vColor={ind.emaEstado  === 'C' ? 'text-green-400' : 'text-red-400'} />}
              </div>
            )}
          </div>
        </td>
      </tr>
    )
  }

  // CEDEAR / accion
  const hasMet = car.metricas  && (car.metricas.forwardPe || car.metricas.roe || car.metricas.roa || car.metricas.profitMargin)
  const hasInd = car.indicadores && (car.indicadores.ma50 || car.indicadores.ma200)
  if (!hasMet && !hasInd) return null

  return (
    <tr>
      <td colSpan={cols} className="p-0 border-t border-gray-800/40">
        <div className="px-6 py-3 bg-[#0d1117] flex flex-wrap gap-x-8 gap-y-3">
          {hasMet && <>
            {car.metricas.forwardPe   > 0 && <Field label="P/E Fwd"    v={car.metricas.forwardPe.toFixed(1)} />}
            {car.metricas.roe        !== 0 && <Field label="ROE"         v={`${(car.metricas.roe*100).toFixed(1)}%`} />}
            {car.metricas.roa        !== 0 && <Field label="ROA"         v={`${(car.metricas.roa*100).toFixed(1)}%`} />}
            {car.metricas.profitMargin!== 0 && <Field label="Margen neto" v={`${(car.metricas.profitMargin*100).toFixed(1)}%`} />}
            {car.metricas.industria        && <Field label="Industria"   v={car.metricas.industria} />}
          </>}
          {hasInd && <>
            {car.indicadores.ma50  > 0 && <Field label="MA 50"  v={car.indicadores.ma50 .toLocaleString('es-AR',{maximumFractionDigits:2})} />}
            {car.indicadores.ma200 > 0 && <Field label="MA 200" v={car.indicadores.ma200.toLocaleString('es-AR',{maximumFractionDigits:2})} />}
          </>}
        </div>
      </td>
    </tr>
  )
}

function Stat({ label, v, vColor = 'text-gray-200' }: { label: string; v: string; vColor?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-gray-600 uppercase tracking-wider font-medium" style={{fontSize:'9px'}}>{label}</span>
      <span className={clsx('text-xs font-mono font-semibold', vColor)}>{v}</span>
    </div>
  )
}

function Field({ label, v }: { label: string; v: React.ReactNode }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-gray-600 uppercase tracking-wider" style={{fontSize:'10px'}}>{label}</span>
      <span className="font-mono text-gray-300 font-medium">{v}</span>
    </span>
  )
}

// ── CEDEARs table ─────────────────────────────────────────────────────────────
// Columns: ▶ · Ticker · Mon · Último · Var% · MTD · YTD · Ratio · Subyacente · Sector · P/E · Mkt Cap · RSI · MACD · Vol$ · 30d

function CedearTable({ items, car, carLoading }: { items: any[]; car: Record<string,any>; carLoading?: boolean }) {
  const [search,  setSearch]  = useState('')
  const [moneda,  setMoneda]  = useState('todos')
  const [sortBy,  setSortBy]  = useState<'volEfectivo'|'variacion'|'varYTD'>('volEfectivo')
  const [sortDir, setSortDir] = useState<'asc'|'desc'>('desc')
  const [exp, setExp] = useState<string|null>(null)

  const monedas = useMemo(() => ['todos', ...Array.from(new Set(items.map((x:any) => x.moneda))).sort()], [items])

  const filtered = useMemo(() => {
    let r = items
    if (moneda !== 'todos') r = r.filter((x:any) => x.moneda === moneda)
    if (search) r = r.filter((x:any) => x.simbolo?.toLowerCase().includes(search.toLowerCase()))
    return [...r].sort((a:any,b:any) => sortDir === 'desc' ? b[sortBy]-a[sortBy] : a[sortBy]-b[sortBy])
  }, [items, moneda, search, sortBy, sortDir])

  const toggle = (s: string) => setExp(e => e === s ? null : s)
  const S = ({ col, lbl }: {col: typeof sortBy; lbl: string}) => (
    <th className="text-right px-3 py-3 text-gray-500 font-medium cursor-pointer hover:text-white select-none whitespace-nowrap text-xs"
      onClick={() => { if (sortBy===col) setSortDir(d=>d==='desc'?'asc':'desc'); else {setSortBy(col);setSortDir('desc')} }}>
      {lbl}{sortBy===col ? sortDir==='desc' ? ' ↓':' ↑':''}
    </th>
  )
  const COLS = 16

  return (
    <>
      <TableControls monedas={monedas} moneda={moneda} setMoneda={setMoneda} search={search} setSearch={setSearch} count={filtered.length} />
      {filtered.length === 0 && <Empty />}
      {filtered.length > 0 && (
      <div className="overflow-x-auto rounded-xl border border-gray-800">
        <table className="w-full text-sm">
          <thead className="bg-gray-900 border-b border-gray-800 text-xs">
            <tr>
              <th className="w-5 px-2 py-3"/>
              <th className="text-left px-4 py-3 text-gray-500 font-medium">Ticker</th>
              <th className="px-3 py-3 text-gray-500 font-medium">Mon.</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Último</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Cmp / Vta</th>
              <S col="variacion" lbl="Var%" />
              <th className="text-right px-3 py-3 text-gray-500 font-medium">MTD</th>
              <S col="varYTD" lbl="YTD" />
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Ratio</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Subyacente</th>
              <th className="text-left  px-3 py-3 text-gray-500 font-medium">Sector</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">P/E</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Mkt Cap</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">RSI</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Señal</th>
              <S col="volEfectivo" lbl="Vol $" />
              <th className="px-3 py-3 text-gray-500 font-medium">30d</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/60">
            {filtered.map((c:any) => {
              const ex  = exp === c.simbolo
              const cr  = car[c.simbolo]
              return (
                <React.Fragment key={c.simbolo}>
                  <tr onClick={() => cr && toggle(c.simbolo)}
                    className={clsx('transition-colors text-xs', cr ? 'cursor-pointer':'', ex ? 'bg-gray-900/70':'hover:bg-gray-900/40')}>
                    <td className="px-2 text-center text-gray-700">
                      {cr ? ex ? <ChevronDown size={12} className="text-indigo-400"/> : <ChevronRight size={12}/> : null}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-indigo-300 font-mono">{c.simbolo}</td>
                    <td className="px-3 py-2.5 text-center"><MonBadge m={c.moneda}/></td>
                    <td className="px-3 py-2.5 text-right font-mono text-white">{fmtPrice(c.ultimoPrecio, c.moneda)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-gray-500 whitespace-nowrap">
                      {fmtPrice(c.precioCompra,c.moneda)} <span className="text-gray-700">/</span> {fmtPrice(c.precioVenta,c.moneda)}
                    </td>
                    <td className="px-3 py-2.5 text-right"><Pct v={c.variacion} bold/></td>
                    <td className="px-3 py-2.5 text-right"><Pct v={c.varMTD}/></td>
                    <td className="px-3 py-2.5 text-right"><Pct v={c.varYTD}/></td>
                    <td className="px-3 py-2.5 text-right font-mono text-gray-400">{cr?.cedear?.ratio || '—'}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-gray-300">{cr?.cedear?.subyacente || '—'}</td>
                    <td className="px-3 py-2.5 text-left text-gray-400 max-w-[110px] truncate">{cr?.metricas?.sector || '—'}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-gray-300">{cr?.metricas?.pe > 0 ? cr.metricas.pe.toFixed(1) : '—'}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-yellow-300/80">{fmtCap(cr?.metricas?.marketCap)}</td>
                    <td className="px-3 py-2.5 text-right"><RsiBadge v={cr?.indicadores?.rsi}/></td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="inline-flex gap-0.5">
                        <SignalBadge estado={cr?.indicadores?.macdEstado}/>
                        <SignalBadge estado={cr?.indicadores?.emaEstado}/>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-gray-500">{fmtVol(c.volEfectivo)}</td>
                    <td className="px-3 py-2.5"><Sparkline data={c.sparkline30d} w={64} h={20}/></td>
                  </tr>
                  {ex && <DetailPanel car={cr} tipo="cedear" cols={COLS}/>}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      )}
    </>
  )
}

// ── Bonos table ───────────────────────────────────────────────────────────────
// Columns: ▶ · Ticker · Mon · Último · Var% · YTD · TIR · DM · Paridad · Vencimiento · Ley · RSI · MACD · Vol$ · 30d

function BonoTable({ items, car, carLoading, tickerColor }: { items: any[]; car: Record<string,any>; carLoading?: boolean; tickerColor: string }) {
  const [search,  setSearch]  = useState('')
  const [moneda,  setMoneda]  = useState('todos')
  const [sortBy,  setSortBy]  = useState<'volEfectivo'|'variacion'|'varYTD'>('volEfectivo')
  const [sortDir, setSortDir] = useState<'asc'|'desc'>('desc')
  const [exp, setExp] = useState<string|null>(null)

  const monedas = useMemo(() => ['todos', ...Array.from(new Set(items.map((x:any) => x.moneda))).sort()], [items])

  const filtered = useMemo(() => {
    let r = items
    if (moneda !== 'todos') r = r.filter((x:any) => x.moneda === moneda)
    if (search) r = r.filter((x:any) => x.simbolo?.toLowerCase().includes(search.toLowerCase()))
    return [...r].sort((a:any,b:any) => sortDir==='desc' ? b[sortBy]-a[sortBy] : a[sortBy]-b[sortBy])
  }, [items, moneda, search, sortBy, sortDir])

  const toggle = (s: string) => setExp(e => e === s ? null : s)
  const S = ({ col, lbl }: {col: typeof sortBy; lbl: string}) => (
    <th className="text-right px-3 py-3 text-gray-500 font-medium cursor-pointer hover:text-white select-none whitespace-nowrap text-xs"
      onClick={() => { if (sortBy===col) setSortDir(d=>d==='desc'?'asc':'desc'); else {setSortBy(col);setSortDir('desc')} }}>
      {lbl}{sortBy===col ? sortDir==='desc' ? ' ↓':' ↑':''}
    </th>
  )
  const COLS = 15

  return (
    <>
      <TableControls monedas={monedas} moneda={moneda} setMoneda={setMoneda} search={search} setSearch={setSearch} count={filtered.length} />
      {filtered.length === 0 && <Empty />}
      {filtered.length > 0 && (
      <div className="overflow-x-auto rounded-xl border border-gray-800">
        <table className="w-full text-sm">
          <thead className="bg-gray-900 border-b border-gray-800 text-xs">
            <tr>
              <th className="w-5 px-2 py-3"/>
              <th className="text-left px-4 py-3 text-gray-500 font-medium">Ticker</th>
              <th className="px-3 py-3 text-gray-500 font-medium">Mon.</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Último</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Cmp / Vta</th>
              <S col="variacion" lbl="Var%"/>
              <S col="varYTD"    lbl="YTD"/>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">TIR</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">DM</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Paridad</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Vencimiento</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">Ley</th>
              <th className="text-right px-3 py-3 text-gray-500 font-medium">RSI</th>
              <S col="volEfectivo" lbl="Vol $"/>
              <th className="px-3 py-3 text-gray-500 font-medium">30d</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/60">
            {filtered.map((c:any) => {
              const ex = exp === c.simbolo
              const cr = car[c.simbolo]
              const b  = cr?.bono
              return (
                <React.Fragment key={c.simbolo}>
                  <tr onClick={() => cr && toggle(c.simbolo)}
                    className={clsx('transition-colors text-xs', cr ? 'cursor-pointer':'', ex ? 'bg-gray-900/70':'hover:bg-gray-900/40')}>
                    <td className="px-2 text-center text-gray-700">
                      {cr ? ex ? <ChevronDown size={12} className="text-yellow-400"/> : <ChevronRight size={12}/> : null}
                    </td>
                    <td className="px-4 py-2 min-w-[160px]">
                      <span className={clsx('font-bold font-mono text-xs', tickerColor)}>{c.simbolo}</span>
                      {cr?.nombre && (
                        <p className="text-gray-600 text-xs leading-tight mt-0.5 max-w-[220px] line-clamp-2">{cr.nombre}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center"><MonBadge m={c.moneda}/></td>
                    <td className="px-3 py-2.5 text-right font-mono text-white">{fmtPrice(c.ultimoPrecio, c.moneda)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-gray-500 whitespace-nowrap">
                      {fmtPrice(c.precioCompra,c.moneda)} <span className="text-gray-700">/</span> {fmtPrice(c.precioVenta,c.moneda)}
                    </td>
                    <td className="px-3 py-2.5 text-right"><Pct v={c.variacion} bold/></td>
                    <td className="px-3 py-2.5 text-right"><Pct v={c.varYTD}/></td>
                    <td className="px-3 py-2.5 text-right font-mono">
                      {carLoading
                        ? <RefreshCw size={10} className="animate-spin text-gray-700 inline"/>
                        : b?.tir > 0
                          ? <span className={clsx('font-medium', b.tir > 15 ? 'text-red-400' : b.tir > 8 ? 'text-yellow-400' : 'text-green-400')}>{b.tir.toFixed(2)}%</span>
                          : <span className="text-gray-600">—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-gray-300">{b?.dm > 0 ? b.dm.toFixed(2) : '—'}</td>
                    <td className="px-3 py-2.5 text-right"><ParidadBadge v={b?.paridad}/></td>
                    <td className="px-3 py-2.5 text-right font-mono text-sky-300/80 whitespace-nowrap">{fmtDate(b?.vencimiento)}</td>
                    <td className="px-3 py-2.5 text-right"><LeyBadge ley={b?.ley}/></td>
                    <td className="px-3 py-2.5 text-right"><RsiBadge v={cr?.indicadores?.rsi}/></td>
                    <td className="px-3 py-2.5 text-right font-mono text-gray-500">{fmtVol(c.volEfectivo)}</td>
                    <td className="px-3 py-2.5"><Sparkline data={c.sparkline30d} w={64} h={20}/></td>
                  </tr>
                  {ex && <DetailPanel car={cr} tipo="bono" cols={COLS}/>}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      )}
    </>
  )
}

// ── shared controls ───────────────────────────────────────────────────────────

function TableControls({ monedas, moneda, setMoneda, search, setSearch, count }: {
  monedas: string[]; moneda: string; setMoneda: (v:string)=>void
  search: string; setSearch: (v:string)=>void; count: number
}) {
  return (
    <div className="flex items-center gap-3 mb-3 flex-wrap">
      {monedas.length > 2 && (
        <div className="flex gap-1 bg-gray-900 rounded-lg p-1">
          {monedas.map(m => (
            <button key={m} onClick={() => setMoneda(m)}
              className={clsx('px-2.5 py-1 rounded text-xs font-medium transition-colors',
                moneda===m ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white')}>
              {m==='todos' ? 'Todos' : m==='EXT' ? 'USD ext' : m}
            </button>
          ))}
        </div>
      )}
      <div className="relative flex-1 min-w-36">
        <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600"/>
        <input type="text" placeholder="Buscar ticker…" value={search} onChange={e=>setSearch(e.target.value)}
          className="w-full bg-gray-900 border border-gray-800 rounded-lg pl-8 pr-4 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"/>
      </div>
      <span className="text-xs text-gray-700">{count} instrumentos</span>
    </div>
  )
}

function Empty() {
  return <div className="text-center text-gray-600 py-10 text-sm">Sin resultados</div>
}

// ── tabs ──────────────────────────────────────────────────────────────────────

function BymaTab() {
  const [search, setSearch] = useState('')
  const { data, isLoading, refetch } = useQuery({ queryKey: ['cedears-byma'], queryFn: getCedears })
  const items: any[] = data?.data ?? []
  const filtered = useMemo(() =>
    items.filter(c => !search || c.simbolo?.toLowerCase().includes(search.toLowerCase())), [items, search])

  return (
    <>
      <div className="flex items-center gap-3 mb-3">
        <div className="relative flex-1 max-w-xs">
          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600"/>
          <input type="text" placeholder="Buscar ticker…" value={search} onChange={e=>setSearch(e.target.value)}
            className="w-full bg-gray-900 border border-gray-800 rounded-lg pl-8 pr-4 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"/>
        </div>
        <span className="text-xs text-gray-700">{items.length} items</span>
        <button onClick={()=>refetch()} className="text-gray-600 hover:text-white transition-colors ml-auto"><RefreshCw size={13}/></button>
      </div>
      {isLoading && <Spin/>}
      {!isLoading && filtered.length === 0 && <Empty/>}
      {filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full text-xs">
            <thead className="bg-gray-900 border-b border-gray-800">
              <tr>
                <th className="text-left px-4 py-3 text-gray-500 font-medium">Ticker</th>
                <th className="text-right px-4 py-3 text-gray-500 font-medium">Último</th>
                <th className="text-right px-4 py-3 text-gray-500 font-medium">Var %</th>
                <th className="text-right px-4 py-3 text-gray-500 font-medium">Volumen</th>
                <th className="text-right px-4 py-3 text-gray-500 font-medium">Ratio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {filtered.map((c:any,i:number) => (
                <tr key={i} className="hover:bg-gray-900/40 transition-colors">
                  <td className="px-4 py-2.5 font-bold text-indigo-300 font-mono">{c.simbolo ?? '—'}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-white">
                    {c.ultimoPrecio != null ? `$${c.ultimoPrecio.toLocaleString('es-AR')}` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right"><Pct v={c.variacionPorcentual ?? c.variacion ?? 0}/></td>
                  <td className="px-4 py-2.5 text-right text-gray-500 font-mono">
                    {c.cantidadOperada != null ? c.cantidadOperada.toLocaleString('es-AR') : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-600 font-mono">{c.ratio ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function RavaTab({ car, carLoading }: { car: Record<string,any>; carLoading: boolean }) {
  const [subtab, setSubtab] = useState<RavaSubtab>('cedears')

  const { data: cedearsData, isLoading: loadCedears, refetch: refCedears } = useQuery({ queryKey: ['cedears-rava'],    queryFn: getCedearsRava  })
  const { data: rfData,      isLoading: loadRf,      refetch: refRf      } = useQuery({ queryKey: ['renta-fija-rava'], queryFn: getRentaFija    })

  const cedears:      any[] = cedearsData?.data          ?? []
  const soberanos:    any[] = rfData?.data?.soberanos    ?? []
  const corporativos: any[] = rfData?.data?.corporativos ?? []

  const subtabs = [
    { key: 'cedears'     as RavaSubtab, label: 'CEDEARs',           count: cedears.length     },
    { key: 'soberanos'   as RavaSubtab, label: 'Soberanos',         count: soberanos.length   },
    { key: 'corporativos'as RavaSubtab, label: 'Corporativos (ONs)',count: corporativos.length },
  ]

  const loading = subtab==='cedears' ? loadCedears : loadRf
  const refetch = subtab==='cedears' ? refCedears  : refRf

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <div className="flex gap-1 bg-gray-800 rounded-lg p-1">
          {subtabs.map(s => (
            <button key={s.key} onClick={()=>setSubtab(s.key)}
              className={clsx('px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1.5',
                subtab===s.key ? 'bg-gray-600 text-white':'text-gray-400 hover:text-white')}>
              {s.label}
              {s.count > 0 && (
                <span className={clsx('text-xs px-1 rounded font-mono',
                  subtab===s.key ? 'bg-gray-500 text-gray-200':'bg-gray-700 text-gray-600')}>
                  {s.count}
                </span>
              )}
            </button>
          ))}
        </div>
        <button onClick={()=>refetch()} className="text-gray-600 hover:text-white transition-colors"><RefreshCw size={13}/></button>
      </div>

      {loading && <Spin/>}
      {!loading && subtab==='cedears'      && <CedearTable items={cedears}      car={car} carLoading={carLoading}/>}
      {!loading && subtab==='soberanos'    && <BonoTable   items={soberanos}    car={car} carLoading={carLoading} tickerColor="text-yellow-300"/>}
      {!loading && subtab==='corporativos' && <BonoTable   items={corporativos} car={car} carLoading={carLoading} tickerColor="text-orange-300"/>}

      <p className="text-xs text-gray-700 mt-2">Rava Bursátil · T+2 · Diferidos · <span className="text-gray-600">clic en fila para más detalle</span></p>
    </>
  )
}

function YahooTab({ car }: { car: Record<string,any> }) {
  const [search, setSearch] = useState('')
  const { data, isLoading, refetch } = useQuery({ queryKey: ['cedears-yahoo'], queryFn: getCedearsYahoo })
  const [exp, setExp] = useState<string|null>(null)
  const items: any[] = data?.data ?? []
  const filtered = useMemo(() =>
    [...items.filter(c => !search ||
      c.simbolo?.toLowerCase().includes(search.toLowerCase()) ||
      c.nombre?.toLowerCase().includes(search.toLowerCase()))
    ].sort((a,b) => Math.abs(b.variacion)-Math.abs(a.variacion)),
  [items, search])

  const toggle = (s: string) => setExp(e => e===s ? null : s)

  return (
    <>
      <div className="flex items-center gap-3 mb-3">
        <div className="relative flex-1 max-w-xs">
          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600"/>
          <input type="text" placeholder="Buscar ticker…" value={search} onChange={e=>setSearch(e.target.value)}
            className="w-full bg-gray-900 border border-gray-800 rounded-lg pl-8 pr-4 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"/>
        </div>
        <span className="text-xs text-gray-700">{items.length} items</span>
        <button onClick={()=>refetch()} className="text-gray-600 hover:text-white transition-colors ml-auto"><RefreshCw size={13}/></button>
      </div>
      {isLoading && <Spin/>}
      {!isLoading && filtered.length===0 && <Empty/>}
      {filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full text-xs">
            <thead className="bg-gray-900 border-b border-gray-800">
              <tr>
                <th className="w-5 px-2 py-3"/>
                <th className="text-left px-4 py-3 text-gray-500 font-medium">Ticker</th>
                <th className="text-left px-4 py-3 text-gray-500 font-medium">Empresa</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">Precio USD</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">Ant.</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">Var %</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">Ratio</th>
                <th className="text-left  px-3 py-3 text-gray-500 font-medium">Sector</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">P/E</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">Mkt Cap</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">RSI</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">Señal</th>
                <th className="text-right px-3 py-3 text-gray-500 font-medium">YF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {filtered.map((c:any) => {
                const ex = exp===c.simbolo
                const cr = car[c.simbolo]
                return (
                  <React.Fragment key={c.simbolo}>
                    <tr onClick={()=>cr && toggle(c.simbolo)}
                      className={clsx('transition-colors', cr?'cursor-pointer':'', ex?'bg-gray-900/70':'hover:bg-gray-900/40')}>
                      <td className="px-2 text-center text-gray-700">
                        {cr ? ex ? <ChevronDown size={12} className="text-indigo-400"/> : <ChevronRight size={12}/> : null}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-indigo-300 font-mono">{c.simbolo}</td>
                      <td className="px-4 py-2.5 text-gray-400 max-w-[140px] truncate">{c.nombre||'—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-white">{c.precioUSD!=null ? `$${c.precioUSD.toFixed(2)}`:'—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-gray-600">{c.anteriorUSD!=null ? `$${c.anteriorUSD.toFixed(2)}`:'—'}</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className={clsx('inline-flex items-center gap-0.5 font-mono font-semibold',
                          c.variacion>0?'text-green-400':c.variacion<0?'text-red-400':'text-gray-600')}>
                          {c.variacion>0?<TrendingUp size={10}/>:c.variacion<0?<TrendingDown size={10}/>:null}
                          {c.variacion>0?'+':''}{c.variacion?.toFixed(2)}%
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-gray-400">{cr?.cedear?.ratio||'—'}</td>
                      <td className="px-3 py-2.5 text-left text-gray-400 max-w-[100px] truncate">{cr?.metricas?.sector||'—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-gray-300">{cr?.metricas?.pe>0 ? cr.metricas.pe.toFixed(1):'—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-yellow-300/80">{fmtCap(cr?.metricas?.marketCap)}</td>
                      <td className="px-3 py-2.5 text-right"><RsiBadge v={cr?.indicadores?.rsi}/></td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="inline-flex gap-0.5">
                          <SignalBadge estado={cr?.indicadores?.macdEstado}/>
                          <SignalBadge estado={cr?.indicadores?.emaEstado}/>
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right text-gray-700 font-mono">{c.yahooTicker}</td>
                    </tr>
                    {ex && <DetailPanel car={cr} tipo="cedear" cols={13}/>}
                  </React.Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-gray-700 mt-2">Yahoo Finance · USD · Ordenados por mayor movimiento</p>
    </>
  )
}

function Spin() {
  return <div className="flex items-center gap-2 text-gray-600 py-8 text-sm"><RefreshCw size={15} className="animate-spin"/> Cargando…</div>
}

// ── page ──────────────────────────────────────────────────────────────────────

export default function Cedears() {
  const [tab, setTab] = useState<Tab>('byma')

  // Pre-fetch características at page level so data is ready by the time any subtab renders
  const { data: carData, isLoading: carLoading } = useQuery({
    queryKey: ['caracteristicas'],
    queryFn: getCaracteristicas,
    staleTime: 5 * 60 * 1000,
  })
  const car: Record<string,any> = carData?.data ?? {}

  return (
    <div className="p-6 max-w-screen-2xl mx-auto">
      <div className="flex items-center gap-3 mb-5">
        <BarChart2 className="text-indigo-400" size={26}/>
        <h1 className="text-xl font-bold">CEDEARs</h1>
      </div>

      <div className="flex gap-1 bg-gray-900 rounded-xl p-1 w-fit mb-5">
        {TABS.map(t => (
          <button key={t.key} onClick={()=>setTab(t.key)}
            className={clsx('px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2',
              tab===t.key ? 'bg-indigo-600 text-white':'text-gray-400 hover:text-white')}>
            {t.label}
            <span className={clsx('text-xs px-1.5 py-0.5 rounded font-mono',
              tab===t.key ? 'bg-indigo-500 text-indigo-100':'bg-gray-800 text-gray-500')}>
              {t.badge}
            </span>
          </button>
        ))}
      </div>

      {tab==='byma'  && <BymaTab/>}
      {tab==='rava'  && <RavaTab  car={car} carLoading={carLoading}/>}
      {tab==='yahoo' && <YahooTab car={car}/>}
    </div>
  )
}
