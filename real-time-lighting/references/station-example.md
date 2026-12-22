# Worked example: emergency lighting in a dark station

A dark, metre-scale station lit only by switchable fixtures and a hand torch. The numbers are this scene's; calibrate again for other units and materials. Check the approach on the two-lamp example (`examples/`) first.

## Debug the dark scene with switchable sources

1. **Establish darkness.** In a scene intended to go black, switch off every in-world source. Mask the HUD and compare the world image at fixed exposure and again after adaptation settles. Trace residual light to environment maps, ambient terms, baked spill, emissive surfaces, reflection passes or a post-process floor. Remove unmotivated fill. Check the far wall with the torch aimed away before increasing contrast.
2. **Isolate each fixture.** Drive the visible emitter, light pool, bounce and highlights from one position, colour and level. For flicker, verify the fixture has its own controllable bake contribution. Dimming the mesh alone leaves a bright pool. Toggle each lamp individually and verify all contributions disappear together. Repeat with fixtures combined.
3. **Choose useful reach.** Compare half, baseline and double strength from identical viewpoints with the torch off and exposure locked. Include a near wall, a floor route and a gap between fixtures. In one station platform scene, 1.5 lost the floor, 3 kept the route readable with dark gaps, and 6 lit much of the near wall. The team chose 3. Calibrate anew for different units and materials.
4. **Test occlusion on both sides.** Compare the same view with a caster enabled and disabled. Check poster edges, benches, gates, bins, train cars and recessed doors. For a leak, inspect the emitter's position relative to the wall, shadow bias, thin geometry and whether baked or custom lighting bypasses visibility. Walk past each edge, then stop. A computed shadow can be too faint to see. Report visual and numeric checks separately.
5. **Aim the torch.** Isolate white and red modes, sweep across the end wall and point away. Check cone direction, cutoff, obstacles and the view looking back into the beam. Tune glare independently of surface illumination. One scene used white 16× and red 8× beam gain at range. Test switching modes with individual rendered frame IDs and matching RGB samples so a clipped transition cannot be mistaken for steady output.
6. **Restore adaptation.** Replay the same path with normal exposure, grain and motion. Record actual exposure alongside each image. Inspect entry, transition and settled frames for pumping or flicker. For water, compare submerged edges against dry geometry to isolate refraction from reflections. Repeat with each source off. Verify the release build starts at the chosen strength without test overrides.

## Red emergency fixtures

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
