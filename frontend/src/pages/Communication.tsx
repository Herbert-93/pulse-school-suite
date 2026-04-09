import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, MessageSquare, Megaphone, Calendar, Send, Trash2 } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { Modal, PageHeader, EmptyState, FormField, Spinner } from '../components/ui'
import type { Announcement, Message, Event } from '../types'

export default function Communication() {
  const { role, profile } = useAuthStore()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'announcements' | 'messages' | 'events'>('announcements')
  const [showAnn, setShowAnn] = useState(false)
  const [showMsg, setShowMsg] = useState(false)
  const [showEvent, setShowEvent] = useState(false)
  const [annForm, setAnnForm] = useState({ title: '', content: '', target_roles: ['admin', 'teacher', 'student', 'parent'] as string[], expire_date: '' })
  const [msgForm, setMsgForm] = useState({ recipient_id: '', subject: '', content: '' })
  const [evForm, setEvForm] = useState({ title: '', description: '', start_date: '', end_date: '', location: '', event_type: 'school' })

  const { data: announcements = [], isLoading: loadAnn } = useQuery<Announcement[]>({
    queryKey: ['announcements'],
    queryFn: () => api.get('/communication/announcements').then(r => r.data.data || []),
  })
  const { data: messages = [], isLoading: loadMsg } = useQuery<Message[]>({
    queryKey: ['messages'],
    queryFn: () => api.get('/communication/messages').then(r => r.data.data || []),
  })
  const { data: events = [], isLoading: loadEvents } = useQuery<Event[]>({
    queryKey: ['events'],
    queryFn: () => api.get('/communication/events').then(r => r.data.data || []),
  })

  const addAnnMutation = useMutation({
    mutationFn: (d: object) => api.post('/communication/announcements', d),
    onSuccess: () => { toast.success('Announcement posted'); qc.invalidateQueries({ queryKey: ['announcements'] }); setShowAnn(false) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })
  const delAnnMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/communication/announcements/${id}`),
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries({ queryKey: ['announcements'] }) },
  })
  const sendMsgMutation = useMutation({
    mutationFn: (d: object) => api.post('/communication/messages', d),
    onSuccess: () => { toast.success('Message sent'); qc.invalidateQueries({ queryKey: ['messages'] }); setShowMsg(false) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })
  const addEventMutation = useMutation({
    mutationFn: (d: object) => api.post('/communication/events', d),
    onSuccess: () => { toast.success('Event created'); qc.invalidateQueries({ queryKey: ['events'] }); setShowEvent(false) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })

  const tabs = [
    { id: 'announcements', label: 'Announcements', icon: <Megaphone size={15} /> },
    { id: 'messages', label: 'Messages', icon: <MessageSquare size={15} /> },
    { id: 'events', label: 'Events', icon: <Calendar size={15} /> },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Communication" subtitle="Announcements, messages & events" />

      <div className="flex items-center justify-between">
        <div className="flex gap-1 p-1 bg-surface-100 rounded-xl">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === t.id ? 'bg-white text-ink-900 shadow-soft' : 'text-ink-500 hover:text-ink-700'}`}>
              {t.icon}{t.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {tab === 'announcements' && (role === 'admin' || role === 'teacher') && (
            <button className="btn-primary" onClick={() => setShowAnn(true)}><Plus size={16} /> Post Announcement</button>
          )}
          {tab === 'messages' && (
            <button className="btn-primary" onClick={() => setShowMsg(true)}><Send size={16} /> New Message</button>
          )}
          {tab === 'events' && (role === 'admin' || role === 'teacher') && (
            <button className="btn-primary" onClick={() => setShowEvent(true)}><Plus size={16} /> Add Event</button>
          )}
        </div>
      </div>

      {/* Announcements */}
      {tab === 'announcements' && (
        loadAnn ? <div className="flex items-center justify-center py-16"><Spinner /></div>
          : announcements.length === 0 ? <EmptyState icon={<Megaphone size={28} />} title="No announcements" description="Post an announcement to notify everyone" action={(role === 'admin' || role === 'teacher') ? <button className="btn-primary" onClick={() => setShowAnn(true)}><Plus size={14} /> Post</button> : undefined} />
          : (
            <div className="space-y-3">
              {announcements.map(a => (
                <div key={a.id} className="card p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex gap-3 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-sm shrink-0">
                        {a.author?.first_name?.[0]}{a.author?.last_name?.[0]}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-display font-semibold text-ink-900">{a.title}</h4>
                        <p className="text-sm text-ink-600 mt-1 whitespace-pre-line">{a.content}</p>
                        <p className="text-xs text-ink-300 mt-2">{a.author?.first_name} {a.author?.last_name} · {format(new Date(a.publish_date), 'dd MMM yyyy, HH:mm')}</p>
                      </div>
                    </div>
                    {(role === 'admin' || a.author_id === profile?.id) && (
                      <button onClick={() => delAnnMutation.mutate(a.id)} className="p-1.5 rounded-lg hover:bg-danger-50 text-ink-300 hover:text-danger-600 transition-colors shrink-0"><Trash2 size={14} /></button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
      )}

      {/* Messages */}
      {tab === 'messages' && (
        loadMsg ? <div className="flex items-center justify-center py-16"><Spinner /></div>
          : messages.length === 0 ? <EmptyState icon={<MessageSquare size={28} />} title="No messages" description="Send a message to a colleague or parent" action={<button className="btn-primary" onClick={() => setShowMsg(true)}><Send size={14} /> New Message</button>} />
          : (
            <div className="card overflow-hidden">
              <table className="w-full">
                <thead><tr>{['From', 'Subject', 'Preview', 'Date', 'Status'].map(h => <th key={h} className="table-header">{h}</th>)}</tr></thead>
                <tbody>
                  {messages.map(m => (
                    <tr key={m.id} className={`hover:bg-surface-50 ${!m.is_read && m.recipient_id === profile?.id ? 'bg-brand-50/50' : ''}`}>
                      <td className="table-cell">
                        <div className="flex items-center gap-2">
                          {!m.is_read && m.recipient_id === profile?.id && <div className="w-2 h-2 rounded-full bg-brand-500 shrink-0" />}
                          <span className="font-medium text-sm">{m.sender?.first_name} {m.sender?.last_name}</span>
                        </div>
                      </td>
                      <td className="table-cell text-sm">{m.subject || 'No subject'}</td>
                      <td className="table-cell text-xs text-ink-400 max-w-[200px] truncate">{m.content}</td>
                      <td className="table-cell text-xs">{format(new Date(m.created_at), 'dd MMM, HH:mm')}</td>
                      <td className="table-cell"><span className={m.is_read ? 'badge-gray' : 'badge-blue'}>{m.is_read ? 'Read' : 'Unread'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
      )}

      {/* Events */}
      {tab === 'events' && (
        loadEvents ? <div className="flex items-center justify-center py-16"><Spinner /></div>
          : events.length === 0 ? <EmptyState icon={<Calendar size={28} />} title="No events" description="Add upcoming school events" action={(role === 'admin' || role === 'teacher') ? <button className="btn-primary" onClick={() => setShowEvent(true)}><Plus size={14} /> Add Event</button> : undefined} />
          : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {events.map(ev => (
                <div key={ev.id} className="card p-5 hover:shadow-card transition-shadow">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-14 text-center">
                      <p className="text-[10px] font-bold text-violet-500 uppercase">{format(new Date(ev.start_date), 'MMM')}</p>
                      <p className="text-2xl font-bold font-display text-ink-900 leading-tight">{format(new Date(ev.start_date), 'd')}</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display font-semibold text-ink-900 truncate">{ev.title}</h4>
                      {ev.location && <p className="text-xs text-ink-400">📍 {ev.location}</p>}
                    </div>
                  </div>
                  {ev.description && <p className="text-sm text-ink-500 line-clamp-2">{ev.description}</p>}
                  {ev.event_type && <span className="badge-violet mt-3 inline-block">{ev.event_type}</span>}
                </div>
              ))}
            </div>
          )
      )}

      {/* Announcement Modal */}
      <Modal open={showAnn} onClose={() => setShowAnn(false)} title="Post Announcement">
        <form onSubmit={e => { e.preventDefault(); addAnnMutation.mutate(annForm) }} className="space-y-4">
          <FormField label="Title"><input className="input" required value={annForm.title} onChange={e => setAnnForm(f => ({ ...f, title: e.target.value }))} /></FormField>
          <FormField label="Content"><textarea className="input resize-none" rows={5} required value={annForm.content} onChange={e => setAnnForm(f => ({ ...f, content: e.target.value }))} /></FormField>
          <FormField label="Expires (optional)"><input className="input" type="date" value={annForm.expire_date} onChange={e => setAnnForm(f => ({ ...f, expire_date: e.target.value }))} /></FormField>
          <div className="flex gap-3 justify-end">
            <button type="button" className="btn-secondary" onClick={() => setShowAnn(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={addAnnMutation.isPending}><Megaphone size={15} /> Post</button>
          </div>
        </form>
      </Modal>

      {/* Message Modal */}
      <Modal open={showMsg} onClose={() => setShowMsg(false)} title="Send Message">
        <form onSubmit={e => { e.preventDefault(); sendMsgMutation.mutate(msgForm) }} className="space-y-4">
          <FormField label="Recipient Profile ID">
            <input className="input" required placeholder="Paste recipient's profile ID" value={msgForm.recipient_id} onChange={e => setMsgForm(f => ({ ...f, recipient_id: e.target.value }))} />
          </FormField>
          <FormField label="Subject"><input className="input" value={msgForm.subject} onChange={e => setMsgForm(f => ({ ...f, subject: e.target.value }))} /></FormField>
          <FormField label="Message"><textarea className="input resize-none" rows={5} required value={msgForm.content} onChange={e => setMsgForm(f => ({ ...f, content: e.target.value }))} /></FormField>
          <div className="flex gap-3 justify-end">
            <button type="button" className="btn-secondary" onClick={() => setShowMsg(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={sendMsgMutation.isPending}><Send size={15} /> Send</button>
          </div>
        </form>
      </Modal>

      {/* Event Modal */}
      <Modal open={showEvent} onClose={() => setShowEvent(false)} title="Add Event">
        <form onSubmit={e => { e.preventDefault(); addEventMutation.mutate(evForm) }} className="space-y-4">
          <FormField label="Event Title"><input className="input" required value={evForm.title} onChange={e => setEvForm(f => ({ ...f, title: e.target.value }))} /></FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Start Date"><input className="input" type="datetime-local" required value={evForm.start_date} onChange={e => setEvForm(f => ({ ...f, start_date: e.target.value }))} /></FormField>
            <FormField label="End Date"><input className="input" type="datetime-local" value={evForm.end_date} onChange={e => setEvForm(f => ({ ...f, end_date: e.target.value }))} /></FormField>
          </div>
          <FormField label="Location"><input className="input" placeholder="e.g. School Hall" value={evForm.location} onChange={e => setEvForm(f => ({ ...f, location: e.target.value }))} /></FormField>
          <FormField label="Description"><textarea className="input resize-none" rows={3} value={evForm.description} onChange={e => setEvForm(f => ({ ...f, description: e.target.value }))} /></FormField>
          <div className="flex gap-3 justify-end">
            <button type="button" className="btn-secondary" onClick={() => setShowEvent(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={addEventMutation.isPending}><Calendar size={15} /> Create Event</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
