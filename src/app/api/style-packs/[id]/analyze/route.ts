// src/app/api/style-packs/[id]/analyze/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { JobQueue } from '@/jobs/queue'

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = params

  // Verify ownership
  const { data: pack } = await supabase
    .from('style_packs')
    .select('id, user_id')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!pack) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Update status
  await supabase
    .from('style_packs')
    .update({ status: 'analyzing', updated_at: new Date().toISOString() })
    .eq('id', id)

  // Queue the job
  const job = await JobQueue.add('analyze_style_pack', { stylePackId: id, userId: user.id })

  return NextResponse.json({ data: { jobId: job.id, status: 'analyzing' } })
}
