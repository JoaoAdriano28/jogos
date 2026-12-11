import * as THREE from 'three';

export class MazeWorld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.wallBoxes = [];
    this.groundMesh = null;
    this.goalBeacon = null;
  }

  build(mazeData) {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.wallBoxes = [];

    const { grid, rows, cols, cellSize, goalPos } = mazeData;
    const width = cols * cellSize;
    const depth = rows * cellSize;

    // Piso com contraste claro para destacar paredes e corredores
    const floorGeo = new THREE.PlaneGeometry(width, depth);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.85
    });
    this.groundMesh = new THREE.Mesh(floorGeo, floorMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.receiveShadow = true;
    this.group.add(this.groundMesh);

    const gridHelper = new THREE.GridHelper(width, cols, 0x94a3b8, 0xcbd5e1);
    gridHelper.position.y = 0.01;
    this.group.add(gridHelper);

    let wallCount = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === 1) wallCount++;
      }
    }

    const wallHeight = 3.2;
    const wallGeo = new THREE.BoxGeometry(cellSize, wallHeight, cellSize);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55
    });

    const instancedWalls = new THREE.InstancedMesh(wallGeo, wallMat, wallCount);
    instancedWalls.castShadow = true;
    instancedWalls.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const offsetX = width / 2;
    const offsetZ = depth / 2;
    let idx = 0;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === 1) {
          const wx = c * cellSize - offsetX + cellSize / 2;
          const wz = r * cellSize - offsetZ + cellSize / 2;

          dummy.position.set(wx, wallHeight / 2, wz);
          dummy.updateMatrix();
          instancedWalls.setMatrixAt(idx, dummy.matrix);

          const palette = [0xf43f5e, 0xf59e0b, 0x8b5cf6, 0x06b6d4];
          color.setHex(palette[(r + c) % palette.length]);
          instancedWalls.setColorAt(idx, color);

          this.wallBoxes.push({
            minX: wx - cellSize / 2,
            maxX: wx + cellSize / 2,
            minZ: wz - cellSize / 2,
            maxZ: wz + cellSize / 2
          });

          idx++;
        }
      }
    }

    instancedWalls.instanceMatrix.needsUpdate = true;
    if (instancedWalls.instanceColor) instancedWalls.instanceColor.needsUpdate = true;
    this.group.add(instancedWalls);

    const goalGeo = new THREE.CylinderGeometry(2.6, 2.6, 0.2, 32);
    const goalMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.6
    });
    const goalPad = new THREE.Mesh(goalGeo, goalMat);
    goalPad.position.set(goalPos.x, 0.1, goalPos.z);
    this.group.add(goalPad);

    const beamGeo = new THREE.CylinderGeometry(1.4, 2.2, 24, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide
    });
    this.goalBeacon = new THREE.Mesh(beamGeo, beamMat);
    this.goalBeacon.position.set(goalPos.x, 12, goalPos.z);
    this.group.add(this.goalBeacon);
  }

  resolveCollision(pos, radius = 0.5) {
    for (let i = 0; i < this.wallBoxes.length; i++) {
      const box = this.wallBoxes[i];
      const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));

      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = radius - dist;
        pos.x += (dx / dist) * overlap;
        pos.z += (dz / dist) * overlap;
      }
    }
  }
}
