import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { deflateSync } from 'node:zlib'
import pngToIco from 'png-to-ico'

// Madar icon: deep-navy -> teal gradient rounded square, a white orbit ring
// (مدار = orbit) around a gold center, drawn programmatically at any size.
function crc32(buf) {
  let table = crc32.table
  if (!table) {
    table = crc32.table = Array.from({ length: 256 }, (_, n) => {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      return c >>> 0
    })
  }
  let crc = 0xffffffff
  for (const byte of buf) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
const lerp = (a, b, t) => a + (b - a) * t
const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)))
const smooth = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function render(size) {
  const rgba = Buffer.alloc(size * size * 4)
  const navy = [30, 58, 138], teal = [13, 148, 136], gold = [245, 197, 66], white = [255, 255, 255]
  const angle = -0.42, cos = Math.cos(angle), sin = Math.sin(angle)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size
      const px = u - 0.5, py = v - 0.5
      // rounded square mask (SDF)
      const r = 0.22, qx = Math.abs(px) - (0.5 - r), qy = Math.abs(py) - (0.5 - r)
      const sdf = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
      const bgAlpha = smooth(0.004, -0.004, sdf)
      let color = mix(navy, teal, (u + v) / 2)
      // subtle radial highlight
      const glow = Math.max(0, 1 - Math.hypot(px + 0.18, py + 0.22) * 1.6)
      color = mix(color, [96, 165, 250], glow * 0.35)
      // orbit ellipse ring
      const rx = px * cos - py * sin, ry = px * sin + py * cos
      const ellipse = Math.abs(Math.hypot(rx / 0.34, ry / 0.155) - 1)
      const ringAlpha = smooth(0.16, 0.05, ellipse) * 0.96
      color = mix(color, white, ringAlpha)
      // satellite dot on the orbit
      const sat = Math.hypot(px - 0.295, py + 0.135)
      color = mix(color, gold, smooth(0.052, 0.04, sat))
      // center planet / book core
      const core = Math.hypot(px, py)
      color = mix(color, gold, smooth(0.105, 0.092, core))
      color = mix(color, white, smooth(0.052, 0.042, core) * 0.92)
      const i = (y * size + x) * 4
      rgba[i] = color[0]; rgba[i + 1] = color[1]; rgba[i + 2] = color[2]
      rgba[i + 3] = Math.round(bgAlpha * 255)
    }
  }
  return encodePng(size, rgba)
}

const buildDir = path.resolve('build')
mkdirSync(buildDir, { recursive: true })
writeFileSync(path.join(buildDir, 'icon.png'), render(1024))
const icoSizes = [16, 24, 32, 48, 64, 128, 256]
const ico = await pngToIco(icoSizes.map((s) => render(s)))
writeFileSync(path.join(buildDir, 'icon.ico'), ico)
console.log(`icon.png (1024) + icon.ico (${icoSizes.join(',')}) written to build/`)
