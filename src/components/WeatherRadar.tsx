import React, { useState, useMemo, useEffect } from 'react';
import { CloudRain, Cloud, Sun } from 'lucide-react';
import { Track, WeatherCondition, TireCompound, RaceMode } from '../types';
import { getTireDurabilityDetails, CATEGORY_RULES } from '../data/gameData';

export interface WeatherForecastLap {
  lap: number;
  weather: WeatherCondition;
  precipitationPct: number;
  rainMm: number; // Volume de chuva em milímetros (0.0 mm = Seco, 0.5-3.9 mm = Chuva Leve, >= 4.0 mm = Chuva Pesada)
  trackGripPct: number;
  trackTempC: number;
  windKmh: number;
  recommendedTire: TireCompound;
  isTransitionLap: boolean;
  transitionFrom?: WeatherCondition;
}

export interface WeatherTransitionWindow {
  lap: number;
  fromWeather: WeatherCondition;
  toWeather: WeatherCondition;
  recommendedTire: TireCompound;
  summary: string;
}

type CircuitClimateType = 'arid_desert' | 'mediterranean_dry' | 'temperate_variable' | 'wet_changeable';

interface RaceWeatherLotteryDraw {
  startRoll: number;       // 1..100 roll against track's rain probability %
  midRoll1: number;        // 1..100 roll for 1st mid-race window
  midRoll2: number;        // 1..100 roll for 2nd mid-race window
  intensityRoll1: number;  // 0..1 roll to decide mm (Chuva Leve vs Chuva Pesada) in phase 1
  intensityRoll2: number;  // 0..1 roll to decide mm in phase 2
  intensityRoll3: number;  // 0..1 roll to decide mm in phase 3
  shiftOffset1: number;    // 0..1 offset for shiftLap1
  shiftOffset2: number;    // 0..1 offset for shiftLap2
  lapJitterSeed: number;   // 1..97 integer for subtle per-lap mm variation
}

// Cache the random lottery draw ("sorteio") per race weekend so Paddock, Qualifying, and Live Race share the same draw
const raceLotteryCache = new Map<string, RaceWeatherLotteryDraw>();

function getOrRollRaceLottery(trackId: string, season: number, raceIdx: number): RaceWeatherLotteryDraw {
  const key = `${trackId}-S${season}-R${raceIdx}`;
  const existing = raceLotteryCache.get(key);
  if (existing) return existing;

  const drawn: RaceWeatherLotteryDraw = {
    startRoll: Math.floor(Math.random() * 100) + 1,
    midRoll1: Math.floor(Math.random() * 100) + 1,
    midRoll2: Math.floor(Math.random() * 100) + 1,
    intensityRoll1: Math.random(),
    intensityRoll2: Math.random(),
    intensityRoll3: Math.random(),
    shiftOffset1: Math.random(),
    shiftOffset2: Math.random(),
    lapJitterSeed: Math.floor(Math.random() * 89) + 7,
  };
  raceLotteryCache.set(key, drawn);
  return drawn;
}

function getCircuitClimateProfile(track: Track): CircuitClimateType {
  const id = track.id.toLowerCase();
  // Desert circuits: Bahrain, Jeddah, Abu Dhabi -> virtually zero rain in real life
  if (id.includes('bahrain') || id.includes('jeddah') || id.includes('abudhabi')) {
    return 'arid_desert';
  }
  // Classic sunny / dry Mediterranean & Italian summer circuits: Monza, Monaco, Portimão, Lonato
  if (
    id.includes('monza') ||
    id.includes('monaco') ||
    id.includes('portimao') ||
    id.includes('lonato')
  ) {
    return 'mediterranean_dry';
  }
  // Classic rain-prone / highly changeable circuits: Spa, Interlagos, Silverstone, Granja Viana, Le Mans, Imola
  if (
    id.includes('spa') ||
    id.includes('interlagos') ||
    id.includes('silverstone') ||
    id.includes('campina') ||
    id.includes('lemans') ||
    id.includes('imola')
  ) {
    return 'wet_changeable';
  }
  // Temperate circuits with moderate weather variability: Spielberg (Austria), Montreal (Canada), Genk (Belgium)
  return 'temperate_variable';
}

/**
 * Generates a realistic lap-by-lap weather forecast where:
 * - % (baseRainChance) represents the probability of rain in that race, decided by a random "sorteio" (lottery draw).
 * - mm (rainMm) represents the amount of water/rain in millimeters on each lap so the player knows whether to use
 *   Chuva Leve (0.5 mm – 3.9 mm) or Chuva Pesada (>= 4.0 mm) tires.
 */
export function getEffectiveRaceLaps(track: Track, raceMode: RaceMode): number {
  if (raceMode === 'rapido') {
    return Math.max(5, Math.round(track.laps * 0.65));
  }
  return Math.max(5, track.laps);
}

export function buildRaceWeatherForecast(
  track: Track,
  raceIdx: number,
  season: number,
  raceMode: RaceMode
): {
  laps: WeatherForecastLap[];
  transitions: WeatherTransitionWindow[];
  baseRainChance: number;
  initialRainMm: number;
  initialWeather: WeatherCondition;
  willRainInRace: boolean;
  hasDynamicShifts: boolean;
} {
  const totalLaps = getEffectiveRaceLaps(track, raceMode);
  const seed = (raceIdx * 17 + season * 7 + Math.round(track.difficulty)) % 29;
  const climateType = getCircuitClimateProfile(track);
  const lottery = getOrRollRaceLottery(track.id, season, raceIdx);
  const catRules = CATEGORY_RULES[track.category];
  const durability = getTireDurabilityDetails(track, totalLaps, track.category);
  const optimalDry: TireCompound = !catRules.hasPitStops
    ? 'Médio'
    : durability.Duro.isOptimal && catRules.allowedCompounds.includes('Duro')
    ? 'Duro'
    : durability.Macio.isOptimal && catRules.allowedCompounds.includes('Macio')
    ? 'Macio'
    : 'Médio';

  const isStrategic = raceMode === 'estrategico' || raceMode === 'profissional';
  const hasPitStops = catRules.hasPitStops;
  const allowDynamicWeather = isStrategic && hasPitStops;

  // 1. Define the race's Rain Probability (%) according to the real-world circuit climate
  let rainProbabilityPct = 10;
  if (climateType === 'arid_desert') {
    rainProbabilityPct = 2 + (seed % 4); // 2% to 5%
  } else if (climateType === 'mediterranean_dry') {
    rainProbabilityPct = 10 + (seed % 11); // 10% to 20%
  } else if (climateType === 'temperate_variable') {
    rainProbabilityPct = 35 + (seed % 21); // 35% to 55%
  } else {
    // wet_changeable (Spa, Interlagos, Silverstone, Granja Viana, Le Mans, Imola)
    if (track.weather === 'Chuva Pesada' || track.weather === 'Chuva') {
      rainProbabilityPct = 72 + (seed % 14); // 72% to 85%
    } else if (track.weather === 'Chuva Leve') {
      rainProbabilityPct = 62 + (seed % 16); // 62% to 77%
    } else {
      rainProbabilityPct = 55 + (seed % 18); // 55% to 72%
    }
  }

  // Helper to pick rain condition & base mm when the lottery ("sorteio") triggers rain
  const resolveRainFromRoll = (intensityRoll: number): { weather: WeatherCondition; baseMm: number } => {
    // Higher chance of heavy rain on wet_changeable tracks when intensityRoll is high
    const heavyThreshold =
      climateType === 'wet_changeable'
        ? 0.52
        : climateType === 'temperate_variable'
        ? 0.72
        : 0.88;

    if (intensityRoll >= heavyThreshold) {
      // Chuva Pesada: 4.2 mm to 8.6 mm (Pneu de Chuva Pesada - CP)
      const mm = Number((4.2 + (intensityRoll - heavyThreshold) * 8.5).toFixed(1));
      return { weather: 'Chuva Pesada', baseMm: Math.min(9.2, Math.max(4.0, mm)) };
    } else {
      // Chuva Leve: 0.8 mm to 3.6 mm (Pneu de Chuva Leve - CL)
      const mm = Number((0.8 + (intensityRoll / Math.max(0.1, heavyThreshold)) * 2.8).toFixed(1));
      return { weather: 'Chuva Leve', baseMm: Math.min(3.8, Math.max(0.6, mm)) };
    }
  };

  // 2. SORTEIO DE CLIMA DA CORRIDA (decided by lottery against rainProbabilityPct %)
  // Phase 1 (Start of Race)
  let phase1Weather: WeatherCondition = 'Seco';
  let phase1BaseMm = 0.0;

  if (lottery.startRoll <= rainProbabilityPct) {
    const picked = resolveRainFromRoll(lottery.intensityRoll1);
    phase1Weather = picked.weather;
    phase1BaseMm = picked.baseMm;
  } else {
    // Didn't rain at start: dry or cloudy depending on proximity to threshold
    phase1Weather =
      climateType !== 'arid_desert' && lottery.startRoll <= rainProbabilityPct + 25
        ? 'Nublado'
        : 'Seco';
    phase1BaseMm = 0.0;
  }

  // Phase 2 & Phase 3 (Mid-race climate variations only in Strategic/Pro races WITH pit stops)
  const shiftLap1 =
    allowDynamicWeather && totalLaps >= 6
      ? Math.max(3, Math.min(totalLaps - 2, Math.round(totalLaps * (0.34 + lottery.shiftOffset1 * 0.16))))
      : -1;

  const shiftLap2 =
    allowDynamicWeather && totalLaps >= 11 && shiftLap1 !== -1
      ? Math.max(shiftLap1 + 3, Math.min(totalLaps - 2, Math.round(totalLaps * (0.68 + lottery.shiftOffset2 * 0.14))))
      : -1;

  let phase2Weather: WeatherCondition = phase1Weather;
  let phase2BaseMm = phase1BaseMm;
  let phase3Weather: WeatherCondition = phase1Weather;
  let phase3BaseMm = phase1BaseMm;

  if (shiftLap1 !== -1) {
    if (lottery.midRoll1 <= rainProbabilityPct) {
      const picked2 = resolveRainFromRoll(lottery.intensityRoll2);
      phase2Weather = picked2.weather;
      phase2BaseMm = picked2.baseMm;
    } else {
      phase2Weather =
        climateType !== 'arid_desert' && lottery.midRoll1 <= rainProbabilityPct + 28
          ? 'Nublado'
          : 'Seco';
      phase2BaseMm = 0.0;
    }

    if (shiftLap2 !== -1) {
      if (lottery.midRoll2 <= rainProbabilityPct) {
        const picked3 = resolveRainFromRoll(lottery.intensityRoll3);
        phase3Weather = picked3.weather;
        phase3BaseMm = picked3.baseMm;
      } else {
        phase3Weather =
          climateType !== 'arid_desert' && lottery.midRoll2 <= rainProbabilityPct + 28
            ? 'Nublado'
            : 'Seco';
        phase3BaseMm = 0.0;
      }
    } else {
      phase3Weather = phase2Weather;
      phase3BaseMm = phase2BaseMm;
    }
  }

  const laps: WeatherForecastLap[] = [];
  const transitions: WeatherTransitionWindow[] = [];
  let prevWeather: WeatherCondition = phase1Weather;

  for (let lap = 1; lap <= totalLaps; lap++) {
    let currentW: WeatherCondition = phase1Weather;
    let baseMm = phase1BaseMm;

    if (shiftLap2 !== -1 && lap >= shiftLap2) {
      currentW = phase3Weather;
      baseMm = phase3BaseMm;
    } else if (shiftLap1 !== -1 && lap >= shiftLap1) {
      currentW = phase2Weather;
      baseMm = phase2BaseMm;
    }

    // 1 lap of cloud build-up before dry -> rain transition
    const isOneLapBeforeRain =
      shiftLap1 !== -1 &&
      lap === shiftLap1 - 1 &&
      currentW === 'Seco' &&
      (phase2Weather === 'Chuva Leve' || phase2Weather === 'Chuva Pesada');

    if (isOneLapBeforeRain) {
      currentW = 'Nublado';
      baseMm = 0.2;
    }

    // Calculate exact millimeters (mm) for this lap; continuous/constant when race has no pit stops
    const lapVariation = hasPitStops
      ? (((lap * 7 + lottery.lapJitterSeed) % 7) - 3) * 0.1
      : 0;
    let rainMm = 0.0;
    if (currentW === 'Chuva Pesada') {
      rainMm = Number(Math.min(9.5, Math.max(4.0, baseMm + lapVariation)).toFixed(1));
    } else if (currentW === 'Chuva Leve') {
      rainMm = Number(Math.min(3.9, Math.max(0.5, baseMm + lapVariation)).toFixed(1));
    } else if (isOneLapBeforeRain) {
      rainMm = 0.2;
    } else {
      rainMm = 0.0;
    }

    // Keep weather label strictly synchronized with the mm thresholds:
    // 0.0 - 0.4 mm -> Seco / Nublado
    // 0.5 - 3.9 mm -> Chuva Leve (Pneu Chuva Leve)
    // >= 4.0 mm -> Chuva Pesada (Pneu Chuva Pesada)
    if (rainMm >= 4.0) {
      currentW = 'Chuva Pesada';
    } else if (rainMm >= 0.5) {
      currentW = 'Chuva Leve';
    }

    const isTransitionLap = lap > 1 && currentW !== prevWeather;
    const remainingLaps = totalLaps - lap;
    const steadyLapOffset = hasPitStops ? lap : 0;

    const trackGripPct =
      currentW === 'Chuva Pesada'
        ? Math.max(45, Math.round(62 - rainMm * 1.5))
        : currentW === 'Chuva Leve'
        ? Math.max(66, Math.round(82 - rainMm * 3.2))
        : currentW === 'Nublado'
        ? 92 + ((steadyLapOffset + seed) % 3)
        : 97 + ((steadyLapOffset + seed) % 3);

    const timeOfDayTempOffset =
      track.timeOfDay === 'noite' ? -5 : track.timeOfDay === 'manha' ? -3 : 0;

    const trackTempC = Math.max(
      14,
      (currentW === 'Chuva Pesada'
        ? 19 + (seed % 4)
        : currentW === 'Chuva Leve'
        ? 22 + (seed % 4)
        : currentW === 'Nublado'
        ? 27 + (seed % 5)
        : climateType === 'arid_desert'
        ? 39 + (seed % 6)
        : 33 + (seed % 6)) + timeOfDayTempOffset
    );

    const windKmh =
      currentW === 'Chuva Pesada'
        ? 30 + ((steadyLapOffset * 2 + seed) % 12)
        : currentW === 'Chuva Leve'
        ? 21 + ((steadyLapOffset * 2 + seed) % 9)
        : 11 + ((steadyLapOffset + seed) % 8);

    const recommendedTire: TireCompound =
      rainMm >= 4.0
        ? (catRules.allowedCompounds.includes('Chuva Pesada') ? 'Chuva Pesada' : 'Chuva Leve')
        : rainMm >= 0.5
        ? 'Chuva Leve'
        : !catRules.hasPitStops
        ? 'Médio'
        : remainingLaps <= Math.max(3, Math.round(totalLaps * 0.36)) && catRules.allowedCompounds.includes('Macio')
        ? 'Macio'
        : optimalDry;

    if (isTransitionLap) {
      transitions.push({
        lap,
        fromWeather: prevWeather,
        toWeather: currentW,
        recommendedTire,
        summary: `Volta ${lap}: ${prevWeather} ➔ ${currentW} (${rainMm.toFixed(1)} mm)`,
      });
    }

    laps.push({
      lap,
      weather: currentW,
      precipitationPct: rainProbabilityPct,
      rainMm,
      trackGripPct,
      trackTempC,
      windKmh,
      recommendedTire,
      isTransitionLap,
      transitionFrom: isTransitionLap ? prevWeather : undefined,
    });

    prevWeather = currentW;
  }

  const willRainInRace = laps.some(l => l.rainMm >= 0.5);

  return {
    laps,
    transitions,
    baseRainChance: rainProbabilityPct,
    initialRainMm: laps[0]?.rainMm ?? 0.0,
    initialWeather: laps[0]?.weather ?? 'Seco',
    willRainInRace,
    hasDynamicShifts: transitions.length > 0,
  };
}

interface WeatherRadarProps {
  track: Track;
  raceIndex: number;
  season: number;
  raceMode: RaceMode;
  currentLap?: number; // 0 when in Paddock/pre-race; >= 1 during live race
  startingTire?: TireCompound;
  nextPitTire?: TireCompound;
  onSelectStartingTire?: (compound: TireCompound) => void;
  onSelectNextPitTire?: (compound: TireCompound) => void;
  onToggleRaceMode?: (mode: RaceMode) => void;
  variant?: 'full' | 'compact' | 'live';
}

export const WeatherRadar: React.FC<WeatherRadarProps> = React.memo(({
  track,
  raceIndex,
  season,
  raceMode,
  currentLap = 0,
  variant = 'full',
}) => {
  const hasPitStops = CATEGORY_RULES[track.category].hasPitStops;
  const forecastData = useMemo(
    () => buildRaceWeatherForecast(track, raceIndex, season, raceMode),
    [track, raceIndex, season, raceMode]
  );

  // ONLY show the next 5 laps from currentLap (or Laps 1..5 before race start) so later shifts catch the player by surprise!
  const visibleLaps = useMemo(() => {
    const startLapIndex = Math.max(0, (currentLap || 1) - 1);
    return forecastData.laps.slice(startLapIndex, startLapIndex + 5);
  }, [forecastData.laps, currentLap]);

  const [selectedLapNum, setSelectedLapNum] = useState<number>(
    () => visibleLaps[0]?.lap || 1
  );

  useEffect(() => {
    if (!visibleLaps.some(l => l.lap === selectedLapNum)) {
      setSelectedLapNum(visibleLaps[0]?.lap || 1);
    }
  }, [visibleLaps, selectedLapNum]);

  const inspectedLap =
    visibleLaps.find(l => l.lap === selectedLapNum) ||
    visibleLaps[0] ||
    forecastData.laps[0];

  const getWeatherMeta = (w: WeatherCondition, mm: number) => {
    if (mm >= 4.0 || w === 'Chuva Pesada' || w === 'Chuva') {
      return {
        label: 'Chuva Pesada',
        short: 'PESADA (CP)',
        color: '#3b82f6',
        Icon: CloudRain,
      };
    }
    if (mm >= 0.5 || w === 'Chuva Leve') {
      return {
        label: 'Chuva Leve',
        short: 'LEVE (CL)',
        color: '#10b981',
        Icon: CloudRain,
      };
    }
    if (w === 'Nublado') {
      return {
        label: 'Nublado',
        short: 'NUBLADO',
        color: '#38bdf8',
        Icon: Cloud,
      };
    }
    return {
      label: 'Seco',
      short: 'SECO',
      color: '#e6ff55',
      Icon: Sun,
    };
  };

  // Build SVG polyline & area path for the 5-lap rain volume (mm) graph (0 to 9.5 mm scale)
  const chartGeometry = useMemo(() => {
    const pts = visibleLaps;
    if (pts.length === 0) return { linePath: '', areaPath: '', points: [] };
    const width = 600;
    const height = 100;
    const padX = 28;
    const padY = 14;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;
    const maxMmScale = 9.0;

    const coords = pts.map((item, idx) => {
      const x =
        pts.length === 1
          ? width / 2
          : padX + (idx / (pts.length - 1)) * usableW;
      const normalizedMm = Math.min(1, item.rainMm / maxMmScale);
      const y = padY + usableH - normalizedMm * usableH;
      return { x, y, item };
    });

    const linePath = coords
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const firstX = coords[0].x.toFixed(1);
    const lastX = coords[coords.length - 1].x.toFixed(1);
    const bottomY = (padY + usableH).toFixed(1);
    const areaPath = `${linePath} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;

    return { linePath, areaPath, points: coords };
  }, [visibleLaps]);

  const firstVisibleLap = visibleLaps[0]?.lap || 1;
  const lastVisibleLap = visibleLaps[visibleLaps.length - 1]?.lap || 5;
  const currentVisibleMm = visibleLaps[0]?.rainMm ?? 0.0;

  if (variant === 'compact') {
    return (
      <div className="weather-radar-component bg-[#070709]/95 border border-[#38bdf8]/55 rounded-2xl p-3 flex flex-col gap-2 shadow-[inset_0_0_24px_rgba(56,189,248,0.16),0_0_18px_rgba(56,189,248,0.18)] ring-1 ring-[#38bdf8]/25 relative overflow-hidden shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-[#38bdf8]/15 border border-[#38bdf8]/50 text-[#38bdf8] shadow-[inset_0_0_10px_rgba(56,189,248,0.25),0_0_10px_rgba(56,189,248,0.25)] flex items-center justify-center shrink-0">
              <CloudRain className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-[11px] font-display font-black italic uppercase text-white tracking-wide block leading-none">
                {hasPitStops
                  ? `Radar de Chuva · Próximas 5 Voltas (V.${firstVisibleLap}–V.${lastVisibleLap})`
                  : `Clima Contínuo · Sem Variação (${forecastData.initialWeather})`}
              </span>
              <span className="text-[10px] font-mono text-[#8e8e9c] tabular-nums">
                {hasPitStops ? (
                  <>
                    Chance de Chuva: <strong className="text-[#38bdf8]">{forecastData.baseRainChance}%</strong> · Volume Atual: <strong className="text-white">{currentVisibleMm.toFixed(1)} mm</strong>
                  </>
                ) : (
                  <>
                    Corrida sem Pit Stop · Volume Fixo: <strong className="text-white">{currentVisibleMm.toFixed(1)} mm</strong>
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[9px] font-mono text-[#8e8e9c]">
            <span className="text-emerald-400">0.5–3.9 mm: Leve</span>
            <span>·</span>
            <span className="text-blue-400">≥ 4.0 mm: Pesada</span>
          </div>
        </div>

        {/* 5-Lap Forecast Strip showing exact mm volume of rain */}
        <div className="grid grid-cols-5 gap-1.5 pt-0.5">
          {visibleLaps.map((item) => {
            const meta = getWeatherMeta(item.weather, item.rainMm);
            const Icon = meta.Icon;
            const isCurrent = currentLap > 0 && item.lap === currentLap;
            return (
              <div
                key={item.lap}
                className={`rounded-lg px-1.5 py-1.5 border text-center font-mono transition-all ${
                  isCurrent
                    ? 'bg-[#1e1e2c] border-[#e6ff55] ring-1 ring-[#e6ff55]/50 shadow-md'
                    : item.rainMm >= 4.0
                    ? 'bg-[#121c2e] border-blue-500/40 shadow-[inset_0_0_10px_rgba(59,130,246,0.15)]'
                    : item.rainMm >= 0.5
                    ? 'bg-[#0f241a] border-emerald-500/40 shadow-[inset_0_0_10px_rgba(16,185,129,0.15)]'
                    : 'bg-[#14141c] border-[#38bdf8]/25 shadow-[inset_0_0_12px_rgba(56,189,248,0.08)]'
                }`}
                title={`Volta ${item.lap}: ${item.rainMm.toFixed(1)} mm (${item.weather})`}
              >
                <div className={`text-[9px] font-bold tabular-nums ${isCurrent ? 'text-[#e6ff55]' : 'text-[#8e8e9c]'}`}>
                  {isCurrent ? `V.${item.lap} (ATUAL)` : `V.${item.lap}`}
                </div>
                <div className="flex justify-center my-0.5">
                  <Icon className="w-3.5 h-3.5" style={{ color: meta.color }} />
                </div>
                <div className="text-[10px] font-bold tabular-nums" style={{ color: meta.color }}>
                  {item.rainMm.toFixed(1)} mm
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="weather-radar-component bg-[#14141c] border border-[#38bdf8]/55 rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-[inset_0_0_28px_rgba(56,189,248,0.16),0_0_22px_rgba(56,189,248,0.18)] ring-1 ring-[#38bdf8]/25 relative overflow-hidden">
      {/* HEADER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#38bdf8]/20 pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#38bdf8]/15 border border-[#38bdf8]/50 text-[#38bdf8] shadow-[inset_0_0_12px_rgba(56,189,248,0.28),0_0_12px_rgba(56,189,248,0.25)] flex items-center justify-center shrink-0">
            <CloudRain className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs sm:text-sm font-display font-black italic uppercase text-white tracking-wide">
                {hasPitStops
                  ? 'Radar Meteorológico · Próximas 5 Voltas'
                  : 'Radar Meteorológico · Clima Contínuo'}
              </h4>
              {!hasPitStops && (
                <span className="text-[11px] font-mono text-emerald-300 font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40">
                  Clima Fixo (Sem Pit Stop)
                </span>
              )}
              <span className="text-[11px] font-mono text-[#38bdf8] font-bold tabular-nums px-2.5 py-0.5 rounded-full bg-[#38bdf8]/15 border border-[#38bdf8]/40 shadow-[inset_0_0_8px_rgba(56,189,248,0.2)]">
                🌧️ Chance de Chuva: {forecastData.baseRainChance}%
              </span>
              <span className="text-[11px] font-mono text-white font-bold tabular-nums px-2.5 py-0.5 rounded-full bg-white/5 border border-white/15">
                💧 Pista Agora: {currentVisibleMm.toFixed(1)} mm
              </span>
            </div>
            <p className="text-[11px] font-mono text-[#8e8e9c] truncate mt-0.5">
              {hasPitStops
                ? 'A % define a chance de chuva na corrida · Os milímetros (mm) indicam o volume de água p/ escolha entre Chuva Leve ou Pesada'
                : 'Corrida sem Pit Stop · O clima permanece contínuo e sem variação da largada até a bandeirada'}
            </p>
          </div>
        </div>
      </div>

      {/* METRICS & 5-LAP RAIN VOLUME (mm) CHART */}
      <div className="bg-[#070709] border border-[#38bdf8]/35 rounded-2xl p-3 flex flex-col justify-between gap-2.5 shadow-[inset_0_0_20px_rgba(56,189,248,0.14)]">
        {/* TELEMETRY METRICS STRIP */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono bg-[#14141c] p-2.5 rounded-xl border border-[#38bdf8]/20 shadow-[inset_0_0_10px_rgba(56,189,248,0.08)]">
          <div>
            <span className="text-[#8e8e9c] block">Temperatura Asfalto</span>
            <strong className="text-white tabular-nums text-xs">{inspectedLap.trackTempC}°C</strong>
          </div>
          <div>
            <span className="text-[#8e8e9c] block">Vento no Autódromo</span>
            <strong className="text-white tabular-nums text-xs">{inspectedLap.windKmh} km/h</strong>
          </div>
          <div>
            <span className="text-[#8e8e9c] block">Volume (Volta {inspectedLap.lap})</span>
            <strong className="text-[#38bdf8] tabular-nums text-xs">{inspectedLap.rainMm.toFixed(1)} mm</strong>
          </div>
          <div className="text-right">
            <span className="text-[#8e8e9c] block">Chance de Chuva</span>
            <strong className="text-[#38bdf8] tabular-nums text-xs">{forecastData.baseRainChance}%</strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono pt-1">
          <span className="text-white font-bold uppercase">
            Volume de Chuva nas Próximas 5 Voltas (mm)
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-[#8e8e9c]">
            <span className="text-[#e6ff55]">■ 0.0 mm (Pista Seca)</span>
            <span className="text-emerald-400">■ 0.5 a 3.9 mm (Pneu Chuva Leve)</span>
            <span className="text-blue-400">■ ≥ 4.0 mm (Pneu Chuva Pesada)</span>
          </div>
        </div>

        {/* SVG 5-LAP RAIN VOLUME (mm) GRAPH */}
        <div className="relative w-full h-28 bg-[#0b0d14] rounded-xl border border-[#38bdf8]/30 shadow-[inset_0_0_18px_rgba(56,189,248,0.16)] overflow-hidden">
          <svg viewBox="0 0 600 100" preserveAspectRatio="none" className="w-full h-full">
            <defs>
              <linearGradient id="precipAreaGrad5" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.42" />
                <stop offset="55%" stopColor="#10b981" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#070709" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* 4.0 mm Heavy Rain threshold line */}
            <line x1="28" y1="54" x2="572" y2="54" stroke="rgba(59,130,246,0.28)" strokeDasharray="4 4" strokeWidth="1" />
            {/* 0.5 mm Light Rain threshold line */}
            <line x1="28" y1="82" x2="572" y2="82" stroke="rgba(16,185,129,0.25)" strokeDasharray="4 4" strokeWidth="1" />

            {chartGeometry.areaPath && <path d={chartGeometry.areaPath} fill="url(#precipAreaGrad5)" />}
            {chartGeometry.linePath && (
              <path
                d={chartGeometry.linePath}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {chartGeometry.points.map(({ x, y, item }) => {
              const isSelected = item.lap === inspectedLap.lap;
              const dotColor =
                item.rainMm >= 4.0
                  ? '#3b82f6'
                  : item.rainMm >= 0.5
                  ? '#10b981'
                  : item.weather === 'Nublado'
                  ? '#38bdf8'
                  : '#e6ff55';

              return (
                <g key={item.lap}>
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 5 : 3.5}
                    fill={dotColor}
                    stroke="#070709"
                    strokeWidth="1.5"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* 5-LAP SELECTOR CARDS SHOWING MILLIMETERS (mm) */}
        <div className="grid grid-cols-5 gap-2">
          {visibleLaps.map((item) => {
            const meta = getWeatherMeta(item.weather, item.rainMm);
            const Icon = meta.Icon;
            const isSelected = item.lap === inspectedLap.lap;
            const isCurrent = currentLap > 0 && item.lap === currentLap;

            return (
              <button
                key={item.lap}
                type="button"
                onClick={() => setSelectedLapNum(item.lap)}
                className={`min-h-[64px] px-2 py-1.5 rounded-xl border font-mono text-center transition-all cursor-pointer flex flex-col items-center justify-between ${
                  isSelected
                    ? 'bg-[#1e1e2c] border-[#e6ff55] ring-1 ring-[#e6ff55]/40 text-white'
                    : isCurrent
                    ? 'bg-[#281926] border-[#ff5f8f] text-white'
                    : 'bg-[#14141c] border-white/10 text-slate-300 hover:border-white/30'
                }`}
              >
                <span className="text-[10px] font-bold tabular-nums">
                  {isCurrent ? `ATUAL (V.${item.lap})` : `VOLTA ${item.lap}`}
                </span>
                <Icon className="w-4 h-4 my-0.5" style={{ color: meta.color }} />
                <span className="text-xs font-bold tabular-nums" style={{ color: meta.color }}>
                  {item.rainMm.toFixed(1)} mm
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}, (prev, next) => (
  prev.track.id === next.track.id &&
  prev.raceIndex === next.raceIndex &&
  prev.season === next.season &&
  prev.raceMode === next.raceMode &&
  (prev.currentLap || 0) === (next.currentLap || 0) &&
  (prev.variant || 'full') === (next.variant || 'full')
));
