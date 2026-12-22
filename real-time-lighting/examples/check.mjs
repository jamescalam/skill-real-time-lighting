// Headless check of the two-lamp scene: darkness, isolation, additivity, shadow, exposure, cost.
// npm install && npx playwright-core install chromium && npm run check
// BROWSER=webkit runs the same checks in WebKit (npx playwright-core install webkit first).
import {createServer} from 'vite'
import {chromium, webkit} from 'playwright-core'

const browserType = process.env.BROWSER === 'webkit' ? webkit : chromium
const server = await createServer({root: import.meta.dirname, logLevel: 'error', server: {port: 0}})
await server.listen()
const url = server.resolvedUrls.local[0]
const browser = await browserType.launch(browserType === chromium ? {args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']} : {})
const page = await browser.newPage({viewport: {width: 800, height: 600}})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
// Every error, and every Three.js warning (such as a removed setting it falls back from). The driver's
// "GPU stall due to ReadPixels" note comes from this check reading pixels back, so it isn't counted.
page.on('console', (m) => {
  if (m.type() === 'error' || (m.type() === 'warning' && m.text().includes('THREE.'))) errors.push(`${m.type()}: ${m.text()}`)
})

let failed = 0
const check = (name, ok, detail) => {
  if (!ok) failed++
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}  ${detail}`)
}

try {
  await page.goto(`${url}?sources=all`)
  await page.waitForFunction(() => window.lighting)

  const r = await page.evaluate(() => {
    const L = window.lighting
    L.resize(640, 360, 1)
    L.setExposure(1)
    L.setBlocked(true)
    L.setBlocker(0)
    L.setFault(false)

    // Brightest linear pixel, and where it is: the maximum, so a small leak can't hide in an average.
    const brightest = ({width, pixels}) => {
      // A NaN or infinite pixel is never "greater than" the max, so count those separately.
      let max = 0, at = 0, nonFinite = 0
      for (let i = 0; i < pixels.length; i += 4) {
        for (let c = 0; c < 3; c++) if (!Number.isFinite(pixels[i + c])) nonFinite++
        const v = Math.max(pixels[i], pixels[i + 1], pixels[i + 2])
        if (v > max) { max = v; at = i / 4 }
      }
      return {max, nonFinite, px: at % width, py: Math.floor(at / width)}
    }
    const patch = ({width, pixels}, {px, py}, channel = 3, radius = 2) => {
      let sum = 0, n = 0
      for (let y = py - radius; y <= py + radius; y++) for (let x = px - radius; x <= px + radius; x++) {
        const i = (y * width + x) * 4
        sum += channel === 3 ? (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3 : pixels[i + channel]
        n++
      }
      return sum / n
    }
    const capture = (mode) => { L.setSources(mode); return L.captureLinear() }
    const out = {}

    // 1. Darkness: every source off.
    out.none = brightest(capture('none'))

    // 2. The planted fault fails the same check, and the brightest pixel is on the wall; repair passes.
    L.setFault(true)
    out.fault = brightest(capture('none'))
    out.wallLine = L.toPixel(0, 0, -1.5).py // floor meets wall here; above it is wall
    L.setFault(false)
    out.repaired = brightest(capture('none'))

    // 3. Each lamp alone: its own lens glows, the other lens doesn't, and the floor under it is lit.
    // The brightest pixel alone can be a lens, so the spill is checked on the floor separately.
    const a = capture('lamp0'), b = capture('lamp1'), all = capture('all')
    out.isolated = L.lamps.map((lamp, i) => {
      const own = i === 0 ? a : b
      const x = lamp.spec.x
      return {
        id: lamp.spec.id,
        lens: patch(own, L.toPixel(x, 2.4, 0), 3, 1),
        otherLens: patch(own, L.toPixel(-x, 2.4, 0), 3, 1),
        floor: patch(own, L.toPixel(x * 0.6, 0, 0.8))
      }
    })

    // 4. Additivity in linear light: lamp0 + lamp1 = all, so nothing is counted twice or lost.
    // Relative to each pixel, so a faint doubled term in a dim area isn't excused by a bright lens.
    // WebKit's shadow-edge filtering differs by about 0.1% between captures, so the limit is 0.5%.
    let worst = 0
    for (let i = 0; i < all.pixels.length; i += 4) for (let c = 0; c < 3; c++) {
      const diff = Math.abs(all.pixels[i + c] - a.pixels[i + c] - b.pixels[i + c])
      worst = Math.max(worst, diff / Math.max(all.pixels[i + c], 1e-2))
    }
    out.additivity = {worst}

    // 5. Shadow follows the blocker: lamp0 alone, at two blocker positions.
    out.shadow = [0, 0.4].map((x) => {
      L.setBlocker(x)
      L.setSources('lamp0')
      const s = L.shadowPoint(0)
      const p = L.toPixel(s.x, 0, s.z)
      L.setBlocked(true); const blocked = patch(L.captureLinear(), p)
      L.setBlocked(false); const open = patch(L.captureLinear(), p)
      L.setBlocked(true)
      return {x, point: s.x, blocked, open}
    })
    L.setBlocker(0)

    // 6. Exposure: x2 brightens the displayed midtone; the linear patch doesn't change.
    L.setSources('all')
    const mid = L.toPixel(-0.9, 0, 0.8)
    const linear1 = patch(L.captureLinear(), mid)
    const display1 = patch(L.captureDisplay(), mid)
    L.setExposure(2)
    const linear2 = patch(L.captureLinear(), mid)
    const display2 = patch(L.captureDisplay(), mid)
    L.setExposure(1)
    out.exposure = {linear1, linear2, display1, display2}

    // 7. Materials: plausible albedo and no metal on painted or concrete surfaces.
    out.materials = L.materials()

    // 8. Cost: draw calls with both shadowed lamps, then with one.
    L.setSources('all'); out.costAll = L.measure()
    L.setSources('lamp0'); out.costOne = L.measure()
    L.setSources('none'); out.costNone = L.measure()
    out.renderer = L.renderer.getContext().getParameter(L.renderer.getContext().VERSION)
    return out
  })

  check('all off is black', r.none.max === 0 && r.none.nonFinite === 0, `brightest linear ${r.none.max}, non-finite ${r.none.nonFinite}`)
  check('planted fault is caught', r.fault.max > 0.01 && r.fault.py > r.wallLine, `brightest ${r.fault.max.toFixed(3)} at (${r.fault.px}, ${r.fault.py}), wall starts at row ${r.wallLine}`)
  check('repair passes', r.repaired.max === 0 && r.repaired.nonFinite === 0, `brightest linear ${r.repaired.max}, non-finite ${r.repaired.nonFinite}`)
  // An unlit lens still reflects the other lamp a little (its specular), so compare with the lit lens.
  for (const l of r.isolated) {
    check(`${l.id} alone: its lens and floor lit, other lens dark`, l.lens > 1 && l.floor > 0.01 && l.otherLens < 1e-3 * l.lens,
      `lens ${l.lens.toFixed(1)}, floor ${l.floor.toFixed(3)}, other lens ${l.otherLens.toExponential(1)}`)
  }
  check('lamp0 + lamp1 = all (linear)', r.additivity.worst <= 5e-3, `worst difference ${(r.additivity.worst * 100).toPrecision(2)}% of the pixel`)
  for (const s of r.shadow) {
    check(`shadow follows blocker at x=${s.x}`, s.blocked < 0.25 * s.open, `floor at x=${s.point.toFixed(2)}: ${s.blocked.toFixed(4)} blocked vs ${s.open.toFixed(4)} open`)
  }
  const e = r.exposure
  check('exposure x2 changes display only', Math.abs(e.linear2 - e.linear1) <= 1e-6 * e.linear1 && e.display2 > e.display1 + 10, `linear ${e.linear1.toFixed(4)} -> ${e.linear2.toFixed(4)}, display ${e.display1.toFixed(1)} -> ${e.display2.toFixed(1)} of 255`)
  const bad = r.materials.filter((m) => !m.emissive && (m.metalness > 0 || Math.max(...m.color) > 0.8 || Math.max(...m.color) < 0.04))
  check('material albedo plausible', bad.length === 0, r.materials.filter((m) => !m.emissive).map((m) => `${m.name} ${m.color.map((c) => c.toFixed(2)).join('/')}`).join(', '))
  check('draw calls within budget', r.costAll.calls <= 12, `both lamps ${r.costAll.calls} calls, one ${r.costOne.calls}, none ${r.costNone.calls}; ${r.costAll.triangles} triangles; CPU ${r.costAll.cpuMsPerFrame.toFixed(2)} ms/frame (software GPU, not a player's)`)
  check('no page errors or warnings', errors.length === 0, errors.join(' | ') || 'none')
  console.log(`${browserType.name()} ${await browser.version()} · ${r.renderer}`)
} finally {
  await browser.close()
  await server.close()
}
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
