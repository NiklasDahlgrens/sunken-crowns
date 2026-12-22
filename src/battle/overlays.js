import * as THREE from 'three';

// Highlighted tiles (move, attack, heal and splash ranges). Meshes and materials are pooled because the overlays
// are rebuilt on every hover change.
export class TileOverlays {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.geometry = new THREE.PlaneGeometry(0.98, 0.98);
    this.materials = new Map(); // `${texture id}|${opacity}` -> { material, baseOpacity }
    this.used = 0;
  }

  clear() {
    for (let i = 0; i < this.used; i++) this.group.children[i].visible = false;
    this.used = 0;
  }

  add(world, gx, gz, texture, opacity = 0.9, yOffset = 0.025) {
    const cell = world.getCell(gx, gz);
    if (!cell) return;
    let mesh = this.group.children[this.used];
    if (!mesh) {
      mesh = new THREE.Mesh(this.geometry);
      mesh.rotation.x = -Math.PI / 2;
      this.group.add(mesh);
    }
    this.used += 1;
    mesh.visible = true;
    mesh.material = this.getMaterial(texture, opacity);
    mesh.position.copy(world.gridToWorld(gx, gz, cell.h));
    mesh.position.y += yOffset + (cell.stair ? 0.22 : 0);
  }

  getMaterial(texture, opacity) {
    const key = `${texture.id}|${opacity}`;
    if (!this.materials.has(key)) {
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity,
        toneMapped: false,
        depthWrite: false,
      });
      this.materials.set(key, { material, baseOpacity: opacity });
    }
    return this.materials.get(key).material;
  }

  update(elapsed) {
    if (this.used === 0) return;
    const pulse = 0.86 + Math.sin(elapsed * 3.6) * 0.14;
    for (const { material, baseOpacity } of this.materials.values()) material.opacity = baseOpacity * pulse;
  }
}
