import clsx from 'clsx'

interface Props {
  label: string
  value: string
  sub?: string
  trend?: 'up' | 'down' | 'neutral'
}

export default function StatCard({ label, value, sub, trend }: Props) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={clsx(
        'text-2xl font-bold font-mono',
        trend === 'up' && 'text-green-400',
        trend === 'down' && 'text-red-400',
        (!trend || trend === 'neutral') && 'text-white',
      )}>
        {value}
      </p>
      {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
    </div>
  )
}
