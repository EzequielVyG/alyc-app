import { useQuery } from '@tanstack/react-query'
import { getDollars } from '../api/market'
import { DollarSign, RefreshCw } from 'lucide-react'

export default function Dollars() {
  const { data, isLoading, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['dollars'],
    queryFn: getDollars,
  })

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <DollarSign className="text-green-400" size={28} />
          <h1 className="text-2xl font-bold">Tipos de Cambio</h1>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
        >
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {dataUpdatedAt > 0 && (
        <p className="text-xs text-gray-600 mb-4">
          Consultado: {new Date(dataUpdatedAt).toLocaleTimeString('es-AR')}
        </p>
      )}

      {isLoading && (
        <div className="flex items-center gap-2 text-gray-500">
          <RefreshCw size={16} className="animate-spin" /> Cargando cotizaciones...
        </div>
      )}

      {data?.data && (
        <div className="space-y-3">
          {Object.entries(data.data as Record<string, any>).map(([key, val]) => {
            if (val?.error) return null
            return (
              <div
                key={key}
                className="bg-gray-900 border border-gray-800 rounded-xl p-5 flex items-center justify-between"
              >
                <div>
                  <p className="font-semibold text-white text-lg">{val?.name ?? key}</p>
                  <p className="text-xs text-gray-500 mt-0.5">Fuente: dolarapi.com</p>
                  {val?.updated && (
                    <p className="text-xs text-gray-600 mt-0.5">
                      {new Date(val.updated).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-8">
                  <div className="text-center">
                    <p className="text-xs text-gray-500 mb-1">Compra</p>
                    <p className="text-xl font-bold font-mono text-white">
                      {val?.buy != null ? `$${Number(val.buy).toLocaleString('es-AR')}` : 'N/A'}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-500 mb-1">Venta</p>
                    <p className="text-xl font-bold font-mono text-green-400">
                      {val?.sell != null ? `$${Number(val.sell).toLocaleString('es-AR')}` : 'N/A'}
                    </p>
                  </div>
                  {val?.buy != null && val?.sell != null && (
                    <div className="text-center">
                      <p className="text-xs text-gray-500 mb-1">Spread</p>
                      <p className="text-sm font-medium font-mono text-yellow-400">
                        {(((val.sell - val.buy) / val.buy) * 100).toFixed(1)}%
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
