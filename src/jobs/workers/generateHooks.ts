// src/jobs/workers/generateHooks.ts
import { generateHooks } from '@/services/ai/hookGenerator'
import { createAdminClient } from '@/lib/supabase/server'

export async function generateHooksJob(data: Record<string, unknown>) {
  const { generationId, projectId, stylePackId, salesIntensity } = data as {
    generationId: string; projectId: string; stylePackId: string; salesIntensity: number
  }

  const supabase = createAdminClient()

  const { data: project } = await supabase.from('projects').select('*').eq('id', projectId).single()
  const { data: signature } = await supabase.from('style_signatures').select('*').eq('style_pack_id', stylePackId).single()

  const hooks = await generateHooks({
    productName: project?.product_name || 'Product',
    productNotes: project?.product_notes || '',
    styleSignature: signature || undefined,
    salesIntensity,
    generationId,
  })

  await supabase.from('hook_options').insert(
    hooks.map(h => ({
      id: h.id,
      generation_id: generationId,
      hook_type: h.hookType,
      text: h.text,
      score: h.score,
      rationale: h.rationale,
      is_selected: false,
    }))
  )

  console.log(`[generateHooks] Created ${hooks.length} hooks for generation ${generationId}`)
}
