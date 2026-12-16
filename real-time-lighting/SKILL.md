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
