import {
  MeshBasicMaterial,
  Group,
  InstancedMesh,
  Object3D,
  type BufferGeometry,
  type Material,
} from 'three';

// One draw call per geometry/material pair, including moving instances.
export function batches() {
  const root = new Group(),
    pose = new Object3D();
  const meshes = new Map<string, InstancedMesh>();
  function put(
    g: BufferGeometry,
    m: Material,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const key = g.id + ':' + m.uuid;
    let mesh = meshes.get(key);
    if (!mesh) {
      mesh = new InstancedMesh(g, m, 512);
      mesh.castShadow = mesh.receiveShadow = m.type === 'MeshStandardMaterial' && !m.transparent;
      mesh.count = 0;
      mesh.renderOrder = m instanceof MeshBasicMaterial && m.transparent ? 2 : 0;
      mesh.frustumCulled = false;
      meshes.set(key, mesh);
      root.add(mesh);
    }
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(rx, ry, rz, 'YXZ');
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++, pose.matrix);
  }
  return {
    root,
    put,
    begin() {
      for (const m of meshes.values()) m.count = 0;
    },
    end() {
      for (const m of meshes.values()) m.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      root.removeFromParent();
      meshes.forEach((m) => m.dispose());
      meshes.clear();
      root.clear();
    },
  };
}
