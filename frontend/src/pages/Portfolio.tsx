import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPositions, addPosition, deletePosition } from '../api/portfolio'
import { Briefcase, Plus, Trash2, RefreshCw } from 'lucide-react'
import { useState } from 'react'

const ASSET_TYPES = ['CEDEAR', 'Accion', 'Bono', 'FCI', 'Otro']

interface FormState {
  ticker: string
  quantity: string
  buy_price: string
  buy_date: string
  asset_type: string
  notes: string
}

const defaultForm: FormState = {
  ticker: '',
  quantity: '',
  buy_price: '',
  buy_date: new Date().toISOString().split('T')[0],
  asset_type: 'CEDEAR',
  notes: '',
}

export default function Portfolio() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<FormState>(defaultForm)

  const { data, isLoading } = useQuery({ queryKey: ['positions'], queryFn: getPositions })
  const addMut = useMutation({
    mutationFn: addPosition,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['positions'] }); setShowForm(false); setForm(defaultForm) },
  })
  const delMut = useMutation({
    mutationFn: deletePosition,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['positions'] }),
  })

  const positions: any[] = data?.data ?? []
  const totalInvested = positions.reduce((acc, p) => acc + p.quantity * p.buy_price, 0)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    addMut.mutate({
      ticker: form.ticker.toUpperCase(),
      quantity: parseFloat(form.quantity),
      buy_price: parseFloat(form.buy_price),
      buy_date: form.buy_date,
      asset_type: form.asset_type,
      notes: form.notes,
    })
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Briefcase className="text-yellow-400" size={28} />
          <h1 className="text-2xl font-bold">Mi Portfolio</h1>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm px-4 py-2 rounded-lg transition-colors"
        >
          <Plus size={16} /> Nueva posición
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-gray-900 border border-gray-700 rounded-xl p-5 mb-6 grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { label: 'Ticker', key: 'ticker', type: 'text', placeholder: 'AAPL' },
            { label: 'Cantidad', key: 'quantity', type: 'number', placeholder: '100' },
            { label: 'Precio de compra ($)', key: 'buy_price', type: 'number', placeholder: '15000' },
            { label: 'Fecha de compra', key: 'buy_date', type: 'date', placeholder: '' },
          ].map(({ label, key, type, placeholder }) => (
            <div key={key}>
              <label className="text-xs text-gray-400 mb-1 block">{label}</label>
              <input
                type={type}
                placeholder={placeholder}
                value={form[key as keyof FormState]}
                onChange={(e) => setForm(f => ({ ...f, [key]: e.target.value }))}
                required
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          ))}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Tipo de activo</label>
            <select
              value={form.asset_type}
              onChange={(e) => setForm(f => ({ ...f, asset_type: e.target.value }))}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              {ASSET_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Notas</label>
            <input
              type="text"
              placeholder="Opcional..."
              value={form.notes}
              onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div className="col-span-2 md:col-span-3 flex gap-3">
            <button
              type="submit"
              disabled={addMut.isPending}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              {addMut.isPending ? 'Guardando...' : 'Agregar posición'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-gray-400 hover:text-white px-4 py-2 rounded-lg text-sm transition-colors"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {positions.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider">Posiciones</p>
            <p className="text-2xl font-bold font-mono mt-1">{positions.length}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider">Capital invertido</p>
            <p className="text-2xl font-bold font-mono mt-1">${totalInvested.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider">Tipos de activos</p>
            <p className="text-2xl font-bold font-mono mt-1">{[...new Set(positions.map(p => p.asset_type))].join(', ')}</p>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="flex items-center gap-2 text-gray-500">
          <RefreshCw size={16} className="animate-spin" /> Cargando portfolio...
        </div>
      )}

      {!isLoading && positions.length === 0 && (
        <div className="text-center text-gray-500 py-16">
          <Briefcase size={48} className="mx-auto mb-3 opacity-30" />
          <p>No tenés posiciones registradas todavía.</p>
          <p className="text-sm mt-1">Hacé clic en "Nueva posición" para empezar.</p>
        </div>
      )}

      {positions.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full text-sm">
            <thead className="bg-gray-900 border-b border-gray-800">
              <tr>
                <th className="text-left px-4 py-3 text-gray-400 font-medium">Ticker</th>
                <th className="text-left px-4 py-3 text-gray-400 font-medium">Tipo</th>
                <th className="text-right px-4 py-3 text-gray-400 font-medium">Cantidad</th>
                <th className="text-right px-4 py-3 text-gray-400 font-medium">P. Compra</th>
                <th className="text-right px-4 py-3 text-gray-400 font-medium">Invertido</th>
                <th className="text-left px-4 py-3 text-gray-400 font-medium">Fecha</th>
                <th className="text-left px-4 py-3 text-gray-400 font-medium">Notas</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {positions.map((p: any) => (
                <tr key={p.id} className="hover:bg-gray-900/50 transition-colors">
                  <td className="px-4 py-3 font-bold text-indigo-300">{p.ticker}</td>
                  <td className="px-4 py-3">
                    <span className="bg-gray-800 text-gray-300 text-xs px-2 py-0.5 rounded-full">{p.asset_type}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{p.quantity.toLocaleString('es-AR')}</td>
                  <td className="px-4 py-3 text-right font-mono">${p.buy_price.toLocaleString('es-AR')}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold">
                    ${(p.quantity * p.buy_price).toLocaleString('es-AR', { maximumFractionDigits: 0 })}
                  </td>
                  <td className="px-4 py-3 text-gray-400">{p.buy_date}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{p.notes || '—'}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => delMut.mutate(p.id)}
                      className="text-gray-600 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
