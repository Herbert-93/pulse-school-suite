import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Library as LibraryIcon, Search, BookOpen, RotateCcw } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { Modal, PageHeader, EmptyState, Spinner, FormField } from '../components/ui'
import type { Book, BookBorrowing } from '../types'

export default function Library() {
  const { role } = useAuthStore()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<'books' | 'borrowed'>('books')
  const [showAdd, setShowAdd] = useState(false)
  const [showBorrow, setShowBorrow] = useState<Book | null>(null)
  const [form, setForm] = useState({ title: '', author: '', isbn: '', category: '', publisher: '', publish_year: '', total_copies: '1', location: '', description: '' })
  const [borrowForm, setBorrowForm] = useState({ borrower_id: '', due_date: '' })

  const { data: books = [], isLoading } = useQuery<Book[]>({
    queryKey: ['books', search],
    queryFn: () => api.get('/library/books', { params: { search: search || undefined } }).then(r => r.data.data || []),
  })
  const { data: borrowings = [] } = useQuery<BookBorrowing[]>({
    queryKey: ['borrowings'],
    queryFn: () => api.get('/library/borrowings').then(r => r.data.data || []),
    enabled: role === 'admin' || role === 'teacher',
  })

  const addBookMutation = useMutation({
    mutationFn: (d: object) => api.post('/library/books', d),
    onSuccess: () => { toast.success('Book added'); qc.invalidateQueries({ queryKey: ['books'] }); setShowAdd(false) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })
  const borrowMutation = useMutation({
    mutationFn: ({ book_id, ...d }: any) => api.post('/library/borrow', { book_id, ...d }),
    onSuccess: () => { toast.success('Book borrowed'); qc.invalidateQueries({ queryKey: ['books', 'borrowings'] }); setShowBorrow(null) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })
  const returnMutation = useMutation({
    mutationFn: (id: string) => api.post(`/library/return/${id}`, {}),
    onSuccess: () => { toast.success('Book returned'); qc.invalidateQueries({ queryKey: ['books', 'borrowings'] }) },
  })

  const categories = [...new Set(books.map(b => b.category).filter(Boolean))]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Library"
        subtitle={`${books.length} books · ${books.reduce((s, b) => s + b.available_copies, 0)} available`}
        action={(role === 'admin' || role === 'teacher') && (
          <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Add Book</button>
        )}
      />

      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2 flex-1 min-w-[200px] max-w-sm bg-white rounded-xl border border-surface-200 px-3 py-2.5">
          <Search size={15} className="text-ink-300" />
          <input className="flex-1 outline-none text-sm text-ink-900 placeholder:text-ink-300 bg-transparent" placeholder="Search books, authors, ISBN…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {(role === 'admin' || role === 'teacher') && (
          <div className="flex gap-1 p-1 bg-surface-100 rounded-xl">
            {(['books', 'borrowed'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize ${tab === t ? 'bg-white text-ink-900 shadow-soft' : 'text-ink-500'}`}>{t}</button>
            ))}
          </div>
        )}
      </div>

      {tab === 'books' && (
        isLoading ? <div className="flex items-center justify-center py-16"><Spinner /></div>
          : books.length === 0 ? <EmptyState icon={<LibraryIcon size={28} />} title="No books in library" description="Add books to get started" action={(role === 'admin' || role === 'teacher') ? <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={14} /> Add Book</button> : undefined} />
          : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {books.map(b => (
                <div key={b.id} className="card p-5 hover:shadow-card transition-shadow flex flex-col">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0"><BookOpen size={20} /></div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-semibold text-ink-900 text-sm leading-tight line-clamp-2">{b.title}</p>
                      <p className="text-xs text-ink-400 mt-0.5">{b.author}</p>
                    </div>
                  </div>
                  {b.category && <span className="badge-gray self-start mb-3">{b.category}</span>}
                  <div className="mt-auto pt-3 border-t border-surface-100 flex items-center justify-between">
                    <div>
                      <span className={b.available_copies > 0 ? 'badge-green' : 'badge-red'}>
                        {b.available_copies > 0 ? `${b.available_copies} available` : 'Unavailable'}
                      </span>
                    </div>
                    {(role === 'admin' || role === 'teacher') && b.available_copies > 0 && (
                      <button onClick={() => setShowBorrow(b)} className="text-xs text-brand-600 font-medium hover:underline">Borrow</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
      )}

      {tab === 'borrowed' && (role === 'admin' || role === 'teacher') && (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead><tr>{['Book', 'Borrower', 'Borrowed', 'Due', 'Actions'].map(h => <th key={h} className="table-header">{h}</th>)}</tr></thead>
            <tbody>
              {borrowings.map(b => (
                <tr key={b.id} className="hover:bg-surface-50">
                  <td className="table-cell font-medium">{b.book?.title}</td>
                  <td className="table-cell text-sm">{b.borrower?.first_name} {b.borrower?.last_name}</td>
                  <td className="table-cell text-xs">{format(new Date(b.borrow_date), 'dd MMM yyyy')}</td>
                  <td className="table-cell text-xs">{b.due_date ? format(new Date(b.due_date), 'dd MMM yyyy') : '—'}</td>
                  <td className="table-cell">
                    <button onClick={() => returnMutation.mutate(b.id)} disabled={returnMutation.isPending} className="flex items-center gap-1 text-xs text-brand-600 hover:underline">
                      <RotateCcw size={12} /> Return
                    </button>
                  </td>
                </tr>
              ))}
              {borrowings.length === 0 && <tr><td colSpan={5} className="text-center text-sm text-ink-400 py-12">No active borrowings</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Book Modal */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Book" size="lg">
        <form onSubmit={e => { e.preventDefault(); addBookMutation.mutate({ ...form, total_copies: Number(form.total_copies), publish_year: form.publish_year ? Number(form.publish_year) : undefined }) }} className="space-y-4">
          <FormField label="Title"><input className="input" required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Author"><input className="input" value={form.author} onChange={e => setForm(f => ({ ...f, author: e.target.value }))} /></FormField>
            <FormField label="ISBN"><input className="input" value={form.isbn} onChange={e => setForm(f => ({ ...f, isbn: e.target.value }))} /></FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Category"><input className="input" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} /></FormField>
            <FormField label="Publish Year"><input className="input" type="number" value={form.publish_year} onChange={e => setForm(f => ({ ...f, publish_year: e.target.value }))} /></FormField>
            <FormField label="Copies"><input className="input" type="number" min="1" value={form.total_copies} onChange={e => setForm(f => ({ ...f, total_copies: e.target.value }))} /></FormField>
          </div>
          <FormField label="Shelf Location"><input className="input" placeholder="e.g. Shelf A3" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} /></FormField>
          <div className="flex gap-3 justify-end">
            <button type="button" className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={addBookMutation.isPending}>Add Book</button>
          </div>
        </form>
      </Modal>

      {/* Borrow Modal */}
      {showBorrow && (
        <Modal open={!!showBorrow} onClose={() => setShowBorrow(null)} title={`Borrow: ${showBorrow.title}`}>
          <form onSubmit={e => { e.preventDefault(); borrowMutation.mutate({ book_id: showBorrow.id, ...borrowForm }) }} className="space-y-4">
            <FormField label="Borrower Profile ID">
              <input className="input" required placeholder="Paste the user's profile ID" value={borrowForm.borrower_id} onChange={e => setBorrowForm(f => ({ ...f, borrower_id: e.target.value }))} />
              <p className="text-xs text-ink-400 mt-1">You can find this in the student or teacher profile</p>
            </FormField>
            <FormField label="Due Date"><input className="input" type="date" value={borrowForm.due_date} onChange={e => setBorrowForm(f => ({ ...f, due_date: e.target.value }))} /></FormField>
            <div className="flex gap-3 justify-end">
              <button type="button" className="btn-secondary" onClick={() => setShowBorrow(null)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={borrowMutation.isPending}>Confirm Borrow</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
