# Real-time lighting

An agent skill for lighting and debugging real-time 3D scenes: baked lightmaps, dynamic lights, emissive materials, probes and reflections. Use it for flat lighting, seams, light leaks, glassy water, unstable highlights, or checking a bake before it ships.

[Read the skill](real-time-lighting/SKILL.md)

## What it covers

| Section | What an agent does |
|---|---|
| Trace the light | Splits base, direct, indirect and specular; matches fixtures to their spill; finds seams, leaks and probe jumps |
| Separate reflection problems | Freezes motion, compares reflection with source, checks sample footprint and shimmer on water |
| Verify the result | Records scene, bake and runtime versions together; compares backends; times passes separately |
| Check the bake before export | Previews at 64 samples, joins by atlas, checks margins, names, materials and texture formats |

## Install

Copy the `real-time-lighting` folder into your agent's skills directory (for Claude Code, `~/.claude/skills/`), start a new session, and ask for `real-time-lighting`.

## Check and release

```bash
npx -y spacesheep@latest skills lint
```

Each `v<major>.<minor>.<patch>` tag becomes a GitHub release once the check passes, with its notes from [CHANGELOG.md](CHANGELOG.md).

## Licence

[MIT](LICENSE)
