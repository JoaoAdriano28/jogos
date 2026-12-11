import * as THREE from 'three';
import { io } from 'socket.io-client';
import { MazeWorld } from './scene/MazeWorld.js';
import { BeanCharacter } from './BeanCharacter.js';
import { InputController } from './InputController.js';

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x38bdf8);
scene.fog = new THREE.Fog(0x38bdf8, 45, 130);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(-44, 18, -32);
camera.lookAt(-44, 0, -44);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 1.0);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
dirLight.position.set(25, 45, 25);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 140;
const d = 60;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

const mazeWorld = new MazeWorld(scene);
const input = new InputController(camera, canvas, scene);

// Conecta na mesma origem via proxy do Vite (evita falha de rede e tela azul)
const socket = io();
const characters = new Map();
const remoteTargets = new Map();

let selfId = null;
let matchState = 'LOBBY';
let velocityY = 0;
let isGrounded = true;

const joinOverlay = document.getElementById('join-overlay');
const hud = document.getElementById('hud');
const connDot = document.getElementById('conn-dot');
const statusText = document.getElementById('status-text');
const winnersHud = document.getElementById('winners-hud');
const centerBanner = document.getElementById('center-banner');
const podiumOverlay = document.getElementById('podium-overlay');
const podiumList = document.getElementById('podium-list');

// Renderiza cenário inicial imediatamente ao carregar para nunca exibir tela vazia
function buildInitialPreviewMaze() {
  const cols = 25;
  const rows = 25;
  const grid = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (r === 0 || r === rows - 1 || c === 0 || c === cols - 1 ? 1 : 0))
  );
  mazeWorld.build({
    grid,
    cols,
    rows,
    cellSize: 4,
    spawnPos: { x: -44, z: -44 },
    goalPos: { x: 44, z: 44 }
  });
}
buildInitialPreviewMaze();

socket.on('connect', () => {
  connDot.classList.add('online');
  statusText.textContent = 'Conectado ao servidor';
});

socket.on('connect_error', () => {
  connDot.classList.remove('online');
  statusText.textContent = 'Servidor offline (rode npm run server)';
});

document.getElementById('join-btn').addEventListener('click', () => {
  const name = document.getElementById('player-name').value.trim() || 'Feijão';
  const roomId = document.getElementById('room-id').value.trim() || 'turma-1';
  const color = document.getElementById('player-color').value;

  socket.emit('joinRoom', { roomId, name, color });
  joinOverlay.style.display = 'none';
  hud.style.display = 'flex';
});

document.getElementById('restart-btn').addEventListener('click', () => {
  socket.emit('restartRace');
});

function spawnCharacter(data) {
  if (characters.has(data.id)) return;
  const char = new BeanCharacter({
    id: data.id,
    name: data.name,
    color: data.color,
    isLocal: data.id === selfId
  });
  char.root.position.set(data.x, data.y || 0, data.z);
  scene.add(char.root);
  characters.set(data.id, char);

  if (data.id !== selfId) {
    remoteTargets.set(data.id, { x: data.x, y: data.y || 0, z: data.z, rotY: 0, anim: 'idle' });
  }
}

function showBanner(text, duration = 0) {
  centerBanner.textContent = text;
  centerBanner.style.display = 'block';
  if (duration > 0) {
    setTimeout(() => {
      centerBanner.style.display = 'none';
    }, duration);
  }
}

socket.on('initWorld', (data) => {
  selfId = data.selfId;
  matchState = data.state;
  mazeWorld.build(data.maze);
  data.players.forEach(spawnCharacter);
  winnersHud.textContent = `Jogadores: ${data.players.length} | Pódio: ${data.winners.length} / 3`;
  if (data.state === 'RACING') {
    statusText.textContent = 'CORRA ATÉ O PILAR DOURADO!';
  }
});

socket.on('playerJoined', spawnCharacter);

socket.on('playerLeft', (id) => {
  const char = characters.get(id);
  if (char) {
    scene.remove(char.root);
    characters.delete(id);
    remoteTargets.delete(id);
  }
});

socket.on('lobbyUpdate', ({ count }) => {
  winnersHud.textContent = `Jogadores: ${count} | Pódio: 0 / 3`;
});

socket.on('countdownTick', ({ countdown }) => {
  showBanner(String(countdown));
});

socket.on('matchState', ({ state, countdown, winners }) => {
  matchState = state;
  podiumOverlay.style.display = 'none';

  if (state === 'COUNTDOWN') {
    statusText.textContent = 'Prepare-se para a largada!';
    showBanner(String(countdown));
  } else if (state === 'RACING') {
    statusText.textContent = 'CORRA ATÉ O PILAR DOURADO!';
    showBanner('VALENDO!', 1200);
  } else if (state === 'FINISHED') {
    statusText.textContent = 'Partida encerrada!';
    for (const [id, char] of characters.entries()) {
      const won = winners.some((w) => w.id === id);
      char.animState = won ? 'victory' : 'eliminated';
    }

    podiumList.innerHTML = winners
      .map((w) => `<li>#${w.rank} — ${w.name}</li>`)
      .join('');
    podiumOverlay.style.display = 'flex';
  }
});

socket.on('playerFinished', ({ id, rank, winners }) => {
  winnersHud.textContent = `Jogadores: ${characters.size} | Pódio: ${winners.length} / 3`;
  const char = characters.get(id);
  if (char) {
    char.setRankBadge(rank);
    char.animState = 'victory';
  }
  if (id === selfId) {
    showBanner(`VOCÊ CHEGOU EM #${rank}!`, 2500);
  }
});

socket.on('roomReset', ({ maze, playerCount }) => {
  matchState = 'LOBBY';
  podiumOverlay.style.display = 'none';
  winnersHud.textContent = `Jogadores: ${playerCount} | Pódio: 0 / 3`;
  mazeWorld.build(maze);

  for (const char of characters.values()) {
    char.root.position.set(maze.spawnPos.x, 0, maze.spawnPos.z);
    char.animState = 'idle';
  }
});

socket.on('worldState', (snapshot) => {
  for (const p of snapshot) {
    if (p.id === selfId) {
      if (matchState === 'COUNTDOWN') {
        const selfChar = characters.get(selfId);
        if (selfChar) selfChar.root.position.set(p.x, p.y, p.z);
      }
      continue;
    }
    remoteTargets.set(p.id, p);
  }
});

const clock = new THREE.Clock();
let netAccumulator = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const selfChar = characters.get(selfId);
  if (selfChar) {
    const pos = selfChar.root.position;
    const canMove = matchState === 'LOBBY' || matchState === 'RACING';

    if (canMove && selfChar.animState !== 'victory') {
      const move = input.getMovementVector(pos);
      const speed = 7.2;

      pos.x += move.x * speed * dt;
      pos.z += move.z * speed * dt;

      if (move.x !== 0 || move.z !== 0) {
        const targetRot = Math.atan2(move.x, move.z);
        selfChar.root.rotation.y = targetRot;
      }

      if (input.consumeJump() && isGrounded) {
        velocityY = 8.5;
        isGrounded = false;
      }
      velocityY -= 22 * dt;
      pos.y += velocityY * dt;
      if (pos.y <= 0) {
        pos.y = 0;
        velocityY = 0;
        isGrounded = true;
      }

      mazeWorld.resolveCollision(pos, 0.48);

      if (!isGrounded) {
        selfChar.animState = velocityY > 0 ? 'jump' : 'fall';
      } else if (move.x !== 0 || move.z !== 0) {
        selfChar.animState = 'run';
      } else {
        selfChar.animState = 'idle';
      }
    }

    const desiredCamPos = new THREE.Vector3(pos.x, pos.y + 16, pos.z + 13);
    camera.position.lerp(desiredCamPos, 8 * dt);
    camera.lookAt(pos.x, pos.y + 0.8, pos.z);

    netAccumulator += dt;
    if (netAccumulator >= 0.05) {
      netAccumulator = 0;
      socket.emit('playerMove', {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        rotY: selfChar.root.rotation.y,
        anim: selfChar.animState
      });
    }
  }

  for (const [id, char] of characters.entries()) {
    if (id !== selfId) {
      const target = remoteTargets.get(id);
      if (target) {
        char.root.position.lerp(new THREE.Vector3(target.x, target.y, target.z), 12 * dt);
        char.root.rotation.y = target.rotY;
        if (matchState !== 'FINISHED') {
          char.animState = target.anim;
        }
      }
    }
    char.update(dt);
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
