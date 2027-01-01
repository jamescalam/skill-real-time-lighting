# Real-time lighting

An agent skill for implementing, tuning and diagnosing real-time 3D lighting in any engine: direct and indirect light, shadows, lightmaps, exposure, bloom, lens flare, reflections and refraction. Use it for leaks, seams, shimmer, pulsing exposure, glare that survives occlusion, or a frame budget that lighting has to fit.

[Read the skill](real-time-lighting/SKILL.md)

## What it covers

| Section | What an agent does |
|---|---|
| Choose a stack for Spacesheep | Starts browser scenes on pinned Three.js and Vite, deploys a portable build, checks the live renderer; default colour space, tone mapping, exposure as `2 ** EV`, pixel ratio, resizing and URL debug state |
| Find the contribution | Switches every source off and judges the brightest linear pixel; checks that sources add up; names each Three.js switch |
| Get materials right | Colour spaces per map, plausible albedo, emissive that lights nothing, lightmap UV channel |
| Build light and shadow together | Picks light types, matches emitters to their light, gives a finite-range spot formula, tunes shadow bias and texel density |
| Light each material its own way | What a moving light does to rock, wet ground, paint, water, foam, fog, spray, rain and lens drops, with short Three.js code |
| Bake and export indirect light | Separates static from moving, checks lightmap UVs and probes, runs a low-sample bake, compares compressed maps with lossless ones |
| Implement glare and exposure | Soft-knee bloom from HDR, lens flare that respects occlusion, exposure that adapts over time and can't light the dark |
| Fit the frame budget | Shadowed light count, static shadow updates, recompiles when lights toggle, resolution, draw calls |
| Implement reflections and refraction | Chooses between probes, screen-space, planar and traced reflections; handles transmission and Fresnel |
| Verify and report | Compares matched crops, times frames and GPU passes separately, reports cost, tradeoffs and what wasn't tested |
| Mistakes to avoid | Changing reach to fix brightness, dimming a source to hide a leak, compressing every texture alike |

## Try the example

[`real-time-lighting/examples/`](real-time-lighting/examples/) is a two-lamp Three.js scene with a movable blocker and a leak you can plant, plus a headless check. It needs Node 20.x from 20.19, or Node 22.12 and newer, as Vite 7 does:

```bash
cd real-time-lighting/examples
npm install
npm run dev                             # open the printed URL; try ?sources=none&fault=1
npx playwright-core install chromium    # once, for the check
npm run check                           # darkness, additivity, shadow, exposure, cost
```

[What a moving light does to each material](real-time-lighting/references/materials.md) covers ten of them, with sources. [Fog with shape, light shafts and rain](real-time-lighting/references/fog-shafts-rain.md) has recipes from a racing game, with what was timed and what wasn't. Two more references hold worked detail: [a dark station with emergency fixtures](real-time-lighting/references/station-example.md) and [investigating a frame hitch](real-time-lighting/references/frame-hitch.md).

## Install

Copy the `real-time-lighting` folder into your agent's skills directory (for Claude Code, `~/.claude/skills/`), start a new session, and ask for `real-time-lighting`.

## Check and release

```bash
npx -y spacesheep@latest skills lint
```

Each `v<major>.<minor>.<patch>` tag becomes a GitHub release once the check passes, with its notes from [CHANGELOG.md](CHANGELOG.md).

## Licence

[MIT](LICENSE)
