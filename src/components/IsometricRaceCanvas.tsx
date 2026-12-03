import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Camera, ChevronDown, ChevronUp, Trophy } from 'lucide-react';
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
  trackId?: string;
  trackName?: string;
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
// 1. CONFIGURAÇÕES GERAIS E PROJEÇÃO ISOMÉTRICA 2.5D (30° PURO DO SIMULADOR)
// ============================================================================
const ISO_COS = 0.8660254;
const ISO_SIN = 0.5;
const NUM_SPLINE_SAMPLES = 1080;
const SPRITE_ANGLES = 240;
const SPRITE_SIZE = 128;
const CAR_RENDER_SCALE = 0.56;

const ZOOM_PRESETS = [0.85, 1.15, 1.48] as const;
const ZOOM_LABELS = ['AMPLO', 'MÉDIO', 'PERTO'] as const;

interface CategoryScaleConfig {
  trackHalfWidth: number;
  maxLaneOffset: number;
  carSafeLen: number;
  carSafeWid: number;
}

function getCategoryScaleConfig(category: MotorsportCategory): CategoryScaleConfig {
  if (category === 'kart') {
    return {
      trackHalfWidth: 37,
      maxLaneOffset: 29,
      carSafeLen: 21.0,
      carSafeWid: 12.2,
    };
  }
  if (category === 'f3') {
    return {
      trackHalfWidth: 45,
      maxLaneOffset: 36,
      carSafeLen: 24.5,
      carSafeWid: 13.0,
    };
  }
  if (category === 'f2') {
    return {
      trackHalfWidth: 46,
      maxLaneOffset: 37,
      carSafeLen: 26.0,
      carSafeWid: 13.6,
    };
  }
  return {
    trackHalfWidth: 48,
    maxLaneOffset: 39,
    carSafeLen: 28.0,
    carSafeWid: 14.4,
  };
}

function getTargetTrackLength(circuitKey: string, category: MotorsportCategory): number {
  if (category === 'kart') {
    const kartLengths: Record<string, number> = {
      lonato: 3650,
      zuera: 3900,
      kristianstad: 3750,
      genk: 3950,
      interlagos_kart: 4100,
    };
    return kartLengths[circuitKey] ?? 3850;
  }
  if (category === 'f3') {
    const f3Lengths: Record<string, number> = {
      monaco: 5000,
      interlagos: 5200,
      bahrain: 5350,
      silverstone: 5550,
      monza: 5500,
    };
    return f3Lengths[circuitKey] ?? 5250;
  }
  if (category === 'f2') {
    const f2Lengths: Record<string, number> = {
      monaco: 5200,
      canada: 5300,
      interlagos: 5400,
      bahrain: 5550,
      austin: 5600,
      monza: 5650,
      silverstone: 5700,
      spa: 5800,
    };
    return f2Lengths[circuitKey] ?? 5500;
  }
  const f1Lengths: Record<string, number> = {
    monaco: 5850,
    canada: 5950,
    interlagos: 6150,
    abudhabi: 6350,
    singapore: 6400,
    bahrain: 6400,
    austin: 6450,
    suzuka: 6650,
    monza: 6700,
    silverstone: 6800,
    spa: 7200,
  };
  return f1Lengths[circuitKey] ?? 6400;
}

type CircuitTheme = 'grass' | 'desert' | 'street';

function worldToIso(wx: number, wy: number, wz = 0) {
  return {
    x: (wx - wy) * ISO_COS,
    y: (wx + wy) * ISO_SIN - wz,
  };
}

function shadeColor(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + Math.round(2.55 * percent)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + Math.round(2.55 * percent)));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + Math.round(2.55 * percent)));
  return `rgb(${r}, ${g}, ${b})`;
}

const TIRE_RING_COLORS: Record<TireCompound, string> = {
  Macio: '#ef4444',
  Médio: '#eab308',
  Duro: '#f8fafc',
  'Chuva Leve': '#22c55e',
  'Chuva Pesada': '#3b82f6',
};

const RIVAL_HELMET_PALETTE = [
  '#1d4ed8',
  '#ef4444',
  '#bef264',
  '#f472b6',
  '#a855f7',
  '#38bdf8',
  '#f97316',
  '#dc2626',
  '#3b82f6',
  '#f43f5e',
  '#facc15',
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

function getTeamLiveryPalette(primary: string, teamId: string): { secondary: string; accent: string } {
  const id = teamId.toLowerCase();
  // F1 (10 teams)
  if (id.includes('redbull')) return { secondary: '#0b1120', accent: '#facc15' };
  if (id.includes('ferrari')) return { secondary: '#111827', accent: '#facc15' };
  if (id.includes('mclaren')) return { secondary: '#0f172a', accent: '#38bdf8' };
  if (id.includes('mercedes')) return { secondary: '#090d16', accent: '#2dd4bf' };
  if (id.includes('aston')) return { secondary: '#052e16', accent: '#bef264' };
  if (id.includes('alpine')) return { secondary: '#db2777', accent: '#38bdf8' };
  if (id.includes('vcarb')) return { secondary: '#f8fafc', accent: '#ef4444' };
  if (id.includes('williams')) return { secondary: '#0c1938', accent: '#38bdf8' };
  if (id.includes('haas')) return { secondary: '#111827', accent: '#ef4444' };
  if (id.includes('sauber')) return { secondary: '#090d16', accent: '#4ade80' };

  // F2 (10 teams)
  if (id === 'prema-f2') return { secondary: '#f8fafc', accent: '#16a34a' };
  if (id === 'art-f2') return { secondary: '#111827', accent: '#ef4444' };
  if (id === 'dams-f2') return { secondary: '#1e3a8a', accent: '#38bdf8' };
  if (id === 'mp-f2') return { secondary: '#1e293b', accent: '#fb923c' };
  if (id === 'campos-f2') return { secondary: '#111827', accent: '#dc2626' };
  if (id === 'invicta-f2') return { secondary: '#111827', accent: '#fde047' };
  if (id === 'hitech-f2') return { secondary: '#0f172a', accent: '#ef4444' };
  if (id === 'rodin-f2') return { secondary: '#090d16', accent: '#22d3ee' };
  if (id === 'trident-f2') return { secondary: '#1e3a8a', accent: '#facc15' };
  if (id === 'var-f2') return { secondary: '#111827', accent: '#fb923c' };

  // F3 (10 teams)
  if (id === 'prema-f3') return { secondary: '#f8fafc', accent: '#22c55e' };
  if (id === 'trident-f3') return { secondary: '#0f172a', accent: '#ef4444' };
  if (id === 'art-f3') return { secondary: '#1f2937', accent: '#dc2626' };
  if (id === 'campos-f3') return { secondary: '#1e293b', accent: '#ef4444' };
  if (id === 'hitech-f3') return { secondary: '#1e3a8a', accent: '#f8fafc' };
  if (id === 'mp-f3') return { secondary: '#0f172a', accent: '#fdba74' };
  if (id === 'var-f3') return { secondary: '#111827', accent: '#f97316' };
  if (id === 'rodin-f3') return { secondary: '#111827', accent: '#f43f5e' };
  if (id === 'aix-f3') return { secondary: '#111827', accent: '#a3e635' };
  if (id === 'jenzer-f3') return { secondary: '#eff6ff', accent: '#ef4444' };

  // Kart (10 teams)
  if (id.includes('tonykart')) return { secondary: '#f8fafc', accent: '#dc2626' };
  if (id.includes('birel')) return { secondary: '#f8fafc', accent: '#111827' };
  if (id.includes('crg')) return { secondary: '#111827', accent: '#f97316' };
  if (id.includes('kosmic')) return { secondary: '#ec4899', accent: '#f8fafc' };
  if (id.includes('kartrepublic')) return { secondary: '#111827', accent: '#ef4444' };
  if (id.includes('parolin')) return { secondary: '#f8fafc', accent: '#16a34a' };
  if (id.includes('exprit')) return { secondary: '#f97316', accent: '#f8fafc' };
  if (id.includes('sodi')) return { secondary: '#0f172a', accent: '#3b82f6' };
  if (id.includes('intrepid')) return { secondary: '#111827', accent: '#facc15' };
  if (id.includes('maranello')) return { secondary: '#facc15', accent: '#111827' };

  const hex = primary.replace('#', '');
  if (hex.length !== 6) return { secondary: '#111827', accent: '#facc15' };
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return {
    secondary: lum < 0.25 ? '#e2e8f0' : '#111827',
    accent: lum > 0.65 ? '#0f172a' : '#facc15',
  };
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

function formatRaceClock(sec: number): string {
  if (!isFinite(sec) || sec <= 0) return '0:00.0';
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

function signedTrackDelta(tFrom: number, tTo: number): number {
  let d = (tTo - tFrom) % 1;
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
}

function parseGapToSeconds(gapStr?: string): number | null {
  if (!gapStr) return null;
  const upper = gapStr.trim().toUpperCase();
  if (upper === 'LÍDER' || upper === 'LIDER') return 0;
  const match = upper.match(/\+?(\d+(?:\.\d+)?)S/);
  if (!match) return null;
  const parsed = parseFloat(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

function getDefaultReferenceLapSeconds(category: MotorsportCategory): number {
  if (category === 'kart') return 52.0;
  if (category === 'f3') return 92.0;
  if (category === 'f2') return 85.0;
  return 78.0;
}

// ============================================================================
// 2. TRAÇADOS SOB MEDIDA PARA TODOS OS 16 CIRCUITOS DO JOGO
// ============================================================================
const CIRCUIT_WAYPOINTS: Record<string, { x: number; y: number }[]> = {
  // KART (5 CIRCUITOS)
  lonato: [
    { x: -340, y: 270 },
    { x: 20, y: 275 },
    { x: 370, y: 265 },
    { x: 520, y: 170 },
    { x: 430, y: 55 },
    { x: 110, y: 40 },
    { x: 40, y: -60 },
    { x: 260, y: -95 },
    { x: 480, y: -120 },
    { x: 510, y: -235 },
    { x: 260, y: -265 },
    { x: -240, y: -245 },
    { x: -450, y: -155 },
    { x: -370, y: -35 },
    { x: -130, y: 25 },
    { x: -165, y: 130 },
    { x: -430, y: 115 },
    { x: -510, y: 215 },
  ],
  campina: [
    { x: -380, y: 280 },
    { x: 40, y: 285 },
    { x: 410, y: 275 },
    { x: 550, y: 165 },
    { x: 460, y: 40 },
    { x: 220, y: -10 },
    { x: 195, y: -115 },
    { x: 410, y: -145 },
    { x: 495, y: -240 },
    { x: 250, y: -275 },
    { x: -110, y: -255 },
    { x: -210, y: -110 },
    { x: -370, y: -95 },
    { x: -510, y: -20 },
    { x: -520, y: 175 },
  ],
  genk: [
    { x: -430, y: 260 },
    { x: 30, y: 265 },
    { x: 470, y: 255 },
    { x: 580, y: 140 },
    { x: 440, y: 45 },
    { x: -50, y: 5 },
    { x: -175, y: -75 },
    { x: -50, y: -145 },
    { x: 410, y: -165 },
    { x: 540, y: -245 },
    { x: 310, y: -280 },
    { x: -360, y: -260 },
    { x: -540, y: -140 },
    { x: -460, y: 40 },
    { x: -510, y: 185 },
  ],
  lemans: [
    { x: -390, y: 250 },
    { x: 30, y: 265 },
    { x: 410, y: 270 },
    { x: 540, y: 110 },
    { x: 370, y: 15 },
    { x: 180, y: -25 },
    { x: 310, y: -165 },
    { x: 220, y: -265 },
    { x: -210, y: -270 },
    { x: -430, y: -170 },
    { x: -360, y: -10 },
    { x: -155, y: 75 },
    { x: -440, y: 135 },
    { x: -510, y: 210 },
  ],
  portimao: [
    { x: -420, y: 280 },
    { x: 30, y: 285 },
    { x: 450, y: 275 },
    { x: 560, y: 95 },
    { x: 450, y: -60 },
    { x: 250, y: -170 },
    { x: 65, y: -35 },
    { x: -120, y: -225 },
    { x: -390, y: -210 },
    { x: -510, y: -30 },
    { x: -515, y: 190 },
  ],

  // F3 / F2 / F1 CIRCUITOS INTERNACIONAIS
  bahrain: [
    { x: -410, y: 290 },
    { x: 20, y: 295 },
    { x: 440, y: 285 },
    { x: 540, y: 165 },
    { x: 420, y: -80 },
    { x: 335, y: -265 },
    { x: 155, y: -240 },
    { x: 85, y: -115 },
    { x: 185, y: 35 },
    { x: 75, y: 130 },
    { x: -55, y: 90 },
    { x: -145, y: -185 },
    { x: -340, y: -260 },
    { x: -450, y: -135 },
    { x: -335, y: 85 },
    { x: -510, y: 190 },
  ],
  imola: [
    { x: -430, y: 195 },
    { x: -40, y: 215 },
    { x: 325, y: 165 },
    { x: 540, y: 75 },
    { x: 565, y: -55 },
    { x: 415, y: -165 },
    { x: 225, y: -235 },
    { x: 95, y: -135 },
    { x: -75, y: -230 },
    { x: -335, y: -185 },
    { x: -520, y: -55 },
    { x: -535, y: 115 },
  ],
  monaco: [
    { x: -360, y: 240 },
    { x: 45, y: 285 },
    { x: 385, y: 140 },
    { x: 545, y: -45 },
    { x: 455, y: -215 },
    { x: 285, y: -240 },
    { x: 155, y: -105 },
    { x: -75, y: -125 },
    { x: -215, y: -240 },
    { x: -420, y: -155 },
    { x: -315, y: 35 },
    { x: -485, y: 145 },
  ],
  redbullring: [
    { x: -375, y: 270 },
    { x: 45, y: 260 },
    { x: 445, y: 245 },
    { x: 560, y: 10 },
    { x: 380, y: -155 },
    { x: 95, y: -275 },
    { x: -45, y: -115 },
    { x: 120, y: 5 },
    { x: -115, y: 95 },
    { x: -380, y: -165 },
    { x: -510, y: -55 },
    { x: -495, y: 165 },
  ],
  silverstone: [
    { x: -330, y: 265 },
    { x: 15, y: 280 },
    { x: 315, y: 275 },
    { x: 540, y: 145 },
    { x: 495, y: -15 },
    { x: 285, y: -95 },
    { x: 410, y: -225 },
    { x: 215, y: -280 },
    { x: 25, y: -265 },
    { x: -115, y: -165 },
    { x: -305, y: -235 },
    { x: -495, y: -115 },
    { x: -365, y: 45 },
    { x: -465, y: 175 },
  ],
  monza: [
    { x: -435, y: 275 },
    { x: 45, y: 280 },
    { x: 485, y: 275 },
    { x: 585, y: 155 },
    { x: 465, y: 45 },
    { x: 85, y: 20 },
    { x: 5, y: -215 },
    { x: -185, y: -265 },
    { x: -365, y: -245 },
    { x: -415, y: -45 },
    { x: -525, y: 145 },
  ],
  jeddah: [
    { x: -440, y: 265 },
    { x: 40, y: 235 },
    { x: 490, y: 205 },
    { x: 585, y: 80 },
    { x: 415, y: 25 },
    { x: 120, y: 10 },
    { x: -50, y: -125 },
    { x: -380, y: -175 },
    { x: -535, y: -45 },
    { x: -245, y: 75 },
    { x: -520, y: 185 },
  ],
  spa: [
    { x: -420, y: 195 },
    { x: -120, y: 285 },
    { x: 265, y: 215 },
    { x: 485, y: 145 },
    { x: 565, y: -55 },
    { x: 345, y: -245 },
    { x: 165, y: -265 },
    { x: 5, y: -135 },
    { x: 115, y: 5 },
    { x: -175, y: 35 },
    { x: -360, y: -215 },
    { x: -525, y: -45 },
  ],
  abudhabi: [
    { x: -420, y: 260 },
    { x: 15, y: 265 },
    { x: 395, y: 260 },
    { x: 545, y: 145 },
    { x: 485, y: 15 },
    { x: 175, y: -5 },
    { x: 165, y: -225 },
    { x: 35, y: -275 },
    { x: -155, y: -255 },
    { x: -165, y: 45 },
    { x: -455, y: 55 },
    { x: -520, y: 165 },
  ],
  canada: [
    { x: -465, y: 195 },
    { x: 25, y: 230 },
    { x: 465, y: 250 },
    { x: 585, y: 90 },
    { x: 385, y: 25 },
    { x: 145, y: 5 },
    { x: -125, y: -135 },
    { x: -435, y: -145 },
    { x: -545, y: 20 },
  ],
  interlagos: [
    { x: -340, y: 250 },
    { x: 60, y: 250 },
    { x: 430, y: 250 },
    { x: 610, y: 150 },
    { x: 630, y: -40 },
    { x: 480, y: -180 },
    { x: 290, y: -150 },
    { x: 210, y: -290 },
    { x: 30, y: -410 },
    { x: -240, y: -390 },
    { x: -450, y: -270 },
    { x: -370, y: -100 },
    { x: -530, y: 20 },
    { x: -520, y: 180 },
  ],
};

function resolveCircuitKey(trackId?: string, trackName?: string): string {
  const id = (trackId || '').toLowerCase();
  if (id.includes('lonato')) return 'lonato';
  if (id.includes('campina')) return 'campina';
  if (id.includes('genk')) return 'genk';
  if (id.includes('lemans')) return 'lemans';
  if (id.includes('portimao')) return 'portimao';
  if (id.includes('bahrain')) return 'bahrain';
  if (id.includes('imola')) return 'imola';
  if (id.includes('monaco')) return 'monaco';
  if (id.includes('redbullring') || id.includes('austria')) return 'redbullring';
  if (id.includes('silverstone')) return 'silverstone';
  if (id.includes('monza')) return 'monza';
  if (id.includes('jeddah')) return 'jeddah';
  if (id.includes('spa')) return 'spa';
  if (id.includes('abudhabi')) return 'abudhabi';
  if (id.includes('canada')) return 'canada';
  if (id.includes('interlagos')) return 'interlagos';

  const name = (trackName || '').toLowerCase();
  if (name.includes('interlagos')) return 'interlagos';
  if (name.includes('monzza')) return 'monza';
  if (name.includes('monte carlo') || name.includes('principado')) return 'monaco';
  if (name.includes('silverston')) return 'silverstone';
  if (name.includes('spar-francor')) return 'spa';
  if (name.includes('sahkir')) return 'bahrain';
  if (name.includes('yas bay')) return 'abudhabi';
  if (name.includes('spielbergen')) return 'redbullring';
  if (name.includes('jiddah')) return 'jeddah';
  if (name.includes('imolla')) return 'imola';
  if (name.includes('montreal')) return 'canada';
  return '';
}

function getCircuitTheme(circuitKey: string): CircuitTheme {
  if (circuitKey === 'bahrain' || circuitKey === 'abudhabi') return 'desert';
  if (circuitKey === 'monaco' || circuitKey === 'jeddah') return 'street';
  return 'grass';
}

interface TrackSample {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  curvature: number;
  s: number;
  idealLane: number;
  idealSpeed: number;
}

interface GravelZone {
  start: number;
  end: number;
  side: number;
}

interface KerbSegment {
  idx: number;
  side: number;
  color: string;
}

interface BrakingZone {
  start: number;
  end: number;
}

type TrackProp =
  | { type: 'gantry'; wx: number; wy: number; tx: number; ty: number; nx: number; ny: number }
  | { type: 'pit_wall'; wx: number; wy: number; tx: number; ty: number; nx: number; ny: number; seed: number }
  | { type: 'pit_garage'; wx: number; wy: number; tx: number; ty: number; nx: number; ny: number; teamColor: string; bayNum: number }
  | { type: 'scoring_tower'; wx: number; wy: number }
  | { type: 'jumbotron'; wx: number; wy: number; tx: number; ty: number }
  | { type: 'motorhome'; wx: number; wy: number; tx: number; ty: number; color: string }
  | { type: 'grandstand'; wx: number; wy: number; tx: number; ty: number; nx: number; ny: number; roofColor: string; seed: number }
  | { type: 'tire_barrier'; wx: number; wy: number; tx: number; ty: number; color: string }
  | { type: 'tecpro'; wx: number; wy: number; tx: number; ty: number; color: string }
  | { type: 'concrete_wall'; wx: number; wy: number; tx: number; ty: number; hasScuff: boolean }
  | { type: 'catch_fence'; wx: number; wy: number; tx: number; ty: number; hasScuff: boolean }
  | { type: 'brake_board'; wx: number; wy: number; label: string }
  | { type: 'tree'; wx: number; wy: number; variant: 'oak' | 'pine'; scale: number; shade: number }
  | { type: 'city_building'; wx: number; wy: number; w: number; d: number; h: number; hue: number };

interface BuiltTrackData {
  circuitKey: string;
  theme: CircuitTheme;
  samples: TrackSample[];
  cumTime: number[];
  totalTrackLength: number;
  trackHalfWidth: number;
  maxLaneOffset: number;
  carSafeLen: number;
  carSafeWid: number;
  finishLineIdx: number;
  finishLineT: number;
  pitSide: 1 | -1;
  pitStartIdx: number;
  pitEndIdx: number;
  gravelZones: GravelZone[];
  kerbSegments: KerbSegment[];
  brakingZones: BrakingZone[];
  props: TrackProp[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

function catmullRom(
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

function buildTrackDataForCircuit(
  trackId: string | undefined,
  trackName: string | undefined,
  svgPath: string,
  category: MotorsportCategory
): BuiltTrackData {
  const circuitKey = resolveCircuitKey(trackId, trackName);
  const theme = getCircuitTheme(circuitKey);
  let controlPoints: { x: number; y: number }[] = circuitKey
    ? CIRCUIT_WAYPOINTS[circuitKey] || []
    : [];

  if (controlPoints.length < 6 && typeof document !== 'undefined' && svgPath) {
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
        const scale = Math.min(1120 / spanX, 660 / spanY);
        controlPoints = raw.map((pt) => ({
          x: (pt.x - cx) * scale,
          y: (pt.y - cy) * scale,
        }));
      }
    } catch {
      // Fallback below
    }
  }

  if (controlPoints.length < 6) {
    controlPoints = CIRCUIT_WAYPOINTS.interlagos;
  }

  const { trackHalfWidth, maxLaneOffset, carSafeLen, carSafeWid } = getCategoryScaleConfig(category);
  const targetTrackLength = getTargetTrackLength(circuitKey, category);

  // 0. Normalize waypoint scale around centroid so every circuit hits its category/circuit target perimeter
  {
    const nRaw = controlPoints.length;
    const probeCount = 240;
    let rawPerim = 0;
    let prevPt: { x: number; y: number } | null = null;
    let firstPt: { x: number; y: number } | null = null;
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < probeCount; i++) {
      const u = (i / probeCount) * nRaw;
      const seg = Math.floor(u) % nRaw;
      const localT = u - Math.floor(u);
      const pt = catmullRom(
        controlPoints[(seg - 1 + nRaw) % nRaw],
        controlPoints[seg],
        controlPoints[(seg + 1) % nRaw],
        controlPoints[(seg + 2) % nRaw],
        localT
      );
      sumX += pt.x;
      sumY += pt.y;
      if (!firstPt) firstPt = pt;
      if (prevPt) rawPerim += Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y);
      prevPt = pt;
    }
    if (prevPt && firstPt) {
      rawPerim += Math.hypot(firstPt.x - prevPt.x, firstPt.y - prevPt.y);
    }
    const rawCx = sumX / probeCount;
    const rawCy = sumY / probeCount;
    const scaleFactor = targetTrackLength / Math.max(200, rawPerim);
    controlPoints = controlPoints.map((pt) => ({
      x: (pt.x - rawCx) * scaleFactor,
      y: (pt.y - rawCy) * scaleFactor,
    }));
  }

  const samples: TrackSample[] = [];
  const n = controlPoints.length;

  // 1. Sample Catmull-Rom closed spline
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const u = (i / NUM_SPLINE_SAMPLES) * n;
    const seg = Math.floor(u) % n;
    const localT = u - Math.floor(u);

    const p0 = controlPoints[(seg - 1 + n) % n];
    const p1 = controlPoints[seg];
    const p2 = controlPoints[(seg + 1) % n];
    const p3 = controlPoints[(seg + 2) % n];

    const pt = catmullRom(p0, p1, p2, p3, localT);
    samples.push({
      x: pt.x,
      y: pt.y,
      tx: 1,
      ty: 0,
      nx: 0,
      ny: 1,
      curvature: 0,
      s: 0,
      idealLane: 0,
      idealSpeed: 240,
    });
  }

  // 2. Tangents, normals, arc-length, and bounds
  let accumDist = 0;
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;

  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const prev = samples[(i - 1 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const curr = samples[i];
    const next = samples[(i + 1) % NUM_SPLINE_SAMPLES];

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    curr.tx = dx / len;
    curr.ty = dy / len;
    curr.nx = -curr.ty;
    curr.ny = curr.tx;

    if (i > 0) {
      accumDist += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    }
    curr.s = accumDist;

    if (curr.x < minX) minX = curr.x;
    if (curr.x > maxX) maxX = curr.x;
    if (curr.y < minY) minY = curr.y;
    if (curr.y > maxY) maxY = curr.y;
  }
  const totalTrackLength =
    accumDist + Math.hypot(samples[0].x - samples[NUM_SPLINE_SAMPLES - 1].x, samples[0].y - samples[NUM_SPLINE_SAMPLES - 1].y);

  // Test midpoint of main straight against polygon centroid to guarantee outward/inward normal orientation
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  const straightTest = samples[40];
  const dotOut = (straightTest.x - centerX) * straightTest.nx + (straightTest.y - centerY) * straightTest.ny;
  const outwardSide: 1 | -1 = dotOut >= 0 ? 1 : -1;
  const inwardSide: 1 | -1 = outwardSide === 1 ? -1 : 1;

  // 3. Smoothed curvature
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const prev = samples[(i - 16 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const next = samples[(i + 16) % NUM_SPLINE_SAMPLES];
    samples[i].curvature = prev.tx * next.ty - prev.ty * next.tx;
  }

  // 4. Ideal Racing Line (Out -> Apex -> Out, scaled to trackHalfWidth, 16-pass circular smoothing)
  const apexLat = trackHalfWidth * 0.65;
  const entryExitLat = trackHalfWidth * 0.58;
  const idealClamp = trackHalfWidth * 0.7;
  const rawIdeal = new Array<number>(NUM_SPLINE_SAMPLES).fill(0);
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const currC = samples[i].curvature;
    const aheadC = samples[(i + 58) % NUM_SPLINE_SAMPLES].curvature;
    const behindC = samples[(i - 48 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES].curvature;

    let target = 0;
    if (Math.abs(currC) > 0.14) {
      const apexStrength = Math.min(1, (Math.abs(currC) - 0.1) / 0.45);
      target += Math.sign(currC) * apexLat * apexStrength;
    }
    if (Math.abs(aheadC) > 0.18) {
      const entryStrength =
        Math.min(1, (Math.abs(aheadC) - 0.16) / 0.45) *
        (1 - Math.min(1, Math.abs(currC) / 0.35));
      target -= Math.sign(aheadC) * entryExitLat * entryStrength;
    }
    if (Math.abs(behindC) > 0.18) {
      const exitStrength =
        Math.min(1, (Math.abs(behindC) - 0.16) / 0.45) *
        (1 - Math.min(1, Math.abs(currC) / 0.35));
      target -= Math.sign(behindC) * entryExitLat * exitStrength;
    }
    rawIdeal[i] = Math.max(-idealClamp, Math.min(idealClamp, target));
  }

  let smoothed = rawIdeal;
  for (let pass = 0; pass < 16; pass++) {
    const nextArr = new Array<number>(NUM_SPLINE_SAMPLES);
    for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
      let sum = 0;
      for (let k = -8; k <= 8; k++) {
        sum += smoothed[(i + k + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
      }
      nextArr[i] = sum / 17;
    }
    smoothed = nextArr;
  }
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    samples[i].idealLane = smoothed[i];
  }

  // 5. Scale-invariant Corner Grip + Reverse Braking + Forward Acceleration Speed Profile
  // Calibrated so open/fast corners keep >= 70% of MAX_TRACK_SPEED and tight hairpins keep >= 30% of MAX_TRACK_SPEED
  const racePts = samples.map((s) => ({
    x: s.x + s.nx * s.idealLane,
    y: s.y + s.ny * s.idealLane,
  }));
  const vGrip = new Array<number>(NUM_SPLINE_SAMPLES);
  const MAX_TRACK_SPEED = 285;
  const OPEN_CORNER_MIN_SPEED = MAX_TRACK_SPEED * 0.72; // >= 70% of max speed in open/medium curves
  const TIGHT_CORNER_MIN_SPEED = MAX_TRACK_SPEED * 0.33; // >= 30% of max speed in tightest hairpins
  const scaleNorm = 3200 / Math.max(1000, totalTrackLength);

  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const pPrev = racePts[(i - 10 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const pCurr = racePts[i];
    const pNext = racePts[(i + 10) % NUM_SPLINE_SAMPLES];
    const v1x = pCurr.x - pPrev.x;
    const v1y = pCurr.y - pPrev.y;
    const v2x = pNext.x - pCurr.x;
    const v2y = pNext.y - pCurr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
    const angle = Math.acos(dot);

    // Combine local racing-line deflection angle and sample curvature for scale-invariant severity
    const absCurv = Math.max(Math.abs(samples[i].curvature), angle * 0.85);

    let targetV = MAX_TRACK_SPEED;
    if (absCurv <= 0.08) {
      // Straight or flat-out kink: 100% speed
      targetV = MAX_TRACK_SPEED;
    } else if (absCurv <= 0.36) {
      // Open / medium-speed corners: smooth interpolation between 100% and 72% (>= 70% of max speed)
      const u = (absCurv - 0.08) / (0.36 - 0.08);
      const smoothU = u * u * (3 - 2 * u);
      targetV = MAX_TRACK_SPEED - smoothU * (MAX_TRACK_SPEED - OPEN_CORNER_MIN_SPEED);
    } else {
      // Tight corners / chicanes / hairpins: smooth interpolation from 72% down to 33% (>= 30% of max speed)
      const u = Math.min(1, (absCurv - 0.36) / (0.78 - 0.36));
      const smoothU = u * u * (3 - 2 * u);
      targetV = OPEN_CORNER_MIN_SPEED - smoothU * (OPEN_CORNER_MIN_SPEED - TIGHT_CORNER_MIN_SPEED);
    }

    vGrip[i] = Math.max(TIGHT_CORNER_MIN_SPEED, Math.min(MAX_TRACK_SPEED, targetV));
  }

  const vProfile = vGrip.slice();
  const MAX_BRAKE_DECEL = 310;
  const MAX_ACCEL = 215;
  const normDs = (totalTrackLength / NUM_SPLINE_SAMPLES) * scaleNorm;

  // Reverse braking pass (slow down progressively before corner entry)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = NUM_SPLINE_SAMPLES - 1; i >= 0; i--) {
      const nextIdx = (i + 1) % NUM_SPLINE_SAMPLES;
      const maxApproachV = Math.sqrt(
        vProfile[nextIdx] * vProfile[nextIdx] + 2 * MAX_BRAKE_DECEL * normDs
      );
      if (vProfile[i] > maxApproachV) vProfile[i] = maxApproachV;
    }
  }
  // Forward acceleration pass (accelerate smoothly out of corners onto straights)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
      const prevIdx = (i - 1 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES;
      const maxExitV = Math.sqrt(
        vProfile[prevIdx] * vProfile[prevIdx] + 2 * MAX_ACCEL * normDs
      );
      if (vProfile[i] > maxExitV) vProfile[i] = maxExitV;
    }
  }
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) {
      sum += vProfile[(i + k + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    }
    samples[i].idealSpeed = Math.max(TIGHT_CORNER_MIN_SPEED, Math.min(MAX_TRACK_SPEED, sum / 9));
  }

  // Finish line anchor (also used as t=0 anchor for cumTime)
  const finishLineIdx = 38;
  const finishLineT = finishLineIdx / NUM_SPLINE_SAMPLES;

  // 5b. Precompute normalized cumulative time table (dt = segmentLength / idealSpeed)
  const cumTime = new Array<number>(NUM_SPLINE_SAMPLES + 1);
  cumTime[0] = 0;
  let accumTime = 0;
  for (let step = 0; step < NUM_SPLINE_SAMPLES; step++) {
    const idx0 = (finishLineIdx + step) % NUM_SPLINE_SAMPLES;
    const idx1 = (idx0 + 1) % NUM_SPLINE_SAMPLES;
    const segLen = Math.hypot(samples[idx1].x - samples[idx0].x, samples[idx1].y - samples[idx0].y);
    const segSpeed = Math.max(50, (samples[idx0].idealSpeed + samples[idx1].idealSpeed) * 0.5);
    accumTime += segLen / segSpeed;
    cumTime[step + 1] = accumTime;
  }
  const totalNormTime = Math.max(1e-6, accumTime);
  for (let step = 1; step < NUM_SPLINE_SAMPLES; step++) {
    cumTime[step] /= totalNormTime;
  }
  cumTime[NUM_SPLINE_SAMPLES] = 1;

  // Helper to ensure props never overlap another part of the track
  const getMinDistToTrackCenter = (wx: number, wy: number) => {
    let minD2 = Infinity;
    for (let i = 0; i < NUM_SPLINE_SAMPLES; i += 4) {
      const dx = wx - samples[i].x;
      const dy = wy - samples[i].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD2) minD2 = d2;
    }
    return Math.sqrt(minD2);
  };

  // 6. Kerbs, Gravel Traps & Braking Zones
  const kerbSegments: KerbSegment[] = [];
  const gravelZones: GravelZone[] = [];
  const brakingZones: BrakingZone[] = [];

  let inCorner = false;
  let cornerStart = 0;
  let cornerSign = 0;

  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const c = samples[i].curvature;
    if (Math.abs(c) > 0.2) {
      const sgn = Math.sign(c);
      const col = Math.floor(i / 6) % 2 === 0 ? '#dc2626' : '#f8fafc';
      kerbSegments.push({ idx: i, side: sgn, color: col });
      kerbSegments.push({ idx: i, side: -sgn, color: col });
      if (!inCorner) {
        inCorner = true;
        cornerStart = i;
        cornerSign = sgn;
      }
    } else if (inCorner) {
      const len = i - cornerStart;
      if (len > 16) {
        // Only add gravel if the outer runoff has room away from other corners
        const midS = samples[Math.floor((cornerStart + i) * 0.5) % NUM_SPLINE_SAMPLES];
        const testX = midS.x + midS.nx * -cornerSign * (trackHalfWidth + 26);
        const testY = midS.y + midS.ny * -cornerSign * (trackHalfWidth + 26);
        if (theme !== 'street' && getMinDistToTrackCenter(testX, testY) > trackHalfWidth + 14) {
          gravelZones.push({ start: cornerStart, end: i, side: -cornerSign });
        }
        brakingZones.push({
          start: (cornerStart - 28 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES,
          end: cornerStart + 8,
        });
      }
      inCorner = false;
    }
  }

  // 7. Build Circuit-Specific 3D Track Props (Gantry, Pit Lane/Wall/Garages, Tower, Jumbotron, Grandstands, Barriers, Trees, Skyline)
  const props: TrackProp[] = [];

  // Determine Pit Side: prefer inwardSide along main straight if clear, else outwardSide
  const checkPitClearance = (side: 1 | -1) => {
    let ok = 0;
    for (let idx = 8; idx <= 88; idx += 16) {
      const s = samples[idx % NUM_SPLINE_SAMPLES];
      const wx = s.x + s.nx * side * (trackHalfWidth + 54);
      const wy = s.y + s.ny * side * (trackHalfWidth + 54);
      if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 34) ok++;
    }
    return ok;
  };
  const pitSide: 1 | -1 =
    checkPitClearance(inwardSide) >= checkPitClearance(outwardSide) ? inwardSide : outwardSide;
  const standMainSide: 1 | -1 = pitSide === 1 ? -1 : 1;

  const pitStartIdx = 8;
  const pitEndIdx = 92;

  // 7.1 Gantry at Finish Line
  const fin = samples[finishLineIdx];
  props.push({
    type: 'gantry',
    wx: fin.x,
    wy: fin.y,
    tx: fin.tx,
    ty: fin.ty,
    nx: fin.nx,
    ny: fin.ny,
  });

  // 7.2 Pit Wall & Engineers along Main Straight
  for (let idx = pitStartIdx + 6; idx <= pitEndIdx - 8; idx += 16) {
    const s = samples[idx % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * pitSide * (trackHalfWidth + 9);
    const wy = s.y + s.ny * pitSide * (trackHalfWidth + 9);
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 5) {
      props.push({
        type: 'pit_wall',
        wx,
        wy,
        tx: s.tx,
        ty: s.ty,
        nx: s.nx * pitSide,
        ny: s.ny * pitSide,
        seed: idx,
      });
    }
  }

  // 7.3 Pit Garages + Paddock Club VIP Tents
  const garageColors =
    category === 'kart'
      ? ['#3b82f6', '#ef4444', '#10b981', '#f59e0b']
      : ['#1e3a8a', '#dc2626', '#f97316', '#ec4899', '#0d9488', '#065f46'];
  let gIdx = 0;
  for (let idx = pitStartIdx + 8; idx <= pitEndIdx - 12; idx += 22) {
    const s = samples[idx % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * pitSide * (trackHalfWidth + 54);
    const wy = s.y + s.ny * pitSide * (trackHalfWidth + 54);
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 34) {
      props.push({
        type: 'pit_garage',
        wx,
        wy,
        tx: s.tx,
        ty: s.ty,
        nx: -s.nx * pitSide,
        ny: -s.ny * pitSide,
        teamColor: garageColors[gIdx % garageColors.length],
        bayNum: gIdx + 1,
      });
      gIdx++;
    }
  }

  // 7.4 Scoring Tower near Start/Finish
  const towerCandidates = [finishLineIdx + 28, finishLineIdx + 55, finishLineIdx - 24];
  for (const tIdx of towerCandidates) {
    const s = samples[(tIdx + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * pitSide * (trackHalfWidth + 30);
    const wy = s.y + s.ny * pitSide * (trackHalfWidth + 30);
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 20) {
      props.push({ type: 'scoring_tower', wx, wy });
      break;
    }
  }

  // 7.5 Jumbotron Screen along Sector 1/2
  for (let probe = 150; probe < 420; probe += 28) {
    const s = samples[probe % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * outwardSide * (trackHalfWidth + 48);
    const wy = s.y + s.ny * outwardSide * (trackHalfWidth + 48);
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 34) {
      props.push({ type: 'jumbotron', wx, wy, tx: s.tx, ty: s.ty });
      break;
    }
  }

  // 7.6 Team Motorhomes behind Pit Garages
  for (let k = 0; k < 4; k++) {
    const s = samples[(pitStartIdx + 12 + k * 20) % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * pitSide * (trackHalfWidth + 102);
    const wy = s.y + s.ny * pitSide * (trackHalfWidth + 102);
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 56) {
      props.push({
        type: 'motorhome',
        wx,
        wy,
        tx: s.tx,
        ty: s.ty,
        color: garageColors[k % garageColors.length],
      });
    }
  }

  // 7.7 Grandstands (Arquibancadas Grandes e Lotadas) auto-fitted to every circuit!
  const roofPalette = ['#b91c1c', '#1d4ed8', '#047857', '#b45309', '#7c3aed'];
  const placedStandCoords: { wx: number; wy: number }[] = [];

  const tryPlaceGrandstand = (idx: number, side: 1 | -1, roofColor: string) => {
    const s = samples[(idx + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const dist = trackHalfWidth + 44;
    const wx = s.x + s.nx * side * dist;
    const wy = s.y + s.ny * side * dist;
    if (getMinDistToTrackCenter(wx, wy) <= trackHalfWidth + 30) return false;
    // Ensure it doesn't overlap another grandstand
    for (const prev of placedStandCoords) {
      if (Math.hypot(prev.wx - wx, prev.wy - wy) < 58) return false;
    }
    placedStandCoords.push({ wx, wy });
    props.push({
      type: 'grandstand',
      wx,
      wy,
      tx: s.tx,
      ty: s.ty,
      nx: s.nx * side,
      ny: s.ny * side,
      roofColor,
      seed: idx * 13 + placedStandCoords.length * 7,
    });
    return true;
  };

  // Main Straight Grandstands opposite the Pit Lane
  for (let k = 0; k < 4; k++) {
    tryPlaceGrandstand(pitStartIdx + 6 + k * 24, standMainSide, roofPalette[0]);
  }
  // Additional Grandstands distributed cleanly around the circuit's straights & wide corners
  let standGroup = 1;
  for (let baseIdx = 140; baseIdx < NUM_SPLINE_SAMPLES - 60; baseIdx += 135) {
    if (Math.abs(samples[baseIdx].curvature) < 0.28) {
      const col = roofPalette[standGroup % roofPalette.length];
      const placed1 = tryPlaceGrandstand(baseIdx, outwardSide, col);
      if (placed1) {
        tryPlaceGrandstand(baseIdx + 24, outwardSide, col);
        tryPlaceGrandstand(baseIdx + 48, outwardSide, col);
        standGroup++;
      } else if (tryPlaceGrandstand(baseIdx, inwardSide, col)) {
        tryPlaceGrandstand(baseIdx + 24, inwardSide, col);
        standGroup++;
      }
    }
  }

  // 7.8 Tire Barriers & Tecpro Blocks outside Gravel Zones
  for (const gz of gravelZones) {
    const step = 7;
    for (let idx = gz.start; idx <= gz.end; idx += step) {
      const s = samples[idx % NUM_SPLINE_SAMPLES];
      const dist = trackHalfWidth + 34;
      const wx = s.x + s.nx * gz.side * dist;
      const wy = s.y + s.ny * gz.side * dist;
      if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 20) {
        props.push({
          type: Math.floor(idx / step) % 3 === 0 ? 'tecpro' : 'tire_barrier',
          wx,
          wy,
          tx: s.tx,
          ty: s.ty,
          color: Math.floor(idx / step) % 2 === 0 ? '#dc2626' : '#f8fafc',
        });
      }
    }
  }

  // 7.9 Concrete Walls & Catch Fences around the entire circuit
  for (let idx = 0; idx < NUM_SPLINE_SAMPLES; idx += 14) {
    const s = samples[idx];
    const inPitWindow = idx >= pitStartIdx - 4 && idx <= pitEndIdx + 6;
    for (const side of [-1, 1] as const) {
      if (side === pitSide && inPitWindow) continue;
      const dist = trackHalfWidth + (theme === 'street' ? 10 : 14);
      const wx = s.x + s.nx * side * dist;
      const wy = s.y + s.ny * side * dist;
      if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 7) {
        const isFence = theme === 'street' ? idx % 14 === 0 : idx % 28 === 0;
        props.push({
          type: isFence ? 'catch_fence' : 'concrete_wall',
          wx,
          wy,
          tx: s.tx,
          ty: s.ty,
          hasScuff: (idx * 17 + side) % 5 === 0,
        });
      }
    }
  }

  // 7.10 Braking Distance Boards (3, 2, 1)
  for (const bz of brakingZones) {
    const labels = ['3', '2', '1'];
    for (let k = 0; k < 3; k++) {
      const idx = (bz.start + k * 9) % NUM_SPLINE_SAMPLES;
      const s = samples[idx];
      const wx = s.x + s.nx * outwardSide * (trackHalfWidth + 10);
      const wy = s.y + s.ny * outwardSide * (trackHalfWidth + 10);
      if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 5) {
        props.push({ type: 'brake_board', wx, wy, label: labels[k] });
      }
    }
  }

  // 7.11 Trees around circuit perimeter (radius scaled dynamically to track bounds)
  const trackRadiusScale = Math.max(1, Math.max(maxX - minX, maxY - minY) / 1100);
  const treeCount =
    theme === 'desert'
      ? Math.round(18 * trackRadiusScale)
      : theme === 'street'
      ? Math.round(32 * trackRadiusScale)
      : Math.round(95 * trackRadiusScale);
  for (let k = 0; k < treeCount; k++) {
    const angle = (k * 137.508 * Math.PI) / 180;
    const radius = (320 + ((k * 73) % 560)) * trackRadiusScale;
    const wx = centerX + Math.cos(angle) * radius * 1.15;
    const wy = centerY + Math.sin(angle) * radius * 0.92;
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 76) {
      let overlapsStand = false;
      for (const st of placedStandCoords) {
        if (Math.hypot(st.wx - wx, st.wy - wy) < 48) {
          overlapsStand = true;
          break;
        }
      }
      if (!overlapsStand) {
        props.push({
          type: 'tree',
          wx,
          wy,
          variant: k % 2 === 0 ? 'oak' : 'pine',
          scale: 0.78 + ((k * 19) % 10) * 0.045,
          shade: k % 3,
        });
      }
    }
  }

  // 7.12 Distant City Skyline Buildings
  const cityCount = theme === 'street' ? 26 : 16;
  for (let k = 0; k < cityCount; k++) {
    const wx = minX - 240 + k * ((maxX - minX + 480) / cityCount);
    const wy = minY - (theme === 'street' ? 230 : 340) - (k % 3) * 48;
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 90) {
      props.push({
        type: 'city_building',
        wx,
        wy,
        w: 44 + ((k * 13) % 28),
        d: 36 + ((k * 7) % 22),
        h: 95 + ((k * 37) % 125),
        hue: theme === 'desert' ? 35 + (k % 3) * 6 : 215 + (k % 3) * 8,
      });
    }
  }

  return {
    circuitKey,
    theme,
    samples,
    cumTime,
    totalTrackLength,
    trackHalfWidth,
    maxLaneOffset,
    carSafeLen,
    carSafeWid,
    finishLineIdx,
    finishLineT,
    pitSide,
    pitStartIdx,
    pitEndIdx,
    gravelZones,
    kerbSegments,
    brakingZones,
    props,
    bounds: { minX, maxX, minY, maxY },
  };
}

function timeFractionToSplineT(
  cumTime: number[],
  finishLineIdx: number,
  timeFrac: number
): number {
  const u = ((timeFrac % 1) + 1) % 1;
  let lo = 0;
  let hi = NUM_SPLINE_SAMPLES;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumTime[mid] <= u) lo = mid;
    else hi = mid;
  }
  const t0 = cumTime[lo];
  const t1 = cumTime[lo + 1];
  const frac = t1 > t0 ? (u - t0) / (t1 - t0) : 0;
  const stepF = lo + frac;
  return ((((finishLineIdx + stepF) / NUM_SPLINE_SAMPLES) % 1) + 1) % 1;
}

function splineTToTimeFraction(
  cumTime: number[],
  finishLineIdx: number,
  t: number
): number {
  const stepF =
    (((t * NUM_SPLINE_SAMPLES - finishLineIdx) % NUM_SPLINE_SAMPLES) + NUM_SPLINE_SAMPLES) %
    NUM_SPLINE_SAMPLES;
  const i0 = Math.floor(stepF) % NUM_SPLINE_SAMPLES;
  const frac = stepF - Math.floor(stepF);
  return cumTime[i0] + (cumTime[i0 + 1] - cumTime[i0]) * frac;
}

function getSampleAtT(samples: TrackSample[], t: number): TrackSample {
  let normT = t % 1;
  if (normT < 0) normT += 1;
  const fIdx = normT * NUM_SPLINE_SAMPLES;
  const i0 = Math.floor(fIdx) % NUM_SPLINE_SAMPLES;
  const i1 = (i0 + 1) % NUM_SPLINE_SAMPLES;
  const frac = fIdx - Math.floor(fIdx);

  const s0 = samples[i0];
  const s1 = samples[i1];
  return {
    x: s0.x + (s1.x - s0.x) * frac,
    y: s0.y + (s1.y - s0.y) * frac,
    tx: s0.tx + (s1.tx - s0.tx) * frac,
    ty: s0.ty + (s1.ty - s0.ty) * frac,
    nx: s0.nx + (s1.nx - s0.nx) * frac,
    ny: s0.ny + (s1.ny - s0.ny) * frac,
    curvature: s0.curvature + (s1.curvature - s0.curvature) * frac,
    s: s0.s + (s1.s - s0.s) * frac,
    idealLane: s0.idealLane + (s1.idealLane - s0.idealLane) * frac,
    idealSpeed: s0.idealSpeed + (s1.idealSpeed - s0.idealSpeed) * frac,
  };
}

// ============================================================================
// 3. MOTOR 3D HD (128x128) PARA TODOS OS TIPOS DE CARRO (KART, F3, F2, F1, SC)
//    COM CACHE LAZY POR ÂNGULO (0ms DE TRAVAMENTO AO INICIAR A CORRIDA!)
// ============================================================================
interface CarSpriteSpec {
  category: MotorsportCategory | 'sc';
  primary: string;
  secondary: string;
  accent: string;
  helmet: string;
  tireColor: string;
}

const lazySpriteCache = new Map<string, (HTMLCanvasElement | null)[]>();

function renderIsoVehicleSprite(
  targetCtx: CanvasRenderingContext2D,
  spec: CarSpriteSpec,
  yawRad: number
) {
  const cx = SPRITE_SIZE * 0.5;
  const cy = SPRITE_SIZE * 0.54;
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const scale = 1.65;

  function proj(lx: number, ly: number, lz: number) {
    const wx = (lx * cosY - ly * sinY) * scale;
    const wy = (lx * sinY + ly * cosY) * scale;
    const wz = lz * scale;
    return {
      x: cx + (wx - wy) * ISO_COS,
      y: cy + (wx + wy) * ISO_SIN - wz,
    };
  }

  function drawPoly(
    pts: [number, number, number][],
    fill: string | null,
    stroke: string | null = null,
    lineWidth = 1.1
  ) {
    targetCtx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = proj(pts[i][0], pts[i][1], pts[i][2]);
      if (i === 0) targetCtx.moveTo(p.x, p.y);
      else targetCtx.lineTo(p.x, p.y);
    }
    targetCtx.closePath();
    if (fill) {
      targetCtx.fillStyle = fill;
      targetCtx.fill();
    }
    if (stroke) {
      targetCtx.strokeStyle = stroke;
      targetCtx.lineWidth = lineWidth;
      targetCtx.lineJoin = 'round';
      targetCtx.stroke();
    }
  }

  function drawBox(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    topCol: string,
    sideColA: string,
    sideColB: string,
    outline: string | null = '#0f172a'
  ) {
    const faces: { pts: [number, number, number][]; col: string; depth: number }[] = [
      {
        pts: [
          [x0, y0, z0],
          [x1, y0, z0],
          [x1, y0, z1],
          [x0, y0, z1],
        ],
        col: sideColA,
        depth: (x0 + x1) * 0.5 * (cosY + sinY) + y0 * (cosY - sinY),
      },
      {
        pts: [
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        col: sideColB,
        depth: (x0 + x1) * 0.5 * (cosY + sinY) + y1 * (cosY - sinY),
      },
      {
        pts: [
          [x0, y0, z0],
          [x0, y1, z0],
          [x0, y1, z1],
          [x0, y0, z1],
        ],
        col: sideColB,
        depth: x0 * (cosY + sinY) + (y0 + y1) * 0.5 * (cosY - sinY),
      },
      {
        pts: [
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x1, y0, z1],
        ],
        col: sideColA,
        depth: x1 * (cosY + sinY) + (y0 + y1) * 0.5 * (cosY - sinY),
      },
    ];
    faces.sort((a, b) => a.depth - b.depth);
    for (let f = 2; f < faces.length; f++) {
      drawPoly(faces[f].pts, faces[f].col, outline, 0.75);
    }
    drawPoly(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      topCol,
      outline,
      0.85
    );
  }

  function drawWheel(wx: number, wy: number, r: number, w: number) {
    drawBox(
      wx - r,
      wx + r,
      wy - w * 0.5,
      wy + w * 0.5,
      0.2,
      r * 1.45,
      '#1e293b',
      '#0f172a',
      '#111827',
      '#020617'
    );
    const outerY = wy > 0 ? wy + w * 0.52 : wy - w * 0.52;
    const c = proj(wx, outerY, r * 0.78);
    targetCtx.beginPath();
    targetCtx.arc(c.x, c.y, Math.max(1.5, r * 0.58), 0, Math.PI * 2);
    targetCtx.strokeStyle = spec.tireColor;
    targetCtx.lineWidth = 1.25;
    targetCtx.stroke();
    targetCtx.beginPath();
    targetCtx.arc(c.x, c.y, Math.max(0.8, r * 0.26), 0, Math.PI * 2);
    targetCtx.fillStyle = '#94a3b8';
    targetCtx.fill();
  }

  const pLight = shadeColor(spec.primary, 16);
  const pDark = shadeColor(spec.primary, -22);
  const sDark = shadeColor(spec.secondary, -15);

  // ==========================================================================
  // A) KART DE COMPETIÇÃO 3D HD (SEM ASAS, CHASSI CURTO, BOLHAS, PARACHOQUE & PILOTO EXPOSTO)
  // ==========================================================================
  if (spec.category === 'kart') {
    // Sombra compacta no asfalto
    drawPoly(
      [
        [12.5, -7.2, 0],
        [12.5, 7.2, 0],
        [-11.8, 7.5, 0],
        [-11.8, -7.5, 0],
      ],
      'rgba(15, 23, 42, 0.42)'
    );

    // Chassi tubular + Assoalho
    drawBox(-9.8, 9.2, -5.0, 5.0, 0.5, 1.4, '#1e293b', '#0f172a', '#020617', '#020617');

    // Parachoque traseiro largo de plástico preto
    drawBox(-11.6, -9.2, -7.2, 7.2, 0.9, 2.9, '#1f2937', '#111827', '#020617', '#020617');

    // Rodas de kart ordenadas por profundidade
    const kWheels = [
      { x: 7.4, y: -6.2, r: 2.5, w: 2.4 },
      { x: 7.4, y: 6.2, r: 2.5, w: 2.4 },
      { x: -7.2, y: -6.6, r: 2.9, w: 3.0 },
      { x: -7.2, y: 6.6, r: 2.9, w: 3.0 },
    ].sort((a, b) => {
      const da = a.x * cosY - a.y * sinY + (a.x * sinY + a.y * cosY);
      const db = b.x * cosY - b.y * sinY + (b.x * sinY + b.y * cosY);
      return da - db;
    });

    drawWheel(kWheels[0].x, kWheels[0].y, kWheels[0].r, kWheels[0].w);
    drawWheel(kWheels[1].x, kWheels[1].y, kWheels[1].r, kWheels[1].w);

    // Bolhas Laterais (Sidepods de Kart)
    drawBox(-4.6, 4.4, -7.2, -3.6, 1.2, 3.6, spec.primary, pDark, pLight, '#0f172a');
    drawBox(-4.6, 4.4, 3.6, 7.2, 1.2, 3.6, spec.primary, pLight, pDark, '#0f172a');
    drawPoly(
      [
        [-3.8, -6.9, 3.68],
        [3.6, -6.9, 3.68],
        [3.6, -5.8, 3.68],
        [-3.8, -5.8, 3.68],
      ],
      spec.accent
    );
    drawPoly(
      [
        [-3.8, 5.8, 3.68],
        [3.6, 5.8, 3.68],
        [3.6, 6.9, 3.68],
        [-3.8, 6.9, 3.68],
      ],
      spec.accent
    );

    // Bico Frontal (Front Spoiler Bumper) + Painel Nassau Inclinado
    drawBox(8.2, 12.2, -5.8, 5.8, 0.9, 2.8, spec.primary, pDark, pLight, '#0f172a');
    drawPoly(
      [
        [3.6, -2.5, 5.6],
        [10.2, -2.1, 2.7],
        [10.2, 2.1, 2.7],
        [3.6, 2.5, 5.6],
      ],
      pLight,
      '#0f172a',
      0.9
    );
    drawPoly(
      [
        [4.5, -1.3, 5.1],
        [9.0, -1.1, 3.2],
        [9.0, 1.1, 3.2],
        [4.5, 1.3, 5.1],
      ],
      spec.accent
    );

    // Motor 2-Tempos cromado + escapamento lateral direito
    drawBox(-6.4, -0.8, 2.2, 5.0, 1.6, 4.5, '#cbd5e1', '#64748b', '#475569', '#0f172a');

    // Banco, Tronco do Piloto & Capacete Proeminente Exposto (sem Halo!)
    drawBox(-4.2, 1.2, -2.8, 2.8, 1.6, 5.0, spec.primary, pDark, pLight, '#0f172a');
    const helm = proj(-1.2, 0, 7.2);
    targetCtx.beginPath();
    targetCtx.arc(helm.x, helm.y, 4.1, 0, Math.PI * 2);
    targetCtx.fillStyle = spec.helmet;
    targetCtx.fill();
    targetCtx.strokeStyle = '#020617';
    targetCtx.lineWidth = 1.1;
    targetCtx.stroke();
    targetCtx.beginPath();
    targetCtx.arc(helm.x - 1.0, helm.y - 1.1, 1.3, 0, Math.PI * 2);
    targetCtx.fillStyle = 'rgba(255,255,255,0.65)';
    targetCtx.fill();

    drawWheel(kWheels[2].x, kWheels[2].y, kWheels[2].r, kWheels[2].w);
    drawWheel(kWheels[3].x, kWheels[3].y, kWheels[3].r, kWheels[3].w);
    return;
  }

  // ==========================================================================
  // B) SAFETY CAR GT 3D HD (CUPÊ PRATA FIA COM GIROFLEX ÂMBAR)
  // ==========================================================================
  if (spec.category === 'sc') {
    drawPoly(
      [
        [16.5, -7.8, 0],
        [16.5, 7.8, 0],
        [-16.0, 7.8, 0],
        [-16.0, -7.8, 0],
      ],
      'rgba(15, 23, 42, 0.42)'
    );
    drawBox(-15.5, 16.0, -7.2, 7.2, 1.0, 4.6, '#e2e8f0', '#94a3b8', '#64748b', '#0f172a');
    drawBox(-8.5, 6.2, -5.6, 5.6, 4.6, 7.6, '#cbd5e1', '#0f172a', '#1e293b', '#020617');
    drawBox(-2.2, 0.4, -4.8, 4.8, 7.6, 9.0, '#f59e0b', '#d97706', '#fbbf24', '#020617');
    drawBox(-15.8, -13.2, -6.8, 6.8, 4.6, 6.0, '#0f172a', '#1e293b', '#020617', '#020617');
    return;
  }

  // ==========================================================================
  // C) MONOPOSTOS 3D HD: F3, F2 E F1 (CADA CATEGORIA COM DESIGN PRÓPRIO!)
  // ==========================================================================
  const isF3 = spec.category === 'f3';
  const isF2 = spec.category === 'f2';
  const lm = isF3 ? 0.86 : isF2 ? 0.93 : 1.0;
  const wm = isF3 ? 0.88 : isF2 ? 0.95 : 1.0;

  // 1. Sombra projetada suave no asfalto
  drawPoly(
    [
      [17.5 * lm, -7.8 * wm, 0],
      [17.5 * lm, 7.8 * wm, 0],
      [-16.5 * lm, 8.2 * wm, 0],
      [-16.5 * lm, -8.2 * wm, 0],
    ],
    'rgba(15, 23, 42, 0.42)'
  );

  // 2. Assoalho em fibra de carbono (Floor + Diffuser)
  drawBox(
    -13.5 * lm,
    9.5 * lm,
    -6.5 * wm,
    6.5 * wm,
    0.5,
    1.3,
    '#1e293b',
    '#0f172a',
    '#020617',
    '#020617'
  );

  // 3. Rodas ordenadas por profundidade isométrica
  const wheels = [
    { x: 10.8 * lm, y: -6.8 * wm, r: 3.4 * wm, w: 2.9 * wm },
    { x: 10.8 * lm, y: 6.8 * wm, r: 3.4 * wm, w: 2.9 * wm },
    { x: -10.5 * lm, y: -7.1 * wm, r: 3.9 * wm, w: 3.5 * wm },
    { x: -10.5 * lm, y: 7.1 * wm, r: 3.9 * wm, w: 3.5 * wm },
  ];
  wheels.sort((a, b) => {
    const da = a.x * cosY - a.y * sinY + (a.x * sinY + a.y * cosY);
    const db = b.x * cosY - b.y * sinY + (b.x * sinY + b.y * cosY);
    return da - db;
  });

  // 2 rodas traseiras na profundidade
  drawWheel(wheels[0].x, wheels[0].y, wheels[0].r, wheels[0].w);
  drawWheel(wheels[1].x, wheels[1].y, wheels[1].r, wheels[1].w);

  // 4. Braços de suspensão visíveis (Wishbones)
  targetCtx.strokeStyle = '#334155';
  targetCtx.lineWidth = 1.35;
  const susPairs: [[number, number, number], [number, number, number]][] = [
    [
      [10.5 * lm, -6.2 * wm, 2.0],
      [9.5 * lm, -2.0 * wm, 2.5],
    ],
    [
      [10.5 * lm, 6.2 * wm, 2.0],
      [9.5 * lm, 2.0 * wm, 2.5],
    ],
    [
      [-10.2 * lm, -6.5 * wm, 2.2],
      [-9.2 * lm, -2.5 * wm, 2.6],
    ],
    [
      [-10.2 * lm, 6.5 * wm, 2.2],
      [-9.2 * lm, 2.5 * wm, 2.6],
    ],
  ];
  for (const pair of susPairs) {
    const a = proj(pair[0][0], pair[0][1], pair[0][2]);
    const b = proj(pair[1][0], pair[1][1], pair[1][2]);
    targetCtx.beginPath();
    targetCtx.moveTo(a.x, a.y);
    targetCtx.lineTo(b.x, b.y);
    targetCtx.stroke();
  }

  // 5. Asa Dianteira específica por categoria
  if (isF3) {
    // F3: Asa dianteira reta mais estreita com endplates quadrados
    drawBox(11.6, 15.2, -6.8, 6.8, 0.8, 1.8, '#1e293b', pDark, sDark, '#020617');
    drawPoly(
      [
        [12.2, -6.4, 1.95],
        [14.6, -6.4, 1.95],
        [14.6, 6.4, 1.95],
        [12.2, 6.4, 1.95],
      ],
      spec.primary,
      '#0f172a',
      0.6
    );
    drawBox(11.4, 15.4, -7.1, -6.5, 0.9, 2.8, spec.primary, pDark, pLight, '#020617');
    drawBox(11.4, 15.4, 6.5, 7.1, 0.9, 2.8, spec.primary, pDark, pLight, '#020617');
  } else if (isF2) {
    // F2: Asa dianteira enflechada estilo Dallara F2
    drawBox(12.6, 16.4, -7.4, 7.4, 0.8, 1.9, spec.secondary, pDark, sDark, '#020617');
    drawPoly(
      [
        [13.4, -7.0, 2.05],
        [16.8, 0, 1.95],
        [13.4, 7.0, 2.05],
        [12.8, 6.8, 2.05],
        [12.8, -6.8, 2.05],
      ],
      spec.primary,
      '#0f172a',
      0.65
    );
    drawBox(12.4, 16.5, -7.7, -7.0, 0.9, 3.0, spec.accent, pDark, pLight, '#020617');
    drawBox(12.4, 16.5, 7.0, 7.7, 0.9, 3.0, spec.accent, pDark, pLight, '#020617');
  } else {
    // F1: Asa dianteira larga multi-flap + endplates esculpidos
    drawBox(13.2, 17.6, -7.8, 7.8, 0.8, 1.9, spec.secondary, pDark, sDark, '#020617');
    drawPoly(
      [
        [14.0, -7.2, 2.05],
        [16.8, -7.2, 2.05],
        [16.8, 7.2, 2.05],
        [14.0, 7.2, 2.05],
      ],
      spec.accent,
      '#0f172a',
      0.6
    );
    drawBox(13.0, 17.8, -8.1, -7.4, 0.9, 3.0, spec.primary, pDark, pLight, '#020617');
    drawBox(13.0, 17.8, 7.4, 8.1, 0.9, 3.0, spec.primary, pDark, pLight, '#020617');
  }

  // 6. Sidepods esculpidos + detalhe lateral
  drawBox(
    -7.8 * lm,
    5.2 * lm,
    -5.8 * wm,
    -2.1 * wm,
    1.4,
    4.2,
    spec.primary,
    pDark,
    pLight,
    '#0f172a'
  );
  drawBox(
    -7.8 * lm,
    5.2 * lm,
    2.1 * wm,
    5.8 * wm,
    1.4,
    4.2,
    spec.primary,
    pLight,
    pDark,
    '#0f172a'
  );
  drawPoly(
    [
      [-6.8 * lm, -5.6 * wm, 4.28],
      [4.4 * lm, -5.6 * wm, 4.28],
      [4.4 * lm, -4.4 * wm, 4.28],
      [-6.8 * lm, -4.4 * wm, 4.28],
    ],
    spec.accent
  );
  drawPoly(
    [
      [-6.8 * lm, 4.4 * wm, 4.28],
      [4.4 * lm, 4.4 * wm, 4.28],
      [4.4 * lm, 5.6 * wm, 4.28],
      [-6.8 * lm, 5.6 * wm, 4.28],
    ],
    spec.accent
  );

  // Tomada de ar lateral exclusiva do F3
  if (isF3) {
    drawBox(-4.5, 0.2, -5.4, -3.4, 4.2, 5.6, '#1e293b', '#0f172a', '#020617', '#020617');
  }

  // 7. Monocoque central, bico afunilado e cobertura do motor
  drawBox(
    -11.8 * lm,
    7.5 * lm,
    -2.5 * wm,
    2.5 * wm,
    1.5,
    4.9,
    pLight,
    spec.primary,
    pDark,
    '#0f172a'
  );
  drawPoly(
    [
      [7.2 * lm, -2.4 * wm, 4.6],
      [16.4 * lm, -1.0 * wm, 2.4],
      [16.4 * lm, 1.0 * wm, 2.4],
      [7.2 * lm, 2.4 * wm, 4.6],
    ],
    pLight,
    '#0f172a',
    0.9
  );
  drawPoly(
    [
      [8.0 * lm, -0.45 * wm, 4.55],
      [15.5 * lm, -0.25 * wm, 2.6],
      [15.5 * lm, 0.25 * wm, 2.6],
      [8.0 * lm, 0.45 * wm, 4.55],
    ],
    'rgba(255,255,255,0.34)'
  );

  // 8. Tomada de ar (Airbox) + Barbatana dorsal (Shark Fin em F2 e F1)
  drawBox(
    -9.5 * lm,
    -1.8 * lm,
    -1.3 * wm,
    1.3 * wm,
    4.9,
    isF3 ? 6.4 : 6.9,
    spec.secondary,
    spec.primary,
    pDark,
    '#020617'
  );
  if (!isF3) {
    drawPoly(
      [
        [-11.6 * lm, 0, 4.8],
        [-3.2 * lm, 0, 6.9],
        [-11.4 * lm, 0, 6.6],
      ],
      spec.accent,
      '#0f172a',
      0.8
    );
  }

  // 9. Cockpit, Capacete do piloto com brilho e Halo
  drawPoly(
    [
      [-1.8 * lm, -1.7 * wm, 4.95],
      [3.6 * lm, -1.4 * wm, 4.95],
      [3.6 * lm, 1.4 * wm, 4.95],
      [-1.8 * lm, 1.7 * wm, 4.95],
    ],
    '#0f172a'
  );
  const helm = proj(0.6 * lm, 0, 5.7);
  targetCtx.beginPath();
  targetCtx.arc(helm.x, helm.y, 3.2, 0, Math.PI * 2);
  targetCtx.fillStyle = spec.helmet;
  targetCtx.fill();
  targetCtx.strokeStyle = '#020617';
  targetCtx.lineWidth = 1.0;
  targetCtx.stroke();
  targetCtx.beginPath();
  targetCtx.arc(helm.x - 0.8, helm.y - 0.9, 1.05, 0, Math.PI * 2);
  targetCtx.fillStyle = 'rgba(255,255,255,0.6)';
  targetCtx.fill();

  const hFront = proj(4.2 * lm, 0, 5.4);
  const hLeft = proj(-1.2 * lm, -1.8 * wm, 5.5);
  const hRight = proj(-1.2 * lm, 1.8 * wm, 5.5);
  targetCtx.strokeStyle = isF3 ? '#cbd5e1' : '#111827';
  targetCtx.lineWidth = 1.8;
  targetCtx.beginPath();
  targetCtx.moveTo(hLeft.x, hLeft.y);
  targetCtx.quadraticCurveTo(hFront.x, hFront.y - 1.5, hRight.x, hRight.y);
  targetCtx.stroke();

  // Espelhos retrovisores (F2 e F1)
  if (!isF3) {
    drawBox(3.5 * lm, 4.6 * lm, -4.4 * wm, -3.2 * wm, 4.2, 4.8, spec.accent, pDark, pDark, '#020617');
    drawBox(3.5 * lm, 4.6 * lm, 3.2 * wm, 4.4 * wm, 4.2, 4.8, spec.accent, pDark, pDark, '#020617');
  }

  // 10. Asa traseira com endplates
  const rwW = isF3 ? 5.0 : isF2 ? 5.6 : 5.8;
  drawBox(
    -16.2 * lm,
    -12.6 * lm,
    -rwW,
    rwW,
    5.4,
    6.7,
    isF2 ? spec.primary : spec.secondary,
    pDark,
    sDark,
    '#020617'
  );
  drawPoly(
    [
      [-15.8 * lm, -(rwW - 0.5), 6.8],
      [-13.4 * lm, -(rwW - 0.5), 6.8],
      [-13.4 * lm, rwW - 0.5, 6.8],
      [-15.8 * lm, rwW - 0.5, 6.8],
    ],
    spec.accent,
    '#020617',
    0.65
  );
  drawBox(
    -16.4 * lm,
    -12.4 * lm,
    -(rwW + 0.3),
    -(rwW - 0.4),
    2.2,
    6.9,
    spec.primary,
    pDark,
    pLight,
    '#020617'
  );
  drawBox(
    -16.4 * lm,
    -12.4 * lm,
    rwW - 0.4,
    rwW + 0.3,
    2.2,
    6.9,
    spec.primary,
    pDark,
    pLight,
    '#020617'
  );

  // 11. Rodas da frente (mais próximas da câmera)
  drawWheel(wheels[2].x, wheels[2].y, wheels[2].r, wheels[2].w);
  drawWheel(wheels[3].x, wheels[3].y, wheels[3].r, wheels[3].w);
}

function getLazySpriteFrame(spec: CarSpriteSpec, frameIdx: number): HTMLCanvasElement {
  const key = `${spec.category}|${spec.primary}|${spec.secondary}|${spec.accent}|${spec.helmet}|${spec.tireColor}`;
  let arr = lazySpriteCache.get(key);
  if (!arr) {
    arr = new Array<HTMLCanvasElement | null>(SPRITE_ANGLES).fill(null);
    lazySpriteCache.set(key, arr);
  }
  const existing = arr[frameIdx];
  if (existing) return existing;

  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const octx = off.getContext('2d');
  if (octx) {
    const yaw = (frameIdx / SPRITE_ANGLES) * Math.PI * 2;
    renderIsoVehicleSprite(octx, spec, yaw);
  }
  arr[frameIdx] = off;
  return off;
}

// ============================================================================
// 4. ESTADO INTERNO DOS CARROS E PARTÍCULAS (FAÍSCAS)
// ============================================================================
interface SimCarState {
  driverName: string;
  code: string;
  isPlayer: boolean;
  primary: string;
  secondary: string;
  accent: string;
  helmet: string;
  tireColor: string;
  t: number;
  laneOffset: number;
  targetLane: number;
  laneVel: number;
  wx: number;
  wy: number;
  yaw: number;
  braking: number;
  pos: number;
  prevPos: number;
  posChange: number;
  posChangeTimer: number;
  screenX: number;
  screenY: number;
  dnf: boolean;
  inPit: boolean;
}

interface SparkParticle {
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export const IsometricRaceCanvas = React.memo(
  React.forwardRef<IsometricRaceCanvasHandle, IsometricRaceCanvasProps>(function IsometricRaceCanvas(
    {
      trackId,
      trackName,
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
    const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    const patternsRef = useRef<{
      asphalt: CanvasPattern | null;
      wetAsphalt: CanvasPattern | null;
      gravel: CanvasPattern | null;
    }>({ asphalt: null, wetAsphalt: null, gravel: null });

    const playerDriverName = useMemo(() => {
      const p = racePositions.find((c) => c.isPlayer);
      return p ? p.driverName : racePositions[0]?.driverName || '';
    }, [racePositions]);

    const [focusedDriverName, setFocusedDriverName] = useState<string>(playerDriverName);
    const [zoomIdx, setZoomIdx] = useState<number>(1); // Default MÉDIO (1.15)
    const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(true);
    const focusedDriverRef = useRef<string>(focusedDriverName);
    focusedDriverRef.current = focusedDriverName;
    const zoomIdxRef = useRef<number>(zoomIdx);
    zoomIdxRef.current = zoomIdx;

    useEffect(() => {
      if (cameraTarget === 'leader') {
        const leader = racePositions.find((c) => c.pos === 1) || racePositions[0];
        if (leader) setFocusedDriverName(leader.driverName);
      } else if (playerDriverName) {
        setFocusedDriverName(playerDriverName);
      }
    }, [cameraTarget, playerDriverName]);

    useEffect(() => {
      if (!playerDriverName) return;
      const exists = racePositions.some((c) => c.driverName === focusedDriverName);
      if (!focusedDriverName || !exists) {
        setFocusedDriverName(playerDriverName);
      }
    }, [playerDriverName, racePositions, focusedDriverName]);

    const teamColorMap = useMemo(() => {
      const map = new Map<string, string>();
      for (let i = 0; i < teams.length; i++) {
        map.set(teams[i].id, teams[i].color);
      }
      return map;
    }, [teams]);
    const teamColorMapRef = useRef(teamColorMap);
    teamColorMapRef.current = teamColorMap;

    const trackData = useMemo(
      () => buildTrackDataForCircuit(trackId, trackName, svgPath, category),
      [trackId, trackName, svgPath, category]
    );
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
    const sparksRef = useRef<SparkParticle[]>([]);
    const simMetaRef = useRef({
      camIsoX: 0,
      camIsoY: 0,
      camVelX: 0,
      camVelY: 0,
      camInitialized: false,
      lastFrameMs: 0,
      raceTime: 0,
      lastProgress: initialLapProgress,
    });

    // Reset camera & cars on track change
    useEffect(() => {
      simMetaRef.current.camInitialized = false;
      simMetaRef.current.camVelX = 0;
      simMetaRef.current.camVelY = 0;
      carStatesMapRef.current.clear();
      sparksRef.current = [];
    }, [trackId, svgPath]);

    const ensureSurfacePatterns = (ctx: CanvasRenderingContext2D) => {
      if (patternsRef.current.asphalt) return;
      // Dry Asphalt Pattern
      const aCanvas = document.createElement('canvas');
      aCanvas.width = 96;
      aCanvas.height = 96;
      const actx = aCanvas.getContext('2d');
      if (actx) {
        actx.fillStyle = '#2d3748';
        actx.fillRect(0, 0, 96, 96);
        for (let i = 0; i < 420; i++) {
          const x = (i * 37) % 96;
          const y = (i * 53) % 96;
          actx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.14)';
          actx.fillRect(x, y, 2, 2);
        }
        patternsRef.current.asphalt = ctx.createPattern(aCanvas, 'repeat');
      }
      // Wet Asphalt Pattern
      const wCanvas = document.createElement('canvas');
      wCanvas.width = 96;
      wCanvas.height = 96;
      const wctx = wCanvas.getContext('2d');
      if (wctx) {
        wctx.fillStyle = '#1e293b';
        wctx.fillRect(0, 0, 96, 96);
        for (let i = 0; i < 420; i++) {
          const x = (i * 37) % 96;
          const y = (i * 53) % 96;
          wctx.fillStyle = i % 3 === 0 ? 'rgba(148, 197, 255, 0.08)' : 'rgba(10, 15, 28, 0.22)';
          wctx.fillRect(x, y, 2, 2);
        }
        patternsRef.current.wetAsphalt = ctx.createPattern(wCanvas, 'repeat');
      }
      // Gravel Trap Pattern
      const gCanvas = document.createElement('canvas');
      gCanvas.width = 64;
      gCanvas.height = 64;
      const gctx = gCanvas.getContext('2d');
      if (gctx) {
        gctx.fillStyle = '#d6c294';
        gctx.fillRect(0, 0, 64, 64);
        for (let i = 0; i < 240; i++) {
          const x = (i * 29) % 64;
          const y = (i * 43) % 64;
          gctx.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 225, 0.22)' : 'rgba(138, 114, 68, 0.18)';
          gctx.fillRect(x, y, 2, 1.5);
        }
        patternsRef.current.gravel = ctx.createPattern(gCanvas, 'repeat');
      }
    };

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

      ensureSurfacePatterns(ctx);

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

      const td = trackDataRef.current;
      const {
        samples,
        cumTime,
        totalTrackLength,
        trackHalfWidth,
        maxLaneOffset,
        carSafeLen,
        carSafeWid,
        finishLineIdx,
        finishLineT,
        pitSide,
        pitStartIdx,
        pitEndIdx,
        gravelZones,
        kerbSegments,
        brakingZones,
        props: trackProps,
        bounds,
        theme,
      } = td;

      const {
        racePositions: liveCars,
        currentLap: curLap,
        totalLaps: maxLaps,
        liveWeather: weather,
        trackFlagState: flagState,
        driverHelmetColor: playerHelmet,
        category: activeCategory,
        isRacing: racingNow,
      } = propsRef.current;
      const colorsMap = teamColorMapRef.current;

      const isWet = weather === 'Chuva' || weather === 'Chuva Leve' || weather === 'Chuva Pesada';
      const isHeavyRain = weather === 'Chuva Pesada' || weather === 'Chuva';

      // =========================================================================
      // STEP 1: UPDATE CARS WITH REALISTIC TIME-PROPORTIONAL DISTANCES & ORGANIC SPEED PROFILE
      //   (1 full lap = referenceLapSeconds; cumTime maps linear lapProgress to brake/accel spline t)
      // =========================================================================
      const refLapSec =
        liveCars.find((c) => typeof c.referenceLapSeconds === 'number' && c.referenceLapSeconds > 15)
          ?.referenceLapSeconds || getDefaultReferenceLapSeconds(activeCategory);

      const statesMap = carStatesMapRef.current;
      const activeList: SimCarState[] = [];

      const activeCumulativeMin = (() => {
        let minT = Infinity;
        for (let i = 0; i < liveCars.length; i++) {
          const c = liveCars[i];
          if (!c.dnf && typeof c.cumulativeTime === 'number' && c.cumulativeTime < minT) {
            minT = c.cumulativeTime;
          }
        }
        return Number.isFinite(minT) ? minT : 0;
      })();

      const resolveCarGapsSec = (car: LiveRaceCar) => {
        const parsedGap = parseGapToSeconds(car.gap);
        const endGap =
          typeof car.gapSeconds === 'number' && Number.isFinite(car.gapSeconds)
            ? Math.max(0, car.gapSeconds)
            : parsedGap !== null
            ? parsedGap
            : Math.max(0, (car.cumulativeTime ?? 0) - activeCumulativeMin);

        const startGap =
          typeof car.prevGapSeconds === 'number' && Number.isFinite(car.prevGapSeconds)
            ? Math.max(0, car.prevGapSeconds)
            : endGap;

        return { startGap, endGap };
      };

      const preCars = liveCars.map((car) => {
        const existing = statesMap.get(car.driverName);
        if (car.dnf) {
          const frozenOffset = existing
            ? Math.max(
                0,
                (((lapProgress - splineTToTimeFraction(cumTime, finishLineIdx, existing.t)) % 1) + 1) % 1
              )
            : (car.prevGapSeconds ?? car.gapSeconds ?? car.pos * 0.5) / refLapSec;
          const frozenT = existing
            ? existing.t
            : timeFractionToSplineT(cumTime, finishLineIdx, -frozenOffset);
          return {
            car,
            startOffset: frozenOffset,
            endOffset: frozenOffset,
            currentOffset: frozenOffset,
            t: frozenT,
          };
        }

        const { startGap, endGap } = resolveCarGapsSec(car);
        const startOffset = startGap / refLapSec;
        const endOffset = endGap / refLapSec;
        const isOvertakingOrGaining =
          flagState !== 'sc' &&
          !car.inPit &&
          (endOffset < startOffset || (car.prevPos || car.pos) > car.pos);
        // Brief slipstream acceleration burst during the lap when closing in / overtaking from behind
        const effProgress = isOvertakingOrGaining
          ? Math.min(1, lapProgress + Math.sin(lapProgress * Math.PI) * 0.18)
          : lapProgress;
        const currentOffset = startOffset + (endOffset - startOffset) * effProgress;
        const timeFrac = (((lapProgress - currentOffset) % 1) + 1) % 1;
        const t = timeFractionToSplineT(cumTime, finishLineIdx, timeFrac);
        return { car, startOffset, endOffset, currentOffset, t };
      });

      const sortedByOffset = [...preCars].sort((a, b) => {
        if (Boolean(a.car.dnf) !== Boolean(b.car.dnf)) return a.car.dnf ? 1 : -1;
        return a.currentOffset - b.currentOffset;
      });
      const rankMap = new Map<string, number>();
      sortedByOffset.forEach((item, idx) => rankMap.set(item.car.driverName, idx + 1));

      // Under Safety Car, keep non-pit cars in a clean single-file train behind the SC
      // instead of bunching 4-wide when intervals drop to 0.25s (< 1 visual car length)
      if (flagState === 'sc') {
        const minScSpacingTime = (carSafeLen * 1.55) / Math.max(1, totalTrackLength);
        let prevOffset = -Infinity;
        for (let i = 0; i < sortedByOffset.length; i++) {
          const entry = sortedByOffset[i];
          if (entry.car.dnf || entry.car.inPit) continue;
          if (prevOffset > -Infinity && entry.currentOffset < prevOffset + minScSpacingTime) {
            entry.currentOffset = prevOffset + minScSpacingTime;
            const scCarTimeFrac = (((lapProgress - entry.currentOffset) % 1) + 1) % 1;
            entry.t = timeFractionToSplineT(cumTime, finishLineIdx, scCarTimeFrac);
          }
          prevOffset = entry.currentOffset;
        }
      }

      const pitStartT = pitStartIdx / NUM_SPLINE_SAMPLES;
      const pitEndT = pitEndIdx / NUM_SPLINE_SAMPLES;
      const gridLatOffset = Math.round(trackHalfWidth * 0.28);

      for (let i = 0; i < preCars.length; i++) {
        const { car, startOffset, endOffset, t } = preCars[i];
        const currSample = getSampleAtT(samples, t);
        const lookAheadSample = getSampleAtT(samples, t + 0.007);
        const h = hashString(car.driverName);
        const primary = colorsMap.get(car.teamId) || (car.isPlayer ? '#ec4899' : '#2563eb');
        const livery = getTeamLiveryPalette(primary, car.teamId);
        const tireColor = TIRE_RING_COLORS[car.tireCompound] || '#eab308';
        const helmet = car.isPlayer
          ? playerHelmet
          : RIVAL_HELMET_PALETTE[h % RIVAL_HELMET_PALETTE.length];
        const livePos = rankMap.get(car.driverName) ?? car.pos;

        let st = statesMap.get(car.driverName);
        if (!st) {
          const gridLane = car.pos % 2 === 0 ? gridLatOffset : -gridLatOffset;
          st = {
            driverName: car.driverName,
            code: getDriverCode(car.driverName),
            isPlayer: car.isPlayer,
            primary,
            secondary: livery.secondary,
            accent: livery.accent,
            helmet,
            tireColor,
            t,
            laneOffset: gridLane,
            targetLane: gridLane,
            laneVel: 0,
            wx: currSample.x + currSample.nx * gridLane,
            wy: currSample.y + currSample.ny * gridLane,
            yaw: Math.atan2(currSample.ty, currSample.tx),
            braking: 0,
            pos: livePos,
            prevPos: livePos,
            posChange: 0,
            posChangeTimer: 0,
            screenX: 0,
            screenY: 0,
            dnf: Boolean(car.dnf),
            inPit: Boolean(car.inPit),
          };
          statesMap.set(car.driverName, st);
        }

        if (st.pos !== livePos) {
          st.posChange = st.pos - livePos;
          st.posChangeTimer = 2.5;
          st.prevPos = st.pos;
          st.pos = livePos;
        } else if (st.posChangeTimer > 0) {
          st.posChangeTimer = Math.max(0, st.posChangeTimer - dt);
          if (st.posChangeTimer === 0) st.posChange = 0;
        }

        st.primary = primary;
        st.secondary = livery.secondary;
        st.accent = livery.accent;
        st.helmet = helmet;
        st.tireColor = tireColor;
        st.isPlayer = car.isPlayer;
        st.t = t;
        st.dnf = Boolean(car.dnf);
        st.inPit = Boolean(car.inPit);

        // Single-file ideal Out -> Apex -> Out racing line; only pull side-by-side when actually battling
        let desiredLane = lookAheadSample.idealLane;
        let maxLaneClamp = maxLaneOffset;

        const inPitLaneWindow =
          car.inPit &&
          t >= Math.max(0, pitStartT - 0.015) &&
          t <= Math.min(1, pitEndT + 0.015);

        if (inPitLaneWindow) {
          desiredLane = pitSide * (trackHalfWidth + 24);
          maxLaneClamp = trackHalfWidth + 28;
        } else if (car.inPit) {
          desiredLane = pitSide * (trackHalfWidth - 10);
        } else if (car.dnf) {
          desiredLane = (h % 2 === 0 ? -1 : 1) * (trackHalfWidth - 4);
        } else {
          // Maintain safe lateral margin & pull alongside when within ~1s behind a car ahead
          const closingRate = startOffset - endOffset; // positive means gaining time on leader
          const oneSecTrackDist = totalTrackLength / Math.max(20, refLapSec);
          for (let j = 0; j < preCars.length; j++) {
            if (i === j || preCars[j].car.dnf) continue;
            const otherSt = statesMap.get(preCars[j].car.driverName);
            const otherLane = otherSt ? otherSt.laneOffset : lookAheadSample.idealLane;
            const longDist = signedTrackDelta(t, preCars[j].t) * totalTrackLength;
            const latDiff = st.laneOffset - otherLane;
            const latDist = Math.abs(latDiff);
            const isClosingOrOvertaking =
              closingRate > preCars[j].startOffset - preCars[j].endOffset - 0.002 ||
              (car.prevPos || car.pos) > car.pos;

            if (
              flagState !== 'sc' &&
              longDist > -carSafeLen * 0.85 &&
              longDist < Math.max(carSafeLen * 3.4, oneSecTrackDist * 0.85) &&
              latDist < carSafeWid + 6.0 &&
              isClosingOrOvertaking
            ) {
              const passSide = otherLane > 0 ? -1 : 1;
              desiredLane = otherLane + passSide * (carSafeWid + 5.5);
            } else if (Math.abs(longDist) < carSafeLen + 8 && latDist < carSafeWid + 3.0) {
              const pushDir = latDiff >= 0 ? 1 : -1;
              desiredLane = otherLane + pushDir * (carSafeWid + 3.2);
            }
          }
        }

        st.targetLane = Math.max(-maxLaneClamp, Math.min(maxLaneClamp, desiredLane));

        // 2nd-Order Spring-Damper Lateral Motion
        const springK = 22.0;
        const dampingC = 8.8;
        const laneAcc = (st.targetLane - st.laneOffset) * springK - st.laneVel * dampingC;
        st.laneVel += laneAcc * dt;
        st.laneOffset = Math.max(
          -maxLaneClamp,
          Math.min(maxLaneClamp, st.laneOffset + st.laneVel * dt)
        );

        // Corner braking light detection
        const upcomingSpeedDrop = currSample.idealSpeed - lookAheadSample.idealSpeed;
        st.braking = upcomingSpeedDrop > 6 || Math.abs(currSample.curvature) > 0.28 ? 0.85 : 0;

        activeList.push(st);
      }

      // Hard anti-contact lateral separation pass so cars never overlap
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < activeList.length; i++) {
          for (let j = i + 1; j < activeList.length; j++) {
            const a = activeList[i];
            const b = activeList[j];
            if (a.dnf || b.dnf || a.inPit || b.inPit) continue;
            const dLong = signedTrackDelta(a.t, b.t) * totalTrackLength;
            const absLong = Math.abs(dLong);
            const dLat = b.laneOffset - a.laneOffset;
            const absLat = Math.abs(dLat);
            if (absLong < carSafeLen && absLat < carSafeWid) {
              const push = (carSafeWid - absLat) * 0.55;
              const dir = dLat >= 0 ? 1 : -1;
              a.laneOffset = Math.max(-maxLaneOffset, Math.min(maxLaneOffset, a.laneOffset - dir * push));
              b.laneOffset = Math.max(-maxLaneOffset, Math.min(maxLaneOffset, b.laneOffset + dir * push));
            }
          }
        }
      }

      // Update world coordinates, smooth yaw & titanium floor sparks
      const sparks = sparksRef.current;
      for (let i = 0; i < activeList.length; i++) {
        const car = activeList[i];
        const sample = getSampleAtT(samples, car.t);
        const newWx = sample.x + sample.nx * car.laneOffset;
        const newWy = sample.y + sample.ny * car.laneOffset;

        const moveDx = newWx - car.wx;
        const moveDy = newWy - car.wy;
        const moveDist = Math.hypot(moveDx, moveDy);

        if (moveDist > 0.08 && moveDist < 220) {
          const targetYaw = Math.atan2(moveDy, moveDx);
          let diff = targetYaw - car.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          car.yaw += diff * Math.min(1, dt * 14);
        } else {
          const tangentYaw = Math.atan2(sample.ty, sample.tx);
          let diff = tangentYaw - car.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          car.yaw += diff * Math.min(1, dt * 14);
        }
        car.wx = newWx;
        car.wy = newWy;

        // Titanium sparks at high speed on straights (formula cars only, dry track)
        if (
          racingNow &&
          !isWet &&
          !car.dnf &&
          activeCategory !== 'kart' &&
          sample.idealSpeed > 224 &&
          sparks.length < 90 &&
          Math.random() < 0.14 * dt * 60
        ) {
          sparks.push({
            wx: car.wx - Math.cos(car.yaw) * 7,
            wy: car.wy - Math.sin(car.yaw) * 7,
            wz: 1.5,
            vx: -Math.cos(car.yaw) * 35 + (Math.random() - 0.5) * 18,
            vy: -Math.sin(car.yaw) * 35 + (Math.random() - 0.5) * 18,
            vz: 8 + Math.random() * 14,
            life: 0.16 + Math.random() * 0.14,
          });
        }
      }

      for (let s = sparks.length - 1; s >= 0; s--) {
        const sp = sparks[s];
        sp.wx += sp.vx * dt;
        sp.wy += sp.vy * dt;
        sp.wz = Math.max(0, sp.wz + sp.vz * dt);
        sp.vz -= 65 * dt;
        sp.life -= dt;
        if (sp.life <= 0) sparks.splice(s, 1);
      }

      // Live ranked cars for Scoring Tower & Jumbotron
      const rankedActive = [...activeList].sort((a, b) => a.pos - b.pos);

      // =========================================================================
      // STEP 2: STRICT SCREEN-CENTER LOCK ON FOCUSED / MAIN PLAYER CAR
      // =========================================================================
      const focusName = focusedDriverRef.current;
      const focusedCar =
        activeList.find((c) => c.driverName === focusName) ||
        activeList.find((c) => c.isPlayer) ||
        activeList[0];

      if (focusedCar) {
        const targetIso = worldToIso(focusedCar.wx, focusedCar.wy, 0);
        meta.camIsoX = targetIso.x;
        meta.camIsoY = targetIso.y;
        meta.camVelX = 0;
        meta.camVelY = 0;
        meta.camInitialized = true;
      }

      const zoom = ZOOM_PRESETS[zoomIdxRef.current] || 1.15;

      function toScreen(wx: number, wy: number, wz = 0) {
        const iso = worldToIso(wx, wy, wz);
        return {
          x: viewW * 0.5 + (iso.x - meta.camIsoX) * zoom,
          y: viewH * 0.5 + (iso.y - meta.camIsoY) * zoom,
        };
      }

      // =========================================================================
      // STEP 3: DRAW TERRAIN BACKGROUND (GRASS / DESERT / STREET + HORIZON HILLS)
      // =========================================================================
      const baseBg =
        theme === 'desert'
          ? isWet
            ? '#9d8761'
            : '#c7ae7e'
          : theme === 'street'
          ? isWet
            ? '#3b4a3e'
            : '#4a6b48'
          : isWet
          ? '#3b7029'
          : '#4e9137';
      const tileBg =
        theme === 'desert'
          ? isWet
            ? '#917b56'
            : '#bda272'
          : theme === 'street'
          ? isWet
            ? '#344237'
            : '#436341'
          : isWet
          ? '#427c2e'
          : '#569c3d';

      ctx.fillStyle = baseBg;
      ctx.fillRect(0, 0, viewW, viewH);

      const tile = 90;
      const tilePad = 630;
      const startX = Math.floor((bounds.minX - tilePad) / tile) * tile;
      const endX = Math.ceil((bounds.maxX + tilePad) / tile) * tile;
      const startY = Math.floor((bounds.minY - tilePad) / tile) * tile;
      const endY = Math.ceil((bounds.maxY + tilePad) / tile) * tile;

      ctx.fillStyle = tileBg;
      for (let gx = startX; gx < endX; gx += tile) {
        for (let gy = startY; gy < endY; gy += tile) {
          const ix = Math.floor(gx / tile);
          const iy = Math.floor(gy / tile);
          if (((ix + iy) & 1) !== 0) continue;

          const p0 = toScreen(gx, gy);
          if (p0.x < -220 || p0.x > viewW + 220 || p0.y < -180 || p0.y > viewH + 180) continue;
          const p1 = toScreen(gx + tile, gy);
          const p2 = toScreen(gx + tile, gy + tile);
          const p3 = toScreen(gx, gy + tile);

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Stylized horizon hills / desert dunes
      const hillColor =
        theme === 'desert'
          ? '#b29463'
          : theme === 'street'
          ? '#355337'
          : isWet
          ? '#2e5921'
          : '#3e7c2b';
      const hills = [
        { wx: bounds.minX - 240, wy: bounds.minY - 260, r: 220 },
        { wx: (bounds.minX + bounds.maxX) * 0.5 - 220, wy: bounds.minY - 340, r: 260 },
        { wx: (bounds.minX + bounds.maxX) * 0.5 + 240, wy: bounds.minY - 290, r: 240 },
        { wx: bounds.maxX + 200, wy: bounds.minY - 190, r: 210 },
      ];
      ctx.fillStyle = hillColor;
      for (const h of hills) {
        const p = toScreen(h.wx, h.wy);
        const rx = h.r * zoom;
        const ry = h.r * 0.42 * zoom;
        if (p.x + rx < 0 || p.x - rx > viewW || p.y + ry < 0 || p.y - ry > viewH) continue;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // =========================================================================
      // STEP 4: DRAW TRACK SURFACE (GRAVEL, PIT LANE, ASPHALT, RUBBER, KERBS, GRID, FINISH)
      // =========================================================================
      // 4.1 Gravel Traps
      for (const gz of gravelZones) {
        ctx.beginPath();
        const innerDist = trackHalfWidth + 3;
        const outerDist = trackHalfWidth + 33;
        for (let idx = gz.start; idx <= gz.end; idx += 2) {
          const s = samples[idx % NUM_SPLINE_SAMPLES];
          const p = toScreen(
            s.x + s.nx * gz.side * innerDist,
            s.y + s.ny * gz.side * innerDist
          );
          if (idx === gz.start) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        for (let idx = gz.end; idx >= gz.start; idx -= 2) {
          const s = samples[idx % NUM_SPLINE_SAMPLES];
          const p = toScreen(
            s.x + s.nx * gz.side * outerDist,
            s.y + s.ny * gz.side * outerDist
          );
          ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fillStyle = patternsRef.current.gravel || '#d6c294';
        ctx.fill();
        ctx.strokeStyle = 'rgba(133, 108, 62, 0.45)';
        ctx.lineWidth = Math.max(1, 1.5 * zoom);
        ctx.stroke();
      }

      // 4.2 Pit Lane Asphalt Parallel to Main Straight
      ctx.beginPath();
      for (let idx = pitStartIdx; idx <= pitEndIdx; idx += 3) {
        const s = samples[idx % NUM_SPLINE_SAMPLES];
        const p = toScreen(
          s.x + s.nx * pitSide * (trackHalfWidth + 12),
          s.y + s.ny * pitSide * (trackHalfWidth + 12)
        );
        if (idx === pitStartIdx) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      for (let idx = pitEndIdx; idx >= pitStartIdx; idx -= 3) {
        const s = samples[idx % NUM_SPLINE_SAMPLES];
        const p = toScreen(
          s.x + s.nx * pitSide * (trackHalfWidth + 38),
          s.y + s.ny * pitSide * (trackHalfWidth + 38)
        );
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = '#334155';
      ctx.fill();

      // Painted Pit Boxes
      for (let idx = pitStartIdx + 8; idx <= pitEndIdx - 12; idx += 22) {
        const s0 = samples[idx % NUM_SPLINE_SAMPLES];
        const s1 = samples[(idx + 12) % NUM_SPLINE_SAMPLES];
        const p0 = toScreen(
          s0.x + s0.nx * pitSide * (trackHalfWidth + 24),
          s0.y + s0.ny * pitSide * (trackHalfWidth + 24)
        );
        const p1 = toScreen(
          s1.x + s1.nx * pitSide * (trackHalfWidth + 24),
          s1.y + s1.ny * pitSide * (trackHalfWidth + 24)
        );
        const p2 = toScreen(
          s1.x + s1.nx * pitSide * (trackHalfWidth + 36),
          s1.y + s1.ny * pitSide * (trackHalfWidth + 36)
        );
        const p3 = toScreen(
          s0.x + s0.nx * pitSide * (trackHalfWidth + 36),
          s0.y + s0.ny * pitSide * (trackHalfWidth + 36)
        );
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
        ctx.lineWidth = Math.max(1, 1.3 * zoom);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.stroke();
      }

      // 4.3 Outer Track Verge Strip
      ctx.beginPath();
      for (let i = 0; i <= NUM_SPLINE_SAMPLES; i += 3) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const p = toScreen(
          s.x + s.nx * (trackHalfWidth + 4.5),
          s.y + s.ny * (trackHalfWidth + 4.5)
        );
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      for (let i = NUM_SPLINE_SAMPLES; i >= 0; i -= 3) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const p = toScreen(
          s.x - s.nx * (trackHalfWidth + 4.5),
          s.y - s.ny * (trackHalfWidth + 4.5)
        );
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = theme === 'desert' ? '#9c8359' : theme === 'street' ? '#475569' : '#3d742c';
      ctx.fill();

      // 4.4 Main Textured Asphalt Surface
      ctx.beginPath();
      for (let i = 0; i <= NUM_SPLINE_SAMPLES; i += 3) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const p = toScreen(s.x + s.nx * trackHalfWidth, s.y + s.ny * trackHalfWidth);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      for (let i = NUM_SPLINE_SAMPLES; i >= 0; i -= 3) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const p = toScreen(s.x - s.nx * trackHalfWidth, s.y - s.ny * trackHalfWidth);
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = isWet
        ? patternsRef.current.wetAsphalt || '#1e293b'
        : patternsRef.current.asphalt || '#2d3748';
      ctx.fill();

      // 4.5 Rubbered Ideal Racing Line Groove
      ctx.beginPath();
      for (let i = 0; i <= NUM_SPLINE_SAMPLES; i += 4) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const p = toScreen(s.x + s.nx * s.idealLane, s.y + s.ny * s.idealLane);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = isWet ? 'rgba(148, 197, 255, 0.14)' : 'rgba(15, 23, 42, 0.24)';
      ctx.lineWidth = Math.max(4, 15 * zoom);
      ctx.stroke();

      // 4.6 Braking Zone Rubber Marks
      for (const bz of brakingZones) {
        ctx.beginPath();
        for (let k = 0; k <= 14; k++) {
          const idx = (bz.start + k * 2) % NUM_SPLINE_SAMPLES;
          const s = samples[idx];
          const p = toScreen(s.x + s.nx * s.idealLane, s.y + s.ny * s.idealLane);
          if (k === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = 'rgba(10, 15, 28, 0.34)';
        ctx.lineWidth = Math.max(3, 10 * zoom);
        ctx.stroke();
      }

      // 4.7 Crisp White Track Limit Edge Lines
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = Math.max(1.2, 2.0 * zoom);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        for (let i = 0; i <= NUM_SPLINE_SAMPLES; i += 3) {
          const s = samples[i % NUM_SPLINE_SAMPLES];
          const p = toScreen(
            s.x + s.nx * side * (trackHalfWidth - 2.2),
            s.y + s.ny * side * (trackHalfWidth - 2.2)
          );
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // 4.8 Red & White Apex Kerbs
      for (let k = 0; k < kerbSegments.length; k += 2) {
        const seg = kerbSegments[k];
        const s0 = samples[seg.idx % NUM_SPLINE_SAMPLES];
        const s1 = samples[(seg.idx + 3) % NUM_SPLINE_SAMPLES];
        const inD = trackHalfWidth - 1.5;
        const outD = trackHalfWidth + 5.2;

        const p0 = toScreen(s0.x + s0.nx * seg.side * inD, s0.y + s0.ny * seg.side * inD);
        const p1 = toScreen(s1.x + s1.nx * seg.side * inD, s1.y + s1.ny * seg.side * inD);
        const p2 = toScreen(s1.x + s1.nx * seg.side * outD, s1.y + s1.ny * seg.side * outD);
        const p3 = toScreen(s0.x + s0.nx * seg.side * outD, s0.y + s0.ny * seg.side * outD);

        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fillStyle = seg.color;
        ctx.fill();
      }

      // 4.9 Starting Grid White Brackets
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = Math.max(1, 1.8 * zoom);
      const gridStepDist = Math.max(20, carSafeLen * 0.92);
      for (let g = 0; g < 12; g++) {
        const gt = finishLineT - 0.008 - (g * gridStepDist) / totalTrackLength;
        const s = getSampleAtT(samples, gt);
        const lat = g % 2 === 0 ? -gridLatOffset : gridLatOffset;
        const bx = s.x + s.nx * lat;
        const by = s.y + s.ny * lat;

        const fl = toScreen(bx + s.tx * 7 - s.nx * 5.5, by + s.ty * 7 - s.ny * 5.5);
        const fr = toScreen(bx + s.tx * 7 + s.nx * 5.5, by + s.ty * 7 + s.ny * 5.5);
        const bl = toScreen(bx + s.tx * 1 - s.nx * 5.5, by + s.ty * 1 - s.ny * 5.5);
        const br = toScreen(bx + s.tx * 1 + s.nx * 5.5, by + s.ty * 1 + s.ny * 5.5);
        ctx.beginPath();
        ctx.moveTo(bl.x, bl.y);
        ctx.lineTo(fl.x, fl.y);
        ctx.lineTo(fr.x, fr.y);
        ctx.lineTo(br.x, br.y);
        ctx.stroke();
      }

      // 4.10 Checkered 2x10 Start/Finish Line
      const fin = samples[finishLineIdx];
      const cols = 10;
      const rows = 2;
      const cellW = (trackHalfWidth * 2 - 6) / cols;
      const cellL = 4.5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lat0 = -(trackHalfWidth - 3) + c * cellW;
          const lat1 = lat0 + cellW;
          const lon0 = (r - 1) * cellL;
          const lon1 = lon0 + cellL;

          const p0 = toScreen(
            fin.x + fin.nx * lat0 + fin.tx * lon0,
            fin.y + fin.ny * lat0 + fin.ty * lon0
          );
          const p1 = toScreen(
            fin.x + fin.nx * lat1 + fin.tx * lon0,
            fin.y + fin.ny * lat1 + fin.ty * lon0
          );
          const p2 = toScreen(
            fin.x + fin.nx * lat1 + fin.tx * lon1,
            fin.y + fin.ny * lat1 + fin.ty * lon1
          );
          const p3 = toScreen(
            fin.x + fin.nx * lat0 + fin.tx * lon1,
            fin.y + fin.ny * lat0 + fin.ty * lon1
          );

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.closePath();
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
          ctx.fill();
        }
      }

      // =========================================================================
      // STEP 5: DRAW ORIENTED 3D PROPS & CARS SORTED BY ISOMETRIC DEPTH (wx + wy)
      // =========================================================================
      function drawOrientedBox(
        bx: number,
        by: number,
        tx: number,
        ty: number,
        halfL: number,
        halfW: number,
        z0: number,
        z1: number,
        topCol: string,
        sideCol1: string,
        sideCol2: string,
        strokeCol: string | null = null
      ) {
        if (!ctx) return;
        const nx = -ty;
        const ny = tx;
        const c0: [number, number] = [bx - tx * halfL - nx * halfW, by - ty * halfL - ny * halfW];
        const c1: [number, number] = [bx + tx * halfL - nx * halfW, by + ty * halfL - ny * halfW];
        const c2: [number, number] = [bx + tx * halfL + nx * halfW, by + ty * halfL + ny * halfW];
        const c3: [number, number] = [bx - tx * halfL + nx * halfW, by - ty * halfL + ny * halfW];

        const b = [c0, c1, c2, c3].map((p) => toScreen(p[0], p[1], z0));
        const t = [c0, c1, c2, c3].map((p) => toScreen(p[0], p[1], z1));

        const sides = [
          { i0: 0, i1: 1, col: sideCol1, y: (b[0].y + b[1].y) * 0.5 },
          { i0: 1, i1: 2, col: sideCol2, y: (b[1].y + b[2].y) * 0.5 },
          { i0: 2, i1: 3, col: sideCol1, y: (b[2].y + b[3].y) * 0.5 },
          { i0: 3, i1: 0, col: sideCol2, y: (b[3].y + b[0].y) * 0.5 },
        ];
        sides.sort((a, bSide) => a.y - bSide.y);

        for (let k = 2; k < 4; k++) {
          const s = sides[k];
          ctx.beginPath();
          ctx.moveTo(b[s.i0].x, b[s.i0].y);
          ctx.lineTo(b[s.i1].x, b[s.i1].y);
          ctx.lineTo(t[s.i1].x, t[s.i1].y);
          ctx.lineTo(t[s.i0].x, t[s.i0].y);
          ctx.closePath();
          ctx.fillStyle = s.col;
          ctx.fill();
          if (strokeCol) {
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.moveTo(t[0].x, t[0].y);
        ctx.lineTo(t[1].x, t[1].y);
        ctx.lineTo(t[2].x, t[2].y);
        ctx.lineTo(t[3].x, t[3].y);
        ctx.closePath();
        ctx.fillStyle = topCol;
        ctx.fill();
        if (strokeCol) {
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      const categoryLiveTag =
        activeCategory === 'kart'
          ? 'KART'
          : activeCategory === 'f3'
          ? 'F3 LIVE'
          : activeCategory === 'f2'
          ? 'F2 LIVE'
          : 'F1 LIVE';

      function drawTrackProp(prop: TrackProp) {
        if (!ctx) return;
        const center = toScreen(prop.wx, prop.wy, 0);
        if (
          center.x < -280 ||
          center.x > viewW + 280 ||
          center.y < -260 ||
          center.y > viewH + 260
        ) {
          return;
        }

        if (prop.type === 'tire_barrier') {
          const r = 4.2 * zoom;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
          ctx.beginPath();
          ctx.ellipse(center.x + 2 * zoom, center.y + 1.5 * zoom, r * 1.45, r * 0.9, 0, 0, Math.PI * 2);
          ctx.fill();

          for (let layer = 0; layer < 2; layer++) {
            const p = toScreen(prop.wx, prop.wy, layer * 3.8);
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, r, r * 0.65, 0, 0, Math.PI * 2);
            ctx.fillStyle = prop.color;
            ctx.fill();
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1.0;
            ctx.stroke();

            ctx.beginPath();
            ctx.ellipse(p.x, p.y, r * 0.42, r * 0.28, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#0f172a';
            ctx.fill();
          }
        } else if (prop.type === 'tecpro') {
          const sideCol = prop.color === '#dc2626' ? '#991b1b' : '#cbd5e1';
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            7.5,
            4.2,
            0,
            7.5,
            prop.color,
            sideCol,
            '#64748b',
            '#0f172a'
          );
        } else if (prop.type === 'concrete_wall') {
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            13.5,
            2.2,
            0,
            6.2,
            '#cbd5e1',
            '#94a3b8',
            '#64748b',
            '#475569'
          );
          if (prop.hasScuff) {
            const sc = toScreen(prop.wx, prop.wy, 3.2);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
            ctx.fillRect(sc.x - 4 * zoom, sc.y - 1.2 * zoom, 8 * zoom, 2.2 * zoom);
          }
        } else if (prop.type === 'catch_fence') {
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            13.5,
            2.2,
            0,
            6.2,
            '#cbd5e1',
            '#94a3b8',
            '#64748b'
          );
          const pA0 = toScreen(prop.wx - prop.tx * 13, prop.wy - prop.ty * 13, 6);
          const pA1 = toScreen(prop.wx - prop.tx * 13, prop.wy - prop.ty * 13, 23);
          const pB0 = toScreen(prop.wx + prop.tx * 13, prop.wy + prop.ty * 13, 6);
          const pB1 = toScreen(prop.wx + prop.tx * 13, prop.wy + prop.ty * 13, 23);

          ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
          ctx.lineWidth = Math.max(0.8, 1.1 * zoom);
          ctx.beginPath();
          ctx.moveTo(pA0.x, pA0.y);
          ctx.lineTo(pA1.x, pA1.y);
          ctx.moveTo(pB0.x, pB0.y);
          ctx.lineTo(pB1.x, pB1.y);
          ctx.moveTo(pA1.x, pA1.y);
          ctx.lineTo(pB1.x, pB1.y);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(203, 213, 225, 0.36)';
          ctx.lineWidth = 0.8;
          for (let h = 1; h <= 3; h++) {
            const f = h / 4;
            ctx.beginPath();
            ctx.moveTo(pA0.x + (pA1.x - pA0.x) * f, pA0.y + (pA1.y - pA0.y) * f);
            ctx.lineTo(pB0.x + (pB1.x - pB0.x) * f, pB0.y + (pB1.y - pB0.y) * f);
            ctx.stroke();
          }
        } else if (prop.type === 'brake_board') {
          const post = toScreen(prop.wx, prop.wy, 10);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = Math.max(1, 1.5 * zoom);
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(post.x, post.y);
          ctx.stroke();

          const bw = 9 * zoom;
          const bh = 10 * zoom;
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(post.x - bw * 0.5, post.y - bh * 0.5, bw, bh);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.strokeRect(post.x - bw * 0.5, post.y - bh * 0.5, bw, bh);
          ctx.fillStyle = '#0f172a';
          ctx.font = `700 ${Math.max(7, Math.round(7.5 * zoom))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(prop.label, post.x, post.y + 0.5);
        } else if (prop.type === 'pit_wall') {
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            13,
            3.8,
            0,
            7.2,
            '#1e293b',
            '#0f172a',
            '#334155',
            '#020617'
          );
          for (let k = -1; k <= 1; k++) {
            const ex = prop.wx + prop.tx * k * 6.5;
            const ey = prop.wy + prop.ty * k * 6.5;
            const mon = toScreen(ex, ey, 11.2);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(mon.x - 2.2 * zoom, mon.y - 2 * zoom, 4.4 * zoom, 3 * zoom);
            const head = toScreen(ex + prop.nx * 2.5, ey + prop.ny * 2.5, 10.5);
            ctx.fillStyle = '#f1f5f9';
            ctx.beginPath();
            ctx.arc(head.x, head.y, 1.8 * zoom, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (prop.type === 'pit_garage') {
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            21,
            14,
            0,
            22,
            '#e2e8f0',
            '#334155',
            '#1e293b',
            '#0f172a'
          );
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            21.2,
            14.2,
            18.5,
            22,
            prop.teamColor,
            prop.teamColor,
            shadeColor(prop.teamColor, -20)
          );
          const door = toScreen(prop.wx + prop.nx * 14.3, prop.wy + prop.ny * 14.3, 8);
          ctx.fillStyle = 'rgba(186, 230, 253, 0.82)';
          ctx.fillRect(door.x - 9 * zoom, door.y - 6 * zoom, 18 * zoom, 11 * zoom);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(door.x - 4 * zoom, door.y + 1 * zoom, 6 * zoom, 3.5 * zoom);

          const roof = toScreen(prop.wx, prop.wy, 22);
          const peak = toScreen(prop.wx, prop.wy, 33);
          const rL = toScreen(prop.wx - prop.tx * 13, prop.wy - prop.ty * 13, 22);
          const rR = toScreen(prop.wx + prop.tx * 13, prop.wy + prop.ty * 13, 22);
          ctx.beginPath();
          ctx.moveTo(rL.x, rL.y);
          ctx.lineTo(peak.x, peak.y);
          ctx.lineTo(rR.x, rR.y);
          ctx.lineTo(roof.x, roof.y + 3 * zoom);
          ctx.closePath();
          ctx.fillStyle = '#f8fafc';
          ctx.fill();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (prop.type === 'gantry') {
          const dist = trackHalfWidth + 9;
          const pL0 = toScreen(prop.wx - prop.nx * dist, prop.wy - prop.ny * dist, 0);
          const pL1 = toScreen(prop.wx - prop.nx * dist, prop.wy - prop.ny * dist, 38);
          const pR0 = toScreen(prop.wx + prop.nx * dist, prop.wy + prop.ny * dist, 0);
          const pR1 = toScreen(prop.wx + prop.nx * dist, prop.wy + prop.ny * dist, 38);

          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = Math.max(2.5, 4.5 * zoom);
          ctx.beginPath();
          ctx.moveTo(pL0.x, pL0.y);
          ctx.lineTo(pL1.x, pL1.y);
          ctx.moveTo(pR0.x, pR0.y);
          ctx.lineTo(pR1.x, pR1.y);
          ctx.stroke();

          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = Math.max(6, 11 * zoom);
          ctx.beginPath();
          ctx.moveTo(pL1.x, pL1.y);
          ctx.lineTo(pR1.x, pR1.y);
          ctx.stroke();

          for (let l = 0; l < 5; l++) {
            const frac = 0.25 + (l / 4) * 0.5;
            const lx = pL1.x + (pR1.x - pL1.x) * frac;
            const ly = pL1.y + (pR1.y - pL1.y) * frac;
            ctx.beginPath();
            ctx.arc(lx, ly, Math.max(1.8, 2.8 * zoom), 0, Math.PI * 2);
            ctx.fillStyle = flagState === 'green' ? '#22c55e' : '#facc15';
            ctx.fill();
          }

          const midX = (pL1.x + pR1.x) * 0.5;
          const midY = (pL1.y + pR1.y) * 0.5 - 8 * zoom;
          ctx.fillStyle = '#020617';
          ctx.fillRect(midX - 18 * zoom, midY - 6 * zoom, 36 * zoom, 11 * zoom);
          ctx.fillStyle = '#38bdf8';
          ctx.font = `700 ${Math.max(7, Math.round(7.5 * zoom))}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(formatRaceClock(meta.raceTime), midX, midY);
        } else if (prop.type === 'scoring_tower') {
          drawOrientedBox(
            prop.wx,
            prop.wy,
            1,
            0,
            8,
            8,
            0,
            74,
            '#0f172a',
            '#1e293b',
            '#020617',
            '#475569'
          );
          const top = toScreen(prop.wx, prop.wy, 68);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(top.x - 11 * zoom, top.y - 4 * zoom, 22 * zoom, 6 * zoom);
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 ${Math.max(6, Math.round(6.5 * zoom))}px monospace`;
          ctx.textAlign = 'center';
          ctx.fillText(categoryLiveTag, top.x, top.y + 1 * zoom);

          for (let k = 0; k < Math.min(6, rankedActive.length); k++) {
            const row = toScreen(prop.wx, prop.wy, 56 - k * 8.5);
            ctx.fillStyle = rankedActive[k].primary;
            ctx.fillRect(row.x - 10 * zoom, row.y - 2.5 * zoom, 3 * zoom, 5 * zoom);
            ctx.fillStyle = '#f8fafc';
            ctx.font = `700 ${Math.max(6, Math.round(6.5 * zoom))}px sans-serif`;
            ctx.fillText(`${k + 1} ${rankedActive[k].code}`, row.x + 1.5 * zoom, row.y + 2 * zoom);
          }
        } else if (prop.type === 'jumbotron') {
          const post = toScreen(prop.wx, prop.wy, 28);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = Math.max(3, 5 * zoom);
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(post.x, post.y);
          ctx.stroke();

          const sw = 44 * zoom;
          const sh = 24 * zoom;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(post.x - sw * 0.5, post.y - sh, sw, sh);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 2;
          ctx.strokeRect(post.x - sw * 0.5, post.y - sh, sw, sh);

          const leader = rankedActive[0];
          if (leader) {
            ctx.fillStyle = leader.primary;
            ctx.fillRect(post.x - sw * 0.45, post.y - sh * 0.88, sw * 0.9, sh * 0.34);
            ctx.fillStyle = '#ffffff';
            ctx.font = `700 ${Math.max(7, Math.round(7.5 * zoom))}px monospace`;
            ctx.textAlign = 'center';
            ctx.fillText(`P1 ${leader.code}`, post.x, post.y - sh * 0.65);
            ctx.fillStyle = '#38bdf8';
            ctx.fillText(`VOLTA ${Math.min(maxLaps, curLap)}/${maxLaps}`, post.x, post.y - sh * 0.25);
          }
        } else if (prop.type === 'motorhome') {
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            16,
            7.5,
            0,
            12,
            '#f8fafc',
            prop.color,
            shadeColor(prop.color, -25),
            '#0f172a'
          );
        } else if (prop.type === 'grandstand') {
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            26,
            17,
            0,
            10,
            '#64748b',
            '#475569',
            '#334155',
            '#1e293b'
          );
          const crowdColors = [
            '#ef4444',
            '#facc15',
            '#38bdf8',
            '#f8fafc',
            '#ec4899',
            '#22c55e',
            '#f97316',
            '#a855f7',
          ];

          for (let row = 0; row < 6; row++) {
            const rowOff = -12 + row * 4.8;
            const rowZ = 10 + row * 2.8;
            const rA = toScreen(
              prop.wx - prop.tx * 24 + prop.nx * rowOff,
              prop.wy - prop.ty * 24 + prop.ny * rowOff,
              rowZ
            );
            const rB = toScreen(
              prop.wx + prop.tx * 24 + prop.nx * rowOff,
              prop.wy + prop.ty * 24 + prop.ny * rowOff,
              rowZ
            );
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = Math.max(1.5, 2.5 * zoom);
            ctx.beginPath();
            ctx.moveTo(rA.x, rA.y);
            ctx.lineTo(rB.x, rB.y);
            ctx.stroke();

            for (let seat = 0; seat < 18; seat++) {
              if (seat === 5 || seat === 12) continue;
              const frac = (seat + 0.5) / 18;
              const sx = rA.x + (rB.x - rA.x) * frac;
              const sy = rA.y + (rB.y - rA.y) * frac;
              const cIdx = (prop.seed + row * 11 + seat * 5) % crowdColors.length;
              ctx.fillStyle = crowdColors[cIdx];
              ctx.fillRect(sx - 1.3 * zoom, sy - 3.2 * zoom, 2.6 * zoom, 2.8 * zoom);
              ctx.fillStyle = '#fde68a';
              ctx.beginPath();
              ctx.arc(sx, sy - 4.1 * zoom, 1.1 * zoom, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Animated waving crowd flags
          for (let f = 0; f < 3; f++) {
            const fPos = toScreen(
              prop.wx + prop.tx * (-15 + f * 15) + prop.nx * 8,
              prop.wy + prop.ty * (-15 + f * 15) + prop.ny * 8,
              28
            );
            const wave = Math.sin(meta.raceTime * 6 + prop.seed + f * 2) * 3 * zoom;
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(fPos.x, fPos.y + 6 * zoom);
            ctx.lineTo(fPos.x, fPos.y - 6 * zoom);
            ctx.stroke();

            ctx.fillStyle = crowdColors[(prop.seed + f * 3) % crowdColors.length];
            ctx.beginPath();
            ctx.moveTo(fPos.x, fPos.y - 6 * zoom);
            ctx.lineTo(fPos.x + 8 * zoom, fPos.y - 4.5 * zoom + wave);
            ctx.lineTo(fPos.x, fPos.y - 1.5 * zoom);
            ctx.closePath();
            ctx.fill();
          }

          // Roof Canopy
          drawOrientedBox(
            prop.wx + prop.nx * 3,
            prop.wy + prop.ny * 3,
            prop.tx,
            prop.ty,
            27,
            15,
            31,
            33.5,
            prop.roofColor,
            shadeColor(prop.roofColor, -20),
            shadeColor(prop.roofColor, -35),
            '#0f172a'
          );
        } else if (prop.type === 'tree') {
          const s = prop.scale * zoom;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
          ctx.beginPath();
          ctx.ellipse(center.x + 4 * s, center.y + 2 * s, 12 * s, 6.5 * s, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#5c3a21';
          ctx.lineWidth = Math.max(2, 3.6 * s);
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(center.x, center.y - 12 * s);
          ctx.stroke();

          const greens = ['#2d6a2e', '#3a7d34', '#265c29'];
          const baseCol = greens[prop.shade];
          if (prop.variant === 'pine') {
            for (let tier = 0; tier < 3; tier++) {
              const ty = center.y - (10 + tier * 7.5) * s;
              const w = (13 - tier * 3) * s;
              ctx.beginPath();
              ctx.moveTo(center.x, ty - 12 * s);
              ctx.lineTo(center.x + w, ty);
              ctx.lineTo(center.x - w, ty);
              ctx.closePath();
              ctx.fillStyle = shadeColor(baseCol, tier * 8);
              ctx.fill();
            }
          } else {
            ctx.fillStyle = shadeColor(baseCol, -10);
            ctx.beginPath();
            ctx.arc(center.x - 4 * s, center.y - 15 * s, 9.5 * s, 0, Math.PI * 2);
            ctx.arc(center.x + 5 * s, center.y - 14 * s, 8.5 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = shadeColor(baseCol, 12);
            ctx.beginPath();
            ctx.arc(center.x, center.y - 20 * s, 10 * s, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (prop.type === 'city_building') {
          const topCol = `hsl(${prop.hue}, 22%, 44%)`;
          const s1 = `hsl(${prop.hue}, 24%, 30%)`;
          const s2 = `hsl(${prop.hue}, 26%, 22%)`;
          drawOrientedBox(
            prop.wx,
            prop.wy,
            1,
            0,
            prop.w * 0.5,
            prop.d * 0.5,
            0,
            prop.h,
            topCol,
            s1,
            s2,
            '#0f172a'
          );
        }
      }

      // Depth-sorted render queue (Props + 20 Cars + Safety Car)
      type QueueItem =
        | { kind: 'prop'; depth: number; data: TrackProp }
        | { kind: 'car'; depth: number; data: SimCarState; isSafetyCar?: boolean };

      const renderQueue: QueueItem[] = [];
      for (let i = 0; i < trackProps.length; i++) {
        const p = trackProps[i];
        const depthBias = p.type === 'gantry' ? 28 : 0;
        renderQueue.push({ kind: 'prop', depth: p.wx + p.wy + depthBias, data: p });
      }
      for (let i = 0; i < activeList.length; i++) {
        const c = activeList[i];
        renderQueue.push({ kind: 'car', depth: c.wx + c.wy + 2, data: c });
      }

      if (flagState === 'sc') {
        const scT = timeFractionToSplineT(cumTime, finishLineIdx, lapProgress + 0.016);
        const scSample = getSampleAtT(samples, scT);
        const scState: SimCarState = {
          driverName: 'SAFETY CAR',
          code: 'SC',
          isPlayer: false,
          primary: '#e2e8f0',
          secondary: '#0f172a',
          accent: '#f59e0b',
          helmet: '#f59e0b',
          tireColor: '#f8fafc',
          t: scT,
          laneOffset: 0,
          targetLane: 0,
          laneVel: 0,
          wx: scSample.x,
          wy: scSample.y,
          yaw: Math.atan2(scSample.ty, scSample.tx),
          braking: 0,
          pos: 0,
          prevPos: 0,
          posChange: 0,
          posChangeTimer: 0,
          screenX: 0,
          screenY: 0,
          dnf: false,
          inPit: false,
        };
        renderQueue.push({
          kind: 'car',
          depth: scState.wx + scState.wy + 2,
          data: scState,
          isSafetyCar: true,
        });
      }

      renderQueue.sort((a, b) => a.depth - b.depth);

      for (let i = 0; i < renderQueue.length; i++) {
        const item = renderQueue[i];
        if (item.kind === 'prop') {
          drawTrackProp(item.data);
        } else {
          const car = item.data;
          const scr = toScreen(car.wx, car.wy, 0);
          car.screenX = scr.x;
          car.screenY = scr.y;

          if (scr.x < -120 || scr.x > viewW + 120 || scr.y < -120 || scr.y > viewH + 120) {
            continue;
          }

          let normYaw = car.yaw % (Math.PI * 2);
          if (normYaw < 0) normYaw += Math.PI * 2;
          const frameIdx = Math.round((normYaw / (Math.PI * 2)) * SPRITE_ANGLES) % SPRITE_ANGLES;

          const sprite = getLazySpriteFrame(
            {
              category: item.isSafetyCar ? 'sc' : activeCategory,
              primary: car.primary,
              secondary: car.secondary,
              accent: car.accent,
              helmet: car.helmet,
              tireColor: car.tireColor,
            },
            frameIdx
          );

          const drawSize = SPRITE_SIZE * CAR_RENDER_SCALE * zoom;
          if (car.dnf) ctx.globalAlpha = 0.5;
          ctx.drawImage(sprite, scr.x - drawSize * 0.5, scr.y - drawSize * 0.54, drawSize, drawSize);
          if (car.dnf) ctx.globalAlpha = 1;

          // Flashing red rain/braking rear light
          if (
            !car.dnf &&
            !item.isSafetyCar &&
            activeCategory !== 'kart' &&
            (isWet || car.braking > 0.25) &&
            Math.floor(meta.raceTime * 16) % 2 === 0
          ) {
            const rear = toScreen(
              car.wx - Math.cos(car.yaw) * 9,
              car.wy - Math.sin(car.yaw) * 9,
              3.8
            );
            ctx.beginPath();
            ctx.arc(rear.x, rear.y, Math.max(1.8, 2.5 * zoom), 0, Math.PI * 2);
            ctx.fillStyle = '#ff1e1e';
            ctx.fill();
          }

          // Yellow pointer triangle over focused car
          if (!item.isSafetyCar && focusedCar && car.driverName === focusedCar.driverName) {
            const bob = Math.sin(meta.raceTime * 6) * 2.5;
            const my = scr.y - 20 * zoom + bob;
            ctx.beginPath();
            ctx.moveTo(scr.x, my + 6 * zoom);
            ctx.lineTo(scr.x - 4.5 * zoom, my);
            ctx.lineTo(scr.x + 4.5 * zoom, my);
            ctx.closePath();
            ctx.fillStyle = '#facc15';
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
        }
      }

      // Titanium floor sparks
      for (let s = 0; s < sparks.length; s++) {
        const sp = sparks[s];
        const p = toScreen(sp.wx, sp.wy, sp.wz);
        ctx.fillStyle = sp.life > 0.12 ? '#fef08a' : '#f97316';
        ctx.fillRect(p.x - 1, p.y - 1, Math.max(1.5, 2.2 * zoom), Math.max(1.5, 2.2 * zoom));
      }

      // Broadcast Helicopter flying over the circuit
      const hAng = meta.raceTime * 0.22;
      const hCenterX = (bounds.minX + bounds.maxX) * 0.5;
      const hCenterY = (bounds.minY + bounds.maxY) * 0.5;
      const hRadX = Math.max(380, (bounds.maxX - bounds.minX) * 0.42);
      const hRadY = Math.max(260, (bounds.maxY - bounds.minY) * 0.42);
      const hWx = hCenterX + Math.cos(hAng) * hRadX;
      const hWy = hCenterY + Math.sin(hAng) * hRadY;
      const hShad = toScreen(hWx + 30, hWy + 30, 0);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(hShad.x, hShad.y, 13 * zoom, 7 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();

      const hScr = toScreen(hWx, hWy, 125);
      if (hScr.x > -80 && hScr.x < viewW + 80 && hScr.y > -80 && hScr.y < viewH + 80) {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(hScr.x, hScr.y, 11 * zoom, 6 * zoom, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2 * zoom;
        ctx.beginPath();
        ctx.moveTo(hScr.x - 10 * zoom, hScr.y);
        ctx.lineTo(hScr.x - 20 * zoom, hScr.y - 3 * zoom);
        ctx.stroke();

        const bladeA = meta.raceTime * 28;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.lineWidth = 1.6 * zoom;
        ctx.beginPath();
        ctx.moveTo(
          hScr.x - Math.cos(bladeA) * 18 * zoom,
          hScr.y - Math.sin(bladeA) * 9 * zoom
        );
        ctx.lineTo(
          hScr.x + Math.cos(bladeA) * 18 * zoom,
          hScr.y + Math.sin(bladeA) * 9 * zoom
        );
        ctx.stroke();
      }

      // Wet rain streaks overlay
      if (isWet) {
        ctx.save();
        ctx.strokeStyle = isHeavyRain
          ? 'rgba(203, 229, 255, 0.36)'
          : 'rgba(203, 229, 255, 0.22)';
        ctx.lineWidth = isHeavyRain ? 1.3 : 1.0;
        ctx.beginPath();
        const drops = isHeavyRain ? 64 : 36;
        for (let i = 0; i < drops; i++) {
          const rx = ((i * 173 + nowMs * 0.16) % (viewW + 80)) - 40;
          const ry = ((i * 119 + nowMs * 0.45) % (viewH + 60)) - 30;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 6, ry + (isHeavyRain ? 18 : 13));
        }
        ctx.stroke();
        ctx.restore();
      }

      // Soft solar lighting + broadcast vignette
      const vig = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        viewW * 0.3,
        viewW * 0.5,
        viewH * 0.5,
        viewW * 0.78
      );
      vig.addColorStop(0, 'rgba(255, 250, 230, 0.03)');
      vig.addColorStop(1, 'rgba(15, 23, 42, 0.24)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);

      // =========================================================================
      // STEP 6: IMPERATIVE CANVAS MINIMAP (TOP-RIGHT 126x92, ZERO RE-RENDERS)
      // =========================================================================
      const mmCanvas = minimapCanvasRef.current;
      if (mmCanvas) {
        const mmCtx = mmCanvas.getContext('2d');
        if (mmCtx) {
          const mw = mmCanvas.width;
          const mh = mmCanvas.height;
          mmCtx.clearRect(0, 0, mw, mh);

          const pad = 12;
          const spanX = Math.max(1, bounds.maxX - bounds.minX);
          const spanY = Math.max(1, bounds.maxY - bounds.minY);
          const scale = Math.min((mw - pad * 2) / spanX, (mh - pad * 2) / spanY);
          const offX = (mw - spanX * scale) * 0.5;
          const offY = (mh - spanY * scale) * 0.5;

          mmCtx.beginPath();
          for (let i = 0; i <= samples.length; i += 6) {
            const s = samples[i % samples.length];
            const mx = offX + (s.x - bounds.minX) * scale;
            const my = offY + (s.y - bounds.minY) * scale;
            if (i === 0) mmCtx.moveTo(mx, my);
            else mmCtx.lineTo(mx, my);
          }
          mmCtx.closePath();
          mmCtx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
          mmCtx.lineWidth = 3.2;
          mmCtx.stroke();

          // Start/Finish line marker on minimap
          const finSample = samples[finishLineIdx];
          const finX = offX + (finSample.x - bounds.minX) * scale;
          const finY = offY + (finSample.y - bounds.minY) * scale;
          mmCtx.strokeStyle = '#ffffff';
          mmCtx.lineWidth = 2.0;
          mmCtx.beginPath();
          mmCtx.moveTo(finX - finSample.nx * 4.5, finY - finSample.ny * 4.5);
          mmCtx.lineTo(finX + finSample.nx * 4.5, finY + finSample.ny * 4.5);
          mmCtx.stroke();

          for (let i = 0; i < activeList.length; i++) {
            const c = activeList[i];
            if (c.dnf) continue;
            const mx = offX + (c.wx - bounds.minX) * scale;
            const my = offY + (c.wy - bounds.minY) * scale;
            const isFocused = focusedCar && c.driverName === focusedCar.driverName;

            mmCtx.beginPath();
            mmCtx.arc(mx, my, isFocused ? 4.2 : 2.6, 0, Math.PI * 2);
            mmCtx.fillStyle = isFocused ? '#facc15' : c.primary;
            mmCtx.fill();
            if (isFocused) {
              mmCtx.strokeStyle = '#0f172a';
              mmCtx.lineWidth = 1.2;
              mmCtx.stroke();
            }
          }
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

    useEffect(() => {
      drawFrameRef.current(simMetaRef.current.lastProgress);
    }, [
      trackId,
      trackName,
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

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      let bestName = '';
      let bestDist = 42;
      carStatesMapRef.current.forEach((car) => {
        const d = Math.hypot(car.screenX - mx, car.screenY - my);
        if (d < bestDist) {
          bestDist = d;
          bestName = car.driverName;
        }
      });

      if (bestName) {
        setFocusedDriverName(bestName);
      }
    };

    const sortedLeaderboard = useMemo(() => {
      return [...racePositions].sort((a, b) => a.pos - b.pos);
    }, [racePositions]);

    const categoryBadgeLabel =
      category === 'kart'
        ? 'KARTING'
        : category === 'f3'
        ? 'FÓRMULA 3'
        : category === 'f2'
        ? 'FÓRMULA 2'
        : 'FÓRMULA 1';

    return (
      <div
        ref={containerRef}
        className={`w-full h-full relative overflow-hidden bg-[#4f9438] select-none ${
          fullscreenMode ? '' : 'min-h-[280px] sm:min-h-[340px] rounded-xl border border-white/15'
        }`}
      >
        {/* Canvas Principal Isométrico 2.5D HD */}
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="w-full h-full block cursor-pointer"
          aria-label="Simulador de corrida isométrico 2.5D ao vivo"
        />

        {/* Controles no Canto Superior Esquerdo (Modo de Câmera com 3 Tipos + Categoria/Circuito + Foco) */}
        <div className="pointer-events-auto absolute left-2.5 top-2.5 sm:left-4 sm:top-4 z-20 flex flex-col items-start gap-1.5 max-w-[calc(100%-150px)] sm:max-w-none">
          {/* Seletor de Modo de Câmera com os 3 tipos de câmera (AMPLO / MÉDIO / PERTO) */}
          <div
            className="p-1 rounded-xl flex items-center gap-1 flex-wrap"
            style={{
              background: 'rgba(17, 24, 39, 0.90)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.32)',
            }}
          >
            <button
              type="button"
              onClick={() => setZoomIdx((prev) => (prev + 1) % ZOOM_PRESETS.length)}
              className="px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-extrabold tracking-wider uppercase text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
              title="Alternar modo de câmera"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>CÂMERA:</span>
            </button>

            <div className="flex items-center gap-1">
              {ZOOM_LABELS.map((label, idx) => {
                const isActive = zoomIdx === idx;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setZoomIdx(idx)}
                    className={`px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-extrabold tracking-wider uppercase transition cursor-pointer ${
                      isActive
                        ? 'bg-[#e6ff55] text-black shadow-sm'
                        : 'bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Linha de Categoria/Circuito e Botão de Retorno ao Piloto Principal */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="px-2.5 py-1 rounded-xl text-[10px] sm:text-[11px] font-extrabold tracking-wider uppercase text-[#e6ff55] truncate max-w-full"
              style={{
                background: 'rgba(17, 24, 39, 0.86)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.28)',
              }}
            >
              {categoryBadgeLabel} {trackName ? `· ${trackName}` : ''}
            </span>

            {focusedDriverName !== playerDriverName && playerDriverName && (
              <button
                type="button"
                onClick={() => setFocusedDriverName(playerDriverName)}
                className="px-2.5 py-1 rounded-xl text-[10px] sm:text-[11px] font-extrabold tracking-wider uppercase text-black bg-amber-400 hover:bg-amber-300 transition cursor-pointer shadow-lg"
              >
                FOCAR VOCÊ
              </button>
            )}
          </div>
        </div>

        {/* Minimapa Canvas (Canto Superior Direito - Estilo do Simulador HTML) */}
        <div className="pointer-events-none absolute right-3 top-3 sm:right-4 sm:top-4 z-20">
          <div
            className="rounded-2xl p-2 flex flex-col items-center gap-1"
            style={{
              background: 'rgba(17, 24, 39, 0.86)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.28)',
            }}
          >
            <canvas
              ref={minimapCanvasRef}
              width={126}
              height={92}
              className="block rounded-xl bg-black/30"
            />
            <span className="text-[9px] font-mono font-bold tracking-widest text-slate-300 uppercase">
              V.{Math.min(currentLap, totalLaps)}/{totalLaps} ·{' '}
              <span className="text-emerald-400">AO VIVO</span>
            </span>
          </div>
        </div>

        {/* Aba de Classificação Retrátil Clicável (Canto Esquerdo, Acima do Menu Inferior) */}
        <div
          className={`pointer-events-auto absolute left-3 sm:left-4 ${
            fullscreenMode ? 'bottom-20 sm:bottom-24' : 'bottom-3'
          } z-20 w-48 sm:w-56 rounded-2xl text-white transition-all duration-200 overflow-hidden`}
          style={{
            background: 'rgba(17, 24, 39, 0.86)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.28)',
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
            <div className="flex items-center gap-1 text-[9px] text-emerald-400 font-bold">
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
              <div className="max-h-40 sm:max-h-52 overflow-y-auto custom-scrollbar flex flex-col gap-0.5 text-xs">
                {sortedLeaderboard.map((car) => {
                  const isFocused = car.driverName === focusedDriverName;
                  const teamColor =
                    teamColorMap.get(car.teamId) || (car.isPlayer ? '#ec4899' : '#38bdf8');
                  const code = getDriverCode(car.driverName);
                  const tireDotColor = TIRE_RING_COLORS[car.tireCompound] || '#eab308';
                  const delta = (car.prevPos || car.pos) - car.pos;
                  return (
                    <button
                      key={car.driverName}
                      type="button"
                      onClick={() => setFocusedDriverName(car.driverName)}
                      className={`w-full flex items-center justify-between px-1.5 py-1 rounded-lg transition text-left cursor-pointer ${
                        isFocused
                          ? 'bg-white/15 ring-1 ring-amber-400/70'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-4 text-right text-[11px] font-extrabold tabular-nums ${
                            car.pos <= 3 ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          {car.pos}
                        </span>
                        <span
                          className="w-1.5 h-3.5 rounded-full shrink-0"
                          style={{ background: teamColor }}
                        />
                        <span
                          className={`font-bold text-[11px] tracking-wide truncate ${
                            car.isPlayer ? 'text-[#e6ff55]' : 'text-slate-100'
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
                        {delta > 0 && <span className="text-emerald-400 text-[9px]">▲</span>}
                        {delta < 0 && <span className="text-rose-400 text-[9px]">▼</span>}
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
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
