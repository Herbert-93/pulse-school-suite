import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Bell, Search } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { NavLink } from 'react-router-dom'
import Sidebar from './Sidebar'
import api from '../../lib/api'
import type { Institution, Notification } from '../../types'

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)

  const { data: institution } = useQuery<Institution>({
    queryKey: ['institution'],
    queryFn: () => api.get('/institution').then(r => r.data.data),
    staleTime: 5 * 60_000,
  })

  const { data: notifications } = useQuery<Notification[]>({
    queryKey: ['notifications-count'],
    queryFn: () => api.get('/communication/notifications').then(r => r.data.data || []),
    refetchInterval: 60_000,
  })

  const unreadCount = notifications?.filter(n => !n.is_read).length || 0

  return (
    <div className="flex min-h-screen bg-surface-50">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(c => !c)}
        institutionName={institution?.name || 'Pulse School'}
      />

      {/* Main */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${collapsed ? 'ml-[72px]' : 'ml-64'}`}>
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-surface-200 px-6 py-3 flex items-center gap-4">
          {/* Search */}
          <div className="flex items-center gap-2 flex-1 max-w-sm bg-surface-100 rounded-xl px-3 py-2 text-ink-400">
            <Search size={15} />
            <span className="text-sm select-none">Quick search…</span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {/* Notifications bell */}
            <NavLink to="/notifications" className="relative p-2 rounded-xl hover:bg-surface-100 transition-colors text-ink-500">
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger-500" />
              )}
            </NavLink>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-6 animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
