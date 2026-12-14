import { Vector3 } from 'three';
import { clamp } from './physics';

export interface CameraKey {
  t: number;
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

// Time-weighted cubic Hermite. Flatten at extrema so a slow hold next to
// a fast dolly never sends the camera backwards or through the floor.
export class CameraRail {
  constructor(private keys: CameraKey[]) {
    if (keys.length < 2 || keys.some((key, i) => i && key.t <= keys[i - 1].t))
      throw new RangeError('Camera keys must be in increasing time order');
  }

  private sample(t: number, read: (key: CameraKey) => number) {
    const keys = this.keys;
    const i = keys.findIndex((key) => key.t >= t);
    if (i <= 0) return read(i === 0 ? keys[0] : keys[keys.length - 1]);
    const a = keys[i - 1],
      b = keys[i],
      dt = b.t - a.t;
    const u = clamp((t - a.t) / dt, 0, 1);
    const slope = (j: number) => (read(keys[j]) - read(keys[j - 1])) / (keys[j].t - keys[j - 1].t);
    function tangent(j: number) {
      if (!j || j === keys.length - 1) return 0;
      const left = slope(j),
        right = slope(j + 1);
      return left * right > 0 ? (2 * left * right) / (left + right) : 0;
    }
    return (
      read(a) +
      (read(b) - read(a)) * u * u * (3 - 2 * u) +
      dt * u * (1 - u) * ((1 - u) * tangent(i - 1) - u * tangent(i))
    );
  }

  private vector(t: number, field: 'position' | 'lookAt') {
    const axis = (i: number) => this.sample(t, (k) => k[field][i]);
    return new Vector3(axis(0), axis(1), axis(2));
  }
  position(t: number) {
    return this.vector(t, 'position');
  }
  lookAt(t: number) {
    return this.vector(t, 'lookAt');
  }
  fov(t: number) {
    return this.sample(t, (k) => k.fov);
  }
}
