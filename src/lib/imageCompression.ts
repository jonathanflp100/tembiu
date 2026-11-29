import imageCompression from 'browser-image-compression';

export interface CompressedImageResult {
  thumbFile: File;
  fullFile: File;
  thumbUrl: string; // ephemeral object URL or uploaded CDN URL (never base64)
  fullUrl: string;
  thumbSizeKb: number;
  fullSizeKb: number;
}

const MAX_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Compresses an uploaded image in-browser into two WebP variants:
 * - thumb: max 300px (~20 KB), quality 0.8
 * - full: max 800px (~60 KB), quality 0.8
 * Never converts to or persists base64 strings.
 */
export async function compressImageVariants(file: File): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Solo se aceptan archivos de imagen (JPG, PNG o WebP).');
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('La imagen supera el límite de 5 MB. Elegí una más liviana.');
  }

  const [thumbFile, fullFile] = await Promise.all([
    imageCompression(file, {
      maxWidthOrHeight: 300,
      maxSizeMB: 0.025,
      initialQuality: 0.8,
      fileType: 'image/webp',
      useWebWorker: true,
    }),
    imageCompression(file, {
      maxWidthOrHeight: 800,
      maxSizeMB: 0.075,
      initialQuality: 0.8,
      fileType: 'image/webp',
      useWebWorker: true,
    }),
  ]);

  const thumbUrl = URL.createObjectURL(thumbFile);
  const fullUrl = URL.createObjectURL(fullFile);

  return {
    thumbFile,
    fullFile,
    thumbUrl,
    fullUrl,
    thumbSizeKb: Math.max(1, Math.round(thumbFile.size / 1024)),
    fullSizeKb: Math.max(1, Math.round(fullFile.size / 1024)),
  };
}
