# What a moving light does to each material

For a lamp, engine, torch or flare that moves through a scene. What you'd see, why, and how to draw it in Three.js 0.187.0.

**How far to trust this.** What light does comes from the linked sources. Each material's short code has been drawn in a small test scene at 1280 × 720, with the light off, on and moved 1 m, on WebGL 2 and WebGPU. The two versions of the shared functions match to within 0.02%. `mlGlow` came within 5% of a slow, exact sum in every case we tried, with `g` up to 0.8. **It was all drawn in software, not on a graphics card, and nothing is timed.** The pictures haven't been compared with photos by a reviewer, or tried in a full game. [What was drawn](#what-was-drawn) lists the rest. "By eye" marks a starting value nobody measured.

**"From a game"** marks a lesson from Kinetik, a browser racing game with its own version of these lights. Each one says what isn't proven. No reviewer has passed them.

[Before you start](#before-you-start) · [Dry rock and concrete](#dry-rock-and-concrete) · [Wet ground and puddles](#wet-ground-and-puddles) · [Paint and carbon](#paint-and-carbon) · [Water's surface](#waters-surface) · [Inside water](#inside-water) · [Foam](#foam) · [Fog and mist](#fog-and-mist) · [Spray and single drops](#spray-and-single-drops) · [Rain](#rain) · [Drops on the lens](#drops-on-the-lens) · [What was drawn](#what-was-drawn) · [Not backed up](#not-backed-up)

## Before you start

1. **Keep one list of lights.** Each has a place, a radius, a colour and a strength. The visible flame, the Three.js light and every shader below read the same entry, so one switch turns it all off.
2. **Let Three.js light solid things.** A `PointLight` or `SpotLight` already handles rock, road, paint and carbon. Change its `intensity`, not `visible`: a changed light count compiles shaders again.
3. **Use the shared functions for the rest:** puddles, water, fog, spray and rain. Copy [`material-light.glsl.js`](../examples/material-light.glsl.js) for `WebGLRenderer`, or [`material-light.tsl.js`](../examples/material-light.tsl.js) for `WebGPURenderer` (WebGPU, or its WebGL 2 fallback). Three.js's shader language, TSL, needs the second.

```js
import {createMaterialLights, MATERIAL_LIGHT_GLSL} from './material-light.glsl.js'
const lights = createMaterialLights(THREE, {range: 40})
// each frame
point.position.copy(engine.position); point.intensity = 60 * power   // solid things
lights.set(0, engine.position, 0.3, engineColor, 60 * power)         // water, fog, spray
```

In the snippets, `P` is the point, `N` its normal and `V` the direction to the eye, all in world space. Colours are linear.

**Three checks for every material:**

- **Light off:** the brightest linear pixel it adds is 0.
- **Light moved 1 m:** every effect moves with it in the same frame.
- **Light behind a wall:** nothing glows in front. The shared functions let light through walls until you give them a test: see below.

```glsl
// Before MATERIAL_LIGHT_GLSL. insideShadow is yours: 1 where light L reaches P, 0 behind a wall.
float insideShadow(vec3 P, vec3 L);
#define ML_VISIBLE(P, i) insideShadow(P, mlPos[i].xyz)
```

With the TSL version, pass it in: `createMaterialLights({visible: (P, L) => insideShadow(P, L)})`. `mlGlowFast` can't use it, as it takes no steps.

**Two traps in Three.js itself** (read in its source, 0.187.0):

- A point light's brightness is capped only within about 10 cm, at 100 times its strength at 1 m. One that skims a wall burns a white spot. Keep it at least its own radius away.
- A `PointLight` has no size. On a smooth surface its highlight is a dot, however big the flame is. In our puddle that dot was far smaller than the flame's true reflection, and about 600 times as bright. Reflect the flame itself with `mlMirror`: see [puddles](#wet-ground-and-puddles).

## Dry rock and concrete

**You see** a broad, soft pool with no highlight. Bumps near the light throw long shadows that swing as it passes. Rough matt things look flatter than a smooth ball would, with less darkening at their edges, and brighter when the light is behind you.

**Why:** the surface is made of tiny slopes that shade and hide each other. [Oren and Nayar](https://cave.cs.columbia.edu/old/projects/oren/oren.php) checked this on plaster, clay and sand. [The EON paper](https://arxiv.org/abs/2410.18026) describes the same flattening and the extra light sent back.

| | How |
|---|---|
| Cheap | `MeshStandardMaterial`, roughness 0.9 to 1, a normal map, one `PointLight` without shadow |
| Full | `diffuseRoughness` above 0, which turns on EON, and a shadow on the nearest light |

```js
const rock = new THREE.MeshPhysicalMaterial({color: 0x6b665f, roughness: 0.95, diffuseRoughness: 0.8, normalMap})
```

`MeshPhysicalNodeMaterial` takes the same settings. `diffuseRoughness` is separate from `roughness` and starts at 0, which is plain matt shading. Going from 0 to more compiles the shader again.

**Mistakes**

- **No normal map.** A light at a low angle is what shows up relief, so a flat wall looks like card.
- **A light with no shadow shines through walls.** Use one shadowed `SpotLight` along the beam, or a short range.

**Check:** slide the light along a wall, 0.5 m away. The pool stays round, and the relief's shadows point away from it.

## Wet ground and puddles

**You see** darker ground, a sharper shine, and lights drawn out into long streaks towards you. A puddle shows a clear upside-down picture instead. [Lagarde's photos](https://seblagarde.wordpress.com/2012/12/10/observe-rainy-world/) show each of these.

**Why**

- **Darker:** the film of water [reflects some light back down](https://groups.csail.mit.edu/graphics/pubs/wet_materials_egwr99.pdf), and water in the pores [sends it deeper](https://seblagarde.wordpress.com/2013/03/19/water-drop-3a-physically-based-wet-surfaces/), so more is absorbed. Smooth paint, plastic and metal hardly darken.
- **Shinier:** water's top is smooth. It reflects [about 2% looking straight down](https://oceanopticsbook.info/view/surfaces) and nearly everything at a low angle.

**Cheap:** change the material's own numbers, as in [Lagarde's wet surfaces](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/). Porous things go down to 0.2 of their colour. In a puddle the normal flattens and the roughness drops.

```js
// WebGLRenderer. lights is the shared list; road has a map; puddleMap is white where water stands; uWet = {value: 0 to 1}
road.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, lights.uniforms, {uWet, tPuddle: {value: puddleMap}})
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uWet; uniform sampler2D tPuddle;\n${MATERIAL_LIGHT_GLSL}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float porous = mlPorosity(roughnessFactor, metalnessFactor), pool = uWet * texture2D(tPuddle, vMapUv).r;
      diffuseColor.rgb = mlWetAlbedo(diffuseColor.rgb, porous, uWet);
      roughnessFactor = mix(mlWetRoughness(roughnessFactor, porous, uWet), 0.05, pool);
      normal = normalize(mix(normal, nonPerturbedNormal, pool));`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      vec3 toEye = (vec4(vViewPosition, 0.0) * viewMatrix).xyz, N = (vec4(normal, 0.0) * viewMatrix).xyz;  // world space
      reflectedLight.directSpecular *= 1.0 - pool;                                             // out: the PointLight's dot
      totalEmissiveRadiance += pool * mlMirror(cameraPosition - toEye, N, normalize(toEye), 0.02, 0.002);  // in: the flame`)
}
```

```js
// WebGPURenderer. road is a MeshPhysicalNodeMaterial, wet = uniform(0)
const porous = porosity(materialRoughness, materialMetalness), pool = texture(puddleMap).r.mul(wet)
road.colorNode = vec4(wetAlbedo(materialColor.rgb, porous, wet), 1)
road.roughnessNode = mix(wetRoughness(materialRoughness, porous, wet), 0.05, pool)
road.normalNode = normalize(mix(materialNormal, normalViewGeometry, pool))
road.specularIntensityNode = pool.oneMinus()                                          // out: the PointLight's dot
const V = cameraPosition.sub(positionWorld).normalize()
road.emissiveNode = lights.mirror(positionWorld, normalWorld, V, 0.02, 0.002).mul(pool)   // in: the flame
```

`mlMirror` bounces the line of sight off the water and tests it against the lamp's ball. It costs no extra pass. It shows only the lamps in your list, as balls: no walls, sky or flame shape. The puddle loses every other light's highlight too, so put each lamp you want to see there in the list.

**Full:** reflect the whole scene.

- **Flat puddles:** a planar reflection.
- **Uneven wet road:** screen-space reflections, blurred by roughness.
- **Cheaper than both:** draw only the bright things, upside down and stretched towards the viewer, into a half-size picture. [ATI's ToyShop demo](https://advances.realtimerendering.com/s2006/Chapter3-Artist-Directable_Real-Time_Rain_Rendering_in_City_Environments.pdf) did this for street and car lamps.

**Mistakes**

- **The same darkening on everything.** Lagarde points this out in many games. Metal and smooth paint keep their colour.
- **The `PointLight`'s own highlight left in the puddle.** It draws a thin, far too bright spike where the flame's picture should be.
- **Roughness 0 everywhere.** The road turns to glass and the streaks vanish. Streaks need some roughness.
- **Using `clearcoat` as the water film.** Three.js fixes its straight-down reflection at 4%; water's is 2%.
- **Drying evenly.** The shine [goes before the dark does](https://seblagarde.wordpress.com/2012/12/10/observe-rainy-world/), and puddles last.

**Check:** at a low angle, a lamp gives a long streak on the road and, in the puddle, a picture as far below the water as the lamp is above it, about as big as the lamp. From straight above, the streak shrinks to a round spot and the puddle's image is dimmer, but still there.

## Paint and carbon

**You see** two things at once on paint: a small sharp highlight on the lacquer, and a wide soft one in the paint's colour, with a pale halo where they meet. On carbon, the weave's squares swap between light and dark as the light passes.

**Why:** clear lacquer sits [over a second layer](https://google.github.io/filament/Filament.md.html#materialsystem/clearcoatmodel). Carbon's threads are fine cylinders, so each bundle throws a streak across its own direction, and neighbouring bundles point different ways.

```js
const paint = new THREE.MeshPhysicalMaterial({color: 0x9c1408, metalness: 0, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05})
const carbon = new THREE.MeshPhysicalMaterial({color: 0x0b0b0c, metalness: 0, roughness: 0.4,
  anisotropy: 0.7, anisotropyMap: weave, clearcoat: 1, clearcoatRoughness: 0.05})   // values by eye
```

`weave` holds the direction **across** each bundle's threads in red and green, and its strength in blue. Three.js stretches the highlight along that direction, and a thread's streak runs across it. With the thread's own direction there, the wrong squares light up. The node materials take the same settings.

| | How |
|---|---|
| Cheap | `MeshStandardMaterial`, roughness 0.25 to 0.35: one highlight, no lacquer |
| Full | The two above, a reflection probe, and a normal map on the base only |

**Mistakes**

- **Painted metal set to `metalness: 1`.** Light meets the paint, not the steel. Keep 0, except for bare metal and metal flakes.
- **The weave's normal map on the lacquer.** Lacquer is smooth: leave `clearcoatNormalMap` empty, apart from ripples in the finish.
- **Nothing to reflect.** In a dark scene lacquer shows only the light's dot. Give it a probe or a reflected flame.

**From a game: turn the light down on paint of its own colour.** Blue engine light on a bright blue ship turned the paint neon. Every ship's hull took 18% of the engines' light, and the blue one now takes 6%, by eye. At full boost it still reads as its own blue.

- **How:** scale only what this lamp adds on that material. Turning the lamp itself down dims it everywhere.
- **If you patch the shader,** put the scale in the material's `customProgramCacheKey`, or pass it as a uniform. Otherwise Three.js can reuse one ship's shader, with its scale, for another.
- **Not proven:** judged on one blue ship under one blue light. Other colours, and its look in motion, weren't checked.

**Check:** circle the light round the hull. The sharp highlight keeps the light's colour, the soft one takes the paint's, and they part on curves. On carbon, the squares swap once per quarter turn, and threads lying sideways are the bright ones when the light is above.

## Water's surface

For waves, foam and the mirror itself, use [Realistic Water](https://spacesheep.dev/skills/@james/spacesheep-water). This part is only what the light adds.

**You see** a broken streak of glints running from under the light towards you. Flat water gives one clear image, and rougher water a wider, dimmer path. Straight down, you look into the water instead.

**Why:** each ripple is a small tilted mirror, and [many small glints blend into a path](https://psl.noaa.gov/outreach/education/science/glitter). Steeper waves spread it.

**Cheap:** one highlight, with a roughness that stands for the ripples you don't draw. Cox and Munk measured wave slopes from photos of the sun's glitter in 1954. [Their formula](https://arxiv.org/pdf/2210.05456) (equation 12) adds up to a spread of `0.003 + 0.0051 × wind`, for winds of 1 to 14 m/s. Turned into Three.js's roughness, that's `pow(spread, 0.25)`: our own conversion, about 0.41 at 5 m/s and 0.48 at 10 m/s.

```glsl
vec3 waterLight(vec3 P, vec3 N, vec3 V, float roughness, vec3 waterColor) {
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 streak = mlSpecular(P, N, V, roughness, 0.02);                       // on the surface
  vec3 body = waterColor * mlIrradiance(P, N) * ((1.0 - F) / 3.14159);      // sent back from below
  return streak + body;                                                     // add to the water's own colour
}
```

```js
const streak = lights.specular(positionWorld, N, V, 0.41, 0.02)             // WebGPURenderer
const body = lights.irradiance(positionWorld, N).mul(waterColor).mul(F.oneMinus()).div(Math.PI)
```

**Calm water:** use the flame's own picture in place of the streak, the same code as in a [puddle](#wet-ground-and-puddles). The ripples in `N` stretch it and break it up.

```glsl
vec3 picture = mlMirror(P, N, V, 0.02, 0.002);   // TSL: lights.mirror(positionWorld, N, V, 0.02, 0.002)
```

Start `waterColor` near (0.001, 0.006, 0.015), by eye: deep water sends little back. Five times that drew a neon green patch under an orange lamp.

**Full:** ripples in the normal close up, turning into roughness far away, plus a mirrored picture of the scene. Take off the slopes your normal map already shows, or you count them twice. In [the Atlas ocean talk](https://gpuopen.com/gdc-presentations/2019/gdc-2019-agtd6-interactive-water-simulation-in-atlas.pdf), roughness comes from the slopes' statistics, separately along and across the wind.

**Mistakes**

- **Low roughness with a strong normal map.** Far water sparkles. Raise roughness as ripples shrink below a pixel.
- **Reflection and body both at full strength.** They share the light: what isn't reflected goes in.
- **A glow on the water with no light above it.** See the three checks.

**Check:** on calm water, the flame's picture sits as far below the surface as the flame is above it. On rough water, lower the camera: the streak grows longer and brighter, and the body fades.

## Inside water

**You see** a lamp under water as a small bright core in a wide, soft glow. Farther away it turns blue-green, then only the glow is left. Through the thin top of a wave, things behind show bent and tinted; lower down, they're gone.

**Why**

- **Absorption** takes red first. What's left of each colour in pure water, from [Pope and Fry's measurements](https://omlc.org/spectra/water/abs/pope97.html):

| Path | Red, 650 nm | Green, 550 nm | Blue, 450 nm |
|---|---|---|---|
| Per metre, absorbed | 0.34 | 0.057 | 0.009 |
| Left after 1 m | 71% | 95% | 99% |
| Left after 5 m | 18% | 75% | 95% |
| Left after 20 m | 0.1% | 32% | 83% |

- **Scattering** by silt, plankton and bubbles spreads light into a glow. It gives water its murk, and how much varies hugely from place to place.
- **So one metre of pure water has almost no colour.** The green in a real wave comes mostly from what's in it. Games use far stronger numbers to get it in a small wave. That's fine: just call it a choice.

**Cheap, for a thin wave:** dim and tint the picture behind, and add a glow where the light is behind the sheet.

```glsl
// metres: water along the line of sight. behind: the scene behind, already shifted by the ripples.
vec3 throughWave(vec3 P, vec3 N, vec3 V, float metres, vec3 behind, vec3 sigmaS, vec3 sigmaA) {
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 seen = behind * exp(-(sigmaS + sigmaA) * metres);
  return (1.0 - F) * (seen + mlThinGlow(P, V, metres, sigmaS, sigmaA, 0.8));   // then add F * reflection
}
```

```js
// WebGPURenderer: viewportSafeUV rejects anything in front of the water
const behind = viewportSharedTexture(viewportSafeUV(screenUV.add(ripple.xz.mul(0.03)))).rgb
const seen = behind.mul(exp(sigmaS.add(sigmaA).mul(metres).negate()))
wave.colorNode = seen.add(lights.thinGlow(positionWorld, V, metres, sigmaS, sigmaA, 0.8)).mul(F.oneMinus())
```

Here `sigmaS` is how much each metre scatters and `sigmaA` how much it absorbs. Starting values by eye, for a wave a few metres thick: `sigmaS` (0.15, 0.25, 0.25), `sigmaA` (0.9, 0.15, 0.2).

**Cheaper still:** brighten wave tops when you look towards the light, by wave height. [Atlas](https://gpuopen.com/gdc-presentations/2019/gdc-2019-agtd6-interactive-water-simulation-in-atlas.pdf) does this for the sun, and its authors call it fake.

**Full, for a light under water:** walk the line of sight from the surface to the bed with `mlGlow`. Its points bunch up near the light ([equi-angular sampling](https://fpsunflower.github.io/ckulla/data/egsr_2012_volume_talk.pdf)), so 6 are enough.

```glsl
vec3 into = refract(-V, N, 1.0 / 1.34);
color = bed * exp(-(sigmaS + sigmaA) * metres) + mlGlow(P, into, metres, sigmaS, sigmaS + sigmaA, 0.8, 0.5);
```

Unreal's [Single Layer Water](https://dev.epicgames.com/documentation/en-us/unreal-engine/single-layer-water-shading-model-in-unreal-engine) takes the same inputs: scattering and absorption per metre, and one number for direction.

**Mistakes**

- **One see-through level for the whole wave.** Clearness follows the metres of water along your line of sight.
- **No bending on WebGPU.** `viewportSafeUV` copies the depth buffer. If you draw into a render target whose depth texture is `FloatType`, the copy fails with an error about formats and the ripples vanish. Leave the depth texture's type alone.
- **Nearer things smeared into the water.** Reject shifted samples nearer than the surface.
- **Fading the lamp but not its glow's path.** Light is absorbed from lamp to water *and* from water to eye. `mlGlow` counts both.
- **Seeing out from below at any angle.** Past [about 48°](https://oceanopticsbook.info/view/surfaces) from straight up, the surface is a full mirror.

**Check:** put a white light behind water 0.5, 2 and 8 m thick. With the strengths above, the lamp is pale green, then clearly green in a wide glow, then a small green dot in a green glow. By 30 m both are gone. Red must fade first at every step. The lamp itself never blurs here: only the glow round it is soft.

## Foam

**You see** bright, matt white that takes the light's colour fully. It hides the water below and has no mirror highlight. Thin foam looks grey-green.

**Why:** light bounces between many bubble walls and comes out in all directions. Fresh, dense foam reflects [at most about 55%](https://frouingroup.ucsd.edu/Aw_Chl/REFRENCES/Frouin_2000GL012657.pdf). Averaged over a whitecap's life, as it thins, it's about 22%.

```glsl
vec3 foam = vec3(0.55) * mlIrradiance(P, N) / 3.14159;   // plus sun and sky, the same way
color = mix(color, foam, coverage);                      // coverage 0 to 1, from your foam map
```

In TSL: `mix(color, lights.irradiance(P, N).mul(0.55 / Math.PI), coverage)`.

| | How |
|---|---|
| Cheap | The lines above. Let `coverage` fall with age, not the 0.55 |
| Full | Bubble-sized normals up close, shade in the dips, and a little `mlThinGlow` at torn edges |

**Mistakes**

- **Foam brighter than 0.6, or a fixed white.** It glows at night.
- **The water's highlight left on top.** Fade it with `coverage`. Atlas raises roughness there.
- **Foam that looks like paint.** Its edge needs holes at two sizes, and the water must show through them.

**Check:** with a blue light only, foam is blue and is the brightest matt thing near it. Light off, it's black.

## Fog and mist

**You see** a soft ball of light round each lamp, brightest when the lamp points at you. Thicker fog makes it stronger close by and hides it sooner.

**Why:** fog is drops of [5 to 50 µm](https://research.nvidia.com/labs/rtr/approximate-mie/publications/approximate-mie.pdf), and they send most light nearly straight on. Visibility [below 1 km is fog](https://cloudatlas.wmo.int/en/fog-compared-with-mist.html), and above that it's mist.

**Set thickness by how far you can see:** `sigma = 3 / metres` leaves 5% of the contrast at that distance. 100 m of visibility is 0.03 per metre. Fog drops absorb almost nothing, so use the same number for `sigmaS` and `sigmaT`.

**Cheap:** one sum per light, with no steps. It has [an exact answer](http://blog.mmacklin.com/2010/05/29/in-scattering-demo/) when fading is left out; `mlGlowFast` adds an approximate fade. In our test it was up to 13% too bright, or 27% too dim in thick fog well off to the side. Run it after the scene, before bloom and tone mapping.

**Full:** `mlGlow` adds direction. `g` near 0.8 is a common choice for fog, by eye.

```glsl
// Full-screen pass, drawn with the scene's own camera: with another one, cameraPosition is wrong.
// toPoint: from the eye to the solid thing at this pixel. pInv: projectionMatrixInverse, cw: the camera's matrixWorld.
vec4 eye = pInv * vec4(vec3(vUv, texture2D(tDepth, vUv).r) * 2.0 - 1.0, 1.0);
vec3 toPoint = mat3(cw) * (eye.xyz / eye.w);
float dist = min(length(toPoint), 300.0);
vec3 fog = mlGlow(cameraPosition, normalize(toPoint), dist, vec3(sigma), vec3(sigma), 0.8, 0.5);
color = color * exp(-sigma * dist) + skyInFog * (1.0 - exp(-sigma * dist)) + fog;
```

In TSL: `lights.glow(cameraPosition, rayDirection, dist, vec3(sigma), vec3(sigma), 0.8, 0.5)`.

**More than that:**

- **Shadows and banks in the fog:** multiply a shadow test and the fog's thickness in at each of `mlGlow`'s points.
- **Many lights:** light a coarse 3D grid in front of the camera once, then read it for every pixel, mist and spray alike. [Assassin's Creed 4](https://www.advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf) used 160 × 90 × 64 cells.
- **A closer match to real fog:** the [fog formula from NVIDIA](https://research.nvidia.com/labs/rtr/approximate-mie/publications/approximate-mie.pdf) takes the drop size instead of `g`.

**From a game: fade a lamp's glow when it passes close to the camera.** With a rival's engine 8.5 m away, you look along the inside of its glow, and blue haze filled the side of the picture. Now the glow is whole from 14 m away and gone at 6 m. Keep a second list for the fog, so the lamp still lights the road and the water at full strength:

```js
// fogLights: a second createMaterialLights list, read only by the fog shader
const t = THREE.MathUtils.smoothstep(camera.position.distanceTo(engine.position), 6, 14)
fogLights.set(0, engine.position, 0.3, engineColor, 60 * power * t)
```

- **Leave the player's own engine out.** A chase camera always sits close to it, so its glow would be dim all the time.
- **Fit 6 and 14 to your glow's reach.** The game's reaches 14 m.
- **Not proven:** compared at one moment, in stills on WebGPU and WebGL 2. Nobody has checked how the fade looks as a rival passes, or timed it. The snippet is the same idea for this guide's list, not the game's code, and hasn't been drawn.

**Fog with banks and gaps, light shafts and heavy rain** have [their own recipes](fog-shafts-rain.md), from a real game, with some measured costs.

**Three.js's own `VolumeNodeMaterial`** (WebGPURenderer) walks a box of fog with your real lights and shadows. From its source: it has no direction (`g` is 0), ignores directional lights, and only lit fog hides what's behind. Keep scene fog for that part.

**Mistakes**

- **Bloom used as fog.** Bloom ignores distance and walls, and stays the same in clear air.
- **`scene.fog` alone.** It fades things to one colour and never lights up.
- **Glow over a nearer object.** Stop at the depth texture's distance.
- **Glow without fading the scene.** The picture turns to milk. Fog takes away as much as it adds.

**Check:** halve the visibility. Near a lamp the glow grows, and far away the lamp disappears. Walk a pillar across it: the glow in front stays, the glow behind goes.

## Spray and single drops

**You see** spray blaze when the light is behind it and turn dull grey when the light is behind you. Up close, a drop is clear: a tiny upside-down picture of everything around it, with a bright point.

**Why:** a drop bends light far more than it reflects it. [Garg and Nayar](https://www.cs.columbia.edu/CAVE/publications/pdfs/Garg_TR04.pdf) found a falling drop shows about 165° of the scene, and that mirror reflections matter only near its rim.

**Cheap, for mist and distant spray:** light each puff by where the light is. Do it in the vertex shader when puffs are small.

```glsl
// opacity: how much of the background the puff hides
vec3 light = mlScatterAt(P, V, 0.7) + skyLight / (4.0 * 3.14159);      // skyLight: all of the sky's light added up
gl_FragColor = vec4(light * opacity, opacity);                          // material: premultipliedAlpha: true
```

In TSL: `lights.scatterAt(positionWorld, V, 0.7)`.

**Full:**

- **Thick spray:** shade the far side, since light fades on its way through. Fade puffs where they meet solid things (`softParticles` in Three.js's addons).
- **Drops bigger than about 3 pixels:** sample the scene behind, upside down, and add `mlSpecular` with roughness 0.05. The [lens code](#drops-on-the-lens) does the flip.

**Mistakes**

- **One white for all spray.** It glows at night, and looks the same from every side.
- **Ordinary matt lighting on puffs.** It makes backlit spray dark, which is the wrong way round. ToyShop brightened splashes lit from behind.
- **Drops drawn as solid white dots.** Only mist is white. A drop shows what's behind it.

**Check:** circle the camera round one burst with one light. It's brightest looking into the light, and never brighter than the light seen through it.

## Rain

**You see** almost nothing until a light is near. Then thin bright streaks appear around it, mostly between you and the light.

**Why:** drops are small and fast. One covers a pixel for [1.2 ms at most](https://arxiv.org/pdf/1812.07870), far less than a camera's exposure, so it blurs into a faint streak. Being a tiny wide lens, it's bright when a lamp is anywhere in its wide view.

**A streak's length and strength come from speed:**

```js
// Once a frame. rain and camera speeds in m/s, exposure in seconds: 1/60 looks like film at speed
streak.copy(rainVelocity).sub(cameraVelocity).multiplyScalar(exposure)     // metres, in world space
opacity = Math.min(1, dropDiameter / streak.length())                      // longer is fainter
```

At 9 m/s and 1/60 s that's 15 cm. A 2 mm drop is then only about 1% solid, so only lit rain shows. From a craft at 100 m/s it's 1.7 m, and the rain comes at you.

| | How |
|---|---|
| Cheap | Instanced streaks, coloured by `mlScatterAt(P, V, 0.7)`, with a faint sky colour |
| Full | The same, plus mist for far rain ([fog](#fog-and-mist)), splashes lit as spray, and [wet ground](#wet-ground-and-puddles) |

**From a game: work it out once per drop.** Kinetik's vertex shader adds the engines' colour to each drop, on top of the rain's usual colour:

- **Reach:** 15 m, fading smoothly to nothing. Farther away, rain looks as it did before.
- **Direction:** up to 4 times brighter with the engine straight behind the drop, which keeps the colour close to the engines.
- **Strength:** set by eye, like the reach.
- **Cost:** 26,000 drops and up to 4 engines, at 1080p on an NVIDIA card. Frames took 6.8 and 8.6 ms before, and 6.6 and 7.1 ms after. That's too uneven to give a cost, but shows no slowdown.
- **Not proven:** it draws on WebGPU and WebGL 2, but only 12 frames of a film were looked at, not the motion. Other cards weren't timed.

**True strength is very faint.** When we drew it, a 60-strength lamp lit streaks you could hardly see at an exposure that suited the lamp. Multiply the streaks' light by about 8, by eye, and call it a choice.

Light streaks in the vertex shader, once per drop. A streak thinner than a pixel should fade by its width in pixels, not stay one pixel wide at full strength. Real streaks also [vary along their length](https://history.siggraph.org/?p=113590) as the drop wobbles. A noise texture can stand in for that.

**Mistakes**

- **Streaks the same grey everywhere.** Rain far from a light should nearly vanish at night.
- **Streaks that ignore the camera's speed.** Rain then hangs in place as you race through it.
- **Drawn rain with dry ground.** Wet ground and streaky reflections [stand out first](https://seblagarde.wordpress.com/2012/12/10/observe-rainy-world/) at night.

**Check:** switch the light off. The streaks near it drop back to the faint sky colour at once.

## Drops on the lens

**You see** blurred blobs, each holding a small upside-down picture. They light up when a lamp comes near, even one just out of frame, and turn with the view.

**Why:** a drop on glass is [a small convex lens](https://publikationen.bibliothek.kit.edu/1000022303/1624691). The camera focuses far away, so [the drop itself is blurred](https://www.scitepress.org/Papers/2016/57960/57960.pdf).

**Do it on the finished HDR picture, before bloom and tone mapping,** so a flame inside a drop can still bloom. The drop only bends light: it adds none.

Two steps, because the picture and the drop's own rim are out of focus by the same amount. First draw the drops sharp, into their own half-size HDR picture with mipmaps, cleared to 0:

```glsl
// for each drop: centre in uv, radius in screen heights; q runs from about -1 to 1 across it
vec2 q = (uv - centre) * vec2(aspect, 1.0) / radius, seed = centre * 40.0;
q += 0.15 * sin(2.1 * q.yx + seed) + 0.04 * sin(4.7 * q.yx + seed.yx);   // none is a circle, and no two are alike
float r2 = dot(q, q);
if (r2 < 1.0) {
  vec2 from = centre - q * (0.25 + 0.25 * r2) / vec2(aspect, 1.0);       // flipped, and wider near the rim
  vec3 inside = textureLod(tScene, clamp(from, 0.0, 1.0), 3.0).rgb;      // a blurred level: needs mipmaps
  drops = mix(drops, vec4(inside * (1.0 - 0.5 * r2 * r2), 1.0), smoothstep(1.0, 0.8, r2));
}
```

Then blur that picture and lay it over the scene:

```glsl
vec4 blurred = vec4(0.0);
float total = 0.0;
for (int i = 0; i < 48; i++) {
  float turn = 2.4 * float(i), t = (float(i) + 0.5) / 48.0, weight = exp(-5.0 * t);   // fades outwards, or a flame keeps a hard edge
  vec2 spot = uv + 0.028 * sqrt(t) * vec2(cos(turn) / aspect, sin(turn));               // 2.8% of the screen's height
  blurred += weight * textureLod(tDrops, spot, 2.0);
  total += weight;
}
blurred /= total;
color = color * (1.0 - blurred.a) + blurred.rgb;
```

In TSL, read both with `texture(dropsTexture, spot).level(2)`, and write the drops with `fragmentNode`, which keeps their alpha. The flip comes from [the optics](https://tympanus.net/codrops/2015/11/04/rain-water-effect-experiments/); the other numbers are by eye.

| | How |
|---|---|
| Cheap | The lines above for a few drops, and a smaller blur for drops a few pixels wide |
| Full | The same, plus lights just outside the frame. Add each one's `mlColor`, blurred, at its flipped place in the drop |

**Mistakes**

- **A fixed white rim or sparkle.** The drop then looks lit from nowhere. In the dark, drops must be black.
- **Sharp drops.** They look like stickers, and perfect circles look like glass marbles. A flame is so bright that a plain blur still leaves it a hard edge: make the blur fade outwards.
- **Blurring the scene inside the drop, not the drop.** Near the rim the picture is squeezed, so the flame smears into a crescent.
- **The picture shifted but not flipped.** It reads as heat haze.
- **Applied after tone mapping.** The flame inside is already clipped, so it can't shine.

**Check:** move a lamp from left to right. Its image in each drop moves right to left. Enlarge a drop three times: neither its rim nor the flame inside has a hard edge.

## What was drawn

Three.js 0.187.0, in Chromium's software renderer. Every check listed in this guide passed for what's in the second column, after the fixes now in the text.

| Material | Drawn on WebGL 2 and WebGPU | Not drawn |
|---|---|---|
| Rock | `diffuseRoughness`, normal map; shadow on WebGL 2 only | |
| Wet ground | The cheap version, with the flame's picture in the puddle | Reflections of the whole scene |
| Paint, carbon | Both materials | Reflection probe |
| Water's surface | One highlight, ripples in the normal; the flame's picture on calm water | Roughness from a real sea's statistics |
| Inside water | Thin wave; lamp under water on WebGL 2 only | Brighter wave tops |
| Foam | The cheap version | Bubble normals, torn edges |
| Fog | `mlGlow`, a shadow test | Uneven fog, 3D grid, `VolumeNodeMaterial` |
| Spray | Puffs lit by direction | Shaded far side, large clear drops |
| Rain | Lit streaks | Mist, splashes |
| Lens drops | Uneven drops, bent and blurred | Lights just outside the frame |

The WebGPU drawings had fewer checks: light off, light moved, and most materials' main one. The wall check was run only on rock, water, fog, spray and rain.

## Not backed up

Left open on purpose. Measure these before you rely on them:

- **Cost.** Nothing here is timed. `mlGlow` runs 4 lights × 6 points a pixel, so start it at half size or smaller. The lens drops' blur reads 48 samples a pixel: run it only where there are drops.
- **Carbon fibre.** We found no measured study of lacquered carbon weave. That section, its check included, is reasoned from threads and lacquer.
- **Fog drops absorbing almost nothing,** and `g` near 0.8 for fog. Both are common practice, without a source we read.
- **Scattering strengths for a wave, and water's body colour.** Ours are by eye.
- **Lens drops.** The 165° is for a falling, ball-shaped drop. A flat drop on glass shows less, and we found no figure.
- **Light bouncing many times.** `mlGlow` counts one bounce. Real thick fog, foam and deep spray look softer and brighter.
