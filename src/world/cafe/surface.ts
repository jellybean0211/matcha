import * as THREE from 'three';

/** The top of the drink: tea with clumps, milk swirl and a foam head that grows in from the wall. Runs on a unit disc. */
export function surfaceMaterial() {
  const uniforms = {
    uTop: { value: new THREE.Color() }, uMilk: { value: new THREE.Color(0xf8f3e6) }, uFoamColor: { value: new THREE.Color() }, uPowder: { value: new THREE.Color() },
    uSwirl: { value: 0 }, uFoam: { value: 0 }, uClump: { value: 0 }, uTime: { value: 0 }, uSpin: { value: 0 },
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.15 });
  material.customProgramCacheKey = () => 'cafe-surface';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDisc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDisc = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vDisc; uniform vec3 uTop, uMilk, uFoamColor, uPowder; uniform float uSwirl, uFoam, uClump, uTime, uSpin;
        float foamCover;
        vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i).x, hash2(i + vec2(1, 0)).x, f.x), mix(hash2(i + vec2(0, 1)).x, hash2(i + vec2(1, 1)).x, f.x), f.y); }
        float cells(vec2 p) { vec2 i = floor(p), f = fract(p); float d = 1.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); d = min(d, length(g + hash2(i + g) * 0.8 + 0.1 - f)); }
          return d; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float r = length(vDisc); float turn = uSpin * (1.0 - 0.45 * r);
          vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vDisc; float a = atan(q.y, q.x);
          vec3 c = uTop * (0.94 + 0.12 * vnoise(q * 5.0 + uTime * 0.15));
          float n = vnoise(q * 10.0) * 0.65 + vnoise(q * 23.0) * 0.35;
          c = mix(c, uPowder * 0.8, smoothstep(0.52, 0.66, n) * uClump);
          foamCover = uFoam > 0.01 ? smoothstep(0.0, 0.22, uFoam * 1.35 - (1.0 - r) * 0.75 - vnoise(q * 4.5) * 0.42) : 0.0;
          float bubble = cells(q * 9.0) * 0.6 + cells(q * 19.0) * 0.4;
          c = mix(c, uFoamColor * mix(1.12, 0.74, smoothstep(0.15, 0.62, bubble)), foamCover * 0.94);
          float arm = sin(a * 3.0 + r * 8.5 + vnoise(q * 3.0) * 1.6);
          float art = smoothstep(0.15, 0.6, arm) * smoothstep(0.92, 0.62, r) + smoothstep(0.26, 0.16, r);
          c = mix(c, uMilk, clamp(art, 0.0, 1.0) * min(1.0, uSwirl * 1.2) * 0.9);
          diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.14, 0.7, foamCover);');
  };
  return { material, uniforms };
}
