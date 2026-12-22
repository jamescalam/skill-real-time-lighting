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
5. **Aim the torch.** Isolate white and red modes, sweep across the end wall and point away. Check cone direction, cutoff, obstacles and the view looking back into the beam. Tune glare independently of surface illumination. One scene used white 16× and red 8× glare. Test switching modes with individual rendered frame IDs and matching RGB samples so a clipped transition cannot be mistaken for steady output.
6. **Restore adaptation.** Replay the same path with normal exposure, grain and motion. Record actual exposure alongside each image. Inspect entry, transition and settled frames for pumping or flicker. For water, compare submerged edges against dry geometry to isolate refraction from reflections. Repeat with each source off. Verify the release build starts at the chosen strength without test overrides.

## Investigate a frame hitch before changing lighting

- Measure elapsed time between frame callback starts with a monotonic clock sampled on entry. Save unrounded values, frame IDs, camera pose, exposure, pass labels and draw counts. Exclude the first callback without a previous start. A browser animation timestamp can show a long gap then an implausibly short one. One apparent 32 ms gap measured 19.8 ms directly.
- Measure GPU drawing separately with valid GPU timer queries. Match delayed results to their originating frames and reject disjoint samples. A doubled GPU time during a stationary hold alone cannot establish a missed frame. Exclude settling after repositioning.
- Shift the walk start to separate location from elapsed time. Hold position and vary pitch independently. In seven diagnostic walks, 83 of 116 frames over 16.7 ms clustered near an escalator. Draw and triangle counts stayed flat. Check pixel coverage, shadows and extra passes before blaming clocks. A periodic exposure read cannot explain sustained slow frames between reads. Clock samples refreshed more slowly than a burst cannot establish its cause.
- If entry times were lost, reconstruct intervals from distance divided by speed only for constant motion driven by the same unclamped clock, without interpolation, collisions or pauses. Validate against a trace before using estimates. In this example 735 intervals agreed within 0.2 ms. Flag threshold ambiguity and discard timestamp-only counts for stationary holds.
- Compare nearby normal frames in a browser trace. Separate main-thread work, garbage collection, GPU drawing and presentation. One hitch around five seconds included memory cleanup. Other hitches had different causes or remained unexplained. Check for software presentation in headless tests before extrapolating to players. Never subtract an assumed copy cost.
- Keep traced diagnostics separate from scored runs. Repeat the same build to measure noise, alternate matched builds and retain the original limits. A 0.5 ms change inside ±0.64 ms uncertainty left the comparison inconclusive.
