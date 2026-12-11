import * as THREE from 'three';

export class InputController {
  constructor(camera, domElement, scene) {
    this.camera = camera;
    this.domElement = domElement;
    this.keys = new Set();
    this.jumpRequested = false;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.mouseTarget = null;
    this.isPointerDown = false;

    const ringGeo = new THREE.RingGeometry(0.25, 0.42, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide
    });
    this.targetMarker = new THREE.Mesh(ringGeo, ringMat);
    this.targetMarker.visible = false;
    this.targetMarker.position.y = 0.05;
    scene.add(this.targetMarker);

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      if (code === 'Space') this.jumpRequested = true;

      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        this.clearMouseTarget();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.domElement.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.isPointerDown = true;
      this.updateMouseTargetFromEvent(e);
    });

    this.domElement.addEventListener('pointermove', (e) => {
      if (!this.isPointerDown) return;
      this.updateMouseTargetFromEvent(e);
    });

    window.addEventListener('pointerup', () => {
      this.isPointerDown = false;
    });
  }

  updateMouseTargetFromEvent(e) {
    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hitPoint = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hitPoint)) {
      this.mouseTarget = hitPoint.clone();
      this.targetMarker.position.set(hitPoint.x, 0.05, hitPoint.z);
      this.targetMarker.visible = true;
    }
  }

  clearMouseTarget() {
    this.mouseTarget = null;
    this.targetMarker.visible = false;
  }

  getMovementVector(playerPos) {
    let moveX = 0;
    let moveZ = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      return { x: moveX / len, z: moveZ / len };
    }

    if (this.mouseTarget) {
      const dx = this.mouseTarget.x - playerPos.x;
      const dz = this.mouseTarget.z - playerPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.25) {
        return { x: dx / dist, z: dz / dist };
      } else {
        this.clearMouseTarget();
      }
    }

    return { x: 0, z: 0 };
  }

  consumeJump() {
    const jumped = this.jumpRequested;
    this.jumpRequested = false;
    return jumped;
  }
}
