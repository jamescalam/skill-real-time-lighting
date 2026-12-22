# Real-time lighting

An agent skill for implementing, tuning and diagnosing real-time 3D lighting in any engine: direct and indirect light, shadows, lightmaps, exposure, bloom, lens flare, reflections and refraction. Use it for leaks, seams, shimmer, pulsing exposure, glare that survives occlusion, or a frame budget that lighting has to fit.

[Read the skill](real-time-lighting/SKILL.md)

## What it covers

| Section | What an agent does |
|---|---|
| Choose a stack for Spacesheep | Starts browser scenes on pinned Three.js and Vite, deploys a portable build, checks the live renderer and formats |
| Find the contribution | Locks exposure and noise, switches every source off, restores one at a time; a symptom table says what to compare first |
| Build light and shadow together | Picks light types, matches emitters to their light, gives a finite-range spot formula, tunes shadow bias and texel density |
| Bake and export indirect light | Separates static from moving, checks lightmap UVs and probes, runs a low-sample bake, compares compressed maps with lossless ones |
| Implement glare and exposure | Soft-knee bloom from HDR, lens flare that respects occlusion, exposure that adapts over time |
| Implement reflections and refraction | Chooses between probes, screen-space, planar and traced reflections; handles transmission and Fresnel |
| Verify and report | Compares matched crops, times frames and GPU passes separately, reports cost, tradeoffs and what wasn't tested |
| Mistakes to avoid | Changing reach to fix brightness, dimming a source to hide a leak, compressing every texture alike |

A runnable example, [`examples/lighting.js`](real-time-lighting/examples/lighting.js), is a Three.js spotlight with a removable shadow caster, for checking stray light and shadows.

## Install

Copy the `real-time-lighting` folder into your agent's skills directory (for Claude Code, `~/.claude/skills/`), start a new session, and ask for `real-time-lighting`.

## Check and release

```bash
npx -y spacesheep@latest skills lint
```

Each `v<major>.<minor>.<patch>` tag becomes a GitHub release once the check passes, with its notes from [CHANGELOG.md](CHANGELOG.md).

## Licence

[MIT](LICENSE)
