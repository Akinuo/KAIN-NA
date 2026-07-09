const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET

// See the matching comment in lib/firebase.ts: this is deliberately an
// array + .filter()/.map() rather than `if (!CLOUD_NAME || !UPLOAD_PRESET)`.
// The direct version folds to a compile-time constant when these env vars
// are unset at build time, which can make esbuild/Rollup silently drop huge
// unrelated parts of the bundle (mapbox-gl, in this exact codebase) with a
// "successful" build and zero warning.
const missingCloudinaryVars = [
  ['VITE_CLOUDINARY_CLOUD_NAME', CLOUD_NAME],
  ['VITE_CLOUDINARY_UPLOAD_PRESET', UPLOAD_PRESET],
].filter(([, v]) => !v).map(([k]) => k)

if (missingCloudinaryVars.length > 0) {
  throw new Error(
    `Cloudinary config is incomplete — missing: ${missingCloudinaryVars.join(', ')}. Check your .env file against .env.example.`
  )
}

export async function uploadImage(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', UPLOAD_PRESET)
  formData.append('folder', 'kain-na/spots')

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: 'POST', body: formData }
  )
  if (!res.ok) {
    const message = await res.json().then(
      (d: { error?: { message?: string } }) => d?.error?.message,
      () => undefined
    )
    throw new Error(message ?? `Image upload failed (${res.status})`)
  }
  const data = await res.json()
  return data.secure_url as string
}

export function getOptimizedUrl(url: string, width = 400): string {
  if (!url || !url.includes('cloudinary.com')) return url
  return url.replace('/upload/', `/upload/w_${width},q_auto,f_auto/`)
}
