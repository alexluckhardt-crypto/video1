// src/app/api/generate/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { JobQueue } from '@/jobs/queue'
import type { GenerateRequest } from '@/types'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body: GenerateRequest = await req.json()
  const { projectId, stylePackId, salesIntensity, matchExampleId } = body

  if (!projectId || !stylePackId) {
    return NextResponse.json({ error: 'projectId and stylePackId required' }, { status: 400 })
  }

  // Create generation record
  const { data: generation, error } = await supabase
    .from('generations')
    .insert({
      project_id: projectId,
      style_pack_id: stylePackId,
      sales_intensity: salesIntensity,
      match_example_id: matchExampleId || null,
      status: 'pending',
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Update project status
  await supabase.from('projects').update({ status: 'processing' }).eq('id', projectId)

  // Queue generation jobs
  const jobData = { generationId: generation.id, projectId, stylePackId, salesIntensity, matchExampleId }

  await Promise.all([
    JobQueue.add('generate_hooks', jobData),
    JobQueue.add('generate_edit_plan', jobData),
  ])

  return NextResponse.json({ data: { generationId: generation.id, status: 'pending' } }, { status: 202 })
}
