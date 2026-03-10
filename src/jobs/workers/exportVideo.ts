// src/jobs/workers/exportVideo.ts
// Packages the final export. STUB renders a placeholder file.

import { createAdminClient } from '@/lib/supabase/server'

export async function exportVideoJob(data: Record<string, unknown>) {
  const { exportId, variantId } = data as { exportId: string; variantId: string }
  const supabase = createAdminClient()

  await supabase.from('exports').update({ status: 'rendering' }).eq('id', exportId)

  /**
   * TODO — Real implementation:
   * 1. Fetch variant + edit plan
   * 2. Run renderVariantJob if not already rendered
   * 3. Apply any user tweaks (hook swap, sales intensity override)
   * 4. Burn in captions using FFmpeg libass
   * 5. Add music track at correct levels
   * 6. Export at 1080x1920 for TikTok
   * 7. Upload to exports bucket
   * 8. Update export record with final URL
   */

  await new Promise(r => setTimeout(r, 3000))

  const mockFileName = `export_${exportId}.mp4`
  const mockUrl = `/exports/${mockFileName}`

  await supabase.from('exports').update({
    status: 'complete',
    file_url: mockUrl,
    file_name: mockFileName,
    completed_at: new Date().toISOString(),
  }).eq('id', exportId)

  console.log(`[exportVideo] STUB complete for export ${exportId}`)
}
