// Mirrors the backend defaults; the server remains the authority.
export const MAX_UPLOAD_MB = 10
export const ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
const EXTENSION = /\.(jpe?g|png|webp)$/i

export function fileError(file: File): string | null {
  if (!EXTENSION.test(file.name)) return 'Only JPG, PNG and WEBP files are supported'
  if (file.size === 0) return 'The file is empty'
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `Must be ${MAX_UPLOAD_MB} MB or smaller`
  return null
}

export function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
