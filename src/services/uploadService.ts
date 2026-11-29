import { compressImageVariants } from '../lib/imageCompression';

export interface UploadedImageResult {
  thumbUrl: string;
  fullUrl: string;
  thumbSizeKb: number;
  fullSizeKb: number;
}

/**
 * Compresses image client-side into WebP thumb (300px) and full (800px),
 * then returns non-base64 URL references (ready to swap for Supabase Storage later).
 */
export async function uploadImage(
  file: File,
  folder: 'products' | 'receipts' | 'logos' | 'covers' = 'receipts'
): Promise<UploadedImageResult> {
  const compressed = await compressImageVariants(file);

  // In mock mode we keep ephemeral object URLs (never base64 in localStorage).
  // When swapped for Supabase Storage, upload compressed.thumbFile & compressed.fullFile here.
  const id = `${folder}_${Date.now().toString(36)}`;
  void id;

  return {
    thumbUrl: compressed.thumbUrl,
    fullUrl: compressed.fullUrl,
    thumbSizeKb: compressed.thumbSizeKb,
    fullSizeKb: compressed.fullSizeKb,
  };
}
