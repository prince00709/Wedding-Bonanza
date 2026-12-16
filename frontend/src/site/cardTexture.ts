import type { SampleInvite } from './siteData'

const W = 1024
const H = 1434

const fontsReady = (() => {
  let p: Promise<unknown> | null = null
  return () => {
    if (!p) {
      p = Promise.all([
        document.fonts.load('italic 400 120px "Cormorant Garamond"'),
        document.fonts.load('500 40px "Cormorant Garamond"'),
        document.fonts.load('400 30px Outfit'),
        document.fonts.load('400 120px "Great Vibes"'),
      ]).catch(() => undefined)
    }
    return p
  }
})()

const imageCache = new Map<string, Promise<HTMLImageElement>>()

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = imageCache.get(src)
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = src
    })
    imageCache.set(src, p)
  }
  return p
}

function coverDraw(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  position: string,
) {
  const [px, py] = position.split(' ').map((v) => parseFloat(v) / 100)
  const scale = Math.max(w / img.width, h / img.height)
  const sw = w / scale
  const sh = h / scale
  const sx = (img.width - sw) * (Number.isFinite(px) ? px : 0.5)
  const sy = (img.height - sh) * (Number.isFinite(py) ? py : 0.5)
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

function archPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = w / 2
  ctx.beginPath()
  ctx.moveTo(x, y + h)
  ctx.lineTo(x, y + r)
  ctx.arc(x + r, y + r, r, Math.PI, 0)
  ctx.lineTo(x + w, y + h)
  ctx.closePath()
}

function isDark(hex: string) {
  const c = hex.replace('#', '')
  const n = parseInt(c.length === 3 ? c.replace(/(.)/g, '$1$1') : c, 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return r * 0.299 + g * 0.587 + b * 0.114 < 110
}

export async function paintCardFace(sample: SampleInvite): Promise<HTMLCanvasElement> {
  await fontsReady()
  const img = await loadImage(sample.art)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const dark = isDark(sample.paper)

  // Paper with a faint tooth
  ctx.fillStyle = sample.paper
  ctx.fillRect(0, 0, W, H)
  const grad = ctx.createRadialGradient(W * 0.3, H * 0.15, 40, W * 0.5, H * 0.5, H * 0.8)
  grad.addColorStop(0, dark ? 'rgba(255,240,210,0.05)' : 'rgba(255,255,255,0.45)')
  grad.addColorStop(1, dark ? 'rgba(0,0,0,0.25)' : 'rgba(120,80,60,0.08)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // Gold double hairline frame
  ctx.strokeStyle = sample.accent
  ctx.lineWidth = 3
  ctx.strokeRect(30, 30, W - 60, H - 60)
  ctx.lineWidth = 1.5
  ctx.globalAlpha = 0.7
  ctx.strokeRect(44, 44, W - 88, H - 88)
  ctx.globalAlpha = 1

  // Arched art window
  const ax = 118
  const ay = 112
  const aw = W - ax * 2
  const ah = 760
  ctx.save()
  archPath(ctx, ax, ay, aw, ah)
  ctx.clip()
  coverDraw(ctx, img, ax, ay, aw, ah, sample.artPosition)
  const shade = ctx.createLinearGradient(0, ay + ah * 0.55, 0, ay + ah)
  shade.addColorStop(0, 'rgba(0,0,0,0)')
  shade.addColorStop(1, dark ? 'rgba(0,0,0,0.35)' : 'rgba(40,20,20,0.18)')
  ctx.fillStyle = shade
  ctx.fillRect(ax, ay, aw, ah)
  ctx.restore()
  ctx.strokeStyle = sample.accent
  ctx.lineWidth = 3
  archPath(ctx, ax - 14, ay - 14, aw + 28, ah + 28)
  ctx.stroke()

  // Type
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = dark ? 'rgba(244,239,230,0.62)' : 'rgba(60,40,40,0.6)'
  ctx.font = '400 24px Outfit'
  const kicker = 'TOGETHER WITH THEIR FAMILIES'
  ctx.letterSpacing = '7px'
  ctx.fillText(kicker, W / 2, 960)
  ctx.letterSpacing = '0px'

  ctx.fillStyle = sample.ink
  ctx.font = 'italic 400 112px "Cormorant Garamond"'
  const a = sample.partnerA
  const b = sample.partnerB
  const amp = ' & '
  const wa = ctx.measureText(a).width
  const wamp = ctx.measureText(amp).width
  const wb = ctx.measureText(b).width
  const start = W / 2 - (wa + wamp + wb) / 2
  ctx.textAlign = 'left'
  ctx.fillText(a, start, 1080)
  ctx.fillStyle = sample.accent
  ctx.fillText(amp, start + wa, 1080)
  ctx.fillStyle = sample.ink
  ctx.fillText(b, start + wa + wamp, 1080)

  ctx.textAlign = 'center'
  ctx.fillStyle = sample.accent
  ctx.fillRect(W / 2 - 60, 1128, 120, 2)

  ctx.fillStyle = sample.ink
  ctx.font = '500 40px "Cormorant Garamond"'
  ctx.letterSpacing = '10px'
  ctx.fillText(sample.dateLine, W / 2, 1206)
  ctx.letterSpacing = '4px'
  ctx.font = '400 22px Outfit'
  ctx.fillStyle = dark ? 'rgba(244,239,230,0.6)' : 'rgba(60,40,40,0.62)'
  ctx.fillText(sample.place.toUpperCase(), W / 2, 1262)
  ctx.letterSpacing = '0px'

  return canvas
}

export async function paintCardBack(sample: SampleInvite): Promise<HTMLCanvasElement> {
  await fontsReady()
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 717
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = sample.paper
  ctx.fillRect(0, 0, 512, 717)
  ctx.strokeStyle = sample.accent
  ctx.lineWidth = 2
  ctx.strokeRect(20, 20, 472, 677)
  ctx.textAlign = 'center'
  ctx.fillStyle = sample.accent
  ctx.font = '400 120px "Great Vibes"'
  ctx.fillText(`${sample.partnerA[0]}${sample.partnerB[0]}`, 256, 400)
  return canvas
}
