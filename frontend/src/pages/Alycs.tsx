import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAlycs, compareCommissions, getAlycFci, getAlycComisiones, getAlycSanciones } from '../api/alycs'
import {
  Building2, RefreshCw, ExternalLink, CheckCircle, XCircle,
  Zap, ChevronDown, ChevronUp, TrendingUp, DollarSign, ShieldAlert,
} from 'lucide-react'
import clsx from 'clsx'

// ── helpers ───────────────────────────────────────────────────────────────────

const INSTRUMENTS = [
  { key: 'cedears', label: 'CEDEARs' },
  { key: 'acciones', label: 'Acciones' },
  { key: 'bonos', label: 'Bonos' },
  { key: 'fci', label: 'FCI' },
]

const CATEGORIA_LABEL: Record<string,string> = {
  mercado_dinero: 'Money Market',
  renta_fija: 'Renta Fija',
  renta_variable: 'Renta Variable',
}
const CATEGORIA_COLOR: Record<string,string> = {
  mercado_dinero: 'bg-blue-900/50 text-blue-300',
  renta_fija: 'bg-yellow-900/50 text-yellow-300',
  renta_variable: 'bg-green-900/50 text-green-300',
}

function CommBadge({ value }: { value: number | undefined }) {
  if (value == null) return <span className="text-gray-500">N/A</span>
  if (value === 0) return <span className="text-green-400 font-bold">0%</span>
  return (
    <span className={clsx('font-mono font-semibold',
      value <= 0.25 ? 'text-green-400' : value <= 0.5 ? 'text-yellow-400' : 'text-red-400')}>
      {value}%
    </span>
  )
}

function SectionToggle({ icon, label, badge, open, onToggle, badgeColor = 'text-gray-500' }: {
  icon: React.ReactNode; label: string; badge?: string; open: boolean
  onToggle: () => void; badgeColor?: string
}) {
  return (
    <button onClick={onToggle}
      className="w-full flex items-center justify-between text-xs text-gray-500 hover:text-white transition-colors border-t border-gray-800 pt-3 mt-3">
      <span className="flex items-center gap-1.5">
        {icon}
        {label}
        {badge && <span className={clsx('ml-1 font-mono', badgeColor)}>{badge}</span>}
      </span>
      {open ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}
    </button>
  )
}

function Spin() {
  return <div className="flex items-center gap-2 text-xs text-gray-600 py-2"><RefreshCw size={11} className="animate-spin"/> Cargando…</div>
}

// ── FCI section ───────────────────────────────────────────────────────────────

function FciSection({ alycId }: { alycId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['alyc-fci', alycId],
    queryFn: () => getAlycFci(alycId),
  })
  const items: any[] = data?.data ?? []

  if (isLoading) return <Spin/>
  if (!items.length) return <p className="text-xs text-gray-600 py-2">Sin FCI propios registrados para esta ALYC.</p>

  return (
    <div className="space-y-1.5 mt-2">
      {items.map((f: any, i: number) => (
        <div key={i} className="bg-gray-800/50 rounded-lg px-3 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">{f.nombre}</p>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className={clsx('text-xs px-1.5 py-0.5 rounded', CATEGORIA_COLOR[f.categoria] ?? 'bg-gray-800 text-gray-400')}>
                {CATEGORIA_LABEL[f.categoria] ?? f.categoria}
              </span>
              {f.horizonte && <span className="text-xs text-gray-600">{f.horizonte}</span>}
              {f.clases_disponibles?.length > 1 && (
                <span className="text-xs text-gray-600">{f.clases_disponibles.length} clases</span>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs text-gray-300 font-mono">VCP {f.vcp?.toLocaleString('es-AR', { maximumFractionDigits: 2 })}</p>
            {f.patrimonio > 0 && (
              <p className="text-xs text-gray-600">${(f.patrimonio / 1e9).toFixed(2)}B</p>
            )}
          </div>
        </div>
      ))}
      <p className="text-xs text-gray-700 pt-1">CAFCI vía ArgentinaDatos · {items[0]?.fecha}</p>
    </div>
  )
}

// ── Comisiones section ────────────────────────────────────────────────────────

function ComisionesSection({ alycId }: { alycId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['alyc-comisiones', alycId],
    queryFn: () => getAlycComisiones(alycId),
  })

  if (isLoading) return <Spin/>
  const c = data?.data
  if (!c || Object.keys(c).length === 0)
    return <p className="text-xs text-gray-600 py-2">Sin datos de comisiones disponibles.</p>

  const operacion: any[] = c.operacion ?? []
  const acreencias: any[] = c.acreencias ?? []
  const transferencias: any[] = c.transferencias ?? []
  const notas: string[] = c.notas ?? []
  const faq: any[] = c.faq ?? []

  return (
    <div className="mt-2 space-y-3 text-xs">
      {/* Operación */}
      {operacion.length > 0 && (
        <div>
          <p className="text-gray-500 uppercase tracking-wider mb-1.5" style={{fontSize:'10px'}}>Compraventa</p>
          <div className="space-y-1.5">
            {operacion.map((op: any, i: number) => (
              <div key={i} className="bg-gray-800/50 rounded-lg overflow-hidden">
                <p className="text-gray-300 font-medium px-3 py-1.5 bg-gray-800/60">{op.instrumento}</p>
                <table className="w-full">
                  <tbody className="divide-y divide-gray-800/40">
                    {op.tiers?.map((t: any, j: number) => (
                      <tr key={j} className="hover:bg-gray-800/30">
                        <td className="px-3 py-1.5 text-gray-400">{t.nombre}</td>
                        <td className="px-3 py-1.5 text-gray-600">{t.rango}</td>
                        <td className="px-3 py-1.5 text-right font-mono font-semibold">
                          <span className={clsx(
                            t.comision === 'Sin cargo' || t.comision === '0%' ? 'text-green-400' :
                            parseFloat(t.comision) <= 0.3 ? 'text-yellow-400' : 'text-gray-200'
                          )}>{t.comision}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Acreencias */}
      {acreencias.length > 0 && (
        <div>
          <p className="text-gray-500 uppercase tracking-wider mb-1.5" style={{fontSize:'10px'}}>Acreencias (cobro de renta / dividendos)</p>
          <div className="bg-gray-800/50 rounded-lg overflow-hidden">
            <table className="w-full">
              <tbody className="divide-y divide-gray-800/40">
                {acreencias.map((a: any, i: number) => (
                  <tr key={i}>
                    <td className="px-3 py-1.5 text-gray-400">{a.concepto}</td>
                    <td className="px-3 py-1.5 text-right font-mono text-gray-200">{a.valor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transferencias */}
      {transferencias.length > 0 && (
        <div>
          <p className="text-gray-500 uppercase tracking-wider mb-1.5" style={{fontSize:'10px'}}>Transferencias</p>
          <div className="bg-gray-800/50 rounded-lg overflow-hidden">
            <table className="w-full">
              <tbody className="divide-y divide-gray-800/40">
                {transferencias.map((t: any, i: number) => (
                  <tr key={i}>
                    <td className="px-3 py-1.5 text-gray-400">{t.concepto}</td>
                    <td className="px-3 py-1.5 text-right font-mono">
                      <span className={clsx(t.valor === 'Sin cargo' ? 'text-green-400' : 'text-gray-200')}>{t.valor}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Notas */}
      {notas.map((n: string, i: number) => (
        <p key={i} className="text-gray-600 italic">* {n}</p>
      ))}

      {/* IOL FAQ */}
      {faq.length > 0 && (
        <details className="group">
          <summary className="text-gray-600 cursor-pointer hover:text-gray-400 select-none">Ver preguntas frecuentes ({faq.length})</summary>
          <div className="mt-2 space-y-2 pl-2 border-l border-gray-800">
            {faq.map((f: any, i: number) => (
              <div key={i}>
                <p className="text-gray-400 font-medium">{f.pregunta}</p>
                <p className="text-gray-600 mt-0.5">{f.respuesta}</p>
              </div>
            ))}
          </div>
        </details>
      )}

      {c.fuente && (
        <p className="text-gray-700">
          Fuente: <a href={c.fuente} target="_blank" rel="noopener noreferrer" className="hover:text-gray-500 underline underline-offset-2">{c.fuente}</a>
        </p>
      )}
    </div>
  )
}

// ── Sanciones section ─────────────────────────────────────────────────────────

function SancionesSection({ alycId }: { alycId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['alyc-sanciones', alycId],
    queryFn: () => getAlycSanciones(alycId),
  })
  const items: any[] = data?.data ?? []

  if (isLoading) return <Spin/>

  if (!items.length) {
    return (
      <div className="flex items-center gap-2 text-xs text-green-400/80 py-2">
        <CheckCircle size={13}/> Sin antecedentes disciplinarios registrados en el CNV.
      </div>
    )
  }

  const TIPO_COLOR: Record<string,string> = {
    sumarios: 'bg-red-900/40 text-red-300',
    suspensiones_preventivas: 'bg-orange-900/40 text-orange-300',
    irregularidad_e_ineficacia: 'bg-yellow-900/40 text-yellow-300',
  }
  const TIPO_LABEL: Record<string,string> = {
    sumarios: 'Sumario',
    suspensiones_preventivas: 'Suspensión',
    irregularidad_e_ineficacia: 'Irregularidad',
  }

  return (
    <div className="mt-2 space-y-1.5 text-xs">
      {items.map((s: any, i: number) => (
        <div key={i} className="bg-gray-800/50 rounded-lg px-3 py-2.5 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <span className={clsx('text-xs px-1.5 py-0.5 rounded font-medium shrink-0', TIPO_COLOR[s.tipo] ?? 'bg-gray-800 text-gray-400')}>
              {TIPO_LABEL[s.tipo] ?? s.tipo}
            </span>
            <span className="text-gray-600 font-mono shrink-0">{s.fecha}</span>
          </div>
          <p className="text-gray-400 leading-snug">{s.caratula}</p>
          {s.sumariado && s.sumariado !== s.caratula && (
            <p className="text-gray-600">Sumariado: {s.sumariado}</p>
          )}
          <p className="text-gray-700 font-mono text-xs">{s.numero}</p>
        </div>
      ))}
      <p className="text-gray-700 pt-1">Fuente: CNV · <a href="https://www.cnv.gov.ar/SitioWeb/ResolucionesDisciplinarias" target="_blank" rel="noopener noreferrer" className="hover:text-gray-500 underline">cnv.gov.ar</a></p>
    </div>
  )
}

// ── AlycCard ──────────────────────────────────────────────────────────────────

function AlycCard({ a }: { a: any }) {
  const [showFci,        setShowFci]        = useState(false)
  const [showComisiones, setShowComisiones] = useState(false)
  const [showSanciones,  setShowSanciones]  = useState(false)

  // Prefetch sanciones eagerly (small payload, useful info)
  const { data: sancionesData } = useQuery({
    queryKey: ['alyc-sanciones', a.id],
    queryFn: () => getAlycSanciones(a.id),
  })
  const sancionesCount = sancionesData?.data?.length ?? null

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: a.logo_color }}/>
          <div>
            <h3 className="font-bold text-white">{a.nombre}</h3>
            <div className="flex items-center gap-2 mt-0.5">
              {a.api_disponible && (
                <span className="text-xs text-indigo-400 flex items-center gap-1"><Zap size={10}/> API</span>
              )}
              {a.cnv && <span className="text-xs text-gray-500">Mat. CNV #{a.cnv.matricula}</span>}
              {sancionesCount !== null && sancionesCount > 0 && (
                <span className="text-xs text-red-400/80 flex items-center gap-1">
                  <ShieldAlert size={10}/> {sancionesCount} sanción{sancionesCount !== 1 ? 'es' : ''}
                </span>
              )}
            </div>
          </div>
        </div>
        <a href={a.web} target="_blank" rel="noopener noreferrer" className="text-gray-500 hover:text-indigo-400 transition-colors">
          <ExternalLink size={16}/>
        </a>
      </div>

      <p className="text-sm text-gray-400 mb-4">{a.descripcion}</p>

      {/* CNV datos oficiales */}
      {a.cnv && (
        <div className="bg-gray-800/40 rounded-lg p-3 mb-4 text-xs text-gray-400 grid grid-cols-2 gap-x-4 gap-y-1">
          <div><span className="text-gray-600">Razón social:</span> <span className="text-gray-300">{a.cnv.razon_social}</span></div>
          <div><span className="text-gray-600">CUIT:</span> <span className="text-gray-300 font-mono">{a.cnv.cuit}</span></div>
          <div><span className="text-gray-600">Matrícula:</span> <span className="text-gray-300 font-mono">#{a.cnv.matricula}</span></div>
          <div><span className="text-gray-600">Tipo:</span> <span className="text-gray-300">{a.cnv.tipo_agente}</span></div>
          <div className="col-span-2"><span className="text-gray-600">Domicilio:</span> <span className="text-gray-300">{a.cnv.domicilio}</span></div>
        </div>
      )}

      {/* Comisiones resumen */}
      <div className="grid grid-cols-3 gap-2 mb-4 bg-gray-800/50 rounded-lg p-3">
        {['cedears', 'acciones', 'bonos'].map(inst => {
          const c = a.comisiones[inst]
          return (
            <div key={inst} className="text-center">
              <p className="text-xs text-gray-500 capitalize mb-1">{inst}</p>
              <p className={clsx('text-sm font-bold',
                c?.compra === 0 ? 'text-green-400' : c?.compra <= 0.5 ? 'text-yellow-400' : 'text-red-400')}>
                {c?.compra != null ? `${c.compra}%` : 'N/A'}
              </p>
            </div>
          )
        })}
      </div>

      {/* Productos */}
      <div className="flex flex-wrap gap-1.5 mb-4">
        {a.productos.map((p: string) => (
          <span key={p} className="bg-gray-800 text-gray-300 text-xs px-2 py-0.5 rounded-full">{p}</span>
        ))}
      </div>

      {/* Ventajas / Desventajas */}
      <div className="grid grid-cols-2 gap-3 mb-2">
        <div>
          <p className="text-xs text-green-400 font-semibold mb-1">Ventajas</p>
          {a.ventajas.slice(0, 3).map((v: string) => (
            <div key={v} className="flex items-start gap-1.5 mb-1">
              <CheckCircle size={11} className="text-green-500 mt-0.5 shrink-0"/>
              <span className="text-xs text-gray-400">{v}</span>
            </div>
          ))}
        </div>
        <div>
          <p className="text-xs text-red-400 font-semibold mb-1">Desventajas</p>
          {a.desventajas.slice(0, 2).map((d: string) => (
            <div key={d} className="flex items-start gap-1.5 mb-1">
              <XCircle size={11} className="text-red-500 mt-0.5 shrink-0"/>
              <span className="text-xs text-gray-400">{d}</span>
            </div>
          ))}
        </div>
      </div>

      {/* FCI toggle */}
      <SectionToggle
        icon={<TrendingUp size={12}/>}
        label="Fondos de inversión (FCI)"
        open={showFci}
        onToggle={() => setShowFci(v => !v)}
      />
      {showFci && <FciSection alycId={a.id}/>}

      {/* Comisiones detalladas toggle */}
      <SectionToggle
        icon={<DollarSign size={12}/>}
        label="Comisiones detalladas"
        open={showComisiones}
        onToggle={() => setShowComisiones(v => !v)}
      />
      {showComisiones && <ComisionesSection alycId={a.id}/>}

      {/* Sanciones CNV toggle */}
      <SectionToggle
        icon={<ShieldAlert size={12}/>}
        label="Antecedentes disciplinarios CNV"
        badge={sancionesCount !== null ? (sancionesCount === 0 ? '✓ Limpio' : `${sancionesCount} registro${sancionesCount !== 1 ? 's' : ''}`) : undefined}
        badgeColor={sancionesCount === 0 ? 'text-green-400/70' : 'text-red-400/70'}
        open={showSanciones}
        onToggle={() => setShowSanciones(v => !v)}
      />
      {showSanciones && <SancionesSection alycId={a.id}/>}
    </div>
  )
}

// ── Comparador ────────────────────────────────────────────────────────────────

function Comparador() {
  const [instrument, setInstrument] = useState('cedears')
  const { data, isLoading } = useQuery({
    queryKey: ['alycs-compare', instrument],
    queryFn: () => compareCommissions(instrument),
  })
  const rows: any[] = data?.data ?? []

  return (
    <div>
      <div className="flex gap-2 mb-6">
        {INSTRUMENTS.map(i => (
          <button key={i.key} onClick={() => setInstrument(i.key)}
            className={clsx('px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              instrument === i.key ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white')}>
            {i.label}
          </button>
        ))}
      </div>

      {isLoading && <div className="flex items-center gap-2 text-gray-500"><RefreshCw size={16} className="animate-spin"/> Cargando...</div>}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full text-sm">
            <thead className="bg-gray-900 border-b border-gray-800">
              <tr>
                <th className="text-left px-4 py-3 text-gray-400 font-medium">#</th>
                <th className="text-left px-4 py-3 text-gray-400 font-medium">ALYC</th>
                <th className="text-center px-4 py-3 text-gray-400 font-medium">Comisión Compra</th>
                <th className="text-center px-4 py-3 text-gray-400 font-medium">Comisión Venta</th>
                <th className="text-center px-4 py-3 text-gray-400 font-medium">API</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {rows.map((row: any, i: number) => (
                <tr key={row.alyc_id} className={clsx('transition-colors', i === 0 ? 'bg-green-950/30' : 'hover:bg-gray-900/50')}>
                  <td className="px-4 py-4 text-gray-500 font-mono">{i === 0 ? '🏆' : i + 1}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: row.logo_color }}/>
                      <span className="font-semibold text-white">{row.nombre}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-center text-lg"><CommBadge value={row.compra}/></td>
                  <td className="px-4 py-4 text-center text-lg"><CommBadge value={row.venta}/></td>
                  <td className="px-4 py-4 text-center">
                    {row.api_disponible
                      ? <span className="flex items-center justify-center gap-1 text-indigo-400 text-xs"><Zap size={13}/> Sí</span>
                      : <span className="text-gray-600 text-xs">No</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-gray-600 mt-3">* Comisiones aproximadas. Verificar con cada ALYC antes de operar.</p>
    </div>
  )
}

// ── Directorio ────────────────────────────────────────────────────────────────

function Directorio() {
  const { data, isLoading } = useQuery({ queryKey: ['alycs'], queryFn: getAlycs })
  const alycs: any[] = data?.data ?? []

  if (isLoading) return (
    <div className="flex items-center gap-2 text-gray-500">
      <RefreshCw size={16} className="animate-spin"/> Cargando ALYCs...
    </div>
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {alycs.map((a: any) => <AlycCard key={a.id} a={a}/>)}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function Alycs() {
  const [tab, setTab] = useState<'comparador' | 'directorio'>('comparador')

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Building2 className="text-purple-400" size={28}/>
        <h1 className="text-2xl font-bold">ALYCs</h1>
        <span className="bg-purple-900 text-purple-300 text-xs px-2 py-0.5 rounded-full">8 brokers</span>
      </div>

      <div className="flex gap-1 bg-gray-900 rounded-xl p-1 w-fit mb-6">
        {(['comparador', 'directorio'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('px-5 py-2 rounded-lg text-sm font-medium capitalize transition-colors',
              tab === t ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white')}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'comparador' ? <Comparador/> : <Directorio/>}
    </div>
  )
}
