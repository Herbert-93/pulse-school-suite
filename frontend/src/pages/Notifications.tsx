import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, Info, AlertTriangle, CheckCircle, AlertCircle } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { PageHeader, EmptyState, Spinner } from '../components/ui'
import type { Notification } from '../types'

const typeIcon = (type: string) => {
  if (type === 'success') return <CheckCircle size={16} className="text-success-700" />
  if (type === 'warning') return <AlertTriangle size={16} className="text-warning-700" />
  if (type === 'alert') return <AlertCircle size={16} className="text-danger-700" />
  return <Info size={16} className="text-brand-600" />
}

export default function Notifications() {
  const qc = useQueryClient()

  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: () => api.get('/communication/notifications').then(r => r.data.data || []),
  })

  const markAllMutation = useMutation({
    mutationFn: () => api.patch('/communication/notifications/read-all', {}),
    onSuccess: () => { toast.success('All marked as read'); qc.invalidateQueries({ queryKey: ['notifications'] }) },
  })

  const markOneMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/communication/notifications/${id}/read`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', 'notifications-count'] }),
  })

  const unread = notifications.filter(n => !n.is_read).length

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread`}
        action={unread > 0 && (
          <button className="btn-secondary" onClick={() => markAllMutation.mutate()}>
            <CheckCheck size={16} /> Mark all read
          </button>
        )}
      />

      {isLoading ? <div className="flex items-center justify-center py-16"><Spinner /></div>
        : notifications.length === 0 ? <EmptyState icon={<Bell size={28} />} title="No notifications" description="You're all caught up!" />
        : (
          <div className="space-y-2">
            {notifications.map(n => (
              <div
                key={n.id}
                onClick={() => !n.is_read && markOneMutation.mutate(n.id)}
                className={`card p-4 flex items-start gap-4 cursor-pointer transition-all ${!n.is_read ? 'border-brand-200 bg-brand-50/30 hover:bg-brand-50/60' : 'hover:bg-surface-50'}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${n.type === 'success' ? 'bg-success-50' : n.type === 'warning' ? 'bg-warning-50' : n.type === 'alert' ? 'bg-danger-50' : 'bg-brand-50'}`}>
                  {typeIcon(n.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm font-semibold ${!n.is_read ? 'text-ink-900' : 'text-ink-700'}`}>{n.title}</p>
                    {!n.is_read && <div className="w-2 h-2 rounded-full bg-brand-500 shrink-0 mt-1.5" />}
                  </div>
                  <p className="text-sm text-ink-500 mt-0.5">{n.message}</p>
                  <p className="text-xs text-ink-300 mt-1">{format(new Date(n.created_at), 'dd MMM yyyy, HH:mm')}</p>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  )
}
