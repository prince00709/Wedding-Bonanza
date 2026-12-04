/**
 * 4K cinematic ring scene:
 * blurred wedding mandap + keyed heart jewelry box + gold diamond ring
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'public', 'invitation')
const boxSrc = path.join(outDir, 'src', 'jewelry-box.png')
const stageSrc = path.join(outDir, 'src', 'stage.jpg')

const DEVICES = [
  { name: 'mobile', width: 1290, height: 2796 },
  { name: '4k', width: 2160, height: 3840 },
  { name: '4k-wide', width: 3840, height: 2160 },
]

function isBlackBg(r, g, b) {
  return r <= 28 && g <= 28 && b <= 28
}

async function keyBoxPng() {
  const { data, info } = await sharp(boxSrc)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h, channels } = info

  const mask = new Uint8Array(w * h)
  for (let i = 0, p = 0; i < w * h; i++, p += channels) {
    mask[i] = isBlackBg(data[p], data[p + 1], data[p + 2]) ? 1 : 0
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

  for (let i = 0, p = 0; i < w * h; i++, p += channels) {
    if (visited[i] && mask[i]) data[p + 3] = 0
    else data[p + 3] = 255
  }

  // fringe cleanup
  for (let pass = 0; pass < 3; pass++) {
    const copy = Buffer.from(data)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = (y * w + x) * channels
        if (copy[p + 3] === 0) continue
        let trans = 0
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
        ]) {
          if (copy[((y + dy) * w + (x + dx)) * channels + 3] === 0) trans++
        }
        if (trans >= 4 && isBlackBg(copy[p], copy[p + 1], copy[p + 2])) {
          data[p + 3] = 0
        }
      }
    }
  }

  // soft feather via raw alpha blur
  const hardPng = await sharp(data, { raw: { width: w, height: h, channels } })
    .png()
    .toBuffer()
  const softAlpha = await sharp(hardPng).extractChannel(3).blur(1.1).raw().toBuffer()
  const rgba = await sharp(hardPng).ensureAlpha().raw().toBuffer()
  for (let i = 0; i < w * h; i++) {
    const aHard = rgba[i * 4 + 3]
    const aSoft = softAlpha[i]
    rgba[i * 4 + 3] =
      aHard === 0 ? 0 : Math.min(255, Math.round(aHard * 0.3 + aSoft * 0.7))
  }
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const p = (y * w + x) * 4
      if (rgba[p + 3] === 0) continue
      let border = false
      for (let dy = -2; dy <= 2 && !border; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (rgba[((y + dy) * w + (x + dx)) * 4 + 3] === 0) {
            border = true
            break
          }
        }
      }
      if (!border) rgba[p + 3] = 255
    }
  }

  const cutout = path.join(outDir, 'jewelry-box-cutout.png')
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .png()
    .toFile(cutout)
  return cutout
}

function ringSvg(size) {
  const s = size
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 240 260">
  <defs>
    <linearGradient id="gold" x1="12%" y1="8%" x2="88%" y2="92%">
      <stop offset="0%" stop-color="#fff6d4"/>
      <stop offset="22%" stop-color="#f2d78a"/>
      <stop offset="48%" stop-color="#d4a84a"/>
      <stop offset="70%" stop-color="#9a7020"/>
      <stop offset="100%" stop-color="#f7e7b0"/>
    </linearGradient>
    <linearGradient id="goldInner" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#c9a04a"/>
      <stop offset="50%" stop-color="#7a5818"/>
      <stop offset="100%" stop-color="#e8c878"/>
    </linearGradient>
    <linearGradient id="dia" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="30%" stop-color="#edf4ff"/>
      <stop offset="62%" stop-color="#a8c0de"/>
      <stop offset="100%" stop-color="#f5f9ff"/>
    </linearGradient>
    <radialGradient id="spark" cx="35%" cy="30%" r="65%">
      <stop offset="0%" stop-color="#fff" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="2.2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="shadow"><feGaussianBlur stdDeviation="4"/></filter>
  </defs>
  <ellipse cx="120" cy="232" rx="48" ry="12" fill="#000" opacity="0.35" filter="url(#shadow)"/>
  <!-- band -->
  <ellipse cx="120" cy="176" rx="54" ry="20" fill="none" stroke="url(#gold)" stroke-width="16" filter="url(#soft)"/>
  <ellipse cx="120" cy="176" rx="42" ry="14" fill="none" stroke="url(#goldInner)" stroke-width="5" opacity="0.85"/>
  <ellipse cx="120" cy="170" rx="50" ry="16" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
  <!-- prongs + diamond -->
  <g filter="url(#soft)" transform="translate(120 98)">
    <rect x="-4" y="42" width="8" height="28" rx="2" fill="url(#gold)"/>
    <rect x="-22" y="36" width="7" height="22" rx="2" fill="url(#gold)" transform="rotate(-18)"/>
    <rect x="15" y="36" width="7" height="22" rx="2" fill="url(#gold)" transform="rotate(18)"/>
    <polygon points="0,-34 22,-8 14,36 -14,36 -22,-8" fill="url(#dia)"/>
    <polygon points="0,-34 22,-8 0,-4 -22,-8" fill="rgba(255,255,255,0.65)"/>
    <polygon points="-8,-4 8,-4 14,36 -14,36" fill="rgba(140,175,215,0.35)"/>
    <circle cx="-10" cy="-18" r="5" fill="url(#spark)"/>
    <circle cx="8" cy="8" r="3" fill="#fff" opacity="0.75"/>
  </g>
</svg>`)
}

async function composeDevice(boxCutout, device) {
  const { width, height, name } = device
  const blurSigma = Math.max(6, Math.min(32, Math.round(Math.max(width, height) / 220)))

  // Soft blurred wedding mandap only (box stays sharp as a separate layer in UI)
  const stage = await sharp(stageSrc)
    .resize(width, height, { fit: 'cover', position: 'centre', kernel: sharp.kernel.lanczos3 })
    .blur(blurSigma)
    .modulate({ brightness: 0.9, saturation: 1.06 })
    .jpeg({ quality: 94, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toFile(path.join(outDir, `ring-bg-${name}.jpg`))

  await sharp(path.join(outDir, `ring-bg-${name}.jpg`))
    .webp({ quality: 92, effort: 6 })
    .toFile(path.join(outDir, `ring-bg-${name}.webp`))

  // Full cinematic still (bg + box + ring) for preview / fallback
  const boxMaxW = Math.round(width * (height < width ? 0.3 : 0.64))
  const boxMeta = await sharp(boxCutout).metadata()
  const boxAspect = boxMeta.height / boxMeta.width
  let boxW = boxMaxW
  let boxH = Math.round(boxW * boxAspect)
  const maxH = Math.round(height * 0.54)
  if (boxH > maxH) {
    boxH = maxH
    boxW = Math.round(boxH / boxAspect)
  }

  const boxBuf = await sharp(boxCutout)
    .resize(boxW, boxH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 1.0 })
    .toBuffer()

  const ringSize = Math.round(boxW * 0.2)
  const ringPng = await sharp(ringSvg(Math.max(256, ringSize * 3)))
    .resize(ringSize, Math.round(ringSize * 1.08), {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer()

  const boxLeft = Math.round((width - boxW) / 2)
  const boxTop = Math.round(height * (height < width ? 0.26 : 0.32))
  const ringLeft = boxLeft + Math.round(boxW * 0.4)
  const ringTop = boxTop + Math.round(boxH * 0.48)

  // Soft contact shadow under box
  const shadow = await sharp({
    create: {
      width: Math.round(boxW * 0.86),
      height: Math.round(boxH * 0.14),
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: await sharp({
          create: {
            width: Math.round(boxW * 0.86),
            height: Math.round(boxH * 0.14),
            channels: 4,
            background: { r: 0, g: 0, b: 0, alpha: 0.45 },
          },
        })
          .blur(18)
          .png()
          .toBuffer(),
        left: 0,
        top: 0,
      },
    ])
    .png()
    .toBuffer()

  await sharp(path.join(outDir, `ring-bg-${name}.jpg`))
    .composite([
      {
        input: shadow,
        left: boxLeft + Math.round(boxW * 0.07),
        top: boxTop + Math.round(boxH * 0.9),
      },
      { input: boxBuf, left: boxLeft, top: boxTop },
      { input: ringPng, left: ringLeft, top: ringTop },
    ])
    .jpeg({ quality: 96, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toFile(path.join(outDir, `ring-scene-${name}.jpg`))

  await sharp(path.join(outDir, `ring-scene-${name}.jpg`))
    .webp({ quality: 93, effort: 6 })
    .toFile(path.join(outDir, `ring-scene-${name}.webp`))

  if (name === '4k') {
    const plateH = boxH + Math.round(boxH * 0.08)
    await sharp({
      create: {
        width: boxW,
        height: plateH,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([
        {
          input: shadow,
          left: Math.round(boxW * 0.07),
          top: Math.round(boxH * 0.9),
        },
        { input: boxBuf, left: 0, top: 0 },
        {
          input: ringPng,
          left: Math.round(boxW * 0.4),
          top: Math.round(boxH * 0.48),
        },
      ])
      .png()
      .toFile(path.join(outDir, 'jewelry-box-with-ring.png'))
  }

  const st = fs.statSync(path.join(outDir, `ring-scene-${name}.jpg`))
  console.log(`✓ ring-scene-${name}: ${width}x${height} (${(st.size / 1024 / 1024).toFixed(2)} MB)`)
  return stage
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true })
  console.log('Keying jewelry box...')
  const cutout = await keyBoxPng()
  console.log('Compositing cinematic ring scenes...')
  for (const d of DEVICES) {
    await composeDevice(cutout, d)
  }
  console.log('Done.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
