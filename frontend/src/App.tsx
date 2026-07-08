import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/Dashboard'
import Dollars from './pages/Dollars'
import Cedears from './pages/Cedears'
import Portfolio from './pages/Portfolio'
import Alycs from './pages/Alycs'
import Budget from './pages/Budget'
import Login from './pages/Login'
import Register from './pages/Register'

export default function App() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-gray-950">
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
        <Route path="/*" element={
          <ProtectedRoute>
            <Navbar />
            <main>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/dollars" element={<Dollars />} />
                <Route path="/cedears" element={<Cedears />} />
                <Route path="/alycs" element={<Alycs />} />
                <Route path="/portfolio" element={<Portfolio />} />
                <Route path="/budget" element={<Budget />} />
              </Routes>
            </main>
          </ProtectedRoute>
        } />
      </Routes>
    </div>
  )
}
