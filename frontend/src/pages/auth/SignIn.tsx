import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../context/authStore'
import toast from 'react-hot-toast'

export default function SignIn() {
  const navigate = useNavigate()
  const { fetchProfile } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) { toast.error(error.message); return }
      await fetchProfile()
      navigate('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 flex items-center justify-center p-4">
      {/* Background orbs */}
      <div className="absolute top-20 left-20 w-72 h-72 rounded-full bg-brand-500/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 right-20 w-96 h-96 rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md animate-slide-up">
        {/* Brand */}
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur flex items-center justify-center">
            <span className="text-white font-display font-bold text-xl">P</span>
          </div>
          <div>
            <h1 className="font-display font-bold text-white text-xl leading-tight">Pulse School Suite</h1>
            <p className="text-brand-300 text-xs">School Management System</p>
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-xl3 shadow-pop p-8">
          <h2 className="font-display font-bold text-ink-900 text-2xl mb-1">Welcome back</h2>
          <p className="text-ink-400 text-sm mb-7">Sign in to your account to continue</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label">Email address</label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="you@school.edu" required className="input"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label mb-0">Password</label>
                <Link to="/forgot-password" className="text-xs text-brand-600 hover:underline">Forgot password?</Link>
              </div>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••" required className="input pr-10"
                />
                <button type="button" onClick={() => setShowPw(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-300 hover:text-ink-600">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3">
              {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <LogIn size={16} />}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-surface-100 text-center space-y-2">
            <p className="text-xs text-ink-400">
              Have an invitation?{' '}
              <Link to="/accept-invitation" className="text-brand-600 font-medium hover:underline">Create your account</Link>
            </p>
            <p className="text-xs text-ink-400">
              Setting up for the first time?{' '}
              <Link to="/admin-signup" className="text-brand-600 font-medium hover:underline">Admin sign up</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
