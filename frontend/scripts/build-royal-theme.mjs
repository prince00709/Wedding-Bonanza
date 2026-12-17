// Builds the soft wedding soundtrack for the royal invitation.
// Usage: node scripts/build-royal-theme.mjs
// Writes public/invitation/royal/royal-theme.wav (mono, 44.1 kHz, 16-bit).
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SR = 44100
const BPM = 76
const BEAT = 60 / BPM
const CYCLES = 3
const BARS = 8
const TAIL = 3.4
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/invitation/royal/royal-theme.wav')

const totalBeats = CYCLES * BARS * 4
const len = Math.ceil((totalBeats * BEAT + TAIL) * SR)
const mix = new Float32Array(len)
const padBus = new Float32Array(len)
const boxBus = new Float32Array(len)

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12)

// D major, Canon-style progression: D  A/C#  Bm  F#m  G  D/F#  Em7  A
const CHORDS = [
  [50, 57, 62, 66],
  [49, 57, 61, 64],
  [47, 54, 59, 62],
  [42, 49, 54, 57],
  [43, 50, 55, 59],
  [42, 50, 57, 62],
  [40, 52, 55, 59],
  [45, 52, 57, 61],
]
const BASS = [38, 37, 35, 42, 43, 42, 40, 45]

// Original melody: [beat offset in bar, beats, midi]
const MELODY = [
  [[0, 1.5, 69], [1.5, 0.5, 66], [2, 1, 69], [3, 1, 71]],
  [[0, 2, 69], [2, 2, 64]],
  [[0, 1.5, 66], [1.5, 0.5, 62], [2, 1, 66], [3, 1, 69]],
  [[0, 1.5, 69], [1.5, 0.5, 67], [2, 2, 66]],
  [[0, 1, 67], [1, 1, 71], [2, 1.5, 74], [3.5, 0.5, 71]],
  [[0, 1.5, 69], [1.5, 0.5, 66], [2, 2, 62]],
  [[0, 1, 64], [1, 1, 67], [2, 1, 71], [3, 1, 69]],
  [[0, 3, 69]],
]

function piano(t0, midi, vel, durBeats) {
  const f = mtof(midi)
  const start = Math.floor(t0 * SR)
  const hold = durBeats * BEAT
  const total = Math.floor((hold + 1.1) * SR)
  const baseTau = Math.max(0.4, 2.0 * Math.pow(220 / f, 0.45))
  for (let i = 0; i < total && start + i < len; i++) {
    const t = i / SR
    const env = (1 - Math.exp(-t / 0.004)) * (t > hold ? Math.exp(-(t - hold) / 0.18) : 1)
    if (t > 0.02 && env < 1e-4) break
    let s = 0
    for (let k = 1; k <= 8; k++) {
      const fk = f * k * Math.sqrt(1 + 0.00035 * k * k)
      if (fk > SR * 0.45) break
      const amp = Math.exp(-k * 0.14) / Math.pow(k, 1.45)
      const decay = Math.exp(-t / (baseTau / (1 + 0.45 * (k - 1))))
      s += amp * Math.sin(2 * Math.PI * fk * t) * decay
    }
    mix[start + i] += s * env * vel * 0.26
  }
}

function bassNote(t0, midi, vel, durBeats) {
  const f = mtof(midi)
  const start = Math.floor(t0 * SR)
  const hold = durBeats * BEAT
  const total = Math.floor((hold + 0.7) * SR)
  for (let i = 0; i < total && start + i < len; i++) {
    const t = i / SR
    const env = (1 - Math.exp(-t / 0.03)) * Math.exp(-t / 1.5) * (t > hold ? Math.exp(-(t - hold) / 0.2) : 1)
    if (t > 0.05 && env < 1e-4) break
    const s = Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * 2 * f * t) * Math.exp(-t / 0.6)
    mix[start + i] += s * env * vel * 0.085
  }
}

function padNote(t0, midi, vel, durBeats) {
  const f = mtof(midi)
  const start = Math.floor(t0 * SR)
  const hold = durBeats * BEAT
  const total = Math.floor((hold + 1.7) * SR)
  const detunes = [-0.0032, 0.0032]
  for (let i = 0; i < total && start + i < len; i++) {
    const t = i / SR
    const att = 1 - Math.exp(-t / 0.5)
    const rel = t > hold ? Math.exp(-(t - hold) / 0.6) : 1
    if (t > 0.05 && att * rel < 1e-4) break
    let s = 0
    for (const d of detunes) {
      const ff = f * (1 + d) * (1 + 0.0014 * Math.sin(2 * Math.PI * 4.6 * t + d * 120))
      for (let k = 1; k <= 6; k++) {
        if (ff * k > SR * 0.4) break
        s += Math.sin(2 * Math.PI * ff * k * t) / k
      }
    }
    padBus[start + i] += s * att * rel * vel * 0.028
  }
}

function musicBox(t0, midi, vel) {
  const f = mtof(midi)
  const start = Math.floor(t0 * SR)
  const total = Math.floor(2.4 * SR)
  const partials = [
    [1, 1, 1.1],
    [2.01, 0.3, 0.6],
    [3.02, 0.16, 0.4],
    [4.2, 0.07, 0.25],
  ]
  for (let i = 0; i < total && start + i < len; i++) {
    const t = i / SR
    const env = 1 - Math.exp(-t / 0.002)
    let s = 0
    for (const [ratio, amp, tau] of partials) {
      s += amp * Math.sin(2 * Math.PI * f * ratio * t) * Math.exp(-t / tau)
    }
    boxBus[start + i] += s * env * vel * 0.075
  }
}

for (let c = 0; c < CYCLES; c++) {
  const cycleStart = c * BARS * 4
  const arpVel = [0.55, 0.68, 0.78][c]
  const padVel = [0.6, 0.85, 1.0][c]
  const arpPattern = [0, 1, 2, 3, 2, 1, 2, 3]
  for (let b = 0; b < BARS; b++) {
    const barStart = (cycleStart + b * 4) * BEAT
    const chord = CHORDS[b]
    // Soft piano arpeggio on eighth notes.
    for (let j = 0; j < 8; j++) {
      const t = barStart + j * 0.5 * BEAT + (Math.sin(c * 3.1 + b * 1.7 + j) * 0.006 + 0.006)
      const vel = arpVel * (j === 0 ? 1 : j % 2 === 0 ? 0.74 : 0.58)
      piano(t, chord[arpPattern[j]] + 12, vel, 0.5 + (j === 0 ? 0.6 : 0))
    }
    // Bass on beat 1 and 3.
    bassNote(barStart, BASS[b], 0.9, 2)
    bassNote(barStart + 2 * BEAT, BASS[b], 0.55, 2)
    // Strings pad, one long chord per bar.
    for (const n of chord) padNote(barStart, n + 12, padVel, 4.1)
    // Melody on cycles 2 and 3.
    if (c >= 1) {
      for (const [off, beats, midi] of MELODY[b]) {
        piano(barStart + off * BEAT, midi, c === 1 ? 0.62 : 0.72, beats)
      }
    }
    // Music box sparkle on the last cycle.
    if (c === 2) {
      musicBox(barStart + 0.02, chord[2] + 24, 0.7)
      musicBox(barStart + 2 * BEAT + 0.02, chord[1] + 24, 0.5)
    }
  }
}

// Gentle low-pass on the pad bus so the strings stay warm.
let lp = 0
const lpA = 1 - Math.exp((-2 * Math.PI * 1500) / SR)
for (let i = 0; i < len; i++) {
  lp += lpA * (padBus[i] - lp)
  mix[i] += lp * 2.1 + boxBus[i]
}

// Soft hall reverb (Schroeder: 4 combs + 2 allpasses) blended under the dry signal.
function reverb(input, wet) {
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ buf: new Float32Array(d), idx: 0, store: 0 }))
  const allpasses = [225, 556].map((d) => ({ buf: new Float32Array(d), idx: 0 }))
  const out = new Float32Array(input.length)
  for (let n = 0; n < input.length; n++) {
    const x = input[n] * 0.35
    let acc = 0
    for (const c of combs) {
      const y = c.buf[c.idx]
      c.store = y * 0.65 + c.store * 0.35
      c.buf[c.idx] = x + c.store * 0.83
      c.idx = (c.idx + 1) % c.buf.length
      acc += y
    }
    let a = acc * 0.25
    for (const ap of allpasses) {
      const y = ap.buf[ap.idx]
      const o = -a + y
      ap.buf[ap.idx] = a + y * 0.5
      ap.idx = (ap.idx + 1) % ap.buf.length
      a = o
    }
    out[n] = input[n] + a * wet
  }
  return out
}

const wet = reverb(mix, 3.2)

// Fades and normalisation.
const fadeIn = 0.01 * SR
const fadeOut = 1.4 * SR
let peak = 0
for (let i = 0; i < len; i++) {
  let g = 1
  if (i < fadeIn) g = i / fadeIn
  if (i > len - fadeOut) g = Math.max(0, (len - i) / fadeOut)
  wet[i] *= g
  const a = Math.abs(wet[i])
  if (a > peak) peak = a
}
const norm = peak > 0 ? 0.95 / peak : 1
// Soft limiter: lifts the quiet parts (about +8 dB) while keeping the peaks under 0 dBFS.
const g = 2.6
const tg = Math.tanh(g)
for (let i = 0; i < len; i++) wet[i] = (Math.tanh(wet[i] * norm * g) / tg) * 0.94
const pcm = Buffer.alloc(44 + len * 2)
pcm.write('RIFF', 0)
pcm.writeUInt32LE(36 + len * 2, 4)
pcm.write('WAVE', 8)
pcm.write('fmt ', 12)
pcm.writeUInt32LE(16, 16)
pcm.writeUInt16LE(1, 20)
pcm.writeUInt16LE(1, 22)
pcm.writeUInt32LE(SR, 24)
pcm.writeUInt32LE(SR * 2, 28)
pcm.writeUInt16LE(2, 32)
pcm.writeUInt16LE(16, 34)
pcm.write('data', 36)
pcm.writeUInt32LE(len * 2, 40)
for (let i = 0; i < len; i++) {
  const v = Math.max(-1, Math.min(1, wet[i]))
  pcm.writeInt16LE(Math.round(v * 32767), 44 + i * 2)
}
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, pcm)
console.log(`Wrote ${OUT} (${(len / SR).toFixed(1)}s, ${(pcm.length / 1048576).toFixed(1)} MB)`)
