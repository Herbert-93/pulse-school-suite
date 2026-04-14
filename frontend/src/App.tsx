import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from './context/authStore'
import { supabase } from './lib/supabase'

// Auth pages
import SignIn from './pages/auth/SignIn'
import AdminSignUp from './pages/auth/AdminSignUp'
import AcceptInvitation from './pages/auth/AcceptInvitation'
import ForgotPassword from './pages/auth/ForgotPassword'

// Layout
import AppLayout from './components/layout/AppLayout'
import ProtectedRoute from './components/layout/ProtectedRoute'

// Admin pages
import Dashboard from './pages/Dashboard'
import Students from './pages/Students'
import Teachers from './pages/Teachers'
import Classes from './pages/Classes'
import Subjects from './pages/Subjects'
import Exams from './pages/Exams'
import Finance from './pages/Finance'
import Library from './pages/Library'
import Communication from './pages/Communication'
import Notifications from './pages/Notifications'
import InstitutionProfile from './pages/InstitutionProfile'
import GetStarted from './pages/GetStarted'
import UserManagement from './pages/UserManagement'
import Profile from './pages/Profile'
import Assessment from './pages/Assessment'
import Attendance from './pages/Attendance'
import Reports from './pages/Reports'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } }
})

export default function App() {
  const { fetchProfile, isAuthenticated } = useAuthStore()

  useEffect(() => {
    fetchProfile()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') fetchProfile()
      if (event === 'SIGNED_OUT') useAuthStore.getState().setProfile(null)
    })
    return () => subscription.unsubscribe()
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/signin" element={<SignIn />} />
          <Route path="/admin-signup" element={<AdminSignUp />} />
          <Route path="/accept-invitation" element={<AcceptInvitation />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* Protected app routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/get-started" element={<GetStarted />} />
              <Route path="/institution" element={<InstitutionProfile />} />
              <Route path="/students" element={<Students />} />
              <Route path="/teachers" element={<Teachers />} />
              <Route path="/classes" element={<Classes />} />
              <Route path="/subjects" element={<Subjects />} />
              <Route path="/exams" element={<Exams />} />
              <Route path="/finance" element={<Finance />} />
              <Route path="/library" element={<Library />} />
              <Route path="/communication" element={<Communication />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/users" element={<UserManagement />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/assessment" element={<Assessment />} />
              <Route path="/attendance" element={<Attendance />} />
              <Route path="/reports" element={<Reports />} />
            </Route>
          </Route>

          {/* Redirect unknown routes */}
          <Route path="*" element={<Navigate to={isAuthenticated ? '/dashboard' : '/signin'} replace />} />
        </Routes>
      </BrowserRouter>

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: { fontFamily: 'DM Sans, sans-serif', fontSize: '14px', borderRadius: '12px', boxShadow: '0 8px 40px rgba(15,32,87,0.14)' },
        }}
      />
    </QueryClientProvider>
  )
}