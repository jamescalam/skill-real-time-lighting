---
name: real-time-lighting
description: Implement, tune and diagnose real-time 3D lighting across engines. Use for direct and indirect light, shadows, lightmaps, exposure, HDR glare, bloom, lens flare, material highlights, reflections, refraction, leaks, shimmer and GPU costs.
---

# Real-time lighting

Start with the intended view. Identify what should be readable, what should stay dark, the scene scale, supported renderers and frame budget. Work within the existing material and camera pipeline. For a defect, reproduce it from a fixed pose and along a short camera path before changing anything.

## Choose a stack for Spacesheep

For a new browser scene, start with Three.js and Vite. Our tested baseline used Three.js 0.187.0 with WebGLRenderer on WebGL2. Keep a working renderer in an existing project. Treat WebGPU as a separate target until the same captures and texture uploads pass there.

Pin dependencies, set Vite’s base to `./` for a portable static build and deploy the built directory with index.html at its root. Bundle shader and asset dependencies locally. Open the deployed URL with a cold cache, inspect failed requests and confirm the actual renderer and texture formats. Compare against the local build at the same resolution.

Start with MeshStandardMaterial, baked indirect lighting for static geometry and shadowed runtime lights for moving or switchable sources. Add local probes before paying for a second camera. For WebGL bloom, keep a linear HDR render target through UnrealBloomPass and finish with OutputPass. Check the frame budget on the slowest target.

## Find the contribution

Lock exposure, time, animation and noise. Save linear high dynamic range (HDR) color and the displayed frame. Disable post effects and inspect individual passes.

| Symptom | First comparison |
|---|---|
| Bright patch behind a wall | Direct light alone, then indirect light and probes separately |
| Glow survives occlusion | HDR source pixels versus flare overlay and bloom input |
| Highlight slides as the camera moves | Direct specular versus reflected scene color |
| Dark seams appear at distance | Lightmap base level versus lower mip levels |
| Brightness pulses in motion | Locked exposure versus automatic exposure, then temporal history off |

Switch off all contributions, including environment, emission, baked data and cached lighting. In a black reference scene, the world buffer should approach zero. Mask the interface. Restore one contribution at a time. A baked source needs a separate map or a comparison bake to isolate it.

## Build light and shadow together

Use a directional light for distant illumination, a point or spot for a compact source and an area light for broad highlights or soft shadows. Match the visible emitter to its lighting proxy. Check whether emissive materials contribute through baking or dynamic global illumination before adding a proxy. Count each path once.

Prefer native attenuation and physically based shading. For a custom finite-range spot, use this scene-relative irradiance approximation. Let L point from surface to source, A point down the beam and N be the surface normal, all normalized in the same space. Use positive range R and softening radius r in scene units. Guard zero distance before normalizing.

```text
window = max(0, 1 - (distance / R)^4)^2
cone = smoothstep(cos(outerHalfAngle), cos(innerHalfAngle), dot(A, -L))
E = intensityRGB * visibility * cone * window * max(dot(N,L), 0)
    / (distance^2 + r^2)
```

Use a smaller inner angle than outer. Set cone to one for an omnidirectional source. For Lambertian diffuse multiply E by linear diffuse reflectance divided by π. If the engine already applies the cosine or falloff, omit the duplicate factor. Check near clipping, midrange detail and far reach separately. Double intensity at fixed range before adjusting reach.

For opaque blockers, compare receiver depth in light space with the nearest caster depth. Tighten the shadow frustum, start with small slope-aware bias and increase only until self-shadow speckles clear. If contact shadows detach, reduce bias or improve texel density. Filter neighboring comparison results for softer edges. Preserve gaps in proxy geometry and test moving casters across shadow boundaries. Check light and blocker list capacity under load.

## Bake and export indirect light

Separate static receivers from moving objects. Bake indirect light alone when runtime lights supply direct illumination. Give static surfaces non-overlapping lightmap UVs with padding that survives mip reduction. Use irradiance probes for moving receivers and sample both sides of thin partitions to detect leakage.

Run a low-sample bake before committing the full budget. Inspect atlas occupancy, seams and clipped regions. Compare decoded compressed maps against a lossless reference in shadowed crops. Check texture color spaces, UV channels, material bindings, block alignment and actual uploads on each backend. Remove temporary bake nodes. Invalidate stale probes and maps when lights or geometry change.

## Implement glare and exposure

1. **Bloom from visible radiance.** Use the depth-tested HDR scene including bright reflections, before tone mapping and UI. For linear sRGB compute luminance Y with weights (0.2126, 0.7152, 0.0722). In other working spaces use their luminance coefficients. For threshold T and knee k between zero and T, extract a smooth excess.

   ```text
   q = clamp(Y - T + k, 0, 2*k)
   excess = max(Y - T, q*q / (4*k))
   bright = rgb * excess / max(Y, epsilon)
   ```

   Use positive k or take max(Y - T, 0) for a hard cutoff. Express T and k in the same exposure space as the input. Downsample with normalized filters, blur at several scales and upsample with weights summing to one. Combine a controlled fraction with HDR color before tone mapping once. Start at half resolution. Tune spread separately from gain. A broad, faint blur can simulate veiling glare.
2. **Lens flare from a visible source.** Project its center, reject points behind the camera and compare several samples across its apparent disc with scene depth in matching units. Account for reversed depth. Multiply flare strength by the visible fraction and, for a beam, its angular response toward the camera. Place optional ghosts along the line through the optical center. Fade at frame edges and clear stale visibility on cuts. A fully hidden source should lose its direct flare even when a real reflected highlight still blooms.
3. **Exposure over time.** Meter scene luminance before glare and UI. Trim extreme histogram tails, bound the target in stops and approach it using `EV += (targetEV - EV) * (1 - exp(-dt/tau))`. Use seconds and positive time constants. Tune response to bright and dark transitions independently. Log exposure at entry, during recovery and after settling. Offer reduced glare for comfort.

## Implement reflections and refraction

Use the material's specular response for direct highlights. For reflected scenery, choose the cheapest source that preserves the required motion and visibility.

- **Local probes** provide a stable baseline. Capture linear HDR surroundings without the receiver, prefilter cubemap levels by roughness and sample along `reflect(-V,N)`, where V points toward the camera. Apply the engine's specular BRDF integration once. For interiors intersect the reflected ray with the probe box and sample from capture center toward that hit. Blend overlapping probes within compatible spaces.
- **Screen-space reflections** add moving detail. Offset the ray origin from the surface, march in view space, project each step and compare with linearized scene depth. Refine a depth crossing and reject excessive thickness, backfaces and off-screen samples. Sample scene color before reflection composition. Fade confidence near edges and on uncertain hits. Blend with the probe using `mix(probe, hit, confidence)`. Reject reprojected history where depth or normals change.
- **Planar reflections** suit a flat mirror or water surface. Mirror the camera across the plane, correct winding, clip geometry on the wrong side and exclude the reflector to prevent recursion. Project the capture onto the surface. For custom materials filter the capture by roughness explicitly. Bound normal distortion at silhouettes. Reduce capture resolution or update rate only after checking motion.
- **Traced reflections** can include off-screen moving geometry. Limit ray count and bounce depth, denoise with motion-aware history and provide a probe fallback for unsupported hardware.

For transparent surfaces, sample transmitted color separately along a refracted direction. Reject foreground depth leaks, attenuate by path length and blend reflection and transmission with Fresnel weighting. Use reflection alone for total internal reflection. Inspect grazing views, frame edges and occlusion with the camera moving. A reflected object may remain visible after its direct image leaves the frame.

## Verify and report

Compare matched crops with one variable changed. Measure linear brightness changes in a lit region and a protected control. Check clipping in the displayed image. Restore normal camera motion, adaptation and post effects. Move an object behind a blocker, pan across reflections and vary roughness. Check for flicker, doubled edges, trails and sudden cutoffs.

Record build, assets, camera path, backend and hardware. Compare frame intervals and per-pass GPU timings separately. Match samples by rendered frame ID, distinguish missed presents from simulation stalls and repeat runs without profiling overhead. Report the visible result, cost, tradeoffs and untested cases.

## Mistakes to avoid

- **Changing reach to fix brightness** also changes which surfaces receive light. Hold range and exposure fixed, sweep intensity and compare a distant control.
- **Hiding a leak by dimming the source** weakens the intended light too. Inspect the shadow pass for omitted wall edges. Restoring one missing blocker reduced a measured red increase from 4.8 to zero on an 8-bit capture.
- **Compressing all textures alike** cost 26–67% of shadow detail in one bake. Keep PNG lightmaps as a reference. Try KTX2 on direction maps first. For BC7 on WebGPU, pad base dimensions to multiples of four, correct the UV scale and verify the upload. A misaligned map rendered black in our test.

## Short example

[Shadowed spotlight with a removable blocker](examples/lighting.js) uses a fixed camera and exposure. Copy it into a Vite project, import `createLighting` and call it with a canvas. Set strength to zero to check for stray light, then restore 12 and remove the box to see its shadow disappear.
