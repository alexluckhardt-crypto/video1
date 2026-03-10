// src/jobs/workers/generateEditPlan.ts
import { generateEditPlan } from '@/services/ai/editPlanner'
import { generateMockHooks } from '@/lib/mockData'
import { createAdminClient } from '@/lib/supabase/server'
import type { VariantKey, HookOption } from '@/types'

const VARIANT_CONFIGS: Array<{ key: VariantKey; name: string; hookIndex: number; score: number; strategy: string; duration: number }> = [
  { key: 'A', name: 'Max Conversion', hookIndex: 0, score: 94, strategy: 'Maximum conversion pressure with urgency stacking, price anchoring, and triple CTA reinforcement', duration: 28 },
  { key: 'B', name: 'Authentic UGC', hookIndex: 1, score: 88, strategy: 'Native UGC feel with handheld camera simulation, raw pacing, and authentic testimonial arc', duration: 34 },
  { key: 'C', name: 'Fast Cut', hookIndex: 7, score: 91, strategy: 'High-retention fast-cut format optimized for watch time with pattern interrupts every 2.3 seconds', duration: 22 },
  { key: 'D', name: 'Trust-Driven', hookIndex: 4, score: 82, strategy: 'Trust-building testimonial arc with social proof stacking and soft authority positioning', duration: 38 },
]

export async function generateEditPlanJob(data: Record<string, unknown>) {
  const { generationId, projectId, stylePackId, salesIntensity } = data as {
    generationId: string; projectId: string; stylePackId: string; salesIntensity: number
  }

  const supabase = createAdminClient()

  const { data: project } = await supabase.from('projects').select('*').eq('id', projectId).single()
  const { data: signature } = await supabase.from('style_signatures').select('*').eq('style_pack_id', stylePackId).single()

  // Get or generate hooks
  const { data: existingHooks } = await supabase.from('hook_options').select('*').eq('generation_id', generationId)
  const hooks: HookOption[] = existingHooks?.length
    ? existingHooks.map((h: any) => ({ ...h, hookType: h.hook_type, isSelected: h.is_selected }))
    : generateMockHooks(project?.product_name || 'Product', generationId)

  // Generate all 4 variants
  for (const config of VARIANT_CONFIGS) {
    const variantId = `var_${generationId}_${config.key}`
    const hook = hooks[config.hookIndex] || hooks[0]

    // Insert variant record
    await supabase.from('generation_variants').upsert({
      id: variantId,
      generation_id: generationId,
      variant_key: config.key,
      variant_name: config.name,
      strategy_summary: config.strategy,
      style_match_score: config.score,
      hook_option_id: hook.id,
      duration_secs: config.duration,
      status: 'rendering',
    })

    // Generate edit plan
    const plan = await generateEditPlan({
      variantId,
      variantKey: config.key,
      variantName: config.name,
      productName: project?.product_name || 'Product',
      productNotes: project?.product_notes || '',
      hook,
      styleSignature: signature || undefined,
      salesIntensity,
    })

    // Save edit plan
    await supabase.from('edit_plans').upsert({
      id: plan.id,
      variant_id: variantId,
      hook_segment: plan.hookSegment,
      body_segments: plan.bodySegments,
      product_demo_segments: plan.productDemoSegments,
      social_proof_segment: plan.socialProofSegment,
      cta_segment: plan.ctaSegment,
      caption_style: plan.captionStyle,
      pacing_target: plan.pacingTarget,
      transition_instructions: plan.transitionInstructions,
      zoom_instructions: plan.zoomInstructions,
      sales_intensity: plan.salesIntensity,
      style_match_confidence: plan.styleMatchConfidence,
      hook_type: plan.hookType,
      product_reveal_target_secs: plan.productRevealTargetSeconds,
      full_json: plan.fullJson,
    })

    // Mark variant ready
    await supabase.from('generation_variants').update({ status: 'ready' }).eq('id', variantId)
  }

  // Mark generation complete
  await supabase.from('generations').update({ status: 'complete', completed_at: new Date().toISOString() }).eq('id', generationId)
  await supabase.from('projects').update({ status: 'generated' }).eq('id', projectId)

  console.log(`[generateEditPlan] Completed 4 variants for generation ${generationId}`)
}
