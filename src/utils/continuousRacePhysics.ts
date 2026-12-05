import {
  CarTrafficState,
  DrivingStyleMode,
  LiveRaceCar,
  MotorsportCategory,
  RaceEvent,
  RaceMode,
  TireCompound,
  Track,
  TrackFlagState,
  WeatherCondition,
} from '../types';
import {
  CATEGORY_RULES,
  getCategoryTireLabel,
  getCategoryTireShortCode,
  getStrategyWearMultiplier,
} from '../data/gameData';
import {
  BuiltTrackData,
  getSampleAtT,
  NUM_SPLINE_SAMPLES,
} from '../components/IsometricRaceCanvas';

// Fixed simulation timestep in simulated race seconds (30 Hz simulated physics)
export const FIXED_DT = 1 / 30;

export type PitPhase = 'none' | 'entering' | 'stopping' | 'stopped' | 'exiting';

export interface PhysicsCarState {
  driverName: string;
  teamId: string;
  isPlayer: boolean;
  playerCarSlot?: 1 | 2;
  startGridPos: number;
  helmetColor?: string;
  helmetSecondaryColor?: string;

  // Driver & car ratings (effective with team bonuses)
  speedStat: number;
  techniqueStat: number;
  combatStat: number;
  focusStat: number;
  strategyStat: number;
  carPerf: number;

  // Continuous single-source-of-truth spatial state
  totalProgress: number;     // e.g. 11.45 = Lap 11, 45% around circuit; < 0 on starting grid behind line
  prevTotalProgress: number; // previous fixed step for silky render interpolation
  currentSpeed: number;      // world units / simulated second
  potentialSpeed: number;    // unobstructed target speed at current track sample
  laneOffset: number;
  prevLaneOffset: number;
  targetLane: number;
  laneVel: number;
  trafficState: CarTrafficState;
  braking: number;           // 0..1 visual brake light intensity

  // Following / Overtaking / Rhythm / Mistake state
  overtakeTargetName: string | null;
  overtakeSide: -1 | 1;
  overtakeTimer: number;
  overtakeCharge: number;
  inSlipstream: boolean;
  mistakeTimer: number;
  mistakeWobbleSide: -1 | 1;
  launchDelay: number;
  rhythmSeed: number;
  rhythmPhase1: number;
  rhythmPhase2: number;

  // Pit stop state
  pitRequested: boolean;
  pitRequestManual: boolean;
  inPit: boolean;
  pitPhase: PitPhase;
  pitProgress: number;        // 0..1 during stationary stop
  pitStopTimer: number;
  pitStopDurationSec: number;
  pitStopError: boolean;
  pitStopFast: boolean;
  pitExactLane: number | null;
  pitTireSwapped: boolean;
  pitLapBase: number;         // unwrapped lap integer anchor for active pit stop
  pitBoxSplineIdx: number;
  plannedPitCompound: TireCompound;
  pitStops: number;
  pitPenaltySeconds: number;

  // Timing & Standings
  completedLaps: number;
  lapStartTime: number;
  lastLapSeconds: number;
  lastLapTime: string;
  bestLapSeconds: number;
  bestLapTimeStr: string;
  bestLapLap: number;
  cumulativeTime: number;
  hasCrossedFinish: boolean;
  finishTime: number;
  finishProgress: number;
  pos: number;
  prevPos: number;
  gapSeconds: number;
  gap: string;
  overtakesCount: number;

  // Tires, ERS & Style
  tireHealthFloat: number;
  tireHealth: number;
  tireCompound: TireCompound;
  tireTempC: number;
  currentStyle: DrivingStyleMode;
  ersBattery: number;
  ersBoostTimer: number;
  ersBoostActive: boolean;
  statusTag?: string;
  statusTagTimer: number;
  lowTireWarned: boolean;
  overheatWarned: boolean;

  // Reliability & DNF
  dnf: boolean;
  dnfReason?: LiveRaceCar['dnfReason'];
  dnfDetail?: string;
  willFailEngineLap?: number;
  engineFailLapFrac?: number;
  aggressiveRainLaps: number;
  dnfOrder: number;
}

export interface PhysicsFrameSnapshot {
  cars: PhysicsCarState[];
  alpha: number; // 0..1 interpolation factor between prev and curr fixed step
  simTimeSec: number;
  leaderLap: number;
  leaderLapFrac: number;
  totalLaps: number;
  refLapSec: number;
  isParkedOnGrid: boolean;
}

export interface PlayerDnfAlertPayload {
  car: LiveRaceCar;
  positionBeforeDnf: number;
  dnfType: 'engine' | 'skid_solo' | 'skid_collision' | 'overtake_collision';
  badgeLabel: string;
  title: string;
  description: string;
  otherDriverName?: string;
}

export interface RaceRadioAlert {
  text: string;
  variant: 'info' | 'warning' | 'box' | 'sc';
  sound?: 'info' | 'warning' | 'sc' | 'yellow' | 'pit';
}

export interface ContinuousRaceWorld {
  track: Track;
  trackData: BuiltTrackData;
  category: MotorsportCategory;
  raceMode: RaceMode;
  totalLaps: number;
  baseLapSec: number;
  refLapSec: number;
  trackSpeedScale: number;
  baseStraightSpeed: number;
  baseWearUnit: number;
  chassiWearMult: number;
  pitDeptTimeBonusSec: number;
  pitDeptErrorMult: number;
  weatherSchedule: WeatherCondition[];
  currentWeather: WeatherCondition;
  flagState: TrackFlagState;
  scLapsRemaining: number;
  proModeHadFlagThisRace: boolean;
  simTimeSec: number;
  leaderCompletedLaps: number;
  leaderCrossedFinish: boolean;
  leaderFinishSimTime: number;
  raceFinished: boolean;
  dnfCounter: number;
  cars: PhysicsCarState[];
  allRaceEvents: RaceEvent[];
  overtakeLogCooldownSec: number;
}

export interface PlayerLiveControlsInput {
  drivingStyle1: DrivingStyleMode;
  drivingStyle2: DrivingStyleMode;
  nextPitTire1: TireCompound;
  nextPitTire2: TireCompound;
  forcePit1: boolean;
  forcePit2: boolean;
  clearForcePit1: () => void;
  clearForcePit2: () => void;
  autoPitEnabled: boolean;
  autoPitMode: 'conservador' | 'arriscado';
  ersAutoMode: boolean;
  ersBoostArmed1: boolean;
  ersBoostArmed2: boolean;
  clearErsBoostArmed1: () => void;
  clearErsBoostArmed2: () => void;
  isTeamCareerMode: boolean;
}

export interface FixedStepOutput {
  newEvents: RaceEvent[];
  radioAlerts: RaceRadioAlert[];
  playerDnfs: PlayerDnfAlertPayload[];
  weatherChangedTo?: WeatherCondition;
  flagChangedTo?: { flag: TrackFlagState; scLapsRemaining: number };
  orderChanged: boolean;
  leaderLapChanged: boolean;
  raceJustFinished: boolean;
}

// ============================================================================
// NON-LINEAR ATTRIBUTE CURVE (Matches App.tsx >92 bonus & <80 vulnerability)
// ============================================================================
export function getStatEffectiveBonus(val: number): number {
  if (val > 92) {
    return (val - 92) * 0.45;
  }
  if (val < 80) {
    return -(80 - val) * 0.35;
  }
  return 0;
}

export function getEffectiveWeightedStat(val: number): number {
  return val + getStatEffectiveBonus(val);
}

export function getTireTempThresholds(strategyStat = 85): { cold: number; hot: number } {
  const cold =
    strategyStat >= 85
      ? Math.round(80 - (strategyStat - 85) * 0.35)
      : strategyStat < 80
      ? 82
      : 80;
  const hot =
    strategyStat >= 85
      ? Math.round(108 + (strategyStat - 85) * 0.35)
      : strategyStat < 80
      ? 106
      : 108;
  return { cold, hot };
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function formatLapTimeSec(totalSec: number): string {
  const safe = Math.max(10, totalSec);
  const mins = Math.floor(safe / 60);
  const secs = (safe % 60).toFixed(3).padStart(6, '0');
  return mins > 0 ? `${mins}:${secs}` : `${secs}s`;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function getSplineTForProgress(finishLineT: number, totalProgress: number): number {
  const frac = ((totalProgress % 1) + 1) % 1;
  return (((finishLineT + frac) % 1) + 1) % 1;
}

function resolveTeamBoxSampleIdx(trackData: BuiltTrackData, teamId: string, driverName: string): number {
  if (trackData.pitBoxes.length === 0) {
    return (trackData.pitStartIdx + 36) % NUM_SPLINE_SAMPLES;
  }
  const found =
    trackData.pitBoxes.find((b) => b.teamId === teamId) ||
    trackData.pitBoxes[hashStr(teamId || driverName) % trackData.pitBoxes.length];
  return found.sampleIdx;
}

// ============================================================================
// INITIALIZE CONTINUOUS PHYSICS WORLD ON THE 20-CAR STARTING GRID
// ============================================================================
export function createContinuousRaceWorld(params: {
  initialGrid: LiveRaceCar[];
  track: Track;
  trackData: BuiltTrackData;
  category: MotorsportCategory;
  raceMode: RaceMode;
  totalLaps: number;
  baseLapSec: number;
  weatherSchedule: WeatherCondition[];
  chassiWearMult: number;
  pitDeptTimeBonusSec: number;
  pitDeptErrorMult: number;
  initialTempC: number;
}): ContinuousRaceWorld {
  const {
    initialGrid,
    track,
    trackData,
    category,
    raceMode,
    totalLaps,
    baseLapSec,
    weatherSchedule,
    chassiWearMult,
    pitDeptTimeBonusSec,
    pitDeptErrorMult,
    initialTempC,
  } = params;

  const catRules = CATEGORY_RULES[category];
  const refLapSec =
    initialGrid.find((c) => typeof c.referenceLapSeconds === 'number' && c.referenceLapSeconds > 15)
      ?.referenceLapSeconds || baseLapSec + 1.2;

  // Calibrate world speed scale so idealSpeed(t) * trackSpeedScale yields 1 lap = baseLapSec
  const baseSplineUnits = Math.max(1, trackData.baseSplineLapUnits || trackData.totalTrackLength / 252);
  const trackSpeedScale = baseSplineUnits / Math.max(25, baseLapSec);
  const baseStraightSpeed = 285 * trackSpeedScale;

  const baseWearUnit = !catRules.hasPitStops
    ? 48 / Math.max(5, totalLaps)
    : 100 / Math.max(5.5, totalLaps * 0.72);

  const initialWeather = weatherSchedule[0] || track.weather;

  const cars: PhysicsCarState[] = initialGrid.map((c, idx) => {
    const gridIdx = clamp((c.startGridPos || idx + 1) - 1, 0, 19);
    const gridBackDist = trackData.gridLeadDist + gridIdx * trackData.gridStepDist;
    const initProgress = -(gridBackDist / Math.max(1, trackData.totalTrackLength));
    const gridSlotLane = gridIdx % 2 === 0 ? -trackData.gridLatOffset : trackData.gridLatOffset;
    const seed = hashStr(`${c.driverName}:${track.id}:1`);

    // Combat influences reaction time off the line (higher combat = sharper getaway)
    const effCombat = getEffectiveWeightedStat(c.combatStat);
    const baseDelay = clamp(0.24 - (effCombat - 75) * 0.0055, 0.03, 0.34);
    const launchDelay = Math.max(0.02, baseDelay + (Math.random() - 0.5) * 0.12);

    const pitBoxSplineIdx = resolveTeamBoxSampleIdx(trackData, c.teamId, c.driverName);

    return {
      driverName: c.driverName,
      teamId: c.teamId,
      isPlayer: c.isPlayer,
      playerCarSlot: c.playerCarSlot,
      startGridPos: c.startGridPos || idx + 1,
      helmetColor: c.helmetColor,
      helmetSecondaryColor: c.helmetSecondaryColor,

      speedStat: c.speedStat,
      techniqueStat: c.techniqueStat,
      combatStat: c.combatStat,
      focusStat: c.focusStat,
      strategyStat: c.strategyStat,
      carPerf: c.carPerf,

      totalProgress: initProgress,
      prevTotalProgress: initProgress,
      currentSpeed: 0,
      potentialSpeed: baseStraightSpeed,
      laneOffset: gridSlotLane,
      prevLaneOffset: gridSlotLane,
      targetLane: gridSlotLane,
      laneVel: 0,
      trafficState: 'RACING',
      braking: 0,

      overtakeTargetName: null,
      overtakeSide: 1,
      overtakeTimer: 0,
      overtakeCharge: 0,
      inSlipstream: false,
      mistakeTimer: 0,
      mistakeWobbleSide: seed % 2 === 0 ? 1 : -1,
      launchDelay,
      rhythmSeed: seed,
      rhythmPhase1: ((seed % 360) * Math.PI) / 180,
      rhythmPhase2: (((seed >> 7) % 360) * Math.PI) / 180,

      pitRequested: false,
      pitRequestManual: false,
      inPit: false,
      pitPhase: 'none',
      pitProgress: 0,
      pitStopTimer: 0,
      pitStopDurationSec: 3.0,
      pitStopError: false,
      pitStopFast: false,
      pitExactLane: null,
      pitTireSwapped: false,
      pitLapBase: 1,
      pitBoxSplineIdx,
      plannedPitCompound: c.tireCompound,
      pitStops: 0,
      pitPenaltySeconds: 0,

      completedLaps: 0,
      lapStartTime: 0,
      lastLapSeconds: 0,
      lastLapTime: c.lastLapTime,
      bestLapSeconds: 9999,
      bestLapTimeStr: '--',
      bestLapLap: 1,
      cumulativeTime: 0,
      hasCrossedFinish: false,
      finishTime: 0,
      finishProgress: 0,
      pos: idx + 1,
      prevPos: idx + 1,
      gapSeconds: idx * 0.4,
      gap: idx === 0 ? 'LÍDER' : `+${(idx * 0.4).toFixed(1)}s`,
      overtakesCount: 0,

      tireHealthFloat: 100,
      tireHealth: 100,
      tireCompound: c.tireCompound,
      tireTempC: c.tireTempC ?? initialTempC,
      currentStyle: c.currentStyle || 'equilibrado',
      ersBattery: 100,
      ersBoostTimer: 0,
      ersBoostActive: false,
      statusTag: undefined,
      statusTagTimer: 0,
      lowTireWarned: false,
      overheatWarned: false,

      dnf: false,
      dnfReason: undefined,
      dnfDetail: undefined,
      willFailEngineLap: c.willFailEngineLap,
      engineFailLapFrac: c.willFailEngineLap ? 0.18 + Math.random() * 0.65 : undefined,
      aggressiveRainLaps: 0,
      dnfOrder: 0,
    };
  });

  return {
    track,
    trackData,
    category,
    raceMode,
    totalLaps,
    baseLapSec,
    refLapSec,
    trackSpeedScale,
    baseStraightSpeed,
    baseWearUnit,
    chassiWearMult,
    pitDeptTimeBonusSec,
    pitDeptErrorMult,
    weatherSchedule,
    currentWeather: initialWeather,
    flagState: 'green',
    scLapsRemaining: 0,
    proModeHadFlagThisRace: false,
    simTimeSec: 0,
    leaderCompletedLaps: 0,
    leaderCrossedFinish: false,
    leaderFinishSimTime: 0,
    raceFinished: false,
    dnfCounter: 0,
    cars,
    allRaceEvents: [],
    overtakeLogCooldownSec: 0,
  };
}

// ============================================================================
// HELPER: CHOOSE COMPOUND & PIT STOP PARAMETERS
// ============================================================================
function chooseAiPitCompound(
  world: ContinuousRaceWorld,
  car: PhysicsCarState,
  remainingLaps: number
): TireCompound {
  const catRules = CATEGORY_RULES[world.category];
  const isLightRain = world.currentWeather === 'Chuva Leve';
  const isHeavyRain = world.currentWeather === 'Chuva Pesada' || world.currentWeather === 'Chuva';
  const hasHeavyWetCompound = catRules.allowedCompounds.includes('Chuva Pesada');

  if (isLightRain) return 'Chuva Leve';
  if (isHeavyRain) return hasHeavyWetCompound ? 'Chuva Pesada' : 'Chuva Leve';
  if (!catRules.allowedCompounds.includes('Duro')) {
    return remainingLaps <= world.totalLaps * 0.45 ? 'Macio' : 'Médio';
  }
  if (car.strategyStat >= 88) {
    return remainingLaps <= Math.max(4, world.totalLaps * 0.36)
      ? 'Macio'
      : remainingLaps >= world.totalLaps * 0.55 || world.track.tireAbrasion >= 1.08
      ? 'Duro'
      : 'Médio';
  }
  if (car.strategyStat < 80 && Math.random() < 0.25) {
    return remainingLaps <= 4 ? 'Duro' : 'Macio';
  }
  return remainingLaps <= world.totalLaps * 0.42
    ? 'Macio'
    : car.tireCompound === 'Macio'
    ? 'Duro'
    : 'Médio';
}

function schedulePitStopForCar(
  world: ContinuousRaceWorld,
  car: PhysicsCarState,
  controls: PlayerLiveControlsInput,
  remainingLaps: number,
  isManual: boolean
): void {
  const catRules = CATEGORY_RULES[world.category];
  if (!catRules.hasPitStops || car.inPit || car.dnf || car.hasCrossedFinish || remainingLaps < 1) {
    return;
  }

  const isRain =
    world.currentWeather === 'Chuva Leve' ||
    world.currentWeather === 'Chuva Pesada' ||
    world.currentWeather === 'Chuva';

  const strategyPitBonusSec = clamp((car.strategyStat - 85) * 0.045, -0.45, 0.65);

  // Calibrated stationary box duration (pit lane transit already adds ~6.5s under green, ~2.5s under SC)
  if (car.isPlayer) {
    const isCar2 = car.playerCarSlot === 2;
    const rawNext = isCar2 ? controls.nextPitTire2 : controls.nextPitTire1;
    const nextCompound: TireCompound = catRules.allowedCompounds.includes(rawNext)
      ? rawNext
      : isRain
      ? 'Chuva Leve'
      : 'Médio';

    car.plannedPitCompound = nextCompound;
    car.pitRequestManual = isManual;

    const deptBonus = world.pitDeptTimeBonusSec * 0.55;
    const stratBonus = strategyPitBonusSec * 0.65;
    const riskySuccessChance = Math.min(
      0.96,
      1 - 0.25 * world.pitDeptErrorMult + (car.strategyStat >= 90 ? 0.04 : 0)
    );

    if (!catRules.hasPitModeChoice || controls.autoPitMode === 'conservador') {
      car.pitStopDurationSec = clamp(3.8 - deptBonus - stratBonus, 2.0, 5.2);
      car.pitStopFast = false;
      car.pitStopError = false;
    } else if (Math.random() < riskySuccessChance) {
      car.pitStopDurationSec = clamp(2.5 - deptBonus - stratBonus, 1.5, 4.0);
      car.pitStopFast = true;
      car.pitStopError = false;
    } else {
      car.pitStopDurationSec = clamp(6.6 - deptBonus * 0.4 - stratBonus * 0.4, 4.6, 8.2);
      car.pitStopFast = false;
      car.pitStopError = true;
    }
  } else {
    car.plannedPitCompound = chooseAiPitCompound(world, car, remainingLaps);
    car.pitRequestManual = false;
    car.pitStopDurationSec = clamp(3.3 + Math.random() * 1.1 - strategyPitBonusSec * 0.65, 2.1, 5.2);
    car.pitStopFast = false;
    car.pitStopError = false;
  }

  car.pitRequested = true;
}

// ============================================================================
// SORT STANDINGS BY totalProgress DESCENDING (SINGLE SOURCE OF TRUTH)
// ============================================================================
function sortAndRankCars(world: ContinuousRaceWorld): boolean {
  const active: PhysicsCarState[] = [];
  const retired: PhysicsCarState[] = [];

  for (let i = 0; i < world.cars.length; i++) {
    const c = world.cars[i];
    if (c.dnf) retired.push(c);
    else active.push(c);
  }

  active.sort((a, b) => {
    if (a.hasCrossedFinish && b.hasCrossedFinish) {
      // Cars that completed more laps rank higher; on same lap, earlier finishTime ranks higher
      const lapDiff = Math.floor(b.finishProgress + 1e-4) - Math.floor(a.finishProgress + 1e-4);
      if (lapDiff !== 0) return lapDiff;
      return a.finishTime - b.finishTime;
    }
    if (a.hasCrossedFinish !== b.hasCrossedFinish) {
      return a.hasCrossedFinish ? -1 : 1;
    }
    return b.totalProgress - a.totalProgress;
  });

  // Later DNF ranks ahead of earlier DNF
  retired.sort((a, b) => b.dnfOrder - a.dnfOrder || b.totalProgress - a.totalProgress);

  const ordered = [...active, ...retired];
  const leader = active[0];
  let orderChanged = false;

  for (let i = 0; i < ordered.length; i++) {
    const c = ordered[i];
    const nextPos = i + 1;
    if (c.pos !== nextPos) {
      c.prevPos = c.pos;
      c.pos = nextPos;
      orderChanged = true;
    }

    if (c.dnf) {
      c.gap = c.dnfReason === 'Falha no Motor' ? 'OUT (MOTOR)' : 'OUT (ACIDENTE)';
      c.gapSeconds = 9999;
    } else if (i === 0 || !leader) {
      c.gapSeconds = 0;
      c.gap = 'LÍDER';
    } else if (c.hasCrossedFinish && leader.hasCrossedFinish) {
      const lapDiff = Math.floor(leader.finishProgress + 1e-4) - Math.floor(c.finishProgress + 1e-4);
      if (lapDiff >= 1) {
        c.gapSeconds = lapDiff * world.refLapSec;
        c.gap = `+${lapDiff}V`;
      } else {
        const dtSec = Math.max(0.05, c.finishTime - leader.finishTime);
        c.gapSeconds = Number(dtSec.toFixed(3));
        c.gap = `+${Math.max(0.1, dtSec).toFixed(1)}s`;
      }
    } else {
      const progDiff = Math.max(0, leader.totalProgress - c.totalProgress);
      const gapSec = progDiff * world.refLapSec;
      c.gapSeconds = Number(gapSec.toFixed(3));
      c.gap =
        progDiff >= 1.0
          ? `+${Math.floor(progDiff)}V`
          : `+${Math.max(0.1, gapSec).toFixed(1)}s`;
    }
  }

  world.cars = ordered;
  return orderChanged;
}

// ============================================================================
// CORE FIXED-TIMESTEP PHYSICS STEP (EXACTLY FIXED_DT SIMULATED SECONDS)
// ============================================================================
export function stepContinuousRacePhysics(
  world: ContinuousRaceWorld,
  controls: PlayerLiveControlsInput
): FixedStepOutput {
  const dt = FIXED_DT;
  const output: FixedStepOutput = {
    newEvents: [],
    radioAlerts: [],
    playerDnfs: [],
    orderChanged: false,
    leaderLapChanged: false,
    raceJustFinished: false,
  };

  if (world.raceFinished) return output;

  const td = world.trackData;
  const catRules = CATEGORY_RULES[world.category];
  const isProMode = world.raceMode === 'profissional';
  const isStrategicMode = world.raceMode === 'estrategico' || isProMode;
  const hasSafetyCarActive = catRules.hasSafetyCar && isProMode;

  world.simTimeSec += dt;
  if (world.overtakeLogCooldownSec > 0) {
    world.overtakeLogCooldownSec = Math.max(0, world.overtakeLogCooldownSec - dt);
  }

  const isLightRain = world.currentWeather === 'Chuva Leve';
  const isHeavyRain = world.currentWeather === 'Chuva Pesada' || world.currentWeather === 'Chuva';
  const isRain = isLightRain || isHeavyRain;
  const isCloudy = world.currentWeather === 'Nublado';
  const hasHeavyWetCompound = catRules.allowedCompounds.includes('Chuva Pesada');

  const carLen = td.carSafeLen;
  const carWid = td.carSafeWid;
  const totalLen = Math.max(1, td.totalTrackLength);
  const oneSecDist = totalLen / Math.max(20, world.baseLapSec);
  const slipstreamMaxDist = Math.max(carLen * 4.5, oneSecDist * 1.25);

  const pitEntryOffsetFromFinish = 12 / NUM_SPLINE_SAMPLES; // ~0.0111 laps before finish line
  const trackEdgeLane = td.pitSide * (td.trackHalfWidth - 4.5);
  const pitFastLane = td.pitSide * (td.trackHalfWidth + 20);
  const pitBoxLane = td.pitSide * (td.trackHalfWidth + 33);
  const pitLaneSpeed = world.baseStraightSpeed * 0.50;
  const pitBrakeDecel = world.baseStraightSpeed * 0.72;

  const effStyle1: DrivingStyleMode = catRules.allowedDrivingStyles.includes(controls.drivingStyle1)
    ? controls.drivingStyle1
    : 'equilibrado';
  const effStyle2: DrivingStyleMode = catRules.allowedDrivingStyles.includes(controls.drivingStyle2)
    ? controls.drivingStyle2
    : 'equilibrado';

  // Helper to deploy Safety Car or Yellow Flag after an incident/DNF
  const maybeTriggerSafetyCar = (fromDnf: boolean, lapNum: number) => {
    if (
      !hasSafetyCarActive ||
      world.flagState !== 'green' ||
      world.leaderCrossedFinish ||
      lapNum < 2 ||
      world.totalLaps - lapNum < 2
    ) {
      return;
    }
    if (!fromDnf && Math.random() > 0.45) return;

    world.proModeHadFlagThisRace = true;
    const triggerSc = fromDnf || Math.random() < 0.58;
    const remLaps = Math.max(1, world.totalLaps - lapNum);
    if (triggerSc) {
      world.flagState = 'sc';
      world.scLapsRemaining = world.totalLaps <= 9 ? 1 : Math.min(2, remLaps);
      output.flagChangedTo = { flag: 'sc', scLapsRemaining: world.scLapsRemaining };
      output.radioAlerts.push({
        text: '🚨 SAFETY CAR NA PISTA! Pelotão reagrupado e parada nos Boxes com ~50% menos perda de tempo!',
        variant: 'sc',
        sound: 'sc',
      });
      output.newEvents.push({
        lap: lapNum,
        description: `🚨 SAFETY CAR NA PISTA! Direção de prova acionou o Safety Car (${world.scLapsRemaining} voltas) — janela de Box favorável!`,
        type: 'incident',
        isPlayerInvolved: true,
        intensity: 'extreme',
      });
    } else {
      world.flagState = 'yellow';
      world.scLapsRemaining = 1;
      output.flagChangedTo = { flag: 'yellow', scLapsRemaining: 1 };
      output.radioAlerts.push({
        text: '⚠️ BANDEIRA AMARELA! Ultrapassagens proibidas no circuito!',
        variant: 'warning',
        sound: 'yellow',
      });
      output.newEvents.push({
        lap: lapNum,
        description: `⚠️ BANDEIRA AMARELA NO CIRCUITO! Ultrapassagens suspensas e desgaste de pneus reduzido.`,
        type: 'incident',
        isPlayerInvolved: true,
        intensity: 'intense',
      });
    }
  };

  // Build quick sorted active view (current order) for traffic/slipstream queries
  const activeCars: PhysicsCarState[] = [];
  for (let i = 0; i < world.cars.length; i++) {
    const c = world.cars[i];
    // Snapshot previous step for silky render interpolation
    c.prevTotalProgress = c.totalProgress;
    c.prevLaneOffset = c.laneOffset;
    if (!c.dnf) activeCars.push(c);
  }

  // Ensure activeCars is sorted by totalProgress desc for spatial lookups
  activeCars.sort((a, b) => b.totalProgress - a.totalProgress);

  // Build quick lookup map by driverName
  const carByName = new Map<string, PhysicsCarState>();
  for (let i = 0; i < world.cars.length; i++) {
    carByName.set(world.cars[i].driverName, world.cars[i]);
  }

  // Track which cars are currently side-by-side in an overtake to enforce strict MAX 2-WIDE
  const isAlreadyTwoWideWith = (target: PhysicsCarState, excludeName: string): boolean => {
    for (let k = 0; k < activeCars.length; k++) {
      const other = activeCars[k];
      if (other.driverName === target.driverName || other.driverName === excludeName || other.inPit) {
        continue;
      }
      const dLong = Math.abs((other.totalProgress - target.totalProgress) * totalLen);
      if (dLong < carLen * 1.55) {
        return true;
      }
    }
    return false;
  };

  const isLateralCorridorClear = (
    car: PhysicsCarState,
    candidateLane: number,
    ignoreName?: string
  ): boolean => {
    if (candidateLane < -td.maxLaneOffset + 1 || candidateLane > td.maxLaneOffset - 1) {
      return false;
    }
    for (let k = 0; k < activeCars.length; k++) {
      const other = activeCars[k];
      if (other === car || other.inPit || other.driverName === ignoreName) continue;
      const dLong = (other.totalProgress - car.totalProgress) * totalLen;
      if (dLong > -carLen * 1.45 && dLong < carLen * 2.55) {
        if (Math.abs(other.laneOffset - candidateLane) < carWid * 1.18) {
          return false;
        }
      }
    }
    return true;
  };

  // =========================================================================
  // PASS 1: PER-CAR TELEMETRY (STYLE, ERS, TIRE TEMP, WEAR, POTENTIAL SPEED)
  // =========================================================================
  for (let i = 0; i < world.cars.length; i++) {
    const car = world.cars[i];

    // Expire status tags cleanly
    if (car.statusTagTimer > 0) {
      car.statusTagTimer = Math.max(0, car.statusTagTimer - dt);
      if (car.statusTagTimer === 0 && !car.dnf && !car.inPit) {
        car.statusTag = undefined;
      }
    }

    if (car.dnf) {
      // Smoothly coast to a halt on the outer edge of the track
      car.currentSpeed = Math.max(0, car.currentSpeed - world.baseStraightSpeed * 0.9 * dt);
      car.totalProgress += (car.currentSpeed * dt) / totalLen;
      const offSide = hashStr(car.driverName) % 2 === 0 ? -1 : 1;
      car.targetLane = offSide * (td.trackHalfWidth - 3.5);
      const laneAcc = (car.targetLane - car.laneOffset) * 8.0 - car.laneVel * 5.2;
      car.laneVel += laneAcc * dt;
      car.laneOffset = clamp(car.laneOffset + car.laneVel * dt, -td.trackHalfWidth + 2, td.trackHalfWidth - 2);
      car.braking = car.currentSpeed > 15 ? 0.7 : 0;
      continue;
    }

    // Sync player live driving style & manual pit request immediately!
    if (car.isPlayer) {
      const isCar2 = car.playerCarSlot === 2;
      car.currentStyle = isCar2 ? effStyle2 : effStyle1;

      const remLaps = Math.max(0, world.totalLaps - car.completedLaps);
      const manualForce = isCar2 ? controls.forcePit2 : controls.forcePit1;
      if (manualForce && !car.pitRequested && !car.inPit && remLaps >= 1) {
        schedulePitStopForCar(world, car, controls, remLaps, true);
      } else if (!manualForce && car.pitRequestManual && car.pitRequested && !car.inPit) {
        // Player cancelled manual pit call before entering pit lane
        car.pitRequested = false;
        car.pitRequestManual = false;
      }
      // Also allow player to change planned compound right up until entering pit box
      if (car.pitRequested && !car.pitTireSwapped) {
        const rawNext = isCar2 ? controls.nextPitTire2 : controls.nextPitTire1;
        if (catRules.allowedCompounds.includes(rawNext)) {
          car.plannedPitCompound = rawNext;
        }
      }
      // Player Auto-Pit trigger dynamically as tire wears down to <= 25%
      if (
        catRules.hasPitStops &&
        !car.inPit &&
        !car.pitRequested &&
        remLaps >= 1 &&
        car.tireHealth <= 25
      ) {
        if (controls.autoPitEnabled) {
          schedulePitStopForCar(world, car, controls, remLaps, false);
        } else if (!car.lowTireWarned) {
          car.lowTireWarned = true;
          output.radioAlerts.push({
            text: `⚠️ Rádio Box: Pneus de ${car.driverName} em ${car.tireHealth}% (Pit Automático OFF). Aperte BOX quando quiser trocar!`,
            variant: 'warning',
            sound: 'warning',
          });
        }
      }
    }

    const t = getSplineTForProgress(td.finishLineT, car.totalProgress);
    const currSample = getSampleAtT(td.samples, t);
    const lookAheadSample = getSampleAtT(td.samples, t + 0.013);
    const absCurv = Math.abs(currSample.curvature);
    const isStraightHere = absCurv <= 0.14 && currSample.idealSpeed >= 242;

    // -----------------------------------------------------------------------
    // A. CONTINUOUS ERS (F1)
    // -----------------------------------------------------------------------
    let ersPaceMult = 1.0;
    let ersWearMult = 1.0;
    if (catRules.hasErs && !car.hasCrossedFinish) {
      const strat = car.strategyStat;
      const rechargeBonus = strat >= 88 ? (strat - 85) * 0.35 : strat < 80 ? -2 : 0;

      if (car.ersBoostTimer > 0 && world.flagState === 'green' && !car.inPit) {
        car.ersBoostTimer = Math.max(0, car.ersBoostTimer - dt);
        car.ersBoostActive = car.ersBoostTimer > 0;
        const stratBoostExtra =
          strat >= 92 ? (strat - 92) * 0.0014 : strat < 80 ? -Math.min(0.005, (80 - strat) * 0.0007) : 0;
        ersPaceMult = 1.0 + 0.025 + stratBoostExtra;
        ersWearMult = 1.12;
      } else {
        car.ersBoostActive = false;
        car.ersBoostTimer = 0;

        // Continuous recharge / drain per lap scaled to dt
        let ratePerLap = 0;
        if (world.flagState !== 'green') {
          ratePerLap = 18 + rechargeBonus;
        } else if (car.currentStyle === 'conservador') {
          ratePerLap = Math.max(16, 22 + rechargeBonus);
          ersWearMult = 0.90;
        } else if (car.currentStyle === 'equilibrado') {
          ratePerLap = Math.max(5, 8 + rechargeBonus);
        } else {
          ratePerLap = -(strat >= 92 ? 3 : 5);
        }
        car.ersBattery = clamp(car.ersBattery + (ratePerLap / world.baseLapSec) * dt, 0, 100);

        // Trigger ERS boost when armed or via AUTO-ERS / smart AI
        if (world.flagState === 'green' && !car.inPit && world.simTimeSec > 2.5 && car.ersBattery >= 25) {
          let shouldFire = false;
          let wasAuto = false;
          if (car.isPlayer) {
            const isCar2 = car.playerCarSlot === 2;
            const armed = isCar2 ? controls.ersBoostArmed2 : controls.ersBoostArmed1;
            if (armed) {
              shouldFire = true;
              if (isCar2) controls.clearErsBoostArmed2();
              else controls.clearErsBoostArmed1();
            } else if (controls.ersAutoMode) {
              const coldThresh = getTireTempThresholds(strat).cold;
              const carAhead = activeCars.find((x) => x.pos === car.pos - 1);
              const carBehind = activeCars.find((x) => x.pos === car.pos + 1);
              const gapAhead = carAhead
                ? Math.max(0, (carAhead.totalProgress - car.totalProgress) * world.refLapSec)
                : 99;
              const gapBehind = carBehind
                ? Math.max(0, (car.totalProgress - carBehind.totalProgress) * world.refLapSec)
                : 99;
              const isCold = catRules.hasTireTemp && car.tireTempC < coldThresh;
              const isFinalSprint = car.completedLaps >= world.totalLaps - 2;
              if (
                (isStraightHere && (gapAhead <= 1.2 || gapBehind <= 0.85)) ||
                isCold ||
                (isFinalSprint && isStraightHere)
              ) {
                shouldFire = true;
                wasAuto = true;
              }
            }
          } else if (isProMode && car.tireHealth >= 30) {
            const remLaps = world.totalLaps - car.completedLaps;
            const carAhead = activeCars.find((x) => x.pos === car.pos - 1);
            const gapAhead = carAhead
              ? Math.max(0, (carAhead.totalProgress - car.totalProgress) * world.refLapSec)
              : 99;
            if (
              isStraightHere &&
              ((gapAhead <= 0.9 && car.ersBattery >= 55 && Math.random() < 0.04) ||
                (remLaps <= 2 && car.ersBattery >= 35 && Math.random() < 0.08))
            ) {
              shouldFire = true;
            }
          }

          if (shouldFire) {
            car.ersBattery = Math.max(0, car.ersBattery - 25);
            car.ersBoostTimer = world.baseLapSec * 0.72;
            car.ersBoostActive = true;
            if (!car.statusTag) {
              car.statusTag = '⚡ ERS MAX';
              car.statusTagTimer = 4.0;
            }
            if (car.isPlayer && wasAuto) {
              output.radioAlerts.push({
                text: `⚡ AUTO-ERS ativado em ${car.driverName}! Potência máxima (-25% bat) para ataque/defesa.`,
                variant: 'info',
              });
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // B. CONTINUOUS TIRE TEMPERATURE (F2 & F1 — Strategy widens ideal window)
    // -----------------------------------------------------------------------
    let tempCornerMult = 1.0;
    let tempWearMult = 1.0;
    if (catRules.hasTireTemp && !car.hasCrossedFinish) {
      const { cold: coldThresh, hot: hotThresh } = getTireTempThresholds(car.strategyStat);
      let targetTemp = 92;
      if (car.inPit) {
        targetTemp = 72;
      } else if (world.flagState === 'sc') {
        targetTemp = 68;
      } else if (world.flagState === 'yellow') {
        targetTemp = 76;
      } else {
        targetTemp =
          car.currentStyle === 'agressivo' ? 114 : car.currentStyle === 'conservador' ? 77 : 93;
        if (car.ersBoostActive) targetTemp += 8;
        if (isHeavyRain) targetTemp -= 13;
        else if (isLightRain) targetTemp -= 8;
      }

      const prevTemp = car.tireTempC;
      const tempRate = dt / Math.max(8, world.baseLapSec * 0.42);
      car.tireTempC = clamp(car.tireTempC + (targetTemp - car.tireTempC) * tempRate, 62, 124);

      if (car.tireTempC < coldThresh) {
        tempCornerMult = 0.988;
      } else if (car.tireTempC <= hotThresh) {
        tempCornerMult = 1.004;
        car.overheatWarned = false;
      } else {
        tempCornerMult = 0.990;
        tempWearMult = 1.24;
        if (car.isPlayer && !car.overheatWarned && prevTemp <= hotThresh && car.tireTempC > hotThresh) {
          car.overheatWarned = true;
          output.radioAlerts.push({
            text: `🌡️ Rádio Engenheiro: Pneus de ${car.driverName} superaquecendo (${Math.round(car.tireTempC)}°C)! Mude o Ritmo para Equilibrado ou Seguro.`,
            variant: 'warning',
            sound: 'warning',
          });
        }
      }
    }

    // -----------------------------------------------------------------------
    // C. CONTINUOUS TIRE WEAR PER SECOND (Scaled by Strategy)
    // -----------------------------------------------------------------------
    if (!car.inPit && !car.hasCrossedFinish && world.simTimeSec > 1.0) {
      const wearStyleMult =
        car.currentStyle === 'agressivo' ? 1.26 : car.currentStyle === 'conservador' ? 0.78 : 1.0;

      let compoundWearMult = 1.0;
      if (!catRules.hasPitStops) {
        compoundWearMult =
          car.tireCompound === 'Chuva Leve'
            ? isRain
              ? 0.96
              : 1.38
            : !isRain
            ? 0.96
            : 1.35;
      } else if (car.tireCompound === 'Macio') {
        compoundWearMult = isStrategicMode ? 1.38 : 1.28;
      } else if (car.tireCompound === 'Médio') {
        compoundWearMult = isStrategicMode ? 0.98 : 0.94;
      } else if (car.tireCompound === 'Duro') {
        compoundWearMult = isStrategicMode ? 0.72 : 0.70;
      } else if (car.tireCompound === 'Chuva Leve') {
        compoundWearMult = isLightRain
          ? 0.96
          : isHeavyRain
          ? hasHeavyWetCompound
            ? 1.22
            : 1.0
          : 1.75;
      } else if (car.tireCompound === 'Chuva Pesada') {
        compoundWearMult = isHeavyRain ? 0.94 : isLightRain ? 1.24 : 1.95;
      }

      if (!isRain && catRules.hasPitStops) {
        if (world.track.tireAbrasion >= 1.08) {
          if (car.tireCompound === 'Macio') compoundWearMult *= 1.14;
          if (car.tireCompound === 'Duro') compoundWearMult *= 0.88;
        } else if (world.track.tireAbrasion <= 0.98) {
          if (car.tireCompound === 'Macio') compoundWearMult *= 0.88;
          if (car.tireCompound === 'Duro') compoundWearMult *= 1.06;
        }
      }

      const flagWearMult =
        world.flagState === 'sc' ? 0.50 : world.flagState === 'yellow' ? 0.70 : 1.0;
      const chassiMult = car.isPlayer ? world.chassiWearMult : 1.0;
      const strategyWearMult = getStrategyWearMultiplier(car.strategyStat);

      const wearPerLap =
        world.baseWearUnit *
        world.track.tireAbrasion *
        wearStyleMult *
        compoundWearMult *
        flagWearMult *
        ersWearMult *
        tempWearMult *
        chassiMult *
        strategyWearMult;

      const minFloor = !catRules.hasPitStops ? 42 : 5;
      car.tireHealthFloat = Math.max(minFloor, car.tireHealthFloat - (wearPerLap / world.baseLapSec) * dt);
      car.tireHealth = Math.round(car.tireHealthFloat);
    }

    // -----------------------------------------------------------------------
    // D. CONTINUOUS FOCUS MISTAKES & ENGINE FAILURE CHECK
    // -----------------------------------------------------------------------
    if (car.mistakeTimer > 0) {
      car.mistakeTimer = Math.max(0, car.mistakeTimer - dt);
    }

    // Scheduled engine failure (1% per car in Strategic/Pro mode)
    const curLapNum = car.completedLaps + 1;
    const curLapFrac = ((car.totalProgress % 1) + 1) % 1;
    if (
      isStrategicMode &&
      !car.inPit &&
      !car.hasCrossedFinish &&
      car.willFailEngineLap &&
      curLapNum === car.willFailEngineLap &&
      curLapFrac >= (car.engineFailLapFrac ?? 0.4)
    ) {
      const posBefore = car.pos;
      world.dnfCounter += 1;
      car.dnf = true;
      car.dnfOrder = world.dnfCounter;
      car.trafficState = 'DNF';
      car.dnfReason = 'Falha no Motor';
      car.dnfDetail = `O motor de ${car.driverName} estourou na volta ${curLapNum} causando abandono imediato.`;
      car.statusTag = '🔥 MOTOR (DNF)';
      car.lastLapTime = 'ABANDONO';
      output.newEvents.push({
        lap: curLapNum,
        description: `🔥 FALHA NO MOTOR! O motor de ${car.driverName} estourou na volta ${curLapNum} — abandono imediato!`,
        type: 'incident',
        isPlayerInvolved: car.isPlayer,
        intensity: 'extreme',
      });
      if (car.isPlayer) {
        output.playerDnfs.push({
          car: buildSingleLiveCar(car, world.refLapSec),
          positionBeforeDnf: posBefore,
          dnfType: 'engine',
          badgeLabel: 'FALHA MECÂNICA · MOTOR',
          title: 'FALHA NO MOTOR',
          description: `O motor de ${car.driverName} estourou na volta ${curLapNum} enquanto ocupava a P${posBefore}. Sem potência para retornar aos boxes, o carro precisou abandonar a prova imediatamente.`,
        });
      }
      maybeTriggerSafetyCar(true, curLapNum);
      continue;
    }

    // Focus mistake / skid probability (continuous rate per simulated second, zero 88-89 saturation)
    if (
      !car.inPit &&
      !car.hasCrossedFinish &&
      car.mistakeTimer <= 0 &&
      world.flagState === 'green' &&
      world.simTimeSec > 6.0
    ) {
      const carFocus = car.focusStat;
      const isDryComp =
        car.tireCompound === 'Macio' || car.tireCompound === 'Médio' || car.tireCompound === 'Duro';
      const isWetComp = car.tireCompound === 'Chuva Leve' || car.tireCompound === 'Chuva Pesada';
      const isSlickInRain = isRain && isDryComp;
      const isWetInDry = !isRain && isWetComp;

      const focusBasePerLap =
        carFocus >= 92
          ? Math.max(0.0006, (99.5 - carFocus) * 0.0012)
          : carFocus >= 80
          ? (99 - carFocus) * 0.0026
          : (99 - carFocus) * 0.0034 + Math.min(0.045, (80 - carFocus) * 0.0024);

      let mistakePerLap =
        focusBasePerLap *
        (car.currentStyle === 'agressivo' ? 1.65 : car.currentStyle === 'conservador' ? 0.35 : 1.0) *
        (isRain ? 1.55 : 1.0);

      if (isSlickInRain) mistakePerLap += isHeavyRain ? 0.14 : 0.08;
      else if (isWetInDry) mistakePerLap += 0.025;
      if (car.tireHealth < 30) mistakePerLap *= 1.4;

      // Higher chance when cornering or braking
      const cornerRiskMult = absCurv > 0.22 ? 1.55 : 0.55;
      const stepProb = (mistakePerLap * cornerRiskMult * dt) / Math.max(25, world.baseLapSec);

      if (Math.random() < stepProb) {
        // Determine if severe crash DNF (only under extreme conditions: wrong tire/rain/aggressive + low focus)
        const severeCrashChance = isStrategicMode
          ? (isSlickInRain ? 0.16 : isRain && car.currentStyle === 'agressivo' ? 0.09 : 0.025) *
            clamp((102 - carFocus) / 22, 0.12, 1.35)
          : 0;

        if (severeCrashChance > 0 && Math.random() < severeCrashChance && curLapNum >= 2) {
          const posBefore = car.pos;
          world.dnfCounter += 1;
          car.dnf = true;
          car.dnfOrder = world.dnfCounter;
          car.trafficState = 'DNF';
          car.dnfReason = 'Acidente (Derrapagem)';
          const causeText = isSlickInRain
            ? `pneu seco (${car.tireCompound}) na chuva`
            : isRain && car.currentStyle === 'agressivo'
            ? 'ritmo Agressivo na chuva'
            : 'perda de controle no limite';
          car.dnfDetail = `${car.driverName} derrapou forte (${causeText}) na volta ${curLapNum} e bateu na barreira.`;
          car.statusTag = '💥 ACIDENTE (DNF)';
          car.lastLapTime = 'ABANDONO';
          output.newEvents.push({
            lap: curLapNum,
            description: `💥 ACIDENTE NA PISTA! ${car.driverName} derrapou (${causeText}) na volta ${curLapNum} e abandonou a corrida!`,
            type: 'incident',
            isPlayerInvolved: car.isPlayer,
            intensity: 'extreme',
          });
          if (car.isPlayer) {
            output.playerDnfs.push({
              car: buildSingleLiveCar(car, world.refLapSec),
              positionBeforeDnf: posBefore,
              dnfType: 'skid_solo',
              badgeLabel: 'ACIDENTE · DERRAPAGEM',
              title: 'BATEU NA BARREIRA',
              description: `${car.driverName} perdeu a traseira (${causeText}) na volta ${curLapNum} enquanto ocupava a P${posBefore} e precisou abandonar a prova.`,
            });
          }
          maybeTriggerSafetyCar(true, curLapNum);
          continue;
        } else {
          // Temporary 1.3s - 2.3s mistake/lockup speed loss
          car.mistakeTimer = 1.3 + Math.random() * 1.0;
          car.mistakeWobbleSide = Math.random() < 0.5 ? -1 : 1;
          car.statusTag = isRain ? '🌀 DERRAPOU!' : '⚠️ TRAVOU!';
          car.statusTagTimer = 3.2;
          if (car.isPlayer || car.pos <= 5) {
            output.newEvents.push({
              lap: curLapNum,
              description: isRain
                ? `🌀 ESCAPADA NA CHUVA! ${car.driverName} perdeu tração na curva e cedeu ritmo por alguns segundos!`
                : `⚠️ TRAVADA DE RODAS! ${car.driverName} errou o ponto de frenagem e perdeu embalo!`,
              type: 'incident',
              isPlayerInvolved: car.isPlayer,
              intensity: 'mild',
            });
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // E. DYNAMIC POTENTIAL SPEED BY TRACK SEGMENT (INTEGRATED WITH 5 STATS)
    // -----------------------------------------------------------------------
    const baseSegmentSpeed = currSample.idealSpeed * world.trackSpeedScale;

    if (car.hasCrossedFinish) {
      car.potentialSpeed = baseSegmentSpeed * 0.62;
      car.inSlipstream = false;
      continue;
    }

    // Smooth blend between Straight (0) and Corner (1)
    const cornerBlend = clamp((absCurv - 0.08) / 0.36, 0, 1);
    const straightBlend = 1 - cornerBlend;

    const effSpeed = getEffectiveWeightedStat(car.speedStat);
    const effTech = getEffectiveWeightedStat(car.techniqueStat);
    const effFocus = getEffectiveWeightedStat(car.focusStat);

    // 1) Straight factor: Speed + CarPerf + Style + ERS + Slipstream
    const speedDeltaMult = (effSpeed - 85) * 0.00145; // ±~2.5% from Speed (non-linear >92 & <80)
    const lowSpeedStraightPen =
      car.speedStat < 80 && world.track.straightWeight >= 0.40
        ? -Math.min(0.009, (80 - car.speedStat) * world.track.straightWeight * 0.0007)
        : 0;
    const carPerfStraightMult = (car.carPerf - 85) * 0.00135;

    // 2) Corner factor: Technique + Focus (25%) + CarPerf + Tire Grip + Rain
    const techDeltaMult = (effTech - 85) * 0.00155;
    const focusCornerMult = (effFocus - 85) * 0.00045;
    const carPerfCornerMult = (car.carPerf - 85) * 0.00095;
    const tightTechBonus =
      car.techniqueStat > 92 && absCurv > 0.28 ? (car.techniqueStat - 92) * 0.00065 : 0;

    // Driving style pace effect
    const styleMult =
      car.currentStyle === 'agressivo' ? 0.0085 : car.currentStyle === 'conservador' ? -0.0072 : 0;

    // Compound & Weather Grip Multiplier
    let compoundPaceMult = 0;
    let rainSpeedMult = 1.0;

    if (isLightRain) {
      rainSpeedMult = 0.962;
      if (car.tireCompound === 'Chuva Leve') compoundPaceMult = 0.006;
      else if (car.tireCompound === 'Chuva Pesada') compoundPaceMult = -0.018;
      else compoundPaceMult = isStrategicMode ? -0.058 : -0.042; // Slicks in light rain!
    } else if (isHeavyRain) {
      rainSpeedMult = 0.935;
      if (
        car.tireCompound === 'Chuva Pesada' ||
        (!hasHeavyWetCompound && car.tireCompound === 'Chuva Leve')
      ) {
        compoundPaceMult = 0.008;
      } else if (car.tireCompound === 'Chuva Leve') {
        compoundPaceMult = -0.028;
      } else {
        compoundPaceMult = isStrategicMode ? -0.088 : -0.064; // Slicks in heavy rain!
      }
    } else {
      if (isCloudy) rainSpeedMult = 0.996;
      if (car.tireCompound === 'Macio') {
        compoundPaceMult =
          world.track.tireAbrasion <= 0.98 ? 0.0125 : world.track.tireAbrasion >= 1.08 ? 0.0095 : 0.011;
      } else if (car.tireCompound === 'Médio') {
        compoundPaceMult = 0.003;
      } else if (car.tireCompound === 'Duro') {
        compoundPaceMult =
          world.track.tireAbrasion >= 1.08 ? -0.0032 : world.track.tireAbrasion <= 0.98 ? -0.0052 : -0.0042;
      } else {
        // Wet tire on dry track overheats and loses pace
        compoundPaceMult = isStrategicMode ? -0.048 : -0.032;
      }
    }

    // Wet Technique mastery (>92 extra wet grip, <80 sharper rain loss)
    const wetTechMult = isRain
      ? (effTech - 85) * 0.0012 +
        (car.techniqueStat > 92 ? (car.techniqueStat - 92) * 0.0014 : 0) -
        (car.techniqueStat < 80 ? Math.min(0.028, (80 - car.techniqueStat) * 0.0015) : 0)
      : 0;

    // Tire wear grip drop (cliff below 40%)
    const wearLossMult =
      car.tireHealthFloat < 40
        ? -((40 - car.tireHealthFloat) * (world.track.tireAbrasion >= 1.08 ? 0.0020 : 0.0014))
        : -((100 - car.tireHealthFloat) * 0.00018);

    // Focus natural rhythm oscillation (tiny, smooth, near zero at Focus 99)
    const focusNoiseAmp = Math.max(0.0012, (101 - car.focusStat) * 0.00018);
    const wave =
      Math.sin(car.totalProgress * Math.PI * 2 + car.rhythmPhase1) * 0.65 +
      Math.sin(car.totalProgress * Math.PI * 4 + car.rhythmPhase2) * 0.35;
    const focusRhythmMult = wave * focusNoiseAmp;

    // Slipstream / DRS check on straights under green flag
    let slipstreamMult = 1.0;
    car.inSlipstream = false;
    if (world.flagState === 'green' && !car.inPit && isStraightHere && world.simTimeSec > 2.5) {
      let bestSlipDist = Infinity;
      for (let j = 0; j < activeCars.length; j++) {
        const other = activeCars[j];
        if (other === car || other.inPit) continue;
        const dLong = (other.totalProgress - car.totalProgress) * totalLen;
        if (dLong > carLen * 1.15 && dLong < slipstreamMaxDist) {
          const dLat = Math.abs(other.laneOffset - car.laneOffset);
          if (dLat < carWid * 1.85 && dLong < bestSlipDist) {
            bestSlipDist = dLong;
          }
        }
      }
      if (bestSlipDist < slipstreamMaxDist) {
        car.inSlipstream = true;
        const prox = 1 - bestSlipDist / slipstreamMaxDist; // 0 far -> 1 close
        const eliteDrsScale =
          car.speedStat > 92
            ? 1 + (car.speedStat - 92) * 0.032
            : car.speedStat < 80
            ? Math.max(0.76, 1 - (80 - car.speedStat) * 0.015)
            : 1.0;
        const drsBoost = (0.017 + prox * 0.015) * (0.75 + world.track.straightWeight * 0.5) * eliteDrsScale;
        slipstreamMult = 1.0 + drsBoost;
      }
    }

    // Combine Straight + Corner + Global multipliers
    const straightMult = 1.0 + speedDeltaMult + lowSpeedStraightPen + carPerfStraightMult;
    const cornerMult =
      (1.0 + techDeltaMult + focusCornerMult + carPerfCornerMult + tightTechBonus + wetTechMult) *
      tempCornerMult;
    const segmentTraitMult = straightBlend * straightMult + cornerBlend * cornerMult;

    // Compound & wear affect corners ~1.25x more strongly than straights
    const tireGripFactor = 1.0 + (compoundPaceMult + wearLossMult) * (0.72 + cornerBlend * 0.55);

    let paceMult =
      segmentTraitMult *
      tireGripFactor *
      rainSpeedMult *
      (1.0 + styleMult + focusRhythmMult) *
      (straightBlend * ersPaceMult + cornerBlend * (1.0 + (ersPaceMult - 1.0) * 0.4)) *
      (straightBlend * slipstreamMult + cornerBlend);

    // Mistake / lockup temporary speed drop (~18%)
    if (car.mistakeTimer > 0) {
      paceMult *= 0.82;
    }

    // Clamp paceMult so lap records never break baseLapSec * 0.82
    paceMult = clamp(paceMult, 0.72, 1.16);

    let desiredFreeSpeed = baseSegmentSpeed * paceMult;

    // Safety Car / Yellow Flag speed cap
    if (world.flagState === 'sc') {
      const scCruiseSpeed = baseSegmentSpeed * 0.58;
      // If behind another car with large gap, allow smooth catch-up at 0.78x so pack groups naturally
      const leaderCar = activeCars[0];
      const gapToLeaderDist = leaderCar
        ? (leaderCar.totalProgress - car.totalProgress) * totalLen
        : 0;
      const targetPackDist = (car.pos - 1) * (carLen * 2.15);
      if (car.pos > 1 && gapToLeaderDist > targetPackDist + carLen * 1.4) {
        desiredFreeSpeed = Math.min(desiredFreeSpeed, baseSegmentSpeed * 0.78);
      } else {
        desiredFreeSpeed = Math.min(desiredFreeSpeed, scCruiseSpeed);
      }
    } else if (world.flagState === 'yellow') {
      desiredFreeSpeed = Math.min(desiredFreeSpeed, baseSegmentSpeed * 0.90);
    }

    car.potentialSpeed = desiredFreeSpeed;
  }

  // =========================================================================
  // PASS 2: PIT LANE, ORGANIC FOLLOWING / OVERTAKING & SMOOTH SPEED/LANE STEP
  // =========================================================================
  for (let i = 0; i < activeCars.length; i++) {
    const car = activeCars[i];
    const t = getSplineTForProgress(td.finishLineT, car.totalProgress);
    const currSample = getSampleAtT(td.samples, t);
    const lookAheadSample = getSampleAtT(td.samples, t + 0.011);
    const absCurv = Math.abs(currSample.curvature);
    const isStraightHere = absCurv <= 0.14 && currSample.idealSpeed >= 242;
    const isCornerExit = absCurv <= 0.24 && lookAheadSample.idealSpeed >= currSample.idealSpeed - 4;
    const isHardBrakingAhead = currSample.idealSpeed - lookAheadSample.idealSpeed > 12;

    // Check Pit Entry Trigger right before Start/Finish line
    if (car.pitRequested && !car.inPit && !car.hasCrossedFinish) {
      const nextLapInt = Math.floor(car.totalProgress) + 1;
      const pitMouthProg = nextLapInt - pitEntryOffsetFromFinish;
      const distToPitMouth = pitMouthProg - car.totalProgress;

      if (distToPitMouth <= 0.003 && distToPitMouth > -0.025 && nextLapInt < world.totalLaps) {
        // Enter pit lane!
        car.inPit = true;
        car.pitRequested = false;
        car.pitRequestManual = false;
        car.trafficState = 'IN_PIT';
        car.pitPhase = 'entering';
        car.pitProgress = 0;
        car.pitStopTimer = 0;
        car.pitTireSwapped = false;
        car.pitLapBase = nextLapInt;
        car.pitStops += 1;
        car.overtakeTargetName = null;
        car.inSlipstream = false;
        if (car.isPlayer) {
          if (car.playerCarSlot === 2) controls.clearForcePit2();
          else controls.clearForcePit1();
        }
      }
    }

    // -----------------------------------------------------------------------
    // A. IN_PIT PHYSICS (Smooth decel -> Team Box -> Stationary -> Pit Exit)
    // -----------------------------------------------------------------------
    if (car.inPit) {
      const boxOffset =
        (((car.pitBoxSplineIdx - td.finishLineIdx + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES) /
          NUM_SPLINE_SAMPLES);
      const pitEndOffset =
        (((td.pitEndIdx - td.finishLineIdx + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES) /
          NUM_SPLINE_SAMPLES);
      const rejoinOffset =
        ((((td.pitEndIdx + 14) - td.finishLineIdx + NUM_SPLINE_SAMPLES) % NUM_SPLINE_SAMPLES) /
          NUM_SPLINE_SAMPLES);

      const pitEntryProg = car.pitLapBase - pitEntryOffsetFromFinish;
      const pitBoxProg = car.pitLapBase + boxOffset;
      const pitEndProg = car.pitLapBase + pitEndOffset;
      const pitRejoinProg = car.pitLapBase + rejoinOffset;

      if (car.pitPhase === 'entering' || car.pitPhase === 'stopping') {
        const distToBox = Math.max(0, (pitBoxProg - car.totalProgress) * totalLen);
        const stopApproachSpeed = Math.sqrt(2 * pitBrakeDecel * distToBox);
        const targetPitSpeed = Math.min(pitLaneSpeed, stopApproachSpeed);
        const maxDecel = world.baseStraightSpeed * 1.35;
        const maxAccel = world.baseStraightSpeed * 0.55;

        if (targetPitSpeed < car.currentSpeed) {
          car.currentSpeed = Math.max(targetPitSpeed, car.currentSpeed - maxDecel * dt);
          car.braking = 0.85;
        } else {
          car.currentSpeed = Math.min(targetPitSpeed, car.currentSpeed + maxAccel * dt);
          car.braking = 0;
        }

        const nextProg = car.totalProgress + (car.currentSpeed * dt) / totalLen;
        if (nextProg >= pitBoxProg - 0.00015 || distToBox <= 1.2) {
          car.totalProgress = pitBoxProg;
          car.currentSpeed = 0;
          car.braking = 1.0;
          car.pitPhase = 'stopped';
          car.pitStopTimer = 0;
          car.pitProgress = 0;
          car.pitExactLane = pitBoxLane;
          car.laneOffset = pitBoxLane;
          car.targetLane = pitBoxLane;
          car.laneVel = 0;
        } else {
          car.totalProgress = nextProg;
          const span = Math.max(0.005, pitBoxProg - pitEntryProg);
          const u = clamp((car.totalProgress - pitEntryProg) / span, 0, 1);
          car.pitPhase = u < 0.72 ? 'entering' : 'stopping';
          if (u < 0.25) {
            const a = u / 0.25;
            const sm = a * a * (3 - 2 * a);
            car.pitExactLane = trackEdgeLane + (pitFastLane - trackEdgeLane) * sm;
          } else if (u > 0.75) {
            const a = (u - 0.75) / 0.25;
            const sm = a * a * (3 - 2 * a);
            car.pitExactLane = pitFastLane + (pitBoxLane - pitFastLane) * sm;
          } else {
            car.pitExactLane = pitFastLane;
          }
          car.laneOffset = car.pitExactLane;
          car.targetLane = car.pitExactLane;
          car.laneVel = 0;
        }
      } else if (car.pitPhase === 'stopped') {
        car.currentSpeed = 0;
        car.braking = 0.9;
        car.pitStopTimer += dt;
        car.pitProgress = clamp(car.pitStopTimer / Math.max(0.5, car.pitStopDurationSec), 0, 1);
        car.pitExactLane = pitBoxLane;
        car.laneOffset = pitBoxLane;
        car.targetLane = pitBoxLane;
        car.laneVel = 0;

        // Swap tires halfway through stationary pit stop!
        if (!car.pitTireSwapped && car.pitProgress >= 0.45) {
          car.pitTireSwapped = true;
          car.tireCompound = car.plannedPitCompound;
          car.tireHealthFloat = 100;
          car.tireHealth = 100;
          car.aggressiveRainLaps = 0;
          car.lowTireWarned = false;
          car.overheatWarned = false;

          const shortCode = getCategoryTireShortCode(car.tireCompound, world.category);
          const tireLabel = getCategoryTireLabel(car.tireCompound, world.category);
          const stopDispSec = Number(car.pitStopDurationSec.toFixed(1));
          const scTag = world.flagState !== 'green' ? ' [SC]' : '';
          car.pitPenaltySeconds = stopDispSec;

          if (catRules.hasTireTemp) {
            car.tireTempC = 68;
          }

          if (car.isPlayer) {
            if (car.pitStopError) {
              car.statusTag = `⚠️ ERRO BOX (${stopDispSec}s)`;
              output.newEvents.push({
                lap: Math.max(1, car.completedLaps + 1),
                description: `⚠️ Porca travada no Box Arriscado! ${car.driverName} ficou ${stopDispSec}s parado na troca para ${tireLabel}.`,
                type: 'incident',
                isPlayerInvolved: true,
                intensity: 'intense',
              });
            } else if (car.pitStopFast) {
              car.statusTag = `⚡ BOX ${shortCode} (${stopDispSec}s)`;
              output.newEvents.push({
                lap: Math.max(1, car.completedLaps + 1),
                description: `⚡ Box Rápido (${stopDispSec}s)${scTag}! ${car.driverName} saiu com pneus ${tireLabel} novos!`,
                type: 'pit',
                isPlayerInvolved: true,
              });
            } else {
              car.statusTag = `🔧 BOX ${shortCode} (${stopDispSec}s)`;
              output.newEvents.push({
                lap: Math.max(1, car.completedLaps + 1),
                description: `🔧 Pit Stop (${stopDispSec}s)${scTag}: ${car.driverName} colocou pneus ${tireLabel} novos!`,
                type: 'pit',
                isPlayerInvolved: true,
              });
            }
            car.statusTagTimer = 5.0;
            output.radioAlerts.push({
              text: catRules.hasTireTemp
                ? `🔧 Box concluído (${stopDispSec}s): ${car.driverName} volta à pista com ${tireLabel} novos (68°C frios)!`
                : `🔧 Box concluído (${stopDispSec}s): ${car.driverName} volta à pista com pneus ${tireLabel} novos!`,
              variant: 'box',
              sound: 'pit',
            });
          } else {
            car.statusTag = `🔧 BOX ${shortCode}`;
            car.statusTagTimer = 4.0;
            if (car.pos <= 6) {
              output.newEvents.push({
                lap: Math.max(1, car.completedLaps + 1),
                description: `🔧 ${car.driverName} (P${car.pos}) fez parada nos boxes (${stopDispSec}s) para pneus ${tireLabel}.`,
                type: 'pit',
              });
            }
          }
        }

        if (car.pitStopTimer >= car.pitStopDurationSec) {
          car.pitPhase = 'exiting';
          car.pitProgress = 1;
        }
      } else if (car.pitPhase === 'exiting') {
        const pastPitExitLine = car.totalProgress >= pitEndProg;
        const targetExitSpeed = pastPitExitLine ? car.potentialSpeed : pitLaneSpeed;
        const exitAccel = world.baseStraightSpeed * (pastPitExitLine ? 0.62 : 0.72);
        car.currentSpeed = Math.min(targetExitSpeed, car.currentSpeed + exitAccel * dt);
        car.braking = 0;
        car.totalProgress += (car.currentSpeed * dt) / totalLen;

        const rejoinSample = getSampleAtT(
          td.samples,
          ((td.pitEndIdx + 14) % NUM_SPLINE_SAMPLES) / NUM_SPLINE_SAMPLES
        );
        const rejoinMainLane = clamp(rejoinSample.idealLane, -td.maxLaneOffset, td.maxLaneOffset);
        const pullOutEndProg = Math.min(pitEndProg - 0.002, pitBoxProg + 10 / NUM_SPLINE_SAMPLES);

        if (car.totalProgress < pullOutEndProg) {
          const a = clamp((car.totalProgress - pitBoxProg) / Math.max(0.002, pullOutEndProg - pitBoxProg), 0, 1);
          const sm = a * a * (3 - 2 * a);
          car.pitExactLane = pitBoxLane + (pitFastLane - pitBoxLane) * sm;
        } else if (car.totalProgress <= pitEndProg) {
          car.pitExactLane = pitFastLane;
        } else {
          const a = clamp((car.totalProgress - pitEndProg) / Math.max(0.003, pitRejoinProg - pitEndProg), 0, 1);
          const sm = a * a * (3 - 2 * a);
          car.pitExactLane = pitFastLane + (rejoinMainLane - pitFastLane) * sm;
        }

        car.laneOffset = car.pitExactLane;
        car.targetLane = car.pitExactLane;
        car.laneVel = 0;

        if (car.totalProgress >= pitRejoinProg) {
          car.inPit = false;
          car.trafficState = 'RACING';
          car.pitPhase = 'none';
          car.pitProgress = 0;
          car.pitExactLane = null;
        }
      }

      continue;
    }

    // -----------------------------------------------------------------------
    // B. ON-TRACK TRAFFIC STATE MACHINE (RACING / FOLLOWING / OVERTAKING)
    //    ZERO backward totalProgress manipulation! Speed-only control!
    // -----------------------------------------------------------------------
    const idealLane = clamp(lookAheadSample.idealLane, -td.maxLaneOffset, td.maxLaneOffset);

    // Find closest active on-track car ahead in roughly the same lane
    let closestSameLane: PhysicsCarState | null = null;
    let closestSameLaneDist = Infinity;
    for (let j = 0; j < activeCars.length; j++) {
      const other = activeCars[j];
      if (other === car || other.inPit) continue;
      const dLong = (other.totalProgress - car.totalProgress) * totalLen;
      if (dLong > 0.1 && dLong < carLen * 3.4) {
        const dLat = Math.abs(other.laneOffset - car.laneOffset);
        const dTargetLat = Math.abs(other.targetLane - idealLane);
        if (dLat < carWid * 1.28 || (car.trafficState !== 'OVERTAKING' && dTargetLat < carWid * 1.15)) {
          if (dLong < closestSameLaneDist) {
            closestSameLaneDist = dLong;
            closestSameLane = other;
          }
        }
      }
    }

    // Check approaching pit lane edge
    const approachingPit =
      car.pitRequested &&
      !car.hasCrossedFinish &&
      Math.floor(car.totalProgress) + 1 - pitEntryOffsetFromFinish - car.totalProgress < 0.08 &&
      Math.floor(car.totalProgress) + 1 - pitEntryOffsetFromFinish - car.totalProgress > 0;

    let desiredSpeed = car.potentialSpeed;
    let desiredLane = idealLane;

    // Lap 1 progressive standing start from 0 speed (Combat influences getaway!)
    const isStartLaunchWindow = world.simTimeSec < 3.6 && car.completedLaps === 0;

    if (approachingPit) {
      car.trafficState = 'RACING';
      car.overtakeTargetName = null;
      desiredLane = trackEdgeLane;
    } else if (car.hasCrossedFinish) {
      car.trafficState = 'RACING';
      car.overtakeTargetName = null;
      desiredLane = idealLane;
    } else if (car.trafficState === 'OVERTAKING') {
      car.overtakeTimer += dt;
      const target = car.overtakeTargetName ? carByName.get(car.overtakeTargetName) || null : null;

      if (
        !target ||
        target.dnf ||
        target.inPit ||
        world.flagState !== 'green' ||
        car.mistakeTimer > 0
      ) {
        car.trafficState = 'RACING';
        car.overtakeTargetName = null;
        car.overtakeTimer = 0;
      } else {
        const dLongToTarget = (target.totalProgress - car.totalProgress) * totalLen;
        // Passed cleanly ahead?
        if (dLongToTarget <= -carLen * 1.45) {
          car.trafficState = 'RACING';
          car.overtakeTargetName = null;
          car.overtakeTimer = 0;
          car.overtakeCharge = 0;
          car.overtakesCount += 1;
          car.statusTag = '⬆️ +1';
          car.statusTagTimer = 3.2;

          // Record live overtake event!
          const curLapNum = Math.max(1, car.completedLaps + 1);
          const isPlayerInvolved = car.isPlayer || target.isPlayer;
          if (isPlayerInvolved || (car.pos <= 6 && world.overtakeLogCooldownSec <= 0)) {
            world.overtakeLogCooldownSec = isPlayerInvolved ? 1.5 : 8.0;
            const phrases = [
              'Vácuo fulminante e lado a lado na reta!',
              'Freada tardia e mergulho por dentro!',
              'Melhor tração na saída de curva!',
              'Manobra limpa aproveitando ritmo superior!',
            ];
            const phrase = phrases[(car.overtakesCount + curLapNum) % phrases.length];
            output.newEvents.push({
              lap: curLapNum,
              description: car.isPlayer
                ? `🔥 ULTRAPASSAGEM! ${car.driverName} superou ${target.driverName} pela P${Math.max(1, Math.min(car.pos, target.pos))}! (${phrase})`
                : target.isPlayer
                ? `⚠️ ${car.driverName} ultrapassou ${target.driverName} pela P${Math.max(1, Math.min(car.pos, target.pos))}! (${phrase})`
                : `⚔️ DUELO NA PISTA! ${car.driverName} passou ${target.driverName} pela P${Math.max(1, Math.min(car.pos, target.pos))}!`,
              type: 'overtake',
              attackerName: car.driverName,
              defenderName: target.driverName,
              attackerTeamId: car.teamId,
              defenderTeamId: target.teamId,
              isPlayerInvolved,
              newPosition: Math.max(1, Math.min(car.pos, target.pos)),
              intensity: isPlayerInvolved ? 'extreme' : 'intense',
            });
          }
        } else if (
          // Abort if car lost momentum, fell far behind, or entered tight corner still behind target
          dLongToTarget > carLen * 3.4 ||
          (absCurv > 0.30 && dLongToTarget > carLen * 0.45) ||
          (car.overtakeTimer > 6.5 && dLongToTarget > carLen * 0.3)
        ) {
          car.trafficState = closestSameLane ? 'FOLLOWING' : 'RACING';
          car.overtakeTargetName = null;
          car.overtakeTimer = 0;
          car.overtakeCharge *= 0.4;
        } else {
          // Stay cleanly alongside target in the chosen passing lane
          const passLane = clamp(
            target.laneOffset + car.overtakeSide * (carWid * 1.44),
            -td.maxLaneOffset,
            td.maxLaneOffset
          );
          desiredLane = passLane;

          // Pull out laterally BEFORE surging nose-to-nose so cars never clip corners!
          const latSep = Math.abs(car.laneOffset - target.laneOffset);
          if (dLongToTarget > 0 && dLongToTarget < carLen * 1.45 && latSep < carWid * 1.05) {
            desiredSpeed = Math.min(car.potentialSpeed, target.currentSpeed + 2.5);
          } else {
            // Committed passing boost scaled by Combat (>92 sharper pass execution)
            const combatPassBoost =
              car.combatStat > 92
                ? 1.014 + (car.combatStat - 92) * 0.0012
                : car.combatStat < 80
                ? 0.996
                : 1.007;
            desiredSpeed = car.potentialSpeed * combatPassBoost;
          }

          // Still respect any OTHER car directly in front of the passing lane (never clip a 3rd car!)
          for (let j = 0; j < activeCars.length; j++) {
            const other = activeCars[j];
            if (other === car || other === target || other.inPit) continue;
            const dLongOther = (other.totalProgress - car.totalProgress) * totalLen;
            if (dLongOther > 0 && dLongOther < carLen * 2.5) {
              if (Math.abs(other.laneOffset - car.laneOffset) < carWid * 1.18) {
                const gapErr = dLongOther - carLen * 1.95;
                const safeMatch = Math.max(0, other.currentSpeed + gapErr * 1.9);
                desiredSpeed = Math.min(desiredSpeed, safeMatch);
              }
            }
          }
        }
      }
    }

    // If not currently OVERTAKING, handle FOLLOWING vs RACING
    if (car.trafficState !== 'OVERTAKING' && !approachingPit && !car.hasCrossedFinish) {
      if (closestSameLane && closestSameLaneDist < carLen * 2.85) {
        car.trafficState = 'FOLLOWING';
        desiredLane = idealLane;

        // Smooth PD speed matching (ZERO accordion / ZERO backward teleport!)
        const desiredFollowDist = world.flagState === 'sc' ? carLen * 2.0 : carLen * 2.15;
        const gapErr = closestSameLaneDist - desiredFollowDist;
        let matchSpeed = closestSameLane.currentSpeed + gapErr * 1.85;
        if (closestSameLaneDist < carLen * 1.4) {
          // Stronger smooth braking if closing fast on a slowing/mistaking car
          matchSpeed = Math.min(matchSpeed, closestSameLane.currentSpeed * 0.72);
        }
        desiredSpeed = Math.min(car.potentialSpeed, Math.max(0, matchSpeed));

        // Build overtake pressure while following a slower car on straights / exits
        const speedAdvantage = car.potentialSpeed - closestSameLane.currentSpeed;
        if (world.flagState === 'green' && speedAdvantage > 0.6 && (isStraightHere || isCornerExit)) {
          car.overtakeCharge = Math.min(10, car.overtakeCharge + dt * (1.2 + speedAdvantage * 0.12));
        } else {
          car.overtakeCharge = Math.max(0, car.overtakeCharge - dt * 0.7);
        }

        // Evaluate transition FOLLOWING -> OVERTAKING
        const canAttemptOvertake =
          world.flagState === 'green' &&
          !isHardBrakingAhead &&
          (isStraightHere || isCornerExit) &&
          world.simTimeSec > 1.4 &&
          car.mistakeTimer <= 0 &&
          !isAlreadyTwoWideWith(closestSameLane, car.driverName);

        if (canAttemptOvertake && speedAdvantage > 1.2) {
          const effAttackerCombat = getEffectiveWeightedStat(car.combatStat) + (car.ersBoostActive ? 5.5 : 0);
          const effDefenderCombat =
            getEffectiveWeightedStat(closestSameLane.combatStat) + (isRain ? 2.5 : 0);
          const combatEdge = (effAttackerCombat - effDefenderCombat) * 0.24;
          // Track defenseWeight scales passing difficulty (Monaco hard, Monza/Bahrain easier)
          const passThreshold = world.track.defenseWeight * 5.8;
          const totalPassScore = speedAdvantage * 2.1 + combatEdge + car.overtakeCharge;

          if (totalPassScore > passThreshold) {
            // Pick the freer side of the track (prefer the side with more room from the edge)
            const primarySide: -1 | 1 = closestSameLane.laneOffset > 0 ? -1 : 1;
            const secondarySide: -1 | 1 = primarySide === 1 ? -1 : 1;
            const lane1 = closestSameLane.laneOffset + primarySide * (carWid * 1.44);
            const lane2 = closestSameLane.laneOffset + secondarySide * (carWid * 1.44);

            let chosenSide: -1 | 1 | null = null;
            if (isLateralCorridorClear(car, lane1, closestSameLane.driverName)) {
              chosenSide = primarySide;
            } else if (isLateralCorridorClear(car, lane2, closestSameLane.driverName)) {
              chosenSide = secondarySide;
            }

            if (chosenSide !== null) {
              car.trafficState = 'OVERTAKING';
              car.overtakeTargetName = closestSameLane.driverName;
              car.overtakeSide = chosenSide;
              car.overtakeTimer = 0;
              desiredLane = clamp(
                closestSameLane.laneOffset + chosenSide * (carWid * 1.44),
                -td.maxLaneOffset,
                td.maxLaneOffset
              );
            }
          }
        }
      } else {
        car.trafficState = 'RACING';
        car.overtakeTargetName = null;
        car.overtakeCharge = Math.max(0, car.overtakeCharge - dt * 1.2);
        desiredLane = idealLane;
      }
    }

    // Keep Lap 1 starting grid staggered lanes smoothly blending into idealLane over first 4s
    if (world.simTimeSec < 4.2 && car.completedLaps === 0 && car.trafficState !== 'OVERTAKING') {
      const gridIdx = clamp((car.startGridPos || 1) - 1, 0, 19);
      const gridSlotLane = gridIdx % 2 === 0 ? -td.gridLatOffset : td.gridLatOffset;
      const u = clamp(world.simTimeSec / 4.2, 0, 1);
      const sm = u * u * (3 - 2 * u);
      desiredLane = gridSlotLane + (desiredLane - gridSlotLane) * sm;
    }

    // Slight lateral wobble during Focus mistake/lockup
    if (car.mistakeTimer > 0) {
      desiredLane = clamp(
        desiredLane + car.mistakeWobbleSide * Math.sin(car.mistakeTimer * 5.0) * 5.5,
        -td.maxLaneOffset,
        td.maxLaneOffset
      );
    }

    // -----------------------------------------------------------------------
    // C. PROGRESSIVE ACCELERATION / BRAKING OF currentSpeed (STRICTLY >= 0)
    // -----------------------------------------------------------------------
    if (isStartLaunchWindow && world.simTimeSec < car.launchDelay) {
      desiredSpeed = 0;
    }

    let maxAccel = world.baseStraightSpeed * 0.46;
    if (isStartLaunchWindow) {
      // Combat governs progressive Lap 1 launch acceleration from 0!
      const effCombat = getEffectiveWeightedStat(car.combatStat);
      const combatLaunchFactor = clamp(0.84 + (effCombat - 72) * 0.011, 0.72, 1.22);
      const styleLaunchFactor =
        car.currentStyle === 'agressivo' ? 1.07 : car.currentStyle === 'conservador' ? 0.93 : 1.0;
      maxAccel = world.baseStraightSpeed * 0.36 * combatLaunchFactor * styleLaunchFactor;
    } else if (car.ersBoostActive) {
      maxAccel *= 1.15;
    }

    const maxBrake = world.baseStraightSpeed * 1.38;

    if (desiredSpeed > car.currentSpeed) {
      car.currentSpeed = Math.min(desiredSpeed, car.currentSpeed + maxAccel * dt);
      car.braking = currSample.idealSpeed - lookAheadSample.idealSpeed > 6 ? 0.65 : 0;
    } else {
      const speedDrop = car.currentSpeed - desiredSpeed;
      car.currentSpeed = Math.max(0, Math.max(desiredSpeed, car.currentSpeed - maxBrake * dt));
      car.braking =
        speedDrop > 5 || currSample.idealSpeed - lookAheadSample.idealSpeed > 6 ? 0.88 : 0;
    }

    // Advance totalProgress monotonically forward! (NEVER subtract!)
    car.totalProgress += (car.currentSpeed * dt) / totalLen;

    // -----------------------------------------------------------------------
    // D. 2ND-ORDER SPRING-DAMPER LATERAL MOTION
    // -----------------------------------------------------------------------
    car.targetLane = clamp(desiredLane, -td.maxLaneOffset, td.maxLaneOffset);
    const springK = 9.5;
    const dampingC = 5.8;
    const laneAcc = (car.targetLane - car.laneOffset) * springK - car.laneVel * dampingC;
    car.laneVel += laneAcc * dt;
    car.laneOffset = clamp(car.laneOffset + car.laneVel * dt, -td.maxLaneOffset, td.maxLaneOffset);
  }

  // =========================================================================
  // PASS 3: GENTLE ANTI-CONTACT GUARD (SPEED + LATERAL ONLY, NEVER REVERSES totalProgress)
  // =========================================================================
  if (world.simTimeSec > 1.2) {
    const safeL = carLen * 1.06;
    const safeW = carWid * 1.08;
    for (let i = 0; i < activeCars.length; i++) {
      for (let j = i + 1; j < activeCars.length; j++) {
        const a = activeCars[i];
        const b = activeCars[j];
        if (a.inPit || b.inPit) continue;
        const dLong = (a.totalProgress - b.totalProgress) * totalLen; // a is usually ahead of b
        const absLong = Math.abs(dLong);
        const absLat = Math.abs(a.laneOffset - b.laneOffset);
        if (absLong < safeL && absLat < safeW) {
          const leader = dLong >= 0 ? a : b;
          const trailer = dLong >= 0 ? b : a;
          // Gently trim trailer's speed instead of reversing totalProgress
          if (trailer.currentSpeed > leader.currentSpeed * 0.92) {
            trailer.currentSpeed = Math.max(0, leader.currentSpeed * 0.92);
          }
          // Gentle lateral nudge prioritizing trailer so leader holds racing line
          const neededLat = (safeW - absLat) * 0.35;
          const latSign =
            Math.abs(trailer.laneOffset - leader.laneOffset) > 0.3
              ? trailer.laneOffset >= leader.laneOffset
                ? 1
                : -1
              : leader.laneOffset > 0
              ? -1
              : 1;
          leader.laneOffset = clamp(leader.laneOffset - latSign * neededLat * 0.15, -td.maxLaneOffset, td.maxLaneOffset);
          trailer.laneOffset = clamp(trailer.laneOffset + latSign * neededLat * 0.85, -td.maxLaneOffset, td.maxLaneOffset);
        }
      }
    }
  }

  // =========================================================================
  // PASS 4: LAP-CROSSING EVENTS (Math.floor(totalProgress) INCREMENTS!)
  // =========================================================================
  for (let i = 0; i < activeCars.length; i++) {
    const car = activeCars[i];
    const newCompleted = Math.max(0, Math.floor(car.totalProgress));

    if (newCompleted > car.completedLaps && !car.hasCrossedFinish) {
      const finishedLapNum = newCompleted;
      const rawLapSec = world.simTimeSec - car.lapStartTime;
      const clampedLapSec = Number(Math.max(world.baseLapSec * 0.82, rawLapSec).toFixed(3));
      car.lapStartTime = world.simTimeSec;
      car.completedLaps = finishedLapNum;
      car.lastLapSeconds = clampedLapSec;
      car.lastLapTime = formatLapTimeSec(clampedLapSec);
      car.cumulativeTime = Number(world.simTimeSec.toFixed(3));

      // Record fastest lap (skip Lap 1 standing start & pit-in laps)
      if (!car.inPit && finishedLapNum >= 1 && clampedLapSec < car.bestLapSeconds) {
        car.bestLapSeconds = clampedLapSec;
        car.bestLapTimeStr = car.lastLapTime;
        car.bestLapLap = finishedLapNum;
      }

      // Track consecutive aggressive rain laps
      if (isRain && car.currentStyle === 'agressivo') {
        car.aggressiveRainLaps += 1;
      } else {
        car.aggressiveRainLaps = Math.max(0, car.aggressiveRainLaps - 1);
      }

      // Checkered flag check:
      // P1 finishes at totalLaps; once P1 has crossed totalLaps, any trailing/lapped car finishes on its next crossing
      if (finishedLapNum >= world.totalLaps || world.leaderCrossedFinish) {
        car.hasCrossedFinish = true;
        car.finishTime = world.simTimeSec;
        car.finishProgress = car.totalProgress;
        car.trafficState = 'RACING';
        car.overtakeTargetName = null;
        car.pitRequested = false;
        if (!world.leaderCrossedFinish && finishedLapNum >= world.totalLaps) {
          world.leaderCrossedFinish = true;
          world.leaderFinishSimTime = world.simTimeSec;
          output.leaderLapChanged = true;
        }
      }

      // Leader lap crossing triggers global race events (Weather Radar, Safety Car countdown, Lap counter)
      if (finishedLapNum > world.leaderCompletedLaps && finishedLapNum <= world.totalLaps) {
        world.leaderCompletedLaps = finishedLapNum;
        output.leaderLapChanged = true;

        const nextRaceLap = Math.min(world.totalLaps, finishedLapNum + 1);

        // Safety Car / Yellow Flag countdown
        if (hasSafetyCarActive && world.flagState !== 'green') {
          if (world.scLapsRemaining > 1) {
            world.scLapsRemaining -= 1;
            output.flagChangedTo = { flag: world.flagState, scLapsRemaining: world.scLapsRemaining };
          } else {
            world.scLapsRemaining = 0;
            world.flagState = 'green';
            output.flagChangedTo = { flag: 'green', scLapsRemaining: 0 };
            output.newEvents.push({
              lap: nextRaceLap,
              description: `🟢 BANDEIRA VERDE! Safety Car recolheu aos boxes — relargada autorizada na volta ${nextRaceLap}!`,
              type: 'normal',
              isPlayerInvolved: true,
              intensity: 'intense',
            });
            output.radioAlerts.push({
              text: `🟢 Bandeira Verde na volta ${nextRaceLap}! Relargada liberada!`,
              variant: 'info',
              sound: 'info',
            });
          }
        } else if (
          hasSafetyCarActive &&
          !world.proModeHadFlagThisRace &&
          nextRaceLap === Math.floor(world.totalLaps * 0.55) &&
          Math.random() < 0.35
        ) {
          // Occasional mid-race debris / Safety Car event in F1 Pro Mode
          maybeTriggerSafetyCar(false, nextRaceLap);
        }

        // Weather Radar transition check
        const nextWeather = world.weatherSchedule[nextRaceLap - 1];
        if (catRules.hasPitStops && isStrategicMode && nextWeather && nextWeather !== world.currentWeather) {
          world.currentWeather = nextWeather;
          output.weatherChangedTo = nextWeather;
          output.radioAlerts.push({
            text: `🌧️ Rádio Meteorologia: Clima mudou para ${nextWeather} na volta ${nextRaceLap}! Verifique os pneus!`,
            variant: 'warning',
            sound: 'warning',
          });
          output.newEvents.push({
            lap: nextRaceLap,
            description: `🌦️ MUDANÇA DE CLIMA! A pista entrou em condição de ${nextWeather} na volta ${nextRaceLap}!`,
            type: 'weather',
            isPlayerInvolved: true,
            intensity: 'intense',
          });
        }
      }

      // AI Lap-Crossing Decisions: Driving Style & Pit Stop Decision (scaled by Strategy)
      const remLaps = Math.max(0, world.totalLaps - finishedLapNum);
      if (!car.isPlayer && !car.hasCrossedFinish && !car.inPit && remLaps >= 1) {
        // 1) Re-evaluate AI driving style for the new lap
        const carAhead = activeCars.find((x) => x.pos === car.pos - 1);
        const gapAhead = carAhead
          ? Math.max(0, (carAhead.totalProgress - car.totalProgress) * world.refLapSec)
          : 99;
        const attackTendency =
          (gapAhead <= 1.6 ? 0.34 : 0.14) +
          (car.combatStat - 60) * 0.004 +
          (remLaps <= 2 ? 0.16 : 0) -
          (isRain ? 0.22 : 0) -
          (car.tireHealth < 42 ? 0.25 : 0);
        const safeTendency =
          (isHeavyRain ? 0.42 : isLightRain ? 0.28 : 0.10) +
          (car.tireHealth < 45 ? 0.30 : 0) +
          (car.pos === 1 && gapAhead > 2.0 ? 0.18 : 0) +
          (car.focusStat - 60) * 0.0025 +
          (car.strategyStat < 80 && car.tireHealth < 55 ? 0.12 : 0);

        const r1 = Math.random();
        const r2 = Math.random();
        if (r1 < Math.max(0.04, attackTendency)) car.currentStyle = 'agressivo';
        else if (r2 < Math.max(0.05, safeTendency)) car.currentStyle = 'conservador';
        else car.currentStyle = 'equilibrado';

        // 2) AI Pit Stop decision (Strategy improves weather reaction, SC window, & threshold!)
        if (catRules.hasPitStops && !car.pitRequested) {
          const isDryTire =
            car.tireCompound === 'Macio' || car.tireCompound === 'Médio' || car.tireCompound === 'Duro';
          const isWetTire =
            car.tireCompound === 'Chuva Leve' || car.tireCompound === 'Chuva Pesada';
          const weatherNowRain =
            world.currentWeather === 'Chuva Leve' ||
            world.currentWeather === 'Chuva Pesada' ||
            world.currentWeather === 'Chuva';
          const weatherNowHeavy =
            world.currentWeather === 'Chuva Pesada' || world.currentWeather === 'Chuva';

          const aiWeatherReact = clamp(0.84 + (car.strategyStat - 85) * 0.012, 0.68, 0.98);
          const aiScReact = clamp(0.76 + (car.strategyStat - 85) * 0.014, 0.55, 0.95);
          const aiSmartOffset = car.strategyStat >= 90 ? -2 : car.strategyStat < 80 ? 5 : 0;
          const aiSkipLate = car.strategyStat >= 88 && remLaps <= 2 && car.tireHealth > 16;
          const aiThreshold = Math.max(20, 28 + ((car.startGridPos || 1) % 5) * 2 + aiSmartOffset);

          const needsWeatherPit =
            isStrategicMode &&
            remLaps >= 2 &&
            ((weatherNowRain && isDryTire) ||
              (!weatherNowRain && isWetTire) ||
              (hasHeavyWetCompound &&
                weatherNowHeavy &&
                car.tireCompound === 'Chuva Leve' &&
                Math.random() < (car.strategyStat >= 90 ? 0.72 : 0.48))) &&
            Math.random() < aiWeatherReact;

          const needsScPit =
            hasSafetyCarActive &&
            world.flagState !== 'green' &&
            remLaps >= 3 &&
            car.pitStops < 2 &&
            car.tireHealth <= (car.strategyStat >= 90 ? 64 : 56) &&
            Math.random() < aiScReact;

          if (!aiSkipLate && (car.tireHealth <= aiThreshold || needsWeatherPit || needsScPit)) {
            schedulePitStopForCar(world, car, controls, remLaps, false);
          }
        }
      }
    }
  }

  // =========================================================================
  // PASS 5: RANKING BY totalProgress & CHECK RACE FINISH
  // =========================================================================
  output.orderChanged = sortAndRankCars(world);

  if (output.newEvents.length > 0) {
    world.allRaceEvents.push(...output.newEvents);
  }

  // Finish race once all active cars have crossed the finish line (or 18s sim-time cap after P1 finishes)
  if (world.leaderCrossedFinish) {
    const allFinished = activeCars.every((c) => c.hasCrossedFinish);
    const finishTimeout = world.simTimeSec - world.leaderFinishSimTime >= Math.min(28, world.baseLapSec * 0.42);
    if (allFinished || finishTimeout || activeCars.length === 0) {
      for (let i = 0; i < activeCars.length; i++) {
        const c = activeCars[i];
        if (!c.hasCrossedFinish) {
          c.hasCrossedFinish = true;
          c.finishTime = world.simTimeSec;
          c.finishProgress = c.totalProgress;
        }
      }
      sortAndRankCars(world);
      world.raceFinished = true;
      output.raceJustFinished = true;
    }
  } else if (activeCars.length === 0) {
    world.raceFinished = true;
    output.raceJustFinished = true;
  }

  return output;
}

// ============================================================================
// SNAPSHOT CONVERTER: PhysicsCarState -> LiveRaceCar[]
// ============================================================================
export function buildSingleLiveCar(c: PhysicsCarState, refLapSec: number): LiveRaceCar {
  const out: LiveRaceCar = {
    driverName: c.driverName,
    teamId: c.teamId,
    pos: c.pos,
    prevPos: c.prevPos,
    startGridPos: c.startGridPos,
    isPlayer: c.isPlayer,
    playerCarSlot: c.playerCarSlot,
    gap: c.gap,
    gapSeconds: c.gapSeconds,
    prevGapSeconds: c.gapSeconds,
    referenceLapSeconds: refLapSec,
    cumulativeTime: c.hasCrossedFinish ? c.finishTime : c.cumulativeTime,
    lastLapTime: c.lastLapTime,
    bestLapSeconds: c.bestLapSeconds,
    bestLapTimeStr: c.bestLapTimeStr,
    overtakesCount: c.overtakesCount,
    tireHealth: c.tireHealth,
    tireCompound: c.tireCompound,
    pitStops: c.pitStops,
    inPit: c.inPit,
    pitPenaltySeconds: c.pitPenaltySeconds,
    speedStat: c.speedStat,
    techniqueStat: c.techniqueStat,
    combatStat: c.combatStat,
    focusStat: c.focusStat,
    strategyStat: c.strategyStat,
    currentStyle: c.currentStyle,
    carPerf: c.carPerf,
    statusTag: c.statusTag,
    dnf: c.dnf,
    dnfReason: c.dnfReason,
    dnfDetail: c.dnfDetail,
    willFailEngineLap: c.willFailEngineLap,
    aggressiveRainLaps: c.aggressiveRainLaps,
    tireTempC: Math.round(c.tireTempC),
    helmetColor: c.helmetColor,
    helmetSecondaryColor: c.helmetSecondaryColor,
    totalProgress: c.totalProgress,
    currentSpeed: c.currentSpeed,
    laneOffset: c.laneOffset,
    targetLane: c.targetLane,
    trafficState: c.trafficState,
    pitPhase: c.pitPhase,
    pitProgress: c.pitProgress,
    hasCrossedFinish: c.hasCrossedFinish,
  };
  (out as any).bestLapLap = c.bestLapLap;
  return out;
}

export function buildLiveRaceCarsFromPhysics(world: ContinuousRaceWorld): LiveRaceCar[] {
  return world.cars.map((c) => buildSingleLiveCar(c, world.refLapSec));
}
