import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import {
  LiveRaceCar,
  MotorsportCategory,
  Team,
  TireCompound,
  TrackFlagState,
  WeatherCondition,
} from '../types';

export interface IsometricRaceCanvasHandle {
  renderProgress: (lapProgress: number) => void;
}

interface IsometricRaceCanvasProps {
  svgPath: string;
  isRacing: boolean;
  racePositions: LiveRaceCar[];
  teams: Team[];
  currentLap?: number;
  totalLaps?: number;
  initialLapProgress: number;
  liveWeather?: WeatherCondition;
  trackFlagState?: TrackFlagState;
  driverHelmetColor?: string;
  driverHelmetSecondaryColor?: string;
  ersBoostActiveThisLap?: boolean;
  category?: MotorsportCategory;
  cameraTarget?: 'player' | 'leader';
  fullscreenMode?: boolean;
}

// ============================================================================
// CONFIGURAÇÕES DA SIMULAÇÃO E PROJEÇÃO ISOMÉTRICA 2:1 PURA (FIEL AO HTML)
// ============================================================================
const TRACK_HALF_WIDTH = 46; // Pista ampla para comportar múltiplos carros lado a lado com folga
const NUM_SPLINE_SAMPLES = 1080;
const SPRITE_ANGLES = 240; // 240 ângulos pré-renderizados (a cada 1.5 graus) para rotação ultra fluida nas curvas!
const ISO_COS = 0.866;
const ISO_SIN = 0.44;
const ZOOM_PRESETS = [0.85, 1.18, 1.65] as const;
const ZOOM_LABELS = ['AMPLO', 'MÉDIO', 'PRÓXIMO'] as const;

function worldToIso(wx: number, wy: number, wz = 0) {
  return {
    x: (wx - wy) * ISO_COS,
    y: (wx + wy) * ISO_SIN - wz,
  };
}

const TIRE_ACCENT_COLORS: Record<TireCompound, string> = {
  Macio: '#ef4444',
  Médio: '#facc15',
  Duro: '#f8fafc',
  'Chuva Leve': '#22c55e',
  'Chuva Pesada': '#3b82f6',
};

const RIVAL_HELMET_PALETTE = [
  '#fde047',
  '#ef4444',
  '#ffffff',
  '#bef264',
  '#a855f7',
  '#38bdf8',
  '#facc15',
  '#3b82f6',
  '#f8fafc',
  '#f43f5e',
  '#f97316',
  '#2dd4bf',
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getSecondaryLiveryColor(primary: string): string {
  const hex = primary.replace('#', '');
  if (hex.length !== 6) return '#0f172a';
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.22 ? '#dc2626' : '#0f172a';
}

function getDriverCode(driverName: string): string {
  const parts = driverName.trim().split(/\s+/);
  const last = parts[parts.length - 1] || driverName;
  const clean = last
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  return (clean.slice(0, 3) || 'DRV').padEnd(3, 'X');
}

interface TrackSample {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  curvature: number;
  turnSign: number;
}

interface BuiltTrackData {
  samples: TrackSample[];
  totalTrackLength: number;
  minimapPathStr: string;
  finishLine: { x1: string; y1: string; x2: string; y2: string };
}

const DEFAULT_CONTROL_POINTS = [
  { x: -420, y: -240 },
  { x: 40, y: -250 },
  { x: 430, y: -220 },
  { x: 560, y: -60 },
  { x: 470, y: 140 },
  { x: 230, y: 170 },
  { x: 120, y: 310 },
  { x: -120, y: 360 },
  { x: -340, y: 240 },
  { x: -270, y: 60 },
  { x: -490, y: -20 },
  { x: -530, y: -150 },
];

function catmullRomPoint(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number
) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildTrackDataFromSvg(svgPath: string): BuiltTrackData {
  let controlPoints: { x: number; y: number }[] = [];

  if (typeof document !== 'undefined' && svgPath) {
    try {
      const tempPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      tempPath.setAttribute('d', svgPath);
      const totalLen = tempPath.getTotalLength();
      if (totalLen > 10) {
        const M = 18;
        const raw: { x: number; y: number }[] = [];
        let minX = Infinity,
          maxX = -Infinity,
          minY = Infinity,
          maxY = -Infinity;
        for (let i = 0; i < M; i++) {
          const p = tempPath.getPointAtLength((i / M) * totalLen);
          raw.push({ x: p.x, y: p.y });
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const spanX = Math.max(40, maxX - minX);
        const spanY = Math.max(40, maxY - minY);
        const scaleX = 1060 / spanX;
        const scaleY = 620 / spanY;
        const scale = Math.min(scaleX, scaleY);
        controlPoints = raw.map((pt) => ({
          x: (pt.x - cx) * scale,
          y: (pt.y - cy) * scale,
        }));
      }
    } catch {
      // Fallback to default below
    }
  }

  if (controlPoints.length < 6) {
    controlPoints = DEFAULT_CONTROL_POINTS;
  }

  const rawPts: { x: number; y: number }[] = [];
  const n = controlPoints.length;
  const stepsPerSeg = 90;

  for (let i = 0; i < n; i++) {
    const p0 = controlPoints[(i - 1 + n) % n];
    const p1 = controlPoints[i];
    const p2 = controlPoints[(i + 1) % n];
    const p3 = controlPoints[(i + 2) % n];
    for (let s = 0; s < stepsPerSeg; s++) {
      rawPts.push(catmullRomPoint(p0, p1, p2, p3, s / stepsPerSeg));
    }
  }

  // Reamostragem por comprimento de arco uniforme (NUM_SPLINE_SAMPLES = 1080)
  const cumDist = [0];
  for (let i = 1; i <= rawPts.length; i++) {
    const prev = rawPts[i - 1];
    const curr = rawPts[i % rawPts.length];
    cumDist.push(cumDist[i - 1] + Math.hypot(curr.x - prev.x, curr.y - prev.y));
  }
  const totalTrackLength = cumDist[rawPts.length] || 1;

  const uniformPts: { x: number; y: number }[] = [];
  let rawIdx = 0;
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const targetD = (i / NUM_SPLINE_SAMPLES) * totalTrackLength;
    while (rawIdx < rawPts.length - 1 && cumDist[rawIdx + 1] < targetD) {
      rawIdx++;
    }
    const segLen = cumDist[rawIdx + 1] - cumDist[rawIdx] || 1;
    const alpha = (targetD - cumDist[rawIdx]) / segLen;
    const pA = rawPts[rawIdx];
    const pB = rawPts[(rawIdx + 1) % rawPts.length];
    uniformPts.push({
      x: pA.x + (pB.x - pA.x) * alpha,
      y: pA.y + (pB.y - pA.y) * alpha,
    });
  }

  const samples: TrackSample[] = uniformPts.map((pt, i) => {
    const prev = uniformPts[(i - 1 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const next = uniformPts[(i + 1) % NUM_SPLINE_SAMPLES];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    const prev2 = uniformPts[(i - 8 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const next2 = uniformPts[(i + 8) % NUM_SPLINE_SAMPLES];
    const v1x = pt.x - prev2.x;
    const v1y = pt.y - prev2.y;
    const v2x = next2.x - pt.x;
    const v2y = next2.y - pt.y;
    const cross = v1x * v2y - v1y * v2x;
    const dot = v1x * v2x + v1y * v2y;
    const angleChange = Math.atan2(cross, dot);

    return {
      x: pt.x,
      y: pt.y,
      tx,
      ty,
      nx,
      ny,
      curvature: Math.abs(angleChange) / 16,
      turnSign: Math.sign(angleChange),
    };
  });

  const minimapPathStr =
    samples
      .filter((_, idx) => idx % 10 === 0)
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${(s.x * 0.19).toFixed(1)} ${(s.y * 0.19).toFixed(1)}`)
      .join(' ') + ' Z';

  const s0 = samples[0] || { x: 0, y: 0, nx: 0, ny: 1 };
  const finishLine = {
    x1: ((s0.x + s0.nx * 35) * 0.19).toFixed(1),
    y1: ((s0.y + s0.ny * 35) * 0.19).toFixed(1),
    x2: ((s0.x - s0.nx * 35) * 0.19).toFixed(1),
    y2: ((s0.y - s0.ny * 35) * 0.19).toFixed(1),
  };

  return {
    samples,
    totalTrackLength,
    minimapPathStr,
    finishLine,
  };
}

function getSampleAtT(samples: TrackSample[], t: number): TrackSample {
  const N = samples.length;
  const wrapped = ((t % 1) + 1) % 1;
  const exactIdx = wrapped * N;
  const idx0 = Math.floor(exactIdx) % N;
  const idx1 = (idx0 + 1) % N;
  const frac = exactIdx - Math.floor(exactIdx);

  const s0 = samples[idx0];
  const s1 = samples[idx1];

  const tx = s0.tx + (s1.tx - s0.tx) * frac;
  const ty = s0.ty + (s1.ty - s0.ty) * frac;
  const tLen = Math.hypot(tx, ty) || 1;

  return {
    x: s0.x + (s1.x - s0.x) * frac,
    y: s0.y + (s1.y - s0.y) * frac,
    tx: tx / tLen,
    ty: ty / tLen,
    nx: -ty / tLen,
    ny: tx / tLen,
    curvature: s0.curvature + (s1.curvature - s0.curvature) * frac,
    turnSign: s0.turnSign,
  };
}

// ============================================================================
// PRÉ-RENDERIZAÇÃO ISOMÉTRICA 2.5D DOS CARROS DE F1 (240 ÂNGULOS EXATOS DO HTML)
// ============================================================================
interface SpriteAppearance {
  primary: string;
  secondary: string;
  accent: string;
  helmet: string;
}

const spriteAtlasCache = new Map<string, HTMLCanvasElement[]>();

function renderF1IsoSprite(driver: SpriteAppearance, worldAngle: number): HTMLCanvasElement {
  const size = 76;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = size / 2;
  const cy = size / 2 + 3;
  const S = 0.56;

  const fx = Math.cos(worldAngle);
  const fy = Math.sin(worldAngle);
  const rx = -fy;
  const ry = fx;

  function toLocalIso(localForward: number, localRight: number, localUp = 0) {
    const wx = fx * localForward * S + rx * localRight * S;
    const wy = fy * localForward * S + ry * localRight * S;
    const wz = localUp * S;
    return {
      x: cx + (wx - wy) * ISO_COS,
      y: cy + (wx + wy) * ISO_SIN - wz,
    };
  }

  function drawPoly(
    pts: { x: number; y: number }[],
    fill: string | null,
    stroke: string | null = '#0f172a',
    lw = 1.0
  ) {
    if (!ctx) return;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke && lw > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  // 1. Sombra projetada no asfalto
  drawPoly(
    [
      toLocalIso(21, -8, 0),
      toLocalIso(21, 8, 0),
      toLocalIso(-19, 9.5, 0),
      toLocalIso(-19, -9.5, 0),
    ],
    'rgba(15, 23, 42, 0.36)',
    null,
    0
  );

  // 2. Assoalho (Floor / Diffuser)
  drawPoly(
    [
      toLocalIso(10, -6.5, 0.8),
      toLocalIso(10, 6.5, 0.8),
      toLocalIso(-16, 7.5, 0.8),
      toLocalIso(-16, -7.5, 0.8),
    ],
    '#18181b',
    '#09090b',
    0.9
  );

  // 3. Asa Dianteira + Endplates
  drawPoly(
    [
      toLocalIso(22, -9.2, 1.4),
      toLocalIso(22, 9.2, 1.4),
      toLocalIso(17.5, 9.2, 1.8),
      toLocalIso(17.5, -9.2, 1.8),
    ],
    driver.primary,
    '#0f172a',
    0.95
  );
  drawPoly(
    [
      toLocalIso(20.5, -8.8, 1.7),
      toLocalIso(20.5, 8.8, 1.7),
      toLocalIso(18.5, 8.8, 2.0),
      toLocalIso(18.5, -8.8, 2.0),
    ],
    driver.accent,
    null,
    0
  );

  // 4. Braços de Suspensão (4 rodas)
  const wishbones = [
    [toLocalIso(13, 0, 2.4), toLocalIso(13, -8.5, 2.2)],
    [toLocalIso(13, 0, 2.4), toLocalIso(13, 8.5, 2.2)],
    [toLocalIso(-12, 0, 2.6), toLocalIso(-12, -8.8, 2.4)],
    [toLocalIso(-12, 0, 2.6), toLocalIso(-12, 8.8, 2.4)],
  ];
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.3;
  wishbones.forEach(([a, b]) => {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  });

  // 5. Rodas e Pneus com faixa de composto
  function drawWheel(fwd: number, side: number, radius: number, width: number) {
    if (!ctx) return;
    const p1 = toLocalIso(fwd + radius, side - width * 0.5, 2.6);
    const p2 = toLocalIso(fwd + radius, side + width * 0.5, 2.6);
    const p3 = toLocalIso(fwd - radius, side + width * 0.5, 2.6);
    const p4 = toLocalIso(fwd - radius, side - width * 0.5, 2.6);
    drawPoly([p1, p2, p3, p4], '#1e293b', '#09090b', 1.0);

    const s1 = toLocalIso(fwd + radius * 0.65, side, 3.1);
    const s2 = toLocalIso(fwd - radius * 0.65, side, 3.1);
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.strokeStyle = driver.accent;
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }

  const wheels = [
    { fwd: 13, side: -8.6, r: 3.4, w: 3.1 },
    { fwd: 13, side: 8.6, r: 3.4, w: 3.1 },
    { fwd: -12, side: -8.9, r: 3.8, w: 3.6 },
    { fwd: -12, side: 8.9, r: 3.8, w: 3.6 },
  ].sort((a, b) => toLocalIso(a.fwd, a.side).y - toLocalIso(b.fwd, b.side).y);

  wheels.slice(0, 2).forEach((w) => drawWheel(w.fwd, w.side, w.r, w.w));

  // 6. Sidepods e Cobertura do Motor
  drawPoly(
    [
      toLocalIso(6, -5.8, 3.4),
      toLocalIso(6, 5.8, 3.4),
      toLocalIso(-13, 4.4, 3.6),
      toLocalIso(-13, -4.4, 3.6),
    ],
    driver.primary,
    '#0f172a',
    1.0
  );

  drawPoly(
    [
      toLocalIso(3, -5.1, 3.7),
      toLocalIso(3, 5.1, 3.7),
      toLocalIso(-9, 3.8, 3.9),
      toLocalIso(-9, -3.8, 3.9),
    ],
    driver.secondary,
    null,
    0
  );

  // 7. Monocoque Central e Bico
  drawPoly(
    [
      toLocalIso(20, -1.6, 2.6),
      toLocalIso(20, 1.6, 2.6),
      toLocalIso(7, 3.0, 4.0),
      toLocalIso(-14, 2.4, 4.4),
      toLocalIso(-14, -2.4, 4.4),
      toLocalIso(7, -3.0, 4.0),
    ],
    driver.primary,
    '#0f172a',
    1.0
  );

  drawPoly(
    [
      toLocalIso(18, -0.9, 2.9),
      toLocalIso(18, 0.9, 2.9),
      toLocalIso(7, 1.4, 4.2),
      toLocalIso(7, -1.4, 4.2),
    ],
    driver.accent,
    null,
    0
  );

  // 8. Cockpit, Capacete do Piloto e Halo
  const helmetPos = toLocalIso(0.5, 0, 5.2);
  ctx.beginPath();
  ctx.arc(helmetPos.x, helmetPos.y, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = driver.helmet;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  const haloFront = toLocalIso(4.5, 0, 5.1);
  const haloLeft = toLocalIso(-0.5, -2.1, 5.1);
  const haloRight = toLocalIso(-0.5, 2.1, 5.1);
  ctx.beginPath();
  ctx.moveTo(haloLeft.x, haloLeft.y);
  ctx.quadraticCurveTo(haloFront.x, haloFront.y, haloRight.x, haloRight.y);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // 9. Asa Traseira + DRS Flap
  drawPoly(
    [
      toLocalIso(-15.5, -6.8, 5.6),
      toLocalIso(-15.5, 6.8, 5.6),
      toLocalIso(-19.2, 6.8, 6.2),
      toLocalIso(-19.2, -6.8, 6.2),
    ],
    driver.secondary,
    '#0f172a',
    1.0
  );

  drawPoly(
    [
      toLocalIso(-16.5, -6.5, 5.9),
      toLocalIso(-16.5, 6.5, 5.9),
      toLocalIso(-18.5, 6.5, 6.3),
      toLocalIso(-18.5, -6.5, 6.3),
    ],
    driver.accent,
    null,
    0
  );

  // Rodas mais próximas da câmera
  wheels.slice(2, 4).forEach((w) => drawWheel(w.fwd, w.side, w.r, w.w));

  // Luz traseira de chuva/ERS
  const tailLight = toLocalIso(-19.2, 0, 2.8);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(tailLight.x - 1.1, tailLight.y - 0.9, 2.2, 1.8);

  return canvas;
}

function getSpriteAtlasForAppearance(app: SpriteAppearance): HTMLCanvasElement[] {
  const key = `${app.primary}|${app.secondary}|${app.accent}|${app.helmet}`;
  const cached = spriteAtlasCache.get(key);
  if (cached) return cached;

  const angles: HTMLCanvasElement[] = new Array(SPRITE_ANGLES);
  for (let a = 0; a < SPRITE_ANGLES; a++) {
    const worldAngle = (a / SPRITE_ANGLES) * Math.PI * 2;
    angles[a] = renderF1IsoSprite(app, worldAngle);
  }
  spriteAtlasCache.set(key, angles);
  return angles;
}

interface SimCarState {
  driverName: string;
  code: string;
  isPlayer: boolean;
  primary: string;
  secondary: string;
  accent: string;
  helmet: string;
  t: number;
  laneOffset: number;
  laneVel: number;
  worldX: number;
  worldY: number;
  heading: number;
  rank: number;
  lap: number;
  dnf: boolean;
  inPit: boolean;
}

export const IsometricRaceCanvas = React.memo(
  React.forwardRef<IsometricRaceCanvasHandle, IsometricRaceCanvasProps>(function IsometricRaceCanvas(
    {
      svgPath,
      isRacing,
      racePositions,
      teams,
      currentLap = 1,
      totalLaps = 5,
      initialLapProgress,
      liveWeather = 'Seco',
      trackFlagState = 'green',
      driverHelmetColor = '#fde047',
      ersBoostActiveThisLap = false,
      category = 'f1',
      cameraTarget = 'player',
      fullscreenMode = false,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const minimapCarsGroupRef = useRef<SVGGElement | null>(null);

    const playerDriverName = useMemo(() => {
      const p = racePositions.find((c) => c.isPlayer);
      return p ? p.driverName : racePositions[0]?.driverName || '';
    }, [racePositions]);

    const [focusedDriverName, setFocusedDriverName] = useState<string>(playerDriverName);
    const [zoomIdx, setZoomIdx] = useState<number>(1); // Default MÉDIO (1.18) like reference HTML
    const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(true);
    const focusedDriverRef = useRef<string>(focusedDriverName);
    focusedDriverRef.current = focusedDriverName;
    const zoomIdxRef = useRef<number>(zoomIdx);
    zoomIdxRef.current = zoomIdx;

    // Sync focused car when player changes or cameraTarget prop toggles between player/leader
    useEffect(() => {
      if (cameraTarget === 'leader') {
        const leader = racePositions.find((c) => c.pos === 1) || racePositions[0];
        if (leader) setFocusedDriverName(leader.driverName);
      } else if (playerDriverName) {
        setFocusedDriverName(playerDriverName);
      }
    }, [cameraTarget, playerDriverName]);

    const teamColorMap = useMemo(() => {
      const map = new Map<string, string>();
      for (let i = 0; i < teams.length; i++) {
        map.set(teams[i].id, teams[i].color);
      }
      return map;
    }, [teams]);
    const teamColorMapRef = useRef(teamColorMap);
    teamColorMapRef.current = teamColorMap;

    const trackData = useMemo(() => buildTrackDataFromSvg(svgPath), [svgPath]);
    const trackDataRef = useRef(trackData);
    trackDataRef.current = trackData;

    const propsRef = useRef({
      isRacing,
      racePositions,
      currentLap,
      totalLaps,
      liveWeather,
      trackFlagState,
      driverHelmetColor,
      ersBoostActiveThisLap,
      category,
    });
    propsRef.current = {
      isRacing,
      racePositions,
      currentLap,
      totalLaps,
      liveWeather,
      trackFlagState,
      driverHelmetColor,
      ersBoostActiveThisLap,
      category,
    };

    const carStatesMapRef = useRef<Map<string, SimCarState>>(new Map());
    const simMetaRef = useRef({
      camIsoX: 0,
      camIsoY: 0,
      camInitialized: false,
      lastFrameMs: 0,
      raceTime: 0,
      lastProgress: initialLapProgress,
    });

    // Reset camera when circuit changes
    useEffect(() => {
      simMetaRef.current.camInitialized = false;
      carStatesMapRef.current.clear();
    }, [svgPath]);

    const drawFrameRef = useRef<(lapProgress: number) => void>(() => {});

    drawFrameRef.current = (lapProgress: number) => {
      const meta = simMetaRef.current;
      meta.lastProgress = lapProgress;

      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const rawDt = meta.lastFrameMs > 0 ? (nowMs - meta.lastFrameMs) / 1000 : 0.016;
      meta.lastFrameMs = nowMs;
      const dt = Math.max(0.004, Math.min(0.05, rawDt));
      meta.raceTime += dt;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewW = canvas.clientWidth || 640;
      const viewH = canvas.clientHeight || 380;
      const targetW = Math.max(1, Math.floor(viewW * dpr));
      const targetH = Math.max(1, Math.floor(viewH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const { samples, totalTrackLength } = trackDataRef.current;
      const {
        racePositions: cars,
        currentLap: curLap,
        liveWeather: weather,
        trackFlagState: flagState,
        driverHelmetColor: playerHelmet,
      } = propsRef.current;
      const colorsMap = teamColorMapRef.current;

      // Smooth S-curve for overtake interpolation within the current lap
      const rawPhase = Math.max(0, Math.min(1, (lapProgress - 0.08) / 0.82));
      const smoothOvertakePhase = rawPhase * rawPhase * (3 - 2 * rawPhase);

      // Spacing between slots so cars pack closely and battle wheel-to-wheel like the HTML simulator
      const slotSpacing = flagState === 'sc' ? 0.0085 : 0.0125;
      const getPosOffset = (posOneBased: number, isDnf?: boolean, isInPit?: boolean) => {
        const zeroIdx = Math.max(0, posOneBased - 1);
        let offset = zeroIdx * slotSpacing;
        if (isInPit) offset += 0.024;
        if (isDnf) offset += 0.055;
        return Math.min(0.75, offset);
      };

      const statesMap = carStatesMapRef.current;
      const activeList: SimCarState[] = [];

      // 1. First pass: compute each car's spline position t and instantaneous rank
      const preCars = cars.map((car, idx) => {
        const prevPos = car.prevPos || car.pos;
        const targetPos = car.pos;
        const startOff = getPosOffset(prevPos, false, false);
        const endOff = getPosOffset(targetPos, car.dnf, car.inPit);
        const currentOffset = startOff + (endOff - startOff) * smoothOvertakePhase;
        const t = (((lapProgress - currentOffset) % 1) + 1) % 1;
        return { car, idx, currentOffset, t };
      });

      // Instantaneous live rank order
      const sortedByOffset = [...preCars].sort((a, b) => {
        if (Boolean(a.car.dnf) !== Boolean(b.car.dnf)) return a.car.dnf ? 1 : -1;
        return a.currentOffset - b.currentOffset;
      });
      const rankMap = new Map<string, number>();
      sortedByOffset.forEach((item, rIdx) => {
        rankMap.set(item.car.driverName, rIdx + 1);
      });

      // 2. Second pass: spring-damper lateral physics, slipstream overtake lane choice & smooth heading
      for (let i = 0; i < preCars.length; i++) {
        const { car, t } = preCars[i];
        const sample = getSampleAtT(samples, t);
        const h = hashString(car.driverName);
        const primary = colorsMap.get(car.teamId) || (car.isPlayer ? '#ec4899' : '#2563eb');
        const secondary = getSecondaryLiveryColor(primary);
        const accent = TIRE_ACCENT_COLORS[car.tireCompound] || '#facc15';
        const helmet = car.isPlayer
          ? playerHelmet
          : RIVAL_HELMET_PALETTE[h % RIVAL_HELMET_PALETTE.length];

        let st = statesMap.get(car.driverName);
        if (!st) {
          const initLane = (car.pos % 2 === 0 ? -1 : 1) * 14 + ((h % 5) - 2);
          st = {
            driverName: car.driverName,
            code: getDriverCode(car.driverName),
            isPlayer: car.isPlayer,
            primary,
            secondary,
            accent,
            helmet,
            t,
            laneOffset: initLane,
            laneVel: 0,
            worldX: sample.x + sample.nx * initLane,
            worldY: sample.y + sample.ny * initLane,
            heading: Math.atan2(sample.ty, sample.tx),
            rank: rankMap.get(car.driverName) ?? car.pos,
            lap: curLap,
            dnf: Boolean(car.dnf),
            inPit: Boolean(car.inPit),
          };
          statesMap.set(car.driverName, st);
        }

        st.primary = primary;
        st.secondary = secondary;
        st.accent = accent;
        st.helmet = helmet;
        st.isPlayer = car.isPlayer;
        st.t = t;
        st.rank = rankMap.get(car.driverName) ?? car.pos;
        st.lap = curLap;
        st.dnf = Boolean(car.dnf);
        st.inPit = Boolean(car.inPit);

        // Ideal corner apex racing line + staggered lane bias
        const idealApex = sample.turnSign * 22 * Math.min(1, sample.curvature * 45);
        const baseBias = (h % 2 === 0 ? -1 : 1) * (5 + (h % 9));
        let desiredLane = idealApex + baseBias * 0.45;

        if (car.inPit) {
          desiredLane = 32;
        } else if (car.dnf) {
          desiredLane = (h % 2 === 0 ? -1 : 1) * 38;
        } else {
          // Traffic & side-by-side overtake detection (exact spring-damper logic from HTML simulator)
          const isOvertakingLap = (car.prevPos || car.pos) > car.pos;
          if (isOvertakingLap && rawPhase > 0.06 && rawPhase < 0.94) {
            desiredLane += (h % 2 === 0 ? -1 : 1) * 18 * Math.sin(rawPhase * Math.PI);
          }

          for (let j = 0; j < preCars.length; j++) {
            if (i === j) continue;
            const otherCar = preCars[j];
            if (otherCar.car.dnf) continue;
            const otherSt = statesMap.get(otherCar.car.driverName);
            const otherLane = otherSt ? otherSt.laneOffset : 0;

            let deltaT = otherCar.t - t;
            if (deltaT < -0.5) deltaT += 1;
            if (deltaT > 0.5) deltaT -= 1;

            const distAhead = deltaT * totalTrackLength;
            const latDiff = Math.abs(otherLane - st.laneOffset);

            if (distAhead > 0 && distAhead < 55 && latDiff < 14) {
              const overtakeDir = otherLane > 0 ? -1 : 1;
              desiredLane = Math.max(-34, Math.min(34, otherLane + overtakeDir * 19));
            }

            if (Math.abs(distAhead) < 22 && latDiff < 12.5) {
              const push = (st.laneOffset >= otherLane ? 1 : -1) * (12.5 - latDiff) * 0.5;
              desiredLane = Math.max(-35, Math.min(35, desiredLane + push));
            }
          }
        }

        // Second-order spring-damper lateral dynamics
        const springK = 14.0;
        const dampingC = 7.2;
        const laneAccel = (desiredLane - st.laneOffset) * springK - st.laneVel * dampingC;
        st.laneVel += laneAccel * dt;
        st.laneOffset += st.laneVel * dt;
        st.laneOffset = Math.max(-36, Math.min(36, st.laneOffset));

        const targetX = sample.x + sample.nx * st.laneOffset;
        const targetY = sample.y + sample.ny * st.laneOffset;

        const moveDx = targetX - st.worldX;
        const moveDy = targetY - st.worldY;
        const moveDist = Math.hypot(moveDx, moveDy);

        if (moveDist > 0.25 && moveDist < 180) {
          const desiredHeading = Math.atan2(moveDy, moveDx);
          let angleDiff = desiredHeading - st.heading;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          st.heading += angleDiff * (1 - Math.exp(-14 * dt));
        } else {
          // Align smoothly with track tangent
          const tangentHeading = Math.atan2(sample.ty, sample.tx);
          let angleDiff = tangentHeading - st.heading;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          st.heading += angleDiff * (1 - Math.exp(-14 * dt));
        }

        st.worldX = targetX;
        st.worldY = targetY;
        activeList.push(st);
      }

      // 3. Smooth Isometric Camera Tracking on Focused Car
      const focusName = focusedDriverRef.current;
      const targetCar =
        activeList.find((c) => c.driverName === focusName) ||
        activeList.find((c) => c.isPlayer) ||
        activeList[0];

      if (targetCar) {
        const targetIso = worldToIso(targetCar.worldX, targetCar.worldY, 0);
        if (!meta.camInitialized) {
          meta.camIsoX = targetIso.x;
          meta.camIsoY = targetIso.y;
          meta.camInitialized = true;
        } else {
          const jumpDist = Math.hypot(targetIso.x - meta.camIsoX, targetIso.y - meta.camIsoY);
          const camLerp = jumpDist > 420 ? 1 : 1 - Math.exp(-6.5 * dt);
          meta.camIsoX += (targetIso.x - meta.camIsoX) * camLerp;
          meta.camIsoY += (targetIso.y - meta.camIsoY) * camLerp;
        }
      }

      const zoom = ZOOM_PRESETS[zoomIdxRef.current] || 1.18;
      const cx = viewW * 0.5;
      const cy = viewH * 0.5;
      const isWet = weather === 'Chuva' || weather === 'Chuva Leve' || weather === 'Chuva Pesada';

      // ============================================================================
      // 1. DRAW GRASS PATTERN (QUADRICULADO ISOMÉTRICO FIEL AO HTML)
      // ============================================================================
      ctx.fillStyle = isWet ? '#4d7c36' : '#629b45';
      ctx.fillRect(0, 0, viewW, viewH);

      const tileSize = 140;
      const startWX =
        Math.floor(((meta.camIsoX / ISO_COS + meta.camIsoY / ISO_SIN) * 0.5) / tileSize) * tileSize -
        tileSize * 10;
      const startWY =
        Math.floor(((meta.camIsoY / ISO_SIN - meta.camIsoX / ISO_COS) * 0.5) / tileSize) * tileSize -
        tileSize * 10;

      ctx.fillStyle = isWet ? '#446f30' : '#588f3d';
      for (let gx = startWX; gx < startWX + tileSize * 20; gx += tileSize) {
        for (let gy = startWY; gy < startWY + tileSize * 20; gy += tileSize) {
          if ((Math.round(gx / tileSize) + Math.round(gy / tileSize)) % 2 === 0) {
            const p1 = worldToIso(gx, gy);
            const p2 = worldToIso(gx + tileSize, gy);
            const p3 = worldToIso(gx + tileSize, gy + tileSize);
            const p4 = worldToIso(gx, gy + tileSize);

            ctx.beginPath();
            ctx.moveTo(cx + (p1.x - meta.camIsoX) * zoom, cy + (p1.y - meta.camIsoY) * zoom);
            ctx.lineTo(cx + (p2.x - meta.camIsoX) * zoom, cy + (p2.y - meta.camIsoY) * zoom);
            ctx.lineTo(cx + (p3.x - meta.camIsoX) * zoom, cy + (p3.y - meta.camIsoY) * zoom);
            ctx.lineTo(cx + (p4.x - meta.camIsoX) * zoom, cy + (p4.y - meta.camIsoY) * zoom);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // ============================================================================
      // 2. DRAW TRACK (BRITA, BORDA EXTERNA, ASFALTO, ZEBRAS E LARGADA FIEL AO HTML)
      // ============================================================================
      function toScreen(wx: number, wy: number, wz = 0) {
        const iso = worldToIso(wx, wy, wz);
        return {
          x: cx + (iso.x - meta.camIsoX) * zoom,
          y: cy + (iso.y - meta.camIsoY) * zoom,
        };
      }

      // 2.1 Áreas de escape em brita/areia nas curvas de alta curvatura
      for (let i = 0; i < NUM_SPLINE_SAMPLES; i += 4) {
        const s = samples[i];
        if (s.curvature > 0.0085) {
          const side = -s.turnSign;
          const sandPos = toScreen(
            s.x + s.nx * side * (TRACK_HALF_WIDTH + 22),
            s.y + s.ny * side * (TRACK_HALF_WIDTH + 22)
          );
          ctx.beginPath();
          ctx.arc(sandPos.x, sandPos.y, 26 * zoom, 0, Math.PI * 2);
          ctx.fillStyle = isWet ? '#b8a479' : '#d6c192';
          ctx.fill();
        }
      }

      // 2.2 Borda externa e asfalto principal
      const leftEdge: { x: number; y: number }[] = [];
      const rightEdge: { x: number; y: number }[] = [];
      const outerGrassBorderL: { x: number; y: number }[] = [];
      const outerGrassBorderR: { x: number; y: number }[] = [];

      for (let i = 0; i < NUM_SPLINE_SAMPLES; i += 3) {
        const s = samples[i];
        leftEdge.push(toScreen(s.x + s.nx * TRACK_HALF_WIDTH, s.y + s.ny * TRACK_HALF_WIDTH));
        rightEdge.push(toScreen(s.x - s.nx * TRACK_HALF_WIDTH, s.y - s.ny * TRACK_HALF_WIDTH));
        outerGrassBorderL.push(
          toScreen(s.x + s.nx * (TRACK_HALF_WIDTH + 6), s.y + s.ny * (TRACK_HALF_WIDTH + 6))
        );
        outerGrassBorderR.push(
          toScreen(s.x - s.nx * (TRACK_HALF_WIDTH + 6), s.y - s.ny * (TRACK_HALF_WIDTH + 6))
        );
      }

      function drawClosedStrip(
        outerPts: { x: number; y: number }[],
        innerPts: { x: number; y: number }[],
        fillStyle: string
      ) {
        if (!ctx) return;
        ctx.beginPath();
        outerPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        for (let idx = innerPts.length - 1; idx >= 0; idx--) {
          const p = innerPts[idx];
          if (idx === innerPts.length - 1) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();
      }

      // Faixa externa clara (run-off border)
      drawClosedStrip(outerGrassBorderL, outerGrassBorderR, '#e2e8f0');
      // Asfalto principal
      drawClosedStrip(leftEdge, rightEdge, isWet ? '#3b4758' : '#475569');

      // 2.3 Zebras (kerbs) vermelho e branco nas curvas
      for (let i = 0; i < NUM_SPLINE_SAMPLES; i += 4) {
        const s1 = samples[i];
        const s2 = samples[(i + 4) % NUM_SPLINE_SAMPLES];
        if (s1.curvature > 0.0055) {
          const isRed = Math.floor(i / 4) % 2 === 0;
          const kerbColor = isRed ? '#ef4444' : '#f8fafc';

          [-1, 1].forEach((side) => {
            const p1 = toScreen(
              s1.x + s1.nx * side * TRACK_HALF_WIDTH,
              s1.y + s1.ny * side * TRACK_HALF_WIDTH
            );
            const p2 = toScreen(
              s2.x + s2.nx * side * TRACK_HALF_WIDTH,
              s2.y + s2.ny * side * TRACK_HALF_WIDTH
            );
            const p3 = toScreen(
              s2.x + s2.nx * side * (TRACK_HALF_WIDTH + 5),
              s2.y + s2.ny * side * (TRACK_HALF_WIDTH + 5)
            );
            const p4 = toScreen(
              s1.x + s1.nx * side * (TRACK_HALF_WIDTH + 5),
              s1.y + s1.ny * side * (TRACK_HALF_WIDTH + 5)
            );

            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineTo(p3.x, p3.y);
            ctx.lineTo(p4.x, p4.y);
            ctx.closePath();
            ctx.fillStyle = kerbColor;
            ctx.fill();
          });
        }
      }

      // 2.4 Linha de largada/chegada quadriculada
      const startSample = samples[0];
      if (startSample) {
        const fL = toScreen(
          startSample.x + startSample.nx * TRACK_HALF_WIDTH,
          startSample.y + startSample.ny * TRACK_HALF_WIDTH
        );
        const fR = toScreen(
          startSample.x - startSample.nx * TRACK_HALF_WIDTH,
          startSample.y - startSample.ny * TRACK_HALF_WIDTH
        );
        ctx.beginPath();
        ctx.moveTo(fL.x, fL.y);
        ctx.lineTo(fR.x, fR.y);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4 * zoom;
        ctx.setLineDash([6 * zoom, 6 * zoom]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // ============================================================================
      // 3. DRAW CARS (240-ANGLE PRE-RENDERED 3D ISOMETRIC SPRITES + YELLOW MARKER)
      // ============================================================================
      const renderList = activeList
        .map((car) => {
          const iso = worldToIso(car.worldX, car.worldY, 0);
          return {
            car,
            screenX: cx + (iso.x - meta.camIsoX) * zoom,
            screenY: cy + (iso.y - meta.camIsoY) * zoom,
          };
        })
        .sort((a, b) => a.screenY - b.screenY);

      for (let i = 0; i < renderList.length; i++) {
        const { car, screenX, screenY } = renderList[i];
        const normAngle = ((car.heading % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const spriteIdx = Math.round((normAngle / (Math.PI * 2)) * SPRITE_ANGLES) % SPRITE_ANGLES;
        const atlas = getSpriteAtlasForAppearance({
          primary: car.primary,
          secondary: car.secondary,
          accent: car.accent,
          helmet: car.helmet,
        });
        const sprite = atlas[spriteIdx];

        const drawW = sprite.width * zoom;
        const drawH = sprite.height * zoom;
        if (car.dnf) ctx.globalAlpha = 0.5;
        ctx.drawImage(sprite, screenX - drawW * 0.5, screenY - drawH * 0.5, drawW, drawH);
        if (car.dnf) ctx.globalAlpha = 1;

        // Marcador amarelo flutuante sobre o carro selecionado (exatamente como no HTML)
        const isFocused = targetCar && car.driverName === targetCar.driverName;
        if (isFocused) {
          const bob = Math.sin(meta.raceTime * 6) * 2.5;
          const markerY = screenY - 19 * zoom + bob;
          ctx.beginPath();
          ctx.moveTo(screenX, markerY + 5 * zoom);
          ctx.lineTo(screenX - 4.5 * zoom, markerY - 2 * zoom);
          ctx.lineTo(screenX + 4.5 * zoom, markerY - 2 * zoom);
          ctx.closePath();
          ctx.fillStyle = '#facc15';
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // Chuva sutil se a pista estiver molhada
      if (isWet) {
        ctx.save();
        ctx.strokeStyle = 'rgba(203, 229, 255, 0.32)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i < 48; i++) {
          const rx = ((i * 173 + nowMs * 0.14) % (viewW + 80)) - 40;
          const ry = ((i * 119 + nowMs * 0.42) % (viewH + 60)) - 30;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 6, ry + 15);
        }
        ctx.stroke();
        ctx.restore();
      }

      // ============================================================================
      // 4. IMPERATIVE UPDATE OF SVG MINIMAP DOTS (ZERO REACT RE-RENDERS AT 60FPS)
      // ============================================================================
      const mmGroup = minimapCarsGroupRef.current;
      if (mmGroup) {
        while (mmGroup.childNodes.length < activeList.length) {
          const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          circle.setAttribute('stroke-width', '1.4');
          mmGroup.appendChild(circle);
        }
        while (mmGroup.childNodes.length > activeList.length) {
          if (mmGroup.lastChild) mmGroup.removeChild(mmGroup.lastChild);
        }
        for (let i = 0; i < activeList.length; i++) {
          const car = activeList[i];
          const dot = mmGroup.childNodes[i] as SVGCircleElement;
          const isFocused = targetCar && car.driverName === targetCar.driverName;
          dot.setAttribute('cx', (car.worldX * 0.19).toFixed(1));
          dot.setAttribute('cy', (car.worldY * 0.19).toFixed(1));
          dot.setAttribute('r', isFocused ? '5.8' : '3.8');
          dot.setAttribute('fill', car.primary);
          dot.setAttribute('stroke', isFocused ? '#facc15' : '#ffffff');
        }
      }
    };

    useImperativeHandle(
      ref,
      () => ({
        renderProgress: (nextProgress: number) => {
          drawFrameRef.current(nextProgress);
        },
      }),
      []
    );

    // Redraw whenever props or focus/zoom change
    useEffect(() => {
      drawFrameRef.current(simMetaRef.current.lastProgress);
    }, [
      svgPath,
      racePositions,
      teams,
      currentLap,
      totalLaps,
      liveWeather,
      trackFlagState,
      driverHelmetColor,
      ersBoostActiveThisLap,
      category,
      focusedDriverName,
      zoomIdx,
      isRacing,
    ]);

    useEffect(() => {
      const container = containerRef.current;
      if (!container || typeof ResizeObserver === 'undefined') return;
      const obs = new ResizeObserver(() => {
        drawFrameRef.current(simMetaRef.current.lastProgress);
      });
      obs.observe(container);
      return () => obs.disconnect();
    }, []);

    // Clique direto no canvas para selecionar e focar o carro mais próximo (igual ao HTML)
    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const viewW = canvas.clientWidth || 640;
      const viewH = canvas.clientHeight || 380;
      const zoom = ZOOM_PRESETS[zoomIdxRef.current] || 1.18;
      const meta = simMetaRef.current;

      let closestName = '';
      let closestDist = 38;

      carStatesMapRef.current.forEach((car) => {
        const iso = worldToIso(car.worldX, car.worldY, 0);
        const sx = viewW * 0.5 + (iso.x - meta.camIsoX) * zoom;
        const sy = viewH * 0.5 + (iso.y - meta.camIsoY) * zoom;
        const d = Math.hypot(clickX - sx, clickY - sy);
        if (d < closestDist) {
          closestDist = d;
          closestName = car.driverName;
        }
      });

      if (closestName) {
        setFocusedDriverName(closestName);
      }
    };

    const sortedLeaderboard = useMemo(() => {
      return [...racePositions].sort((a, b) => a.pos - b.pos);
    }, [racePositions]);

    return (
      <div
        ref={containerRef}
        className={`w-full h-full relative overflow-hidden bg-[#629b45] select-none ${
          fullscreenMode ? '' : 'min-h-[280px] sm:min-h-[340px] rounded-xl border border-white/15'
        }`}
      >
        {/* Canvas Isométrico 2.5D de Alta Definição */}
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="w-full h-full block cursor-pointer"
          aria-label="Simulador de corrida isométrico 2.5D ao vivo"
        />

        {/* Botão de Zoom e Foco no Canto Superior Esquerdo */}
        <div className="absolute left-3 top-3 sm:left-4 sm:top-4 z-20 flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setZoomIdx((prev) => (prev + 1) % ZOOM_PRESETS.length)}
            className="px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-white transition cursor-pointer"
            style={{
              background: 'rgba(24, 28, 34, 0.90)',
              backdropFilter: 'blur(8px)',
              border: '1.5px solid rgba(255, 255, 255, 0.14)',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.30)',
            }}
          >
            ZOOM: <span className="text-amber-300">{ZOOM_LABELS[zoomIdx]}</span>
          </button>
          {focusedDriverName !== playerDriverName && playerDriverName && (
            <button
              type="button"
              onClick={() => setFocusedDriverName(playerDriverName)}
              className="px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-black bg-amber-400 hover:bg-amber-300 transition cursor-pointer shadow-lg"
            >
              FOCAR VOCÊ
            </button>
          )}
        </div>

        {/* HUD Superior Direito: Minimapa Vetorial do Circuito (Fiel ao HTML) */}
        <div
          className="pointer-events-none absolute right-3 top-3 sm:right-4 sm:top-4 z-20 rounded-xl p-2 flex flex-col items-center shrink-0"
          style={{
            background: 'rgba(24, 28, 34, 0.90)',
            backdropFilter: 'blur(8px)',
            border: '1.5px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.30)',
          }}
        >
          <svg
            viewBox="-125 -125 250 250"
            className="w-20 h-20 sm:w-28 sm:h-28 overflow-visible"
          >
            <path
              d={trackData.minimapPathStr}
              fill="none"
              stroke="#0f172a"
              strokeWidth="18"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={trackData.minimapPathStr}
              fill="none"
              stroke="#94a3b8"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line
              x1={trackData.finishLine.x1}
              y1={trackData.finishLine.y1}
              x2={trackData.finishLine.x2}
              y2={trackData.finishLine.y2}
              stroke="#ffffff"
              strokeWidth="4"
            />
            <g ref={minimapCarsGroupRef} />
          </svg>
          <span className="text-[9px] font-bold tracking-widest text-slate-400 uppercase mt-0.5">
            V.{Math.min(currentLap, totalLaps)}/{totalLaps} · AO VIVO
          </span>
        </div>

        {/* Aba de Classificação Retrátil (Canto Esquerdo, Acima do Menu Inferior) */}
        <div
          className={`pointer-events-auto absolute left-3 sm:left-4 ${
            fullscreenMode ? 'bottom-20 sm:bottom-24' : 'bottom-3'
          } z-20 w-48 sm:w-56 rounded-xl text-white transition-all duration-200 overflow-hidden`}
          style={{
            background: 'rgba(24, 28, 34, 0.90)',
            backdropFilter: 'blur(8px)',
            border: '1.5px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.30)',
          }}
        >
          <button
            type="button"
            onClick={() => setIsLeaderboardOpen((prev) => !prev)}
            className="w-full flex items-center justify-between px-2.5 py-2 hover:bg-white/5 transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="text-[10px] font-extrabold tracking-wider text-slate-200 uppercase">
                CLASSIFICAÇÃO (20)
              </span>
            </div>
            <div className="flex items-center gap-1 text-[9px] text-amber-300 font-bold">
              <span>{isLeaderboardOpen ? 'OCULTAR' : 'ABRIR'}</span>
              {isLeaderboardOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </div>
          </button>

          {isLeaderboardOpen && (
            <div className="px-2 pb-2 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between px-1 pb-1 text-[8px] font-mono text-slate-400 uppercase">
                <span>Piloto / Pneu</span>
                <span className="text-amber-300 font-bold">Clique p/ focar</span>
              </div>
              <div className="max-h-36 sm:max-h-48 overflow-y-auto custom-scrollbar flex flex-col gap-0.5 text-xs">
                {sortedLeaderboard.map((car) => {
                  const isFocused = car.driverName === focusedDriverName;
                  const teamColor =
                    teamColorMap.get(car.teamId) || (car.isPlayer ? '#ec4899' : '#38bdf8');
                  const code = getDriverCode(car.driverName);
                  const tireDotColor = TIRE_ACCENT_COLORS[car.tireCompound] || '#facc15';
                  return (
                    <button
                      key={car.driverName}
                      type="button"
                      onClick={() => setFocusedDriverName(car.driverName)}
                      className={`w-full flex items-center justify-between px-2 py-1 rounded-lg transition text-left cursor-pointer ${
                        isFocused
                          ? 'bg-amber-400/25 border border-amber-400/60'
                          : 'hover:bg-white/10 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-4 text-[10px] font-extrabold tabular-nums ${
                            car.pos <= 3 ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          {car.pos}
                        </span>
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: teamColor }}
                        />
                        <span
                          className={`font-bold text-[11px] truncate ${
                            car.isPlayer
                              ? 'text-[#e6ff55]'
                              : isFocused
                              ? 'text-white'
                              : 'text-slate-200'
                          }`}
                        >
                          {code}
                          {car.isPlayer ? ' ★' : ''}
                        </span>
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ background: tireDotColor }}
                          title={`Pneu ${car.tireCompound}`}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                        {car.dnf ? 'OUT' : car.pos === 1 ? `V${Math.min(currentLap, totalLaps)}` : car.gap}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  })
);
