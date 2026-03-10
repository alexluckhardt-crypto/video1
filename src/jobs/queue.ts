// src/jobs/queue.ts
// Background job queue using Bull (Redis-backed).
// Falls back to in-process mock execution if Redis is not configured.

import type { JobType } from '@/types'

// ─── Job Queue Abstraction ────────────────────────────────────────────────────

interface JobData {
  [key: string]: unknown
}

interface Job {
  id: string
  type: JobType
  data: JobData
}

/**
 * Main job queue interface.
 * Automatically uses Bull (Redis) if REDIS_URL is set,
 * otherwise runs jobs synchronously in-process for local dev.
 */
export class JobQueue {
  static async add(type: JobType, data: JobData): Promise<Job> {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`

    if (process.env.REDIS_URL) {
      return addToBullQueue(jobId, type, data)
    } else {
      // Local dev: run job in background (non-blocking)
      console.log(`[JobQueue] Running ${type} in-process (no Redis configured)`)
      runJobInProcess(type, data).catch(err =>
        console.error(`[JobQueue] Job ${type} failed:`, err)
      )
      return { id: jobId, type, data }
    }
  }
}

async function addToBullQueue(jobId: string, type: JobType, data: JobData): Promise<Job> {
  const Bull = (await import('bull')).default
  const queue = new Bull(type, process.env.REDIS_URL!)

  const job = await queue.add(type, data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    jobId,
  })

  return { id: job.id.toString(), type, data }
}

/**
 * In-process job runner for local development without Redis.
 * Imports and runs the appropriate worker handler directly.
 */
async function runJobInProcess(type: JobType, data: JobData): Promise<void> {
  // Small delay to simulate async behavior
  await new Promise(r => setTimeout(r, 100))

  switch (type) {
    case 'analyze_style_pack': {
      const { analyzeStylePackJob } = await import('./workers/analyzeStylePack')
      await analyzeStylePackJob(data)
      break
    }
    case 'generate_hooks': {
      const { generateHooksJob } = await import('./workers/generateHooks')
      await generateHooksJob(data)
      break
    }
    case 'generate_edit_plan': {
      const { generateEditPlanJob } = await import('./workers/generateEditPlan')
      await generateEditPlanJob(data)
      break
    }
    case 'render_variant': {
      const { renderVariantJob } = await import('./workers/renderVariant')
      await renderVariantJob(data)
      break
    }
    case 'export_video': {
      const { exportVideoJob } = await import('./workers/exportVideo')
      await exportVideoJob(data)
      break
    }
    default:
      console.log(`[JobQueue] No handler for job type: ${type}`)
  }
}
