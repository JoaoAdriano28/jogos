import * as THREE from 'three';

export class BeanCharacter {
  constructor({ id, name, color = '#18c938', isLocal = false }) {
    this.id = id;
    this.name = name;
    this.isLocal = isLocal;
    this.animState = 'idle';
    this.animTime = Math.random() * 10;

    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    const mainMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.72,
      metalness: 0.04
    });

    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xe6e8eb,
      roughness: 0.65,
      metalness: 0.02
    });

    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x111214,
      roughness: 0.4
    });

    const bodyGeo = new THREE.CapsuleGeometry(0.46, 0.56, 16, 24);
    this.bodyMesh = new THREE.Mesh(bodyGeo, mainMat);
    this.bodyMesh.position.y = 0.85;
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.bodyPivot.add(this.bodyMesh);

    const faceGeo = new THREE.SphereGeometry(0.34, 20, 16);
    faceGeo.scale(0.95, 0.72, 0.45);
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.set(0, 1.04, 0.36);
    this.bodyPivot.add(faceMesh);

    const eyeGeo = new THREE.CapsuleGeometry(0.042, 0.11, 8, 12);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.11, 1.05, 0.49);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.11, 1.05, 0.49);
    this.bodyPivot.add(leftEye, rightEye);

    const armGeo = new THREE.CapsuleGeometry(0.11, 0.24, 8, 12);
    this.leftArm = new THREE.Mesh(armGeo, mainMat);
    this.leftArm.position.set(-0.52, 0.86, 0.02);
    this.leftArm.rotation.z = 0.38;
    this.leftArm.castShadow = true;

    this.rightArm = new THREE.Mesh(armGeo, mainMat);
    this.rightArm.position.set(0.52, 0.86, 0.02);
    this.rightArm.rotation.z = -0.38;
    this.rightArm.castShadow = true;
    this.bodyPivot.add(this.leftArm, this.rightArm);

    const footGeo = new THREE.CapsuleGeometry(0.13, 0.12, 8, 12);
    footGeo.rotateX(Math.PI / 2);
    this.leftFoot = new THREE.Mesh(footGeo, mainMat);
    this.leftFoot.position.set(-0.2, 0.14, 0.05);
    this.leftFoot.castShadow = true;

    this.rightFoot = new THREE.Mesh(footGeo, mainMat);
    this.rightFoot.position.set(0.2, 0.14, 0.05);
    this.rightFoot.castShadow = true;
    this.root.add(this.leftFoot, this.rightFoot);

    this.nameSprite = this.createNameTag(name);
    this.nameSprite.position.y = 1.85;
    this.root.add(this.nameSprite);
  }

  createNameTag(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(16, 12, 224, 40, 20);
    ctx.fill();

    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);

    const texture = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.8, 0.45, 1);
    return sprite;
  }

  setRankBadge(rank) {
    const medals = { 1: '🥇 #1', 2: '🥈 #2', 3: '🥉 #3' };
    if (medals[rank]) {
      this.root.remove(this.nameSprite);
      this.nameSprite = this.createNameTag(`${medals[rank]} ${this.name}`);
      this.nameSprite.position.y = 1.95;
      this.root.add(this.nameSprite);
    }
  }

  update(dt) {
    this.animTime += dt;
    const t = this.animTime;

    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.scale.set(1, 1, 1);

    if (this.animState === 'run') {
      const speed = 14;
      this.bodyPivot.position.y = Math.abs(Math.sin(t * speed)) * 0.1;
      this.bodyPivot.rotation.z = Math.sin(t * speed) * 0.14;
      this.bodyPivot.rotation.x = 0.12;

      this.leftArm.rotation.x = Math.sin(t * speed) * 0.75;
      this.rightArm.rotation.x = -Math.sin(t * speed) * 0.75;

      this.leftFoot.position.z = 0.05 + Math.cos(t * speed) * 0.22;
      this.leftFoot.position.y = 0.14 + Math.max(0, Math.sin(t * speed)) * 0.12;
      this.rightFoot.position.z = 0.05 - Math.cos(t * speed) * 0.22;
      this.rightFoot.position.y = 0.14 + Math.max(0, -Math.sin(t * speed)) * 0.12;
    } else if (this.animState === 'jump' || this.animState === 'fall') {
      this.bodyPivot.scale.set(0.92, 1.1, 0.92);
      this.leftArm.rotation.z = 2.4;
      this.rightArm.rotation.z = -2.4;
      this.leftFoot.position.y = 0.22;
      this.rightFoot.position.y = 0.22;
    } else if (this.animState === 'victory') {
      this.bodyPivot.position.y = Math.abs(Math.sin(t * 9)) * 0.35;
      this.bodyPivot.rotation.y = Math.sin(t * 4) * 0.4;
      this.leftArm.rotation.z = 2.6;
      this.rightArm.rotation.z = -2.6;
    } else if (this.animState === 'eliminated') {
      this.bodyPivot.rotation.x = Math.PI / 2.2;
      this.bodyPivot.position.y = 0.35;
    } else {
      this.bodyPivot.position.y = Math.sin(t * 3) * 0.025;
      this.leftArm.rotation.z = 0.38 + Math.sin(t * 3) * 0.04;
      this.rightArm.rotation.z = -0.38 - Math.sin(t * 3) * 0.04;
      this.leftFoot.position.set(-0.2, 0.14, 0.05);
      this.rightFoot.position.set(0.2, 0.14, 0.05);
    }
  }
}
