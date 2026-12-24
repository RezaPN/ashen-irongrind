const MAX_MEAL_PHOTO_WIDTH = 480
const MEAL_PHOTO_QUALITIES = [0.65, 0.55, 0.45, 0.35]
const MAX_MEAL_PHOTO_DATA_URL_CHARS = 200_000
const MAX_MEAL_PHOTO_UPLOAD_BYTES = 8 * 1024 * 1024
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export { MAX_MEAL_PHOTO_DATA_URL_CHARS }

export function isMealPhotoDataUrl(value: string | null | undefined): boolean {
  if (!value) return false
  if (value.length > MAX_MEAL_PHOTO_DATA_URL_CHARS) return false
  return /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(value)
}

export type CompressMealPhotoResult =
  | { ok: true; dataUrl: string; width: number; height: number }
  | { ok: false; error: string }

export function compressMealPhoto(file: File): Promise<CompressMealPhotoResult> {
  return new Promise((resolve) => {
    if (!file) {
      resolve({ ok: false, error: 'No meal photo was selected.' })
      return
    }
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      resolve({
        ok: false,
        error: 'Meal photos must be JPEG, PNG, or WebP images.',
      })
      return
    }
    if (file.size > MAX_MEAL_PHOTO_UPLOAD_BYTES) {
      resolve({
        ok: false,
        error: 'Meal photo is too large (max 8 MB before compression).',
      })
      return
    }

    const objectUrl = URL.createObjectURL(file)
    const image = new Image()

    const cleanup = () => URL.revokeObjectURL(objectUrl)

    image.onerror = () => {
      cleanup()
      resolve({
        ok: false,
        error: 'That image could not be read. Try a different meal photo.',
      })
    }

    image.onload = () => {
      try {
        const naturalWidth = image.naturalWidth
        const naturalHeight = image.naturalHeight
        if (naturalWidth <= 0 || naturalHeight <= 0) {
          cleanup()
          resolve({
            ok: false,
            error: 'That image has no readable dimensions. Try a different photo.',
          })
          return
        }

        const scale = Math.min(1, MAX_MEAL_PHOTO_WIDTH / naturalWidth)
        const width = Math.max(1, Math.round(naturalWidth * scale))
        const height = Math.max(1, Math.round(naturalHeight * scale))

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')
        if (!context) {
          cleanup()
          resolve({
            ok: false,
            error: 'Image compression is not supported in this browser.',
          })
          return
        }

        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, width, height)
        context.drawImage(image, 0, 0, width, height)

        let dataUrl = ''
        for (const quality of MEAL_PHOTO_QUALITIES) {
          dataUrl = canvas.toDataURL('image/jpeg', quality)
          if (dataUrl.length <= MAX_MEAL_PHOTO_DATA_URL_CHARS) break
        }

        cleanup()

        if (!isMealPhotoDataUrl(dataUrl)) {
          resolve({
            ok: false,
            error:
              'Meal photo is still too large after compression. Try cropping or a smaller image.',
          })
          return
        }

        resolve({ ok: true, dataUrl, width, height })
      } catch {
        cleanup()
        resolve({
          ok: false,
          error: 'Meal photo could not be compressed. Try a different image.',
        })
      }
    }

    image.src = objectUrl
  })
}
