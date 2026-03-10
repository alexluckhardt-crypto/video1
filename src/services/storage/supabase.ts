// src/services/storage/supabase.ts
// Handles file uploads and signed URL generation via Supabase Storage.

import type { UploadResponse } from '@/types'

const BUCKETS = {
  examples: process.env.SUPABASE_STORAGE_BUCKET_EXAMPLES || 'style-examples',
  footage: process.env.SUPABASE_STORAGE_BUCKET_FOOTAGE || 'raw-footage',
  exports: process.env.SUPABASE_STORAGE_BUCKET_EXPORTS || 'exports',
} as const

type BucketKey = keyof typeof BUCKETS

/**
 * Upload a file to Supabase Storage (server-side, uses service role)
 */
export async function uploadFile(
  bucket: BucketKey,
  userId: string,
  folder: string,
  fileName: string,
  buffer: Buffer,
  contentType: string
): Promise<UploadResponse> {
  const { createAdminClient } = await import('@/lib/supabase/server')
  const supabase = createAdminClient()

  const filePath = `${userId}/${folder}/${fileName}`

  const { data, error } = await supabase.storage
    .from(BUCKETS[bucket])
    .upload(filePath, buffer, { contentType, upsert: true })

  if (error) throw new Error(`Upload failed: ${error.message}`)

  const { data: urlData } = supabase.storage
    .from(BUCKETS[bucket])
    .getPublicUrl(filePath)

  return {
    fileUrl: urlData.publicUrl,
    filePath,
    fileName,
  }
}

/**
 * Get a signed URL for a private file (time-limited access)
 */
export async function getSignedUrl(
  bucket: BucketKey,
  filePath: string,
  expiresIn = 3600
): Promise<string> {
  const { createAdminClient } = await import('@/lib/supabase/server')
  const supabase = createAdminClient()

  const { data, error } = await supabase.storage
    .from(BUCKETS[bucket])
    .createSignedUrl(filePath, expiresIn)

  if (error) throw new Error(`Signed URL failed: ${error.message}`)
  return data.signedUrl
}

/**
 * Delete a file from storage
 */
export async function deleteFile(bucket: BucketKey, filePath: string): Promise<void> {
  const { createAdminClient } = await import('@/lib/supabase/server')
  const supabase = createAdminClient()

  const { error } = await supabase.storage.from(BUCKETS[bucket]).remove([filePath])
  if (error) throw new Error(`Delete failed: ${error.message}`)
}
