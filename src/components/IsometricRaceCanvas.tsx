import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Camera, ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import {
  LiveRaceCar,
  MotorsportCategory,
  Team,
  TimeOfDay,
  TireCompound,
  TrackFlagState,
  WeatherCondition,
} from '../types';
import type { PhysicsFrameSnapshot } from '../utils/continuousRacePhysics';

export interface IsometricRaceCanvasHandle {
  renderProgress: (lapProgress: number) => void;
}

export interface LiveTrackStandingEntry {
  driverName: string;
  livePos: number;
  liveGapStr: string;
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
  timeOfDay?: TimeOfDay;
  trackFlagState?: TrackFlagState;
  driverHelmetColor?: string;
  driverHelmetSecondaryColor?: string;
  ersBoostActiveThisLap?: boolean;
  category?: MotorsportCategory;
  cameraTarget?: 'player' | 'leader';
  fullscreenMode?: boolean;
  startLineStage?: 'none' | 'grid_intro' | 'lights_count' | 'lights_out';
  redLightsCount?: number;
  preferredDriverName?: string;
  onLiveTrackStandings?: (entries: LiveTrackStandingEntry[]) => void;
  physicsFrameRef?: React.MutableRefObject<PhysicsFrameSnapshot | null>;
}

// ============================================================================
// 1. CONFIGURAÇÕES GERAIS E PROJEÇÃO ISOMÉTRICA 2.5D (30° PURO DO SIMULADOR)
// ============================================================================
const ISO_COS = 0.8660254;
const ISO_SIN = 0.5;
export const NUM_SPLINE_SAMPLES = 1080;
const SPRITE_ANGLES = 120;
const SPRITE_SIZE = 192;
const MAX_CACHED_LIVERIES = 26;
const CAR_RENDER_SCALE = 0.30;

const ZOOM_PRESETS = [0.85, 1.15, 2.15] as const;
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
      trackHalfWidth: 36,
      maxLaneOffset: 28,
      carSafeLen: 17.2,
      carSafeWid: 10.0,
    };
  }
  if (category === 'f3') {
    return {
      trackHalfWidth: 44,
      maxLaneOffset: 35,
      carSafeLen: 20.0,
      carSafeWid: 10.8,
    };
  }
  if (category === 'f2') {
    return {
      trackHalfWidth: 45,
      maxLaneOffset: 36,
      carSafeLen: 21.2,
      carSafeWid: 11.3,
    };
  }
  return {
    trackHalfWidth: 46,
    maxLaneOffset: 37,
    carSafeLen: 22.8,
    carSafeWid: 11.8,
  };
}

function getTargetTrackLength(circuitKey: string, category: MotorsportCategory): number {
  if (category === 'kart') {
    const kartLengths: Record<string, number> = {
      lonato: 8600,
      zuera: 9150,
      kristianstad: 8850,
      genk: 9350,
      interlagos_kart: 9800,
    };
    return kartLengths[circuitKey] ?? 9100;
  }
  if (category === 'f3') {
    const f3Lengths: Record<string, number> = {
      monaco: 11800,
      interlagos: 12400,
      bahrain: 12700,
      silverstone: 13200,
      monza: 13000,
    };
    return f3Lengths[circuitKey] ?? 12500;
  }
  if (category === 'f2') {
    const f2Lengths: Record<string, number> = {
      monaco: 12400,
      canada: 12700,
      interlagos: 13000,
      bahrain: 13300,
      austin: 13500,
      monza: 13650,
      silverstone: 13850,
      spa: 14200,
    };
    return f2Lengths[circuitKey] ?? 13200;
  }
  const f1Lengths: Record<string, number> = {
    monaco: 14000,
    canada: 14350,
    interlagos: 14850,
    abudhabi: 15250,
    singapore: 15400,
    bahrain: 15500,
    austin: 15650,
    suzuka: 16100,
    monza: 16250,
    silverstone: 16500,
    spa: 17400,
  };
  return f1Lengths[circuitKey] ?? 15400;
}

type CircuitTheme = 'grass' | 'desert' | 'street';

function worldToIso(wx: number, wy: number, wz = 0) {
  return {
    x: (wx - wy) * ISO_COS,
    y: (wx + wy) * ISO_SIN - wz,
  };
}

const shadeColorCache = new Map<string, string>();
function shadeColor(hex: string, percent: number): string {
  const key = `${hex}|${percent}`;
  const cached = shadeColorCache.get(key);
  if (cached !== undefined) return cached;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + Math.round(2.55 * percent)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + Math.round(2.55 * percent)));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + Math.round(2.55 * percent)));
  const result = `rgb(${r}, ${g}, ${b})`;
  if (shadeColorCache.size < 512) shadeColorCache.set(key, result);
  return result;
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

const hashStringCache = new Map<string, number>();
function hashString(str: string): number {
  const cached = hashStringCache.get(str);
  if (cached !== undefined) return cached;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out = Math.abs(h);
  if (hashStringCache.size < 512) hashStringCache.set(str, out);
  return out;
}

const liveryPaletteCache = new Map<string, { secondary: string; accent: string }>();
function getTeamLiveryPalette(primary: string, teamId: string): { secondary: string; accent: string } {
  const cacheKey = `${primary}|${teamId}`;
  const cached = liveryPaletteCache.get(cacheKey);
  if (cached) return cached;
  const res = computeTeamLiveryPalette(primary, teamId);
  if (liveryPaletteCache.size < 256) liveryPaletteCache.set(cacheKey, res);
  return res;
}

function computeTeamLiveryPalette(primary: string, teamId: string): { secondary: string; accent: string } {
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

const driverCodeCache = new Map<string, string>();
function getDriverCode(driverName: string): string {
  const cached = driverCodeCache.get(driverName);
  if (cached !== undefined) return cached;
  const parts = driverName.trim().split(/\s+/);
  const last = parts[parts.length - 1] || driverName;
  const clean = last
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  const code = (clean.slice(0, 3) || 'DRV').padEnd(3, 'X');
  if (driverCodeCache.size < 512) driverCodeCache.set(driverName, code);
  return code;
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
    { x: 525, y: 175 },
    { x: 445, y: 45 },
    { x: 185, y: 15 },
    { x: 140, y: -85 },
    { x: 325, y: -120 },
    { x: 485, y: -165 },
    { x: 465, y: -265 },
    { x: 240, y: -285 },
    { x: -225, y: -265 },
    { x: -455, y: -175 },
    { x: -410, y: -35 },
    { x: -245, y: 35 },
    { x: -285, y: 145 },
    { x: -455, y: 175 },
    { x: -485, y: 240 },
  ],
  campina: [
    { x: -380, y: 280 },
    { x: 40, y: 285 },
    { x: 410, y: 275 },
    { x: 550, y: 165 },
    { x: 470, y: 35 },
    { x: 265, y: -20 },
    { x: 245, y: -125 },
    { x: 415, y: -165 },
    { x: 475, y: -255 },
    { x: 240, y: -285 },
    { x: -115, y: -265 },
    { x: -250, y: -145 },
    { x: -405, y: -110 },
    { x: -520, y: -15 },
    { x: -510, y: 180 },
  ],
  genk: [
    { x: -430, y: 260 },
    { x: 30, y: 265 },
    { x: 470, y: 255 },
    { x: 580, y: 140 },
    { x: 455, y: 35 },
    { x: 35, y: 5 },
    { x: -110, y: -75 },
    { x: 25, y: -155 },
    { x: 390, y: -175 },
    { x: 500, y: -250 },
    { x: 300, y: -290 },
    { x: -350, y: -265 },
    { x: -535, y: -140 },
    { x: -495, y: 40 },
    { x: -510, y: 185 },
  ],
  lemans: [
    { x: -390, y: 250 },
    { x: 30, y: 265 },
    { x: 410, y: 270 },
    { x: 540, y: 115 },
    { x: 405, y: 5 },
    { x: 245, y: -45 },
    { x: 320, y: -175 },
    { x: 215, y: -270 },
    { x: -210, y: -275 },
    { x: -435, y: -170 },
    { x: -395, y: -15 },
    { x: -255, y: 75 },
    { x: -445, y: 155 },
    { x: -495, y: 225 },
  ],
  portimao: [
    { x: -420, y: 280 },
    { x: 30, y: 285 },
    { x: 450, y: 275 },
    { x: 560, y: 100 },
    { x: 455, y: -65 },
    { x: 265, y: -185 },
    { x: 75, y: -95 },
    { x: -135, y: -225 },
    { x: -395, y: -205 },
    { x: -515, y: -25 },
    { x: -510, y: 190 },
  ],

  // F3 / F2 / F1 CIRCUITOS INTERNACIONAIS
  bahrain: [
    { x: -410, y: 290 },
    { x: 20, y: 295 },
    { x: 440, y: 285 },
    { x: 545, y: 165 },
    { x: 445, y: -70 },
    { x: 345, y: -260 },
    { x: 165, y: -245 },
    { x: 105, y: -115 },
    { x: 165, y: 20 },
    { x: 55, y: 110 },
    { x: -80, y: 65 },
    { x: -165, y: -175 },
    { x: -345, y: -255 },
    { x: -465, y: -130 },
    { x: -405, y: 75 },
    { x: -505, y: 195 },
  ],
  imola: [
    { x: -430, y: 195 },
    { x: -40, y: 215 },
    { x: 325, y: 165 },
    { x: 540, y: 75 },
    { x: 565, y: -55 },
    { x: 415, y: -165 },
    { x: 225, y: -235 },
    { x: 85, y: -165 },
    { x: -85, y: -230 },
    { x: -335, y: -185 },
    { x: -520, y: -55 },
    { x: -535, y: 115 },
  ],
  monaco: [
    { x: -360, y: 240 },
    { x: 45, y: 285 },
    { x: 385, y: 145 },
    { x: 545, y: -40 },
    { x: 455, y: -215 },
    { x: 285, y: -245 },
    { x: 145, y: -135 },
    { x: -75, y: -155 },
    { x: -225, y: -240 },
    { x: -425, y: -150 },
    { x: -365, y: 25 },
    { x: -480, y: 155 },
  ],
  redbullring: [
    { x: -375, y: 270 },
    { x: 45, y: 260 },
    { x: 445, y: 245 },
    { x: 560, y: 15 },
    { x: 385, y: -160 },
    { x: 115, y: -265 },
    { x: 15, y: -135 },
    { x: 65, y: -15 },
    { x: -135, y: 45 },
    { x: -365, y: -155 },
    { x: -510, y: -45 },
    { x: -495, y: 165 },
  ],
  silverstone: [
    { x: -330, y: 265 },
    { x: 15, y: 280 },
    { x: 315, y: 275 },
    { x: 540, y: 145 },
    { x: 505, y: -15 },
    { x: 345, y: -105 },
    { x: 395, y: -225 },
    { x: 215, y: -285 },
    { x: 25, y: -265 },
    { x: -120, y: -175 },
    { x: -310, y: -230 },
    { x: -495, y: -110 },
    { x: -415, y: 45 },
    { x: -465, y: 175 },
  ],
  monza: [
    { x: -435, y: 275 },
    { x: 45, y: 280 },
    { x: 485, y: 275 },
    { x: 585, y: 155 },
    { x: 465, y: 45 },
    { x: 105, y: 15 },
    { x: 5, y: -205 },
    { x: -185, y: -265 },
    { x: -365, y: -245 },
    { x: -435, y: -45 },
    { x: -520, y: 145 },
  ],
  jeddah: [
    { x: -440, y: 265 },
    { x: 40, y: 240 },
    { x: 490, y: 205 },
    { x: 585, y: 80 },
    { x: 425, y: 15 },
    { x: 125, y: -5 },
    { x: -55, y: -130 },
    { x: -380, y: -185 },
    { x: -545, y: -55 },
    { x: -410, y: 75 },
    { x: -520, y: 190 },
  ],
  spa: [
    { x: -420, y: 195 },
    { x: -120, y: 285 },
    { x: 265, y: 215 },
    { x: 485, y: 145 },
    { x: 565, y: -55 },
    { x: 345, y: -245 },
    { x: 165, y: -265 },
    { x: 15, y: -145 },
    { x: 55, y: -15 },
    { x: -185, y: 10 },
    { x: -365, y: -200 },
    { x: -525, y: -40 },
  ],
  abudhabi: [
    { x: -420, y: 260 },
    { x: 15, y: 265 },
    { x: 395, y: 260 },
    { x: 545, y: 145 },
    { x: 485, y: 15 },
    { x: 215, y: -15 },
    { x: 165, y: -215 },
    { x: 35, y: -275 },
    { x: -155, y: -255 },
    { x: -205, y: 25 },
    { x: -445, y: 55 },
    { x: -520, y: 165 },
  ],
  canada: [
    { x: -465, y: 195 },
    { x: 25, y: 230 },
    { x: 465, y: 250 },
    { x: 585, y: 90 },
    { x: 385, y: 20 },
    { x: 145, y: -5 },
    { x: -125, y: -140 },
    { x: -435, y: -150 },
    { x: -545, y: 20 },
  ],
  interlagos: [
    { x: -340, y: 250 },
    { x: 60, y: 250 },
    { x: 430, y: 250 },
    { x: 610, y: 150 },
    { x: 630, y: -40 },
    { x: 480, y: -180 },
    { x: 290, y: -165 },
    { x: 205, y: -295 },
    { x: 30, y: -410 },
    { x: -240, y: -390 },
    { x: -450, y: -270 },
    { x: -405, y: -100 },
    { x: -520, y: 25 },
    { x: -510, y: 180 },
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

// Varied circuit world orientations (degrees, clockwise around centroid) so the
// start/finish straight and 20-car grid appear on different sides of the track
// (top, left, right, diagonals, and bottom) with zero consecutive repeats per category.
const CIRCUIT_ORIENTATION_DEG: Record<string, number> = {
  // Kart
  lonato: 180,       // Topo (Norte)
  campina: -90,      // Direita (Leste)
  genk: 90,          // Esquerda (Oeste)
  lemans: -145,      // Topo-Direita
  portimao: 25,      // Inferior-Esquerda
  // F3 / F2 / F1
  bahrain: 90,       // Esquerda (Oeste)
  jeddah: -90,       // Direita (Leste)
  imola: 180,        // Topo (Norte)
  monaco: -135,      // Topo-Direita
  canada: 145,       // Topo-Esquerda
  redbullring: -45,  // Inferior-Direita
  silverstone: 180,  // Topo (Norte)
  spa: 90,           // Esquerda (Oeste)
  monza: -90,        // Direita (Leste)
  interlagos: 135,   // Topo-Esquerda
  abudhabi: 0,       // Inferior (Sul)
};

function getCircuitTheme(circuitKey: string): CircuitTheme {
  if (circuitKey === 'bahrain' || circuitKey === 'abudhabi') return 'desert';
  if (circuitKey === 'monaco' || circuitKey === 'jeddah') return 'street';
  return 'grass';
}

export interface TrackSample {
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
  | { type: 'pit_wall'; wx: number; wy: number; tx: number; ty: number; nx: number; ny: number; seed: number; teamColor?: string }
  | {
      type: 'pit_garage';
      wx: number;
      wy: number;
      tx: number;
      ty: number;
      nx: number;
      ny: number;
      teamId: string;
      teamShortName: string;
      teamColor: string;
      secondaryColor: string;
      bayNum: number;
      sampleIdx: number;
    }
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
  | { type: 'city_building'; wx: number; wy: number; w: number; d: number; h: number; hue: number }
  | { type: 'floodlight'; wx: number; wy: number; nx: number; ny: number; side: number; aimX: number; aimY: number };

export interface PitTeamBoxSlot {
  teamId: string;
  teamShortName: string;
  teamColor: string;
  secondaryColor: string;
  bayNum: number;
  sampleIdx: number;
  splineT: number;
}

export interface BuiltTrackData {
  circuitKey: string;
  theme: CircuitTheme;
  samples: TrackSample[];
  cumTime: number[];
  cumStraight: number[];
  baseSplineLapUnits: number;
  totalTrackLength: number;
  trackHalfWidth: number;
  maxLaneOffset: number;
  carSafeLen: number;
  carSafeWid: number;
  finishLineIdx: number;
  finishLineT: number;
  gridLeadDist: number;
  gridStepDist: number;
  gridLatOffset: number;
  pitSide: 1 | -1;
  pitStartIdx: number;
  pitEndIdx: number;
  pitBoxes: PitTeamBoxSlot[];
  gravelZones: GravelZone[];
  kerbSegments: KerbSegment[];
  brakingZones: BrakingZone[];
  props: TrackProp[];
  floodlightPools: { wx: number; wy: number; radius: number }[];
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

export function buildTrackDataForCircuit(
  trackId: string | undefined,
  trackName: string | undefined,
  svgPath: string,
  category: MotorsportCategory,
  teams: Team[]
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

  // Rotate circuit layout around its centroid according to CIRCUIT_ORIENTATION_DEG
  // so every track has a distinct start/finish line location & launch heading.
  const orientDeg = CIRCUIT_ORIENTATION_DEG[circuitKey] ?? 0;
  if (orientDeg !== 0) {
    const rad = (orientDeg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < controlPoints.length; i++) {
      sumX += controlPoints[i].x;
      sumY += controlPoints[i].y;
    }
    const cx = sumX / controlPoints.length;
    const cy = sumY / controlPoints.length;
    controlPoints = controlPoints.map((pt) => {
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      return {
        x: cx + dx * cosA - dy * sinA,
        y: cy + dx * sinA + dy * cosA,
      };
    });
  }

  const { trackHalfWidth, maxLaneOffset, carSafeLen, carSafeWid } = getCategoryScaleConfig(category);
  const targetTrackLength = getTargetTrackLength(circuitKey, category);

  // 0a. Open up unrealistically sharp/pinched corners into wider sweeping racing arcs
  {
    let pts = controlPoints.map((p) => ({ x: p.x, y: p.y }));
    // Pass 1: Angle-selective relaxation on overly sharp vertices (keeps main straight indices 0..2 straight)
    for (let pass = 0; pass < 4; pass++) {
      const m = pts.length;
      const nextPts = pts.map((p) => ({ x: p.x, y: p.y }));
      for (let i = 0; i < m; i++) {
        if (i <= 2) continue; // Keep main start/finish straight clean
        const prev = pts[(i - 1 + m) % m];
        const curr = pts[i];
        const next = pts[(i + 1) % m];
        const v1x = curr.x - prev.x;
        const v1y = curr.y - prev.y;
        const v2x = next.x - curr.x;
        const v2y = next.y - curr.y;
        const l1 = Math.hypot(v1x, v1y) || 1;
        const l2 = Math.hypot(v2x, v2y) || 1;
        // cosTurn = 1 for straight, 0 for 90 deg, -1 for 180 deg hairpin
        const cosTurn = (v1x * v2x + v1y * v2y) / (l1 * l2);
        if (cosTurn < 0.35) {
          const strength = Math.min(0.42, (0.35 - cosTurn) * 0.36);
          const midX = (prev.x + next.x) * 0.5;
          const midY = (prev.y + next.y) * 0.5;
          nextPts[i] = {
            x: curr.x + (midX - curr.x) * strength,
            y: curr.y + (midY - curr.y) * strength,
          };
        }
      }
      pts = nextPts;
    }

    // Pass 2: Bevel any remaining tight bends into 2 wider shoulder waypoints
    const openedPts: { x: number; y: number }[] = [];
    const m2 = pts.length;
    for (let i = 0; i < m2; i++) {
      const prev = pts[(i - 1 + m2) % m2];
      const curr = pts[i];
      const next = pts[(i + 1) % m2];
      const v1x = curr.x - prev.x;
      const v1y = curr.y - prev.y;
      const v2x = next.x - curr.x;
      const v2y = next.y - curr.y;
      const l1 = Math.hypot(v1x, v1y) || 1;
      const l2 = Math.hypot(v2x, v2y) || 1;
      const cosTurn = (v1x * v2x + v1y * v2y) / (l1 * l2);
      if (i > 2 && cosTurn < 0.25) {
        openedPts.push({
          x: curr.x * 0.74 + prev.x * 0.26,
          y: curr.y * 0.74 + prev.y * 0.26,
        });
        openedPts.push({
          x: curr.x * 0.74 + next.x * 0.26,
          y: curr.y * 0.74 + next.y * 0.26,
        });
      } else {
        openedPts.push(curr);
      }
    }
    controlPoints = openedPts;
  }

  // 0b. Normalize waypoint scale around centroid so every circuit hits its category/circuit target perimeter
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

  // 1. Dense Catmull-Rom closed spline + exact uniform arc-length resampling
  //    Guarantees equal physical distance between every sample (zero grid compression in curves!)
  const n = controlPoints.length;
  const RAW_SAMPLES = NUM_SPLINE_SAMPLES * 2;
  const rawPts: { x: number; y: number }[] = [];
  const rawCumS: number[] = new Array(RAW_SAMPLES + 1).fill(0);

  for (let i = 0; i < RAW_SAMPLES; i++) {
    const u = (i / RAW_SAMPLES) * n;
    const seg = Math.floor(u) % n;
    const localT = u - Math.floor(u);

    const p0 = controlPoints[(seg - 1 + n) % n];
    const p1 = controlPoints[seg];
    const p2 = controlPoints[(seg + 1) % n];
    const p3 = controlPoints[(seg + 2) % n];

    const pt = catmullRom(p0, p1, p2, p3, localT);
    rawPts.push(pt);
    if (i > 0) {
      rawCumS[i] = rawCumS[i - 1] + Math.hypot(pt.x - rawPts[i - 1].x, pt.y - rawPts[i - 1].y);
    }
  }
  const rawTotalLen =
    rawCumS[RAW_SAMPLES - 1] +
    Math.hypot(rawPts[0].x - rawPts[RAW_SAMPLES - 1].x, rawPts[0].y - rawPts[RAW_SAMPLES - 1].y);
  rawCumS[RAW_SAMPLES] = rawTotalLen;

  const uniformPts: { x: number; y: number }[] = [];
  let rawCursor = 0;
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const targetS = (i / NUM_SPLINE_SAMPLES) * rawTotalLen;
    while (rawCursor < RAW_SAMPLES - 1 && rawCumS[rawCursor + 1] < targetS) {
      rawCursor++;
    }
    const s0 = rawCumS[rawCursor];
    const s1 = rawCumS[rawCursor + 1];
    const alpha = s1 > s0 ? (targetS - s0) / (s1 - s0) : 0;
    const pA = rawPts[rawCursor];
    const pB = rawPts[(rawCursor + 1) % RAW_SAMPLES];
    uniformPts.push({
      x: pA.x + (pB.x - pA.x) * alpha,
      y: pA.y + (pB.y - pA.y) * alpha,
    });
  }

  // 1b. Compute local curvature on uniform spline to locate the LONGEST STRAIGHT for the 20-car starting grid
  const tempTx = new Array<number>(NUM_SPLINE_SAMPLES);
  const tempTy = new Array<number>(NUM_SPLINE_SAMPLES);
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const prev = uniformPts[(i - 1 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const next = uniformPts[(i + 1) % NUM_SPLINE_SAMPLES];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    tempTx[i] = dx / len;
    tempTy[i] = dy / len;
  }
  const tempCurv = new Array<number>(NUM_SPLINE_SAMPLES);
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const pIdx = (i - 12 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES;
    const nIdx = (i + 12) % NUM_SPLINE_SAMPLES;
    tempCurv[i] = tempTx[pIdx] * tempTy[nIdx] - tempTy[pIdx] * tempTx[nIdx];
  }

  // Spacious 20-car staggered 2x2 starting grid metrics
  const gridLatOffset = Math.round(trackHalfWidth * 0.44);
  const gridStepDist = Math.max(28, carSafeLen * 1.58);
  const gridLeadDist = Math.max(38, carSafeLen * 1.95);
  const totalGridDist = gridLeadDist + 19 * gridStepDist;
  const gridSpanSamples = Math.ceil((totalGridDist / Math.max(200, rawTotalLen)) * NUM_SPLINE_SAMPLES);

  // Pick the finish-line candidate whose entire 20-car starting grid sits on the straightest section
  let bestStraightFinIdx = 0;
  let bestStraightScore = Infinity;
  for (let candFin = 0; candFin < NUM_SPLINE_SAMPLES; candFin++) {
    let gridMaxCurv = 0;
    let gridSumCurv = 0;
    const winStart = -gridSpanSamples - 6;
    const winEnd = 8;
    const winCount = winEnd - winStart + 1;
    for (let k = winStart; k <= winEnd; k++) {
      const c = Math.abs(tempCurv[(candFin + k + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES]);
      if (c > gridMaxCurv) gridMaxCurv = c;
      gridSumCurv += c;
    }
    let aheadSumCurv = 0;
    for (let k = 2; k <= 76; k += 2) {
      aheadSumCurv += Math.abs(tempCurv[(candFin + k) % NUM_SPLINE_SAMPLES]);
    }
    const score =
      gridMaxCurv * 5.0 +
      (gridSumCurv / winCount) * 8.0 +
      (aheadSumCurv / 38) * 1.4;
    if (score < bestStraightScore) {
      bestStraightScore = score;
      bestStraightFinIdx = candFin;
    }
  }

  // Rotate uniform spline so the optimal straight finish line lands cleanly at finishLineIdx (no index wraparound!)
  const finishLineIdx = Math.max(92, gridSpanSamples + 24);
  const finishLineT = finishLineIdx / NUM_SPLINE_SAMPLES;
  const rotateShift =
    (bestStraightFinIdx - finishLineIdx + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES;

  const samples: TrackSample[] = [];
  for (let i = 0; i < NUM_SPLINE_SAMPLES; i++) {
    const pt = uniformPts[(i + rotateShift) % NUM_SPLINE_SAMPLES];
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

  // Test finish line on main straight against polygon centroid to guarantee outward/inward normal orientation
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  const straightTest = samples[finishLineIdx];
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
  // Calibrated so cars brake much less in corners: open/medium curves keep >= 86% of MAX_TRACK_SPEED and tight corners keep >= 62% of MAX_TRACK_SPEED
  const racePts = samples.map((s) => ({
    x: s.x + s.nx * s.idealLane,
    y: s.y + s.ny * s.idealLane,
  }));
  const vGrip = new Array<number>(NUM_SPLINE_SAMPLES);
  const MAX_TRACK_SPEED = 285;
  const OPEN_CORNER_MIN_SPEED = MAX_TRACK_SPEED * 0.86; // >= 86% of max speed in open/medium curves
  const TIGHT_CORNER_MIN_SPEED = MAX_TRACK_SPEED * 0.62; // >= 62% of max speed in tightest corners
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
    if (absCurv <= 0.12) {
      // Straight or flat-out sweep: 100% speed
      targetV = MAX_TRACK_SPEED;
    } else if (absCurv <= 0.40) {
      // Open / medium-speed corners: smooth interpolation between 100% and 86%
      const u = (absCurv - 0.12) / (0.40 - 0.12);
      const smoothU = u * u * (3 - 2 * u);
      targetV = MAX_TRACK_SPEED - smoothU * (MAX_TRACK_SPEED - OPEN_CORNER_MIN_SPEED);
    } else {
      // Tight corners / chicanes / hairpins: smooth interpolation from 86% down to 62%
      const u = Math.min(1, (absCurv - 0.40) / (0.85 - 0.40));
      const smoothU = u * u * (3 - 2 * u);
      targetV = OPEN_CORNER_MIN_SPEED - smoothU * (OPEN_CORNER_MIN_SPEED - TIGHT_CORNER_MIN_SPEED);
    }

    vGrip[i] = Math.max(TIGHT_CORNER_MIN_SPEED, Math.min(MAX_TRACK_SPEED, targetV));
  }

  const vProfile = vGrip.slice();
  const MAX_BRAKE_DECEL = 520;
  const MAX_ACCEL = 380;
  const normDs = (totalTrackLength / NUM_SPLINE_SAMPLES) * scaleNorm;

  // Reverse braking pass (late, brief braking right before corner entry)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = NUM_SPLINE_SAMPLES - 1; i >= 0; i--) {
      const nextIdx = (i + 1) % NUM_SPLINE_SAMPLES;
      const maxApproachV = Math.sqrt(
        vProfile[nextIdx] * vProfile[nextIdx] + 2 * MAX_BRAKE_DECEL * normDs
      );
      if (vProfile[i] > maxApproachV) vProfile[i] = maxApproachV;
    }
  }
  // Forward acceleration pass (accelerate quickly out of corners onto straights)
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

  // Finish line anchor (already placed on the longest straight above; used as t=0 anchor for cumTime)

  // 5b. Precompute normalized cumulative time table (dt = segmentLength / idealSpeed)
  //     and straight-only overtaking progress table (cumStraight advances ONLY on straights!)
  const cumTime = new Array<number>(NUM_SPLINE_SAMPLES + 1);
  const cumStraight = new Array<number>(NUM_SPLINE_SAMPLES + 1);
  cumTime[0] = 0;
  cumStraight[0] = 0;
  let accumTime = 0;
  let accumStraight = 0;
  for (let step = 0; step < NUM_SPLINE_SAMPLES; step++) {
    const idx0 = (finishLineIdx + step) % NUM_SPLINE_SAMPLES;
    const idx1 = (idx0 + 1) % NUM_SPLINE_SAMPLES;
    const segLen = Math.hypot(samples[idx1].x - samples[idx0].x, samples[idx1].y - samples[idx0].y);
    const segSpeed = Math.max(50, (samples[idx0].idealSpeed + samples[idx1].idealSpeed) * 0.5);
    const dtSeg = segLen / segSpeed;
    accumTime += dtSeg;
    cumTime[step + 1] = accumTime;

    // Straight segment detection: only accumulate overtaking boost progress on straights
    const avgCurv = (Math.abs(samples[idx0].curvature) + Math.abs(samples[idx1].curvature)) * 0.5;
    const isStraightSeg = avgCurv <= 0.14 && segSpeed >= 242;
    if (isStraightSeg) {
      accumStraight += dtSeg;
    }
    cumStraight[step + 1] = accumStraight;
  }
  const totalNormTime = Math.max(1e-6, accumTime);
  const totalNormStraight = Math.max(1e-6, accumStraight);
  for (let step = 1; step < NUM_SPLINE_SAMPLES; step++) {
    cumTime[step] /= totalNormTime;
    cumStraight[step] = accumStraight > 1e-5 ? cumStraight[step] / totalNormStraight : cumTime[step];
  }
  cumTime[NUM_SPLINE_SAMPLES] = 1;
  cumStraight[NUM_SPLINE_SAMPLES] = 1;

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

  const pitStartIdx = finishLineIdx + 2;
  const pitEndIdx = Math.min(NUM_SPLINE_SAMPLES - 30, pitStartIdx + 92);

  // Determine Pit Side: prefer inwardSide along main straight if clear, else outwardSide
  const checkPitClearance = (side: 1 | -1) => {
    let ok = 0;
    for (let idx = pitStartIdx - 12; idx <= pitEndIdx + 6; idx += 14) {
      const s = samples[(idx + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
      const wx = s.x + s.nx * side * (trackHalfWidth + 60);
      const wy = s.y + s.ny * side * (trackHalfWidth + 60);
      if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 32) ok++;
    }
    return ok;
  };
  const pitSide: 1 | -1 =
    checkPitClearance(inwardSide) >= checkPitClearance(outwardSide) ? inwardSide : outwardSide;
  const standMainSide: 1 | -1 = pitSide === 1 ? -1 : 1;

  // Resolve the 10 teams of the active category so EVERY team gets its own dedicated Pit Garage & Pit Box!
  const categoryTeams = teams.filter((t) => t.category === category);
  const activePitTeams: { id: string; shortName: string; color: string; secondaryColor: string }[] = [];
  const defaultTeamPalettes = [
    { id: 't1', shortName: 'RBR', color: '#1e3a8a', secondaryColor: '#facc15' },
    { id: 't2', shortName: 'FER', color: '#dc2626', secondaryColor: '#facc15' },
    { id: 't3', shortName: 'MCL', color: '#f97316', secondaryColor: '#0f172a' },
    { id: 't4', shortName: 'MER', color: '#0d9488', secondaryColor: '#0f172a' },
    { id: 't5', shortName: 'AMR', color: '#065f46', secondaryColor: '#bef264' },
    { id: 't6', shortName: 'ALP', color: '#2563eb', secondaryColor: '#ec4899' },
    { id: 't7', shortName: 'RBV', color: '#1d4ed8', secondaryColor: '#f8fafc' },
    { id: 't8', shortName: 'WIL', color: '#0284c7', secondaryColor: '#0c1938' },
    { id: 't9', shortName: 'HAA', color: '#ef4444', secondaryColor: '#111827' },
    { id: 't10', shortName: 'SAU', color: '#22c55e', secondaryColor: '#090d16' },
  ];
  for (let i = 0; i < 10; i++) {
    const t = categoryTeams[i];
    if (t) {
      activePitTeams.push({
        id: t.id,
        shortName: (t.shortName || t.name.slice(0, 3)).toUpperCase(),
        color: t.color,
        secondaryColor: t.secondaryColor || '#0f172a',
      });
    } else {
      activePitTeams.push(defaultTeamPalettes[i % defaultTeamPalettes.length]);
    }
  }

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

  // 7.2 Pit Wall & Team Engineers along Main Straight (10 Pit Wall booths matching each team)
  for (let b = 0; b < 10; b++) {
    const idx = pitStartIdx + 10 + b * 8;
    const s = samples[idx % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * pitSide * (trackHalfWidth + 8.5);
    const wy = s.y + s.ny * pitSide * (trackHalfWidth + 8.5);
    const tm = activePitTeams[b];
    props.push({
      type: 'pit_wall',
      wx,
      wy,
      tx: s.tx,
      ty: s.ty,
      nx: s.nx * pitSide,
      ny: s.ny * pitSide,
      seed: idx,
      teamColor: tm.color,
    });
  }

  // 7.3 10 Dedicated Pit Garages & Pit Boxes (1 for each team in the championship!)
  const pitBoxes: PitTeamBoxSlot[] = [];
  for (let b = 0; b < 10; b++) {
    const idx = pitStartIdx + 10 + b * 8;
    const s = samples[idx % NUM_SPLINE_SAMPLES];
    const tm = activePitTeams[b];
    const wx = s.x + s.nx * pitSide * (trackHalfWidth + 60);
    const wy = s.y + s.ny * pitSide * (trackHalfWidth + 60);

    pitBoxes.push({
      teamId: tm.id,
      teamShortName: tm.shortName,
      teamColor: tm.color,
      secondaryColor: tm.secondaryColor,
      bayNum: b + 1,
      sampleIdx: idx,
      splineT: (idx % NUM_SPLINE_SAMPLES) / NUM_SPLINE_SAMPLES,
    });

    props.push({
      type: 'pit_garage',
      wx,
      wy,
      tx: s.tx,
      ty: s.ty,
      nx: -s.nx * pitSide,
      ny: -s.ny * pitSide,
      teamId: tm.id,
      teamShortName: tm.shortName,
      teamColor: tm.color,
      secondaryColor: tm.secondaryColor,
      bayNum: b + 1,
      sampleIdx: idx,
    });
  }

  // 7.4 Scoring Tower near Start/Finish
  const towerCandidates = [pitEndIdx + 10, finishLineIdx - 18, finishLineIdx + 32];
  for (const tIdx of towerCandidates) {
    const s = samples[(tIdx + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * pitSide * (trackHalfWidth + 32);
    const wy = s.y + s.ny * pitSide * (trackHalfWidth + 32);
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 20) {
      props.push({ type: 'scoring_tower', wx, wy });
      break;
    }
  }

  // 7.5 Jumbotron Screen along Sector 1/2
  for (let probe = pitEndIdx + 32; probe < pitEndIdx + 300; probe += 28) {
    const s = samples[probe % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * outwardSide * (trackHalfWidth + 48);
    const wy = s.y + s.ny * outwardSide * (trackHalfWidth + 48);
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 34) {
      props.push({ type: 'jumbotron', wx, wy, tx: s.tx, ty: s.ty });
      break;
    }
  }

  // 7.6 Team Motorhomes behind Pit Garages
  for (let k = 0; k < 5; k++) {
    const s = samples[(pitStartIdx + 16 + k * 19) % NUM_SPLINE_SAMPLES];
    const wx = s.x + s.nx * pitSide * (trackHalfWidth + 106);
    const wy = s.y + s.ny * pitSide * (trackHalfWidth + 106);
    if (getMinDistToTrackCenter(wx, wy) > trackHalfWidth + 56) {
      props.push({
        type: 'motorhome',
        wx,
        wy,
        tx: s.tx,
        ty: s.ty,
        color: activePitTeams[(k * 2) % activePitTeams.length].color,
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

  // Main Straight Grandstands opposite the Pit Lane & along the 20-car starting grid
  for (let k = -2; k < 4; k++) {
    tryPlaceGrandstand(finishLineIdx + k * 24, standMainSide, roofPalette[0]);
  }
  // Additional Grandstands distributed cleanly around the circuit's straights & wide corners
  let standGroup = 1;
  for (let baseIdx = pitEndIdx + 28; baseIdx < NUM_SPLINE_SAMPLES - 45; baseIdx += 110) {
    if (Math.abs(samples[baseIdx].curvature) < 0.28) {
      const col = roofPalette[standGroup % roofPalette.length];
      const placed1 = tryPlaceGrandstand(baseIdx, outwardSide, col);
      if (placed1) {
        tryPlaceGrandstand(baseIdx + 18, outwardSide, col);
        tryPlaceGrandstand(baseIdx + 36, outwardSide, col);
        standGroup++;
      } else if (tryPlaceGrandstand(baseIdx, inwardSide, col)) {
        tryPlaceGrandstand(baseIdx + 18, inwardSide, col);
        standGroup++;
      }
    }
  }

  // 7.8 Tire Barriers & Tecpro Blocks outside Gravel Zones
  for (const gz of gravelZones) {
    const step = 5;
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
  for (let idx = 0; idx < NUM_SPLINE_SAMPLES; idx += 10) {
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

  // 7.13 Stadium Floodlight Towers & Track Illumination Pools (turned ON during Night races!)
  const floodlightPools: { wx: number; wy: number; radius: number }[] = [];
  const lightStep = 28;
  for (let idx = 0; idx < NUM_SPLINE_SAMPLES; idx += lightStep) {
    const s = samples[idx];
    const inPitWindow = idx >= pitStartIdx - 4 && idx <= pitEndIdx + 6;
    const preferredSide: 1 | -1 = inPitWindow ? standMainSide : (idx / lightStep) % 2 === 0 ? outwardSide : inwardSide;
    const altSide: 1 | -1 = preferredSide === 1 ? -1 : 1;
    const poleDist = trackHalfWidth + 19;

    let chosenSide: 1 | -1 | null = null;
    for (const candidate of [preferredSide, altSide] as const) {
      if (candidate === pitSide && inPitWindow) continue;
      const testX = s.x + s.nx * candidate * poleDist;
      const testY = s.y + s.ny * candidate * poleDist;
      if (getMinDistToTrackCenter(testX, testY) > trackHalfWidth + 11) {
        chosenSide = candidate;
        break;
      }
    }

    if (chosenSide !== null) {
      props.push({
        type: 'floodlight',
        wx: s.x + s.nx * chosenSide * poleDist,
        wy: s.y + s.ny * chosenSide * poleDist,
        nx: s.nx,
        ny: s.ny,
        side: chosenSide,
        aimX: s.x,
        aimY: s.y,
      });
    }

    // Add continuous overlapping light pools along the asphalt centerline
    floodlightPools.push({
      wx: s.x,
      wy: s.y,
      radius: trackHalfWidth * 2.6,
    });
  }
  // Extra floodlight pool over pit apron & start/finish grid
  for (let idx = pitStartIdx; idx <= pitEndIdx; idx += 18) {
    const s = samples[idx % NUM_SPLINE_SAMPLES];
    floodlightPools.push({
      wx: s.x + s.nx * pitSide * (trackHalfWidth + 16),
      wy: s.y + s.ny * pitSide * (trackHalfWidth + 16),
      radius: trackHalfWidth * 2.1,
    });
  }

  return {
    circuitKey,
    theme,
    samples,
    cumTime,
    cumStraight,
    baseSplineLapUnits: totalNormTime,
    totalTrackLength,
    trackHalfWidth,
    maxLaneOffset,
    carSafeLen,
    carSafeWid,
    finishLineIdx,
    finishLineT,
    gridLeadDist,
    gridStepDist,
    gridLatOffset,
    pitSide,
    pitStartIdx,
    pitEndIdx,
    pitBoxes,
    gravelZones,
    kerbSegments,
    brakingZones,
    props,
    floodlightPools,
    bounds: { minX, maxX, minY, maxY },
  };
}

function timeFractionToStraightProgress(
  cumTime: number[],
  cumStraight: number[],
  timeFrac: number
): number {
  const u = Math.max(0, Math.min(1, timeFrac));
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
  return cumStraight[lo] + (cumStraight[lo + 1] - cumStraight[lo]) * frac;
}

function evalUnwrappedStraightProgress(
  cumTime: number[],
  cumStraight: number[],
  unwrappedTimeFrac: number
): number {
  const wholeLaps = Math.floor(unwrappedTimeFrac);
  const rem = unwrappedTimeFrac - wholeLaps;
  return wholeLaps + timeFractionToStraightProgress(cumTime, cumStraight, rem);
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

export function getSampleAtT(samples: TrackSample[], t: number): TrackSample {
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
  const resScale = SPRITE_SIZE / 128; // 1.5x sharper at 192px while preserving exact world footprint
  const scale = 1.65 * resScale;

  // Isometric upper-left directional sun vector in world XY for realistic metallic side shading
  const sunX = -0.62;
  const sunY = -0.78;

  function proj(lx: number, ly: number, lz: number) {
    const wx = (lx * cosY - ly * sinY) * scale;
    const wy = (lx * sinY + ly * cosY) * scale;
    const wz = lz * scale;
    return {
      x: cx + (wx - wy) * ISO_COS,
      y: cy + (wx + wy) * ISO_SIN - wz,
    };
  }

  function faceShade(baseHex: string, nxLocal: number, nyLocal: number, baseBias = -8): string {
    const wnx = nxLocal * cosY - nyLocal * sinY;
    const wny = nxLocal * sinY + nyLocal * cosY;
    const dot = wnx * sunX + wny * sunY;
    const delta = Math.round(baseBias + dot * 22);
    return shadeColor(baseHex, delta);
  }

  function drawPoly(
    pts: [number, number, number][],
    fill: string | null,
    stroke: string | null = null,
    lineWidth = 1.0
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
      targetCtx.lineWidth = lineWidth * resScale;
      targetCtx.lineJoin = 'round';
      targetCtx.stroke();
    }
  }

  function drawLine3D(
    a: [number, number, number],
    b: [number, number, number],
    stroke: string,
    lineWidth = 1.0
  ) {
    const pa = proj(a[0], a[1], a[2]);
    const pb = proj(b[0], b[1], b[2]);
    targetCtx.beginPath();
    targetCtx.moveTo(pa.x, pa.y);
    targetCtx.lineTo(pb.x, pb.y);
    targetCtx.strokeStyle = stroke;
    targetCtx.lineWidth = lineWidth * resScale;
    targetCtx.lineCap = 'round';
    targetCtx.stroke();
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
      drawPoly(faces[f].pts, faces[f].col, outline, 0.55);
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
      0.62
    );
  }

  // Sculpted 8-corner tapered/sloped aero prism (supports nosecones, coke-bottle sidepods & fastbacks)
  function drawTaperedPrism(
    b0: [number, number, number], // rear-left bottom
    b1: [number, number, number], // front-left bottom
    b2: [number, number, number], // front-right bottom
    b3: [number, number, number], // rear-right bottom
    t0: [number, number, number], // rear-left top
    t1: [number, number, number], // front-left top
    t2: [number, number, number], // front-right top
    t3: [number, number, number], // rear-right top
    baseColor: string,
    topColor: string,
    outline: string | null = '#0f172a'
  ) {
    const faceDepth = (pts: [number, number, number][]) => {
      let sx = 0;
      let sy = 0;
      for (const p of pts) {
        sx += p[0];
        sy += p[1];
      }
      sx /= pts.length;
      sy /= pts.length;
      return sx * (cosY + sinY) + sy * (cosY - sinY);
    };

    const sides: { pts: [number, number, number][]; col: string; depth: number }[] = [
      { pts: [b0, b1, t1, t0], col: faceShade(baseColor, 0, -1, -12), depth: faceDepth([b0, b1, t1, t0]) },
      { pts: [b3, b2, t2, t3], col: faceShade(baseColor, 0, 1, -12), depth: faceDepth([b3, b2, t2, t3]) },
      { pts: [b0, b3, t3, t0], col: faceShade(baseColor, -1, 0, -16), depth: faceDepth([b0, b3, t3, t0]) },
      { pts: [b1, b2, t2, t1], col: faceShade(baseColor, 1, 0, -6), depth: faceDepth([b1, b2, t2, t1]) },
    ];
    sides.sort((a, b) => a.depth - b.depth);
    for (let i = 2; i < sides.length; i++) {
      drawPoly(sides[i].pts, sides[i].col, outline, 0.52);
    }
    drawPoly([t0, t1, t2, t3], topColor, outline, 0.6);
  }

  // High-detail rounded cylindrical motorsport wheel with compound sidewall ring, alloy rim & lock nut
  function drawWheel(wx: number, wy: number, r: number, w: number, isAeroCover = false) {
    const yIn = wy - w * 0.5;
    const yOut = wy + w * 0.5;
    const zTop = r * 1.56;
    const zMid = r * 0.8;
    const chamferX = r * 0.42;

    // Ground ambient-occlusion contact patch under the tire
    drawPoly(
      [
        [wx - r * 1.08, yIn - 0.3, 0.05],
        [wx + r * 1.08, yIn - 0.3, 0.05],
        [wx + r * 1.08, yOut + 0.3, 0.05],
        [wx - r * 1.08, yOut + 0.3, 0.05],
      ],
      'rgba(2, 6, 23, 0.48)'
    );

    // Sculpted chamfered tire body (lower + upper chamfered profile for rounded cylinder look!)
    drawTaperedPrism(
      [wx - r * 0.92, yIn, 0.25],
      [wx + r * 0.92, yIn, 0.25],
      [wx + r * 0.92, yOut, 0.25],
      [wx - r * 0.92, yOut, 0.25],
      [wx - r, yIn, zMid],
      [wx + r, yIn, zMid],
      [wx + r, yOut, zMid],
      [wx - r, yOut, zMid],
      '#111827',
      '#18212f',
      '#020617'
    );
    drawTaperedPrism(
      [wx - r, yIn, zMid],
      [wx + r, yIn, zMid],
      [wx + r, yOut, zMid],
      [wx - r, yOut, zMid],
      [wx - (r - chamferX), yIn + 0.14, zTop],
      [wx + (r - chamferX), yIn + 0.14, zTop],
      [wx + (r - chamferX), yOut - 0.14, zTop],
      [wx - (r - chamferX), yOut - 0.14, zTop],
      '#18212f',
      '#243044',
      '#020617'
    );

    // Subtle vulcanized rubber tread sheen highlight across the crown of the tire
    drawPoly(
      [
        [wx - (r - chamferX) * 0.55, yIn + w * 0.22, zTop + 0.04],
        [wx + (r - chamferX) * 0.55, yIn + w * 0.22, zTop + 0.04],
        [wx + (r - chamferX) * 0.55, yOut - w * 0.22, zTop + 0.04],
        [wx - (r - chamferX) * 0.55, yOut - w * 0.22, zTop + 0.04],
      ],
      'rgba(148, 163, 184, 0.18)'
    );

    // Outer sidewall compound ring + alloy rim + center wheel nut (visible on outer-facing side)
    const outerSideY = wy > 0 ? yOut + 0.08 : yIn - 0.08;
    const hub = proj(wx, outerSideY, zMid);
    const ringR = Math.max(2.1, r * 0.62 * resScale);
    const rimR = Math.max(1.3, r * 0.36 * resScale);

    // Dark sidewall dish
    targetCtx.beginPath();
    targetCtx.arc(hub.x, hub.y, ringR * 1.06, 0, Math.PI * 2);
    targetCtx.fillStyle = '#090d16';
    targetCtx.fill();

    // Compound colored stripe ring (Pirelli/slick color)
    targetCtx.beginPath();
    targetCtx.arc(hub.x, hub.y, ringR, 0, Math.PI * 2);
    targetCtx.strokeStyle = spec.tireColor;
    targetCtx.lineWidth = Math.max(1.15, 1.35 * resScale);
    targetCtx.stroke();

    // Metallic wheel rim / F1 aero cover
    targetCtx.beginPath();
    targetCtx.arc(hub.x, hub.y, rimR, 0, Math.PI * 2);
    targetCtx.fillStyle = isAeroCover ? '#1e293b' : '#475569';
    targetCtx.fill();
    targetCtx.strokeStyle = '#cbd5e1';
    targetCtx.lineWidth = 0.65 * resScale;
    targetCtx.stroke();

    // Center-lock metallic wheel nut
    targetCtx.beginPath();
    targetCtx.arc(hub.x, hub.y, Math.max(0.9, rimR * 0.38), 0, Math.PI * 2);
    targetCtx.fillStyle = wy > 0 ? '#ef4444' : '#38bdf8';
    targetCtx.fill();
  }

  // Detailed 3D motorsport helmet with forward-facing wrapped visor, crown stripe & specular sheen
  function drawDetailedHelmet(hx: number, hy: number, hz: number, radiusPx: number) {
    const helm = proj(hx, hy, hz);
    const r = radiusPx * resScale;
    const helmLight = shadeColor(spec.helmet, 26);
    const helmDark = shadeColor(spec.helmet, -32);

    // Base helmet dome gradient
    const grad = targetCtx.createRadialGradient(
      helm.x - r * 0.32,
      helm.y - r * 0.35,
      r * 0.12,
      helm.x,
      helm.y,
      r
    );
    grad.addColorStop(0, helmLight);
    grad.addColorStop(0.55, spec.helmet);
    grad.addColorStop(1, helmDark);

    targetCtx.beginPath();
    targetCtx.arc(helm.x, helm.y, r, 0, Math.PI * 2);
    targetCtx.fillStyle = grad;
    targetCtx.fill();
    targetCtx.strokeStyle = '#020617';
    targetCtx.lineWidth = 0.85 * resScale;
    targetCtx.stroke();

    // Forward-pointing screen direction for visor orientation
    const fwd = proj(hx + 4, hy, hz);
    const vAngle = Math.atan2(fwd.y - helm.y, fwd.x - helm.x);

    // Dark tinted wraparound racing visor facing forward
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(helm.x, helm.y, r * 0.88, vAngle - 0.68, vAngle + 0.68);
    targetCtx.strokeStyle = '#020617';
    targetCtx.lineWidth = Math.max(1.8, r * 0.46);
    targetCtx.lineCap = 'round';
    targetCtx.stroke();

    // Iridescent cyan/gold visor reflection strip
    targetCtx.beginPath();
    targetCtx.arc(helm.x, helm.y, r * 0.86, vAngle - 0.42, vAngle + 0.12);
    targetCtx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
    targetCtx.lineWidth = Math.max(0.8, r * 0.16);
    targetCtx.stroke();
    targetCtx.restore();

    // Crisp white specular clearcoat glint on top crown
    targetCtx.beginPath();
    targetCtx.ellipse(
      helm.x - r * 0.28,
      helm.y - r * 0.34,
      r * 0.32,
      r * 0.18,
      -0.45,
      0,
      Math.PI * 2
    );
    targetCtx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    targetCtx.fill();
  }

  const pGloss = shadeColor(spec.primary, 28);
  const pLight = shadeColor(spec.primary, 14);
  const pDark = shadeColor(spec.primary, -22);
  const pDeep = shadeColor(spec.primary, -36);
  const sLight = shadeColor(spec.secondary, 12);
  const sDark = shadeColor(spec.secondary, -18);

  // ==========================================================================
  // A) KART DE COMPETIÇÃO 3D HD (CHASSI TUBULAR, MOTOR 2T, ESCAPAMENTO, BOLHAS & PILOTO)
  // ==========================================================================
  if (spec.category === 'kart') {
    // Soft two-tier ground shadow
    drawPoly(
      [
        [13.2, -7.8, 0],
        [13.2, 7.8, 0],
        [-12.6, 8.2, 0],
        [-12.6, -8.2, 0],
      ],
      'rgba(6, 10, 20, 0.24)'
    );
    drawPoly(
      [
        [12.0, -6.9, 0.02],
        [12.0, 6.9, 0.02],
        [-11.5, 7.2, 0.02],
        [-11.5, -7.2, 0.02],
      ],
      'rgba(2, 6, 23, 0.44)'
    );

    // Floor tray + exposed metallic tubular steel chassis rails
    drawBox(-9.8, 9.2, -4.6, 4.6, 0.5, 1.25, '#1e293b', '#0f172a', '#020617', '#020617');
    drawLine3D([-9.4, -4.9, 1.3], [8.8, -4.4, 1.3], '#94a3b8', 1.15);
    drawLine3D([-9.4, 4.9, 1.3], [8.8, 4.4, 1.3], '#94a3b8', 1.15);

    // Molded black rear plastic bumper with mounts
    drawBox(-11.8, -9.4, -7.4, 7.4, 0.9, 2.8, '#1f2937', '#111827', '#020617', '#020617');
    drawLine3D([-11.2, -6.8, 2.85], [-11.2, 6.8, 2.85], 'rgba(255,255,255,0.16)', 0.75);

    // Depth-sorted kart wheels
    const kWheels = [
      { x: 7.4, y: -6.3, r: 2.55, w: 2.4 },
      { x: 7.4, y: 6.3, r: 2.55, w: 2.4 },
      { x: -7.2, y: -6.7, r: 2.95, w: 3.1 },
      { x: -7.2, y: 6.7, r: 2.95, w: 3.1 },
    ].sort((a, b) => {
      const da = a.x * cosY - a.y * sinY + (a.x * sinY + a.y * cosY);
      const db = b.x * cosY - b.y * sinY + (b.x * sinY + b.y * cosY);
      return da - db;
    });

    drawWheel(kWheels[0].x, kWheels[0].y, kWheels[0].r, kWheels[0].w);
    drawWheel(kWheels[1].x, kWheels[1].y, kWheels[1].r, kWheels[1].w);

    // Sculpted sidepods (tapered aerodynamic kart pods + livery decals)
    drawTaperedPrism(
      [-4.8, -7.3, 1.15],
      [4.4, -6.9, 1.15],
      [4.4, -3.5, 1.15],
      [-4.8, -3.5, 1.15],
      [-4.4, -7.0, 3.65],
      [4.0, -6.6, 3.45],
      [4.0, -3.7, 3.45],
      [-4.4, -3.7, 3.65],
      spec.primary,
      pLight,
      '#0f172a'
    );
    drawTaperedPrism(
      [-4.8, 3.5, 1.15],
      [4.4, 3.5, 1.15],
      [4.4, 6.9, 1.15],
      [-4.8, 7.3, 1.15],
      [-4.4, 3.7, 3.65],
      [4.0, 3.7, 3.45],
      [4.0, 6.6, 3.45],
      [-4.4, 7.0, 3.65],
      spec.primary,
      pLight,
      '#0f172a'
    );
    // Sidepod racing decals
    drawPoly(
      [
        [-3.8, -6.8, 3.7],
        [3.4, -6.4, 3.52],
        [3.4, -5.2, 3.52],
        [-3.8, -5.5, 3.7],
      ],
      spec.accent
    );
    drawPoly(
      [
        [-3.8, 5.5, 3.7],
        [3.4, 5.2, 3.52],
        [3.4, 6.4, 3.52],
        [-3.8, 6.8, 3.7],
      ],
      spec.accent
    );

    // Curved front spoiler bumper + sloped Nassau fairing with racing number plate
    drawTaperedPrism(
      [8.2, -5.9, 0.85],
      [12.3, -5.2, 0.85],
      [12.3, 5.2, 0.85],
      [8.2, 5.9, 0.85],
      [8.5, -5.6, 2.85],
      [11.9, -4.8, 2.35],
      [11.9, 4.8, 2.35],
      [8.5, 5.6, 2.85],
      spec.primary,
      pLight,
      '#0f172a'
    );
    drawPoly(
      [
        [3.4, -2.55, 5.75],
        [10.4, -2.05, 2.65],
        [10.4, 2.05, 2.65],
        [3.4, 2.55, 5.75],
      ],
      pLight,
      '#0f172a',
      0.8
    );
    // Number plate on Nassau panel
    drawPoly(
      [
        [4.6, -1.45, 5.25],
        [9.0, -1.2, 3.28],
        [9.0, 1.2, 3.28],
        [4.6, 1.45, 5.25],
      ],
      '#f8fafc',
      '#0f172a',
      0.45
    );
    drawPoly(
      [
        [5.2, -0.55, 4.98],
        [8.4, -0.45, 3.55],
        [8.4, 0.45, 3.55],
        [5.2, 0.55, 4.98],
      ],
      spec.accent
    );

    // Chrome 2-stroke finned engine block + black expansion exhaust pipe + left water radiator
    drawBox(-6.6, -1.2, 2.1, 4.9, 1.5, 4.6, '#e2e8f0', '#94a3b8', '#475569', '#0f172a');
    drawLine3D([-6.2, 2.4, 4.65], [-1.6, 2.4, 4.65], '#334155', 0.7);
    drawLine3D([-6.2, 3.3, 4.65], [-1.6, 3.3, 4.65], '#334155', 0.7);
    drawLine3D([-6.2, 4.2, 4.65], [-1.6, 4.2, 4.65], '#334155', 0.7);
    // Tuned exhaust pipe curving behind seat
    drawBox(-9.2, -5.6, -1.8, 3.2, 2.4, 3.7, '#334155', '#1e293b', '#0f172a', '#020617');
    // Left side aluminum radiator
    drawBox(-5.2, -1.0, -4.8, -2.8, 1.6, 4.5, '#cbd5e1', '#64748b', '#334155', '#0f172a');

    // Steering column + wheel
    drawLine3D([4.2, 0, 4.4], [1.6, 0, 5.1], '#0f172a', 1.3);
    drawLine3D([1.8, -1.5, 5.2], [1.8, 1.5, 5.2], '#111827', 1.6);

    // Bucket seat + Driver torso & arms holding wheel + detailed helmet
    drawBox(-4.3, 1.1, -2.7, 2.7, 1.6, 5.0, spec.primary, pDark, pLight, '#0f172a');
    // Driver shoulders stripe
    drawPoly(
      [
        [-3.4, -2.4, 5.06],
        [0.4, -2.2, 5.06],
        [0.4, -1.3, 5.06],
        [-3.4, -1.3, 5.06],
      ],
      spec.secondary
    );
    drawPoly(
      [
        [-3.4, 1.3, 5.06],
        [0.4, 1.3, 5.06],
        [0.4, 2.2, 5.06],
        [-3.4, 2.4, 5.06],
      ],
      spec.secondary
    );
    drawLine3D([-0.4, -2.2, 4.7], [1.8, -1.3, 5.2], pDark, 1.5);
    drawLine3D([-0.4, 2.2, 4.7], [1.8, 1.3, 5.2], pDark, 1.5);
    drawDetailedHelmet(-1.2, 0, 7.25, 4.25);

    drawWheel(kWheels[2].x, kWheels[2].y, kWheels[2].r, kWheels[2].w);
    drawWheel(kWheels[3].x, kWheels[3].y, kWheels[3].r, kWheels[3].w);
    return;
  }

  // ==========================================================================
  // B) SAFETY CAR GT 3D HD (CUPÊ ESPORTIVO FIA COM AEROFÓLIO, VIDROS E GIROFLEX)
  // ==========================================================================
  if (spec.category === 'sc') {
    // Two-tier soft shadow
    drawPoly(
      [
        [17.4, -8.4, 0],
        [17.4, 8.4, 0],
        [-16.8, 8.4, 0],
        [-16.8, -8.4, 0],
      ],
      'rgba(6, 10, 20, 0.25)'
    );
    drawPoly(
      [
        [16.4, -7.6, 0.02],
        [16.4, 7.6, 0.02],
        [-15.8, 7.6, 0.02],
        [-15.8, -7.6, 0.02],
      ],
      'rgba(2, 6, 23, 0.45)'
    );

    // Carbon front splitter & side skirts
    drawBox(-15.8, 16.9, -7.5, 7.5, 0.65, 1.35, '#0f172a', '#020617', '#1e293b', '#020617');

    // GT alloy wheels depth-sorted
    const scWheels = [
      { x: 10.2, y: -6.9, r: 3.1, w: 2.2 },
      { x: 10.2, y: 6.9, r: 3.1, w: 2.2 },
      { x: -9.8, y: -6.9, r: 3.2, w: 2.4 },
      { x: -9.8, y: 6.9, r: 3.2, w: 2.4 },
    ].sort((a, b) => {
      const da = a.x * cosY - a.y * sinY + (a.x * sinY + a.y * cosY);
      const db = b.x * cosY - b.y * sinY + (b.x * sinY + b.y * cosY);
      return da - db;
    });
    drawWheel(scWheels[0].x, scWheels[0].y, scWheels[0].r, scWheels[0].w);
    drawWheel(scWheels[1].x, scWheels[1].y, scWheels[1].r, scWheels[1].w);

    // Sculpted GT metallic silver chassis (tapered hood & muscular rear haunches)
    drawTaperedPrism(
      [-15.4, -7.3, 1.2],
      [16.2, -6.9, 1.2],
      [16.2, 6.9, 1.2],
      [-15.4, 7.3, 1.2],
      [-14.8, -6.8, 4.9],
      [15.4, -6.1, 3.7],
      [15.4, 6.1, 3.7],
      [-14.8, 6.8, 4.9],
      '#94a3b8',
      '#e2e8f0',
      '#0f172a'
    );

    // Hood vents + FIA center stripe
    drawPoly(
      [
        [5.8, -1.6, 4.55],
        [14.6, -1.4, 3.82],
        [14.6, 1.4, 3.82],
        [5.8, 1.6, 4.55],
      ],
      '#ef4444'
    );
    drawPoly(
      [
        [8.4, -4.4, 4.35],
        [11.8, -4.1, 4.08],
        [11.8, -2.5, 4.08],
        [8.4, -2.7, 4.35],
      ],
      '#1e293b'
    );
    drawPoly(
      [
        [8.4, 2.7, 4.35],
        [11.8, 2.5, 4.08],
        [11.8, 4.1, 4.08],
        [8.4, 4.4, 4.35],
      ],
      '#1e293b'
    );

    // Crisp LED headlights + red LED taillights
    drawPoly(
      [
        [15.0, -5.8, 3.65],
        [16.1, -5.2, 2.95],
        [16.1, -3.4, 2.95],
        [15.0, -3.7, 3.65],
      ],
      '#f8fafc',
      '#38bdf8',
      0.5
    );
    drawPoly(
      [
        [15.0, 3.7, 3.65],
        [16.1, 3.4, 2.95],
        [16.1, 5.2, 2.95],
        [15.0, 5.8, 3.65],
      ],
      '#f8fafc',
      '#38bdf8',
      0.5
    );
    drawPoly(
      [
        [-15.3, -6.2, 4.3],
        [-15.3, -3.6, 4.3],
        [-15.3, -3.6, 3.2],
        [-15.3, -6.2, 3.2],
      ],
      '#ef4444'
    );
    drawPoly(
      [
        [-15.3, 3.6, 4.3],
        [-15.3, 6.2, 4.3],
        [-15.3, 6.2, 3.2],
        [-15.3, 3.6, 3.2],
      ],
      '#ef4444'
    );

    // Fastback tinted glass greenhouse + metallic roof
    drawTaperedPrism(
      [-10.2, -5.8, 4.8],
      [6.4, -5.5, 4.45],
      [6.4, 5.5, 4.45],
      [-10.2, 5.8, 4.8],
      [-6.8, -4.7, 7.6],
      [2.2, -4.5, 7.5],
      [2.2, 4.5, 7.5],
      [-6.8, 4.7, 7.6],
      '#0f172a',
      '#cbd5e1',
      '#020617'
    );
    // Windshield glass reflection streak
    drawLine3D([4.8, -3.6, 5.4], [3.1, 2.4, 6.8], 'rgba(226, 232, 240, 0.5)', 1.2);

    // FIA Amber/Green Roof Lightbar
    drawBox(-2.2, 0.4, -4.6, -0.8, 7.6, 9.0, '#fbbf24', '#f59e0b', '#d97706', '#020617');
    drawBox(-2.2, 0.4, -0.8, 0.8, 7.6, 9.0, '#1e293b', '#0f172a', '#020617', '#020617');
    drawBox(-2.2, 0.4, 0.8, 4.6, 7.6, 9.0, '#fbbf24', '#f59e0b', '#d97706', '#020617');

    // Carbon GT Rear Wing on twin struts
    drawBox(-15.8, -13.0, -6.9, 6.9, 5.4, 6.3, '#0f172a', '#1e293b', '#020617', '#020617');
    drawLine3D([-14.2, -3.8, 4.8], [-14.4, -3.8, 5.5], '#334155', 1.1);
    drawLine3D([-14.2, 3.8, 4.8], [-14.4, 3.8, 5.5], '#334155', 1.1);

    drawWheel(scWheels[2].x, scWheels[2].y, scWheels[2].r, scWheels[2].w);
    drawWheel(scWheels[3].x, scWheels[3].y, scWheels[3].r, scWheels[3].w);
    return;
  }

  // ==========================================================================
  // C) MONOPOSTOS 3D HD ESCULPIDOS: F3, F2 E F1 (PROPORÇÕES, AERODINÂMICA & DETALHES)
  // ==========================================================================
  const isF3 = spec.category === 'f3';
  const isF2 = spec.category === 'f2';
  const isF1 = !isF3 && !isF2;
  const lm = isF3 ? 0.86 : isF2 ? 0.93 : 1.0;
  const wm = isF3 ? 0.88 : isF2 ? 0.95 : 1.0;

  // 1. Sombra projetada em 2 camadas (penumbra suave + núcleo sob o assoalho)
  drawPoly(
    [
      [18.6 * lm, -8.2 * wm, 0],
      [18.6 * lm, 8.2 * wm, 0],
      [-17.4 * lm, 8.6 * wm, 0],
      [-17.4 * lm, -8.6 * wm, 0],
    ],
    'rgba(6, 10, 20, 0.22)'
  );
  drawPoly(
    [
      [17.4 * lm, -3.4 * wm, 0.02],
      [17.4 * lm, 3.4 * wm, 0.02],
      [10.2 * lm, 7.6 * wm, 0.02],
      [-15.8 * lm, 7.8 * wm, 0.02],
      [-15.8 * lm, -7.8 * wm, 0.02],
      [10.2 * lm, -7.6 * wm, 0.02],
    ],
    'rgba(2, 6, 23, 0.44)'
  );

  // 2. Assoalho Venturi em fibra de carbono + bordas laterais + difusor traseiro
  drawTaperedPrism(
    [-14.2 * lm, -6.2 * wm, 0.45],
    [8.4 * lm, -6.7 * wm, 0.45],
    [8.4 * lm, 6.7 * wm, 0.45],
    [-14.2 * lm, 6.2 * wm, 0.45],
    [-14.0 * lm, -6.0 * wm, 1.25],
    [8.0 * lm, -6.5 * wm, 1.25],
    [8.0 * lm, 6.5 * wm, 1.25],
    [-14.0 * lm, 6.0 * wm, 1.25],
    '#0f172a',
    '#1e293b',
    '#020617'
  );
  // Subtle floor edge aerodynamic winglet accents (F1 & F2)
  if (!isF3) {
    drawLine3D([-9.5 * lm, -6.45 * wm, 1.32], [5.8 * lm, -6.55 * wm, 1.32], spec.accent, 0.85);
    drawLine3D([-9.5 * lm, 6.45 * wm, 1.32], [5.8 * lm, 6.55 * wm, 1.32], spec.accent, 0.85);
  }
  // Rear diffuser vertical strakes
  drawLine3D([-14.3 * lm, -3.2 * wm, 0.6], [-14.3 * lm, -3.2 * wm, 1.85], '#334155', 0.85);
  drawLine3D([-14.3 * lm, 0, 0.6], [-14.3 * lm, 0, 1.9], '#334155', 0.85);
  drawLine3D([-14.3 * lm, 3.2 * wm, 0.6], [-14.3 * lm, 3.2 * wm, 1.85], '#334155', 0.85);

  // 3. Rodas ordenadas por profundidade isométrica
  const wheels = [
    { x: 10.9 * lm, y: -6.9 * wm, r: 3.45 * wm, w: 2.95 * wm },
    { x: 10.9 * lm, y: 6.9 * wm, r: 3.45 * wm, w: 2.95 * wm },
    { x: -10.5 * lm, y: -7.1 * wm, r: 3.95 * wm, w: 3.55 * wm },
    { x: -10.5 * lm, y: 7.1 * wm, r: 3.95 * wm, w: 3.55 * wm },
  ];
  wheels.sort((a, b) => {
    const da = a.x * cosY - a.y * sinY + (a.x * sinY + a.y * cosY);
    const db = b.x * cosY - b.y * sinY + (b.x * sinY + b.y * cosY);
    return da - db;
  });

  // 2 rodas traseiras (mais distantes na profundidade)
  drawWheel(wheels[0].x, wheels[0].y, wheels[0].r, wheels[0].w, isF1);
  drawWheel(wheels[1].x, wheels[1].y, wheels[1].r, wheels[1].w, isF1);

  // 4. Suspensão Double-Wishbone em carbono (braços em V superior e inferior)
  const wishbones: [[number, number, number], [number, number, number]][] = [
    // Front Left V-wishbone
    [[10.9 * lm, -6.1 * wm, 2.5], [12.1 * lm, -1.6 * wm, 2.7]],
    [[10.9 * lm, -6.1 * wm, 2.5], [8.3 * lm, -2.0 * wm, 2.9]],
    [[10.9 * lm, -6.0 * wm, 1.5], [9.2 * lm, -1.8 * wm, 1.6]],
    // Front Right V-wishbone
    [[10.9 * lm, 6.1 * wm, 2.5], [12.1 * lm, 1.6 * wm, 2.7]],
    [[10.9 * lm, 6.1 * wm, 2.5], [8.3 * lm, 2.0 * wm, 2.9]],
    [[10.9 * lm, 6.0 * wm, 1.5], [9.2 * lm, 1.8 * wm, 1.6]],
    // Rear Left V-wishbone
    [[-10.4 * lm, -6.3 * wm, 2.5], [-8.4 * lm, -2.1 * wm, 2.9]],
    [[-10.4 * lm, -6.3 * wm, 2.5], [-12.0 * lm, -1.8 * wm, 2.5]],
    // Rear Right V-wishbone
    [[-10.4 * lm, 6.3 * wm, 2.5], [-8.4 * lm, 2.1 * wm, 2.9]],
    [[-10.4 * lm, 6.3 * wm, 2.5], [-12.0 * lm, 1.8 * wm, 2.5]],
  ];
  for (const [pa, pb] of wishbones) {
    drawLine3D(pa, pb, '#334155', 0.95);
  }

  // 5. Asa Dianteira Multi-Flap esculpida por categoria
  if (isF3) {
    drawTaperedPrism(
      [11.7, -6.8, 0.75],
      [15.4, -6.4, 0.75],
      [15.4, 6.4, 0.75],
      [11.7, 6.8, 0.75],
      [11.9, -6.6, 1.75],
      [15.1, -6.2, 1.45],
      [15.1, 6.2, 1.45],
      [11.9, 6.6, 1.75],
      '#1e293b',
      '#334155',
      '#020617'
    );
    drawPoly(
      [
        [12.1, -6.3, 1.85],
        [14.3, -6.1, 1.65],
        [14.3, 6.1, 1.65],
        [12.1, 6.3, 1.85],
      ],
      spec.primary,
      '#0f172a',
      0.55
    );
    drawBox(11.4, 15.5, -7.15, -6.5, 0.85, 2.95, spec.primary, pDark, pLight, '#020617');
    drawBox(11.4, 15.5, 6.5, 7.15, 0.85, 2.95, spec.primary, pDark, pLight, '#020617');
  } else if (isF2) {
    drawTaperedPrism(
      [12.5, -7.4, 0.75],
      [16.8, -6.8, 0.75],
      [16.8, 6.8, 0.75],
      [12.5, 7.4, 0.75],
      [12.7, -7.2, 1.85],
      [16.5, -6.5, 1.4],
      [16.5, 6.5, 1.4],
      [12.7, 7.2, 1.85],
      spec.secondary,
      sLight,
      '#020617'
    );
    drawPoly(
      [
        [13.1, -6.9, 1.95],
        [16.8, 0, 1.55],
        [13.1, 6.9, 1.95],
        [12.6, 6.7, 1.95],
        [12.6, -6.7, 1.95],
      ],
      spec.primary,
      '#0f172a',
      0.58
    );
    drawLine3D([13.9, -6.3, 1.82], [16.0, 0, 1.58], '#020617', 0.55);
    drawLine3D([13.9, 6.3, 1.82], [16.0, 0, 1.58], '#020617', 0.55);
    drawBox(12.4, 16.6, -7.75, -7.05, 0.85, 3.15, spec.accent, pDark, pLight, '#020617');
    drawBox(12.4, 16.6, 7.05, 7.75, 0.85, 3.15, spec.accent, pDark, pLight, '#020617');
  } else {
    // F1: Swept multi-element front wing with sculpted curved endplates & color flaps
    drawTaperedPrism(
      [13.2, -7.9, 0.75],
      [17.8, -7.1, 0.75],
      [17.8, 7.1, 0.75],
      [13.2, 7.9, 0.75],
      [13.5, -7.6, 1.9],
      [17.4, -6.8, 1.4],
      [17.4, 6.8, 1.4],
      [13.5, 7.6, 1.9],
      spec.secondary,
      sLight,
      '#020617'
    );
    // Swept upper flap + dark carbon flap slot line
    drawPoly(
      [
        [13.8, -7.3, 2.0],
        [16.3, -6.8, 1.7],
        [17.2, 0, 1.55],
        [16.3, 6.8, 1.7],
        [13.8, 7.3, 2.0],
      ],
      spec.accent,
      '#0f172a',
      0.55
    );
    drawLine3D([14.9, -6.9, 1.88], [16.5, 0, 1.64], '#0f172a', 0.55);
    drawLine3D([14.9, 6.9, 1.88], [16.5, 0, 1.64], '#0f172a', 0.55);
    // Curved sculpted front wing endplates
    drawTaperedPrism(
      [13.0, -8.25, 0.8],
      [17.7, -7.6, 0.8],
      [17.7, -7.05, 0.8],
      [13.0, -7.5, 0.8],
      [13.2, -8.05, 3.25],
      [16.7, -7.45, 2.45],
      [16.7, -7.05, 2.45],
      [13.2, -7.5, 3.25],
      spec.primary,
      pGloss,
      '#020617'
    );
    drawTaperedPrism(
      [13.0, 7.5, 0.8],
      [17.7, 7.05, 0.8],
      [17.7, 7.6, 0.8],
      [13.0, 8.25, 0.8],
      [13.2, 7.5, 3.25],
      [16.7, 7.05, 2.45],
      [16.7, 7.45, 2.45],
      [13.2, 8.05, 3.25],
      spec.primary,
      pGloss,
      '#020617'
    );
  }

  // 6. Sidepods esculpidos com undercut & cintura "Coke-Bottle" + entradas de ar + guelras
  // Sidepod Esquerdo
  drawTaperedPrism(
    [-8.6 * lm, -4.4 * wm, 1.35],
    [5.4 * lm, -6.0 * wm, 1.35],
    [5.4 * lm, -2.1 * wm, 1.35],
    [-8.6 * lm, -1.8 * wm, 1.35],
    [-8.2 * lm, -3.9 * wm, 4.1],
    [4.9 * lm, -5.8 * wm, 4.35],
    [4.9 * lm, -2.2 * wm, 4.45],
    [-8.2 * lm, -1.9 * wm, 4.1],
    spec.primary,
    pLight,
    '#0f172a'
  );
  // Sidepod Direito
  drawTaperedPrism(
    [-8.6 * lm, 1.8 * wm, 1.35],
    [5.4 * lm, 2.1 * wm, 1.35],
    [5.4 * lm, 6.0 * wm, 1.35],
    [-8.6 * lm, 4.4 * wm, 1.35],
    [-8.2 * lm, 1.9 * wm, 4.1],
    [4.9 * lm, 2.2 * wm, 4.45],
    [4.9 * lm, 5.8 * wm, 4.35],
    [-8.2 * lm, 3.9 * wm, 4.1],
    spec.primary,
    pLight,
    '#0f172a'
  );

  // Dark recessed front sidepod radiator intake mouths
  drawPoly(
    [
      [5.35 * lm, -5.6 * wm, 2.0],
      [5.35 * lm, -2.5 * wm, 2.0],
      [5.05 * lm, -2.5 * wm, 3.9],
      [5.05 * lm, -5.5 * wm, 3.85],
    ],
    '#020617'
  );
  drawPoly(
    [
      [5.35 * lm, 2.5 * wm, 2.0],
      [5.35 * lm, 5.6 * wm, 2.0],
      [5.05 * lm, 5.5 * wm, 3.85],
      [5.05 * lm, 2.5 * wm, 3.9],
    ],
    '#020617'
  );

  // Sidepod racing livery chevron stripes + cooling gill louvers
  drawPoly(
    [
      [-7.2 * lm, -4.1 * wm, 4.18],
      [4.2 * lm, -5.5 * wm, 4.42],
      [4.2 * lm, -4.2 * wm, 4.45],
      [-7.2 * lm, -3.1 * wm, 4.18],
    ],
    spec.accent
  );
  drawPoly(
    [
      [-7.2 * lm, 3.1 * wm, 4.18],
      [4.2 * lm, 4.2 * wm, 4.45],
      [4.2 * lm, 5.5 * wm, 4.42],
      [-7.2 * lm, 4.1 * wm, 4.18],
    ],
    spec.accent
  );
  // Top cooling louver slits on sidepods
  for (let g = 0; g < 3; g++) {
    const gx = (-1.8 - g * 1.6) * lm;
    drawLine3D([gx, -3.8 * wm, 4.32], [gx + 0.5 * lm, -2.7 * wm, 4.35], '#0f172a', 0.6);
    drawLine3D([gx, 3.8 * wm, 4.32], [gx + 0.5 * lm, 2.7 * wm, 4.35], '#0f172a', 0.6);
  }

  // Tomada de ar lateral exclusiva do F3
  if (isF3) {
    drawBox(-4.6, 0.4, -5.5, -3.4, 4.15, 5.75, '#1e293b', '#0f172a', '#020617', '#020617');
    drawPoly(
      [
        [0.45, -5.3, 4.3],
        [0.45, -3.6, 4.3],
        [0.45, -3.6, 5.55],
        [0.45, -5.3, 5.55],
      ],
      '#020617'
    );
  }

  // 7. Monocoque central, cobertura de motor afunilada e bico aerodinâmico esculpido
  drawTaperedPrism(
    [-12.4 * lm, -1.7 * wm, 1.45],
    [7.4 * lm, -2.45 * wm, 1.45],
    [7.4 * lm, 2.45 * wm, 1.45],
    [-12.4 * lm, 1.7 * wm, 1.45],
    [-12.0 * lm, -1.35 * wm, 4.6],
    [7.2 * lm, -2.35 * wm, 5.05],
    [7.2 * lm, 2.35 * wm, 5.05],
    [-12.0 * lm, 1.35 * wm, 4.6],
    spec.primary,
    pLight,
    '#0f172a'
  );

  // Tapered sloped nosecone from bulkhead to front wing tip
  drawTaperedPrism(
    [7.2 * lm, -2.35 * wm, 1.5],
    [16.8 * lm, -0.88 * wm, 1.55],
    [16.8 * lm, 0.88 * wm, 1.55],
    [7.2 * lm, 2.35 * wm, 1.5],
    [7.2 * lm, -2.2 * wm, 5.0],
    [16.6 * lm, -0.78 * wm, 2.35],
    [16.6 * lm, 0.78 * wm, 2.35],
    [7.2 * lm, 2.2 * wm, 5.0],
    spec.primary,
    pLight,
    '#0f172a'
  );

  // Racing nose stripe (secondary color) + glossy metallic clearcoat sheen along nose ridge
  drawPoly(
    [
      [7.4 * lm, -0.85 * wm, 5.02],
      [16.0 * lm, -0.35 * wm, 2.48],
      [16.0 * lm, 0.35 * wm, 2.48],
      [7.4 * lm, 0.85 * wm, 5.02],
    ],
    spec.secondary
  );
  drawPoly(
    [
      [7.8 * lm, -0.32 * wm, 5.04],
      [15.8 * lm, -0.14 * wm, 2.52],
      [15.8 * lm, 0.14 * wm, 2.52],
      [7.8 * lm, 0.32 * wm, 5.04],
    ],
    'rgba(255,255,255,0.42)'
  );
  // Tiny pitot tube sensor on nose
  drawLine3D([11.4 * lm, 0, 3.95], [11.4 * lm, 0, 4.85], '#cbd5e1', 0.6);

  // 8. Tomada de ar (Roll-Hoop Airbox) + Broadcast T-Cam + Barbatana dorsal (Shark Fin)
  drawTaperedPrism(
    [-9.8 * lm, -1.25 * wm, 4.65],
    [-1.7 * lm, -1.35 * wm, 4.95],
    [-1.7 * lm, 1.35 * wm, 4.95],
    [-9.8 * lm, 1.25 * wm, 4.65],
    [-9.4 * lm, -0.85 * wm, isF3 ? 6.05 : 6.65],
    [-1.9 * lm, -1.15 * wm, isF3 ? 6.6 : 7.15],
    [-1.9 * lm, 1.15 * wm, isF3 ? 6.6 : 7.15],
    [-9.4 * lm, 0.85 * wm, isF3 ? 6.05 : 6.65],
    spec.primary,
    spec.secondary,
    '#020617'
  );
  // Dark recessed overhead airbox intake mouth right behind driver's helmet
  drawPoly(
    [
      [-1.72 * lm, -0.92 * wm, 5.45],
      [-1.72 * lm, 0.92 * wm, 5.45],
      [-1.85 * lm, 0.72 * wm, isF3 ? 6.45 : 6.95],
      [-1.85 * lm, -0.72 * wm, isF3 ? 6.45 : 6.95],
    ],
    '#020617'
  );
  // Iconic FIA Broadcast T-Cam pod atop roll hoop
  const tCamZ = isF3 ? 7.3 : 7.95;
  drawLine3D([-2.4 * lm, 0, tCamZ - 0.85], [-2.4 * lm, 0, tCamZ], '#0f172a', 1.1);
  drawLine3D([-2.4 * lm, -1.45 * wm, tCamZ], [-2.4 * lm, 1.45 * wm, tCamZ], '#0f172a', 1.35);
  drawLine3D([-2.4 * lm, -1.3 * wm, tCamZ + 0.08], [-2.4 * lm, 1.3 * wm, tCamZ + 0.08], spec.accent, 0.65);

  // Dorsal Shark Fin (F2 & F1)
  if (!isF3) {
    drawPoly(
      [
        [-11.9 * lm, 0, 4.65],
        [-3.4 * lm, 0, 7.05],
        [-11.7 * lm, 0, 6.55],
      ],
      spec.primary,
      '#0f172a',
      0.65
    );
    drawLine3D([-11.7 * lm, 0, 6.55], [-3.4 * lm, 0, 7.05], spec.accent, 0.85);
  }

  // 9. Cockpit profundo, Ombros do piloto, Volante, Capacete 3D com Viseira e Halo Titânio
  drawPoly(
    [
      [-1.8 * lm, -1.75 * wm, 5.05],
      [3.8 * lm, -1.45 * wm, 5.05],
      [3.8 * lm, 1.45 * wm, 5.05],
      [-1.8 * lm, 1.75 * wm, 5.05],
    ],
    '#060a14',
    '#1e293b',
    0.6
  );
  // Driver race-suit shoulders inside cockpit
  drawPoly(
    [
      [-1.2 * lm, -1.35 * wm, 5.15],
      [1.4 * lm, -1.2 * wm, 5.15],
      [1.4 * lm, 1.2 * wm, 5.15],
      [-1.2 * lm, 1.35 * wm, 5.15],
    ],
    pDark
  );
  // Carbon steering wheel top rim visible ahead of helmet
  drawLine3D([2.8 * lm, -0.85 * wm, 5.35], [2.8 * lm, 0.85 * wm, 5.35], '#1e293b', 1.25);

  // Detailed 3D Helmet with forward-facing visor & specular crown glint
  drawDetailedHelmet(0.55 * lm, 0, 5.85, 3.25);

  // Sculpted Titanium Halo (front central nose pillar + curved lateral hoop + highlight)
  const hFrontBase = proj(4.3 * lm, 0, 5.05);
  const hFrontTop = proj(4.15 * lm, 0, 6.25);
  const hLeft = proj(-1.4 * lm, -1.85 * wm, 5.75);
  const hRight = proj(-1.4 * lm, 1.85 * wm, 5.75);
  const haloColor = isF3 ? '#cbd5e1' : '#111827';
  const haloHi = isF3 ? '#ffffff' : '#64748b';

  targetCtx.lineCap = 'round';
  targetCtx.strokeStyle = haloColor;
  targetCtx.lineWidth = 1.75 * resScale;
  targetCtx.beginPath();
  targetCtx.moveTo(hFrontBase.x, hFrontBase.y);
  targetCtx.lineTo(hFrontTop.x, hFrontTop.y);
  targetCtx.stroke();

  targetCtx.beginPath();
  targetCtx.moveTo(hLeft.x, hLeft.y);
  targetCtx.quadraticCurveTo(hFrontTop.x, hFrontTop.y - 0.6 * resScale, hRight.x, hRight.y);
  targetCtx.stroke();

  // Metallic top highlight along Halo
  targetCtx.strokeStyle = haloHi;
  targetCtx.lineWidth = 0.55 * resScale;
  targetCtx.beginPath();
  targetCtx.moveTo(hLeft.x, hLeft.y - 0.4 * resScale);
  targetCtx.quadraticCurveTo(hFrontTop.x, hFrontTop.y - 1.0 * resScale, hRight.x, hRight.y - 0.4 * resScale);
  targetCtx.stroke();

  // Espelhos retrovisores aerodinâmicos com haste (F2 & F1)
  if (!isF3) {
    drawLine3D([3.8 * lm, -2.2 * wm, 4.7], [4.0 * lm, -3.5 * wm, 4.65], '#0f172a', 0.8);
    drawLine3D([3.8 * lm, 2.2 * wm, 4.7], [4.0 * lm, 3.5 * wm, 4.65], '#0f172a', 0.8);
    drawBox(3.4 * lm, 4.6 * lm, -4.5 * wm, -3.3 * wm, 4.3, 5.0, spec.accent, pDark, pDeep, '#020617');
    drawBox(3.4 * lm, 4.6 * lm, 3.3 * wm, 4.5 * wm, 4.3, 5.0, spec.accent, pDark, pDeep, '#020617');
  }

  // 10. Asa Traseira Multi-Elemento + Swan-Neck DRS Pylon + Luz LED FIA Traseira
  const rwW = isF3 ? 5.0 : isF2 ? 5.65 : 5.95;
  // Swan-neck central DRS mounting pylon
  drawLine3D([-12.4 * lm, 0, 3.2], [-14.2 * lm, 0, 6.2], '#0f172a', 1.45);
  // Rear crash structure & FIA Red LED Rain/ERS Taillight
  drawBox(-14.8 * lm, -12.2 * lm, -0.95 * wm, 0.95 * wm, 1.8, 3.4, '#1e293b', '#0f172a', '#020617', '#020617');
  drawPoly(
    [
      [-14.85 * lm, -0.45 * wm, 2.1],
      [-14.85 * lm, 0.45 * wm, 2.1],
      [-14.85 * lm, 0.45 * wm, 3.15],
      [-14.85 * lm, -0.45 * wm, 3.15],
    ],
    '#ef4444'
  );

  // Main rear wing plane + DRS upper flap with clean slot gap
  drawBox(
    -16.2 * lm,
    -12.9 * lm,
    -rwW,
    rwW,
    5.45,
    6.45,
    isF2 ? spec.primary : spec.secondary,
    pDark,
    sDark,
    '#020617'
  );
  // DRS upper flap with accent sponsor stripe
  drawTaperedPrism(
    [-16.4 * lm, -(rwW - 0.25), 6.55],
    [-13.9 * lm, -(rwW - 0.25), 6.35],
    [-13.9 * lm, rwW - 0.25, 6.35],
    [-16.4 * lm, rwW - 0.25, 6.55],
    [-16.5 * lm, -(rwW - 0.25), 7.25],
    [-14.2 * lm, -(rwW - 0.25), 6.95],
    [-14.2 * lm, rwW - 0.25, 6.95],
    [-16.5 * lm, rwW - 0.25, 7.25],
    spec.accent,
    spec.accent,
    '#020617'
  );
  // Contoured Rear Wing Endplates
  drawTaperedPrism(
    [-16.6 * lm, -(rwW + 0.35), 2.1],
    [-12.6 * lm, -(rwW + 0.35), 2.3],
    [-12.6 * lm, -(rwW - 0.38), 2.3],
    [-16.6 * lm, -(rwW - 0.38), 2.1],
    [-16.7 * lm, -(rwW + 0.3), 7.35],
    [-13.1 * lm, -(rwW + 0.3), 7.15],
    [-13.1 * lm, -(rwW - 0.35), 7.15],
    [-16.7 * lm, -(rwW - 0.35), 7.35],
    spec.primary,
    pGloss,
    '#020617'
  );
  drawTaperedPrism(
    [-16.6 * lm, rwW - 0.38, 2.1],
    [-12.6 * lm, rwW - 0.38, 2.3],
    [-12.6 * lm, rwW + 0.35, 2.3],
    [-16.6 * lm, rwW + 0.35, 2.1],
    [-16.7 * lm, rwW - 0.35, 7.35],
    [-13.1 * lm, rwW - 0.35, 7.15],
    [-13.1 * lm, rwW + 0.3, 7.15],
    [-16.7 * lm, rwW + 0.3, 7.35],
    spec.primary,
    pGloss,
    '#020617'
  );

  // 11. Rodas da frente (mais próximas da câmera na profundidade)
  drawWheel(wheels[2].x, wheels[2].y, wheels[2].r, wheels[2].w, isF1);
  drawWheel(wheels[3].x, wheels[3].y, wheels[3].r, wheels[3].w, isF1);
}

function getLazySpriteFrame(spec: CarSpriteSpec, frameIdx: number): HTMLCanvasElement {
  const key = `${spec.category}|${spec.primary}|${spec.secondary}|${spec.accent}|${spec.helmet}|${spec.tireColor}`;
  let arr = lazySpriteCache.get(key);
  if (!arr) {
    if (lazySpriteCache.size >= MAX_CACHED_LIVERIES) {
      const oldestKey = lazySpriteCache.keys().next().value;
      if (oldestKey !== undefined) {
        lazySpriteCache.delete(oldestKey);
      }
    }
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
  pitPhase?: 'none' | 'entering' | 'stopping' | 'stopped' | 'exiting';
  pitProgress?: number; // 0..1 progress inside the stopped phase
  teamId?: string;
  hasCrossedFinish?: boolean;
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
      timeOfDay = 'tarde',
      trackFlagState = 'green',
      driverHelmetColor = '#fde047',
      ersBoostActiveThisLap = false,
      category = 'f1',
      cameraTarget = 'player',
      fullscreenMode = false,
      startLineStage = 'none',
      redLightsCount = 0,
      preferredDriverName,
      onLiveTrackStandings,
      physicsFrameRef,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    const playerDriverName = useMemo(() => {
      if (preferredDriverName) {
        const preferred = racePositions.find((c) => c.driverName === preferredDriverName);
        if (preferred) return preferred.driverName;
      }
      const p = racePositions.find((c) => c.isPlayer);
      return p ? p.driverName : racePositions[0]?.driverName || '';
    }, [racePositions, preferredDriverName]);

    const [focusedDriverName, setFocusedDriverName] = useState<string>(playerDriverName);
    const [zoomIdx, setZoomIdx] = useState<number>(1); // Default MÉDIO (1.15)
    const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(true);
    const focusedDriverRef = useRef<string>(focusedDriverName);
    focusedDriverRef.current = focusedDriverName;
    const zoomIdxRef = useRef<number>(zoomIdx);
    zoomIdxRef.current = zoomIdx;

    useEffect(() => {
      if (!preferredDriverName) return;
      const exists = racePositions.some((c) => c.driverName === preferredDriverName);
      if (exists) {
        focusedDriverRef.current = preferredDriverName;
        setFocusedDriverName(preferredDriverName);
      }
    }, [preferredDriverName]);

    useEffect(() => {
      if (cameraTarget === 'leader') {
        const leader = racePositions.find((c) => c.pos === 1) || racePositions[0];
        if (leader) setFocusedDriverName(leader.driverName);
      } else if (playerDriverName) {
        focusedDriverRef.current = playerDriverName;
        setFocusedDriverName(playerDriverName);
      }
    }, [cameraTarget, playerDriverName]);

    useEffect(() => {
      if (!playerDriverName) return;
      const exists = racePositions.some((c) => c.driverName === focusedDriverName);
      if (!focusedDriverName || !exists) {
        focusedDriverRef.current = playerDriverName;
        setFocusedDriverName(playerDriverName);
      }
    }, [playerDriverName, racePositions, focusedDriverName]);

    const teamsSignature = useMemo(() => {
      let sig = '';
      for (let i = 0; i < teams.length; i++) {
        if (i > 0) sig += '|';
        sig += `${teams[i].id}:${teams[i].color}:${teams[i].name}`;
      }
      return sig;
    }, [teams]);

    const teamColorMap = useMemo(() => {
      const map = new Map<string, string>();
      for (let i = 0; i < teams.length; i++) {
        map.set(teams[i].id, teams[i].color);
      }
      return map;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [teamsSignature]);
    const teamColorMapRef = useRef(teamColorMap);
    teamColorMapRef.current = teamColorMap;

    const teamsLatestRef = useRef(teams);
    teamsLatestRef.current = teams;

    const trackData = useMemo(
      () => buildTrackDataForCircuit(trackId, trackName, svgPath, category, teamsLatestRef.current),
      [trackId, trackName, svgPath, category, teamsSignature]
    );
    const trackDataRef = useRef(trackData);
    trackDataRef.current = trackData;

    const [liveStandingsMap, setLiveStandingsMap] = useState<Map<string, LiveTrackStandingEntry>>(
      () => new Map()
    );
    const lastEmittedPosKeyRef = useRef<string>('');
    const lastGapEmitTimeRef = useRef<number>(0);

    // Cached canvas contexts, gradients, minimap track bitmap, and zero-GC shadow scratch buffers
    const mainCtxRef = useRef<CanvasRenderingContext2D | null>(null);
    const minimapCtxRef = useRef<CanvasRenderingContext2D | null>(null);
    const minimapBgCacheRef = useRef<{
      key: string;
      canvas: HTMLCanvasElement;
      scale: number;
      offX: number;
      offY: number;
    } | null>(null);
    const lastMinimapDrawMsRef = useRef<number>(0);
    const overlayGradCacheRef = useRef<{
      key: string;
      sunrise: CanvasGradient | null;
      vignette: CanvasGradient | null;
    }>({ key: '', sunrise: null, vignette: null });
    const shadowScratchRef = useRef({
      ptsX: new Float64Array(8),
      ptsY: new Float64Array(8),
      ord: new Int32Array(8),
      lower: new Int32Array(10),
      upper: new Int32Array(10),
    });

    const propsRef = useRef({
      isRacing,
      racePositions,
      currentLap,
      totalLaps,
      liveWeather,
      timeOfDay,
      trackFlagState,
      driverHelmetColor,
      ersBoostActiveThisLap,
      category,
      startLineStage,
      redLightsCount,
      onLiveTrackStandings,
      physicsFrameRef,
    });
    propsRef.current = {
      isRacing,
      racePositions,
      currentLap,
      totalLaps,
      liveWeather,
      timeOfDay,
      trackFlagState,
      driverHelmetColor,
      ersBoostActiveThisLap,
      category,
      startLineStage,
      redLightsCount,
      onLiveTrackStandings,
      physicsFrameRef,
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
      lastEmittedPosKeyRef.current = '';
      lastGapEmitTimeRef.current = 0;
      minimapBgCacheRef.current = null;
      lastMinimapDrawMsRef.current = 0;
      setLiveStandingsMap(new Map());
    }, [trackId, svgPath]);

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
      let ctx = mainCtxRef.current;
      if (!ctx || ctx.canvas !== canvas) {
        ctx = canvas.getContext('2d', { alpha: false });
        mainCtxRef.current = ctx;
      }
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
        cumStraight,
        totalTrackLength,
        trackHalfWidth,
        maxLaneOffset,
        carSafeLen,
        carSafeWid,
        finishLineIdx,
        finishLineT,
        gridLeadDist,
        gridStepDist,
        gridLatOffset,
        pitSide,
        pitStartIdx,
        pitEndIdx,
        pitBoxes,
        gravelZones,
        kerbSegments,
        brakingZones,
        props: trackProps,
        floodlightPools,
        bounds,
        theme,
      } = td;

      const {
        racePositions: liveCars,
        currentLap: curLap,
        totalLaps: maxLaps,
        liveWeather: weather,
        timeOfDay: activeTimeOfDay,
        trackFlagState: flagState,
        driverHelmetColor: playerHelmet,
        category: activeCategory,
        isRacing: racingNow,
        startLineStage: activeStartStage,
        redLightsCount: activeRedLights,
      } = propsRef.current;
      const colorsMap = teamColorMapRef.current;

      const isWet = weather === 'Chuva' || weather === 'Chuva Leve' || weather === 'Chuva Pesada';
      const isHeavyRain = weather === 'Chuva Pesada' || weather === 'Chuva';
      const isNight = activeTimeOfDay === 'noite';
      const isMorning = activeTimeOfDay === 'manha';

      // =========================================================================
      // STEP 1: CONTINUOUS REAL-TIME PHYSICS RENDERER (SINGLE SOURCE OF TRUTH)
      //   When physicsFrameRef.current is active, positions, lanes, pit states,
      //   and standings are read directly from the fixed-timestep physics world
      //   with smooth sub-step alpha interpolation — ZERO teleport, ZERO fake gaps.
      // =========================================================================
      const statesMap = carStatesMapRef.current;
      const activeList: SimCarState[] = [];
      const physSnap = propsRef.current.physicsFrameRef?.current || null;

      const isParkedOnStartGrid =
        activeStartStage === 'grid_intro' ||
        activeStartStage === 'lights_count' ||
        (physSnap ? physSnap.isParkedOnGrid : curLap === 0 && lapProgress <= 0.0005);

      if (physSnap && !isParkedOnStartGrid && physSnap.cars.length > 0) {
        const alpha = Math.max(0, Math.min(1, physSnap.alpha));
        const liveStandingsEntries: LiveTrackStandingEntry[] = [];

        for (let i = 0; i < physSnap.cars.length; i++) {
          const pCar = physSnap.cars[i];
          const interpProg =
            pCar.prevTotalProgress + (pCar.totalProgress - pCar.prevTotalProgress) * alpha;
          const lapFrac = ((interpProg % 1) + 1) % 1;
          const t = (((finishLineT + lapFrac) % 1) + 1) % 1;
          const interpLane = pCar.prevLaneOffset + (pCar.laneOffset - pCar.prevLaneOffset) * alpha;

          const currSample = getSampleAtT(samples, t);
          const h = hashString(pCar.driverName);
          const primary = colorsMap.get(pCar.teamId) || (pCar.isPlayer ? '#ec4899' : '#2563eb');
          const livery = getTeamLiveryPalette(primary, pCar.teamId);
          const tireColor = TIRE_RING_COLORS[pCar.tireCompound] || '#eab308';
          const helmet = pCar.helmetColor
            ? pCar.helmetColor
            : pCar.isPlayer
            ? playerHelmet
            : RIVAL_HELMET_PALETTE[h % RIVAL_HELMET_PALETTE.length];

          let st = statesMap.get(pCar.driverName);
          if (!st) {
            st = {
              driverName: pCar.driverName,
              code: getDriverCode(pCar.driverName),
              isPlayer: pCar.isPlayer,
              primary,
              secondary: livery.secondary,
              accent: livery.accent,
              helmet,
              tireColor,
              t,
              laneOffset: interpLane,
              targetLane: pCar.targetLane,
              laneVel: pCar.laneVel,
              wx: currSample.x + currSample.nx * interpLane,
              wy: currSample.y + currSample.ny * interpLane,
              yaw: Math.atan2(currSample.ty, currSample.tx),
              braking: pCar.braking,
              pos: pCar.pos,
              prevPos: pCar.pos,
              posChange: 0,
              posChangeTimer: 0,
              screenX: 0,
              screenY: 0,
              dnf: pCar.dnf,
              inPit: pCar.inPit,
              pitPhase: pCar.pitPhase,
              pitProgress: pCar.pitProgress,
              teamId: pCar.teamId,
              hasCrossedFinish: pCar.hasCrossedFinish,
            };
            statesMap.set(pCar.driverName, st);
          }

          if (st.pos !== pCar.pos) {
            st.posChange = st.pos - pCar.pos;
            st.posChangeTimer = 2.5;
            st.prevPos = st.pos;
            st.pos = pCar.pos;
          } else if (st.posChangeTimer > 0) {
            st.posChangeTimer = Math.max(0, st.posChangeTimer - dt);
            if (st.posChangeTimer === 0) st.posChange = 0;
          }

          st.primary = primary;
          st.secondary = livery.secondary;
          st.accent = livery.accent;
          st.helmet = helmet;
          st.tireColor = tireColor;
          st.isPlayer = pCar.isPlayer;
          st.t = t;
          st.laneOffset = interpLane;
          st.targetLane = pCar.targetLane;
          st.laneVel = pCar.laneVel;
          st.braking = pCar.braking;
          st.dnf = pCar.dnf;
          st.inPit = pCar.inPit;
          st.pitPhase = pCar.pitPhase;
          st.pitProgress = pCar.pitProgress;
          st.teamId = pCar.teamId;
          st.hasCrossedFinish = pCar.hasCrossedFinish;

          activeList.push(st);
          liveStandingsEntries.push({
            driverName: pCar.driverName,
            livePos: pCar.pos,
            liveGapStr: pCar.gap,
          });
        }

        // Sync corner leaderboard immediately on position swap or every ~300ms for gap updates
        if (liveStandingsEntries.length > 0) {
          let posKey = '';
          for (let i = 0; i < liveStandingsEntries.length; i++) {
            if (i > 0) posKey += '|';
            posKey += liveStandingsEntries[i].driverName;
          }
          const orderChanged = posKey !== lastEmittedPosKeyRef.current;
          const gapRefreshDue = nowMs - lastGapEmitTimeRef.current >= 300;
          if (orderChanged || gapRefreshDue) {
            lastEmittedPosKeyRef.current = posKey;
            lastGapEmitTimeRef.current = nowMs;
            const nextMap = new Map<string, LiveTrackStandingEntry>();
            for (let i = 0; i < liveStandingsEntries.length; i++) {
              nextMap.set(liveStandingsEntries[i].driverName, liveStandingsEntries[i]);
            }
            setLiveStandingsMap(nextMap);
          }
        }
      } else {
        // Starting grid formation (grid_intro / lights_count) or static preview fallback
        for (let i = 0; i < liveCars.length; i++) {
          const car = liveCars[i];
          const gridIdx = Math.max(0, Math.min(19, (car.startGridPos || car.pos) - 1));
          const t =
            typeof car.totalProgress === 'number' && !isParkedOnStartGrid
              ? (((finishLineT + (((car.totalProgress % 1) + 1) % 1)) % 1) + 1) % 1
              : (((finishLineT - (gridLeadDist + gridIdx * gridStepDist) / totalTrackLength) % 1) + 1) % 1;
          const laneOffset =
            typeof car.laneOffset === 'number' && !isParkedOnStartGrid
              ? car.laneOffset
              : gridIdx % 2 === 0
              ? -gridLatOffset
              : gridLatOffset;

          const currSample = getSampleAtT(samples, t);
          const h = hashString(car.driverName);
          const primary = colorsMap.get(car.teamId) || (car.isPlayer ? '#ec4899' : '#2563eb');
          const livery = getTeamLiveryPalette(primary, car.teamId);
          const tireColor = TIRE_RING_COLORS[car.tireCompound] || '#eab308';
          const helmet = car.helmetColor
            ? car.helmetColor
            : car.isPlayer
            ? playerHelmet
            : RIVAL_HELMET_PALETTE[h % RIVAL_HELMET_PALETTE.length];

          let st = statesMap.get(car.driverName);
          if (!st) {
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
              laneOffset,
              targetLane: laneOffset,
              laneVel: 0,
              wx: currSample.x + currSample.nx * laneOffset,
              wy: currSample.y + currSample.ny * laneOffset,
              yaw: Math.atan2(currSample.ty, currSample.tx),
              braking: 0,
              pos: car.pos,
              prevPos: car.pos,
              posChange: 0,
              posChangeTimer: 0,
              screenX: 0,
              screenY: 0,
              dnf: Boolean(car.dnf),
              inPit: Boolean(car.inPit),
              pitPhase: car.pitPhase || 'none',
              pitProgress: car.pitProgress || 0,
              teamId: car.teamId,
              hasCrossedFinish: Boolean(car.hasCrossedFinish),
            };
            statesMap.set(car.driverName, st);
          }

          st.primary = primary;
          st.secondary = livery.secondary;
          st.accent = livery.accent;
          st.helmet = helmet;
          st.tireColor = tireColor;
          st.isPlayer = car.isPlayer;
          st.t = t;
          st.laneOffset = laneOffset;
          st.targetLane = laneOffset;
          st.laneVel = 0;
          st.braking = 0;
          st.pos = car.pos;
          st.dnf = Boolean(car.dnf);
          st.inPit = Boolean(car.inPit);
          st.pitPhase = car.pitPhase || 'none';
          st.pitProgress = car.pitProgress || 0;
          st.teamId = car.teamId;
          st.hasCrossedFinish = Boolean(car.hasCrossedFinish);

          activeList.push(st);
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
        const tangentYaw = Math.atan2(sample.ty, sample.tx);
        const forwardDot = moveDx * sample.tx + moveDy * sample.ty;

        let targetYaw = tangentYaw;
        if (moveDist > 0.18 && moveDist < 220 && forwardDot > moveDist * 0.55) {
          const moveYaw = Math.atan2(moveDy, moveDx);
          let steerOffset = moveYaw - tangentYaw;
          while (steerOffset > Math.PI) steerOffset -= Math.PI * 2;
          while (steerOffset < -Math.PI) steerOffset += Math.PI * 2;
          const clampedSteer = Math.max(-0.35, Math.min(0.35, steerOffset));
          targetYaw = tangentYaw + clampedSteer;
        }

        let diff = targetYaw - car.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        car.yaw += diff * Math.min(1, dt * 14);
        car.wx = newWx;
        car.wy = newWy;

        // Titanium sparks at high speed on straights (formula cars only, dry track)
        if (
          racingNow &&
          !isParkedOnStartGrid &&
          !(curLap <= 1 && lapProgress < 0.08) &&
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
      let focusedCar =
        activeList.find((c) => c.driverName === focusName) ||
        activeList.find((c) => c.isPlayer) ||
        activeList[0];

      // If the default player car retired (DNF) and the user chose to keep watching,
      // automatically follow an active teammate or the current race leader so the camera stays on the action.
      if (focusedCar?.dnf && focusName === playerDriverName) {
        const activeTeammate = rankedActive.find((c) => !c.dnf && c.isPlayer);
        const activeLeader = rankedActive.find((c) => !c.dnf);
        if (activeTeammate) {
          focusedCar = activeTeammate;
        } else if (activeLeader) {
          focusedCar = activeLeader;
        }
      }

      if (focusedCar) {
        const targetIso = worldToIso(focusedCar.wx, focusedCar.wy, 0);
        meta.camIsoX = targetIso.x;
        meta.camIsoY = targetIso.y;
        meta.camVelX = 0;
        meta.camVelY = 0;
        meta.camInitialized = true;
      }

      const zoom = ZOOM_PRESETS[zoomIdxRef.current] || 1.15;
      const halfW = viewW * 0.5;
      const halfH = viewH * 0.5;
      const camX = meta.camIsoX;
      const camY = meta.camIsoY;
      const cosZoom = ISO_COS * zoom;
      const sinZoom = ISO_SIN * zoom;
      const baseScreenX = halfW - camX * zoom;
      const baseScreenY = halfH - camY * zoom;

      function toScreenX(wx: number, wy: number) {
        return baseScreenX + (wx - wy) * cosZoom;
      }
      function toScreenY(wx: number, wy: number, wz = 0) {
        return baseScreenY + (wx + wy) * sinZoom - wz * zoom;
      }
      function toScreen(wx: number, wy: number, wz = 0) {
        return {
          x: baseScreenX + (wx - wy) * cosZoom,
          y: baseScreenY + (wx + wy) * sinZoom - wz * zoom,
        };
      }

      // =========================================================================
      // STEP 3: DRAW TERRAIN BACKGROUND (GRASS / DESERT / STREET + TIME-OF-DAY PALETTE)
      // =========================================================================
      const baseBg = isNight
        ? theme === 'desert'
          ? '#1e1913'
          : theme === 'street'
          ? '#101622'
          : '#0c1911'
        : isMorning
        ? theme === 'desert'
          ? isWet
            ? '#a9936d'
            : '#d6c096'
          : theme === 'street'
          ? isWet
            ? '#3e5045'
            : '#4e7355'
          : isWet
          ? '#3e7735'
          : '#519a47'
        : theme === 'desert'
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

      const tileBg = isNight
        ? theme === 'desert'
          ? '#241e16'
          : theme === 'street'
          ? '#151d2c'
          : '#102117'
        : isMorning
        ? theme === 'desert'
          ? isWet
            ? '#9d8762'
            : '#ccb58a'
          : theme === 'street'
          ? isWet
            ? '#37483e'
            : '#476b4d'
          : isWet
          ? '#45833b'
          : '#5aa64e'
        : theme === 'desert'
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
      // Invert viewport corners to world space so only visible tiles are visited, batched into 1 single fill()
      const invIsoW = (halfW + 220) / zoom;
      const invIsoH = (halfH + 180) / zoom;
      const cMinIsoX = camX - invIsoW;
      const cMaxIsoX = camX + invIsoW;
      const cMinIsoY = camY - invIsoH;
      const cMaxIsoY = camY + invIsoH;
      const visMinX = (cMinIsoX / ISO_COS + cMinIsoY / ISO_SIN) * 0.5;
      const visMaxX = (cMaxIsoX / ISO_COS + cMaxIsoY / ISO_SIN) * 0.5;
      const visMinY = (cMinIsoY / ISO_SIN - cMaxIsoX / ISO_COS) * 0.5;
      const visMaxY = (cMaxIsoY / ISO_SIN - cMinIsoX / ISO_COS) * 0.5;

      const startX = Math.floor(Math.max(bounds.minX - tilePad, visMinX) / tile) * tile;
      const endX = Math.ceil(Math.min(bounds.maxX + tilePad, visMaxX) / tile) * tile;
      const startY = Math.floor(Math.max(bounds.minY - tilePad, visMinY) / tile) * tile;
      const endY = Math.ceil(Math.min(bounds.maxY + tilePad, visMaxY) / tile) * tile;

      const dTileCos = tile * cosZoom;
      const dTileSin = tile * sinZoom;
      ctx.fillStyle = tileBg;
      ctx.beginPath();
      for (let gx = startX; gx < endX; gx += tile) {
        const ix = Math.floor(gx / tile);
        for (let gy = startY; gy < endY; gy += tile) {
          const iy = Math.floor(gy / tile);
          if (((ix + iy) & 1) !== 0) continue;

          const p0x = baseScreenX + (gx - gy) * cosZoom;
          const p0y = baseScreenY + (gx + gy) * sinZoom;
          if (p0x < -220 || p0x > viewW + 220 || p0y < -180 || p0y > viewH + 180) continue;

          ctx.moveTo(p0x, p0y);
          ctx.lineTo(p0x + dTileCos, p0y + dTileSin);
          ctx.lineTo(p0x, p0y + dTileSin * 2);
          ctx.lineTo(p0x - dTileCos, p0y + dTileSin);
          ctx.closePath();
        }
      }
      ctx.fill();

      // Stylized horizon hills / desert dunes
      const hillColor = isNight
        ? theme === 'desert'
          ? '#17130e'
          : theme === 'street'
          ? '#0b101b'
          : '#08120c'
        : isMorning
        ? theme === 'desert'
          ? '#bfa476'
          : theme === 'street'
          ? '#3b5c42'
          : isWet
          ? '#33622b'
          : '#438538'
        : theme === 'desert'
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
      // 4.1 Gravel Traps (viewport-culled, direct flat fill identical to solid pattern)
      ctx.fillStyle = '#d6c294';
      ctx.strokeStyle = 'rgba(133, 108, 62, 0.45)';
      ctx.lineWidth = Math.max(1, 1.5 * zoom);
      const innerGravelDist = trackHalfWidth + 3;
      const outerGravelDist = trackHalfWidth + 33;
      for (let gzi = 0; gzi < gravelZones.length; gzi++) {
        const gz = gravelZones[gzi];
        const sStart = samples[gz.start % NUM_SPLINE_SAMPLES];
        const sMid = samples[Math.floor((gz.start + gz.end) * 0.5) % NUM_SPLINE_SAMPLES];
        const sEnd = samples[gz.end % NUM_SPLINE_SAMPLES];
        const xA = toScreenX(sStart.x, sStart.y);
        const yA = toScreenY(sStart.x, sStart.y);
        const xM = toScreenX(sMid.x, sMid.y);
        const yM = toScreenY(sMid.x, sMid.y);
        const xB = toScreenX(sEnd.x, sEnd.y);
        const yB = toScreenY(sEnd.x, sEnd.y);
        const minX = Math.min(xA, xM, xB);
        const maxX = Math.max(xA, xM, xB);
        const minY = Math.min(yA, yM, yB);
        const maxY = Math.max(yA, yM, yB);
        if (maxX < -220 || minX > viewW + 220 || maxY < -220 || minY > viewH + 220) continue;

        ctx.beginPath();
        for (let idx = gz.start; idx <= gz.end; idx += 2) {
          const s = samples[idx % NUM_SPLINE_SAMPLES];
          const wx = s.x + s.nx * gz.side * innerGravelDist;
          const wy = s.y + s.ny * gz.side * innerGravelDist;
          const px = toScreenX(wx, wy);
          const py = toScreenY(wx, wy);
          if (idx === gz.start) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        for (let idx = gz.end; idx >= gz.start; idx -= 2) {
          const s = samples[idx % NUM_SPLINE_SAMPLES];
          const wx = s.x + s.nx * gz.side * outerGravelDist;
          const wy = s.y + s.ny * gz.side * outerGravelDist;
          ctx.lineTo(toScreenX(wx, wy), toScreenY(wx, wy));
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 4.2 Upgraded Pit Lane Complex (skip entirely when pit straight is completely off-screen)
      const pitS0 = samples[pitStartIdx % NUM_SPLINE_SAMPLES];
      const pitSM = samples[Math.floor((pitStartIdx + pitEndIdx) * 0.5) % NUM_SPLINE_SAMPLES];
      const pitS1 = samples[pitEndIdx % NUM_SPLINE_SAMPLES];
      const pitMinX = Math.min(
        toScreenX(pitS0.x, pitS0.y),
        toScreenX(pitSM.x, pitSM.y),
        toScreenX(pitS1.x, pitS1.y)
      );
      const pitMaxX = Math.max(
        toScreenX(pitS0.x, pitS0.y),
        toScreenX(pitSM.x, pitSM.y),
        toScreenX(pitS1.x, pitS1.y)
      );
      const pitMinY = Math.min(
        toScreenY(pitS0.x, pitS0.y),
        toScreenY(pitSM.x, pitSM.y),
        toScreenY(pitS1.x, pitS1.y)
      );
      const pitMaxY = Math.max(
        toScreenY(pitS0.x, pitS0.y),
        toScreenY(pitSM.x, pitSM.y),
        toScreenY(pitS1.x, pitS1.y)
      );
      const isPitLaneVisible =
        pitMaxX >= -360 && pitMinX <= viewW + 360 && pitMaxY >= -320 && pitMinY <= viewH + 320;
      if (isPitLaneVisible) {

      // Full Pit Lane Asphalt (with smooth entry and exit tapers merging into main track)
      ctx.beginPath();
      for (let step = -14; step <= pitEndIdx - pitStartIdx + 14; step += 2) {
        const idx = (pitStartIdx + step + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES;
        const s = samples[idx];
        const innerOff =
          step < 0 || step > pitEndIdx - pitStartIdx ? trackHalfWidth - 2 : trackHalfWidth + 11;
        const p = toScreen(s.x + s.nx * pitSide * innerOff, s.y + s.ny * pitSide * innerOff);
        if (step === -14) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      for (let step = pitEndIdx - pitStartIdx + 14; step >= -14; step -= 2) {
        const idx = (pitStartIdx + step + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES;
        const s = samples[idx];
        let outerOff = trackHalfWidth + 44;
        if (step < 0) {
          const u = (step + 14) / 14;
          outerOff = trackHalfWidth + 4 + u * 40;
        } else if (step > pitEndIdx - pitStartIdx) {
          const u = 1 - (step - (pitEndIdx - pitStartIdx)) / 14;
          outerOff = trackHalfWidth + 4 + u * 40;
        }
        const p = toScreen(s.x + s.nx * pitSide * outerOff, s.y + s.ny * pitSide * outerOff);
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = isNight ? '#192231' : '#283548';
      ctx.fill();

      // Lighter Concrete Apron along the 10 Team Pit Boxes (trackHalfWidth + 26 .. trackHalfWidth + 44)
      ctx.beginPath();
      for (let idx = pitStartIdx + 4; idx <= pitEndIdx - 4; idx += 3) {
        const s = samples[idx % NUM_SPLINE_SAMPLES];
        const p = toScreen(
          s.x + s.nx * pitSide * (trackHalfWidth + 26),
          s.y + s.ny * pitSide * (trackHalfWidth + 26)
        );
        if (idx === pitStartIdx + 4) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      for (let idx = pitEndIdx - 4; idx >= pitStartIdx + 4; idx -= 3) {
        const s = samples[idx % NUM_SPLINE_SAMPLES];
        const p = toScreen(
          s.x + s.nx * pitSide * (trackHalfWidth + 44),
          s.y + s.ny * pitSide * (trackHalfWidth + 44)
        );
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = isNight ? '#243044' : '#3b4a61';
      ctx.fill();

      // Pit Entry & Exit White Guide Lines + Dashed Fast Lane Divider
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = Math.max(1, 1.5 * zoom);
      ctx.beginPath();
      for (let idx = pitStartIdx; idx <= pitEndIdx; idx += 3) {
        const s = samples[idx % NUM_SPLINE_SAMPLES];
        const p = toScreen(
          s.x + s.nx * pitSide * (trackHalfWidth + 12.5),
          s.y + s.ny * pitSide * (trackHalfWidth + 12.5)
        );
        if (idx === pitStartIdx) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();

      // Dashed divider between Fast Lane (offset +20) and Pit Box Apron (offset +33)
      ctx.save();
      ctx.setLineDash([6 * zoom, 5 * zoom]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
      ctx.lineWidth = Math.max(1, 1.4 * zoom);
      ctx.beginPath();
      for (let idx = pitStartIdx + 4; idx <= pitEndIdx - 4; idx += 3) {
        const s = samples[idx % NUM_SPLINE_SAMPLES];
        const p = toScreen(
          s.x + s.nx * pitSide * (trackHalfWidth + 26),
          s.y + s.ny * pitSide * (trackHalfWidth + 26)
        );
        if (idx === pitStartIdx + 4) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();

      // Pit Entry Speed Limit Line (Red/White line at pitStartIdx) & Pit Exit Green Line (at pitEndIdx)
      {
        const sIn = samples[pitStartIdx % NUM_SPLINE_SAMPLES];
        const pIn0 = toScreen(
          sIn.x + sIn.nx * pitSide * (trackHalfWidth + 12),
          sIn.y + sIn.ny * pitSide * (trackHalfWidth + 12)
        );
        const pIn1 = toScreen(
          sIn.x + sIn.nx * pitSide * (trackHalfWidth + 43),
          sIn.y + sIn.ny * pitSide * (trackHalfWidth + 43)
        );
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(1.8, 2.8 * zoom);
        ctx.beginPath();
        ctx.moveTo(pIn0.x, pIn0.y);
        ctx.lineTo(pIn1.x, pIn1.y);
        ctx.stroke();

        const sOut = samples[pitEndIdx % NUM_SPLINE_SAMPLES];
        const pOut0 = toScreen(
          sOut.x + sOut.nx * pitSide * (trackHalfWidth + 12),
          sOut.y + sOut.ny * pitSide * (trackHalfWidth + 12)
        );
        const pOut1 = toScreen(
          sOut.x + sOut.nx * pitSide * (trackHalfWidth + 43),
          sOut.y + sOut.ny * pitSide * (trackHalfWidth + 43)
        );
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = Math.max(1.8, 2.8 * zoom);
        ctx.beginPath();
        ctx.moveTo(pOut0.x, pOut0.y);
        ctx.lineTo(pOut1.x, pOut1.y);
        ctx.stroke();
      }

      // 10 Painted Team Pit Stop Boxes (viewport-culled)
      for (let b = 0; b < pitBoxes.length; b++) {
        const box = pitBoxes[b];
        const sMid = samples[box.sampleIdx % NUM_SPLINE_SAMPLES];
        const bmX = toScreenX(
          sMid.x + sMid.nx * pitSide * (trackHalfWidth + 34),
          sMid.y + sMid.ny * pitSide * (trackHalfWidth + 34)
        );
        const bmY = toScreenY(
          sMid.x + sMid.nx * pitSide * (trackHalfWidth + 34),
          sMid.y + sMid.ny * pitSide * (trackHalfWidth + 34)
        );
        if (bmX < -120 || bmX > viewW + 120 || bmY < -120 || bmY > viewH + 120) continue;

        const s0 = samples[(box.sampleIdx - 3 + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES];
        const s1 = samples[(box.sampleIdx + 3) % NUM_SPLINE_SAMPLES];

        const w0x = s0.x + s0.nx * pitSide * (trackHalfWidth + 27.5);
        const w0y = s0.y + s0.ny * pitSide * (trackHalfWidth + 27.5);
        const w1x = s1.x + s1.nx * pitSide * (trackHalfWidth + 27.5);
        const w1y = s1.y + s1.ny * pitSide * (trackHalfWidth + 27.5);
        const w2x = s1.x + s1.nx * pitSide * (trackHalfWidth + 41.5);
        const w2y = s1.y + s1.ny * pitSide * (trackHalfWidth + 41.5);
        const w3x = s0.x + s0.nx * pitSide * (trackHalfWidth + 41.5);
        const w3y = s0.y + s0.ny * pitSide * (trackHalfWidth + 41.5);

        ctx.beginPath();
        ctx.moveTo(toScreenX(w0x, w0y), toScreenY(w0x, w0y));
        ctx.lineTo(toScreenX(w1x, w1y), toScreenY(w1x, w1y));
        ctx.lineTo(toScreenX(w2x, w2y), toScreenY(w2x, w2y));
        ctx.lineTo(toScreenX(w3x, w3y), toScreenY(w3x, w3y));
        ctx.closePath();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
        ctx.fill();

        ctx.strokeStyle = box.teamColor;
        ctx.lineWidth = Math.max(1.2, 2.0 * zoom);
        ctx.stroke();

        const sfx = sMid.x + sMid.tx * 5 + sMid.nx * pitSide * (trackHalfWidth + 33);
        const sfy = sMid.y + sMid.ty * 5 + sMid.ny * pitSide * (trackHalfWidth + 33);
        const srx = sMid.x - sMid.tx * 5 + sMid.nx * pitSide * (trackHalfWidth + 33);
        const sry = sMid.y - sMid.ty * 5 + sMid.ny * pitSide * (trackHalfWidth + 33);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1, 1.5 * zoom);
        ctx.beginPath();
        ctx.moveTo(toScreenX(srx, sry), toScreenY(srx, sry));
        ctx.lineTo(toScreenX(sfx, sfy), toScreenY(sfx, sfy));
        ctx.stroke();

        const c1x = sMid.x - sMid.tx * 3.5 + sMid.nx * pitSide * (trackHalfWidth + 43.2);
        const c1y = sMid.y - sMid.ty * 3.5 + sMid.ny * pitSide * (trackHalfWidth + 43.2);
        const c2x = sMid.x + sMid.tx * 3.5 + sMid.nx * pitSide * (trackHalfWidth + 43.2);
        const c2y = sMid.y + sMid.ty * 3.5 + sMid.ny * pitSide * (trackHalfWidth + 43.2);
        const crewR = Math.max(1.6, 2.2 * zoom);
        ctx.fillStyle = box.teamColor;
        ctx.beginPath();
        ctx.arc(toScreenX(c1x, c1y), toScreenY(c1x, c1y, 1.2), crewR, 0, Math.PI * 2);
        ctx.arc(toScreenX(c2x, c2y), toScreenY(c2x, c2y, 1.2), crewR, 0, Math.PI * 2);
        ctx.fill();
      }
      } // end isPitLaneVisible

      // 4.3 Outer Track Verge Strip
      const vergeW = trackHalfWidth + 4.5;
      ctx.beginPath();
      for (let i = 0; i <= NUM_SPLINE_SAMPLES; i += 3) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const wx = s.x + s.nx * vergeW;
        const wy = s.y + s.ny * vergeW;
        const px = toScreenX(wx, wy);
        const py = toScreenY(wx, wy);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = NUM_SPLINE_SAMPLES; i >= 0; i -= 3) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const wx = s.x - s.nx * vergeW;
        const wy = s.y - s.ny * vergeW;
        ctx.lineTo(toScreenX(wx, wy), toScreenY(wx, wy));
      }
      ctx.closePath();
      ctx.fillStyle = isNight
        ? theme === 'desert'
          ? '#2b241a'
          : theme === 'street'
          ? '#1a2232'
          : '#16271d'
        : theme === 'desert'
        ? '#9c8359'
        : theme === 'street'
        ? '#475569'
        : '#3d742c';
      ctx.fill();

      // 4.4 Main Smooth Asphalt Surface (direct solid fill identical to solid pattern)
      ctx.beginPath();
      for (let i = 0; i <= NUM_SPLINE_SAMPLES; i += 3) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const wx = s.x + s.nx * trackHalfWidth;
        const wy = s.y + s.ny * trackHalfWidth;
        const px = toScreenX(wx, wy);
        const py = toScreenY(wx, wy);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = NUM_SPLINE_SAMPLES; i >= 0; i -= 3) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const wx = s.x - s.nx * trackHalfWidth;
        const wy = s.y - s.ny * trackHalfWidth;
        ctx.lineTo(toScreenX(wx, wy), toScreenY(wx, wy));
      }
      ctx.closePath();
      ctx.fillStyle = isNight
        ? isWet
          ? '#141d2b'
          : '#1e2736'
        : isWet
        ? '#1e293b'
        : '#2d3748';
      ctx.fill();

      // 4.5 Rubbered Ideal Racing Line Groove
      ctx.beginPath();
      for (let i = 0; i <= NUM_SPLINE_SAMPLES; i += 4) {
        const s = samples[i % NUM_SPLINE_SAMPLES];
        const wx = s.x + s.nx * s.idealLane;
        const wy = s.y + s.ny * s.idealLane;
        const px = toScreenX(wx, wy);
        const py = toScreenY(wx, wy);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = isWet ? 'rgba(148, 197, 255, 0.14)' : 'rgba(15, 23, 42, 0.24)';
      ctx.lineWidth = Math.max(4, 15 * zoom);
      ctx.stroke();

      // 4.6 Braking Zone Rubber Marks (viewport-culled & batched into 1 stroke)
      if (brakingZones.length > 0) {
        ctx.strokeStyle = 'rgba(10, 15, 28, 0.34)';
        ctx.lineWidth = Math.max(3, 10 * zoom);
        ctx.beginPath();
        let anyBz = false;
        for (let bzi = 0; bzi < brakingZones.length; bzi++) {
          const bz = brakingZones[bzi];
          const midS = samples[(bz.start + 14) % NUM_SPLINE_SAMPLES];
          const mx = toScreenX(midS.x, midS.y);
          const my = toScreenY(midS.x, midS.y);
          if (mx < -360 || mx > viewW + 360 || my < -300 || my > viewH + 300) continue;
          anyBz = true;
          for (let k = 0; k <= 14; k++) {
            const idx = (bz.start + k * 2) % NUM_SPLINE_SAMPLES;
            const s = samples[idx];
            const wx = s.x + s.nx * s.idealLane;
            const wy = s.y + s.ny * s.idealLane;
            const px = toScreenX(wx, wy);
            const py = toScreenY(wx, wy);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
        if (anyBz) ctx.stroke();
      }

      // 4.7 Crisp White Track Limit Edge Lines (batched into 1 stroke)
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = Math.max(1.2, 2.0 * zoom);
      const edgeOff = trackHalfWidth - 2.2;
      ctx.beginPath();
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const side = sideIdx === 0 ? -1 : 1;
        for (let i = 0; i <= NUM_SPLINE_SAMPLES; i += 3) {
          const s = samples[i % NUM_SPLINE_SAMPLES];
          const wx = s.x + s.nx * side * edgeOff;
          const wy = s.y + s.ny * side * edgeOff;
          const px = toScreenX(wx, wy);
          const py = toScreenY(wx, wy);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      }
      ctx.stroke();

      // 4.8 Red & White Apex Kerbs (viewport-culled & batched into 2 fills)
      {
        const inD = trackHalfWidth - 1.5;
        const outD = trackHalfWidth + 5.2;
        const kerbMargin = 140;
        for (let colorPass = 0; colorPass < 2; colorPass++) {
          const wantWhite = colorPass === 1;
          ctx.beginPath();
          let drawnAny = false;
          for (let k = 0; k < kerbSegments.length; k += 2) {
            const seg = kerbSegments[k];
            const isWhiteSeg = seg.color === '#f8fafc' || seg.color === '#ffffff';
            if (isWhiteSeg !== wantWhite) continue;
            const s0 = samples[seg.idx % NUM_SPLINE_SAMPLES];
            const c0x = toScreenX(s0.x, s0.y);
            const c0y = toScreenY(s0.x, s0.y);
            if (
              c0x < -kerbMargin ||
              c0x > viewW + kerbMargin ||
              c0y < -kerbMargin ||
              c0y > viewH + kerbMargin
            ) {
              continue;
            }
            const s1 = samples[(seg.idx + 3) % NUM_SPLINE_SAMPLES];
            const side = seg.side;
            const w0x = s0.x + s0.nx * side * inD;
            const w0y = s0.y + s0.ny * side * inD;
            const w1x = s1.x + s1.nx * side * inD;
            const w1y = s1.y + s1.ny * side * inD;
            const w2x = s1.x + s1.nx * side * outD;
            const w2y = s1.y + s1.ny * side * outD;
            const w3x = s0.x + s0.nx * side * outD;
            const w3y = s0.y + s0.ny * side * outD;
            ctx.moveTo(toScreenX(w0x, w0y), toScreenY(w0x, w0y));
            ctx.lineTo(toScreenX(w1x, w1y), toScreenY(w1x, w1y));
            ctx.lineTo(toScreenX(w2x, w2y), toScreenY(w2x, w2y));
            ctx.lineTo(toScreenX(w3x, w3y), toScreenY(w3x, w3y));
            ctx.closePath();
            drawnAny = true;
          }
          if (drawnAny) {
            ctx.fillStyle = wantWhite ? '#f8fafc' : '#dc2626';
            ctx.fill();
          }
        }
      }

      // 4.9 Starting Grid White FIA Brackets (viewport-culled & batched)
      const boxFront = Math.max(9.5, carSafeLen * 0.54);
      const boxBack = -Math.max(4.5, carSafeLen * 0.22);
      const boxHalfW = Math.max(6.2, carSafeWid * 0.62);
      const visibleGridSlots: {
        g: number;
        bx: number;
        by: number;
        tx: number;
        ty: number;
        nx: number;
        ny: number;
      }[] = [];
      for (let g = 0; g < 20; g++) {
        const gt =
          (((finishLineT - (gridLeadDist + g * gridStepDist) / totalTrackLength) % 1) + 1) % 1;
        const s = getSampleAtT(samples, gt);
        const lat = g % 2 === 0 ? -gridLatOffset : gridLatOffset;
        const bx = s.x + s.nx * lat;
        const by = s.y + s.ny * lat;
        const sx = toScreenX(bx, by);
        const sy = toScreenY(bx, by);
        if (sx < -100 || sx > viewW + 100 || sy < -100 || sy > viewH + 100) continue;
        visibleGridSlots.push({ g, bx, by, tx: s.tx, ty: s.ty, nx: s.nx, ny: s.ny });
      }
      if (visibleGridSlots.length > 0) {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
        ctx.lineWidth = Math.max(1.2, 2.0 * zoom);
        ctx.beginPath();
        for (let k = 0; k < visibleGridSlots.length; k++) {
          const sl = visibleGridSlots[k];
          const flx = sl.bx + sl.tx * boxFront - sl.nx * boxHalfW;
          const fly = sl.by + sl.ty * boxFront - sl.ny * boxHalfW;
          const frx = sl.bx + sl.tx * boxFront + sl.nx * boxHalfW;
          const fry = sl.by + sl.ty * boxFront + sl.ny * boxHalfW;
          const blx = sl.bx + sl.tx * boxBack - sl.nx * boxHalfW;
          const bly = sl.by + sl.ty * boxBack - sl.ny * boxHalfW;
          const brx = sl.bx + sl.tx * boxBack + sl.nx * boxHalfW;
          const bry = sl.by + sl.ty * boxBack + sl.ny * boxHalfW;
          ctx.moveTo(toScreenX(blx, bly), toScreenY(blx, bly));
          ctx.lineTo(toScreenX(flx, fly), toScreenY(flx, fly));
          ctx.lineTo(toScreenX(frx, fry), toScreenY(frx, fry));
          ctx.lineTo(toScreenX(brx, bry), toScreenY(brx, bry));
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
        ctx.lineWidth = Math.max(1, 1.5 * zoom);
        ctx.beginPath();
        for (let k = 0; k < visibleGridSlots.length; k++) {
          const sl = visibleGridSlots[k];
          const ylx = sl.bx + sl.tx * (boxFront - 2.6) - sl.nx * (boxHalfW - 0.8);
          const yly = sl.by + sl.ty * (boxFront - 2.6) - sl.ny * (boxHalfW - 0.8);
          const yrx = sl.bx + sl.tx * (boxFront - 2.6) + sl.nx * (boxHalfW - 0.8);
          const yry = sl.by + sl.ty * (boxFront - 2.6) + sl.ny * (boxHalfW - 0.8);
          ctx.moveTo(toScreenX(ylx, yly), toScreenY(ylx, yly));
          ctx.lineTo(toScreenX(yrx, yry), toScreenY(yrx, yry));
        }
        ctx.stroke();

        if (zoom >= 0.8) {
          ctx.font = `700 ${Math.max(7, Math.round(7.5 * zoom))}px ui-monospace, monospace`;
          ctx.fillStyle = 'rgba(248, 250, 252, 0.48)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (let k = 0; k < visibleGridSlots.length; k++) {
            const sl = visibleGridSlots[k];
            const nx = sl.bx + sl.tx * (boxBack - 4.2);
            const ny = sl.by + sl.ty * (boxBack - 4.2);
            ctx.fillText(`${sl.g + 1}`, toScreenX(nx, ny), toScreenY(nx, ny));
          }
        }
      }

      // 4.10 Checkered 2x10 Start/Finish Line (culled & batched into 2 fills)
      const fin = samples[finishLineIdx];
      const finCx = toScreenX(fin.x, fin.y);
      const finCy = toScreenY(fin.x, fin.y);
      if (finCx > -180 && finCx < viewW + 180 && finCy > -180 && finCy < viewH + 180) {
        const cols = 10;
        const rows = 2;
        const cellW = (trackHalfWidth * 2 - 6) / cols;
        const cellL = 4.5;
        for (let parity = 0; parity < 2; parity++) {
          ctx.beginPath();
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              if ((r + c) % 2 !== parity) continue;
              const lat0 = -(trackHalfWidth - 3) + c * cellW;
              const lat1 = lat0 + cellW;
              const lon0 = (r - 1) * cellL;
              const lon1 = lon0 + cellL;

              const w0x = fin.x + fin.nx * lat0 + fin.tx * lon0;
              const w0y = fin.y + fin.ny * lat0 + fin.ty * lon0;
              const w1x = fin.x + fin.nx * lat1 + fin.tx * lon0;
              const w1y = fin.y + fin.ny * lat1 + fin.ty * lon0;
              const w2x = fin.x + fin.nx * lat1 + fin.tx * lon1;
              const w2y = fin.y + fin.ny * lat1 + fin.ty * lon1;
              const w3x = fin.x + fin.nx * lat0 + fin.tx * lon1;
              const w3y = fin.y + fin.ny * lat0 + fin.ty * lon1;

              ctx.moveTo(toScreenX(w0x, w0y), toScreenY(w0x, w0y));
              ctx.lineTo(toScreenX(w1x, w1y), toScreenY(w1x, w1y));
              ctx.lineTo(toScreenX(w2x, w2y), toScreenY(w2x, w2y));
              ctx.lineTo(toScreenX(w3x, w3y), toScreenY(w3x, w3y));
              ctx.closePath();
            }
          }
          ctx.fillStyle = parity === 0 ? '#f8fafc' : '#0f172a';
          ctx.fill();
        }
      }

      // 4.9 Night Circuit Floodlight Illumination Pools on Track & Pit Lane
      if (isNight) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < floodlightPools.length; i++) {
          const pool = floodlightPools[i];
          const p = toScreen(pool.wx, pool.wy, 0);
          const rx = pool.radius * zoom;
          const ry = pool.radius * 0.58 * zoom;
          if (p.x + rx < -40 || p.x - rx > viewW + 40 || p.y + ry < -40 || p.y - ry > viewH + 40) {
            continue;
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.scale(1, 0.58);
          const grad = ctx.createRadialGradient(0, 0, rx * 0.06, 0, 0, rx);
          grad.addColorStop(0, isWet ? 'rgba(215, 236, 255, 0.24)' : 'rgba(255, 248, 220, 0.22)');
          grad.addColorStop(0.55, isWet ? 'rgba(180, 215, 255, 0.11)' : 'rgba(248, 240, 200, 0.10)');
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 4.95 Daytime Directional Sun Shadows for ALL Static Track Objects
      // (Drawn on ground/asphalt BEFORE 3D props & cars so cars drive cleanly through shadows!)
      const hasSunShadow = !isNight;
      const sunShadowX = isMorning ? 1.05 : -0.62;
      const sunShadowY = isMorning ? 0.58 : 0.48;
      const isCloudySky = weather === 'Nublado';
      const sunShadowAlpha = isWet ? 0.09 : isCloudySky ? 0.14 : isMorning ? 0.23 : 0.26;

      if (hasSunShadow) {
        const scratch = shadowScratchRef.current;
        const ptsX = scratch.ptsX;
        const ptsY = scratch.ptsY;
        const ord = scratch.ord;
        const lower = scratch.lower;
        const upper = scratch.upper;

        // Zero-allocation exact 2D convex hull shadow using pre-allocated typed arrays & insertion sort
        const fillScratchConvexHull8 = () => {
          if (!ctx) return;
          for (let i = 0; i < 8; i++) ord[i] = i;
          for (let i = 1; i < 8; i++) {
            const key = ord[i];
            const kx = ptsX[key];
            const ky = ptsY[key];
            let j = i - 1;
            while (j >= 0) {
              const oj = ord[j];
              const ox = ptsX[oj];
              if (ox > kx || (ox === kx && ptsY[oj] > ky)) {
                ord[j + 1] = oj;
                j--;
              } else {
                break;
              }
            }
            ord[j + 1] = key;
          }

          let lLen = 0;
          for (let i = 0; i < 8; i++) {
            const idx = ord[i];
            const bx = ptsX[idx];
            const by = ptsY[idx];
            while (lLen >= 2) {
              const o = lower[lLen - 2];
              const a = lower[lLen - 1];
              if ((ptsX[a] - ptsX[o]) * (by - ptsY[o]) - (ptsY[a] - ptsY[o]) * (bx - ptsX[o]) <= 0) {
                lLen--;
              } else {
                break;
              }
            }
            lower[lLen++] = idx;
          }

          let uLen = 0;
          for (let i = 7; i >= 0; i--) {
            const idx = ord[i];
            const bx = ptsX[idx];
            const by = ptsY[idx];
            while (uLen >= 2) {
              const o = upper[uLen - 2];
              const a = upper[uLen - 1];
              if ((ptsX[a] - ptsX[o]) * (by - ptsY[o]) - (ptsY[a] - ptsY[o]) * (bx - ptsX[o]) <= 0) {
                uLen--;
              } else {
                break;
              }
            }
            upper[uLen++] = idx;
          }

          const total = Math.max(0, lLen - 1) + Math.max(0, uLen - 1);
          if (total < 3) return;
          ctx.beginPath();
          let first = true;
          for (let i = 0; i < lLen - 1; i++) {
            const id = lower[i];
            if (first) {
              ctx.moveTo(ptsX[id], ptsY[id]);
              first = false;
            } else {
              ctx.lineTo(ptsX[id], ptsY[id]);
            }
          }
          for (let i = 0; i < uLen - 1; i++) {
            const id = upper[i];
            ctx.lineTo(ptsX[id], ptsY[id]);
          }
          ctx.closePath();
          ctx.fill();
        };

        const drawBoxSunShadow = (
          bx: number,
          by: number,
          tx: number,
          ty: number,
          halfL: number,
          halfW: number,
          z0: number,
          z1: number
        ) => {
          const nx = -ty;
          const ny = tx;
          const tlx = tx * halfL;
          const tly = ty * halfL;
          const nwx = nx * halfW;
          const nwy = ny * halfW;
          const z0x = z0 * sunShadowX;
          const z0y = z0 * sunShadowY;
          const z1x = z1 * sunShadowX;
          const z1y = z1 * sunShadowY;

          const c0x = bx - tlx - nwx;
          const c0y = by - tly - nwy;
          const c1x = bx + tlx - nwx;
          const c1y = by + tly - nwy;
          const c2x = bx + tlx + nwx;
          const c2y = by + tly + nwy;
          const c3x = bx - tlx + nwx;
          const c3y = by - tly + nwy;

          ptsX[0] = toScreenX(c0x + z0x, c0y + z0y);
          ptsY[0] = toScreenY(c0x + z0x, c0y + z0y);
          ptsX[1] = toScreenX(c0x + z1x, c0y + z1y);
          ptsY[1] = toScreenY(c0x + z1x, c0y + z1y);
          ptsX[2] = toScreenX(c1x + z0x, c1y + z0y);
          ptsY[2] = toScreenY(c1x + z0x, c1y + z0y);
          ptsX[3] = toScreenX(c1x + z1x, c1y + z1y);
          ptsY[3] = toScreenY(c1x + z1x, c1y + z1y);
          ptsX[4] = toScreenX(c2x + z0x, c2y + z0y);
          ptsY[4] = toScreenY(c2x + z0x, c2y + z0y);
          ptsX[5] = toScreenX(c2x + z1x, c2y + z1y);
          ptsY[5] = toScreenY(c2x + z1x, c2y + z1y);
          ptsX[6] = toScreenX(c3x + z0x, c3y + z0y);
          ptsY[6] = toScreenY(c3x + z0x, c3y + z0y);
          ptsX[7] = toScreenX(c3x + z1x, c3y + z1y);
          ptsY[7] = toScreenY(c3x + z1x, c3y + z1y);
          fillScratchConvexHull8();
        };

        const drawPoleSunShadow = (wx: number, wy: number, height: number, widthWorld: number) => {
          if (!ctx) return;
          const ex = wx + height * sunShadowX;
          const ey = wy + height * sunShadowY;
          ctx.beginPath();
          ctx.moveTo(toScreenX(wx, wy), toScreenY(wx, wy));
          ctx.lineTo(toScreenX(ex, ey), toScreenY(ex, ey));
          ctx.lineWidth = Math.max(1.2, widthWorld * zoom);
          ctx.stroke();
        };

        ctx.save();
        ctx.fillStyle = `rgba(10, 18, 34, ${sunShadowAlpha.toFixed(2)})`;
        ctx.strokeStyle = `rgba(10, 18, 34, ${sunShadowAlpha.toFixed(2)})`;
        ctx.lineCap = 'round';

        for (let i = 0; i < trackProps.length; i++) {
          const prop = trackProps[i];
          const cx = toScreenX(prop.wx, prop.wy);
          const cy = toScreenY(prop.wx, prop.wy);
          if (cx < -360 || cx > viewW + 360 || cy < -320 || cy > viewH + 320) {
            continue;
          }

          if (prop.type === 'tire_barrier') {
            const shx = toScreenX(prop.wx + 7.5 * sunShadowX, prop.wy + 7.5 * sunShadowY);
            const shy = toScreenY(prop.wx + 7.5 * sunShadowX, prop.wy + 7.5 * sunShadowY);
            const r = 4.4 * zoom;
            ctx.beginPath();
            ctx.ellipse((cx + shx) * 0.5, (cy + shy) * 0.5, r * 1.45, r * 0.85, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (prop.type === 'tecpro') {
            drawBoxSunShadow(prop.wx, prop.wy, prop.tx, prop.ty, 7.5, 4.2, 0, 7.5);
          } else if (prop.type === 'concrete_wall') {
            drawBoxSunShadow(prop.wx, prop.wy, prop.tx, prop.ty, 13.5, 2.2, 0, 6.2);
          } else if (prop.type === 'catch_fence') {
            drawBoxSunShadow(prop.wx, prop.wy, prop.tx, prop.ty, 13.5, 2.2, 0, 6.2);
            drawPoleSunShadow(prop.wx - prop.tx * 13, prop.wy - prop.ty * 13, 23, 1.4);
            drawPoleSunShadow(prop.wx + prop.tx * 13, prop.wy + prop.ty * 13, 23, 1.4);
          } else if (prop.type === 'brake_board') {
            drawPoleSunShadow(prop.wx, prop.wy, 13, 1.6);
            const tipX = toScreenX(prop.wx + 12 * sunShadowX, prop.wy + 12 * sunShadowY);
            const tipY = toScreenY(prop.wx + 12 * sunShadowX, prop.wy + 12 * sunShadowY);
            ctx.beginPath();
            ctx.ellipse(tipX, tipY, 4.5 * zoom, 2.6 * zoom, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (prop.type === 'pit_wall') {
            drawBoxSunShadow(prop.wx, prop.wy, prop.tx, prop.ty, 7.5, 2.8, 0, 7.2);
          } else if (prop.type === 'pit_garage') {
            drawBoxSunShadow(prop.wx, prop.wy, prop.tx, prop.ty, 10.8, 12.5, 0, 23);
          } else if (prop.type === 'gantry') {
            const dist = trackHalfWidth + 9;
            const lx = prop.wx - prop.nx * dist;
            const ly = prop.wy - prop.ny * dist;
            const rx = prop.wx + prop.nx * dist;
            const ry = prop.wy + prop.ny * dist;
            drawPoleSunShadow(lx, ly, 38, 3.4);
            drawPoleSunShadow(rx, ry, 38, 3.4);
            const bLx = toScreenX(lx + 38 * sunShadowX, ly + 38 * sunShadowY);
            const bLy = toScreenY(lx + 38 * sunShadowX, ly + 38 * sunShadowY);
            const bRx = toScreenX(rx + 38 * sunShadowX, ry + 38 * sunShadowY);
            const bRy = toScreenY(rx + 38 * sunShadowX, ry + 38 * sunShadowY);
            ctx.beginPath();
            ctx.moveTo(bLx, bLy);
            ctx.lineTo(bRx, bRy);
            ctx.lineWidth = Math.max(4.5, 8.5 * zoom);
            ctx.stroke();
          } else if (prop.type === 'scoring_tower') {
            drawBoxSunShadow(prop.wx, prop.wy, 1, 0, 8, 8, 0, 74);
          } else if (prop.type === 'jumbotron') {
            drawPoleSunShadow(prop.wx, prop.wy, 28, 3.2);
            drawBoxSunShadow(
              prop.wx + 34 * sunShadowX,
              prop.wy + 34 * sunShadowY,
              prop.tx,
              prop.ty,
              14,
              4.5,
              0,
              6
            );
          } else if (prop.type === 'motorhome') {
            drawBoxSunShadow(prop.wx, prop.wy, prop.tx, prop.ty, 16, 7.5, 0, 12);
          } else if (prop.type === 'grandstand') {
            drawBoxSunShadow(prop.wx, prop.wy, prop.tx, prop.ty, 26, 17, 0, 26);
            drawBoxSunShadow(prop.wx + prop.nx * 3, prop.wy + prop.ny * 3, prop.tx, prop.ty, 27, 15, 31, 33.5);
          } else if (prop.type === 'tree') {
            const treeH = (prop.variant === 'pine' ? 30 : 24) * prop.scale;
            const canopyWx = prop.wx + treeH * sunShadowX * 0.72;
            const canopyWy = prop.wy + treeH * sunShadowY * 0.72;
            const cScrX = toScreenX(canopyWx, canopyWy);
            const cScrY = toScreenY(canopyWx, canopyWy);
            drawPoleSunShadow(prop.wx, prop.wy, treeH * 0.55, 2.2 * prop.scale);
            const rx = (prop.variant === 'pine' ? 11.5 : 14) * prop.scale * zoom * (isMorning ? 1.25 : 1.0);
            const ry = (prop.variant === 'pine' ? 6.2 : 8.0) * prop.scale * zoom;
            const angle = Math.atan2(cScrY - cy, cScrX - cx);
            ctx.beginPath();
            ctx.ellipse(cScrX, cScrY, rx, ry, angle, 0, Math.PI * 2);
            ctx.fill();
          } else if (prop.type === 'city_building') {
            drawBoxSunShadow(prop.wx, prop.wy, 1, 0, prop.w * 0.5, prop.d * 0.5, 0, prop.h * 0.65);
          } else if (prop.type === 'floodlight') {
            drawPoleSunShadow(prop.wx, prop.wy, 44, 2.2);
            const tipX = toScreenX(prop.wx + 44 * sunShadowX, prop.wy + 44 * sunShadowY);
            const tipY = toScreenY(prop.wx + 44 * sunShadowX, prop.wy + 44 * sunShadowY);
            ctx.beginPath();
            ctx.ellipse(tipX, tipY, 6 * zoom, 2.5 * zoom, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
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
        const tlx = tx * halfL;
        const tly = ty * halfL;
        const nwx = nx * halfW;
        const nwy = ny * halfW;

        const c0x = bx - tlx - nwx;
        const c0y = by - tly - nwy;
        const c1x = bx + tlx - nwx;
        const c1y = by + tly - nwy;
        const c2x = bx + tlx + nwx;
        const c2y = by + tly + nwy;
        const c3x = bx - tlx + nwx;
        const c3y = by - tly + nwy;

        const dz0 = z0 * zoom;
        const dz1 = z1 * zoom;

        const b0x = baseScreenX + (c0x - c0y) * cosZoom;
        const b0y = baseScreenY + (c0x + c0y) * sinZoom - dz0;
        const b1x = baseScreenX + (c1x - c1y) * cosZoom;
        const b1y = baseScreenY + (c1x + c1y) * sinZoom - dz0;
        const b2x = baseScreenX + (c2x - c2y) * cosZoom;
        const b2y = baseScreenY + (c2x + c2y) * sinZoom - dz0;
        const b3x = baseScreenX + (c3x - c3y) * cosZoom;
        const b3y = baseScreenY + (c3x + c3y) * sinZoom - dz0;

        const dh = dz1 - dz0;
        const t0y = b0y - dh;
        const t1y = b1y - dh;
        const t2y = b2y - dh;
        const t3y = b3y - dh;

        const use01 = b0y + b1y >= b2y + b3y;
        const use12 = b1y + b2y >= b3y + b0y;

        ctx.fillStyle = sideCol1;
        ctx.beginPath();
        if (use01) {
          ctx.moveTo(b0x, b0y);
          ctx.lineTo(b1x, b1y);
          ctx.lineTo(b1x, t1y);
          ctx.lineTo(b0x, t0y);
        } else {
          ctx.moveTo(b2x, b2y);
          ctx.lineTo(b3x, b3y);
          ctx.lineTo(b3x, t3y);
          ctx.lineTo(b2x, t2y);
        }
        ctx.closePath();
        ctx.fill();
        if (strokeCol) {
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        ctx.fillStyle = sideCol2;
        ctx.beginPath();
        if (use12) {
          ctx.moveTo(b1x, b1y);
          ctx.lineTo(b2x, b2y);
          ctx.lineTo(b2x, t2y);
          ctx.lineTo(b1x, t1y);
        } else {
          ctx.moveTo(b3x, b3y);
          ctx.lineTo(b0x, b0y);
          ctx.lineTo(b0x, t0y);
          ctx.lineTo(b3x, t3y);
        }
        ctx.closePath();
        ctx.fill();
        if (strokeCol) {
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.moveTo(b0x, t0y);
        ctx.lineTo(b1x, t1y);
        ctx.lineTo(b2x, t2y);
        ctx.lineTo(b3x, t3y);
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
          if (isNight) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
            ctx.beginPath();
            ctx.ellipse(center.x, center.y + 1 * zoom, r * 1.2, r * 0.72, 0, 0, Math.PI * 2);
            ctx.fill();
          }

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
          const wallAccent = prop.teamColor || '#38bdf8';
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            7.2,
            2.6,
            0,
            6.8,
            '#1e293b',
            '#0f172a',
            '#334155',
            '#020617'
          );
          // Team color canopy stripe along the pit wall booth
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            7.3,
            2.7,
            5.6,
            6.9,
            wallAccent,
            wallAccent,
            shadeColor(wallAccent, -20)
          );
          for (let k = -1; k <= 1; k += 2) {
            const ex = prop.wx + prop.tx * k * 2.8;
            const ey = prop.wy + prop.ty * k * 2.8;
            const mon = toScreen(ex, ey, 9.5);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(mon.x - 1.8 * zoom, mon.y - 1.5 * zoom, 3.6 * zoom, 2.4 * zoom);
            const head = toScreen(ex + prop.nx * 1.8, ey + prop.ny * 1.8, 9.2);
            ctx.fillStyle = wallAccent;
            ctx.beginPath();
            ctx.arc(head.x, head.y, 1.5 * zoom, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (prop.type === 'pit_garage') {
          // 1 of 10 Individual Team Pit Garages with Team Livery Facade, Pit Boom Gantry & Team Sign
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            10.4,
            12.2,
            0,
            20,
            '#e2e8f0',
            '#334155',
            '#1e293b',
            '#0f172a'
          );
          // Team primary color upper fascia
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            10.6,
            12.4,
            15.8,
            20.4,
            prop.teamColor,
            prop.teamColor,
            shadeColor(prop.teamColor, -22)
          );
          // Team secondary accent trim strip
          drawOrientedBox(
            prop.wx,
            prop.wy,
            prop.tx,
            prop.ty,
            10.65,
            12.45,
            14.4,
            15.8,
            prop.secondaryColor || '#f8fafc',
            prop.secondaryColor || '#cbd5e1',
            '#0f172a'
          );

          // Open Lit Garage Bay Door facing the pit box
          const door = toScreen(prop.wx + prop.nx * 12.4, prop.wy + prop.ny * 12.4, 7.2);
          ctx.fillStyle = isNight ? 'rgba(254, 249, 195, 0.96)' : 'rgba(15, 23, 42, 0.92)';
          ctx.fillRect(door.x - 6.2 * zoom, door.y - 4.8 * zoom, 12.4 * zoom, 9.2 * zoom);
          // Tire rack & tool chest inside garage bay
          ctx.fillStyle = prop.teamColor;
          ctx.fillRect(door.x - 4.8 * zoom, door.y - 1.5 * zoom, 3.2 * zoom, 4.5 * zoom);
          ctx.fillStyle = isNight ? '#38bdf8' : '#e2e8f0';
          ctx.fillRect(door.x + 1.2 * zoom, door.y - 2.5 * zoom, 3.6 * zoom, 2.6 * zoom);

          // Overhead Pit Stop Air-Hose Boom extending over the team's pit box
          const boomBase = toScreen(prop.wx + prop.nx * 12.2, prop.wy + prop.ny * 12.2, 16.5);
          const boomTip = toScreen(prop.wx + prop.nx * 25.5, prop.wy + prop.ny * 25.5, 14.5);
          ctx.strokeStyle = prop.teamColor;
          ctx.lineWidth = Math.max(1.3, 2.1 * zoom);
          ctx.beginPath();
          ctx.moveTo(boomBase.x, boomBase.y);
          ctx.lineTo(boomTip.x, boomTip.y);
          ctx.stroke();

          // Team Short Code Signboard on top of the garage fascia (e.g. FER, RBR, MCL...)
          const signPos = toScreen(prop.wx + prop.nx * 10.5, prop.wy + prop.ny * 10.5, 18.2);
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${Math.max(6, Math.round(6.8 * zoom))}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${prop.bayNum}.${prop.teamShortName}`, signPos.x, signPos.y);

          if (isNight) {
            const apron = toScreen(prop.wx + prop.nx * 22, prop.wy + prop.ny * 22, 0);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const spill = ctx.createRadialGradient(apron.x, apron.y, 2 * zoom, apron.x, apron.y, 20 * zoom);
            spill.addColorStop(0, 'rgba(254, 249, 195, 0.25)');
            spill.addColorStop(1, 'rgba(254, 249, 195, 0)');
            ctx.fillStyle = spill;
            ctx.beginPath();
            ctx.arc(apron.x, apron.y, 20 * zoom, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Paddock Club VIP Upper Canopy
          const roof = toScreen(prop.wx, prop.wy, 20.4);
          const peak = toScreen(prop.wx, prop.wy, 27.5);
          const rL = toScreen(prop.wx - prop.tx * 9.2, prop.wy - prop.ty * 9.2, 20.4);
          const rR = toScreen(prop.wx + prop.tx * 9.2, prop.wy + prop.ty * 9.2, 20.4);
          ctx.beginPath();
          ctx.moveTo(rL.x, rL.y);
          ctx.lineTo(peak.x, peak.y);
          ctx.lineTo(rR.x, rR.y);
          ctx.lineTo(roof.x, roof.y + 2.2 * zoom);
          ctx.closePath();
          ctx.fillStyle = isNight ? '#cbd5e1' : '#f8fafc';
          ctx.fill();
          ctx.strokeStyle = prop.teamColor;
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (prop.type === 'gantry') {
          const dist = trackHalfWidth + 9;
          const pL0 = toScreen(prop.wx - prop.nx * dist, prop.wy - prop.ny * dist, 0);
          const pL1 = toScreen(prop.wx - prop.nx * dist, prop.wy - prop.ny * dist, 38);
          const pR0 = toScreen(prop.wx + prop.nx * dist, prop.wy + prop.ny * dist, 0);
          const pR1 = toScreen(prop.wx + prop.nx * dist, prop.wy + prop.ny * dist, 38);

          ctx.strokeStyle = isNight ? '#94a3b8' : '#cbd5e1';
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

          if (isNight) {
            // Glowing stadium LED light bar along the start/finish gantry
            ctx.save();
            ctx.strokeStyle = '#fef9c3';
            ctx.lineWidth = Math.max(1.8, 2.8 * zoom);
            ctx.beginPath();
            ctx.moveTo(pL1.x, pL1.y + 4 * zoom);
            ctx.lineTo(pR1.x, pR1.y + 4 * zoom);
            ctx.stroke();
            ctx.restore();
          }

          for (let l = 0; l < 5; l++) {
            const frac = 0.25 + (l / 4) * 0.5;
            const lx = pL1.x + (pR1.x - pL1.x) * frac;
            const ly = pL1.y + (pR1.y - pL1.y) * frac;

            let lightColor = flagState === 'green' ? '#22c55e' : '#facc15';
            let glowColor =
              flagState === 'green' ? 'rgba(34, 197, 94, 0.38)' : 'rgba(250, 204, 21, 0.38)';
            let hasGlow = isNight;

            if (activeStartStage === 'grid_intro') {
              lightColor = '#1e293b';
              hasGlow = false;
            } else if (activeStartStage === 'lights_count') {
              const isLitRed = l < (activeRedLights || 0);
              lightColor = isLitRed ? '#ff003b' : '#1e293b';
              glowColor = 'rgba(255, 0, 59, 0.65)';
              hasGlow = isLitRed;
            } else if (activeStartStage === 'lights_out') {
              lightColor = '#22c55e';
              glowColor = 'rgba(34, 197, 94, 0.65)';
              hasGlow = true;
            }

            if (hasGlow) {
              ctx.beginPath();
              ctx.arc(lx, ly, Math.max(4.5, 7.0 * zoom), 0, Math.PI * 2);
              ctx.fillStyle = glowColor;
              ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(lx, ly, Math.max(2.0, 3.1 * zoom), 0, Math.PI * 2);
            ctx.fillStyle = lightColor;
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

          // Batched grandstand benches (1 stroke) + color-batched crowd shirts (8 fills) + batched heads (1 fill)
          const rowAx: number[] = [];
          const rowAy: number[] = [];
          const rowBx: number[] = [];
          const rowBy: number[] = [];
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = Math.max(1.5, 2.5 * zoom);
          ctx.beginPath();
          for (let row = 0; row < 6; row++) {
            const rowOff = -12 + row * 4.8;
            const rowZ = 10 + row * 2.8;
            const ax = toScreenX(
              prop.wx - prop.tx * 24 + prop.nx * rowOff,
              prop.wy - prop.ty * 24 + prop.ny * rowOff
            );
            const ay = toScreenY(
              prop.wx - prop.tx * 24 + prop.nx * rowOff,
              prop.wy - prop.ty * 24 + prop.ny * rowOff,
              rowZ
            );
            const bx = toScreenX(
              prop.wx + prop.tx * 24 + prop.nx * rowOff,
              prop.wy + prop.ty * 24 + prop.ny * rowOff
            );
            const by = toScreenY(
              prop.wx + prop.tx * 24 + prop.nx * rowOff,
              prop.wy + prop.ty * 24 + prop.ny * rowOff,
              rowZ
            );
            rowAx.push(ax);
            rowAy.push(ay);
            rowBx.push(bx);
            rowBy.push(by);
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
          }
          ctx.stroke();

          const shirtW = 2.6 * zoom;
          const shirtH = 2.8 * zoom;
          const shirtOffX = 1.3 * zoom;
          const shirtOffY = 3.2 * zoom;
          for (let colIdx = 0; colIdx < crowdColors.length; colIdx++) {
            ctx.fillStyle = crowdColors[colIdx];
            ctx.beginPath();
            let hasShirt = false;
            for (let row = 0; row < 6; row++) {
              const ax = rowAx[row];
              const ay = rowAy[row];
              const dx = rowBx[row] - ax;
              const dy = rowBy[row] - ay;
              for (let seat = 0; seat < 18; seat++) {
                if (seat === 5 || seat === 12) continue;
                if ((prop.seed + row * 11 + seat * 5) % crowdColors.length !== colIdx) continue;
                const frac = (seat + 0.5) / 18;
                ctx.rect(ax + dx * frac - shirtOffX, ay + dy * frac - shirtOffY, shirtW, shirtH);
                hasShirt = true;
              }
            }
            if (hasShirt) ctx.fill();
          }

          const headR = 1.1 * zoom;
          const headOffY = 4.1 * zoom;
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          for (let row = 0; row < 6; row++) {
            const ax = rowAx[row];
            const ay = rowAy[row];
            const dx = rowBx[row] - ax;
            const dy = rowBy[row] - ay;
            for (let seat = 0; seat < 18; seat++) {
              if (seat === 5 || seat === 12) continue;
              const frac = (seat + 0.5) / 18;
              const sx = ax + dx * frac;
              const sy = ay + dy * frac - headOffY;
              ctx.moveTo(sx + headR, sy);
              ctx.arc(sx, sy, headR, 0, Math.PI * 2);
            }
          }
          ctx.fill();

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
          if (isNight) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
            ctx.beginPath();
            ctx.ellipse(center.x, center.y + 1.5 * s, 9 * s, 5 * s, 0, 0, Math.PI * 2);
            ctx.fill();
          }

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
          const topCol = isNight ? `hsl(${prop.hue}, 26%, 22%)` : `hsl(${prop.hue}, 22%, 44%)`;
          const s1 = isNight ? `hsl(${prop.hue}, 28%, 15%)` : `hsl(${prop.hue}, 24%, 30%)`;
          const s2 = isNight ? `hsl(${prop.hue}, 30%, 11%)` : `hsl(${prop.hue}, 26%, 22%)`;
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
          if (isNight) {
            // Lit skyscraper windows across the night horizon
            const rows = Math.min(7, Math.max(3, Math.floor(prop.h / 18)));
            for (let r = 1; r <= rows; r++) {
              const wz = (r / (rows + 1)) * prop.h;
              for (let c = -1; c <= 1; c++) {
                if ((r * 5 + c * 3 + Math.round(prop.wx)) % 3 === 0) continue;
                const win = toScreen(prop.wx + c * prop.w * 0.22, prop.wy + prop.d * 0.5, wz);
                ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(186, 230, 253, 0.8)';
                ctx.fillRect(win.x - 1.5 * zoom, win.y - 1.2 * zoom, 3 * zoom, 2.4 * zoom);
              }
            }
          }
        } else if (prop.type === 'floodlight') {
          const base = toScreen(prop.wx, prop.wy, 0);
          const top = toScreen(prop.wx, prop.wy, 44);
          const headWx = prop.wx - prop.nx * prop.side * 8;
          const headWy = prop.wy - prop.ny * prop.side * 8;
          const head = toScreen(headWx, headWy, 43);

          // Pylon pole + angled boom arm
          ctx.strokeStyle = isNight ? '#64748b' : '#94a3b8';
          ctx.lineWidth = Math.max(1.8, 2.6 * zoom);
          ctx.beginPath();
          ctx.moveTo(base.x, base.y);
          ctx.lineTo(top.x, top.y);
          ctx.lineTo(head.x, head.y);
          ctx.stroke();

          // Lamp housing bar
          const barW = 10 * zoom;
          const barH = 4 * zoom;
          ctx.fillStyle = isNight ? '#1e293b' : '#334155';
          ctx.fillRect(head.x - barW * 0.5, head.y - barH * 0.5, barW, barH);

          if (isNight) {
            // Volumetric downward light cone aimed onto the asphalt
            const aimScr = toScreen(prop.aimX, prop.aimY, 0);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const beamGrad = ctx.createLinearGradient(head.x, head.y, aimScr.x, aimScr.y);
            beamGrad.addColorStop(0, 'rgba(255, 252, 224, 0.30)');
            beamGrad.addColorStop(0.55, 'rgba(255, 248, 210, 0.09)');
            beamGrad.addColorStop(1, 'rgba(255, 248, 210, 0)');
            ctx.fillStyle = beamGrad;
            const perpX = -(aimScr.y - head.y);
            const perpY = aimScr.x - head.x;
            const perpLen = Math.hypot(perpX, perpY) || 1;
            const spread = 24 * zoom;
            const ux = (perpX / perpLen) * spread;
            const uy = (perpY / perpLen) * spread;
            ctx.beginPath();
            ctx.moveTo(head.x - 3 * zoom, head.y);
            ctx.lineTo(head.x + 3 * zoom, head.y);
            ctx.lineTo(aimScr.x + ux, aimScr.y + uy);
            ctx.lineTo(aimScr.x - ux, aimScr.y - uy);
            ctx.closePath();
            ctx.fill();

            // Bright stadium LED halo
            const halo = ctx.createRadialGradient(head.x, head.y, 1.5 * zoom, head.x, head.y, 20 * zoom);
            halo.addColorStop(0, 'rgba(255, 255, 245, 0.95)');
            halo.addColorStop(0.35, 'rgba(254, 249, 195, 0.45)');
            halo.addColorStop(1, 'rgba(254, 249, 195, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(head.x, head.y, 20 * zoom, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Crisp bright LED bank core
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(head.x - barW * 0.42, head.y - barH * 0.32, barW * 0.84, barH * 0.64);
          } else {
            ctx.fillStyle = '#64748b';
            ctx.fillRect(head.x - barW * 0.38, head.y - barH * 0.25, barW * 0.76, barH * 0.5);
          }
        }
      }

      // Depth-sorted render queue (Viewport-culled Props + 20 Cars + Safety Car)
      type QueueItem =
        | { kind: 'prop'; depth: number; data: TrackProp }
        | { kind: 'car'; depth: number; data: SimCarState; isSafetyCar?: boolean };

      const renderQueue: QueueItem[] = [];
      for (let i = 0; i < trackProps.length; i++) {
        const p = trackProps[i];
        const px = toScreenX(p.wx, p.wy);
        const py = toScreenY(p.wx, p.wy);
        if (px < -280 || px > viewW + 280 || py < -260 || py > viewH + 260) {
          continue;
        }
        const depthBias = p.type === 'gantry' ? 28 : 0;
        renderQueue.push({ kind: 'prop', depth: p.wx + p.wy + depthBias, data: p });
      }
      for (let i = 0; i < activeList.length; i++) {
        const c = activeList[i];
        renderQueue.push({ kind: 'car', depth: c.wx + c.wy + 2, data: c });
      }

      if (flagState === 'sc') {
        const physicalLeader = rankedActive.find((c) => !c.dnf && !c.inPit);
        const scT = physicalLeader
          ? (((physicalLeader.t + (carSafeLen * 3.1) / Math.max(1, totalTrackLength)) % 1) + 1) % 1
          : timeFractionToSplineT(cumTime, finishLineIdx, lapProgress + 0.016);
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

          // Race cars (F1/F2/F3/Kart) do not have headlights; night tracks are illuminated by circuit floodlights.

          const drawSize = SPRITE_SIZE * CAR_RENDER_SCALE * zoom;
          // Lift car slightly on pneumatic jacks while stopped in the pit box changing tires!
          const isStoppedInBox = car.inPit && car.pitPhase === 'stopped';
          const jackLiftPx = isStoppedInBox ? 2.4 * zoom : 0;
          if (car.dnf) ctx.globalAlpha = 0.5;
          ctx.drawImage(
            sprite,
            scr.x - drawSize * 0.5,
            scr.y - drawSize * 0.54 - jackLiftPx,
            drawSize,
            drawSize
          );
          if (car.dnf) ctx.globalAlpha = 1;

          // Live FIA Rear LED Rain / Braking / ERS Harvest Pulse on Formula Cars
          if (!car.dnf && !item.isSafetyCar && activeCategory !== 'kart') {
            const isRainBlink =
              isWet &&
              Math.floor(meta.raceTime * 6 + car.pos) % 2 === 0;
            if (car.braking > 0.32 || isRainBlink) {
              const tailPos = toScreen(
                car.wx - Math.cos(car.yaw) * 10.5,
                car.wy - Math.sin(car.yaw) * 10.5,
                2.5
              );
              const ledR = Math.max(1.4, 2.1 * zoom);
              ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
              ctx.beginPath();
              ctx.arc(tailPos.x, tailPos.y - jackLiftPx, ledR * 2.1, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ff3b3b';
              ctx.beginPath();
              ctx.arc(tailPos.x, tailPos.y - jackLiftPx, ledR * 0.85, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Standardized Pit Crew Tire-Change Animation when the car is stopped in its team pit box
          if (isStoppedInBox && !car.dnf) {
            const cosY = Math.cos(car.yaw);
            const sinY = Math.sin(car.yaw);
            const nx = -sinY;
            const ny = cosY;
            const pProg = car.pitProgress ?? 0.5;

            // 4 Wheel-gun mechanics at each corner of the car + front/rear jackmen
            const wheelOffsets: [number, number][] = [
              [5.5, 4.6],
              [5.5, -4.6],
              [-5.5, 4.6],
              [-5.5, -4.6],
            ];
            for (let w = 0; w < 4; w++) {
              const [lon, lat] = wheelOffsets[w];
              const mPos = toScreen(
                car.wx + cosY * lon + nx * lat,
                car.wy + sinY * lon + ny * lat,
                2.0
              );
              // Mechanic suit & helmet
              ctx.fillStyle = car.primary;
              ctx.beginPath();
              ctx.arc(mPos.x, mPos.y, Math.max(2.0, 2.7 * zoom), 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 0.9;
              ctx.stroke();

              // Fresh tire being fitted next to the wheel
              const tireRollOffset = Math.sin(pProg * Math.PI) * 1.6 * zoom;
              ctx.strokeStyle = car.tireColor;
              ctx.lineWidth = Math.max(1.4, 2.0 * zoom);
              ctx.beginPath();
              ctx.arc(
                mPos.x + (lat > 0 ? 1 : -1) * tireRollOffset,
                mPos.y,
                Math.max(1.8, 2.3 * zoom),
                0,
                Math.PI * 2
              );
              ctx.stroke();

              // Pneumatic wheel-gun flash sparks
              if (Math.floor(meta.raceTime * 24 + w) % 2 === 0) {
                ctx.fillStyle = '#e6ff55';
                ctx.beginPath();
                ctx.arc(mPos.x, mPos.y - 1 * zoom, Math.max(1.2, 1.8 * zoom), 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // Front & Rear Jack Mechanics
            const frontJack = toScreen(car.wx + cosY * 9.2, car.wy + sinY * 9.2, 1.8);
            const rearJack = toScreen(car.wx - cosY * 9.2, car.wy - sinY * 9.2, 1.8);
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(frontJack.x, frontJack.y, Math.max(1.8, 2.3 * zoom), 0, Math.PI * 2);
            ctx.arc(rearJack.x, rearJack.y, Math.max(1.8, 2.3 * zoom), 0, Math.PI * 2);
            ctx.fill();

            // Progress badge above the car ("🔧 TROCA DE PNEUS" -> "🟢 GO!")
            const badgeY = scr.y - 24 * zoom;
            const isReadyToGo = pProg > 0.82;
            const badgeText = isReadyToGo ? '🟢 BOX OK!' : `🔧 PNEUS ${Math.round(pProg * 100)}%`;
            ctx.font = `800 ${Math.max(8, Math.round(8.5 * zoom))}px monospace`;
            const tw = ctx.measureText(badgeText).width + 8 * zoom;
            const th = 12 * zoom;
            ctx.fillStyle = isReadyToGo ? 'rgba(22, 163, 74, 0.94)' : 'rgba(15, 23, 42, 0.92)';
            ctx.fillRect(scr.x - tw * 0.5, badgeY - th * 0.5, tw, th);
            ctx.strokeStyle = isReadyToGo ? '#4ade80' : '#e6ff55';
            ctx.lineWidth = 1.1;
            ctx.strokeRect(scr.x - tw * 0.5, badgeY - th * 0.5, tw, th);
            ctx.fillStyle = isReadyToGo ? '#ffffff' : '#e6ff55';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, scr.x, badgeY);
          } else if (car.inPit && car.pitPhase && car.pitPhase !== 'none' && !car.dnf) {
            // Pit lane speed limiter indicator ("PIT LIMIT") while entering/exiting
            const badgeY = scr.y - 21 * zoom;
            const badgeText = car.pitPhase === 'exiting' ? '⤴ SAÍDA BOX' : '⤵ BOX';
            ctx.font = `800 ${Math.max(7, Math.round(7.5 * zoom))}px monospace`;
            const tw = ctx.measureText(badgeText).width + 6 * zoom;
            const th = 10.5 * zoom;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            ctx.fillRect(scr.x - tw * 0.5, badgeY - th * 0.5, tw, th);
            ctx.strokeStyle = car.primary;
            ctx.lineWidth = 1;
            ctx.strokeRect(scr.x - tw * 0.5, badgeY - th * 0.5, tw, th);
            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, scr.x, badgeY);
          } else if (car.hasCrossedFinish && !car.dnf && !item.isSafetyCar) {
            // Checkered flag finish indicator above cars that have already crossed the finish line
            const badgeY = scr.y - 21 * zoom;
            const badgeText = `🏁 P${car.pos}`;
            ctx.font = `800 ${Math.max(7, Math.round(7.8 * zoom))}px monospace`;
            const tw = ctx.measureText(badgeText).width + 6 * zoom;
            const th = 10.5 * zoom;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
            ctx.fillRect(scr.x - tw * 0.5, badgeY - th * 0.5, tw, th);
            ctx.strokeStyle = '#e6ff55';
            ctx.lineWidth = 1;
            ctx.strokeRect(scr.x - tw * 0.5, badgeY - th * 0.5, tw, th);
            ctx.fillStyle = '#e6ff55';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, scr.x, badgeY);
          }

          // Flashing red rain/braking rear light (also glows steadily at night!)
          if (
            !car.dnf &&
            !item.isSafetyCar &&
            (isNight ||
              (activeCategory !== 'kart' &&
                (isWet || car.braking > 0.25) &&
                Math.floor(meta.raceTime * 16) % 2 === 0))
          ) {
            const rear = toScreen(
              car.wx - Math.cos(car.yaw) * 7.5,
              car.wy - Math.sin(car.yaw) * 7.5,
              3.2
            );
            const isBrightPulse = isWet || car.braking > 0.25;
            if (isNight) {
              ctx.beginPath();
              ctx.arc(rear.x, rear.y, Math.max(2.6, 3.8 * zoom), 0, Math.PI * 2);
              ctx.fillStyle = isBrightPulse ? 'rgba(255, 30, 30, 0.42)' : 'rgba(255, 30, 30, 0.24)';
              ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(rear.x, rear.y, Math.max(1.4, (isBrightPulse ? 2.1 : 1.5) * zoom), 0, Math.PI * 2);
            ctx.fillStyle = '#ff1e1e';
            ctx.fill();
          }

          // Yellow pointer triangle over focused car
          if (!item.isSafetyCar && focusedCar && car.driverName === focusedCar.driverName) {
            const bob = Math.sin(meta.raceTime * 6) * 2.2;
            const my = scr.y - 17 * zoom + bob;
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

      // Wet rain streaks overlay
      if (isWet) {
        ctx.save();
        ctx.strokeStyle = isNight
          ? isHeavyRain
            ? 'rgba(186, 224, 255, 0.42)'
            : 'rgba(186, 224, 255, 0.26)'
          : isHeavyRain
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

      // Time-of-day atmospheric color grading & cached broadcast vignette (100% identical visuals, zero per-frame gradient allocation)
      const gradKey = `${viewW}|${viewH}|${activeTimeOfDay}`;
      if (overlayGradCacheRef.current.key !== gradKey) {
        let sunrise: CanvasGradient | null = null;
        if (isMorning) {
          sunrise = ctx.createLinearGradient(0, 0, viewW, viewH);
          sunrise.addColorStop(0, 'rgba(255, 214, 153, 0.15)');
          sunrise.addColorStop(0.5, 'rgba(255, 240, 210, 0.04)');
          sunrise.addColorStop(1, 'rgba(30, 58, 118, 0.14)');
        }
        const vig = ctx.createRadialGradient(
          viewW * 0.5,
          viewH * 0.5,
          viewW * (isNight ? 0.22 : 0.3),
          viewW * 0.5,
          viewH * 0.5,
          viewW * 0.78
        );
        if (isNight) {
          vig.addColorStop(0, 'rgba(186, 220, 255, 0.02)');
          vig.addColorStop(0.6, 'rgba(7, 12, 28, 0.22)');
          vig.addColorStop(1, 'rgba(3, 6, 18, 0.56)');
        } else if (isMorning) {
          vig.addColorStop(0, 'rgba(255, 244, 214, 0.04)');
          vig.addColorStop(1, 'rgba(20, 34, 64, 0.22)');
        } else {
          vig.addColorStop(0, 'rgba(255, 250, 230, 0.04)');
          vig.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
        }
        overlayGradCacheRef.current = { key: gradKey, sunrise, vignette: vig };
      }
      if (isMorning && overlayGradCacheRef.current.sunrise) {
        ctx.fillStyle = overlayGradCacheRef.current.sunrise;
        ctx.fillRect(0, 0, viewW, viewH);
      }
      if (overlayGradCacheRef.current.vignette) {
        ctx.fillStyle = overlayGradCacheRef.current.vignette;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // =========================================================================
      // STEP 6: IMPERATIVE CANVAS MINIMAP (CACHED TRACK SILHOUETTE + 25FPS)
      // =========================================================================
      const mmCanvas = minimapCanvasRef.current;
      if (mmCanvas && nowMs - lastMinimapDrawMsRef.current >= 40) {
        lastMinimapDrawMsRef.current = nowMs;
        let mmCtx = minimapCtxRef.current;
        if (!mmCtx || mmCtx.canvas !== mmCanvas) {
          mmCtx = mmCanvas.getContext('2d');
          minimapCtxRef.current = mmCtx;
        }
        if (mmCtx) {
          const mw = mmCanvas.width;
          const mh = mmCanvas.height;
          const bgKey = `${trackId || ''}|${mw}|${mh}|${samples.length}`;
          let bgCache = minimapBgCacheRef.current;
          if (!bgCache || bgCache.key !== bgKey) {
            const bgCanvas = document.createElement('canvas');
            bgCanvas.width = mw;
            bgCanvas.height = mh;
            const bgCtx = bgCanvas.getContext('2d');
            const pad = 12;
            const spanX = Math.max(1, bounds.maxX - bounds.minX);
            const spanY = Math.max(1, bounds.maxY - bounds.minY);
            const scale = Math.min((mw - pad * 2) / spanX, (mh - pad * 2) / spanY);
            const offX = (mw - spanX * scale) * 0.5;
            const offY = (mh - spanY * scale) * 0.5;
            if (bgCtx) {
              bgCtx.beginPath();
              for (let i = 0; i <= samples.length; i += 6) {
                const s = samples[i % samples.length];
                const mx = offX + (s.x - bounds.minX) * scale;
                const my = offY + (s.y - bounds.minY) * scale;
                if (i === 0) bgCtx.moveTo(mx, my);
                else bgCtx.lineTo(mx, my);
              }
              bgCtx.closePath();
              bgCtx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
              bgCtx.lineWidth = 3.2;
              bgCtx.stroke();

              const finSample = samples[finishLineIdx];
              const finX = offX + (finSample.x - bounds.minX) * scale;
              const finY = offY + (finSample.y - bounds.minY) * scale;
              bgCtx.strokeStyle = '#ffffff';
              bgCtx.lineWidth = 2.0;
              bgCtx.beginPath();
              bgCtx.moveTo(finX - finSample.nx * 4.5, finY - finSample.ny * 4.5);
              bgCtx.lineTo(finX + finSample.nx * 4.5, finY + finSample.ny * 4.5);
              bgCtx.stroke();
            }
            bgCache = { key: bgKey, canvas: bgCanvas, scale, offX, offY };
            minimapBgCacheRef.current = bgCache;
          }

          mmCtx.clearRect(0, 0, mw, mh);
          mmCtx.drawImage(bgCache.canvas, 0, 0);

          const { scale, offX, offY } = bgCache;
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
      // Skip duplicate synchronous canvas redraw if the active rAF loop just painted this frame
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (isRacing && nowMs - simMetaRef.current.lastFrameMs < 38) {
        return;
      }
      drawFrameRef.current(simMetaRef.current.lastProgress);
    }, [
      trackId,
      trackName,
      svgPath,
      racePositions,
      teamsSignature,
      currentLap,
      totalLaps,
      liveWeather,
      timeOfDay,
      trackFlagState,
      driverHelmetColor,
      ersBoostActiveThisLap,
      category,
      focusedDriverName,
      zoomIdx,
      isRacing,
      startLineStage,
      redLightsCount,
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
      if (liveStandingsMap.size === 0) {
        return [...racePositions].sort((a, b) => a.pos - b.pos);
      }
      return racePositions
        .map((car) => {
          const live = liveStandingsMap.get(car.driverName);
          if (!live || car.dnf) return car;
          return {
            ...car,
            pos: live.livePos,
            gap: live.liveGapStr,
          };
        })
        .sort((a, b) => {
          if (Boolean(a.dnf) !== Boolean(b.dnf)) return a.dnf ? 1 : -1;
          return a.pos - b.pos;
        });
    }, [racePositions, liveStandingsMap]);

    const categoryBadgeLabel =
      category === 'kart'
        ? 'KARTING'
        : category === 'f3'
        ? 'FÓRMULA 3'
        : category === 'f2'
        ? 'FÓRMULA 2'
        : 'FÓRMULA 1';

    const timeOfDayBadge =
      timeOfDay === 'noite'
        ? { icon: '🌙', label: 'NOITE · REFLETORES', colorClass: 'text-indigo-200 border-indigo-400/40' }
        : timeOfDay === 'manha'
        ? { icon: '🌅', label: 'MANHÃ', colorClass: 'text-amber-200 border-amber-400/35' }
        : { icon: '☀️', label: 'TARDE', colorClass: 'text-sky-200 border-sky-400/35' };

    const playerRow = useMemo(() => {
      if (playerDriverName) {
        const match = sortedLeaderboard.find((c) => c.driverName === playerDriverName);
        if (match) return match;
      }
      return sortedLeaderboard.find((c) => c.isPlayer) || null;
    }, [sortedLeaderboard, playerDriverName]);

    const playerTeamColor = playerRow
      ? teamColorMap.get(playerRow.teamId) || '#e6ff55'
      : '#e6ff55';
    const playerDelta = playerRow ? (playerRow.prevPos || playerRow.pos) - playerRow.pos : 0;

    return (
      <div
        ref={containerRef}
        className={`w-full h-full relative overflow-hidden select-none ${
          timeOfDay === 'noite' ? 'bg-[#0c1911]' : 'bg-[#4f9438]'
        } ${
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

        {/* Controles no Canto Superior Esquerdo (Câmera + Circuito/Horário + Posição + Classificação Retrátil) */}
        <div className="pointer-events-auto absolute left-2 top-2 sm:left-3.5 sm:top-3.5 z-30 flex flex-col items-start gap-1 max-w-[calc(100%-124px)] sm:max-w-[440px]">
          {/* Seletor de Modo de Câmera em Linha Única (AMPLO / MÉDIO / PERTO) */}
          <div
            className="p-0.5 sm:p-1 rounded-xl flex items-center gap-0.5 sm:gap-1 flex-nowrap w-fit max-w-full"
            style={{
              background: 'rgba(17, 24, 39, 0.90)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.32)',
            }}
          >
            <button
              type="button"
              onClick={() => setZoomIdx((prev) => (prev + 1) % ZOOM_PRESETS.length)}
              className="px-1.5 py-1 rounded-lg text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer shrink-0"
              title="Alternar modo de câmera"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">CÂMERA</span>
            </button>

            <div className="flex items-center gap-0.5 sm:gap-1">
              {ZOOM_LABELS.map((label, idx) => {
                const isActive = zoomIdx === idx;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setZoomIdx(idx)}
                    className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase transition cursor-pointer whitespace-nowrap ${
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

          {/* Linha Única Compacta: Categoria · Circuito · Horário (+ Botão Focar Você) */}
          <div className="flex items-center gap-1 flex-wrap max-w-full">
            <span
              className="px-2 py-0.5 rounded-lg text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase text-[#e6ff55] truncate max-w-full flex items-center gap-1"
              style={{
                background: 'rgba(17, 24, 39, 0.86)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                boxShadow: '0 6px 16px rgba(0, 0, 0, 0.25)',
              }}
            >
              <span className="truncate">
                {categoryBadgeLabel}
                {trackName ? ` · ${trackName}` : ''}
              </span>
              <span className="text-slate-500 shrink-0">·</span>
              <span className={`shrink-0 ${timeOfDayBadge.colorClass.split(' ').find((c) => c.startsWith('text-')) || 'text-amber-300'}`}>
                {timeOfDayBadge.icon} {timeOfDayBadge.label}
              </span>
            </span>

            {focusedDriverName !== playerDriverName && playerDriverName && (
              <button
                type="button"
                onClick={() => setFocusedDriverName(playerDriverName)}
                className="px-2 py-0.5 rounded-lg text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase text-black bg-amber-400 hover:bg-amber-300 transition cursor-pointer shadow-lg shrink-0"
              >
                FOCAR VOCÊ
              </button>
            )}
          </div>

          {/* POSIÇÃO DO PILOTO DO JOGADOR — COMPACTA & ALINHADA À CLASSIFICAÇÃO */}
          {playerRow && (
            <button
              type="button"
              onClick={() => setFocusedDriverName(playerRow.driverName)}
              className="w-44 sm:w-52 flex items-center justify-between gap-1.5 px-2 py-1 rounded-xl text-left transition hover:brightness-110 cursor-pointer"
              style={{
                background: 'rgba(17, 24, 39, 0.92)',
                backdropFilter: 'blur(8px)',
                border: '1.5px solid rgba(230, 255, 85, 0.55)',
                boxShadow: '0 6px 16px rgba(0, 0, 0, 0.35)',
              }}
              title="Sua posição atual na corrida (clique para centralizar no seu carro)"
            >
              <div className="flex items-center gap-1.5 min-w-0 w-full">
                <span className="px-1.5 py-0.5 rounded-md font-display font-black italic text-xs sm:text-sm leading-none text-black bg-[#e6ff55] tabular-nums shrink-0">
                  {playerRow.dnf ? 'OUT' : `P${playerRow.pos}`}
                </span>
                <span
                  className="w-1 h-4 rounded-full shrink-0"
                  style={{ background: playerTeamColor }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wide text-white truncate">
                      {getDriverCode(playerRow.driverName)} · VOCÊ
                    </span>
                    {playerDelta > 0 && <span className="text-emerald-400 text-[9px] font-bold shrink-0">▲{playerDelta}</span>}
                    {playerDelta < 0 && <span className="text-rose-400 text-[9px] font-bold shrink-0">▼{Math.abs(playerDelta)}</span>}
                  </div>
                  <span className="text-[9px] font-mono text-slate-300 tabular-nums block leading-tight truncate">
                    {playerRow.dnf
                      ? 'Abandono'
                      : playerRow.pos === 1
                      ? `Líder · P1/${sortedLeaderboard.length}`
                      : `${playerRow.gap} · P${playerRow.pos}/${sortedLeaderboard.length}`}
                  </span>
                </div>
              </div>
            </button>
          )}

          {/* Aba de Classificação Retrátil */}
          <div
            className="w-44 sm:w-52 rounded-xl text-white transition-all duration-200 overflow-hidden"
            style={{
              background: 'rgba(17, 24, 39, 0.88)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.32)',
            }}
          >
            <button
              type="button"
              onClick={() => setIsLeaderboardOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-2 py-1.5 hover:bg-white/10 transition cursor-pointer"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Trophy className="w-3 h-3 text-amber-300 shrink-0" />
                <span className="text-[9px] sm:text-[10px] font-extrabold tracking-wider text-slate-200 uppercase truncate">
                  CLASSIFICAÇÃO ({sortedLeaderboard.length})
                </span>
              </div>
              <div className="flex items-center gap-0.5 text-[9px] text-emerald-400 font-bold shrink-0">
                <span>{isLeaderboardOpen ? 'OCULTAR' : 'VER'}</span>
                {isLeaderboardOpen ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </div>
            </button>

            {isLeaderboardOpen && (
              <div className="px-1.5 pb-1.5 pt-1 border-t border-white/10">
                <div className="max-h-36 sm:max-h-52 overflow-y-auto custom-scrollbar flex flex-col gap-0.5 text-xs">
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
                        className={`w-full flex items-center justify-between px-1.5 py-0.5 rounded-lg transition text-left cursor-pointer ${
                          isFocused
                            ? 'bg-white/15 ring-1 ring-amber-400/70'
                            : 'hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={`w-4 text-right text-[10px] font-extrabold tabular-nums ${
                              car.pos <= 3 ? 'text-amber-300' : 'text-slate-400'
                            }`}
                          >
                            {car.pos}
                          </span>
                          <span
                            className="w-1 h-3 rounded-full shrink-0"
                            style={{ background: teamColor }}
                          />
                          <span
                            className={`font-bold text-[10px] tracking-wide truncate ${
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
                        <span className="font-mono text-[9px] text-slate-400 tabular-nums shrink-0">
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

        {/* Minimapa Canvas + Contador de Voltas em Destaque (Canto Superior Direito) */}
        <div className="pointer-events-none absolute right-2 top-2 sm:right-3.5 sm:top-3.5 z-20">
          <div
            className="rounded-xl p-1.5 flex flex-col items-center gap-1"
            style={{
              background: 'rgba(17, 24, 39, 0.90)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.32)',
            }}
          >
            <canvas
              ref={minimapCanvasRef}
              width={112}
              height={74}
              className="block rounded-lg bg-black/35 w-[104px] h-[66px] sm:w-[116px] sm:h-[76px]"
            />
            <div className="w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-black/60 border border-[#e6ff55]/45 shadow-inner">
              <span className="flex items-center gap-1 text-[9px] sm:text-[10px] font-mono font-extrabold tracking-wider text-slate-200 uppercase leading-none">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span>VOLTA</span>
              </span>
              <span className="font-display font-black italic text-sm sm:text-base text-[#e6ff55] tabular-nums leading-none">
                {Math.min(currentLap, totalLaps)}
                <span className="text-[10px] sm:text-xs font-mono font-bold not-italic text-slate-400">
                  /{totalLaps}
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  })
);
