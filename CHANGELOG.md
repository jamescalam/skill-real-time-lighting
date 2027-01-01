# Changelog

All notable changes to this skill are documented in this file. Keep each release short: at most 6 bullets.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this skill adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.4.0] - 2027-01-01

### Added

- Three lessons from a browser racing game in `references/materials.md`, each with what isn't proven: a lamp's colour in nearby rain, less of its light on paint of the same colour, and a fog glow that fades close to the camera. No reviewer has passed them.

## [1.3.0] - 2027-01-01

### Added

- What a moving light does to ten materials, from dry rock to drops on a lens: causes with sources, a cheap and a full way, mistakes and a check for each (`references/materials.md`), with a table in the skill. The short code was drawn on WebGL 2 and WebGPU in software, not timed.
- `examples/material-light.glsl.js` and `material-light.tsl.js`: one list of moving lights for your own water, fog, spray and rain shaders, on WebGL 2 and WebGPU, with a place for your own shadow test.
- Recipes for fog with shape, light shafts and rain, from a browser racing game (`references/fog-shafts-rain.md`). Fog costs are one run per place; light shafts have no measured cost.

## [1.2.4] - 2026-12-28

### Added

- Names for the rendering techniques the skill uses, each with a visible example (`references/techniques.md`).

## [1.2.3] - 2026-12-25

### Fixed

- The two-lamp example no longer asks for a missing icon, which failed its page-error check in some Chromium versions.

## [1.2.2] - 2026-12-23

### Added

- The Real-time Lighting Lab opens on the skill's Spacesheep page (`space` in `spacesheep.yaml`).

## [1.2.1] - 2026-12-23

### Added

- A link to the interactive Real-time Lighting Lab at the top of the skill.

## [1.2.0] - 2026-12-22

### Changed

- General-purpose across engines: start from the intended view, reproduce on a fixed pose, and find each contribution with a symptom table and the Three.js switch for each.
- The dark-scene steps, red emergency fixtures and frame-hitch method move to `references/`, linked from the skill.

### Added

- Spacesheep defaults for Three.js and Vite: colour space, AgX tone mapping, exposure as `2 ** EV`, pixel ratio, resizing and URL debug state.
- Source isolation checked in linear light: brightest pixel when all sources are off, additivity, one switch per emitter and spill; plus materials, bake and exposure pitfalls.
- A frame-budget section: shadowed light count, static shadow updates, shader recompiles when lights toggle, resolution and draw calls.
- `examples/`: a runnable two-lamp scene with a movable blocker and a planted leak, and a headless check of darkness, additivity, shadow, exposure and cost.

## [1.1.0] - 2026-12-22

### Added

- Debugging a dark scene with switchable sources: true darkness, per-fixture isolation, lamp reach, occlusion, torch glare and adaptation.
- Investigating a frame hitch before changing lighting: frame pacing apart from GPU cost, with a worked timing investigation.
- A worked example of red emergency fixtures in a station: strength sweeps, collision blockers fitted to visible geometry, measured shadows, and the shader and torch settings to reproduce it.

## [1.0.0] - 2026-12-17

### Added

- Tracing light by component: base color, direct, indirect and specular, with fixtures matched to their spill.
- Separating reflection faults: projection, sample footprint and shimmer on planar water.
- Checking a bake before export: a 64-sample preview, atlas joins, UV margins, and GPU, RAM and disk first.
- Per-lamp variety from a hash of each lamp's own name, and halos off before blaming the bake.
- Export checks: material names against the last GLB, no bake-only nodes, PNG lightmaps, 4×4-aligned KTX2 direction maps.

[unreleased]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.2.4...HEAD
[1.2.4]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.2.3...v1.2.4
[1.2.3]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/jamescalam/skill-real-time-lighting/releases/tag/v1.0.0
