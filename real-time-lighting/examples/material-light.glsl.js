// Moving lights in your own shaders (water, fog, spray, rain), for WebGLRenderer. Three.js lights built-in materials by itself.
// The same functions for WebGPURenderer are in material-light.tsl.js. When to use each: ../references/materials.md
//   const lights = createMaterialLights(THREE)
//   lights.set(0, engine.position, 0.3, engineColor)      // every frame; black when the engine is off
//   new THREE.ShaderMaterial({uniforms: {...lights.uniforms, ...mine}, fragmentShader: MATERIAL_LIGHT_GLSL + myCode})
// World space, metres, linear light. Colour is radiant intensity, like PointLight's color * intensity.
export const MAX_LIGHTS = 4

export function createMaterialLights(THREE, {range = 40} = {}) {
  const uniforms = {
    mlPos: {value: Array.from({length: MAX_LIGHTS}, () => new THREE.Vector4(0, 0, 0, 0.1))},
    mlColor: {value: Array.from({length: MAX_LIGHTS}, () => new THREE.Vector3())}, // all black: nothing glows until set
    mlRange: {value: range}
  }
  return {
    uniforms,
    set(i, position, radius, color, strength = 1) {
      uniforms.mlPos.value[i].set(position.x, position.y, position.z, radius)
      uniforms.mlColor.value[i].set(color.r, color.g, color.b).multiplyScalar(strength)
    }
  }
}

export const MATERIAL_LIGHT_GLSL = /* glsl */`
#define ML_LIGHTS ${MAX_LIGHTS}
#define ML_STEPS 6
#define ML_PI 3.14159265
uniform vec4 mlPos[ML_LIGHTS];   // xyz: place, w: radius of the glowing part
uniform vec3 mlColor[ML_LIGHTS];
uniform float mlRange;           // metres; light reaches zero here
// Your shadow test, if you have one: 1 where light i reaches P, 0 behind a wall. Define it before this code.
#ifndef ML_VISIBLE
#define ML_VISIBLE(P, i) 1.0
#endif

float mlSat(float x) { return clamp(x, 0.0, 1.0); }
float mlWindow(float d2) { float q = d2 / (mlRange * mlRange); q = mlSat(1.0 - q * q); return q * q; }
// Inverse square, softened by the source's radius so nothing explodes up close.
float mlFalloff(float d2, float r) { return mlWindow(d2) / (d2 + r * r); }

// Light landing on a matt surface. Multiply by albedo / PI.
vec3 mlIrradiance(vec3 P, vec3 N) {
  vec3 E = vec3(0.0);
  for (int i = 0; i < ML_LIGHTS; i++) {
    vec3 v = vec3(mlPos[i]) - P;
    float d2 = dot(v, v);
    E += mlColor[i] * (ML_VISIBLE(P, i) * mlFalloff(d2, mlPos[i].w) * max(dot(N, v) / sqrt(max(d2, 1e-6)), 0.0));
  }
  return E;
}

// Highlight (GGX with Schlick Fresnel). V points to the eye. f0: 0.02 water, 0.04 most other non-metals.
vec3 mlSpecular(vec3 P, vec3 N, vec3 V, float roughness, float f0) {
  vec3 sum = vec3(0.0);
  float nv = max(dot(N, V), 1e-3);
  for (int i = 0; i < ML_LIGHTS; i++) {
    vec3 v = vec3(mlPos[i]) - P;
    float d2 = max(dot(v, v), 1e-6), d = sqrt(d2);
    vec3 L = v / d, H = normalize(L + V);
    float nl = max(dot(N, L), 0.0), nh = max(dot(N, H), 0.0);
    float a0 = max(roughness * roughness, 0.002);
    float a = mlSat(a0 + mlPos[i].w / (2.0 * d)); // a wide source makes a wide highlight...
    float a2 = a0 * a0, w2 = a * a, q = nh * nh * (w2 - 1.0) + 1.0;
    float D = w2 / (ML_PI * q * q) * (a2 / w2);      // ...and a dimmer one
    float vis = 0.5 / max(nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2), 1e-4);
    float F = f0 + (1.0 - f0) * pow(1.0 - mlSat(dot(V, H)), 5.0);
    sum += mlColor[i] * (ML_VISIBLE(P, i) * mlFalloff(d2, mlPos[i].w) * nl * D * vis * F);
  }
  return sum;
}

// The flame's own picture in still water: follow the line of sight off the surface and see if it meets the glowing ball.
// Ripples in N break it up. blur: 0.002 for a mirror (about a pixel), 0.05 for a soft one. Use it in place of mlSpecular, never on top.
vec3 mlMirror(vec3 P, vec3 N, vec3 V, float f0, float blur) {
  vec3 sum = vec3(0.0), R = reflect(-V, N);
  for (int i = 0; i < ML_LIGHTS; i++) {
    vec3 v = vec3(mlPos[i]) - P;
    float r = mlPos[i].w, b = dot(v, R), miss = length(v - R * b);   // how far the line passes from the middle
    float e = blur * max(b, 0.0) + 1e-5;                             // soft edge, wider farther away
    float seen = step(0.0, b) * (1.0 - smoothstep(r - e, r + e, miss)) / (ML_PI * (r * r + 0.2 * e * e));
    sum += mlColor[i] * (ML_VISIBLE(P, i) * mlWindow(dot(v, v)) * seen);
  }
  return sum * (f0 + (1.0 - f0) * pow(1.0 - mlSat(dot(N, V)), 5.0));
}

// Share of light turned by an angle, per steradian (Henyey-Greenstein). c = 1: straight on, towards an eye facing the light.
float mlPhase(float c, float g) {
  float q = max(1.0 + g * g - 2.0 * g * c, 1e-4);
  return (1.0 - g * g) / (4.0 * ML_PI * q * sqrt(q));
}

// Light a small puff of drops at P sends to the eye. Multiply by its opacity.
vec3 mlScatterAt(vec3 P, vec3 V, float g) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ML_LIGHTS; i++) {
    vec3 v = P - vec3(mlPos[i]);
    float d2 = max(dot(v, v), 1e-6);
    sum += mlColor[i] * (ML_VISIBLE(P, i) * mlFalloff(d2, mlPos[i].w) * mlPhase(dot(v / sqrt(d2), V), g));
  }
  return sum;
}

// Glow in even fog or water along a line of sight: start ro, unit direction rd, length dist. Cheap: no steps, no direction.
vec3 mlGlowFast(vec3 ro, vec3 rd, float dist, vec3 sigmaS, vec3 sigmaT) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ML_LIGHTS; i++) {
    vec3 v = vec3(mlPos[i]) - ro;
    float b = dot(v, rd), h2 = max(dot(v, v) - b * b, 0.0), h = sqrt(h2 + mlPos[i].w * mlPos[i].w);
    float span = (atan((dist - b) / h) + atan(b / h)) / h; // the sum of 1 / distance squared along the line
    float t = clamp(b, 0.0, dist), d2 = h2 + (t - b) * (t - b);
    sum += mlColor[i] * sigmaS * exp(-sigmaT * (t + sqrt(d2))) * (span * mlWindow(d2) / (4.0 * ML_PI));
  }
  return sum;
}

// The same with direction (g) and fading worked out at 6 points, closest together near each light
// and on the eye's side of it, where forward-scattering fog is brightest.
// jitter: 0 to 1 per pixel, or 0.5 for none. Multiply in density or a shadow test at p where you have them.
vec3 mlGlow(vec3 ro, vec3 rd, float dist, vec3 sigmaS, vec3 sigmaT, float g, float jitter) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ML_LIGHTS; i++) {
    vec3 c = vec3(mlPos[i]);
    vec3 v = c - ro;
    float b = dot(v, rd), h = sqrt(max(dot(v, v) - b * b, 0.0) + mlPos[i].w * mlPos[i].w);
    float a0 = atan(-b / h), a1 = atan((dist - b) / h);
    vec3 part = vec3(0.0);
    for (int k = 0; k < ML_STEPS; k++) {
      float x = (float(k) + jitter) / float(ML_STEPS);
      float t = clamp(b + h * tan(mix(a0, a1, x * x)), 0.0, dist);
      vec3 p = ro + rd * t, u = p - c;
      float d2 = max(dot(u, u), 1e-6), d = sqrt(d2);
      part += exp(-sigmaT * (t + d)) * (ML_VISIBLE(p, i) * 2.0 * x * mlPhase(dot(u / d, -rd), g) * mlWindow(d2));
    }
    sum += mlColor[i] * sigmaS * part * ((a1 - a0) / (h * float(ML_STEPS)));
  }
  return sum;
}

// Glow of a thin sheet of water lit from behind, such as the top of a wave. metres: water along the line of sight.
vec3 mlThinGlow(vec3 P, vec3 V, float metres, vec3 sigmaS, vec3 sigmaA, float g) {
  return mlScatterAt(P, V, g) * (1.0 - exp(-sigmaS * metres)) * exp(-sigmaA * metres);
}

// How far a dry surface soaks up water, guessed from its roughness: 0 for smooth things and metal.
float mlPorosity(float roughness, float metalness) { return (1.0 - metalness) * mlSat((roughness - 0.5) / 0.4); }
vec3 mlWetAlbedo(vec3 albedo, float porosity, float wet) { return albedo * mix(1.0, mix(1.0, 0.2, porosity), wet); }
float mlWetRoughness(float roughness, float porosity, float wet) { return roughness * mix(1.0, mix(1.0, 0.2, porosity), 0.5 * wet); }
`
