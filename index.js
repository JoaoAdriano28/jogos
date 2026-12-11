import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { MazeGenerator } from './mazeGenerator.js';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});

const MAX_WINNERS = 3;
const TICK_RATE = 20;

const rooms = new Map();

function createRoom(roomId) {
  const generator = new MazeGenerator(25, 25, 4);
  const maze = generator.generate();

  return {
    id: roomId,
    state: 'LOBBY',
    maze,
    players: new Map(),
    winners: [],
    countdown: 3,
    timers: []
  };
}

function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, createRoom(roomId));
  }
  return rooms.get(roomId);
}

function clearRoomTimers(room) {
  room.timers.forEach((t) => clearTimeout(t));
  room.timers = [];
}

function startCountdown(room) {
  if (room.state !== 'LOBBY') return;
  room.state = 'COUNTDOWN';
  room.countdown = 3;
  room.winners = [];

  let idx = 0;
  for (const player of room.players.values()) {
    const jitterX = ((idx % 5) - 2) * 0.45;
    const jitterZ = (Math.floor(idx / 5) - 2) * 0.45;
    player.x = room.maze.spawnPos.x + jitterX;
    player.y = 0;
    player.z = room.maze.spawnPos.z + jitterZ;
    player.finished = false;
    player.rank = null;
    idx++;
  }

  io.to(room.id).emit('matchState', {
    state: room.state,
    countdown: room.countdown,
    winners: room.winners
  });

  const interval = setInterval(() => {
    room.countdown -= 1;
    if (room.countdown > 0) {
      io.to(room.id).emit('countdownTick', { countdown: room.countdown });
    } else {
      clearInterval(interval);
      room.state = 'RACING';
      io.to(room.id).emit('matchState', {
        state: 'RACING',
        countdown: 0,
        winners: []
      });
    }
  }, 1000);

  room.timers.push(interval);
}

function finishMatch(room) {
  if (room.state === 'FINISHED') return;
  room.state = 'FINISHED';
  clearRoomTimers(room);

  io.to(room.id).emit('matchState', {
    state: 'FINISHED',
    winners: room.winners
  });

  const resetTimer = setTimeout(() => {
    const generator = new MazeGenerator(25, 25, 4);
    room.maze = generator.generate();
    room.state = 'LOBBY';
    room.winners = [];

    for (const player of room.players.values()) {
      player.x = room.maze.spawnPos.x;
      player.y = 0;
      player.z = room.maze.spawnPos.z;
      player.finished = false;
      player.rank = null;
    }

    io.to(room.id).emit('roomReset', {
      maze: room.maze,
      playerCount: room.players.size
    });

    if (room.players.size >= 1) {
      startCountdown(room);
    }
  }, 8000);

  room.timers.push(resetTimer);
}

io.on('connection', (socket) => {
  let currentRoom = null;

  socket.on('joinRoom', ({ roomId = 'turma-1', name, color }) => {
    const room = getOrCreateRoom(roomId);
    currentRoom = room;
    socket.join(roomId);

    const player = {
      id: socket.id,
      name: (name || `Jogador_${socket.id.slice(0, 4)}`).slice(0, 16),
      color: color || '#18c938',
      x: room.maze.spawnPos.x,
      y: 0,
      z: room.maze.spawnPos.z,
      rotY: 0,
      anim: 'idle',
      finished: false,
      rank: null
    };

    room.players.set(socket.id, player);

    socket.emit('initWorld', {
      selfId: socket.id,
      maze: room.maze,
      state: room.state,
      countdown: room.countdown,
      winners: room.winners,
      players: Array.from(room.players.values())
    });

    socket.to(roomId).emit('playerJoined', player);
    io.to(roomId).emit('lobbyUpdate', {
      count: room.players.size
    });

    // Inicia automaticamente sem exigir número mínimo de jogadores
    if (room.state === 'LOBBY' && room.players.size >= 1) {
      startCountdown(room);
    }
  });

  socket.on('restartRace', () => {
    if (!currentRoom) return;
    clearRoomTimers(currentRoom);
    const generator = new MazeGenerator(25, 25, 4);
    currentRoom.maze = generator.generate();
    currentRoom.state = 'LOBBY';
    currentRoom.winners = [];

    for (const player of currentRoom.players.values()) {
      player.x = currentRoom.maze.spawnPos.x;
      player.y = 0;
      player.z = currentRoom.maze.spawnPos.z;
      player.finished = false;
      player.rank = null;
    }

    io.to(currentRoom.id).emit('roomReset', {
      maze: currentRoom.maze,
      playerCount: currentRoom.players.size
    });

    startCountdown(currentRoom);
  });

  socket.on('playerMove', (data) => {
    if (!currentRoom) return;
    const player = currentRoom.players.get(socket.id);
    if (!player) return;

    if (currentRoom.state === 'COUNTDOWN') return;

    player.x = data.x;
    player.y = data.y;
    player.z = data.z;
    player.rotY = data.rotY;
    player.anim = data.anim;

    if (currentRoom.state === 'RACING' && !player.finished) {
      const dx = player.x - currentRoom.maze.goalPos.x;
      const dz = player.z - currentRoom.maze.goalPos.z;
      const distSq = dx * dx + dz * dz;

      if (distSq <= 3.2 * 3.2 && currentRoom.winners.length < MAX_WINNERS) {
        player.finished = true;
        player.rank = currentRoom.winners.length + 1;
        currentRoom.winners.push({
          id: player.id,
          name: player.name,
          rank: player.rank,
          color: player.color
        });

        io.to(currentRoom.id).emit('playerFinished', {
          id: player.id,
          name: player.name,
          rank: player.rank,
          winners: currentRoom.winners
        });

        const activePlayers = currentRoom.players.size;
        const targetWinners = Math.min(MAX_WINNERS, activePlayers);
        if (currentRoom.winners.length >= targetWinners) {
          finishMatch(currentRoom);
        }
      }
    }
  });

  socket.on('disconnect', () => {
    if (!currentRoom) return;
    currentRoom.players.delete(socket.id);
    io.to(currentRoom.id).emit('playerLeft', socket.id);
    io.to(currentRoom.id).emit('lobbyUpdate', {
      count: currentRoom.players.size
    });
  });
});

setInterval(() => {
  for (const room of rooms.values()) {
    if (room.players.size === 0) continue;
    const snapshot = [];
    for (const p of room.players.values()) {
      snapshot.push({
        id: p.id,
        x: p.x,
        y: p.y,
        z: p.z,
        rotY: p.rotY,
        anim: p.anim,
        rank: p.rank
      });
    }
    io.to(room.id).emit('worldState', snapshot);
  }
}, 1000 / TICK_RATE);

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Servidor Maze Royale rodando na porta ${PORT}`);
});
