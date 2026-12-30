import * as THREE from 'three';

/** Real light only where it matters: over the guests and over the bar. The rest of the glow is painted. */
export class RoomLights {
  readonly group = new THREE.Group();
  private readonly lights: { light: THREE.PointLight; day: number; night: number }[] = [];
  constructor() {
    const add = (x: number, y: number, z: number, color: number, reach: number, day: number, night: number) => {
      const light = new THREE.PointLight(color, 0, reach, 1.5);
      light.position.set(x, y, z);
      this.group.add(light);
      this.lights.push({ light, day, night });
    };
    add(6.5, 8, -7, 0xffc78a, 26, 20, 50);
    add(-6.5, 8, -8, 0xffc78a, 26, 20, 50);
    add(-6, 7.6, -17, 0xffe2bd, 22, 38, 52);
    add(6, 7.6, -17, 0xffe2bd, 22, 38, 52);
  }
  update(night: number): void { for (const l of this.lights) l.light.intensity = THREE.MathUtils.lerp(l.day, l.night, night); }
}
