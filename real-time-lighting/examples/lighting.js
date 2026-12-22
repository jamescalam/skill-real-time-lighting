// Two switchable lamps, each with a visible lens, and a movable blocker. Nothing else lights the scene.
// Run the folder with `npm install && npm run dev`, or import this file into a Vite project with three@0.187.0:
//   const demo = createLighting(canvas)
//   demo.setSources('none')   // every source off: the brightest linear pixel must be 0
//   demo.setLamp(1, false)    // lamp1's lens and its spill go off together
//   demo.setBlocker(0.4)      // move the blocker (metres along x) and watch its shadow follow
//   demo.setFault(true)       // plant a leak: red light stays on the wall when lamp1 is off
//   demo.captureLinear()      // linear HDR floats, before exposure and tone mapping
import * as THREE from 'three'

export const LAMPS = [
  {id: 'lamp0', label: 'Warm lamp', color: 0xffd7a8, x: -1.6},
  {id: 'lamp1', label: 'Red lamp', color: 0xff1a08, x: 1.6}
]
export const SOURCE_MODES = ['none', 'lamp0', 'lamp1', 'all']

const LAMP_HEIGHT = 2.4 // metres
const LAMP_CANDELA = 14 // SpotLight intensity: three.js uses physical units, decay 2
const LAMP_RANGE = 6 // metres; three.js fades the light to zero at this distance
const LENS_EMISSION = 40 // emissive intensity of a lit lens, scene-relative
const BLOCKER = {width: 0.5, height: 1.2, depth: 0.5}

export function createLighting(canvas, {width = 640, height = 360, pixelRatio = 1} = {}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'})
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.AgXToneMapping // saturated red rolls off instead of clipping to pink
  renderer.toneMappingExposure = 1 // a multiplier: +1 EV is 2, -1 EV is 0.5
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap // 0.187.0 no longer has PCFSoftShadowMap: it warns and falls back to this

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x000000) // no scene.environment and no ambient light: unlit stays black
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 30)
  camera.position.set(0, 2.2, 5.5)
  camera.lookAt(0, 0.8, 0)

  // Albedo between about 0.04 and 0.8 in linear light. Pure white or black hides exposure faults.
  const concrete = new THREE.MeshStandardMaterial({name: 'concrete', color: 0x8a8a86, roughness: 0.85, metalness: 0})
  const paint = new THREE.MeshStandardMaterial({name: 'paint', color: 0x5b6f86, roughness: 0.6, metalness: 0})
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), concrete)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), concrete)
  wall.position.set(0, 2, -1.5)
  wall.receiveShadow = true
  const blocker = new THREE.Mesh(new THREE.BoxGeometry(BLOCKER.width, BLOCKER.height, BLOCKER.depth), paint)
  blocker.position.set(0, BLOCKER.height / 2, 0)
  blocker.castShadow = blocker.receiveShadow = true
  scene.add(floor, wall, blocker)

  const lensGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.06, 24)
  const lamps = LAMPS.map((spec) => {
    const color = new THREE.Color(spec.color)
    const light = new THREE.SpotLight(color, LAMP_CANDELA, LAMP_RANGE, Math.PI / 3, 0.4, 2)
    light.position.set(spec.x, LAMP_HEIGHT, 0)
    light.target.position.set(0, 0, 0.6) // a little toward the viewer, so the blocker's front is lit
    light.castShadow = true
    light.shadow.mapSize.set(1024, 1024)
    light.shadow.camera.near = 0.2
    light.shadow.bias = -0.0005
    light.shadow.normalBias = 0.02
    const lens = new THREE.Mesh(lensGeometry, new THREE.MeshStandardMaterial({name: `${spec.id} lens`, color: 0x000000, emissive: color}))
    lens.position.set(spec.x, LAMP_HEIGHT + 0.03, 0)
    lens.castShadow = false // the emitter must not shadow its own light
    scene.add(light, light.target, lens)
    return {spec, light, lens, on: true, level: 1}
  })

  // The planted fault: a red wash on the wall that nothing switches off, like a leftover proxy light
  // or a bake that kept the lamp's spill. Off unless setFault(true).
  const stray = new THREE.PointLight(LAMPS[1].color, 3, 4, 2)
  stray.position.set(1.4, 2.2, -0.9)
  stray.visible = false
  scene.add(stray)

  const applyLamp = (lamp) => {
    const level = lamp.on ? lamp.level : 0
    lamp.light.intensity = LAMP_CANDELA * level // one level drives the spill...
    lamp.lens.material.emissiveIntensity = LENS_EMISSION * level // ...and the visible emitter
    lamp.light.visible = level > 0 // a hidden light skips its shadow pass
  }
  lamps.forEach(applyLamp)

  const linearTarget = new THREE.WebGLRenderTarget(1, 1, {type: THREE.FloatType})
  const draw = () => renderer.render(scene, camera)

  const api = {
    renderer, scene, camera, lamps,
    resize(w, h, ratio = pixelRatio) {
      renderer.setPixelRatio(Math.min(ratio, 2)) // past 2 costs fill rate with little visible gain
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const size = renderer.getDrawingBufferSize(new THREE.Vector2())
      linearTarget.setSize(size.x, size.y)
      draw()
    },
    setLamp(index, on) {
      lamps[index].on = Boolean(on)
      applyLamp(lamps[index])
      draw()
    },
    setSources(mode) {
      if (!SOURCE_MODES.includes(mode)) throw new Error(`sources must be one of ${SOURCE_MODES.join(', ')}`)
      lamps.forEach((lamp) => {
        lamp.on = mode === 'all' || mode === lamp.spec.id
        applyLamp(lamp)
      })
      draw()
    },
    // From the first example: one strength for both lamps (0 = off, 1 = default).
    setStrength(value) {
      lamps.forEach((lamp) => {
        lamp.level = Math.max(0, value)
        applyLamp(lamp)
      })
      draw()
    },
    setBlocker(x) {
      blocker.position.x = THREE.MathUtils.clamp(x, -2.5, 2.5)
      draw()
    },
    setBlocked(visible) {
      blocker.visible = Boolean(visible)
      draw()
    },
    setExposure(value) {
      renderer.toneMappingExposure = Math.max(0, value)
      draw()
    },
    setFault(on) {
      stray.visible = Boolean(on)
      draw()
    },
    // Linear HDR RGBA floats, bottom row first: before exposure, tone mapping and sRGB encoding.
    captureLinear() {
      const {width: w, height: h} = linearTarget
      const pixels = new Float32Array(w * h * 4)
      renderer.setRenderTarget(linearTarget)
      renderer.render(scene, camera)
      renderer.readRenderTargetPixels(linearTarget, 0, 0, w, h, pixels)
      renderer.setRenderTarget(null)
      draw()
      return {width: w, height: h, pixels}
    },
    // The displayed 8-bit frame, read straight after it's drawn.
    captureDisplay() {
      draw()
      const gl = renderer.getContext()
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return {width: w, height: h, pixels}
    },
    // Where a world point lands in a capture (bottom row first).
    toPixel(x, y, z) {
      const p = new THREE.Vector3(x, y, z).project(camera)
      const {width: w, height: h} = linearTarget
      return {px: Math.round((p.x + 1) / 2 * (w - 1)), py: Math.round((p.y + 1) / 2 * (h - 1))}
    },
    // The floor point lamp i lights through the blocker's centre: in shadow while the blocker is there.
    shadowPoint(index) {
      const from = lamps[index].light.position
      const through = blocker.position
      const t = from.y / (from.y - through.y)
      return {x: from.x + (through.x - from.x) * t, y: 0, z: from.z + (through.z - from.z) * t}
    },
    materials() {
      const seen = new Set()
      scene.traverse((o) => o.material && seen.add(o.material))
      return [...seen].map((m) => ({name: m.name, color: m.color.toArray(), metalness: m.metalness, emissive: m.emissive.getHex() !== 0}))
    },
    // One frame's draw calls and triangles, shadow passes included, and CPU time to submit it.
    measure(frames = 30) {
      const start = performance.now()
      for (let i = 0; i < frames; i++) draw()
      return {calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, cpuMsPerFrame: (performance.now() - start) / frames}
    },
    dispose() {
      linearTarget.dispose()
      lensGeometry.dispose()
      for (const mesh of [floor, wall, blocker]) mesh.geometry.dispose()
      for (const material of [concrete, paint, ...lamps.map((l) => l.lens.material)]) material.dispose()
      for (const light of [stray, ...lamps.map((l) => l.light)]) light.dispose()
      renderer.dispose()
    }
  }
  api.resize(width, height)
  return api
}
