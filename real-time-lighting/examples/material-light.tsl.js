// Moving lights in your own materials (water, fog, spray, rain), for WebGPURenderer on WebGPU or its WebGL 2 fallback.
// The same functions as material-light.glsl.js, which explains them. When to use each: ../references/materials.md
//   const lights = createMaterialLights()
//   lights.set(0, engine.position, 0.3, engineColor)      // every frame; black when the engine is off
//   visible: your shadow test, (P, light's place) => 1 where the light reaches P, 0 behind a wall
//   material.colorNode = lights.glow(cameraPosition, rayDirection, distance, sigmaS, sigmaT, 0.8, 0.5)
import {Vector3, Vector4} from 'three/webgpu'
import {Fn, Loop, atan, clamp, dot, exp, float, int, length, max, mix, normalize, reflect, smoothstep, sqrt, step, tan, uniform, uniformArray, vec3} from 'three/tsl'

const PI = Math.PI

export function createMaterialLights({max: count = 4, range = 40, steps = 6, visible = () => float(1)} = {}) {
  const positions = Array.from({length: count}, () => new Vector4(0, 0, 0, 0.1))
  const colors = Array.from({length: count}, () => new Vector3()) // all black: nothing glows until set
  const uPos = uniformArray(positions, 'vec4'), uColor = uniformArray(colors, 'vec3'), uRange = uniform(range)

  const window = (d2) => { const q = d2.div(uRange.mul(uRange)); return q.mul(q).oneMinus().saturate().pow2() }
  const falloff = (d2, r) => window(d2).div(d2.add(r.mul(r)))
  // Adds up f(position, radius, color) over the lights.
  const each = (f) => {
    const sum = vec3(0).toVar()
    Loop(count, ({i}) => { const p = uPos.element(i); sum.addAssign(f(p.xyz, p.w, uColor.element(i))) })
    return sum
  }

  const phase = (c, g) => {
    const q = max(g.mul(g).add(1).sub(g.mul(c).mul(2)), 1e-4)
    return g.mul(g).oneMinus().div(q.mul(sqrt(q)).mul(4 * PI))
  }

  const irradiance = Fn(([P, N]) => each((at, r, color) => {
    const v = at.sub(P).toVar(), d2 = dot(v, v).toVar()
    return color.mul(falloff(d2, r).mul(visible(P, at))).mul(max(dot(N, v).div(sqrt(max(d2, 1e-6))), 0))
  }))

  const specular = Fn(([P, N, V, roughness, f0]) => {
    const nv = max(dot(N, V), 1e-3).toVar(), a0 = max(roughness.mul(roughness), 0.002).toVar(), a2 = a0.mul(a0).toVar()
    return each((at, r, color) => {
      const v = at.sub(P).toVar(), d2 = max(dot(v, v), 1e-6).toVar(), d = sqrt(d2).toVar()
      const L = v.div(d).toVar(), H = normalize(L.add(V)).toVar()
      const nl = max(dot(N, L), 0).toVar(), nh = max(dot(N, H), 0).toVar()
      const a = a0.add(r.div(d.mul(2))).saturate().toVar(), w2 = a.mul(a).toVar()
      const q = nh.mul(nh).mul(w2.sub(1)).add(1).toVar()
      const D = a2.div(q.mul(q).mul(PI)) // w2 / (PI q²) × (a2 / w2)
      const gv = nl.mul(sqrt(nv.mul(nv).mul(a2.oneMinus()).add(a2))), gl = nv.mul(sqrt(nl.mul(nl).mul(a2.oneMinus()).add(a2)))
      const vis = float(0.5).div(max(gv.add(gl), 1e-4))
      const F = f0.add(f0.oneMinus().mul(dot(V, H).saturate().oneMinus().pow(5)))
      return color.mul(falloff(d2, r).mul(visible(P, at))).mul(nl.mul(D).mul(vis).mul(F))
    })
  })

  const mirror = Fn(([P, N, V, f0, blur]) => {
    const R = reflect(V.negate(), N).toVar()
    return each((at, r, color) => {
      const v = at.sub(P).toVar(), b = dot(v, R).toVar(), miss = length(v.sub(R.mul(b))).toVar()
      const e = blur.mul(max(b, 0)).add(1e-5).toVar()
      const seen = step(0, b).mul(smoothstep(r.sub(e), r.add(e), miss).oneMinus()).div(r.mul(r).add(e.mul(e).mul(0.2)).mul(PI))
      return color.mul(visible(P, at).mul(window(dot(v, v))).mul(seen))
    }).mul(f0.add(f0.oneMinus().mul(dot(N, V).saturate().oneMinus().pow(5))))
  })

  const scatterAt = Fn(([P, V, g]) => each((at, r, color) => {
    const v = P.sub(at).toVar(), d2 = max(dot(v, v), 1e-6).toVar()
    return color.mul(falloff(d2, r).mul(visible(P, at))).mul(phase(dot(v.div(sqrt(d2)), V), g))
  }))

  const glowFast = Fn(([ro, rd, dist, sigmaS, sigmaT]) => each((at, r, color) => {
    const v = at.sub(ro).toVar(), b = dot(v, rd).toVar(), h2 = max(dot(v, v).sub(b.mul(b)), 0).toVar(), h = sqrt(h2.add(r.mul(r))).toVar()
    const span = atan(dist.sub(b).div(h)).add(atan(b.div(h))).div(h)
    const t = clamp(b, 0, dist).toVar(), d2 = h2.add(t.sub(b).pow2()).toVar()
    return color.mul(sigmaS).mul(exp(sigmaT.negate().mul(t.add(sqrt(d2))))).mul(span.mul(window(d2)).div(4 * PI))
  }))

  const glow = Fn(([ro, rd, dist, sigmaS, sigmaT, g, jitter]) => each((at, r, color) => {
    const v = at.sub(ro).toVar(), b = dot(v, rd).toVar(), h = sqrt(max(dot(v, v).sub(b.mul(b)), 0).add(r.mul(r))).toVar()
    const a0 = atan(b.negate().div(h)).toVar(), a1 = atan(dist.sub(b).div(h)).toVar(), part = vec3(0).toVar()
    Loop({start: int(0), end: int(steps), type: 'int', condition: '<', name: 'k'}, ({k}) => {
      const x = float(k).add(jitter).div(steps).toVar() // squared below: more points on the eye's side
      const t = clamp(b.add(h.mul(tan(mix(a0, a1, x.mul(x))))), 0, dist).toVar()
      const p = ro.add(rd.mul(t)).toVar(), u = p.sub(at).toVar(), d2 = max(dot(u, u), 1e-6).toVar(), d = sqrt(d2).toVar()
      part.addAssign(exp(sigmaT.negate().mul(t.add(d))).mul(phase(dot(u.div(d), rd.negate()), g).mul(window(d2)).mul(x).mul(2).mul(visible(p, at))))
    })
    return color.mul(sigmaS).mul(part).mul(a1.sub(a0).div(h.mul(steps)))
  }))

  const thinGlow = Fn(([P, V, metres, sigmaS, sigmaA, g]) => scatterAt(P, V, g)
    .mul(exp(sigmaS.negate().mul(metres)).oneMinus()).mul(exp(sigmaA.negate().mul(metres))))

  // Plain numbers are fine as arguments: they become nodes here.
  const nodes = (f) => (...args) => f(...args.map((a) => typeof a === 'number' ? float(a) : a))
  return {
    irradiance: nodes(irradiance), specular: nodes(specular), mirror: nodes(mirror), scatterAt: nodes(scatterAt),
    glowFast: nodes(glowFast), glow: nodes(glow), thinGlow: nodes(thinGlow),
    set(i, position, radius, color, strength = 1) {
      positions[i].set(position.x, position.y, position.z, radius)
      colors[i].set(color.r, color.g, color.b).multiplyScalar(strength)
    }
  }
}

// How far a dry surface soaks up water, guessed from its roughness: 0 for smooth things and metal.
export const porosity = (roughness, metalness) => float(metalness).oneMinus().mul(float(roughness).sub(0.5).div(0.4).saturate())
export const wetAlbedo = (albedo, porous, wet) => albedo.mul(mix(1, mix(1, 0.2, porous), wet))
export const wetRoughness = (roughness, porous, wet) => float(roughness).mul(mix(1, mix(1, 0.2, porous), float(wet).mul(0.5)))
