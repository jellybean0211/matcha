import * as THREE from 'three';
import { getNight } from '../../bricks';

export type Pattern = 'brick' | 'studs' | 'pavers' | 'water';
export const mapTime = { value: 0 };
export const mapNight = { value: 0 };
export const syncNight = (): void => { mapNight.value = getNight(); };

const WORLD_VERTEX = `#include <begin_vertex>
  vec4 mapWorld = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    mapWorld = instanceMatrix * mapWorld;
  #endif
  vMapPos = (modelMatrix * mapWorld).xyz;`;
const HEAD = `#include <common>
  varying vec3 vMapPos; uniform float uMapTime;
  float mapHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float mapStuds(vec2 p) {
    vec2 c = fract(p) - 0.5; float r = length(c), soft = fwidth(p.x) + fwidth(p.y);
    float rim = smoothstep(0.38 + soft, 0.32, r) * smoothstep(0.2, 0.3, r);
    return (rim * dot(c, vec2(1.0, 1.2)) * 0.9 + smoothstep(0.3 + soft, 0.3, r) * 0.05) * clamp(1.3 - soft * 2.6, 0.0, 1.0);
  }`;
const SURFACES: Record<Pattern, string> = {
  brick: `
    vec3 mapN = abs(normalize(cross(dFdx(vMapPos), dFdy(vMapPos))));
    if (mapN.y < 0.5) {
      float along = mapN.x > mapN.z ? vMapPos.z : vMapPos.x, row = floor(vMapPos.y / 0.36), px = fwidth(vMapPos.y) / 0.36;
      vec2 cell = vec2(along / 0.92 + 0.5 * mod(row, 2.0), vMapPos.y / 0.36), f = fract(cell);
      float joint = max(smoothstep(0.86 - px, 0.94, f.y), smoothstep(0.94 - px * 0.5, 0.98, f.x)), near = clamp(1.6 - px * 2.4, 0.0, 1.0);
      diffuseColor.rgb *= 1.0 - near * joint * 0.42 + (mapHash(floor(cell)) - 0.5) * 0.2 * near;
    }`,
  studs: 'diffuseColor.rgb *= 1.0 + mapStuds(vMapPos.xz) + (mapHash(floor(vMapPos.xz / 8.0)) - 0.5) * 0.07;',
  pavers: `
    vec2 mapTile = fract(vMapPos.xz), mapSoft = fwidth(vMapPos.xz);
    float mapGap = max(smoothstep(0.93 - mapSoft.x, 0.97, mapTile.x), smoothstep(0.93 - mapSoft.y, 0.97, mapTile.y)) * clamp(1.4 - (mapSoft.x + mapSoft.y) * 2.0, 0.0, 1.0);
    diffuseColor.rgb *= 1.0 - mapGap * 0.22 + (mapHash(floor(vMapPos.xz)) - 0.5) * 0.12;`,
  water: `
    float swell = sin(vMapPos.x * 0.35 + uMapTime * 0.8) * sin(vMapPos.z * 0.28 - uMapTime * 0.6) + sin((vMapPos.x + vMapPos.z) * 0.9 + uMapTime * 1.3) * 0.4;
    diffuseColor.rgb *= 1.0 + mapStuds(vMapPos.xz) * 1.3 + swell * 0.09;
    diffuseColor.rgb += smoothstep(1.05, 1.35, swell) * 0.16;`,
};
/** Colour comes from instances, or from `color` for a plain mesh. Brick courses and studs are drawn in the shader, so a whole city of walls is one draw call. */
export function patternMaterial(pattern: Pattern, color = 0xffffff): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color, roughness: pattern === 'water' ? 0.16 : pattern === 'pavers' ? 0.6 : 0.42 });
  material.customProgramCacheKey = () => `map-${pattern}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMapTime = mapTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMapPos;').replace('#include <begin_vertex>', WORLD_VERTEX);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', `#include <color_fragment>\n${SURFACES[pattern]}`);
  };
  return material;
}
/** Windows and signs of the black cafes. The kit leaves a quarter of its windows dark at night; here `aLit` decides, so an open cafe is always lit. */
export function litMaterial(day: number, night: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 });
  material.customProgramCacheKey = () => `map-lit-${day}-${night}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMapNight = mapNight;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLit; varying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uMapNight; varying float vLit;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 litColor = diffuseColor.rgb; diffuseColor.rgb *= 0.25 + 0.5 * vLit;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += litColor * vLit * mix(${day.toFixed(2)}, ${night.toFixed(2)}, uMapNight);`);
  };
  return material;
}
