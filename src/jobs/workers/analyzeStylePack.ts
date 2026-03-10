// src/jobs/workers/analyzeStylePack.ts
import { analyzeStyleExamples } from '@/services/ai/styleAnalysis'
import { createAdminClient } from '@/lib/supabase/server'

export async function analyzeStylePackJob(data: Record<string, unknown>) {
  const { stylePackId } = data as { stylePackId: string }
  const supabase = createAdminClient()

  try {
    // Fetch examples
    const { data: examples } = await supabase
      .from('style_examples')
      .select('*')
      .eq('style_pack_id', stylePackId)

    const { data: transcripts } = await supabase
      .from('transcripts')
      .select('*')
      .in('example_id', (examples || []).map((e: any) => e.id))

    // Run analysis
    const result = await analyzeStyleExamples({
      stylePackId,
      examples: examples || [],
      transcripts: transcripts || [],
    })

    // Save profile
    await supabase.from('style_profiles').upsert({
      style_pack_id: stylePackId,
      ...snakeCase(result.profile),
      updated_at: new Date().toISOString(),
    })

    // Save signature
    await supabase.from('style_signatures').upsert({
      style_pack_id: stylePackId,
      ...snakeCase(result.signature),
      updated_at: new Date().toISOString(),
    })

    // Mark pack as analyzed
    await supabase
      .from('style_packs')
      .update({ status: 'analyzed', updated_at: new Date().toISOString() })
      .eq('id', stylePackId)

    console.log(`[analyzeStylePack] Completed for ${stylePackId}`)
  } catch (err) {
    await supabase
      .from('style_packs')
      .update({ status: 'failed' })
      .eq('id', stylePackId)
    throw err
  }
}

// Simple camelCase to snake_case converter for DB inserts
function snakeCase(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [
      k.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`),
      v,
    ])
  )
}
