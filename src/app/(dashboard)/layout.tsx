// src/app/(dashboard)/layout.tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Sidebar from '@/components/layout/Sidebar'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Redirect to sign-in if not authenticated
  if (!user) redirect('/sign-in')

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar user={{ name: user.user_metadata?.name || user.email || 'Creator', email: user.email || '' }} />
      <main style={{ marginLeft: 220, flex: 1, minHeight: '100vh' }}>
        {children}
      </main>
    </div>
  )
}
