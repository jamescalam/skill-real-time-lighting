---
name: real-time-lighting
description: Light and debug real-time 3D scenes with baked lightmaps, dynamic lights, emissive materials, probes and reflections. Use for flat lighting, seams, light leaks, glassy water or unstable highlights.
---
# Real-time lighting

Choose a player view and identify the surface that should draw attention. Compare a close view, a grazing angle and the ordinary gameplay distance. Hold the camera, exposure and tone mapping fixed while isolating a change.

## Trace the light

- Inspect base color, direct light, indirect light and specular response separately. Check that color textures decode once and data maps use the expected linear values. Verify the lightmap's encoding and intensity before compensating with exposure.
- Match each visible fixture to its effect on nearby surfaces. An emissive lamp may look bright without lighting a wall. Bake static spill or use a bounded dynamic light for moving sources. Avoid counting the same contribution twice.
- For seams or leaks, inspect the lightmap UV channel, overlap, texel density, padding at lower mip levels and thin occluders. Test a small bake first. Check where props meet the floor and where moving objects cross baked shadows.
- Compare probes on both sides of a doorway. If highlights jump, inspect influence volumes and blending. Check whether the reflected environment belongs to the correct room.

## Separate reflection problems

Freeze camera motion and grain. Compare the reflected object with its source. A displaced edge suggests projection or clipping. A sharp readable reflection on a rough surface suggests checking which lookup actually supplies the reflected color.

For planar water, material roughness may leave a custom reflection sample unchanged. Inspect the sample footprint, normal distortion and distance falloff. Try redistributing existing sample weights before adding taps. Keep the shoreline fixed. Inspect thin highlights for doubled edges and shimmer.

Use a fixed seed and simulation steps for drip comparisons. Follow an impact through expansion and fade. Check the reflection cutoff at grazing angles and verify that the platform edge stays still. Restore grain, exposure adaptation and normal camera motion for the final pass.

## Verify the result

Record the scene, lightmaps, probes and runtime versions together. A rebake can change the image without changing the script bundle. Compare matched captures across supported backends. Count reflection and shadow passes and measure frame time separately. Report any camera, motion interval or backend left untested.

## Check the bake before export

Reserve the GPU separately from performance runs. Check available memory, peak use and disk space for both sets of maps. A station bake needed roughly 14 GB of RAM. If GPU utilization stays low while the CPU processes many small objects, try joining a disposable copy of the static receivers by atlas. Preserve material slots, transforms, UVs and runtime identifiers. Compare coverage and padding after packing. In Blender, FRACTION gave a predictable margin where SCALED left one atlas at 20% occupancy.

Render a cheap comparison first (for example, 64 samples per pixel). Save matched gameplay poses and close crops, measure clipped pixels in each crop and confirm a pool still illuminates the wall. Disable runtime halos first. If a streak remains, isolate the baked source from bloom, fog and reflections. In one station test scaling both spot power and cone angle to 60% on just two lamps reduced local pink clipping by 63–79%. The wide shot barely changed for one lamp. Recheck in the game with halos on.

Hash each fixture's own stable name independently for repeatable size and strength variation. Check neighbouring lamps and shuffled load order. Compare exported material names and texture bindings against the prior GLB. A renamed material can defeat fixture merging or glow. Remove temporary bake nodes before export.

Compare decoded shadow detail against a lossless reference. In the station, compression lost 26–67% in dark areas, so lightmaps stayed PNG and only direction maps used KTX2. For BC7 on WebGPU align base dimensions to 4×4 blocks (a size that isn't a multiple of 4 rendered black), preserve UV mapping and test the actual transcode and upload. Check dark areas, seams and direction response on every target backend.

## Debug a dark scene with switchable sources

1. **Establish darkness.** In a scene intended to go black, switch off every in-world source. Mask the HUD and compare the world image at fixed exposure and again after adaptation settles. Trace residual light to environment maps, ambient terms, baked spill, emissive surfaces, reflection passes or a post-process floor. Remove unmotivated fill. Check the far wall with the torch aimed away before increasing contrast.
2. **Isolate each fixture.** Drive the visible emitter, light pool, bounce and highlights from one position, colour and level. For flicker, verify the fixture has its own controllable bake contribution. Dimming the mesh alone leaves a bright pool. Toggle each lamp individually and verify all contributions disappear together. Repeat with fixtures combined.
3. **Choose useful reach.** Compare half, baseline and double strength from identical viewpoints with the torch off and exposure locked. Include a near wall, a floor route and a gap between fixtures. In one underground platform scene, 1.5 lost the floor, 3 kept the route readable with dark gaps, and 6 lit much of the near wall. The team chose 3. Calibrate anew for different units and materials.
4. **Test occlusion on both sides.** Compare the same view with a caster enabled and disabled. Check poster edges, benches, gates, bins, train cars and recessed doors. For a leak, inspect the emitter's position relative to the wall, shadow bias, thin geometry and whether baked or custom lighting bypasses visibility. Walk past each edge, then stop. A computed shadow can be too faint to see. Report visual and numeric checks separately.
5. **Aim the torch.** Isolate white and red modes, sweep across the end wall and point away. Check cone direction, cutoff, obstacles and the view looking back into the beam. Tune glare independently of surface illumination. One scene used white 16× and red 8× beam gain at range. Test switching modes with individual rendered frame IDs and matching RGB samples so a clipped transition cannot be mistaken for steady output.
6. **Restore adaptation.** Replay the same path with normal exposure, grain and motion. Record actual exposure alongside each image. Inspect entry, transition and settled frames for pumping or flicker. For water, compare submerged edges against dry geometry to isolate refraction from reflections. Repeat with each source off. Verify the release build starts at the chosen strength without test overrides.

## Worked example — red emergency fixtures in a metre-scale station

Start with a fixed camera near a fixture and another looking down the platform. Disable the torch, lock exposure at 1.0 and hold tone mapping constant. Capture all lights off, red only and normal fixtures with red disabled and enabled. Keep the glowing lens outside measurement regions.

**Set the scale.** Start large fixtures at 3 and small ones at 35% (1.05). Keep reach at 6 m. Sweep 1.5, 3 and 6 without changing reach. If the floor disappears, increase strength. If gaps disappear, check overlapping pools and reduce reach before dimming every lamp. If only the near wall clips, check source offset and near-field attenuation. Repeat after restoring automatic exposure.

**Fit collision blockers to visible geometry.** Split meshes containing several objects into separate boxes per object. A single box around a whole train closes the gap between cars. Include the concrete doorway returns and bench seats. Check the per-cell blocker capacity for dropped boxes. Test a point behind the corner and a control point in the passage. A soft transmission model can leave a trace through solid material. Use a hard visibility test where zero transmission is required.

**Measure the fix.** On matched 8-bit captures, subtract mean red with the lamp off from mean red with it on in the same surface mask. Compare shadowed floor with open floor at equal lamp distance. These are display values for visual comparison, not linear light measurements.

| Region at strength 3 | Added red before → after | Interpretation |
|---|---|---|
| Poster around corner | 4.8 → 0.0 | Door frame stopped visible spill |
| Floor under seat | 9.4 → 1.3 | Seat casts a shadow |
| Second bench after fix | 3.9 under vs 16.2 open | Shadow survives at gameplay strength |

For marginal shadows, toggle only the blocker on, off, on, off. At strength 3 the gate floor measured 0.2 versus 1.9 out of 255. A measurable difference was barely visible. Stress-test at 6, then judge the chosen 3 at normal size. Walk across the boundary and inspect consecutive frames for abrupt steps or disappearing blockers.

**Tune torch range against legibility.** Compare white at 8×, 12× and 16× on the distant floor, then inspect tile joints at 0.3 m, small print at 2.7 m and a second sign at 6.8 m. An early fade passed automated checks while washing out the middle-distance sign. If distant contrast is good but lettering disappears, reduce the middle of the gain curve and retest while approaching and retreating. Check lens flare separately.

### Reproduce the shader and torch settings

Use metres and scene-relative intensities. For each nearby lamp, place the source 0.12 m out from its lens. Let d be distance to the shaded point, depth its signed displacement along the fixture's outward normal, N the surface normal and L the unit direction toward the light. Guard zero distance. Add this diffuse approximation through the material's emission path to avoid adding scene lights.

```text
window = max(1 - (d / 6)^4, 0)
side = smoothstep(-1, 0.6, depth / d)
front = smoothstep(-0.8, -0.5, depth)
E = weight * max(dot(N,L), 0) * side * front * window^2 / (d^2 + 0.04)
T = product(exp(-4 * segmentLengthInsideBox / shortestBoxSide))
spill = albedo * (1 - metalness) * RGB(1, 0.04, 0.02) * 3 * sum(E * T)
```

Use weights 1 and 0.35. Set front to 1 for a hanging fixture with no backing wall. The squared window softens the cutoff. The denominator limits near-field brightness. Compute T per lamp across intersecting boxes, starting at 1. Crossing one shortest-side thickness transmits about 1.8%.

Check the exported collision nodes (here named with a `col_` prefix). Missing nodes silently lose shadows. Inset train, bin, gate and vending boxes 8% per side to reduce self-shadowing. Use a thin seat slab for benches. Pack nearby lights and blockers in a float texture, one row per 3 m of station length, up to six of each per row in this layout. Count overflow and inspect cell transitions.

**Local beam.** Aim 6° down with 40 m range, 0.36 rad half-angle, penumbra 0.15 and inverse distance raised to 1.6. Use nearest forward collision distance D, also testing ±11° for hits within 5 m. Set intensity to 90 × gain × limiter.

| Mode | Colour | Gain | Limiter |
|---|---|---|---|
| White | #dfe9ff | 1 + 15 × smoothstep(2.5, 12, D) | clamp((D/2)^1.6, 0.08, 1), scaled by 0.5 below 0.5 m, easing to full by 1 m |
| Red | #ff1a08 | 1 + 7 × smoothstep(1.5, 5, D) | 1 |

After switching white off, multiply exposure by `1 - 0.8 * (1 - t/60)^2` with elapsed seconds t clamped to [0,60]. Red induces no such loss.

**Glare and bloom.** For a remote torch sprite let c be the cosine between its beam and direction to the viewer. Use `f = clamp((c - 0.2)/0.75, 0, 1)`, brightness `0.03 + 0.12 * max(c + 0.2, 0)/1.2 + 2.2 * f^2` and radius `0.18 + 0.01 * viewerDistance`. Start bloom at strength 0.55, radius 0.32 and threshold 0.68, half resolution on Ultra and quarter otherwise. Check off-axis and head-on views before increasing bloom.

## Investigate a frame hitch before changing lighting

- Measure elapsed time between frame callback starts with a monotonic clock sampled on entry. Save unrounded values, frame IDs, camera pose, exposure, pass labels and draw counts. Exclude the first callback without a previous start. A browser animation timestamp can show a long gap then an implausibly short one. One apparent 32 ms gap measured 19.8 ms directly.
- Measure GPU drawing separately with valid GPU timer queries. Match delayed results to their originating frames and reject disjoint samples. A doubled GPU time during a stationary hold alone cannot establish a missed frame. Exclude settling after repositioning.
- Shift the walk start to separate location from elapsed time. Hold position and vary pitch independently. In seven diagnostic walks, 83 of 116 frames over 16.7 ms clustered near an escalator. Draw and triangle counts stayed flat. Check pixel coverage, shadows and extra passes before blaming clocks. A periodic exposure read cannot explain sustained slow frames between reads. Clock samples refreshed more slowly than a burst cannot establish its cause.
- If entry times were lost, reconstruct intervals from distance divided by speed only for constant motion driven by the same unclamped clock, without interpolation, collisions or pauses. Validate against a trace before using estimates. In this example 735 intervals agreed within 0.2 ms. Flag threshold ambiguity and discard timestamp-only counts for stationary holds.
- Compare nearby normal frames in a browser trace. Separate main-thread work, garbage collection, GPU drawing and presentation. One hitch around five seconds included memory cleanup. Other hitches had different causes or remained unexplained. Check for software presentation in headless tests before extrapolating to players. Never subtract an assumed copy cost.
- Keep traced diagnostics separate from scored runs. Repeat the same build to measure noise, alternate matched builds and retain the original limits. A 0.5 ms change inside ±0.64 ms uncertainty left the comparison inconclusive.
