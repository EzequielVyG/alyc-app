import { Link, useLocation } from 'react-router-dom'
import { TrendingUp, DollarSign, BarChart2, Briefcase, Building2, Wallet, LogOut, User } from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../contexts/AuthContext'

const links = [
  { to: '/', label: 'Inicio', icon: TrendingUp },
  { to: '/dollars', label: 'Dólares', icon: DollarSign },
  { to: '/cedears', label: 'CEDEARs', icon: BarChart2 },
  { to: '/alycs', label: 'ALYCs', icon: Building2 },
  { to: '/portfolio', label: 'Portfolio', icon: Briefcase },
  { to: '/budget', label: 'Presupuesto', icon: Wallet },
]

export default function Navbar() {
  const { pathname } = useLocation()
  const { user, logout } = useAuth()

  return (
    <nav className="bg-gray-900 border-b border-gray-800 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <span className="text-xl font-bold text-indigo-400">alycApp</span>
        <div className="flex gap-1 flex-wrap">
          {links.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={clsx(
                'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                pathname === to
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800',
              )}
            >
              <Icon size={15} />
              {label}
            </Link>
          ))}
        </div>
      </div>
      {user && (
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <User size={14} />
            <span className="text-gray-300">{user.username}</span>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-400 transition-colors px-2 py-1.5 rounded-lg hover:bg-gray-800"
          >
            <LogOut size={14} /> Salir
          </button>
        </div>
      )}
    </nav>
  )
}
