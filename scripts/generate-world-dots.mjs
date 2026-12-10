// Build-time generator for the Home dot-matrix map (V3 HE-01). Not part of the app bundle.
//
//   node scripts/generate-world-dots.mjs path/to/ne_110m_admin_0_countries.geojson
//
// Input is Natural Earth (public domain). Output is src/data/worldDots.json: a regular grid of land dots on a
// Pacific-centred Mercator projection, each tagged by country (AU, JP, EC) or "other".
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const input = process.argv[2]
if (!input) {
  console.error('Usage: node scripts/generate-world-dots.mjs <ne_110m_admin_0_countries.geojson>')
  process.exit(1)
}

// View window. Longitudes run 0-360 so the Pacific is continuous (Japan and Australia on the left, Ecuador on the right).
// Mercator (rows evenly spaced in projected y) gives the familiar world shape and a taller map than equirectangular.
const LON_MIN = 86
const LON_MAX = 300
const LAT_MAX = 75
const LAT_MIN = -58
const STEP = 2

const TRACKED = new Set(['AU', 'JP', 'EC'])
const PINS = { AU: [134, -25.5], JP: [138.5, 36.5], EC: [281.5, -1.5] }

const geo = JSON.parse(readFileSync(input, 'utf8'))

/** @type {{ code: string, rings: number[][][][] }[]} */
const shapes = []
for (const f of geo.features) {
  const iso = f.properties.ISO_A2_EH && f.properties.ISO_A2_EH !== '-99' ? f.properties.ISO_A2_EH : f.properties.ISO_A2
  const code = TRACKED.has(iso) ? iso : 'other'
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  shapes.push({ code, rings: polys })
}

function inRing(x, y, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function inPolygon(x, y, poly) {
  if (!inRing(x, y, poly[0])) return false
  for (let h = 1; h < poly.length; h++) if (inRing(x, y, poly[h])) return false
  return true
}

function classify(lon, lat) {
  const x = lon > 180 ? lon - 360 : lon
  let hit = null
  for (const s of shapes) {
    for (const poly of s.rings) {
      if (inPolygon(x, lat, poly)) {
        if (s.code !== 'other') return s.code
        hit = 'other'
      }
    }
  }
  return hit
}

const rad = (d) => (d * Math.PI) / 180
const deg = (r) => (r * 180) / Math.PI
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2))
const invMercY = (y) => deg(2 * Math.atan(Math.exp(y)) - Math.PI / 2)
const Y_TOP = mercY(LAT_MAX)
const Y_BOTTOM = mercY(LAT_MIN)
const STEP_Y = rad(STEP) // one grid cell is square on screen: STEP degrees of longitude = the same projected distance
const cols = Math.round((LON_MAX - LON_MIN) / STEP)
const rows = Math.round((Y_TOP - Y_BOTTOM) / STEP_Y)
const out = { step: STEP, cols, rows, other: [], AU: [], JP: [], EC: [], pins: {} }

for (let r = 0; r < rows; r++) {
  const lat = invMercY(Y_TOP - (r + 0.5) * STEP_Y)
  for (let c = 0; c < cols; c++) {
    const lon = LON_MIN + (c + 0.5) * STEP
    const code = classify(lon, lat)
    if (code) out[code].push(c, r)
  }
}

for (const [code, [lon, lat]] of Object.entries(PINS)) {
  out.pins[code] = { col: (lon - LON_MIN) / STEP, row: (Y_TOP - mercY(lat)) / STEP_Y }
}

const dest = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'worldDots.json')
writeFileSync(dest, JSON.stringify(out))
const total = out.other.length / 2 + out.AU.length / 2 + out.JP.length / 2 + out.EC.length / 2
console.log(`Wrote ${dest}: ${cols}x${rows} grid, ${total} dots (AU ${out.AU.length / 2}, JP ${out.JP.length / 2}, EC ${out.EC.length / 2})`)
