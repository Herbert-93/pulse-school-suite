import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../../context/authStore'

export default function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuthStore()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-brand-600 flex items-center justify-center animate-pulse-slow">
            <span className="text-white font-display font-bold text-xl">P</span>
          </div>
          <p className="text-ink-400 text-sm">Loading Pulse School Suite…</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) return <Navigate to="/signin" replace />

  return <Outlet />
}
