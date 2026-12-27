import * as THREE from 'three';

/**
 * gloss: ABS plastic. matte: rubbery, used for the black cafe. metal, glass: as named. leaf: two-sided plastic.
 * window: dark glass by day; about 75% of them turn on one by one as night rises. lamp: off by day, bright at night. neon: always lit, stronger at night.
 */
export type Finish = 'gloss' | 'matte' | 'metal' | 'glass' | 'leaf' | 'window' | 'lamp' | 'neon';

const nightUniform = { value: 0 };
/** Drives every window, lamp and neon in the scene. main.ts calls it each frame with view.night. */
export const setNight = (night: number): void => { nightUniform.value = night; };
export const getNight = (): number => nightUniform.value;

const SURFACE: Record<Finish, THREE.MeshStandardMaterialParameters> = {
  gloss: { roughness: 0.3 }, matte: { roughness: 0.78 }, metal: { roughness: 0.35, metalness: 0.85 }, glass: { roughness: 0.08, transparent: true, opacity: 0.38, depthWrite: false },
  leaf: { roughness: 0.42, side: THREE.DoubleSide }, window: { roughness: 0.12 }, lamp: { roughness: 0.4 }, neon: { roughness: 0.4 },
};
type ColorSource = 'instance' | 'vertex' | 'uniform';

function create(finish: Finish, source: ColorSource, color = 0xffffff): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ ...SURFACE[finish], color, vertexColors: source === 'vertex' });
  if (finish === 'window' || finish === 'lamp' || finish === 'neon') {
    const tint = source === 'uniform' ? 'diffuse' : 'vColor.rgb';
    material.customProgramCacheKey = () => `kit-${finish}-${source}`;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uNight = nightUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vLitAt;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vLitAt = fract(sin(dot(instanceMatrix[3].xyz + modelMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          #else
            vLitAt = 0.2;
          #endif`);
      const glow = finish === 'window'
        ? `float lit = vLitAt > 0.75 ? 0.0 : smoothstep(vLitAt, vLitAt + 0.2, uNight); totalEmissiveRadiance += ${tint} * lit * 0.85;`
        : finish === 'lamp' ? `totalEmissiveRadiance += ${tint} * uNight * 2.6;` : `totalEmissiveRadiance += ${tint} * (0.35 + uNight * 1.7);`;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vLitAt;')
        .replace('#include <color_fragment>', `#include <color_fragment>${finish === 'window' ? '\ndiffuseColor.rgb = mix(vec3(0.035, 0.055, 0.075), diffuseColor.rgb, 0.06 + 0.2 * uNight);' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`);
    };
  }
  return material;
}

const shared = new Map<string, THREE.MeshStandardMaterial>();
/** Shared material whose colour comes from instances or vertices. Never dispose or change it. */
export function batchMaterial(finish: Finish, source: 'instance' | 'vertex'): THREE.MeshStandardMaterial {
  const key = `${finish}:${source}`;
  let material = shared.get(key);
  if (!material) shared.set(key, (material = create(finish, source)));
  return material;
}
/** Shared single-colour material for a plain THREE.Mesh. Never dispose or change it; clone-like needs use `ownMaterial`. */
export function solidMaterial(color: number, finish: Finish = 'gloss'): THREE.MeshStandardMaterial {
  const key = `${finish}:${color}`;
  let material = shared.get(key);
  if (!material) shared.set(key, (material = create(finish, 'uniform', color)));
  return material;
}
/** A private material you may animate and must dispose. */
export const ownMaterial = (color: number, finish: Finish = 'gloss'): THREE.MeshStandardMaterial => create(finish, 'uniform', color);

export const PALETTE = {
  brickRed: 0xa63d2f, tan: 0xc9a26b, ochre: 0xc78a2c, slate: 0x4d6a85, darkGreen: 0x2f5a41, cream: 0xe9dfc6, white: 0xf3f1ea,
  black: 0x17191a, blackSoft: 0x24282a, blackEdge: 0x34393b, matcha: 0x7fb04f, matchaDeep: 0x4d7a35, matchaPale: 0xb9d58c,
  asphalt: 0x3a3d42, pavement: 0x9a9da0, pavementDark: 0x84888c, grass: 0x4f9a3e, wood: 0x5a3a24, woodDark: 0x38241a, steel: 0xb4babf,
  gold: 0xd9a93a, warmLight: 0xffc98a, lampLight: 0xffd9a0, skin: 0xf3c6a2,
  leafSpring: [0x4f9a3e, 0x6cb04a, 0x3f8436], blossom: [0xf3b6c8, 0xf7cfda, 0xe693ad], leafSummer: [0x3f8a35, 0x57a040, 0x2f7030],
  leafAutumn: [0xd9782b, 0xc4472a, 0xe0a936], leafWinter: [0xe8eef0, 0xd3dde0, 0x6f8a6a], cypress: [0x2d5f3a, 0x376e44, 0x244d30],
} as const;
