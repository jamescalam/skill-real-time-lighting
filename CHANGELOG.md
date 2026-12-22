# Changelog

All notable changes to this skill are documented in this file. Keep each release short: at most 6 bullets.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this skill adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.0] - 2026-12-22

### Changed

- General-purpose across engines: start from the intended view, reproduce on a fixed pose, and find each contribution with a symptom table.
- The station-specific dark-scene, worked-example and frame-hitch sections are condensed into the general steps and a list of mistakes to avoid.

### Added

- Choosing a stack for Spacesheep: pinned Three.js and Vite, a portable static build, and checks on the deployed renderer.
- Building light and shadow, glare and exposure: a finite-range spot approximation, shadow bias, soft-knee bloom, occluded lens flare and exposure adaptation.
- Implementing reflections and refraction: probes, screen-space, planar and traced reflections, and transmission with Fresnel.
- `examples/lighting.js`: a Three.js spotlight with a removable shadow caster.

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

[unreleased]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/jamescalam/skill-real-time-lighting/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/jamescalam/skill-real-time-lighting/releases/tag/v1.0.0
