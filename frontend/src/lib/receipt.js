// Shrinks a photo in the browser before it is sent, so a receipt stays small (about 150 to 400 KB).
const MAX_SIDE = 1280
const MAX_LENGTH = 700_000

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('image'))
    }
    image.src = url
  })
}

export async function compressReceipt(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('not_image')
  }
  const image = await loadImage(file)
  let side = MAX_SIDE
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', attempt < 2 ? 0.72 : 0.6)
    if (dataUrl.length <= MAX_LENGTH) {
      return dataUrl
    }
    side = Math.round(side * 0.75)
  }
  throw new Error('too_large')
}
