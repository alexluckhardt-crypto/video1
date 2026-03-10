// src/app/api/exports/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { JobQueue } from '@/jobs/queue'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { variantId, projectId } = await req.json()

  if (!variantId) return NextResponse.json({ error: 'variantId required' }, { status: 400 })

  const { data: exportRecord, error } = await supabase
    .from('exports')
    .insert({
      user_id: user.id,
      variant_id: variantId,
      project_id: projectId || null,
      status: 'queued',
      format: 'mp4',
      resolution: '1080x1920',
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await JobQueue.add('export_video', { exportId: exportRecord.id, variantId, userId: user.id })

  return NextResponse.json({ data: exportRecord }, { status: 202 })
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('exports')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}
