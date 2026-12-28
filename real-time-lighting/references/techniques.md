# Technique names

The rendering techniques this skill uses, with something you can see for each.

| Technique | What you'd see | Where the skill uses it |
|---|---|---|
| Soft shadows, by percentage-closer filtering (PCF) | A shadow with a slightly blurred edge, not a knife-sharp one | [`lighting.js`](../examples/lighting.js) sets `PCFShadowMap`; [shadow steps](../SKILL.md#build-light-and-shadow-together) filter neighbouring comparisons |
| Physically based rendering (PBR) materials | Rough concrete spreads light more broadly than smoother paint | [`lighting.js`](../examples/lighting.js) gives both a `MeshStandardMaterial`, with roughness 0.85 and 0.6 |
| Tone mapping with AgX (a name, not an acronym) | The brightest parts of a lit lamp compress smoothly instead of clipping abruptly | [`lighting.js`](../examples/lighting.js) sets `AgXToneMapping` |
| High dynamic range (HDR) bloom | A halo spilling from a lamp onto the dark around it | Station setup step, absent from the two-lamp demo: [station settings](station-example.md#reproduce-the-shader-and-torch-settings), with [bloom steps](../SKILL.md#implement-glare-and-exposure) |
