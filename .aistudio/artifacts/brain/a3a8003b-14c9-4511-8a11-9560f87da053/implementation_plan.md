# Telemetria GPS Realista & Sincronização de Voltas pelo Líder (P1)

Atualização do sistema de telemetria e mapa GPS ao vivo durante as corridas de **Apex Racing: Carreira de Piloto**, sincronizando a contagem de voltas com a volta física completa do líder (`P1`) no traçado da pista, exibindo uma bolinha em tempo real para cada um dos 20 pilotos e animando as ultrapassagens com deslocamento lateral e pulso luminoso.

## User Review & Critical Decisions

> [!IMPORTANT]
> As decisões abaixo refletem suas escolhas confirmadas e mantêm o painel enxuto e focado no mapa GPS e nos controles estratégicos de corrida.

- **Visualização dos 20 Pilotos no Mapa GPS (Confirmado)**: Cada um dos 20 pilotos será representado por uma bolinha com a cor oficial de sua equipe percorrendo o traçado da pista em tempo real, com etiquetas fixas de identificação exclusivas para **P1**, **P2**, **P3** e para o **seu piloto (`VOCÊ / P#`)**.
- **Animação de Ultrapassagens na Pista (Confirmado)**: Quando um piloto ultrapassa outro, a bolinha atacante fará um deslocamento lateral suave para fora da linha ideal (simulando o bote por dentro/fora da curva ou reta) acompanhado de um efeito luminoso de destaque no momento em que supera o adversário.
- **Sincronização da Contagem de Voltas pelo P1 (Confirmado)**: O contador oficial de voltas (`Volta X/Total`) e os eventos de fechamento de volta passarão a avançar exatamente no instante em que a bolinha do líder (**P1**) cruza a linha de chegada/largada após completar 100% do circuito.
- **Layout Enxuto do Pit Wall (Confirmado)**: O painel permanece limpo e direto, dando maior destaque visual ao mapa GPS do circuito e mantendo os controles de pneus, ritmo de pilotagem e chamada de box acessíveis sem poluição visual.

---

## 1. Overview & Core Concept

- **O Que Faz**: Transforma o mapa estático/decorativo de pista em um **Rastreador GPS de Telemetria Realista** de 60 FPS onde a posição de cada uma das 20 bolinhas no circuito reflete a distância real percorrida, a velocidade e o gap de tempo em relação ao líder (`P1`).
- **Público-Alvo & Contexto**: Jogadores comandando a estratégia no Pit Wall durante as corridas nos modos Rápido e Estratégico.
- **Valor Principal**: Permite enxergar o tráfego na pista, a aproximação dos rivais, o momento exato em que o líder fecha cada volta e as disputas de posição lado a lado no traçado.

---

## 2. User Experience & Visual Design

- **Fluxo do Jogador na Corrida**:
  1. **Largada**: Assim que as luzes se apagam, as 20 bolinhas partem alinhadas da linha de largada/chegada do circuito.
  2. **Progressão Contínua pelo P1**: A bolinha do líder (`P1`) dita o ritmo da volta. Ao completar os 360° do traçado e cruzar a linha quadriculada, a volta é contabilizada (`Volta +1`) com um sutil pulso na linha de chegada.
  3. **Identificação Imediata**:
     - **P1, P2 e P3**: Destacados com marcadores nítidos e etiquetas flutuantes (`P1`, `P2`, `P3`) que acompanham as bolinhas.
     - **Seu Piloto**: Destacado com anel neon `#e6ff55` e etiqueta dedicada (`VOCÊ · P#`) para localização instantânea em qualquer ponto do circuito.
     - **Demais Pilotos (P4–P20)**: Bolinhas nas cores das respectivas escuderias (ou indicadas como recolhidas no pit lane / DNF quando aplicável).
  4. **Manobras de Ultrapassagem**: Ao ocorrer uma ultrapassagem, a bolinha que ganha a posição executa um deslocamento lateral perpendicular à tangente da pista com um brilho neon temporário ao passar pela bolinha adversária.
- **Identidade Visual & Tema**:
  - *Estética*: Telemetria oficial de Pit Wall de alta precisão sobre fundo escuro (`#070709` / `#14141c`), mantendo a tipografia `Barlow Condensed` para títulos, `Plus Jakarta Sans` para interface e numerais tabulares (`font-mono tabular-nums`) para voltas e diferenças de tempo.

---

## 3. Key Product Decisions & Trade-Offs

- **Decisão 1: Motor de Posicionamento Contínuo (`requestAnimationFrame`) Sincronizado com a Simulação**
  - *Abordagem Escolhida*: Em vez de animações CSS desconectadas da corrida, o progresso normalizado (`0.0` a `1.0`) da volta do `P1` avança continuamente a 60 FPS durante a duração de cada volta, e a posição de cada um dos outros 19 carros no circuito é calculada a partir do seu gap real de tempo/distância e interpolada suavemente.Quando o progresso do `P1` atinge `1.0` (volta completa na linha de chegada), o gatilho de nova volta é acionado.
  - *Por Quê*: Garante que a volta só mude quando o `P1` realmente cruza a linha de chegada visualmente e faz com que as ultrapassagens aconteçam de verdade diante dos olhos do jogador.
- **Decisão 2: Cálculo de Normal Perpendicular no SVG para Ultrapassagens**
  - *Abordagem Escolhida*: Uso de `SVGPathElement.getPointAtLength()` em conjunto com o vetor tangente/normal local do traçado para deslocar lateralmente a bolinha que está ultrapassando (side-by-side offset) sem sair do asfalto da pista.
  - *Por Quê*: Funciona com precisão matemática em qualquer um dos circuitos de Kart, F3, F2 e F1.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

```
┌──────────────────────────────────────────────────────────────────────────┐
│                      Ciclo de Simulação da Corrida                        │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │ Relógio Contínuo do P1 (requestAnimationFrame)                     │  │
│  │ • Progresso do P1 na volta: 0.00 ──► 1.00 (Linha de Chegada)       │  │
│  │ • Ao cruzar 1.00 ──► Incrementa Volta Oficial & Processa Eventos   │  │
│  └───────────────────────────────┬────────────────────────────────────┘  │
└──────────────────────────────────┼───────────────────────────────────────┘
                                   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                 Mapa GPS de Telemetria (TrackMapVector)                  │
│  ┌─────────────────────────┐  ┌─────────────────────────┐                │
│  │ Amostragem Geométrica   │  │ Renderizador 20 Pilotos │                │
│  │ • getTotalLength()      │  │ • Bolinhas por Equipe   │                │
│  │ • getPointAtLength()    │  │ • Etiquetas: P1, P2, P3 │                │
│  │ • Vetor Normal Lateral  │  │   e Piloto do Jogador   │                │
│  └─────────────────────────┘  │ • Offset Lateral + Glow │                │
│                               │   nas Ultrapassagens    │                │
│                               └─────────────────────────┘                │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Modelo de Dados & Estado de Telemetria**:
  - Cada `LiveRaceCar` passa a informar sua posição anterior (`prevPos`), posição atual (`pos`), diferença acumulada para o líder (`cumulativeTime` / `gap`), cor da equipe (`teamColor`) e flag de ultrapassagem recente na volta.
  - Durante a volta de duração $T_{\text{volta}}$, o progresso do líder $p_{\text{P1}}(t) \in [0, 1)$ cresce linearmente de $0$ até $1$. Ao atingir $1$, o líder completa a volta na linha de chegada, disparando o cálculo da volta seguinte.
  - Para cada piloto $i$, sua distância relativa atrás do `P1` na pista é interpolada entre o gap no início da volta e o gap ao final da volta, gerando o cruzamento físico das bolinhas e ativando o deslocamento lateral + brilho luminoso no momento exato em que um carro supera o outro.
