# Maze Royale 3D - Corrida Multiplayer no Labirinto

## O que foi corrigido nesta versão (v2.1)
1. **Tela Azul Corrigida:**
   - O cliente agora renderiza um labirinto de pré-visualização imediatamente ao abrir a página, mesmo antes do servidor responder.
   - A conexão Socket.IO agora usa a mesma origem (`io()`) com proxy automático no Vite (`/socket.io`), funcionando tanto localmente quanto em links externos/túneis sem falha de conexão.
2. **Sem Número Mínimo de Jogadores (Início Imediato):**
   - Assim que o primeiro jogador entra na sala, a contagem regressiva (`3, 2, 1, VALENDO!`) inicia automaticamente sem precisar esperar 25 pessoas.
   - Jogadores que entrarem depois podem entrar na corrida em andamento ou na próxima rodada.

## Como rodar
1. `npm install`
2. Terminal 1: `npm run server`
3. Terminal 2: `npm run dev`
4. Abra `http://localhost:5173` no navegador.
