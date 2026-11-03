# Plano de Implementação — Firebase Authentication & Cloud Save (Firestore)

## 1. Visão Geral & Objetivos
Integrar **Firebase Authentication (Login com Google)** e **Cloud Firestore** ao **APEX GP Motorsport**, permitindo que o jogador jogue normalmente de forma offline/local e, ao conectar sua conta Google, tenha seus **4 slots de carreira**, **configurações de jogo** e **backup do último piloto excluído** sincronizados automaticamente na nuvem entre dispositivos.

---

## 2. Experiência do Usuário & Fluxo de Autenticação
- **Acesso Livre (Modo Offline + Nuvem Opcional)**:
  - O jogador pode criar pilotos, correr e gerenciar sua carreira sem obrigatoriedade de login, mantendo a persistência local (`localStorage` + `IndexedDB/CacheStorage`).
  - Na **Tela Inicial de Seleção de Slots** (canto superior direito) e dentro do **Modal de Configurações (Paddock)**, haverá um painel/botão dedicado de **Conta & Cloud Sync**:
    - **Desconectado**: Botão *"Entrar com Google (Salvar na Nuvem)"* indicando que o progresso atual está salvo apenas neste dispositivo.
    - **Conectado**: Exibe avatar, nome/e-mail da conta Google, indicador discreto de status de sincronização (*"Sincronizado na Nuvem"*) e botão *"Sair da Conta"*.

---

## 3. Regras de Sincronização & Mesclagem Inteligente
Ao autenticar com o Google em um dispositivo que já possui progresso local ou dados salvos na nuvem:
- **Comparação Slot a Slot (Slots 0 a 3)**:
  - Se um slot estiver preenchido apenas localmente **ou** apenas na nuvem, o piloto existente é preservado automaticamente.
  - Se o mesmo slot possuir pilotos tanto localmente quanto na nuvem, o sistema mantém automaticamente o **progresso mais avançado** (comparando maior número de temporadas/corridas disputadas `racesCompleted`, pontos acumulados na carreira, saldo financeiro e timestamp `updatedAt`).
  - Caso haja um piloto diferente em conflito cujo progresso local seja menor, o sistema tenta alocá-lo em um **slot vazio disponível** antes de sobrescrever, garantindo zero perda acidental de carreira.
- **Sincronização Contínua em Tempo Real**:
  - Qualquer alteração nos 4 slots de pilotos (após corridas, treinos, compras na árvore de habilidades, contratos ou criação/exclusão de piloto) e nas configurações do jogo (`GameSettings`) é salva instantaneamente no armazenamento local e enviada em background ao Firestore.

---

## 4. Arquitetura de Dados & Segurança (Firestore)
- **Estrutura no Cloud Firestore**:
  - Coleção `userSaves/{uid}` (documento único por usuário autenticado):
    - `uid`: ID do usuário autenticado (`request.auth.uid`)
    - `slotsJson`: Estrutura serializada dos 4 slots de carreira (`(Driver | null)[]`)
    - `settingsJson`: Preferências do jogador (`GameSettings`)
    - `lastDeletedDriverJson`: Backup do último piloto excluído para restauração rápida
    - `updatedAt`: Timestamp da última sincronização
- **Regras de Segurança (`firestore.rules`)**:
  - Acesso estritamente privado por proprietário (`request.auth != null && request.auth.uid == userId`).
  - Validação de esquema e limites de tamanho para garantir que apenas o próprio jogador possa ler, criar ou atualizar seu documento de save na nuvem.
- **Etapas de Execução**:
  1. Provisionar o projeto Firebase (`Authentication` + `Firestore`) no ambiente AI Studio.
  2. Configurar o SDK do Firebase (`src/firebase.ts`) e o gerenciador de sincronização (`src/utils/cloudSync.ts`).
  3. Integrar o componente de login/status da nuvem na Tela de Slots (`src/App.tsx`) e no Modal de Configurações (`src/components/SettingsModal.tsx`).
  4. Validar e implantar as regras de segurança do Firestore (`firestore.rules`).
