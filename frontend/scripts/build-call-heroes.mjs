/**
 * Premium multi-device call-hero pipeline
 * - Keys checkerboard background with flood-fill
 * - Feathers alpha edges for clean contours
 * - Composites onto stage at native high canvas sizes
 * - Exports device-optimized JPEG + WebP with Lanczos + light sharpening
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'public', 'invitation')
const coupleSrc = path.join(outDir, 'src', 'couple.jpg')
const stageSrc = path.join(outDir, 'src', 'stage.jpg')

const DEVICES = [
  // Portrait phones (3x Retina+)
  { name: 'mobile', width: 1290, height: 2796, sharpen: 0.9 },
  // Tablets / foldables
  { name: 'tablet', width: 2048, height: 2732, sharpen: 0.8 },
  // Laptop / landscape desktop
  { name: 'laptop', width: 2880, height: 1800, sharpen: 0.75 },
  // Portrait 4K call canvas
  { name: 'desktop-4k', width: 2160, height: 3840, sharpen: 0.65 },
  // Landscape 4K
  { name: 'desktop-4k-wide', width: 3840, height: 2160, sharpen: 0.6 },
  // Portrait 8K (7680 long edge)
  { name: 'desktop-8k', width: 4320, height: 7680, sharpen: 0.5 },
  // Landscape 8K
  { name: 'desktop-8k-wide', width: 7680, height: 4320, sharpen: 0.45 },
]

function isBg(r, g, b) {
  const avg = (r + g + b) / 3
  const dRG = Math.abs(r - g)
  const dGB = Math.abs(g - b)
  const dRB = Math.abs(r - b)
  return dRG <= 16 && dGB <= 16 && dRB <= 16 && avg <= 252
}

async function keyCouplePng() {
  const { data, info } = await sharp(coupleSrc)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width: w, height: h, channels } = info
  const mask = new Uint8Array(w * h)
  for (let i = 0, p = 0; i < w * h; i++, p += channels) {
    mask[i] = isBg(data[p], data[p + 1], data[p + 2]) ? 1 : 0
  }

  const visited = new Uint8Array(w * h)
  const qx = new Int32Array(w * h)
  const qy = new Int32Array(w * h)
  let qs = 0
  let qe = 0
  const push = (x, y) => {
    const i = y * w + x
    if (visited[i]) return
    visited[i] = 1
    qx[qe] = x
    qy[qe] = y
    qe++
  }

  for (let x = 0; x < w; x++) {
    push(x, 0)
    push(x, h - 1)
  }
  for (let y = 0; y < h; y++) {
    push(0, y)
    push(w - 1, y)
  }

  while (qs < qe) {
    const x = qx[qs]
    const y = qy[qs]
    qs++
    const i = y * w + x
    if (!mask[i]) continue
    if (x + 1 < w) push(x + 1, y)
    if (x - 1 >= 0) push(x - 1, y)
    if (y + 1 < h) push(x, y + 1)
    if (y - 1 >= 0) push(x, y - 1)
  }

  // hard key
  for (let i = 0, p = 0; i < w * h; i++, p += channels) {
    if (visited[i] && mask[i]) data[p + 3] = 0
    else data[p + 3] = 255
  }

  // fringe cleanup passes
  for (let pass = 0; pass < 4; pass++) {
    const copy = Buffer.from(data)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        const p = i * channels
        if (copy[p + 3] === 0) continue
        let trans = 0
        const neighbors = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
        ]
        for (const [dx, dy] of neighbors) {
          const np = ((y + dy) * w + (x + dx)) * channels
          if (copy[np + 3] === 0) trans++
        }
        if (trans >= 3 && isBg(copy[p], copy[p + 1], copy[p + 2])) {
          data[p + 3] = 0
        }
      }
    }
  }

  // Feather edges: blur alpha as RAW pixels (not encoded PNG bytes)
  const hardPng = await sharp(data, { raw: { width: w, height: h, channels } })
    .png()
    .toBuffer()

  const alpha = await sharp(hardPng)
    .extractChannel(3)
    .blur(1.35)
    .raw()
    .toBuffer()

  const rgba = await sharp(hardPng).ensureAlpha().raw().toBuffer()
  for (let i = 0; i < w * h; i++) {
    const aHard = rgba[i * 4 + 3]
    const aSoft = alpha[i]
    // Soften only near edges; keep interiors solid
    rgba[i * 4 + 3] =
      aHard === 0 ? 0 : Math.min(255, Math.round(aHard * 0.25 + aSoft * 0.75))
  }

  // Restore fully opaque cores away from the silhouette edge
  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 3; x++) {
      const p = (y * w + x) * 4
      if (rgba[p + 3] === 0) continue
      let border = false
      for (let dy = -3; dy <= 3 && !border; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (rgba[((y + dy) * w + (x + dx)) * 4 + 3] === 0) {
            border = true
            break
          }
        }
      }
      if (!border) rgba[p + 3] = 255
    }
  }

  const cutoutPath = path.join(outDir, 'couple-cutout.png')
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(cutoutPath)

  return cutoutPath
}

/** Progressive Lanczos upscale — cleaner than a single huge jump */
async function progressiveResize(input, targetW, targetH, opts = {}) {
  const meta = await sharp(input).metadata()
  let w = meta.width
  let h = meta.height
  let buf = await sharp(input).ensureAlpha().png().toBuffer()

  while (w * 2 < targetW || h * 2 < targetH) {
    w = Math.min(targetW, w * 2)
    h = Math.min(targetH, h * 2)
    buf = await sharp(buf)
      .resize(w, h, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 0.4, m1: 0.5, m2: 0.3 })
      .png()
      .toBuffer()
  }

  return sharp(buf)
    .resize(targetW, targetH, {
      fit: opts.fit || 'fill',
      position: opts.position || 'centre',
      kernel: sharp.kernel.lanczos3,
    })
    .toBuffer()
}

async function composeDevice(cutoutPath, device) {
  const { width, height, sharpen, fit = 'cover', position = 'centre' } = device

  // Stage: enlarge, soft depth-of-field blur, then color grade — couple stays sharp on top
  const bgBlur = Math.max(4.5, Math.min(28, Math.round(Math.max(width, height) / 280)))
  let stageBuf = await progressiveResize(stageSrc, width, height, { fit, position })
  stageBuf = await sharp(stageBuf)
    .blur(bgBlur)
    .modulate({ brightness: 1.02, saturation: 1.05 })
    .toBuffer()

  // Couple sizing — fit inside safe frame without overflow
  const coupleMeta = await sharp(cutoutPath).metadata()
  const aspect = coupleMeta.height / coupleMeta.width
  const maxW = Math.round(width * (height < width ? 0.4 : 0.78))
  const maxH = Math.round(height * (height < width ? 0.82 : 0.78))
  let coupleTargetW = maxW
  let coupleTargetH = Math.round(maxW * aspect)
  if (coupleTargetH > maxH) {
    coupleTargetH = maxH
    coupleTargetW = Math.round(maxH / aspect)
  }

  let coupleBuf = await progressiveResize(cutoutPath, coupleTargetW, coupleTargetH)
  // Keep characters crisp / in focus against blurred stage
  coupleBuf = await sharp(coupleBuf)
    .sharpen({ sigma: 1.1, m1: 1.0, m2: 0.5, x1: 2, y2: 10, y3: 20 })
    .toBuffer()

  // Re-feather silhouette at target resolution for smooth, premium edges
  {
    const softAlpha = await sharp(coupleBuf)
      .extractChannel(3)
      .blur(Math.max(1.2, Math.min(3.5, coupleTargetW / 700)))
      .raw()
      .toBuffer()
    const { data: rgba, info: ci } = await sharp(coupleBuf)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const cw = ci.width
    const ch = ci.height
    for (let i = 0; i < cw * ch; i++) {
      const aHard = rgba[i * 4 + 3]
      const aSoft = softAlpha[i]
      rgba[i * 4 + 3] =
        aHard === 0 ? 0 : Math.min(255, Math.round(aHard * 0.2 + aSoft * 0.8))
    }
    // solid cores
    const margin = Math.max(2, Math.round(coupleTargetW / 400))
    for (let y = margin; y < ch - margin; y++) {
      for (let x = margin; x < cw - margin; x++) {
        const p = (y * cw + x) * 4
        if (rgba[p + 3] === 0) continue
        let border = false
        for (let dy = -margin; dy <= margin && !border; dy++) {
          for (let dx = -margin; dx <= margin; dx++) {
            if (rgba[((y + dy) * cw + (x + dx)) * 4 + 3] < 40) {
              border = true
              break
            }
          }
        }
        if (!border) rgba[p + 3] = 255
      }
    }
    coupleBuf = await sharp(rgba, {
      raw: { width: cw, height: ch, channels: 4 },
    })
      .png()
      .toBuffer()
  }

  const left = Math.round((width - coupleTargetW) / 2)
  let top = Math.round(height - coupleTargetH + height * 0.01)
  if (height < width) {
    top = Math.round((height - coupleTargetH) / 2 + height * 0.06)
  } else if (top < Math.round(height * 0.16)) {
    top = Math.round(height * 0.16)
  }
  top = Math.max(0, Math.min(top, height - coupleTargetH))
  const safeLeft = Math.max(0, Math.min(left, width - coupleTargetW))

  const composed = sharp(stageBuf).composite([
    { input: coupleBuf, left: safeLeft, top },
  ])

  const base = composed
    .sharpen({
      sigma: sharpen,
      m1: 0.8,
      m2: 0.4,
      x1: 2,
      y2: 10,
      y3: 20,
    })
    .withMetadata(false)

  const jpgPath = path.join(outDir, `call-hero-${device.name}.jpg`)
  const webpPath = path.join(outDir, `call-hero-${device.name}.webp`)

  await base
    .clone()
    .jpeg({ quality: 98, mozjpeg: true, chromaSubsampling: '4:4:4', trellisQuantisation: true, overshootDeringing: true, optimiseScans: true })
    .toFile(jpgPath)

  await base
    .clone()
    .webp({ quality: 95, effort: 6, smartSubsample: false, nearLossless: false })
    .toFile(webpPath)

  const st = fs.statSync(jpgPath)
  console.log(`✓ ${device.name}: ${width}x${height} (${(st.size / 1024 / 1024).toFixed(2)} MB jpg)`)
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true })
  console.log('Keying couple with feathered edges...')
  const cutout = await keyCouplePng()
  console.log('Compositing device masters...')
  for (const device of DEVICES) {
    await composeDevice(cutout, device)
  }

  // Convenience aliases
  for (const [from, to] of [
    ['call-hero-desktop-4k.jpg', 'call-hero-4k.jpg'],
    ['call-hero-desktop-8k.jpg', 'call-hero-8k.jpg'],
    ['call-hero-desktop-4k.webp', 'call-hero-4k.webp'],
    ['call-hero-desktop-8k.webp', 'call-hero-8k.webp'],
  ]) {
    fs.copyFileSync(path.join(outDir, from), path.join(outDir, to))
  }

  console.log('Done.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
