import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { TexturePass } from 'three/examples/jsm/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Blur grows with distance from a horizontal focus line, which makes the street read as a miniature. */
const TILT = {
  uniforms: { tDiffuse: { value: null }, uStep: { value: new THREE.Vector2() }, uFocus: { value: 0.5 }, uBlur: { value: 0.6 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uStep; uniform float uFocus; uniform float uBlur; varying vec2 vUv;
    void main() {
      float away = smoothstep(0.14, 0.62, abs(vUv.y - uFocus)) * uBlur;
      if (away < 0.01) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      vec4 sum = vec4(0.0); float total = 0.0;
      for (int i = -6; i <= 6; i++) {
        float f = float(i) / 6.0; float w = exp(-f * f * 2.5);
        sum += texture2D(tDiffuse, vUv + uStep * f * away) * w; total += w;
      }
      gl_FragColor = sum / total;
    }`,
};
export interface Pipeline {
  renderer: THREE.WebGLRenderer;
  render(scene: THREE.Scene, camera: THREE.Camera, night: number, tilt: { focus: number; blur: number }): void;
  resize(): void;
  /** Reports the last frame time so the pixel ratio can drop on slow machines. */
  measure(frameSeconds: number): void;
  environment: THREE.Texture;
}
/** Throws when WebGL is missing. */
export function createPipeline(canvas: HTMLCanvasElement, lowDetail: boolean): Pipeline {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: lowDetail, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const composer = lowDetail ? null : new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }));
  // Only the scene is multisampled. Doing the same for the full-screen passes took a third of the frame.
  const sceneTarget = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.3, 0.6, 1);
  const across = new ShaderPass(TILT), down = new ShaderPass(TILT);
  if (composer) for (const pass of [new TexturePass(sceneTarget.texture), bloom, across, down, new OutputPass()]) composer.addPass(pass);

  let ratio = lowDetail ? 1 : Math.min(window.devicePixelRatio, 1.75);
  let slow = 0;
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer?.setPixelRatio(ratio);
    composer?.setSize(w, h);
    if (composer) sceneTarget.setSize(Math.floor(w * ratio), Math.floor(h * ratio));
  };
  resize();
  return {
    renderer, environment, resize,
    measure(frame) {
      if (lowDetail || ratio <= 1) return;
      slow = frame > 0.021 ? slow + frame : Math.max(0, slow - frame);
      if (slow < 2.5) return;
      slow = 0;
      ratio = Math.max(1, ratio - 0.25);
      resize();
    },
    render(scene, camera, night, tilt) {
      if (!composer) return renderer.render(scene, camera);
      renderer.setRenderTarget(sceneTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      bloom.strength = 0.12 + night * 0.4;
      for (const pass of [across, down]) {
        pass.uniforms.uFocus.value = tilt.focus;
        pass.uniforms.uBlur.value = tilt.blur;
      }
      const reach = 0.014;
      across.uniforms.uStep.value.set(reach * (window.innerHeight / window.innerWidth), 0);
      down.uniforms.uStep.value.set(0, reach);
      composer.render();
    },
  };
}
