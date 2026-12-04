import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, Zap, Award, Play, ChevronLeft, ChevronRight, Activity, 
  ArrowUpRight, RotateCcw, Newspaper, User, Calendar, BarChart2, 
  PlusCircle, Trash2, Palette, Wrench, Shield, Flame, AlertTriangle, History, FastForward,
  Target, CheckCircle2, CloudRain, Cloud, Sun, Briefcase, Radio, Headphones, DollarSign, Sparkles, Flag, ChevronUp, ChevronDown,
  Crown, Gift, Lock, Check, Save, LogOut, Settings, Swords, TrendingUp, ShieldAlert, Volume2, VolumeX, HelpCircle,
  Home, Video, X, Eye
} from 'lucide-react';
import { 
  Driver, Track, DriverStanding, ConstructorStanding, RaceEvent, 
  QualifyingResult, MotorsportCategory, LiveRaceCar, RivalDriver, TireCompound, SeasonHistoryEntry,
  WeatherCondition, SponsorContract, CareerMilestone, SeasonAutosave, GameSettings, RaceMode, TrackFlagState, TireTempState,
  TeamContractDriver, TeamDepartments, CustomTeamCareerData, DriverAttributes, Team, AttributePreference
} from './types';
import {
  TEAMS, TRACKS, REAL_F1_DRIVERS, REAL_F2_DRIVERS, REAL_F3_DRIVERS, KART_RIVAL_DRIVERS, SPONSOR_CONTRACTS, CAREER_MILESTONES, CATEGORY_RULES,
  getCategoryTireLabel, getCategoryTireShortCode, getTeamTireAdvice, getTireDurabilityDetails, getEstimatedTireWearPerLap, getInitialSeasonGoals, getTimeOfDayMeta,
  MarketDriverCandidate, DRIVER_MARKET_POOL, getDriverMarketCandidates, buildContractFromCandidate, getDepartmentUpgradeCost, getDepartmentPerformanceEffects, getCustomTeamVirtualTeam
} from './data/gameData';
import { HelmetVector, CategoryCarVector, TrackMapVector, TireVector, ChampionshipTrophyVector, VictoryConfettiParticles } from './components/MotorsportVectors';
import { LiveRaceTrackPanel } from './components/LiveRaceTrackPanel';
import { FullscreenIsometricRace } from './components/FullscreenIsometricRace';
import type { LiveTrackStandingEntry } from './components/IsometricRaceCanvas';
import { TeamDriversAndMarketPanel, TeamDepartmentsFactoryPanel } from './components/TeamManagementHub';
import { SettingsModal } from './components/SettingsModal';
import { NewDriverTutorialModal } from './components/NewDriverTutorialModal';
import { PreLaunchScreen } from './components/PreLaunchScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { WeatherRadar, buildRaceWeatherForecast, getEffectiveRaceLaps } from './components/WeatherRadar';
import { DriverEvolutionChart } from './components/DriverEvolutionChart';
import { startLineAudio } from './utils/startLineAudio';
import {
  SLOTS_CACHE_KEY,
  loadSlotsFromLocalCache,
  saveSlotsToBrowserCache,
  recoverSlotsFromBrowserCacheIfNeeded,
  requestPersistentBrowserCache
} from './utils/browserCache';
import {
  auth,
  googleProvider,
  firebaseConfig,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  testFirestoreConnection,
  type User as FirebaseUser
} from './firebase';
import {
  syncWithCloudOnLogin,
  saveProgressToCloud
} from './utils/cloudSync';

const STORAGE_KEY = SLOTS_CACHE_KEY;
const SETTINGS_STORAGE_KEY = 'apex_gp_game_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  soundVolume: 80,
  isWidescreenMode: true,
  simulationSpeed: 1,
  autosaveNotifications: true,
  aiDifficulty: 'Normal',
};

const getInitialSettings = (): GameSettings => {
  try {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (saved) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    }
  } catch (err) {
    console.error('Falha ao carregar configurações do localStorage', err);
  }
  return DEFAULT_SETTINGS;
};

const getInitialSlots = (): (Driver | null)[] => loadSlotsFromLocalCache();

export default function App() {
  const [slots, setSlots] = useState<(Driver | null)[]>(getInitialSlots);
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
  const [isCreatingDriver, setIsCreatingDriver] = useState<boolean>(false);
  const [creatingSlotId, setCreatingSlotId] = useState<number>(0);

  // Settings State & Modal Handler
  const [gameSettings, setGameSettings] = useState<GameSettings>(getInitialSettings);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);

  // Firebase Auth & Cloud Sync States
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [hasEnteredPaddockGate, setHasEnteredPaddockGate] = useState<boolean>(() => {
    try {
      if (auth.currentUser) return true;
      if (localStorage.getItem('apex_gp_active_session_v1') === 'true') return true;
      if (localStorage.getItem('apex_gp_local_email_profile_v1')) return true;
    } catch (e) {
      console.error('Failed to load active session flag', e);
    }
    return false;
  });
  const [localEmailProfile, setLocalEmailProfile] = useState<{ name: string; email: string } | null>(() => {
    try {
      const saved = localStorage.getItem('apex_gp_local_email_profile_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load local email profile', e);
    }
    return null;
  });
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const isCloudHydratingRef = useRef<boolean>(false);
  const slotsRef = useRef<(Driver | null)[]>(slots);
  const settingsRef = useRef<GameSettings>(gameSettings);
  slotsRef.current = slots;
  settingsRef.current = gameSettings;

  // Live preview states during creation (Driver Mode vs Team Mode)
  const [creationCareerMode, setCreationCareerMode] = useState<'driver' | 'team'>('driver');
  const [newHelmetPrimary, setNewHelmetPrimary] = useState<string>('#e10600');
  const [newHelmetSecondary, setNewHelmetSecondary] = useState<string>('#1e3a8a');
  const [newDriverTeamId, setNewDriverTeamId] = useState<string>('kart_birel');
  const [isChoosingTeamModalOpen, setIsChoosingTeamModalOpen] = useState<boolean>(false);

  // New Team Creation states (Modo Equipe)
  const [newTeamName, setNewTeamName] = useState<string>('Apex Brasil Racing');
  const [newTeamShortName, setNewTeamShortName] = useState<string>('APX');
  const [newTeamFounderName, setNewTeamFounderName] = useState<string>('Roberto Silva');
  const [newTeamStartCategory, setNewTeamStartCategory] = useState<'kart' | 'f3'>('kart');
  const [newTeamPrimaryColor, setNewTeamPrimaryColor] = useState<string>('#e6ff55');
  const [newTeamSecondaryColor, setNewTeamSecondaryColor] = useState<string>('#0ea5e9');
  const [newTeamDriver1Id, setNewTeamDriver1Id] = useState<string>('mkt_k1');
  const [newTeamDriver2Id, setNewTeamDriver2Id] = useState<string>('mkt_k2');
  const [newTeamContractYears, setNewTeamContractYears] = useState<1 | 2 | 3>(2);

  const [gameState, setGameState] = useState<'title' | 'hub' | 'qualifying' | 'race' | 'result' | 'promotion' | 'season_failed'>('title');
  const HUB_TAB_ORDER = ['garagem', 'treino', 'calendario', 'patrocinio', 'classificacao'] as const;
  type HubTab = typeof HUB_TAB_ORDER[number];
  const [activeTab, setActiveTab] = useState<HubTab>('garagem');
  const [garageViewMode, setGarageViewMode] = useState<'equipe_saves' | 'sala_trofeus'>('equipe_saves');
  const [calendarViewMode, setCalendarViewMode] = useState<'visao_gp' | 'etapas'>('visao_gp');
  const [isRaceSetupModalOpen, setIsRaceSetupModalOpen] = useState<boolean>(false);
  const [championshipViewMode, setChampionshipViewMode] = useState<'pilotos' | 'construtores' | 'historico'>('pilotos');
  const [goalsViewMode, setGoalsViewMode] = useState<'metas' | 'milestones'>('metas');
  const [qualiViewMode, setQualiViewMode] = useState<'resumo_grid' | 'grid20'>('resumo_grid');
  const [raceLeftTab, setRaceLeftTab] = useState<'comandos' | 'radio'>('comandos');
  const [raceTowerCols, setRaceTowerCols] = useState<1 | 2>(2);
  const [resultViewMode, setResultViewMode] = useState<'podio' | 'financas_metas'>('podio');
  const [tabDirection, setTabDirection] = useState<number>(1);
  const [isWidescreenMode, setIsWidescreenMode] = useState<boolean>(() => gameSettings.isWidescreenMode);
  const [selectedTrainAttr, setSelectedTrainAttr] = useState<'speed' | 'overtaking' | 'defense' | 'consistency' | 'starts'>('speed');

  const handleSaveSettings = (newSettings: GameSettings) => {
    setGameSettings(newSettings);
    setIsWidescreenMode(newSettings.isWidescreenMode);
    setSimSpeed(newSettings.simulationSpeed);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(newSettings));
    } catch (e) {
      console.error('Falha ao salvar configurações', e);
    }
    setIsSettingsOpen(false);
    triggerSaveToast('⚙️ CONFIGURAÇÕES SALVAS COM SUCESSO!');
  };

  // Two-step deletion confirmation & recovery states
  const [deletingSlotIndex, setDeletingSlotIndex] = useState<number | null>(null);
  const [lastDeletedDriverSlot, setLastDeletedDriverSlot] = useState<{
    slotIndex: number;
    driver: Driver;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('apex_gp_last_deleted_driver_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load last deleted driver', e);
    }
    return null;
  });

  useEffect(() => {
    try {
      if (lastDeletedDriverSlot) {
        localStorage.setItem('apex_gp_last_deleted_driver_v1', JSON.stringify(lastDeletedDriverSlot));
      } else {
        localStorage.removeItem('apex_gp_last_deleted_driver_v1');
      }
    } catch (e) {
      console.error('Failed to persist last deleted driver', e);
    }
  }, [lastDeletedDriverSlot]);

  const switchHubTab = (nextTab: string) => {
    let targetTab: HubTab = 'garagem';
    if (nextTab === 'historico') {
      targetTab = 'classificacao';
      setChampionshipViewMode('historico');
    } else if (nextTab === 'conquistas') {
      targetTab = 'patrocinio';
      setGoalsViewMode('milestones');
    } else if (nextTab === 'noticias') {
      targetTab = 'calendario';
      setCalendarViewMode('visao_gp');
    } else if (HUB_TAB_ORDER.includes(nextTab as HubTab)) {
      targetTab = nextTab as HubTab;
      if (nextTab === 'classificacao') setChampionshipViewMode('pilotos');
      if (nextTab === 'patrocinio') setGoalsViewMode('metas');
      if (nextTab === 'calendario') setCalendarViewMode('visao_gp');
      if (nextTab === 'garagem') setGarageViewMode('equipe_saves');
    }

    if (targetTab === activeTab) return;
    const prevIdx = HUB_TAB_ORDER.indexOf(activeTab);
    const nextIdx = HUB_TAB_ORDER.indexOf(targetTab);
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    setActiveTab(targetTab);
  };

  const hubTabSlideVariants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 72 : -72,
      opacity: 0,
      scale: 0.985,
      filter: 'blur(4px)',
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
      filter: 'blur(0px)',
      transition: {
        x: { type: 'spring' as const, stiffness: 330, damping: 32, mass: 0.85 },
        opacity: { duration: 0.22, ease: 'easeOut' as const },
        scale: { duration: 0.24, ease: 'easeOut' as const },
        filter: { duration: 0.18 },
      },
    },
    exit: (direction: number) => ({
      x: direction > 0 ? -72 : 72,
      opacity: 0,
      scale: 0.985,
      filter: 'blur(4px)',
      transition: {
        x: { duration: 0.22, ease: [0.4, 0, 1, 1] as [number, number, number, number] },
        opacity: { duration: 0.18, ease: 'easeIn' as const },
        scale: { duration: 0.2 },
        filter: { duration: 0.15 },
      },
    }),
  };

  const [currentSeason, setCurrentSeason] = useState<number>(2026);
  const [currentRaceIndex, setCurrentRaceIndex] = useState<number>(0);
  const [trainingPoints, setTrainingPoints] = useState<number>(5);

  // Pre-race & Live Strategy States (Car #1 and Car #2 for Team Mode)
  const [activeControlledCarSlot, setActiveControlledCarSlot] = useState<1 | 2>(1);
  const activeControlledCarSlotRef = useRef<1 | 2>(1);
  const [startingTire, setStartingTire] = useState<TireCompound>('Médio');
  const [startingTire2, setStartingTire2] = useState<TireCompound>('Médio');
  const [nextPitTire, setNextPitTire] = useState<TireCompound>('Duro');
  const [nextPitTire2, setNextPitTire2] = useState<TireCompound>('Duro');
  const raceMode: RaceMode = 'profissional';
  const [drivingStyle, setDrivingStyle] = useState<'conservador' | 'equilibrado' | 'agressivo'>('equilibrado');
  const [drivingStyle2, setDrivingStyle2] = useState<'conservador' | 'equilibrado' | 'agressivo'>('equilibrado');
  const [autoPitMode, setAutoPitMode] = useState<'conservador' | 'arriscado'>('conservador');
  const [forcePitNextLap, setForcePitNextLap] = useState<boolean>(false);
  const [forcePitNextLap2, setForcePitNextLap2] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<1 | 2 | 3>(() => gameSettings.simulationSpeed || 1);
  const [raceViewLayout, setRaceViewLayout] = useState<'isometric' | 'classic'>('isometric');
  const [showSeasonSummaryDetails, setShowSeasonSummaryDetails] = useState<boolean>(false);

  // Modo Profissional Live States (ERS Tactical Boost, Auto-ERS, Tire Temperature & Safety Car / Yellow Flag)
  const [ersBattery, setErsBattery] = useState<number>(100);
  const ersBatteryRef = useRef<number>(100);
  const [ersBattery2, setErsBattery2] = useState<number>(100);
  const ersBattery2Ref = useRef<number>(100);
  const [ersBoostArmed, setErsBoostArmed] = useState<boolean>(false);
  const ersBoostArmedRef = useRef<boolean>(false);
  const [ersBoostArmed2, setErsBoostArmed2] = useState<boolean>(false);
  const ersBoostArmed2Ref = useRef<boolean>(false);
  const [ersBoostActiveThisLap, setErsBoostActiveThisLap] = useState<boolean>(false);
  const [ersBoostActiveThisLap2, setErsBoostActiveThisLap2] = useState<boolean>(false);
  const [ersAutoMode, setErsAutoMode] = useState<boolean>(false);
  const ersAutoModeRef = useRef<boolean>(false);
  const [tireTempC, setTireTempC] = useState<number>(92);
  const tireTempCRef = useRef<number>(92);
  const [tireTempC2, setTireTempC2] = useState<number>(92);
  const tireTempC2Ref = useRef<number>(92);
  const skipToFinishRef = useRef<boolean>(false);
  const racePausedForDnfRef = useRef<boolean>(false);
  const [playerDnfModal, setPlayerDnfModal] = useState<{
    driverName: string;
    carSlot?: 1 | 2;
    lap: number;
    totalLaps: number;
    positionBeforeDnf: number;
    dnfType: 'engine' | 'skid_solo' | 'skid_collision' | 'overtake_collision';
    badgeLabel: string;
    title: string;
    description: string;
    otherDriverName?: string;
    secondaryDnfSummary?: string;
    allPlayerCarsDnf: boolean;
    survivingCarSlot?: 1 | 2;
    survivingDriverName?: string;
  } | null>(null);
  const [trackFlagState, setTrackFlagState] = useState<TrackFlagState>('green');
  const trackFlagStateRef = useRef<TrackFlagState>('green');
  const [scLapsRemaining, setScLapsRemaining] = useState<number>(0);
  const scLapsRemainingRef = useRef<number>(0);
  const [teamRadioBanner, setTeamRadioBanner] = useState<{
    text: string;
    variant: 'info' | 'warning' | 'box' | 'sc';
  } | null>(null);

  const handleDnfFastSimulateRest = useCallback(() => {
    skipToFinishRef.current = true;
    racePausedForDnfRef.current = false;
    setPlayerDnfModal(null);
  }, []);

  const handleDnfContinueWatching = useCallback(() => {
    if (playerDnfModal?.survivingCarSlot) {
      setActiveControlledCarSlot(playerDnfModal.survivingCarSlot);
    }
    racePausedForDnfRef.current = false;
    setPlayerDnfModal(null);
  }, [playerDnfModal]);

  useEffect(() => {
    activeControlledCarSlotRef.current = activeControlledCarSlot;
  }, [activeControlledCarSlot]);

  const getTireTempStatus = (tempC: number): {
    state: TireTempState;
    label: string;
    detail: string;
    badgeClass: string;
  } => {
    if (tempC < 80) {
      return {
        state: 'cold',
        label: `❄️ ${tempC}°C FRIO`,
        detail: '+0.30s/v · -15% Aderência (Use Ataque ou Boost ERS p/ aquecer)',
        badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/50',
      };
    }
    if (tempC > 108) {
      return {
        state: 'hot',
        label: `🌡️ ${tempC}°C QUENTE`,
        detail: '+0.20s/v · +25% Desgaste (Mude p/ Poupar p/ resfriar)',
        badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/50',
      };
    }
    return {
      state: 'optimal',
      label: `🔥 ${tempC}°C IDEAL`,
      detail: '-0.15s/v · Aderência Máxima',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
    };
  };

  const [qualifyingResults, setQualifyingResults] = useState<QualifyingResult[]>([]);
  const [isQualifyingRunning, setIsQualifyingRunning] = useState<boolean>(false);
  const [showQualiSummaryModal, setShowQualiSummaryModal] = useState<boolean>(false);
  const [isRacing, setIsRacing] = useState<boolean>(false);
  const [currentLap, setCurrentLap] = useState<number>(0);
  const [midLapPassed, setMidLapPassed] = useState<boolean>(false);
  const lapProgressRef = useRef<number>(0);
  const lapProgressListenerRef = useRef<((progress: number) => void) | null>(null);
  const [liveWeather, setLiveWeather] = useState<WeatherCondition>('Seco');
  const liveWeatherRef = useRef<WeatherCondition>('Seco');
  const [weatherChangeAlert, setWeatherChangeAlert] = useState<{
    lap: number;
    fromWeather: WeatherCondition;
    toWeather: WeatherCondition;
    recommendedTire: TireCompound;
    message: string;
  } | null>(null);
  const [racePositions, setRacePositions] = useState<LiveRaceCar[]>([]);
  const [liveTrackMap, setLiveTrackMap] = useState<Map<string, LiveTrackStandingEntry>>(() => new Map());
  const handleLiveTrackStandings = useCallback((entries: LiveTrackStandingEntry[]) => {
    if (!entries || entries.length === 0) return;
    setLiveTrackMap((prev) => {
      let changed = prev.size !== entries.length;
      if (!changed) {
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          const p = prev.get(e.driverName);
          if (!p || p.livePos !== e.livePos || p.liveGapStr !== e.liveGapStr) {
            changed = true;
            break;
          }
        }
      }
      if (!changed) return prev;
      const next = new Map<string, LiveTrackStandingEntry>();
      for (let i = 0; i < entries.length; i++) {
        next.set(entries[i].driverName, entries[i]);
      }
      return next;
    });
  }, []);
  const [raceEventsLog, setRaceEventsLog] = useState<RaceEvent[]>([]);
  const [postRaceResult, setPostRaceResult] = useState<{
    position: number;
    car2Position?: number;
    car1DriverName?: string;
    car2DriverName?: string;
    car1Points?: number;
    car2Points?: number;
    driverGrowthSummary?: {
      driverName: string;
      carSlot: 1 | 2;
      pos: number;
      points: number;
      xpGained: number;
      xpProgressAfter?: number;
      preferenceLabel?: string;
      xpReason?: string;
      atMaxPotential?: boolean;
      grewAttributes: string[];
    }[];
    xpGained?: number;
    xpRemaining?: number;
    xpReason?: string;
    autoGrewAttributes?: string[];
    autoPreferenceLabel?: string;
    teamFinanceBreakdown?: {
      fixedTvSponsor: number;
      sponsorRetainer: number;
      car1Name: string;
      car1Pos: number;
      car1Prize: number;
      car2Name: string;
      car2Pos: number;
      car2Prize: number;
      bonusAwards: number;
      driverPayrollCost: number;
      netProfit: number;
      newBalance: number;
    };
    points: number;
    prize: number;
    repGain: number;
    pitStops: number;
    podium: { driverName: string; teamId: string; gap: string; isPlayer: boolean }[];
    fastestLap?: { driverName: string; lapTime: string; isPlayer: boolean; lap?: number };
    mostOvertakes?: { driverName: string; count: number; isPlayer: boolean };
    fastestLapBonusWon?: boolean;
    mostOvertakesBonusWon?: boolean;
    highlights?: {
      id: string;
      title: string;
      lapLabel: string;
      badge: string;
      description: string;
      category: 'win_overtake' | 'fastest_lap' | 'overtake' | 'incident' | 'pit';
    }[];
    sponsorBonuses?: {
      name: string;
      logo: string;
      title: string;
      currentProgress: number;
      targetValue: number;
      isCompleted: boolean;
      achieved: boolean;
      rewardMoney: number;
      rewardXp: number;
      perRaceRetainer?: number;
    }[];
    totalSponsorMoney?: number;
    totalSponsorXp?: number;
  } | null>(null);
  const [highlightIndex, setHighlightIndex] = useState<number>(0);
  const [seasonEndRank, setSeasonEndRank] = useState<number>(1);
  const [isCareerPanelMinimized, setIsCareerPanelMinimized] = useState<boolean>(true);
  const playerGridPositionRef = useRef<number>(10);

  // Start-Line Animation States & Handlers
  const [startLineStage, setStartLineStage] = useState<'none' | 'grid_intro' | 'lights_count' | 'lights_out'>('none');
  const [redLightsCount, setRedLightsCount] = useState<number>(0);
  const [startViewMode, setStartViewMode] = useState<'isometric' | 'vertical'>('isometric');
  const startViewModeRef = useRef<'isometric' | 'vertical'>('isometric');
  const lightsTimerRef = useRef<any>(null);

  useEffect(() => {
    startViewModeRef.current = startViewMode;
  }, [startViewMode]);

  const driver = selectedSlotIndex !== null ? slots[selectedSlotIndex] : null;
  const isTeamCareerMode = Boolean(driver?.careerMode === 'team' && driver?.customTeam);

  // Returns the 10 active teams for a category (replacing the 10th AI team with the player's Custom Team in Modo Equipe)
  const getActiveCategoryTeams = (cat: MotorsportCategory, currentDriver?: Driver | null): Team[] => {
    const baseTeams = TEAMS.filter(t => t.category === cat);
    if (currentDriver?.careerMode === 'team' && currentDriver.customTeam) {
      const virtualTeam = getCustomTeamVirtualTeam(currentDriver.customTeam, cat);
      const withoutLast = baseTeams.slice(0, Math.max(1, baseTeams.length - 1));
      return [...withoutLast, virtualTeam];
    }
    return baseTeams;
  };

  const getDriverTeamColor = (teamId: string) => {
    if (!driver) return '#38bdf8';
    const catTeams = getActiveCategoryTeams(driver.category, driver);
    const found = catTeams.find(t => t.id === teamId);
    return found?.color || '#38bdf8';
  };

  const toggleQuickSound = () => {
    setGameSettings((prev) => {
      const nextEnabled = !prev.soundEnabled;
      const updated = { ...prev, soundEnabled: nextEnabled };
      if (!nextEnabled) {
        startLineAudio.stopAll();
      } else if (startLineStage === 'grid_intro') {
        startLineAudio.startGridIdle(updated.soundVolume, driver?.category || 'f1');
      }
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save sound toggle', e);
      }
      return updated;
    });
  };

  const startLightsCountdown = (initialCars: LiveRaceCar[], track: Track) => {
    setStartLineStage('lights_count');
    setRedLightsCount(1);

    if (gameSettings.soundEnabled) {
      startLineAudio.playRedLightStep(1, gameSettings.soundVolume, driver?.category || 'f1');
    }

    if (lightsTimerRef.current) {
      clearInterval(lightsTimerRef.current);
      clearTimeout(lightsTimerRef.current);
    }

    let count = 1;
    const interval = setInterval(() => {
      count += 1;
      if (count <= 5) {
        setRedLightsCount(count);
        if (gameSettings.soundEnabled) {
          startLineAudio.playRedLightStep(count, gameSettings.soundVolume, driver?.category || 'f1');
        }
        if (count === 5) {
          clearInterval(interval);
          const randomHold = 380 + Math.random() * 380;
          lightsTimerRef.current = setTimeout(() => {
            setRedLightsCount(0);
            setStartLineStage('lights_out');

            if (gameSettings.soundEnabled) {
              startLineAudio.playLightsOutAcceleration(gameSettings.soundVolume, driver?.category || 'f1');
            }

            if (startViewModeRef.current === 'isometric') {
              runLiveRaceSimulation(initialCars, track);
              lightsTimerRef.current = setTimeout(() => {
                startLineAudio.stopAll();
                setStartLineStage('none');
              }, 850);
            } else {
              lightsTimerRef.current = setTimeout(() => {
                startLineAudio.stopAll();
                setStartLineStage('none');
                runLiveRaceSimulation(initialCars, track);
              }, 1050);
            }
          }, randomHold);
        }
      }
    }, 500);

    lightsTimerRef.current = interval;
  };

  const skipStartLineAnimation = (initialCars: LiveRaceCar[], track: Track) => {
    if (lightsTimerRef.current) {
      clearInterval(lightsTimerRef.current);
      clearTimeout(lightsTimerRef.current);
    }
    startLineAudio.stopAll();
    setStartLineStage('none');
    setRedLightsCount(0);
    runLiveRaceSimulation(initialCars, track);
  };

  // Refs for real-time race loop access
  const autoPitModeRef = useRef<'conservador' | 'arriscado'>('conservador');
  const forcePitRef = useRef<boolean>(false);
  const forcePit2Ref = useRef<boolean>(false);
  const drivingStyleRef = useRef<'conservador' | 'equilibrado' | 'agressivo'>('equilibrado');
  const drivingStyle2Ref = useRef<'conservador' | 'equilibrado' | 'agressivo'>('equilibrado');
  const simSpeedRef = useRef<1 | 2 | 3>(simSpeed);
  const nextPitTireRef = useRef<TireCompound>('Duro');
  const nextPitTire2Ref = useRef<TireCompound>('Duro');
  const raceModeRef = useRef<RaceMode>('profissional');
  const raceIntervalRef = useRef<any>(null);
  const raceRafRef = useRef<number | null>(null);

  useEffect(() => {
    drivingStyleRef.current = drivingStyle;
  }, [drivingStyle]);

  useEffect(() => {
    drivingStyle2Ref.current = drivingStyle2;
  }, [drivingStyle2]);

  useEffect(() => {
    autoPitModeRef.current = autoPitMode;
  }, [autoPitMode]);

  useEffect(() => {
    simSpeedRef.current = simSpeed;
  }, [simSpeed]);

  useEffect(() => {
    nextPitTireRef.current = nextPitTire;
  }, [nextPitTire]);

  useEffect(() => {
    nextPitTire2Ref.current = nextPitTire2;
  }, [nextPitTire2]);

  const handleSetActiveDrivingStyle = (style: 'conservador' | 'equilibrado' | 'agressivo') => {
    if (isTeamCareerMode && activeControlledCarSlotRef.current === 2) {
      setDrivingStyle2(style);
      drivingStyle2Ref.current = style;
    } else {
      setDrivingStyle(style);
      drivingStyleRef.current = style;
    }
  };

  const handleSelectStartingTire = (compound: TireCompound) => {
    const defaultNext: TireCompound =
      compound === 'Chuva Leve' || compound === 'Chuva Pesada'
        ? compound
        : compound === 'Macio'
        ? 'Médio'
        : compound === 'Médio'
        ? 'Duro'
        : 'Médio';

    if (isTeamCareerMode && activeControlledCarSlotRef.current === 2) {
      setStartingTire2(compound);
      setNextPitTire2(defaultNext);
      nextPitTire2Ref.current = defaultNext;
    } else {
      setStartingTire(compound);
      setNextPitTire(defaultNext);
      nextPitTireRef.current = defaultNext;
    }
  };

  const handleSelectNextPitTire = (compound: TireCompound) => {
    if (isTeamCareerMode && activeControlledCarSlotRef.current === 2) {
      setNextPitTire2(compound);
      nextPitTire2Ref.current = compound;
    } else {
      setNextPitTire(compound);
      nextPitTireRef.current = compound;
    }
  };

  const handleToggleErsBoost = () => {
    const isCar2 = isTeamCareerMode && activeControlledCarSlotRef.current === 2;
    const targetArmedRef = isCar2 ? ersBoostArmed2Ref : ersBoostArmedRef;
    const setTargetArmed = isCar2 ? setErsBoostArmed2 : setErsBoostArmed;
    const targetBatRef = isCar2 ? ersBattery2Ref : ersBatteryRef;
    const carLabel = isTeamCareerMode ? ` (Carro #${isCar2 ? 2 : 1})` : '';

    if (targetArmedRef.current) {
      targetArmedRef.current = false;
      setTargetArmed(false);
      if (gameSettings.soundEnabled) {
        startLineAudio.playErsModeSound('neutral', gameSettings.soundVolume);
      }
      return;
    }
    if (targetBatRef.current < 25) {
      if (gameSettings.soundEnabled) {
        startLineAudio.playTeamRadioBeep(gameSettings.soundVolume, 'warning');
      }
      setTeamRadioBanner({
        text: `Rádio Engenheiro${carLabel}: Precisa de pelo menos 25% de bateria para o Boost ERS. Deixe em Normal ou Poupar para carregar!`,
        variant: 'warning',
      });
      return;
    }
    targetArmedRef.current = true;
    setTargetArmed(true);
    if (gameSettings.soundEnabled) {
      startLineAudio.playErsModeSound('attack', gameSettings.soundVolume);
    }
    setTeamRadioBanner({
      text: `Rádio Engenheiro${carLabel}: ⚡ BOOST ERS armado! Próxima volta com potência elétrica máxima (-0.65s, bônus de ultrapassagem e aquecimento de pneus).`,
      variant: 'info',
    });
  };

  const handleToggleErsAuto = () => {
    const nextAuto = !ersAutoModeRef.current;
    ersAutoModeRef.current = nextAuto;
    setErsAutoMode(nextAuto);
    if (gameSettings.soundEnabled) {
      startLineAudio.playErsModeSound(nextAuto ? 'save' : 'neutral', gameSettings.soundVolume);
    }
    setTeamRadioBanner({
      text: nextAuto
        ? 'Rádio Engenheiro: 🤖 AUTO-ERS ligado! Vou disparar o Boost automaticamente em ultrapassagens, defesa, pneu frio ou nas 3 voltas finais.'
        : 'Rádio Engenheiro: Controle manual de Boost ERS reativado.',
      variant: 'info',
    });
  };

  const [driverStandings, setDriverStandings] = useState<DriverStanding[]>([]);
  const [constructorStandings, setConstructorStandings] = useState<ConstructorStanding[]>([]);

  const [aiNews, setAiNews] = useState<string>("Início da temporada no Kart! Escolha bem seus pneus na largada e busque o Top 3 do campeonato para subir à Fórmula 3.");
  const [loadingNews, setLoadingNews] = useState<boolean>(false);

  const getCategoryRivals = (cat: MotorsportCategory): RivalDriver[] => {
    if (cat === 'f1') return REAL_F1_DRIVERS;
    if (cat === 'f2') return REAL_F2_DRIVERS;
    if (cat === 'f3') return REAL_F3_DRIVERS;
    return KART_RIVAL_DRIVERS;
  };

  useEffect(() => {
    if (driver) {
      initCategoryStandings(driver.category, driver);
    }
  }, [driver?.category, selectedSlotIndex]);

  // Reset starting tire, next pit tire, and driving style to category-valid defaults when track or category changes
  useEffect(() => {
    if (!driver) return;
    const catRules = CATEGORY_RULES[driver.category];
    setStartingTire('Médio');
    setStartingTire2('Médio');
    const defaultNextPit: TireCompound =
      driver.category === 'kart'
        ? 'Médio'
        : driver.category === 'f3'
        ? 'Macio'
        : 'Duro';
    setNextPitTire(defaultNextPit);
    nextPitTireRef.current = defaultNextPit;
    setNextPitTire2(defaultNextPit);
    nextPitTire2Ref.current = defaultNextPit;
    if (
      catRules.allowedDrivingStyles.length === 0 ||
      !catRules.allowedDrivingStyles.includes(drivingStyleRef.current)
    ) {
      setDrivingStyle('equilibrado');
      drivingStyleRef.current = 'equilibrado';
      setDrivingStyle2('equilibrado');
      drivingStyle2Ref.current = 'equilibrado';
    }
  }, [currentRaceIndex, driver?.category, selectedSlotIndex]);

  // Enforces strictly 2 drivers per team (10 teams x 2 drivers = 20 drivers on grid)
  const normalizeCategoryDriverStandings = (
    cat: MotorsportCategory,
    currentDriver: Driver,
    existingStandings?: DriverStanding[]
  ): DriverStanding[] => {
    const catTeams = getActiveCategoryTeams(cat, currentDriver);
    const validTeamIds = new Set(catTeams.map(t => t.id));
    const playerTeamId =
      currentDriver.careerMode === 'team' && currentDriver.customTeam
        ? currentDriver.customTeam.teamId
        : validTeamIds.has(currentDriver.teamId)
        ? currentDriver.teamId
        : catTeams[0]?.id || currentDriver.teamId;

    const rivals = getCategoryRivals(cat);
    const existingMap = new Map<string, DriverStanding>();
    (existingStandings || []).forEach(ds => {
      existingMap.set(ds.driverName, ds);
    });

    const teamCounts: Record<string, number> = {};
    catTeams.forEach(t => {
      teamCounts[t.id] = 0;
    });

    const result: DriverStanding[] = [];

    if (currentDriver.careerMode === 'team' && currentDriver.customTeam) {
      const [drv1, drv2] = currentDriver.customTeam.hiredDrivers;
      [drv1, drv2].forEach(hired => {
        if (!hired) return;
        const prev = existingMap.get(hired.name);
        result.push({
          driverName: hired.name,
          teamId: playerTeamId,
          points: prev?.points ?? hired.seasonStats?.points ?? 0,
          wins: prev?.wins ?? hired.seasonStats?.wins ?? 0,
          podiums: prev?.podiums ?? hired.seasonStats?.podiums ?? 0,
        });
      });
      teamCounts[playerTeamId] = 2;
    } else {
      const existingPlayer = existingMap.get(currentDriver.name);
      result.push({
        driverName: currentDriver.name,
        teamId: playerTeamId,
        points: existingPlayer?.points ?? 0,
        wins: existingPlayer?.wins ?? 0,
        podiums: existingPlayer?.podiums ?? 0,
      });
      teamCounts[playerTeamId] = 1;
    }

    const playerDriverNames = new Set(result.map(r => r.driverName));

    // Add rival drivers while strictly capping each team at 2 drivers total
    for (const rd of rivals) {
      if (playerDriverNames.has(rd.name)) continue;
      let targetTeamId = validTeamIds.has(rd.teamId) ? rd.teamId : catTeams[0].id;
      if ((teamCounts[targetTeamId] || 0) >= 2) {
        const openTeam = catTeams.find(t => (teamCounts[t.id] || 0) < 2);
        if (!openTeam) continue;
        targetTeamId = openTeam.id;
      }
      if ((teamCounts[targetTeamId] || 0) < 2) {
        const prev = existingMap.get(rd.name);
        result.push({
          driverName: rd.name,
          teamId: targetTeamId,
          points: prev?.points ?? 0,
          wins: prev?.wins ?? 0,
          podiums: prev?.podiums ?? 0,
        });
        teamCounts[targetTeamId] = (teamCounts[targetTeamId] || 0) + 1;
      }
    }

    return result;
  };

  const initCategoryStandings = (cat: MotorsportCategory, currentDriver: Driver) => {
    const catTeams = getActiveCategoryTeams(cat, currentDriver);
    const dStandings = normalizeCategoryDriverStandings(cat, currentDriver);
    setDriverStandings(dStandings);

    const cStandings: ConstructorStanding[] = catTeams.map(t => ({
      teamId: t.id,
      points: 0,
      wins: 0
    }));
    setConstructorStandings(cStandings);
  };

  // Request persistent browser cache and recover from CacheStorage / IndexedDB if localStorage was cleared
  useEffect(() => {
    void requestPersistentBrowserCache();
    void testFirestoreConnection();
    let mounted = true;
    recoverSlotsFromBrowserCacheIfNeeded(slots).then(recovered => {
      if (mounted && recovered) {
        setSlots(recovered);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Listen to Firebase Auth state and merge local + cloud saves upon login
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      console.warn('Redirect auth result check:', err);
    });
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setCloudSyncStatus('idle');
        return;
      }

      setHasEnteredPaddockGate(true);
      try {
        localStorage.setItem('apex_gp_active_session_v1', 'true');
      } catch (e) {
        console.error('Failed to persist active session flag', e);
      }

      setCloudSyncStatus('syncing');
      isCloudHydratingRef.current = true;
      try {
        const result = await syncWithCloudOnLogin(
          user,
          slotsRef.current,
          settingsRef.current,
          lastDeletedDriverSlot
        );
        setSlots(result.slots);
        saveSlotsToBrowserCache(result.slots);
        setGameSettings(result.settings);
        setIsWidescreenMode(result.settings.isWidescreenMode);
        setSimSpeed(result.settings.simulationSpeed);
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(result.settings));
        } catch (e) {
          console.error('Erro ao salvar configurações sincronizadas', e);
        }
        if (result.lastDeletedDriverSlot) {
          setLastDeletedDriverSlot(result.lastDeletedDriverSlot);
        }
        setLastCloudSyncAt(result.syncedAt);
        setCloudSyncStatus('synced');
        if (result.restoredFromCloud) {
          triggerSaveToast('☁️ Progresso da conta Google sincronizado e mesclado com sucesso!');
        }
      } catch (err) {
        console.error('Falha ao sincronizar com o Firebase Firestore:', err);
        setCloudSyncStatus('error');
      } finally {
        setTimeout(() => {
          isCloudHydratingRef.current = false;
        }, 400);
      }
    });

    return () => unsubscribe();
  }, []);

  // Persist all driver slots automatically into Browser Cache (localStorage + CacheStorage + IndexedDB)
  useEffect(() => {
    saveSlotsToBrowserCache(slots);
  }, [slots]);

  // Automatically sync changes to Cloud Firestore when logged in (debounced)
  useEffect(() => {
    if (!currentUser || isCloudHydratingRef.current) return;
    const timer = setTimeout(async () => {
      try {
        setCloudSyncStatus('syncing');
        const syncedIso = await saveProgressToCloud(
          currentUser,
          slots,
          gameSettings,
          lastDeletedDriverSlot
        );
        setLastCloudSyncAt(syncedIso);
        setCloudSyncStatus('synced');
      } catch (err) {
        console.error('Erro ao salvar automaticamente na nuvem:', err);
        setCloudSyncStatus('error');
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [currentUser, slots, gameSettings, lastDeletedDriverSlot]);

  const handleGoogleSignIn = async (): Promise<{
    ok: boolean;
    errorCode?: string;
    errorMessage?: string;
    unauthorizedDomain?: string;
    projectId?: string;
  }> => {
    try {
      setCloudSyncStatus('syncing');
      await signInWithPopup(auth, googleProvider);
      try {
        localStorage.setItem('apex_gp_active_session_v1', 'true');
      } catch (e) {
        console.error('Failed to save active session flag', e);
      }
      setHasEnteredPaddockGate(true);
      triggerSaveToast('☁️ Conectado com Google! Sincronizando carreira na nuvem...');
      return { ok: true };
    } catch (err: any) {
      setCloudSyncStatus('idle');
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, errorCode: code };
      }
      if (code === 'auth/popup-blocked' && typeof window !== 'undefined' && window.self === window.top) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return { ok: true };
        } catch (redirectErr) {
          console.error('Erro no fallback signInWithRedirect:', redirectErr);
        }
      }
      const currentHost =
        (typeof window !== 'undefined' && window.location?.hostname) || 'rafaelnel.github.io';
      if (code === 'auth/unauthorized-domain') {
        const msg = `O domínio "${currentHost}" ainda não foi autorizado no Firebase Authentication.`;
        triggerSaveToast(`⚠️ Adicione ${currentHost} em Domínios Autorizados no Firebase Console.`, 'autosave');
        return {
          ok: false,
          errorCode: code,
          unauthorizedDomain: currentHost,
          projectId: firebaseConfig.projectId,
          errorMessage: msg,
        };
      }
      console.error('Erro ao fazer login com Google:', err);
      triggerSaveToast('⚠️ Não foi possível concluir o login com Google.', 'autosave');
      return {
        ok: false,
        errorCode: code,
        errorMessage: 'Não foi possível concluir o login com Google. Verifique bloqueadores de pop-up ou tente o Modo Local.',
      };
    }
  };

  const handleEmailAuth = async (
    mode: 'login' | 'register',
    email: string,
    password: string,
    displayName?: string
  ): Promise<{ ok: boolean; errorMessage?: string }> => {
    try {
      setCloudSyncStatus('syncing');
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (displayName && cred.user) {
          await updateProfile(cred.user, { displayName });
        }
        try {
          localStorage.setItem('apex_gp_active_session_v1', 'true');
        } catch (e) {
          console.error('Failed to save active session flag', e);
        }
        setHasEnteredPaddockGate(true);
        triggerSaveToast('☁️ Conta criada com E-mail! Sincronizando carreira na nuvem...');
        return { ok: true };
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        try {
          localStorage.setItem('apex_gp_active_session_v1', 'true');
        } catch (e) {
          console.error('Failed to save active session flag', e);
        }
        setHasEnteredPaddockGate(true);
        triggerSaveToast('☁️ Conectado com E-mail! Sincronizando carreira na nuvem...');
        return { ok: true };
      }
    } catch (err: any) {
      setCloudSyncStatus('idle');
      const code = err?.code || '';
      console.error('Erro na autenticação por e-mail:', code, err);
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        return { ok: false, errorMessage: 'E-mail ou senha incorretos, ou conta ainda não cadastrada.' };
      }
      if (code === 'auth/email-already-in-use') {
        return { ok: false, errorMessage: 'Este e-mail já está em uso. Alterne para a aba "Entrar".' };
      }
      if (code === 'auth/weak-password') {
        return { ok: false, errorMessage: 'A senha é muito fraca. Escolha uma senha com pelo menos 6 caracteres.' };
      }
      if (code === 'auth/invalid-email') {
        return { ok: false, errorMessage: 'Formato de e-mail inválido.' };
      }
      if (code === 'auth/operation-not-allowed') {
        return {
          ok: false,
          errorMessage:
            'O login com E-mail/Senha (operation-not-allowed) ainda não está ativado no console do projeto Firebase. Você pode vincular seu e-mail no Modo Local abaixo ou entrar com Google.'
        };
      }
      return {
        ok: false,
        errorMessage: 'Não foi possível autenticar com e-mail no momento. Verifique sua conexão ou tente outra opção.'
      };
    }
  };

  const handleResetEmailPassword = async (email: string): Promise<{ ok: boolean; message: string }> => {
    try {
      await sendPasswordResetEmail(auth, email);
      return {
        ok: true,
        message: `Link de redefinição de senha enviado para ${email}! Verifique sua caixa de entrada.`
      };
    } catch (err: any) {
      console.error('Erro ao enviar redefinição de senha:', err);
      return {
        ok: false,
        message: 'Não foi possível enviar o e-mail de redefinição. Verifique se o endereço está correto.'
      };
    }
  };

  const handlePlayLocally = (customLocalEmailProfile?: { name: string; email: string }) => {
    if (customLocalEmailProfile) {
      setLocalEmailProfile(customLocalEmailProfile);
      try {
        localStorage.setItem('apex_gp_local_email_profile_v1', JSON.stringify(customLocalEmailProfile));
        localStorage.setItem('apex_gp_active_session_v1', 'true');
      } catch (e) {
        console.error('Failed to save local email profile', e);
      }
      triggerSaveToast(`🏁 Credencial Local (${customLocalEmailProfile.email}) ativada!`);
    } else {
      triggerSaveToast('🏁 Modo Local ativado! Progresso salvo no cache deste navegador.');
    }
    setHasEnteredPaddockGate(true);
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOut(auth);
      setCurrentUser(null);
      setLocalEmailProfile(null);
      try {
        localStorage.removeItem('apex_gp_local_email_profile_v1');
        localStorage.removeItem('apex_gp_active_session_v1');
      } catch (e) {
        console.error('Failed to remove session keys', e);
      }
      setCloudSyncStatus('idle');
      setIsSettingsOpen(false);
      setGameState('title');
      setHasEnteredPaddockGate(false);
      triggerSaveToast('🔌 Conta desconectada. Seus dados continuam salvos neste navegador.');
    } catch (err) {
      console.error('Erro ao desconectar conta:', err);
    }
  };

  const handleForceCloudSync = async () => {
    if (!currentUser) return;
    try {
      setCloudSyncStatus('syncing');
      const result = await syncWithCloudOnLogin(
        currentUser,
        slots,
        gameSettings,
        lastDeletedDriverSlot
      );
      setSlots(result.slots);
      saveSlotsToBrowserCache(result.slots);
      const syncedIso = await saveProgressToCloud(
        currentUser,
        result.slots,
        gameSettings,
        lastDeletedDriverSlot
      );
      setLastCloudSyncAt(syncedIso);
      setCloudSyncStatus('synced');
      triggerSaveToast('☁️ Nuvem sincronizada com sucesso!');
    } catch (err) {
      console.error('Erro ao sincronizar manualmente:', err);
      setCloudSyncStatus('error');
      triggerSaveToast('⚠️ Erro ao sincronizar com a nuvem.', 'autosave');
    }
  };

  // Automatically keep the active slot synchronized in cache whenever season, race index, XP, or standings change
  useEffect(() => {
    if (selectedSlotIndex === null) return;
    setSlots(prevSlots => {
      const current = prevSlots[selectedSlotIndex];
      if (!current) return prevSlots;
      const sameSeason = current.currentSeason === currentSeason;
      const sameRace = current.currentRaceIndex === currentRaceIndex;
      const sameXp = current.trainingPoints === trainingPoints;
      const sameDriverStandings = current.savedDriverStandings === driverStandings;
      const sameConstructorStandings = current.savedConstructorStandings === constructorStandings;

      if (sameSeason && sameRace && sameXp && sameDriverStandings && sameConstructorStandings) {
        return prevSlots;
      }

      const copy = [...prevSlots];
      copy[selectedSlotIndex] = {
        ...current,
        currentSeason,
        currentRaceIndex,
        trainingPoints,
        savedDriverStandings: driverStandings,
        savedConstructorStandings: constructorStandings,
        lastSaved: new Date().toISOString()
      };
      return copy;
    });
  }, [selectedSlotIndex, currentSeason, currentRaceIndex, trainingPoints, driverStandings, constructorStandings]);

  // Flush browser cache when tab is hidden or closed
  useEffect(() => {
    const flushCache = () => {
      saveSlotsToBrowserCache(slots);
    };
    window.addEventListener('beforeunload', flushCache);
    document.addEventListener('visibilitychange', flushCache);
    return () => {
      window.removeEventListener('beforeunload', flushCache);
      document.removeEventListener('visibilitychange', flushCache);
    };
  }, [slots]);

  const selectDriverSlot = (index: number) => {
    const chosen = slots[index];
    if (!chosen) return;
    if (!chosen.activeSponsors || chosen.activeSponsors.length === 0) {
      chosen.activeSponsors = [SPONSOR_CONTRACTS[0], SPONSOR_CONTRACTS[1]];
    }
    if (!chosen.sponsorshipEarnings) {
      chosen.sponsorshipEarnings = { money: 0, xp: 0, completedCount: 0 };
    }
    setSelectedSlotIndex(index);
    raceModeRef.current = 'profissional';
    if (chosen.currentSeason) setCurrentSeason(chosen.currentSeason);
    if (typeof chosen.currentRaceIndex === 'number') setCurrentRaceIndex(chosen.currentRaceIndex);
    if (typeof chosen.trainingPoints === 'number') setTrainingPoints(chosen.trainingPoints);
    if (chosen.savedDriverStandings && chosen.savedDriverStandings.length > 0) {
      setDriverStandings(
        normalizeCategoryDriverStandings(chosen.category, chosen, chosen.savedDriverStandings)
      );
    } else {
      initCategoryStandings(chosen.category, chosen);
    }
    const catTeams = getActiveCategoryTeams(chosen.category, chosen);
    if (chosen.savedConstructorStandings && chosen.savedConstructorStandings.length > 0) {
      const existingCMap = new Map(chosen.savedConstructorStandings.map(c => [c.teamId, c]));
      setConstructorStandings(
        catTeams.map(t => ({
          teamId: t.id,
          points: existingCMap.get(t.id)?.points ?? 0,
          wins: existingCMap.get(t.id)?.wins ?? 0,
        }))
      );
    } else {
      setConstructorStandings(catTeams.map(t => ({ teamId: t.id, points: 0, wins: 0 })));
    }
    setActiveControlledCarSlot(1);
    activeControlledCarSlotRef.current = 1;
    setGameState('hub');
  };

  // Step 1 of deletion: open confirmation modal
  const handleDeleteSlot = (index: number) => {
    setDeletingSlotIndex(index);
  };

  // Step 2 of deletion: execute deletion and save copy to lastDeletedDriverSlot
  const confirmDeleteSlot = () => {
    if (deletingSlotIndex === null) return;
    const slotToDel = slots[deletingSlotIndex];
    if (slotToDel) {
      setLastDeletedDriverSlot({
        slotIndex: deletingSlotIndex,
        driver: { ...slotToDel }
      });
    }
    const newSlots = [...slots];
    newSlots[deletingSlotIndex] = null;
    setSlots(newSlots);
    if (selectedSlotIndex === deletingSlotIndex) {
      setSelectedSlotIndex(null);
    }
    setDeletingSlotIndex(null);
  };

  // Restore the last deleted driver back to their slot or first available empty slot
  const handleRestoreLastDeletedDriver = () => {
    if (!lastDeletedDriverSlot) return;
    const targetIdx = slots[lastDeletedDriverSlot.slotIndex] === null
      ? lastDeletedDriverSlot.slotIndex
      : slots.findIndex(s => s === null);

    if (targetIdx === -1) {
      triggerSaveToast('⚠️ Todos os slots estão ocupados. Apague ou libere um slot para restaurar.', 'autosave');
      return;
    }

    const newSlots = [...slots];
    newSlots[targetIdx] = { ...lastDeletedDriverSlot.driver, id: targetIdx };
    setSlots(newSlots);
    setLastDeletedDriverSlot(null);
  };

  // Save notification toast state
  const [saveToast, setSaveToast] = useState<{ message: string; type: 'save' | 'autosave' } | null>(null);

  const triggerSaveToast = (message: string, type: 'save' | 'autosave' = 'save') => {
    setSaveToast({ message, type });
    setTimeout(() => setSaveToast(null), 3800);
  };

  // Option to save active driver state and return to driver selection menu at any time
  const handleSaveAndReturnToMenu = () => {
    if (selectedSlotIndex !== null) {
      setSlots(prevSlots => {
        const copy = [...prevSlots];
        if (copy[selectedSlotIndex]) {
          copy[selectedSlotIndex] = {
            ...copy[selectedSlotIndex]!,
            currentSeason,
            currentRaceIndex,
            trainingPoints,
            raceMode: 'profissional',
            savedDriverStandings: driverStandings,
            savedConstructorStandings: constructorStandings,
            lastSaved: new Date().toISOString()
          };
        }
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
        } catch (e) {
          console.error('Falha ao salvar slot no localStorage', e);
        }
        return copy;
      });
    }
    triggerSaveToast('💾 Jogo e carreira salvos com sucesso! Voltando ao menu de pilotos...');
    setIsSettingsOpen(false);
    setGameState('title');
  };

  const handleCreateDriver = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    if (creationCareerMode === 'team') {
      const teamName = (formData.get('teamName') as string) || newTeamName || 'Apex Brasil Racing';
      const shortName = ((formData.get('teamShortName') as string) || newTeamShortName || 'APX').toUpperCase().slice(0, 3);
      const founderName = (formData.get('founderName') as string) || newTeamFounderName || 'Roberto Silva';
      const nationality = (formData.get('nationality') as string) || 'Brasil 🇧🇷';
      const startCat: MotorsportCategory = newTeamStartCategory;

      const catCandidates = DRIVER_MARKET_POOL.filter(c => c.category === startCat);
      const cand1 = DRIVER_MARKET_POOL.find(c => c.id === newTeamDriver1Id) || catCandidates[0] || DRIVER_MARKET_POOL[0];
      const cand2 =
        DRIVER_MARKET_POOL.find(c => c.id === newTeamDriver2Id && c.id !== cand1.id) ||
        catCandidates.find(c => c.id !== cand1.id) ||
        DRIVER_MARKET_POOL[1];

      const contract1 = buildContractFromCandidate(cand1, newTeamContractYears, 2026);
      const contract2 = buildContractFromCandidate(cand2, newTeamContractYears, 2026);

      const customTeamId = `custom_team_slot_${creatingSlotId}`;
      const baseStartingBudget = startCat === 'f3' ? 4.5 : 2.6;
      const totalSigningCost = Number((cand1.signingBonus + cand2.signingBonus).toFixed(2));
      const initialMoney = Number(Math.max(1.2, baseStartingBudget - totalSigningCost).toFixed(2));

      const customTeamData: CustomTeamCareerData = {
        teamId: customTeamId,
        teamName,
        shortName,
        founderName,
        nationality,
        primaryColor: newTeamPrimaryColor,
        secondaryColor: newTeamSecondaryColor,
        departments: {
          motor: 1,
          aero: 1,
          chassi: 1,
          box: 1,
          centroTreino: 1
        },
        hiredDrivers: [contract1, contract2]
      };

      const avgAttrs: DriverAttributes = {
        speed: Math.round((contract1.attributes.speed + contract2.attributes.speed) / 2),
        overtaking: Math.round((contract1.attributes.overtaking + contract2.attributes.overtaking) / 2),
        defense: Math.round((contract1.attributes.defense + contract2.attributes.defense) / 2),
        consistency: Math.round((contract1.attributes.consistency + contract2.attributes.consistency) / 2),
        starts: Math.round((contract1.attributes.starts + contract2.attributes.starts) / 2)
      };

      const initialSeasonAutosave: SeasonAutosave = {
        season: 2026,
        category: startCat,
        teamId: customTeamId,
        attributes: { ...avgAttrs },
        money: initialMoney,
        reputation: startCat === 'f3' ? 30 : 20,
        savedAt: new Date().toISOString()
      };

      const newTeamCareerSlot: Driver = {
        id: creatingSlotId,
        name: teamName,
        nationality,
        helmetColor: newTeamPrimaryColor,
        helmetSecondaryColor: newTeamSecondaryColor,
        category: startCat,
        teamId: customTeamId,
        careerMode: 'team',
        customTeam: customTeamData,
        attributes: { ...avgAttrs },
        lockedAttributes: { ...avgAttrs },
        reputation: startCat === 'f3' ? 30 : 20,
        money: initialMoney,
        careerStats: { seasons: 1, races: 0, wins: 0, podiums: 0, poles: 0, championships: 0, points: 0 },
        seasonHistory: [],
        seasonAutosaves: [initialSeasonAutosave],
        seasonAttributeHistory: {
          0: { ...avgAttrs },
          1: { ...avgAttrs }
        },
        currentSeason: 2026,
        currentRaceIndex: 0,
        trainingPoints: 5,
        seasonGoals: getInitialSeasonGoals(),
        activeSponsors: getInitialSeasonGoals(),
        sponsorshipEarnings: { money: 0, xp: 0, completedCount: 0 },
        raceMode: 'profissional',
        lastSaved: new Date().toISOString()
      };

      raceModeRef.current = 'profissional';

      const newSlots = [...slots];
      newSlots[creatingSlotId] = newTeamCareerSlot;
      setSlots(newSlots);
      setSelectedSlotIndex(creatingSlotId);
      setIsCreatingDriver(false);
      setCurrentSeason(2026);
      setCurrentRaceIndex(0);
      setTrainingPoints(5);
      setActiveControlledCarSlot(1);
      activeControlledCarSlotRef.current = 1;
      initCategoryStandings(startCat, newTeamCareerSlot);
      setGameState('hub');
      triggerSaveToast(
        `🏎️ Escuderia ${teamName} fundada na ${startCat.toUpperCase()} com ${contract1.name} e ${contract2.name}!`,
        'autosave'
      );
      fetchAiNews(
        `A nova escuderia ${teamName} (${nationality}), liderada por ${founderName}, estreia na ${startCat.toUpperCase()} contratando a dupla ${contract1.name} e ${contract2.name} rumo à Fórmula 1!`
      );
      return;
    }

    const name = formData.get('driverName') as string || 'Lucas Serra';
    const nationality = formData.get('nationality') as string || 'Brasil 🇧🇷';

    const startingTeam =
      TEAMS.find(t => t.category === 'kart' && t.id === newDriverTeamId) ||
      TEAMS.find(t => t.category === 'kart')!;

    const initialAttrs = {
      speed: 48,
      overtaking: 47,
      defense: 48,
      consistency: 50,
      starts: 49,
    };

    const initialSeasonAutosave: SeasonAutosave = {
      season: 2026,
      category: 'kart',
      teamId: startingTeam.id,
      attributes: { ...initialAttrs },
      money: 0.2,
      reputation: 15,
      savedAt: new Date().toISOString()
    };

    const newDriver: Driver = {
      id: creatingSlotId,
      name,
      nationality,
      helmetColor: newHelmetPrimary,
      helmetSecondaryColor: newHelmetSecondary,
      category: 'kart',
      teamId: startingTeam.id,
      careerMode: 'driver',
      attributes: { ...initialAttrs },
      lockedAttributes: { ...initialAttrs },
      reputation: 15,
      money: 0.2,
      careerStats: { seasons: 1, races: 0, wins: 0, podiums: 0, poles: 0, championships: 0, points: 0 },
      seasonHistory: [],
      seasonAutosaves: [initialSeasonAutosave],
      seasonAttributeHistory: {
        0: { ...initialAttrs },
        1: { ...initialAttrs }
      },
      currentSeason: 2026,
      currentRaceIndex: 0,
      trainingPoints: 5,
      seasonGoals: getInitialSeasonGoals(),
      activeSponsors: getInitialSeasonGoals(),
      sponsorshipEarnings: { money: 0, xp: 0, completedCount: 0 },
      raceMode: 'profissional',
      attributePreference: 'equilibrado',
      autoEvolveXp: true,
      lastSaved: new Date().toISOString()
    };

    raceModeRef.current = 'profissional';

    const newSlots = [...slots];
    newSlots[creatingSlotId] = newDriver;
    setSlots(newSlots);
    setSelectedSlotIndex(creatingSlotId);
    setIsCreatingDriver(false);
    setCurrentSeason(2026);
    setCurrentRaceIndex(0);
    setTrainingPoints(5);
    initCategoryStandings('kart', newDriver);
    setGameState('hub');
    setIsTutorialOpen(true);
    triggerSaveToast('⚡ Autosave: Início da Temporada 2026 (Kart) salvo automaticamente!', 'autosave');
    fetchAiNews(`O piloto ${name} (${nationality}) inicia sua carreira nas pistas de Kart pela ${startingTeam.name}.`);
  };

  // Team Mode Handlers: Sign Market Driver, Renew Contract, Upgrade Department, Update Livery Colors
  const handleSignMarketDriver = (
    slotIndex: 0 | 1,
    candidate: MarketDriverCandidate,
    contractYears: 1 | 2 | 3,
    totalUpfrontCost: number
  ) => {
    if (!driver || !driver.customTeam) return;
    if (driver.money < totalUpfrontCost) {
      triggerSaveToast('⚠️ Orçamento insuficiente para pagar luvas e multa rescisória!', 'autosave');
      return;
    }

    const oldDriver = driver.customTeam.hiredDrivers[slotIndex];
    const newContract = buildContractFromCandidate(candidate, contractYears, currentSeason);

    const nextHired: [TeamContractDriver, TeamContractDriver] =
      slotIndex === 0
        ? [newContract, driver.customTeam.hiredDrivers[1]]
        : [driver.customTeam.hiredDrivers[0], newContract];

    const avgAttrs: DriverAttributes = {
      speed: Math.round((nextHired[0].attributes.speed + nextHired[1].attributes.speed) / 2),
      overtaking: Math.round((nextHired[0].attributes.overtaking + nextHired[1].attributes.overtaking) / 2),
      defense: Math.round((nextHired[0].attributes.defense + nextHired[1].attributes.defense) / 2),
      consistency: Math.round((nextHired[0].attributes.consistency + nextHired[1].attributes.consistency) / 2),
      starts: Math.round((nextHired[0].attributes.starts + nextHired[1].attributes.starts) / 2)
    };

    updateActiveDriver(prev => {
      if (!prev.customTeam) return prev;
      return {
        ...prev,
        money: Number(Math.max(0, prev.money - totalUpfrontCost).toFixed(2)),
        attributes: avgAttrs,
        lockedAttributes: avgAttrs,
        customTeam: {
          ...prev.customTeam,
          hiredDrivers: nextHired
        }
      };
    });

    setDriverStandings(prev =>
      prev.map(ds =>
        ds.driverName === oldDriver.name
          ? {
              ...ds,
              driverName: newContract.name,
              teamId: driver.customTeam!.teamId,
              points: 0,
              wins: 0,
              podiums: 0
            }
          : ds
      )
    );

    triggerSaveToast(
      `✍️ ${newContract.name} assinou contrato de ${contractYears} ${contractYears === 1 ? 'ano' : 'anos'} para o Carro #${slotIndex + 1}!`
    );
  };

  const handleRenewDriverContract = (slotIndex: 0 | 1, extraYears: 1 | 2, renewalCost: number) => {
    if (!driver || !driver.customTeam) return;
    if (driver.money < renewalCost) return;

    const targetDriver = driver.customTeam.hiredDrivers[slotIndex];
    const nextYears = targetDriver.contract.yearsRemaining + extraYears;
    const updatedDriverContract: TeamContractDriver = {
      ...targetDriver,
      contract: {
        ...targetDriver.contract,
        yearsRemaining: nextYears,
        buyoutFee: Number((targetDriver.contract.salaryPerSeason * nextYears * 0.75).toFixed(2))
      }
    };

    const nextHired: [TeamContractDriver, TeamContractDriver] =
      slotIndex === 0
        ? [updatedDriverContract, driver.customTeam.hiredDrivers[1]]
        : [driver.customTeam.hiredDrivers[0], updatedDriverContract];

    updateActiveDriver(prev => {
      if (!prev.customTeam) return prev;
      return {
        ...prev,
        money: Number(Math.max(0, prev.money - renewalCost).toFixed(2)),
        customTeam: {
          ...prev.customTeam,
          hiredDrivers: nextHired
        }
      };
    });

    triggerSaveToast(
      `📄 Contrato de ${targetDriver.name} (Carro #${slotIndex + 1}) renovado por +${extraYears} temporada!`
    );
  };

  const handleUpgradeDepartment = (deptKey: keyof TeamDepartments, cost: number) => {
    if (!driver || !driver.customTeam) return;
    const currentLvl = driver.customTeam.departments[deptKey];
    if (currentLvl >= 10 || driver.money < cost) return;

    const nextLvl = currentLvl + 1;
    const deptLabels: Record<keyof TeamDepartments, string> = {
      motor: 'Motor (Power Unit)',
      aero: 'Aerodinâmica',
      chassi: 'Chassi & Suspensão',
      box: 'Equipe de Box',
      centroTreino: 'Centro de Treino de Pilotos'
    };

    updateActiveDriver(prev => {
      if (!prev.customTeam) return prev;
      return {
        ...prev,
        money: Number(Math.max(0, prev.money - cost).toFixed(2)),
        customTeam: {
          ...prev.customTeam,
          departments: {
            ...prev.customTeam.departments,
            [deptKey]: nextLvl
          }
        }
      };
    });

    triggerSaveToast(`🔧 ${deptLabels[deptKey]} evoluído para o Nível ${nextLvl}/10!`);
  };

  const handleUpdateTeamColors = (primaryColor: string, secondaryColor: string) => {
    if (!driver || !driver.customTeam) return;
    updateActiveDriver(prev => {
      if (!prev.customTeam) return prev;
      return {
        ...prev,
        helmetColor: primaryColor,
        helmetSecondaryColor: secondaryColor,
        customTeam: {
          ...prev.customTeam,
          primaryColor,
          secondaryColor
        }
      };
    });
  };

  const getAttributePreferenceLabel = (pref?: AttributePreference): string => {
    switch (pref) {
      case 'speed':
        return 'Velocidade';
      case 'overtaking':
        return 'Ultrapassagem';
      case 'defense':
        return 'Defesa';
      case 'consistency':
        return 'Condução';
      case 'starts':
        return 'Largada';
      default:
        return 'Equilibrado';
    }
  };

  const applyAutoEvolutionToDriver = (
    baseAttrs: DriverAttributes,
    startingXp: number,
    pref: AttributePreference = 'equilibrado',
    raceHighlightAttr?: keyof DriverAttributes
  ): {
    nextAttrs: DriverAttributes;
    remainingXp: number;
    grewAttributes: string[];
  } => {
    const attrKeys: (keyof DriverAttributes)[] = [
      'speed',
      'overtaking',
      'defense',
      'consistency',
      'starts',
    ];
    const attrLabels: Record<keyof DriverAttributes, string> = {
      speed: 'Velocidade',
      overtaking: 'Ultrapassagem',
      defense: 'Defesa',
      consistency: 'Controle',
      starts: 'Largada',
    };

    const nextAttrs: DriverAttributes = { ...baseAttrs };
    let remainingXp = Math.max(0, startingXp);
    const gainsCount: Partial<Record<keyof DriverAttributes, number>> = {};

    let safetyIter = 0;
    while (safetyIter < 40) {
      safetyIter++;
      const currentSum =
        nextAttrs.speed +
        nextAttrs.overtaking +
        nextAttrs.defense +
        nextAttrs.consistency +
        nextAttrs.starts;
      if (currentSum >= 450) break;

      let targetKey: keyof DriverAttributes | null = null;

      if (pref !== 'equilibrado' && nextAttrs[pref] < 99) {
        const prefCost = getUpgradeCost(nextAttrs[pref]);
        // Save XP for the preferred attribute if player explicitly chose a preference
        if (remainingXp < prefCost) break;
        targetKey = pref;
      } else {
        const eligible = attrKeys.filter(k => nextAttrs[k] < 99);
        if (eligible.length === 0) break;
        eligible.sort((a, b) => {
          const diff = nextAttrs[a] - nextAttrs[b];
          if (Math.abs(diff) <= 1 && raceHighlightAttr) {
            if (a === raceHighlightAttr && b !== raceHighlightAttr) return -1;
            if (b === raceHighlightAttr && a !== raceHighlightAttr) return 1;
          }
          return diff;
        });
        const bestKey = eligible[0];
        const bestCost = getUpgradeCost(nextAttrs[bestKey]);
        if (remainingXp < bestCost) break;
        targetKey = bestKey;
      }

      if (!targetKey) break;
      const cost = getUpgradeCost(nextAttrs[targetKey]);
      if (remainingXp < cost) break;

      remainingXp -= cost;
      nextAttrs[targetKey] += 1;
      gainsCount[targetKey] = (gainsCount[targetKey] || 0) + 1;
    }

    const grewAttributes = (Object.entries(gainsCount) as [keyof DriverAttributes, number][])
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${attrLabels[k]} +${v}`);

    return { nextAttrs, remainingXp, grewAttributes };
  };

  const handleUpdateSoloDriverPreference = (pref: AttributePreference) => {
    if (!driver) return;
    updateActiveDriver(prev => ({
      ...prev,
      attributePreference: pref,
    }));
    triggerSaveToast(`🎯 Preferência de evolução automática definida para ${getAttributePreferenceLabel(pref)}!`);
  };

  const handleToggleAutoEvolveXp = () => {
    if (!driver) return;
    const nextEnabled = driver.autoEvolveXp === false;
    updateActiveDriver(prev => ({
      ...prev,
      autoEvolveXp: nextEnabled,
    }));
    triggerSaveToast(
      nextEnabled
        ? '✨ Evolução automática de XP ativada após cada corrida!'
        : '🛠️ Evolução automática pausada (modo manual ativo).'
    );
  };

  const handleApplyAutoEvolutionNow = () => {
    if (!driver || trainingPoints <= 0) return;
    const pref = driver.attributePreference || 'equilibrado';
    const { nextAttrs, remainingXp, grewAttributes } = applyAutoEvolutionToDriver(
      driver.attributes,
      trainingPoints,
      pref
    );
    if (grewAttributes.length === 0) {
      triggerSaveToast('XP insuficiente para subir o próximo nível na preferência atual.');
      return;
    }

    setTrainingPoints(remainingXp);
    updateActiveDriver(prev => {
      const prevHist = prev.seasonAttributeHistory || {
        0: { ...(prev.lockedAttributes || prev.attributes) },
      };
      return {
        ...prev,
        attributes: nextAttrs,
        seasonAttributeHistory: {
          ...prevHist,
          [currentRaceIndex + 1]: { ...nextAttrs },
        },
      };
    });
    triggerSaveToast(`✨ Evolução automática aplicada: ${grewAttributes.join(' · ')}`);
  };

  const updateActiveDriver = (updater: (prev: Driver) => Driver) => {
    if (selectedSlotIndex === null) return;
    setSlots(prevSlots => {
      const copy = [...prevSlots];
      if (copy[selectedSlotIndex]) {
        const updated = updater(copy[selectedSlotIndex]!);
        const goals = updated.seasonGoals || copy[selectedSlotIndex]?.seasonGoals || getInitialSeasonGoals();
        copy[selectedSlotIndex] = {
          ...updated,
          currentSeason: updated.currentSeason ?? currentSeason,
          currentRaceIndex: updated.currentRaceIndex ?? currentRaceIndex,
          trainingPoints: updated.trainingPoints ?? trainingPoints,
          raceMode: 'profissional',
          savedDriverStandings: updated.savedDriverStandings ?? driverStandings,
          savedConstructorStandings: updated.savedConstructorStandings ?? constructorStandings,
          seasonGoals: goals,
          activeSponsors: goals,
          sponsorshipEarnings: updated.sponsorshipEarnings ?? copy[selectedSlotIndex]?.sponsorshipEarnings ?? { money: 0, xp: 0, completedCount: 0 },
          lastSaved: new Date().toISOString()
        };
      }
      return copy;
    });
  };

  const calculateDriverAvg = (attrs: Driver['attributes']) => {
    const sum = attrs.speed + attrs.overtaking + attrs.defense + attrs.consistency + attrs.starts;
    return Number((sum / 5).toFixed(1));
  };

  const [claimedMilestoneToast, setClaimedMilestoneToast] = useState<{
    title: string;
    money: number;
    xp: number;
  } | null>(null);

  const getMilestoneCurrentValue = (m: CareerMilestone, currentDriver: Driver): number => {
    if (!currentDriver) return 0;
    switch (m.conditionType) {
      case 'podiums':
        return currentDriver.careerStats?.podiums || 0;
      case 'poles':
        return currentDriver.careerStats?.poles || 0;
      case 'wins':
        return currentDriver.careerStats?.wins || 0;
      case 'races':
        return currentDriver.careerStats?.races || 0;
      case 'championships':
        return currentDriver.careerStats?.championships || 0;
      case 'driver_ovr':
        return Math.floor(calculateDriverAvg(currentDriver.attributes));
      case 'money':
        return Math.floor(currentDriver.money);
      case 'category_f1':
        return currentDriver.category === 'f1' ? 1 : 0;
      default:
        return 0;
    }
  };

  const claimMilestoneReward = (milestoneId: string) => {
    if (!driver) return;
    const milestone = CAREER_MILESTONES.find(m => m.id === milestoneId);
    if (!milestone) return;

    const currentVal = getMilestoneCurrentValue(milestone, driver);
    if (currentVal < milestone.targetValue) return;

    const alreadyClaimed = (driver.claimedMilestones || []).includes(milestoneId);
    if (alreadyClaimed) return;

    const updatedClaimed = [...(driver.claimedMilestones || []), milestoneId];

    updateActiveDriver(prev => ({
      ...prev,
      money: Number((prev.money + milestone.rewardMoney).toFixed(1)),
      claimedMilestones: updatedClaimed
    }));

    setTrainingPoints(prev => prev + milestone.rewardXp);

    setClaimedMilestoneToast({
      title: milestone.title,
      money: milestone.rewardMoney,
      xp: milestone.rewardXp
    });

    setTimeout(() => {
      setClaimedMilestoneToast(null);
    }, 4000);
  };

  const claimableMilestonesCount = driver ? CAREER_MILESTONES.filter(m => {
    const isClaimed = (driver.claimedMilestones || []).includes(m.id);
    if (isClaimed) return false;
    const currentVal = getMilestoneCurrentValue(m, driver);
    return currentVal >= m.targetValue;
  }).length : 0;

  const getDriverEffectiveAttributes = (baseAttrs: Driver['attributes'], teamId: string) => {
    const catTeams = driver ? getActiveCategoryTeams(driver.category, driver) : TEAMS;
    const team = catTeams.find(t => t.id === teamId) || TEAMS.find(t => t.id === teamId) || TEAMS[0];
    const b = team.attributeBonuses || {};
    return {
      speed: Math.min(99, baseAttrs.speed + (b.speed || 0)),
      overtaking: Math.min(99, baseAttrs.overtaking + (b.overtaking || 0)),
      defense: Math.min(99, baseAttrs.defense + (b.defense || 0)),
      consistency: Math.min(99, baseAttrs.consistency + (b.consistency || 0)),
      starts: Math.min(99, baseAttrs.starts + (b.starts || 0))
    };
  };

  const toggleSponsorContract = (contract: SponsorContract) => {
    if (!driver) return;
    const currentActive = driver.activeSponsors || [];
    const isAlreadyActive = currentActive.some(c => c.id === contract.id);

    let updatedActive: SponsorContract[];
    if (isAlreadyActive) {
      updatedActive = currentActive.filter(c => c.id !== contract.id);
    } else {
      const contractToAdd: SponsorContract = {
        ...contract,
        currentProgress: 0,
        isCompleted: false
      };
      if (currentActive.length >= 2) {
        updatedActive = [currentActive[1], contractToAdd];
      } else {
        updatedActive = [...currentActive, contractToAdd];
      }
    }

    updateActiveDriver(prev => ({
      ...prev,
      activeSponsors: updatedActive
    }));
  };

  const getUpgradeCost = (val: number) => (val >= 80 ? 4 : val >= 65 ? 3 : 2);

  const upgradeAttribute = (attr: keyof Driver['attributes']) => {
    if (!driver) return;
    const currentVal = driver.attributes[attr];
    const cost = getUpgradeCost(currentVal);
    const sum = driver.attributes.speed + driver.attributes.overtaking + driver.attributes.defense + driver.attributes.consistency + driver.attributes.starts;

    if (trainingPoints < cost) return;
    if (currentVal >= 99) return;
    if (sum >= 450) return;

    setTrainingPoints(prev => prev - cost);
    updateActiveDriver(prev => {
      const nextAttrs = {
        ...prev.attributes,
        [attr]: prev.attributes[attr] + 1
      };
      const prevHist = prev.seasonAttributeHistory || {
        0: { ...(prev.lockedAttributes || prev.attributes) }
      };
      return {
        ...prev,
        attributes: nextAttrs,
        seasonAttributeHistory: {
          ...prevHist,
          [currentRaceIndex + 1]: { ...nextAttrs }
        }
      };
    });
  };

  const downgradeAttribute = (attr: keyof Driver['attributes']) => {
    if (!driver) return;
    const currentVal = driver.attributes[attr];

    if (currentVal <= 40) return;

    const refund = getUpgradeCost(currentVal - 1);
    setTrainingPoints(prev => prev + refund);
    updateActiveDriver(prev => {
      const nextAttrs = {
        ...prev.attributes,
        [attr]: prev.attributes[attr] - 1
      };
      const prevHist = prev.seasonAttributeHistory || {
        0: { ...(prev.lockedAttributes || prev.attributes) }
      };
      return {
        ...prev,
        attributes: nextAttrs,
        seasonAttributeHistory: {
          ...prevHist,
          [currentRaceIndex + 1]: { ...nextAttrs }
        }
      };
    });
  };

  const resetPendingUpgrades = () => {
    if (!driver || !driver.lockedAttributes) return;
    let totalRefund = 0;
    const keys: (keyof Driver['attributes'])[] = ['speed', 'overtaking', 'defense', 'consistency', 'starts'];
    keys.forEach(k => {
      const curr = driver.attributes[k];
      const locked = driver.lockedAttributes[k];
      for (let v = locked; v < curr; v++) {
        totalRefund += getUpgradeCost(v);
      }
    });

    if (totalRefund === 0) return;
    setTrainingPoints(prev => prev + totalRefund);
    updateActiveDriver(prev => {
      const restored = { ...prev.lockedAttributes };
      const prevHist = prev.seasonAttributeHistory || { 0: { ...restored } };
      return {
        ...prev,
        attributes: restored,
        seasonAttributeHistory: {
          ...prevHist,
          [currentRaceIndex + 1]: { ...restored }
        }
      };
    });
  };

  const getDriverCombatStats = (driverName: string, teamId: string) => {
    const catTeams = driver ? getActiveCategoryTeams(driver.category, driver) : TEAMS;
    const team = catTeams.find(t => t.id === teamId) || TEAMS.find(t => t.id === teamId) || TEAMS[0];
    const tB = team.attributeBonuses || {};

    if (driver?.careerMode === 'team' && driver.customTeam) {
      const hired = driver.customTeam.hiredDrivers.find(hd => hd.name === driverName);
      if (hired) {
        const eff = getDriverEffectiveAttributes(hired.attributes, teamId);
        return {
          speedStat: eff.speed,
          overtakingStat: eff.overtaking,
          cornerStat: Math.round((eff.overtaking * 0.55) + (eff.consistency * 0.45)),
          defenseStat: eff.defense,
          consistencyStat: eff.consistency,
          startsStat: eff.starts,
          carPerf: team.carPerformance
        };
      }
    }

    if (driver && driverName === driver.name) {
      const eff = getDriverEffectiveAttributes(driver.attributes, teamId);
      return {
        speedStat: eff.speed,
        overtakingStat: eff.overtaking,
        cornerStat: Math.round((eff.overtaking * 0.55) + (eff.consistency * 0.45)),
        defenseStat: eff.defense,
        consistencyStat: eff.consistency,
        startsStat: eff.starts,
        carPerf: team.carPerformance
      };
    }
    const rivals = driver ? getCategoryRivals(driver.category) : REAL_F1_DRIVERS;
    const found = rivals.find(r => r.name === driverName);
    if (found) {
      const effSpeed = Math.min(99, found.speed + (tB.speed || 0));
      const effOvertaking = Math.min(99, found.cornering + (tB.overtaking || 0));
      const effDef = Math.min(99, found.defense + (tB.defense || 0));
      const effCons = Math.min(99, (found.consistency ?? found.cornering) + (tB.consistency || 0));
      const effStarts = Math.min(99, (found.starts ?? found.speed) + (tB.starts || 0));
      return {
        speedStat: effSpeed,
        overtakingStat: effOvertaking,
        cornerStat: Math.round((effOvertaking * 0.55) + (effCons * 0.45)),
        defenseStat: effDef,
        consistencyStat: effCons,
        startsStat: effStarts,
        carPerf: team.carPerformance
      };
    }
    return {
      speedStat: 60,
      overtakingStat: 60,
      cornerStat: 60,
      defenseStat: 60,
      consistencyStat: 60,
      startsStat: 60,
      carPerf: team.carPerformance
    };
  };

  // Start Qualifying Session (locks pending attribute upgrades)
  const startQualifying = () => {
    if (!driver) return;
    updateActiveDriver(prev => {
      const prevHist = prev.seasonAttributeHistory || {
        0: { ...(prev.lockedAttributes || prev.attributes) }
      };
      return {
        ...prev,
        lockedAttributes: { ...prev.attributes },
        seasonAttributeHistory: {
          ...prevHist,
          [currentRaceIndex + 1]: { ...prev.attributes }
        }
      };
    });
    setGameState('qualifying');
    setIsQualifyingRunning(true);

    const catTracks = TRACKS.filter(t => t.category === driver.category);
    const track = catTracks[currentRaceIndex] || catTracks[0];

    setTimeout(() => {
      const catDefaultQualiSec =
        driver.category === 'kart' ? 51.0 : driver.category === 'f3' ? 91.0 : driver.category === 'f2' ? 84.0 : 77.0;
      const baseSeconds = track.baseLapSec ? Math.max(30, track.baseLapSec - 1.0) : catDefaultQualiSec;
      const drawnForecast = buildRaceWeatherForecast(track, currentRaceIndex, currentSeason, raceModeRef.current);
      const effectiveWeather = drawnForecast.initialWeather;
      const isLightRain = effectiveWeather === 'Chuva Leve';
      const isHeavyRain = effectiveWeather === 'Chuva Pesada' || effectiveWeather === 'Chuva';
      const isWet = isLightRain || isHeavyRain;
      const weatherBaseDelta = isHeavyRain ? 5.2 : isLightRain ? 3.4 : effectiveWeather === 'Nublado' ? 0.35 : 0;
      const effStraightW = isWet ? track.straightWeight * 0.45 : track.straightWeight;
      const effCornerW = isWet ? track.cornerWeight * 1.6 : track.cornerWeight;

      const results: QualifyingResult[] = driverStandings.map(ds => {
        const isTeamCar1 =
          driver.careerMode === 'team' && driver.customTeam?.hiredDrivers[0]?.name === ds.driverName;
        const isTeamCar2 =
          driver.careerMode === 'team' && driver.customTeam?.hiredDrivers[1]?.name === ds.driverName;
        const isPlayer =
          driver.careerMode === 'team'
            ? isTeamCar1 || isTeamCar2
            : ds.driverName === driver.name;
        const playerCarSlot: 1 | 2 | undefined = isTeamCar1 ? 1 : isTeamCar2 ? 2 : isPlayer ? 1 : undefined;
        const hiredContract =
          isTeamCar1
            ? driver.customTeam?.hiredDrivers[0]
            : isTeamCar2
            ? driver.customTeam?.hiredDrivers[1]
            : undefined;

        const stats = getDriverCombatStats(ds.driverName, ds.teamId);
        const wetControlBonus = isWet ? ((stats.consistencyStat ?? stats.cornerStat) - 50) * 0.1 : 0;

        const trackWeightedSkill =
          stats.speedStat * effStraightW +
          stats.cornerStat * effCornerW +
          stats.defenseStat * track.defenseWeight +
          stats.carPerf * 0.35 +
          wetControlBonus;

        const maxPossible = 135;
        const delta = Math.max(0, maxPossible - trackWeightedSkill) * 0.085 + weatherBaseDelta + (Math.random() * 0.55);
        const rawTime = Number((baseSeconds + delta).toFixed(3));
        
        const mins = Math.floor(rawTime / 60);
        const secs = (rawTime % 60).toFixed(3).padStart(6, '0');
        const lapTime = mins > 0 ? `${mins}:${secs}` : `${secs}s`;

        return {
          driverName: ds.driverName,
          teamId: ds.teamId,
          lapTime,
          rawTime,
          isPlayer,
          playerCarSlot,
          helmetColor: hiredContract?.helmetColor || (isPlayer ? driver.helmetColor : undefined),
          helmetSecondaryColor:
            hiredContract?.helmetSecondaryColor || (isPlayer ? driver.helmetSecondaryColor : undefined),
        };
      });

      results.sort((a, b) => a.rawTime - b.rawTime);
      setQualifyingResults(results);
      setIsQualifyingRunning(false);
      setQualiViewMode('resumo_grid');
      setShowQualiSummaryModal(false);

      if (results[0]?.isPlayer) {
        updateActiveDriver(prev => ({
          ...prev,
          careerStats: { ...prev.careerStats, poles: prev.careerStats.poles + 1 }
        }));
      }
    }, 1000);
  };

  const triggerManualPitNow = () => {
    if (!isRacing) return;
    if (isTeamCareerMode && activeControlledCarSlotRef.current === 2) {
      const car2Name = driver?.customTeam?.hiredDrivers[1]?.name || 'Carro #2';
      setForcePitNextLap2(prev => {
        const nextVal = !prev;
        forcePit2Ref.current = nextVal;
        if (gameSettings.soundEnabled) {
          startLineAudio.playTeamRadioBeep(gameSettings.soundVolume, nextVal ? 'box' : 'info');
        }
        if (nextVal) {
          setTeamRadioBanner({
            text: `Rádio Box (#2 ${car2Name}): Confirmado! Box nesta volta para colocar pneus ${nextPitTire2Ref.current}!`,
            variant: 'box',
          });
        } else {
          setTeamRadioBanner({
            text: `Rádio Box (#2 ${car2Name}): Chamada de box cancelada! Permaneça na pista (Stay out)!`,
            variant: 'info',
          });
        }
        return nextVal;
      });
      return;
    }

    const car1Label = isTeamCareerMode
      ? ` (#1 ${driver?.customTeam?.hiredDrivers[0]?.name || 'Carro #1'})`
      : '';
    setForcePitNextLap(prev => {
      const nextVal = !prev;
      forcePitRef.current = nextVal;
      if (gameSettings.soundEnabled) {
        startLineAudio.playTeamRadioBeep(gameSettings.soundVolume, nextVal ? 'box' : 'info');
      }
      if (nextVal) {
        setTeamRadioBanner({
          text: `Rádio Box${car1Label}: Confirmado! Box nesta volta para colocar pneus ${nextPitTireRef.current}!`,
          variant: 'box',
        });
      } else {
        setTeamRadioBanner({
          text: `Rádio Box${car1Label}: Chamada de box cancelada! Permaneça na pista (Stay out)!`,
          variant: 'info',
        });
      }
      return nextVal;
    });
  };

  const startRaceFromQualifying = (launchMode: 'live' | 'quick_sim' = 'live') => {
    if (!driver) return;
    const isQuickSim = launchMode === 'quick_sim';
    setShowQualiSummaryModal(false);
    setRaceLeftTab('comandos');
    setResultViewMode('podio');
    setLiveTrackMap(new Map());
    if (!isQuickSim) {
      setGameState('race');
      setIsRacing(true);
    }
    setCurrentLap(0);
    setMidLapPassed(false);
    lapProgressRef.current = 0;
    lapProgressListenerRef.current?.(0);
    setRaceEventsLog([]);
    setPostRaceResult(null);
    setForcePitNextLap(false);
    forcePitRef.current = false;
    setForcePitNextLap2(false);
    forcePit2Ref.current = false;
    skipToFinishRef.current = isQuickSim;
    racePausedForDnfRef.current = false;
    setPlayerDnfModal(null);

    // Reset Modo Profissional ERS Boost, Tire Temperature & Track Flag states for Car #1 and Car #2
    setErsBattery(100);
    ersBatteryRef.current = 100;
    setErsBattery2(100);
    ersBattery2Ref.current = 100;
    setErsBoostArmed(false);
    ersBoostArmedRef.current = false;
    setErsBoostArmed2(false);
    ersBoostArmed2Ref.current = false;
    setErsBoostActiveThisLap(false);
    setErsBoostActiveThisLap2(false);
    setTireTempC(88);
    tireTempCRef.current = 88;
    setTireTempC2(88);
    tireTempC2Ref.current = 88;
    setTrackFlagState('green');
    trackFlagStateRef.current = 'green';
    setScLapsRemaining(0);
    scLapsRemainingRef.current = 0;
    const catRules = CATEGORY_RULES[driver.category];
    if (
      catRules.allowedDrivingStyles.length === 0 ||
      !catRules.allowedDrivingStyles.includes(drivingStyleRef.current)
    ) {
      setDrivingStyle('equilibrado');
      drivingStyleRef.current = 'equilibrado';
    }
    if (
      catRules.allowedDrivingStyles.length === 0 ||
      !catRules.allowedDrivingStyles.includes(drivingStyle2Ref.current)
    ) {
      setDrivingStyle2('equilibrado');
      drivingStyle2Ref.current = 'equilibrado';
    }
    setTeamRadioBanner(
      driver.careerMode === 'team'
        ? {
            text: `Rádio Chefe de Equipe: Dupla na pista! Alterne entre CARRO #1 e CARRO #2 no Pit Wall para comandar ritmo, pneus e parada nos boxes de cada piloto!`,
            variant: 'info',
          }
        : catRules.hasErs
        ? {
            text: 'Rádio Engenheiro: Telemetria F1 completa ativa! O ritmo carrega a bateria ERS — use ⚡ BOOST ERS ou ligue o 🤖 AUTO para ultrapassar!',
            variant: 'info',
          }
        : catRules.hasTireTemp
        ? {
            text: 'Rádio Engenheiro: Fórmula 2! Monitore a temperatura dos pneus (80°C–108°C) e escolha entre Box Seguro (13.5s) ou Rápido (11.8s).',
            variant: 'info',
          }
        : catRules.hasPitStops
        ? {
            text: 'Rádio Engenheiro: Fórmula 3! Pit Stops desbloqueados (13.5s) com compostos Macio, Médio e Chuva.',
            variant: 'info',
          }
        : null
    );

    const catTracks = TRACKS.filter(t => t.category === driver.category);
    const track = catTracks[currentRaceIndex] || catTracks[0];
    const catDefaultRaceSec =
      driver.category === 'kart' ? 52.0 : driver.category === 'f3' ? 92.0 : driver.category === 'f2' ? 85.0 : 78.0;
    const trackBaseSec = track.baseLapSec ?? catDefaultRaceSec;

    let qResults = qualifyingResults;
    if (!qResults || qResults.length === 0) {
      const baseSeconds = Math.max(30, trackBaseSec - 1.0);
      qResults = driverStandings.map(ds => {
        const isTeamCar1 =
          driver.careerMode === 'team' && driver.customTeam?.hiredDrivers[0]?.name === ds.driverName;
        const isTeamCar2 =
          driver.careerMode === 'team' && driver.customTeam?.hiredDrivers[1]?.name === ds.driverName;
        const isPlayer =
          driver.careerMode === 'team'
            ? isTeamCar1 || isTeamCar2
            : ds.driverName === driver.name;
        const playerCarSlot: 1 | 2 | undefined = isTeamCar1 ? 1 : isTeamCar2 ? 2 : isPlayer ? 1 : undefined;
        const hiredContract =
          isTeamCar1
            ? driver.customTeam?.hiredDrivers[0]
            : isTeamCar2
            ? driver.customTeam?.hiredDrivers[1]
            : undefined;
        const rawTime = Number((baseSeconds + Math.random() * 2.5).toFixed(3));
        const mins = Math.floor(rawTime / 60);
        const secs = (rawTime % 60).toFixed(3).padStart(6, '0');
        return {
          driverName: ds.driverName,
          teamId: ds.teamId,
          lapTime: mins > 0 ? `${mins}:${secs}` : `${secs}s`,
          rawTime,
          isPlayer,
          playerCarSlot,
          helmetColor: hiredContract?.helmetColor || (isPlayer ? driver.helmetColor : undefined),
          helmetSecondaryColor:
            hiredContract?.helmetSecondaryColor || (isPlayer ? driver.helmetSecondaryColor : undefined),
        };
      }).sort((a, b) => a.rawTime - b.rawTime);
      setQualifyingResults(qResults);
    }

    const playerStartIdx = qResults.findIndex(q => q.isPlayer);
    playerGridPositionRef.current = playerStartIdx !== -1 ? playerStartIdx + 1 : 10;

    const effectiveTotalLaps = getEffectiveRaceLaps(track, raceModeRef.current);
    const drawnForecast = buildRaceWeatherForecast(track, currentRaceIndex, currentSeason, raceModeRef.current);
    const startWeather = drawnForecast.initialWeather;

    setLiveWeather(startWeather);
    liveWeatherRef.current = startWeather;
    setWeatherChangeAlert(null);

    const isLightRain = startWeather === 'Chuva Leve';
    const isHeavyRain = startWeather === 'Chuva Pesada' || startWeather === 'Chuva';
    const initialTemp = isLightRain || isHeavyRain ? 76 : 88;
    setTireTempC(initialTemp);
    tireTempCRef.current = initialTemp;
    setTireTempC2(initialTemp);
    tireTempC2Ref.current = initialTemp;

    const details = getTireDurabilityDetails(
      { ...track, weather: startWeather },
      effectiveTotalLaps,
      driver.category
    );
    const optimalDryCompound: TireCompound =
      !catRules.hasPitStops
        ? 'Médio'
        : details.Duro.isOptimal && catRules.allowedCompounds.includes('Duro')
        ? 'Duro'
        : details.Macio.isOptimal && catRules.allowedCompounds.includes('Macio')
        ? 'Macio'
        : 'Médio';
    const aiCompounds: TireCompound[] =
      !catRules.hasPitStops
        ? isLightRain || isHeavyRain
          ? ['Chuva Leve', 'Chuva Leve']
          : ['Médio', 'Médio']
        : driver.category === 'f3'
        ? isLightRain || isHeavyRain
          ? ['Chuva Leve', 'Chuva Leve']
          : [optimalDryCompound, 'Médio', 'Macio', 'Médio']
        : isLightRain
        ? ['Chuva Leve', 'Chuva Leve', 'Chuva Leve', 'Chuva Pesada']
        : isHeavyRain
        ? ['Chuva Pesada', 'Chuva Pesada', 'Chuva Pesada', 'Chuva Leve']
        : [optimalDryCompound, optimalDryCompound, 'Médio', optimalDryCompound === 'Duro' ? 'Médio' : 'Macio'];

    const validatedPlayerStartTire1: TireCompound = catRules.allowedCompounds.includes(startingTire)
      ? startingTire
      : isLightRain || isHeavyRain
      ? 'Chuva Leve'
      : 'Médio';
    const validatedPlayerStartTire2: TireCompound = catRules.allowedCompounds.includes(startingTire2)
      ? startingTire2
      : isLightRain || isHeavyRain
      ? 'Chuva Leve'
      : 'Médio';

    const defaultRefLapSec = trackBaseSec + 1.5;
    const raceRefLapSec =
      qResults[0]?.rawTime && qResults[0].rawTime > 20 ? Number(qResults[0].rawTime.toFixed(3)) : defaultRefLapSec;

    const initialCars: LiveRaceCar[] = qResults.map((q, idx) => {
      const stats = getDriverCombatStats(q.driverName, q.teamId);
      const startGap = idx * 0.42;
      const aiTire = aiCompounds[(idx + Math.floor(Math.random() * 2)) % aiCompounds.length];
      // Todo carro quando entra em uma corrida tem 1% de chance de dar falha no motor
      const hasEngineFailure = Math.random() < 0.01;
      const failLap = hasEngineFailure
        ? Math.max(2, Math.min(effectiveTotalLaps, Math.floor(Math.random() * Math.max(1, effectiveTotalLaps - 1)) + 2))
        : undefined;

      const isCar2 = q.playerCarSlot === 2;
      const chosenStartCompound = q.isPlayer
        ? isCar2
          ? validatedPlayerStartTire2
          : validatedPlayerStartTire1
        : aiTire;
      const chosenStartStyle = q.isPlayer
        ? isCar2
          ? drivingStyle2Ref.current
          : drivingStyleRef.current
        : 'equilibrado';

      return {
        driverName: q.driverName,
        teamId: q.teamId,
        pos: idx + 1,
        prevPos: idx + 1,
        startGridPos: idx + 1,
        isPlayer: q.isPlayer,
        playerCarSlot: q.playerCarSlot,
        helmetColor: q.helmetColor,
        helmetSecondaryColor: q.helmetSecondaryColor,
        gap: idx === 0 ? 'LÍDER' : `+${startGap.toFixed(1)}s`,
        gapSeconds: startGap,
        prevGapSeconds: startGap,
        referenceLapSeconds: raceRefLapSec,
        cumulativeTime: startGap,
        lastLapTime: q.lapTime,
        bestLapSeconds: 9999,
        bestLapTimeStr: '--',
        overtakesCount: 0,
        tireHealth: 100,
        tireCompound: chosenStartCompound,
        pitStops: 0,
        inPit: false,
        speedStat: stats.speedStat,
        cornerStat: stats.cornerStat,
        defenseStat: stats.defenseStat,
        overtakingStat: stats.overtakingStat,
        consistencyStat: stats.consistencyStat,
        startsStat: stats.startsStat,
        currentStyle: chosenStartStyle,
        carPerf: stats.carPerf,
        statusTag: undefined,
        dnf: false,
        dnfReason: undefined,
        willFailEngineLap: failLap,
        aggressiveRainLaps: 0,
        tireTempC: initialTemp
      };
    });

    setRacePositions(initialCars);
    if (isQuickSim) {
      startLineAudio.stopAll();
      setStartLineStage('none');
      setRedLightsCount(0);
      runLiveRaceSimulation(initialCars, track);
      return;
    }

    if (startViewModeRef.current === 'isometric') {
      setRaceViewLayout('isometric');
    }
    setStartLineStage('grid_intro');
    setRedLightsCount(0);
    if (gameSettings.soundEnabled) {
      startLineAudio.startGridIdle(gameSettings.soundVolume, driver.category);
    }
  };

  const runLiveRaceSimulation = (initialGrid: LiveRaceCar[], track: Track) => {
    if (!driver) return;
    if (raceIntervalRef.current) clearTimeout(raceIntervalRef.current);
    if (raceRafRef.current) cancelAnimationFrame(raceRafRef.current);
    setLiveTrackMap(new Map());

    let lap = 0;
    let cars = initialGrid.map(c => ({ ...c }));
    const totalLaps = getEffectiveRaceLaps(track, raceModeRef.current);
    const fallbackCatBaseLapSec =
      driver.category === 'kart' ? 52.0 : driver.category === 'f3' ? 92.0 : driver.category === 'f2' ? 85.0 : 78.0;
    const baseLapSec = track.baseLapSec ?? fallbackCatBaseLapSec;

    // Synchronize live race weather schedule with the Paddock Weather Radar forecast
    const radarForecast = buildRaceWeatherForecast(track, currentRaceIndex, currentSeason, raceModeRef.current);

    // Active dynamic weather during the race starts from Lap 1 forecast
    let currentRaceWeather: WeatherCondition = radarForecast.laps[0]?.weather || track.weather;
    setLiveWeather(currentRaceWeather);
    liveWeatherRef.current = currentRaceWeather;

    const catRules = CATEGORY_RULES[driver.category];
    // Base wear per lap calibrated so:
    // - Kart (no pit stops): matching compound wears ~48-52% across the full race (finishing at ~48-52% health, never hitting <40% cliff)
    // - F3/F2/F1: Every driver naturally reaches the pit stop window (~30-35% health) at least once during the race to change tires!
    const baseWearUnit = !catRules.hasPitStops
      ? 48 / Math.max(5, totalLaps)
      : 100 / Math.max(5.5, totalLaps * 0.72);
    const allRaceEvents: RaceEvent[] = [];
    let proModeHadFlagThisRace = false;

    setCurrentLap(0);
    setMidLapPassed(false);
    lapProgressRef.current = 0;
    lapProgressListenerRef.current?.(0);

    const stepLap = (initialProgress = 0) => {
      lap += 1;
      if (lap <= totalLaps) {
        const lapEvents: RaceEvent[] = [];
        const remainingLaps = totalLaps - lap;
        const isStrategicMode = raceModeRef.current === 'estrategico' || raceModeRef.current === 'profissional';
        const isProMode = raceModeRef.current === 'profissional';
        const hasSafetyCarActive = catRules.hasSafetyCar && isProMode;

        // 0. Safety Car / Yellow Flag countdown (Unlocked in F1 Pro Mode)
        let activeFlag: TrackFlagState = hasSafetyCarActive ? trackFlagStateRef.current : 'green';
        let wasScRestart = false;
        if (hasSafetyCarActive && activeFlag !== 'green') {
          if (scLapsRemainingRef.current > 1) {
            scLapsRemainingRef.current -= 1;
            setScLapsRemaining(scLapsRemainingRef.current);
          } else {
            scLapsRemainingRef.current = 0;
            activeFlag = 'green';
            wasScRestart = true;
            trackFlagStateRef.current = 'green';
            setTrackFlagState('green');
            setScLapsRemaining(0);
            lapEvents.push({
              lap,
              description: `🟢 BANDEIRA VERDE! Safety Car recolheu aos boxes — relargada autorizada na volta ${lap} (Aqueça os pneus)!`,
              type: 'normal',
              isPlayerInvolved: true,
              intensity: 'intense'
            });
            setTeamRadioBanner({
              text: `Rádio Engenheiro: Bandeira Verde na volta ${lap}! Pneus resfriaram atrás do SC (${tireTempCRef.current}°C) — use Ataque ou ERS para aquecer rápido!`,
              variant: 'info'
            });
            if (gameSettings.soundEnabled && !skipToFinishRef.current) {
              startLineAudio.playTeamRadioBeep(gameSettings.soundVolume, 'info');
            }
          }
        }

        // Dynamic Mid-Race Weather Change in Strategic / Pro Mode (only when pit stops are enabled)
        const plannedLapForecast = radarForecast.laps[lap - 1];
        if (catRules.hasPitStops && isStrategicMode && plannedLapForecast && plannedLapForecast.weather !== currentRaceWeather) {
          const nextWeather: WeatherCondition = plannedLapForecast.weather;
          currentRaceWeather = nextWeather;
          liveWeatherRef.current = nextWeather;
          setLiveWeather(nextWeather);
          if (gameSettings.soundEnabled && !skipToFinishRef.current) {
            startLineAudio.playTeamRadioBeep(gameSettings.soundVolume, 'warning');
          }
          setTeamRadioBanner({
            text: `Rádio Meteorologia: Clima mudou para ${nextWeather} na volta ${lap}! Verifique os pneus!`,
            variant: 'warning'
          });
        }

        const isLightRain = currentRaceWeather === 'Chuva Leve';
        const isHeavyRain = currentRaceWeather === 'Chuva Pesada' || currentRaceWeather === 'Chuva';
        const isRain = isLightRain || isHeavyRain;
        const isCloudy = currentRaceWeather === 'Nublado';

        // 0.5. Progressive Category Telemetry: ERS Battery (F1) & Tire Temperature (F2 & F1) for Car #1 and Car #2
        const teamDeptEffects =
          driver.careerMode === 'team' && driver.customTeam
            ? getDepartmentPerformanceEffects(driver.customTeam.departments, driver.category)
            : null;
        const chassiWearMult = teamDeptEffects ? teamDeptEffects.chassiWearMult : 1.0;
        const pitDeptTimeBonusSec = teamDeptEffects ? teamDeptEffects.pitStopReductionSec : 0;
        const pitDeptErrorMult = teamDeptEffects ? teamDeptEffects.pitErrorRiskMult : 1.0;

        let playerProWearMult = 1.0;
        let playerProLapBonusSec = 0;
        let playerProCombatBoost = 0;

        let playerProWearMult2 = 1.0;
        let playerProLapBonusSec2 = 0;
        let playerProCombatBoost2 = 0;

        const rawPlayerStyle = drivingStyleRef.current;
        const effectivePlayerStyle: 'conservador' | 'equilibrado' | 'agressivo' =
          catRules.allowedDrivingStyles.includes(rawPlayerStyle)
            ? rawPlayerStyle
            : 'equilibrado';

        const rawPlayerStyle2 = drivingStyle2Ref.current;
        const effectivePlayerStyle2: 'conservador' | 'equilibrado' | 'agressivo' =
          catRules.allowedDrivingStyles.includes(rawPlayerStyle2)
            ? rawPlayerStyle2
            : 'equilibrado';

        let boostFiredThisLap = false;
        let boostFiredThisLap2 = false;

        if (catRules.hasErs) {
          const playerSnap = cars.find(c => c.playerCarSlot === 1 || (c.isPlayer && c.playerCarSlot !== 2));

          if (activeFlag !== 'green') {
            ersBatteryRef.current = Math.min(100, ersBatteryRef.current + 18);
            playerProWearMult = activeFlag === 'sc' ? 0.50 : 0.70;
            playerProLapBonusSec = 0;
            setErsBoostActiveThisLap(false);
          } else {
            let autoShouldFire = false;
            if ((ersAutoModeRef.current || skipToFinishRef.current) && ersBatteryRef.current >= 25 && playerSnap && !playerSnap.dnf) {
              const carAhead = cars.find(c => !c.dnf && c.pos === playerSnap.pos - 1);
              const carBehind = cars.find(c => !c.dnf && c.pos === playerSnap.pos + 1);
              const gapAhead = carAhead ? Math.max(0, playerSnap.cumulativeTime - carAhead.cumulativeTime) : 99;
              const gapBehind = carBehind ? Math.max(0, carBehind.cumulativeTime - playerSnap.cumulativeTime) : 99;
              const isColdTires = catRules.hasTireTemp && tireTempCRef.current < 78;
              const isFinalSprint = lap >= totalLaps - 2;
              if (gapAhead <= 1.2 || gapBehind <= 0.85 || isColdTires || isFinalSprint) {
                autoShouldFire = true;
              }
            }

            if ((ersBoostArmedRef.current || autoShouldFire) && ersBatteryRef.current >= 25) {
              boostFiredThisLap = true;
              ersBatteryRef.current = Math.max(0, ersBatteryRef.current - 25);
              playerProWearMult = 1.15;
              playerProLapBonusSec = -0.65;
              playerProCombatBoost = 6.0;

              if (ersBoostArmedRef.current) {
                ersBoostArmedRef.current = false;
                setErsBoostArmed(false);
              }
              setErsBoostActiveThisLap(true);

              if (autoShouldFire && !skipToFinishRef.current) {
                setTeamRadioBanner({
                  text: `⚡ AUTO-ERS disparado na V.${lap}! Potência máxima (-25% bat) para ataque/defesa.`,
                  variant: 'info'
                });
              }
            } else {
              setErsBoostActiveThisLap(false);
              if (effectivePlayerStyle === 'conservador') {
                ersBatteryRef.current = Math.min(100, ersBatteryRef.current + 22);
                playerProWearMult = 0.88;
              } else if (effectivePlayerStyle === 'equilibrado') {
                ersBatteryRef.current = Math.min(100, ersBatteryRef.current + 8);
                playerProWearMult = 1.0;
              } else {
                ersBatteryRef.current = Math.max(0, ersBatteryRef.current - 5);
                playerProWearMult = 1.0;
              }
            }
          }
          setErsBattery(ersBatteryRef.current);

          // Car #2 ERS in Team Career Mode
          if (driver.careerMode === 'team') {
            const playerSnap2 = cars.find(c => c.playerCarSlot === 2);
            if (activeFlag !== 'green') {
              ersBattery2Ref.current = Math.min(100, ersBattery2Ref.current + 18);
              playerProWearMult2 = activeFlag === 'sc' ? 0.50 : 0.70;
              playerProLapBonusSec2 = 0;
              setErsBoostActiveThisLap2(false);
            } else {
              let autoShouldFire2 = false;
              if ((ersAutoModeRef.current || skipToFinishRef.current) && ersBattery2Ref.current >= 25 && playerSnap2 && !playerSnap2.dnf) {
                const carAhead2 = cars.find(c => !c.dnf && c.pos === playerSnap2.pos - 1);
                const carBehind2 = cars.find(c => !c.dnf && c.pos === playerSnap2.pos + 1);
                const gapAhead2 = carAhead2 ? Math.max(0, playerSnap2.cumulativeTime - carAhead2.cumulativeTime) : 99;
                const gapBehind2 = carBehind2 ? Math.max(0, carBehind2.cumulativeTime - playerSnap2.cumulativeTime) : 99;
                const isColdTires2 = catRules.hasTireTemp && tireTempC2Ref.current < 78;
                const isFinalSprint2 = lap >= totalLaps - 2;
                if (gapAhead2 <= 1.2 || gapBehind2 <= 0.85 || isColdTires2 || isFinalSprint2) {
                  autoShouldFire2 = true;
                }
              }

              if ((ersBoostArmed2Ref.current || autoShouldFire2) && ersBattery2Ref.current >= 25) {
                boostFiredThisLap2 = true;
                ersBattery2Ref.current = Math.max(0, ersBattery2Ref.current - 25);
                playerProWearMult2 = 1.15;
                playerProLapBonusSec2 = -0.65;
                playerProCombatBoost2 = 6.0;
                if (ersBoostArmed2Ref.current) {
                  ersBoostArmed2Ref.current = false;
                  setErsBoostArmed2(false);
                }
                setErsBoostActiveThisLap2(true);
              } else {
                setErsBoostActiveThisLap2(false);
                if (effectivePlayerStyle2 === 'conservador') {
                  ersBattery2Ref.current = Math.min(100, ersBattery2Ref.current + 22);
                  playerProWearMult2 = 0.88;
                } else if (effectivePlayerStyle2 === 'equilibrado') {
                  ersBattery2Ref.current = Math.min(100, ersBattery2Ref.current + 8);
                  playerProWearMult2 = 1.0;
                } else {
                  ersBattery2Ref.current = Math.max(0, ersBattery2Ref.current - 5);
                  playerProWearMult2 = 1.0;
                }
              }
            }
            setErsBattery2(ersBattery2Ref.current);
          }
        }

        if (catRules.hasTireTemp) {
          // Tire Temperature active in F2 and F1 (Car #1)
          const prevTemp = tireTempCRef.current;
          let nextTemp = prevTemp;

          if (activeFlag === 'sc') {
            nextTemp = Math.max(66, prevTemp - 12);
          } else if (activeFlag === 'yellow') {
            nextTemp = Math.max(72, prevTemp - 6);
          } else {
            let tempDelta = 0;
            if (effectivePlayerStyle === 'agressivo') {
              tempDelta += prevTemp < 82 ? 12 : 8;
            } else if (effectivePlayerStyle === 'conservador') {
              tempDelta -= 10;
            } else {
              tempDelta += prevTemp < 86 ? 7 : prevTemp > 98 ? -6 : 1;
            }

            if (boostFiredThisLap) {
              tempDelta += prevTemp < 82 ? 12 : 7;
            }

            if (isRain) {
              tempDelta -= isHeavyRain ? 6 : 4;
            }

            nextTemp = Math.max(62, Math.min(124, Math.round(prevTemp + tempDelta)));
          }

          tireTempCRef.current = nextTemp;
          setTireTempC(nextTemp);

          if (nextTemp < 80) {
            playerProLapBonusSec += 0.30;
            playerProCombatBoost -= 2.2;
          } else if (nextTemp <= 108) {
            playerProLapBonusSec -= 0.15;
            playerProCombatBoost += 1.2;
          } else {
            playerProWearMult *= 1.25;
            playerProLapBonusSec += 0.20;
            playerProCombatBoost -= 1.8;
            if (prevTemp <= 108 && nextTemp > 108) {
              setTeamRadioBanner({
                text: `🌡️ Rádio Engenheiro: Pneus superaquecendo (${nextTemp}°C)! Mude o Ritmo para Normal ou Poupar para resfriar.`,
                variant: 'warning'
              });
              if (gameSettings.soundEnabled && !skipToFinishRef.current) {
                startLineAudio.playTeamRadioBeep(gameSettings.soundVolume, 'warning');
              }
            }
          }

          // Car #2 Tire Temperature in Team Career Mode
          if (driver.careerMode === 'team') {
            const prevTemp2 = tireTempC2Ref.current;
            let nextTemp2 = prevTemp2;
            if (activeFlag === 'sc') {
              nextTemp2 = Math.max(66, prevTemp2 - 12);
            } else if (activeFlag === 'yellow') {
              nextTemp2 = Math.max(72, prevTemp2 - 6);
            } else {
              let tempDelta2 = 0;
              if (effectivePlayerStyle2 === 'agressivo') {
                tempDelta2 += prevTemp2 < 82 ? 12 : 8;
              } else if (effectivePlayerStyle2 === 'conservador') {
                tempDelta2 -= 10;
              } else {
                tempDelta2 += prevTemp2 < 86 ? 7 : prevTemp2 > 98 ? -6 : 1;
              }
              if (boostFiredThisLap2) {
                tempDelta2 += prevTemp2 < 82 ? 12 : 7;
              }
              if (isRain) {
                tempDelta2 -= isHeavyRain ? 6 : 4;
              }
              nextTemp2 = Math.max(62, Math.min(124, Math.round(prevTemp2 + tempDelta2)));
            }
            tireTempC2Ref.current = nextTemp2;
            setTireTempC2(nextTemp2);

            if (nextTemp2 < 80) {
              playerProLapBonusSec2 += 0.30;
              playerProCombatBoost2 -= 2.2;
            } else if (nextTemp2 <= 108) {
              playerProLapBonusSec2 -= 0.15;
              playerProCombatBoost2 += 1.2;
            } else {
              playerProWearMult2 *= 1.25;
              playerProLapBonusSec2 += 0.20;
              playerProCombatBoost2 -= 1.8;
            }
          }
        }

        let incidentOccurredThisLap = false;
        let dnfOccurredThisLap = false;
        const newPlayerDnfsThisLap: Array<{
          car: LiveRaceCar;
          positionBeforeDnf: number;
          dnfType: 'engine' | 'skid_solo' | 'skid_collision' | 'overtake_collision';
          badgeLabel: string;
          title: string;
          description: string;
          otherDriverName?: string;
        }> = [];
        let aiScPitCountThisLap = 0;
        let aiErsAttackCountThisLap = 0;
        const playerCurrentCar = cars.find(c => c.isPlayer);
        const playerPrevTime = playerCurrentCar?.cumulativeTime ?? 0;
        const prevActiveCars = cars.filter(c => !c.dnf);
        const prevLeaderTime =
          prevActiveCars.length > 0
            ? Math.min(...prevActiveCars.map(c => c.cumulativeTime ?? 0))
            : 0;

        // Compute pre-lap time gap to the car directly ahead on track (for 1s slipstream/DRS speed & overtake boost)
        const sortedPrevActive = [...prevActiveCars].sort(
          (a, b) => (a.cumulativeTime ?? 0) - (b.cumulativeTime ?? 0) || a.pos - b.pos
        );
        const preLapGapToAheadMap = new Map<string, number>();
        for (let i = 1; i < sortedPrevActive.length; i++) {
          const currCar = sortedPrevActive[i];
          const aheadCar = sortedPrevActive[i - 1];
          const gapToAheadSec = Math.max(
            0,
            Number(((currCar.cumulativeTime ?? 0) - (aheadCar.cumulativeTime ?? 0)).toFixed(3))
          );
          preLapGapToAheadMap.set(currCar.driverName, gapToAheadSec);
        }

        // 1. Update each car's engine reliability, tire wear, pit stops, wrong-tire delays, skids, and lap pace
        cars.forEach(car => {
          if (typeof (car as any)._lapTargetTireHealth === 'number') {
            car.tireHealth = (car as any)._lapTargetTireHealth;
          }
          car.prevPos = car.pos;
          car.prevGapSeconds = car.dnf
            ? (car.prevGapSeconds ?? car.gapSeconds ?? 0)
            : Math.max(0, Number(((car.cumulativeTime ?? 0) - prevLeaderTime).toFixed(3)));
          car.inPit = false;
          car.pitPenaltySeconds = 0;

          // If car already retired (DNF), keep its DNF state and skip lap calculation
          if (car.dnf) {
            car.lastLapTime = 'ABANDONO';
            car.statusTag = car.dnfReason === 'Falha no Motor' ? '🔥 MOTOR (DNF)' : '💥 ACIDENTE (DNF)';
            return;
          }

          car.statusTag = undefined;

          // MODO ESTRATÉGICO / PROFISSIONAL: 1% de chance por carro na corrida de sofrer Falha no Motor
          if (isStrategicMode && car.willFailEngineLap && lap === car.willFailEngineLap) {
            const posBefore = car.pos;
            car.dnf = true;
            car.dnfReason = 'Falha no Motor';
            car.dnfDetail = `O motor de ${car.driverName} estourou na volta ${lap} causando abandono imediato.`;
            car.statusTag = '🔥 MOTOR (DNF)';
            car.lastLapTime = 'ABANDONO';
            car.cumulativeTime = 900000 - lap * 100 + car.pos;
            dnfOccurredThisLap = true;
            incidentOccurredThisLap = true;
            lapEvents.push({
              lap,
              description: `🔥 FALHA NO MOTOR! O motor de ${car.driverName} estourou na volta ${lap} — abandono imediato!`,
              type: 'incident',
              isPlayerInvolved: car.isPlayer,
              intensity: 'extreme'
            });
            if (car.isPlayer) {
              newPlayerDnfsThisLap.push({
                car,
                positionBeforeDnf: posBefore,
                dnfType: 'engine',
                badgeLabel: 'FALHA MECÂNICA · MOTOR',
                title: 'FALHA NO MOTOR',
                description: `O motor de ${car.driverName} estourou na volta ${lap} enquanto ocupava a P${posBefore}. Sem potência para retornar aos boxes, o carro precisou abandonar a prova imediatamente.`,
              });
            }
            return;
          }

          const isPlayer = car.isPlayer;
          const isPlayerCar2 = isPlayer && car.playerCarSlot === 2;
          const preLapGapHint = preLapGapToAheadMap.get(car.driverName) ?? 99;
          const carOvertaking = car.overtakingStat ?? car.cornerStat;
          const carConsistency = car.consistencyStat ?? car.cornerStat;

          // Dynamic driving style for AI (probabilistic choice based on race context & attributes)
          let aiChosenStyle: 'conservador' | 'equilibrado' | 'agressivo' = 'equilibrado';
          if (!isPlayer) {
            const aggRoll = Math.random();
            const safeRoll = Math.random();
            const attackTendency =
              (preLapGapHint <= 1.6 ? 0.34 : 0.14) +
              (carOvertaking - 60) * 0.004 +
              (remainingLaps <= 2 ? 0.16 : 0) -
              (isRain ? 0.22 : 0) -
              (car.tireHealth < 42 ? 0.25 : 0);
            const safeTendency =
              (isHeavyRain ? 0.42 : isLightRain ? 0.28 : 0.10) +
              (car.tireHealth < 45 ? 0.30 : 0) +
              (car.pos === 1 && preLapGapHint > 2.0 ? 0.18 : 0) +
              (carConsistency - 60) * 0.003;

            if (aggRoll < Math.max(0.04, attackTendency)) {
              aiChosenStyle = 'agressivo';
            } else if (safeRoll < Math.max(0.05, safeTendency)) {
              aiChosenStyle = 'conservador';
            }
          }

          const style: 'conservador' | 'equilibrado' | 'agressivo' = isPlayer
            ? isPlayerCar2
              ? effectivePlayerStyle2
              : effectivePlayerStyle
            : aiChosenStyle;
          car.currentStyle = style;
          const wearStyleMult = style === 'agressivo' ? 1.26 : style === 'conservador' ? 0.78 : 1.0;

          // Track consecutive laps driving in Aggressive (Agressivo) Mode in the rain
          if (isRain && style === 'agressivo') {
            car.aggressiveRainLaps = (car.aggressiveRainLaps || 0) + 1;
          } else {
            car.aggressiveRainLaps = Math.max(0, (car.aggressiveRainLaps || 0) - 1);
          }

          // Universal wet tire flag for Kart and F3 (where Chuva Leve is the single wet compound for any rain intensity)
          const hasHeavyWetCompound = catRules.allowedCompounds.includes('Chuva Pesada');

          // Recalibrated wear for 7-18 lap races:
          // - In Kart (!catRules.hasPitStops), matching tire finishes with ~45-55% health
          // - In F3/F2/F1, Soft lasts ~45-55% of race, Medium ~70-80%, Hard ~95-100%
          let compoundWearMult = 1.0;
          if (!catRules.hasPitStops) {
            if (car.tireCompound === 'Chuva Leve') {
              compoundWearMult = isRain ? 0.96 : 1.38;
            } else {
              compoundWearMult = !isRain ? 0.96 : 1.35;
            }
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

          // Track-dependent abrasion impact on dry tires
          if (!isRain && catRules.hasPitStops) {
            if (track.tireAbrasion >= 1.08) {
              if (car.tireCompound === 'Macio') compoundWearMult *= 1.14;
              if (car.tireCompound === 'Duro') compoundWearMult *= 0.88;
            } else if (track.tireAbrasion <= 0.98) {
              if (car.tireCompound === 'Macio') compoundWearMult *= 0.88;
              if (car.tireCompound === 'Duro') compoundWearMult *= 1.06;
            }
          }

          // Check if AI car is on wrong tires after a mid-race weather change in Strategic / Pro Mode
          const isCarOnDryTire = car.tireCompound === 'Macio' || car.tireCompound === 'Médio' || car.tireCompound === 'Duro';
          const isCarOnWetTire = car.tireCompound === 'Chuva Leve' || car.tireCompound === 'Chuva Pesada';
          const aiNeedsWeatherPit =
            catRules.hasPitStops &&
            !isPlayer &&
            isStrategicMode &&
            remainingLaps >= 2 &&
            ((isRain && isCarOnDryTire) ||
              (!isRain && isCarOnWetTire) ||
              (hasHeavyWetCompound && isHeavyRain && car.tireCompound === 'Chuva Leve' && Math.random() < 0.55)) &&
            Math.random() < 0.86;

          // Smart AI Safety Car / Yellow Flag Pit Window in F1 Pro Mode:
          const aiSafetyCarOpportunisticPit =
            catRules.hasPitStops &&
            hasSafetyCarActive &&
            !isPlayer &&
            activeFlag !== 'green' &&
            remainingLaps >= 3 &&
            car.pitStops < 2 &&
            car.tireHealth <= 58 &&
            Math.random() < 0.78;

          // Automatic Pit Stop Trigger when tire health drops into the pit window (Disabled in Kart!)
          const driverPitThreshold = isPlayer
            ? 25
            : 28 + ((car.startGridPos || 1) % 5) * 2;
          const needsAutoPit =
            catRules.hasPitStops &&
            ((car.tireHealth <= driverPitThreshold && remainingLaps >= 1) ||
              aiNeedsWeatherPit ||
              aiSafetyCarOpportunisticPit);
          const playerForcedPit =
            catRules.hasPitStops &&
            isPlayer &&
            (isPlayerCar2 ? forcePit2Ref.current : forcePitRef.current) &&
            remainingLaps >= 1;

          // 50% Pit Stop time reduction during Safety Car / Yellow Flag!
          const scPitDiscountMult = hasSafetyCarActive && activeFlag !== 'green' ? 0.5 : 1.0;

          let pitPenaltySeconds = 0;

          if (isPlayer && (needsAutoPit || playerForcedPit)) {
            if (isPlayerCar2) {
              forcePit2Ref.current = false;
              setForcePitNextLap2(false);
            } else {
              forcePitRef.current = false;
              setForcePitNextLap(false);
            }
            setWeatherChangeAlert(null);
            car.pitStops += 1;
            car.inPit = true;
            car.aggressiveRainLaps = 0;

            if (gameSettings.soundEnabled) {
              startLineAudio.playPitStopWheelGun(gameSettings.soundVolume);
            }

            const rawNextCompound: TireCompound = isPlayerCar2
              ? nextPitTire2Ref.current
              : nextPitTireRef.current;

            // Fresh tires exit the pit box cold (68°C) when category has Tire Temperature (F2 & F1)!
            if (catRules.hasTireTemp) {
              if (isPlayerCar2) {
                tireTempC2Ref.current = 68;
                setTireTempC2(68);
              } else {
                tireTempCRef.current = 68;
                setTireTempC(68);
              }
              car.tireTempC = 68;
              setTeamRadioBanner({
                text: `❄️ Rádio Box: Pneus ${getCategoryTireLabel(rawNextCompound, driver.category)} novos instalados em ${car.driverName} (68°C Frios)!`,
                variant: 'box'
              });
            }

            const nextCompound: TireCompound = catRules.allowedCompounds.includes(rawNextCompound)
              ? rawNextCompound
              : isRain
              ? 'Chuva Leve'
              : 'Médio';
            const shortCode = getCategoryTireShortCode(nextCompound, driver.category);
            const scTag = scPitDiscountMult < 1 ? ' [JANELA SC -50%]' : '';

            // Realistic Pit Stop Time (12s-14s total pit lane + tire change) reduced by Equipe de Box department level:
            const safeBaseSec = Math.max(9.8, 13.5 - pitDeptTimeBonusSec);
            const fastBaseSec = Math.max(8.8, 11.8 - pitDeptTimeBonusSec);
            const errorBaseSec = Math.max(13.2, 16.0 - pitDeptTimeBonusSec * 0.5);
            const riskySuccessChance = Math.min(0.95, 1 - 0.25 * pitDeptErrorMult);

            if (!catRules.hasPitModeChoice || autoPitModeRef.current === 'conservador') {
              pitPenaltySeconds = Number((safeBaseSec * scPitDiscountMult).toFixed(1));
              car.tireHealth = 100;
              car.tireCompound = nextCompound;
              car.statusTag = `🔧 BOX ${shortCode} (${pitPenaltySeconds}s)`;
              lapEvents.push({
                lap,
                description: `🔧 Pit Stop Seguro (${pitPenaltySeconds}s)${scTag}: ${car.driverName} colocou pneus ${getCategoryTireLabel(nextCompound, driver.category)} novos!`,
                type: 'pit'
              });
            } else {
              if (Math.random() < riskySuccessChance) {
                pitPenaltySeconds = Number((fastBaseSec * scPitDiscountMult).toFixed(1));
                car.tireHealth = 100;
                car.tireCompound = nextCompound;
                car.statusTag = `⚡ BOX ${shortCode} (${pitPenaltySeconds}s)`;
                lapEvents.push({
                  lap,
                  description: `⚡ Box Rápido (${pitPenaltySeconds}s)${scTag}! ${car.driverName} voltou de pneus ${getCategoryTireLabel(nextCompound, driver.category)}!`,
                  type: 'pit'
                });
              } else {
                pitPenaltySeconds = Number((errorBaseSec * scPitDiscountMult).toFixed(1));
                car.tireHealth = 100;
                car.tireCompound = nextCompound;
                car.statusTag = `⚠️ ERRO BOX (${pitPenaltySeconds}s)`;
                lapEvents.push({
                  lap,
                  description: `⚠️ Porca travada no Box Arriscado! ${car.driverName} perdeu ${pitPenaltySeconds}s na troca para ${getCategoryTireLabel(nextCompound, driver.category)}.`,
                  type: 'incident'
                });
              }
            }
            (car as any)._lapStartTireHealth = 100;
            (car as any)._lapTargetTireHealth = 100;
            car.pitPenaltySeconds = pitPenaltySeconds;
          } else if (!isPlayer && needsAutoPit) {
            car.pitStops += 1;
            car.inPit = true;
            pitPenaltySeconds = Number(((12.2 + Math.random() * 1.6) * scPitDiscountMult).toFixed(1));
            car.pitPenaltySeconds = pitPenaltySeconds;
            car.tireHealth = 100;
            (car as any)._lapStartTireHealth = 100;
            (car as any)._lapTargetTireHealth = 100;
            if (isLightRain) {
              car.tireCompound = 'Chuva Leve';
            } else if (isHeavyRain) {
              car.tireCompound = hasHeavyWetCompound ? 'Chuva Pesada' : 'Chuva Leve';
            } else if (!catRules.allowedCompounds.includes('Duro')) {
              // F3 dry pit choice: Macio or Médio
              car.tireCompound = remainingLaps <= totalLaps * 0.45 ? 'Macio' : 'Médio';
            } else {
              car.tireCompound =
                remainingLaps <= totalLaps * 0.42
                  ? 'Macio'
                  : car.tireCompound === 'Macio'
                  ? 'Duro'
                  : 'Médio';
            }
            const isScWindowStop = hasSafetyCarActive && activeFlag !== 'green';
            car.statusTag = isScWindowStop ? `🔧 BOX SC (${pitPenaltySeconds}s)` : `🔧 BOX (${pitPenaltySeconds}s)`;
            if (isScWindowStop && car.pos <= 8) {
              aiScPitCountThisLap += 1;
            }
            if (car.pos <= 6) {
              lapEvents.push({
                lap,
                description: isScWindowStop
                  ? `🚨 JANELA SC: ${car.driverName} (P${car.pos}) aproveitou o Safety Car e trocou para pneus ${getCategoryTireLabel(car.tireCompound, driver.category)} perdendo apenas ${pitPenaltySeconds}s!`
                  : `🔧 ${car.driverName} (P${car.pos}) fez parada no box para pneus ${getCategoryTireLabel(car.tireCompound, driver.category)} (${pitPenaltySeconds}s).`,
                type: 'pit'
              });
            }
          } else {
            // Normal tire wear on track: record start and end-of-lap target so tireHealth ticks down 1 by 1 across the lap
            const jitter = 0.93 + Math.random() * 0.14;
            const proWearFactor =
              catRules.hasErs || catRules.hasTireTemp
                ? isPlayer
                  ? isPlayerCar2
                    ? playerProWearMult2
                    : playerProWearMult
                  : activeFlag === 'sc'
                  ? 0.50
                  : activeFlag === 'yellow'
                  ? 0.70
                  : 1.0
                : 1.0;
            const playerChassiDiscount = isPlayer ? chassiWearMult : 1.0;
            const wearAmount =
              baseWearUnit *
              track.tireAbrasion *
              wearStyleMult *
              compoundWearMult *
              proWearFactor *
              playerChassiDiscount *
              jitter;
            const minFloor = !catRules.hasPitStops ? 42 : 5;
            const startTireHealth = car.tireHealth;
            const targetTireHealth = Math.max(minFloor, Math.round(startTireHealth - wearAmount));
            (car as any)._lapStartTireHealth = startTireHealth;
            (car as any)._lapTargetTireHealth = targetTireHealth;
            car.tireHealth = targetTireHealth;
          }

          if (isPlayer) {
            car.tireTempC = isPlayerCar2 ? tireTempC2Ref.current : tireTempCRef.current;
          }

          // In rain, straight speeds contribute less while cornering & consistency dominate
          const straightWeight = isRain ? track.straightWeight * 0.65 : track.straightWeight;
          const cornerWeight = isRain ? track.cornerWeight * 1.35 : track.cornerWeight;
          const carStarts = car.startsStat ?? car.speedStat;

          const trackSkill =
            car.speedStat * straightWeight +
            carOvertaking * (cornerWeight * 0.6) +
            carConsistency * (cornerWeight * 0.4) +
            car.defenseStat * track.defenseWeight +
            car.carPerf * 0.38;

          // Driving Style pace effect (meaningful from Kart to F1):
          // Agressivo: ~-0.55s/lap faster | Equilibrado: 0 | Seguro: ~+0.45s/lap calmer
          const stylePaceSec = style === 'agressivo' ? -0.55 : style === 'conservador' ? 0.45 : 0;

          // Smart AI Late-Race & Post-SC Restart ERS Push in F1
          let aiProErsLapBonusSec = 0;
          const isCloseToPlayer = Math.abs((car.cumulativeTime ?? 0) - playerPrevTime) <= 1.6;
          const aiUsesErsAttack =
            catRules.hasErs &&
            !isPlayer &&
            isProMode &&
            activeFlag === 'green' &&
            !car.inPit &&
            car.tireHealth >= 32 &&
            (remainingLaps <= 1 || wasScRestart) &&
            (car.pos <= 8 || isCloseToPlayer);

          if (aiUsesErsAttack) {
            aiProErsLapBonusSec = -0.35;
            aiErsAttackCountThisLap += 1;
            if (!car.statusTag) {
              car.statusTag = '⚡ ERS MAX';
            }
          }

          // Real Compound Pace Deltas:
          // Since skillDelta multiplies by 0.068, 1.0s/lap = ~14.7 bonus units:
          // - In Dry: Macio is ~0.62s/lap faster than Médio, Médio is ~0.46s/lap faster than Duro.
          let compoundSpeedBonus = 0;
          const isDryCompound = car.tireCompound === 'Macio' || car.tireCompound === 'Médio' || car.tireCompound === 'Duro';

          let wrongTireDelay = 0;

          if (isLightRain) {
            if (car.tireCompound === 'Chuva Leve') {
              compoundSpeedBonus = 4.6;
            } else if (car.tireCompound === 'Chuva Pesada') {
              compoundSpeedBonus = 1.2;
              wrongTireDelay = isStrategicMode ? 1.8 : 1.0;
            } else {
              compoundSpeedBonus = -5.5;
              wrongTireDelay = isStrategicMode ? 4.4 : 2.8;
            }
          } else if (isHeavyRain) {
            if (car.tireCompound === 'Chuva Pesada' || (!hasHeavyWetCompound && car.tireCompound === 'Chuva Leve')) {
              // In Kart & F3, Chuva Leve is the universal wet tire even in heavy rain
              compoundSpeedBonus = 4.8;
            } else if (car.tireCompound === 'Chuva Leve') {
              compoundSpeedBonus = 0.6;
              wrongTireDelay = isStrategicMode ? 2.4 : 1.4;
            } else {
              compoundSpeedBonus = -8.5;
              wrongTireDelay = isStrategicMode ? 6.8 : 4.2;
            }
          } else {
            if (car.tireCompound === 'Macio') {
              compoundSpeedBonus = track.tireAbrasion <= 0.98 ? 14.5 : track.tireAbrasion >= 1.08 ? 12.2 : 13.2;
            } else if (car.tireCompound === 'Médio') {
              compoundSpeedBonus = 3.8;
            } else if (car.tireCompound === 'Duro') {
              compoundSpeedBonus = track.tireAbrasion >= 1.08 ? -2.4 : track.tireAbrasion <= 0.98 ? -4.0 : -3.2;
            } else {
              compoundSpeedBonus = -4.5;
              wrongTireDelay = isStrategicMode ? 3.8 : 2.2;
            }
          }

          const wearCritMult = track.tireAbrasion >= 1.08 ? 0.20 : 0.12;
          const tireWearPenalty = car.tireHealth < 40 ? (40 - car.tireHealth) * wearCritMult : (100 - car.tireHealth) * 0.015;

          const wetControlBonus = isRain ? ((carConsistency - 58) * 0.14) : 0;
          const weatherGripLoss = isHeavyRain ? 5.0 : isLightRain ? 3.2 : isCloudy ? 0.4 : 0;

          // Probabilistic Attribute Sector Engine ("jogo constante de probabilidades"):
          // Each attribute skews its own probabilistic roll so cars constantly close up, pull away, and create real gaps!
          const gauss = () => (Math.random() + Math.random() + Math.random()) / 1.5 - 1.0; // centered [-1, 1]

          // 1. Speed (Velocidade) probabilistic straight-line roll
          const speedSkew = (car.speedStat - 65) / 100;
          const speedProbSec = -(speedSkew * 0.55 + gauss() * 0.34) * (0.65 + straightWeight);

          // 2. Overtaking / Cornering probabilistic attack roll
          const cornerSkew = (carOvertaking - 65) / 100;
          const cornerProbSec = -(cornerSkew * 0.48 + gauss() * 0.32) * (0.65 + cornerWeight);

          // 3. Consistency (Consistência) governs lap-to-lap stability vs costly micro-mistakes
          const consistencySpread = Math.max(0.20, (105 - carConsistency) * 0.0125); // High cons = 0.20s spread, low cons = 0.75s spread
          let consistencyProbSec = gauss() * consistencySpread;
          // Small probabilistic mistake (lock-up / apex miss) scaled by low consistency and Agressivo style
          const mistakeChance = Math.max(
            0.01,
            (98 - carConsistency) * 0.0022 * (style === 'agressivo' ? 1.75 : style === 'conservador' ? 0.35 : 1.0) * (isRain ? 1.5 : 1.0)
          );
          if (!car.inPit && Math.random() < mistakeChance) {
            consistencyProbSec += 0.45 + Math.random() * 0.75;
          }

          // 4. Starts (Largada) probabilistic race-start launch on Lap 1
          let startLaunchSec = 0;
          if (lap === 1) {
            const startSkew = (carStarts - 65) / 35; // [-0.7, +1.0]
            const styleStartMod = style === 'agressivo' ? -0.26 : style === 'conservador' ? 0.20 : 0;
            startLaunchSec = -(startSkew * 0.65 + gauss() * 0.65) + styleStartMod;
          }

          // Fast mode rain spin / dry aggressive mistake check (so driving style matters in ALL modes from Kart to F1)
          let spinPenalty = 0;
          if (!car.inPit && !isStrategicMode) {
            let spinChance = isRain ? Math.max(0.012, (88 - carConsistency) * 0.0032) : 0;
            if (isRain) {
              if (isDryCompound) {
                spinChance *= isHeavyRain ? 3.2 : 2.4;
              } else if (hasHeavyWetCompound && isHeavyRain && car.tireCompound === 'Chuva Leve') {
                spinChance *= 1.45;
              } else {
                spinChance *= 0.65;
              }
            }
            if (style === 'agressivo') {
              spinChance = isRain ? spinChance * 1.9 + 0.024 : spinChance + 0.014;
            } else if (style === 'conservador') {
              spinChance *= 0.32;
            }
            if (car.tireHealth < 35) spinChance *= 1.35;

            if (spinChance > 0 && Math.random() < spinChance) {
              spinPenalty = Number((isRain ? 3.6 + Math.random() * 2.6 : 2.2 + Math.random() * 1.8).toFixed(1));
              car.statusTag = isRain ? '🌀 RODOU!' : '⚠️ TRAVOU!';
              if (car.isPlayer || car.pos <= 6) {
                lapEvents.push({
                  lap,
                  description: isRain
                    ? `🌀 RODADA NA CHUVA! ${car.driverName} (${style === 'agressivo' ? 'ritmo Agressivo' : 'asfalto molhado'}) rodou e perdeu ${spinPenalty}s!`
                    : `⚠️ ERRO NO LIMITE! ${car.driverName} forçou demais no ritmo Agressivo, escapou da pista e perdeu ${spinPenalty}s!`,
                  type: 'incident'
                });
              }
            }
          }

          // Brief slipstream / DRS speed boost on the straights when trailing another car within ~1s (<= 1.35s)
          const preLapGapToAhead = preLapGapToAheadMap.get(car.driverName) ?? 99;
          const isInSlipstreamWindow =
            activeFlag === 'green' &&
            !car.inPit &&
            car.prevPos > 1 &&
            preLapGapToAhead > 0 &&
            preLapGapToAhead <= 1.35;
          const straightSpeedFactor = 0.85 + (car.speedStat / 100) * 0.35;
          const slipstreamLapBonusSec = isInSlipstreamWindow
            ? -(track.straightWeight * 1.15 * straightSpeedFactor + Math.max(0, 1.35 - preLapGapToAhead) * track.straightWeight * 0.32)
            : 0;

          if (isInSlipstreamWindow && !car.statusTag) {
            car.statusTag = catRules.category === 'f1' ? '🚀 DRS / VÁCUO' : '💨 VÁCUO';
          }

          // Unclamped skill-to-time conversion centered around 108 so EVERY attribute & tire point changes real gaps!
          const basePaceDelta = (108 - (trackSkill + compoundSpeedBonus + wetControlBonus)) * 0.068;
          const activePlayerProLapBonus = isPlayerCar2 ? playerProLapBonusSec2 : playerProLapBonusSec;
          const lapDelta =
            basePaceDelta +
            stylePaceSec +
            speedProbSec +
            cornerProbSec +
            consistencyProbSec +
            startLaunchSec +
            tireWearPenalty +
            pitPenaltySeconds +
            spinPenalty +
            wrongTireDelay +
            weatherGripLoss +
            slipstreamLapBonusSec +
            (isPlayer && (catRules.hasErs || catRules.hasTireTemp) ? activePlayerProLapBonus : aiProErsLapBonusSec);
          const lapSeconds = Number(Math.max(baseLapSec * 0.82, baseLapSec + lapDelta).toFixed(3));
          car.cumulativeTime = Number(((car.cumulativeTime || 0) + lapSeconds).toFixed(3));

          const mins = Math.floor(lapSeconds / 60);
          const secs = (lapSeconds % 60).toFixed(3).padStart(6, '0');
          car.lastLapTime = mins > 0 ? `${mins}:${secs}` : `${secs}s`;

          if (lapSeconds < (car.bestLapSeconds || 9999)) {
            car.bestLapSeconds = lapSeconds;
            car.bestLapTimeStr = car.lastLapTime;
            (car as any).bestLapLap = lap;
          }
        });

        if (isProMode && aiScPitCountThisLap > 0) {
          setTeamRadioBanner({
            text: `🚨 Rádio Estrategista: ${aiScPitCountThisLap} rival(is) do Top 8 aproveitaram o Safety Car para colocar pneus novos com 50% menos tempo de box!`,
            variant: 'sc'
          });
        } else if (isProMode && aiErsAttackCountThisLap > 0 && remainingLaps === 1) {
          lapEvents.push({
            lap,
            description: `⚡ BATERIA NO LIMITE! Os rivais do pelotão da frente ativaram Ataque ERS máximo para as voltas finais!`,
            type: 'normal',
            isPlayerInvolved: true,
            intensity: 'intense'
          });
        }

        // Helper for any accident involving TWO cars (carA and carB):
        // - 50% (< 0.50): Both cars retire from the race (DNF)
        // - 20% (0.50 to < 0.70): Only carA retires (DNF), carB continues
        // - 20% (0.70 to < 0.90): Only carB retires (DNF), carA continues
        // - 10% (>= 0.90): Both cars escape unharmed (saem ilesos)
        const formatLapTimeFromSeconds = (totalSec: number) => {
          const m = Math.floor(totalSec / 60);
          const s = (totalSec % 60).toFixed(3).padStart(6, '0');
          return m > 0 ? `${m}:${s}` : `${s}s`;
        };

        const resolveTwoCarAccident = (
          carA: LiveRaceCar,
          carB: LiveRaceCar,
          incidentReasonLabel: string,
          dnfReasonType: 'Acidente (Derrapagem)' | 'Acidente (Ultrapassagem)'
        ) => {
          const outcomeRoll = Math.random();
          const involvesPlayer = carA.isPlayer || carB.isPlayer;
          incidentOccurredThisLap = true;
          const isOvertakeCrash = dnfReasonType === 'Acidente (Ultrapassagem)';
          const crashDnfType: 'skid_collision' | 'overtake_collision' = isOvertakeCrash
            ? 'overtake_collision'
            : 'skid_collision';
          const crashBadgeLabel = isOvertakeCrash
            ? 'ACIDENTE · ULTRAPASSAGEM'
            : 'ACIDENTE · DERRAPAGEM';
          const crashTitle = isOvertakeCrash
            ? 'BATIDA EM ULTRAPASSAGEM'
            : 'ENVOLVIDO EM ACIDENTE POR DERRAPAGEM';

          const recordPlayerCollisionDnf = (
            retiredCar: LiveRaceCar,
            otherCar: LiveRaceCar,
            bothRetired: boolean
          ) => {
            if (!retiredCar.isPlayer) return;
            const detailText = bothRetired
              ? `${retiredCar.driverName} se envolveu em uma colisão forte com ${otherCar.driverName} (${incidentReasonLabel}) na volta ${lap}. Ambos os carros ficaram danificados e abandonaram a corrida.`
              : `${retiredCar.driverName} se envolveu em um acidente com ${otherCar.driverName} (${incidentReasonLabel}) na volta ${lap}. ${retiredCar.driverName} sofreu danos irreparáveis e abandonou, enquanto ${otherCar.driverName} conseguiu seguir na pista.`;
            retiredCar.dnfDetail = detailText;
            newPlayerDnfsThisLap.push({
              car: retiredCar,
              positionBeforeDnf: retiredCar.prevPos || retiredCar.pos,
              dnfType: crashDnfType,
              badgeLabel: crashBadgeLabel,
              title: crashTitle,
              description: detailText,
              otherDriverName: otherCar.driverName,
            });
          };

          if (outcomeRoll < 0.50) {
            // 50%: Both cars retire from the race
            dnfOccurredThisLap = true;
            carA.dnf = true;
            carA.dnfReason = dnfReasonType;
            carA.statusTag = '💥 ACIDENTE (DNF)';
            carA.lastLapTime = 'ABANDONO';
            carA.cumulativeTime = 900000 - lap * 100 + carA.prevPos;

            carB.dnf = true;
            carB.dnfReason = dnfReasonType;
            carB.statusTag = '💥 ACIDENTE (DNF)';
            carB.lastLapTime = 'ABANDONO';
            carB.cumulativeTime = 900000 - lap * 100 + carB.prevPos + 0.1;

            recordPlayerCollisionDnf(carA, carB, true);
            recordPlayerCollisionDnf(carB, carA, true);

            lapEvents.push({
              lap,
              description: `💥 ACIDENTE ENTRE DOIS CARROS! ${carA.driverName} e ${carB.driverName} colidiram (${incidentReasonLabel}) e os dois saíram da corrida!`,
              type: 'incident',
              isPlayerInvolved: involvesPlayer,
              intensity: 'extreme'
            });
          } else if (outcomeRoll < 0.70) {
            // 20%: Only carA retires; carB continues
            dnfOccurredThisLap = true;
            carA.dnf = true;
            carA.dnfReason = dnfReasonType;
            carA.statusTag = '💥 ACIDENTE (DNF)';
            carA.lastLapTime = 'ABANDONO';
            carA.cumulativeTime = 900000 - lap * 100 + carA.prevPos;

            recordPlayerCollisionDnf(carA, carB, false);

            carB.cumulativeTime = Number(((carB.cumulativeTime || 0) + 3.2).toFixed(3));
            carB.statusTag = '⚠️ TOQUE (SEGUIU)';

            lapEvents.push({
              lap,
              description: `💥 COLISÃO NA PISTA! ${carA.driverName} e ${carB.driverName} bateram (${incidentReasonLabel}) — ${carA.driverName} saiu da corrida e ${carB.driverName} seguiu na prova!`,
              type: 'incident',
              isPlayerInvolved: involvesPlayer,
              intensity: 'extreme'
            });
          } else if (outcomeRoll < 0.90) {
            // 20%: Only carB retires; carA continues
            dnfOccurredThisLap = true;
            carB.dnf = true;
            carB.dnfReason = dnfReasonType;
            carB.statusTag = '💥 ACIDENTE (DNF)';
            carB.lastLapTime = 'ABANDONO';
            carB.cumulativeTime = 900000 - lap * 100 + carB.prevPos;

            recordPlayerCollisionDnf(carB, carA, false);

            carA.cumulativeTime = Number(((carA.cumulativeTime || 0) + 3.2).toFixed(3));
            carA.statusTag = '⚠️ TOQUE (SEGUIU)';

            lapEvents.push({
              lap,
              description: `💥 COLISÃO NA PISTA! ${carA.driverName} e ${carB.driverName} bateram (${incidentReasonLabel}) — ${carB.driverName} saiu da corrida e ${carA.driverName} seguiu na prova!`,
              type: 'incident',
              isPlayerInvolved: involvesPlayer,
              intensity: 'extreme'
            });
          } else {
            // 10%: Both cars escape unharmed (saem ilesos)
            carA.cumulativeTime = Number(((carA.cumulativeTime || 0) + 1.6).toFixed(3));
            carB.cumulativeTime = Number(((carB.cumulativeTime || 0) + 1.6).toFixed(3));
            carA.statusTag = '⚠️ TOQUE (ILESO)';
            carB.statusTag = '⚠️ TOQUE (ILESO)';

            lapEvents.push({
              lap,
              description: `⚠️ TOQUE LADO A LADO! ${carA.driverName} e ${carB.driverName} se tocaram (${incidentReasonLabel}), mas os dois saíram ilesos e seguem na corrida!`,
              type: 'incident',
              isPlayerInvolved: involvesPlayer,
              intensity: 'intense'
            });
          }
        };

        // 1.5. STRATEGIC / PRO MODE SKIDS (DERRAPAGEM) & SKID-INDUCED ACCIDENTS:
        if (isStrategicMode) {
          cars.forEach(car => {
            if (!car || car.dnf || car.inPit) return;

            const isPlayer = car.isPlayer;
            const style = isPlayer
              ? car.playerCarSlot === 2
                ? drivingStyle2Ref.current
                : drivingStyleRef.current
              : car.currentStyle || ((car.aggressiveRainLaps || 0) > 0 ? 'agressivo' : 'equilibrado');
            const carCons = car.consistencyStat ?? car.cornerStat;

            const isDryCompound = car.tireCompound === 'Macio' || car.tireCompound === 'Médio' || car.tireCompound === 'Duro';
            const isWetCompound = car.tireCompound === 'Chuva Leve' || car.tireCompound === 'Chuva Pesada';
            const isSlickInRain = isRain && isDryCompound;
            const isWetInDry = !isRain && isWetCompound;
            const hasHeavyWet = catRules.allowedCompounds.includes('Chuva Pesada');
            const isMismatchedWet =
              (isLightRain && car.tireCompound === 'Chuva Pesada') ||
              (hasHeavyWet && isHeavyRain && car.tireCompound === 'Chuva Leve');

            let skidChance = 0;

            if (isRain) {
              // Realistic base wet skid probability governed by Consistency attribute
              skidChance += Math.max(0.002, (88 - carCons) * 0.00038);
            }

            // Wrong tire compound skid risk
            if (isSlickInRain) {
              skidChance += isHeavyRain ? 0.068 : 0.042;
            } else if (isWetInDry) {
              skidChance += 0.015;
            } else if (isMismatchedWet) {
              skidChance += isHeavyRain ? 0.018 : 0.01;
            }

            // Driving style impact on skid & accident risk (both dry and especially rain!)
            if (style === 'agressivo') {
              if (isRain) {
                const aggLaps = Math.max(1, car.aggressiveRainLaps || 1);
                skidChance += aggLaps === 1 ? 0.024 : aggLaps === 2 ? 0.042 : 0.065;
              } else {
                // Pushing Agressivo on dry asphalt carries a real lock-up / off-track risk
                skidChance += Math.max(0.006, (95 - carCons) * 0.00032);
              }
            } else if (style === 'conservador') {
              // Seguro mode dramatically lowers skid/crash risk
              skidChance *= 0.30;
            }

            if (car.tireHealth < 30) {
              skidChance += 0.009;
            }

            if (skidChance > 0 && Math.random() < skidChance) {
              incidentOccurredThisLap = true;
              const causeText = isSlickInRain
                ? `pneu seco (${car.tireCompound}) na chuva`
                : isWetInDry
                ? `pneu de chuva (${car.tireCompound}) no seco`
                : isRain && style === 'agressivo'
                ? `ritmo Agressivo na chuva`
                : style === 'agressivo'
                ? `ritmo Agressivo no limite`
                : isMismatchedWet
                ? `pneu ${car.tireCompound} inadequado`
                : `pista escorregadia`;

              // Check if there is an adjacent active car on track within < 1.0s distance
              const carTime = car.cumulativeTime ?? 0;
              const nearbyCar = cars
                .filter(
                  other =>
                    other &&
                    !other.dnf &&
                    !other.inPit &&
                    other.driverName !== car.driverName &&
                    Math.abs(other.prevPos - car.prevPos) === 1 &&
                    Math.abs((other.cumulativeTime ?? 0) - carTime) < 1.0
                )
                .sort(
                  (a, b) =>
                    Math.abs((a.cumulativeTime ?? 0) - carTime) -
                    Math.abs((b.cumulativeTime ?? 0) - carTime)
                )[0];

              // 25% chance of accident with another car if it is < 1.0s away
              if (nearbyCar && Math.random() < 0.25) {
                resolveTwoCarAccident(car, nearbyCar, `derrapagem por ${causeText}`, 'Acidente (Derrapagem)');
                return;
              }

              // Solo skid accident check: 20% chance in the rain (and 10% on dry track)
              const soloAccidentChance = isRain ? 0.20 : 0.10;
              if (Math.random() < soloAccidentChance) {
                dnfOccurredThisLap = true;
                car.dnf = true;
                car.dnfReason = 'Acidente (Derrapagem)';
                car.dnfDetail = `${car.driverName} perdeu o controle por ${causeText}, derrapou e bateu na barreira na volta ${lap}.`;
                car.statusTag = '💥 ACIDENTE (DNF)';
                car.lastLapTime = 'ABANDONO';
                car.cumulativeTime = 900000 - lap * 100 + car.prevPos;
                lapEvents.push({
                  lap,
                  description: `💥 ACIDENTE APÓS DERRAPAGEM! ${car.driverName} derrapou sozinho (${causeText}) e bateu na barreira — abandono!`,
                  type: 'incident',
                  isPlayerInvolved: car.isPlayer,
                  intensity: 'extreme'
                });
                if (car.isPlayer) {
                  newPlayerDnfsThisLap.push({
                    car,
                    positionBeforeDnf: car.prevPos || car.pos,
                    dnfType: 'skid_solo',
                    badgeLabel: 'DERRAPAGEM · BARREIRA',
                    title: 'DERRAPOU E BATEU NA BARREIRA',
                    description: `${car.driverName} perdeu a traseira por ${causeText}, derrapou forte e bateu na barreira na volta ${lap}, encerrando sua corrida imediatamente.`,
                  });
                }
                return;
              }

              // Skid without crash: time loss (retardo no tempo)
              const extraSpinLoss = Number((3.2 + Math.random() * 2.5).toFixed(1));
              car.cumulativeTime = Number(((car.cumulativeTime || 0) + extraSpinLoss).toFixed(3));
              car.lastLapTime = formatLapTimeFromSeconds(baseLapSec + extraSpinLoss);
              car.statusTag = '🌀 DERRAPOU!';
              if (car.isPlayer || car.pos <= 8) {
                lapEvents.push({
                  lap,
                  description: `🌀 DERRAPAGEM! ${car.driverName} derrapou (${causeText}) e perdeu +${extraSpinLoss}s!`,
                  type: 'incident',
                  isPlayerInvolved: car.isPlayer,
                  intensity: 'intense'
                });
              }
            }
          });
        }

        // 2. Single-pass Head-to-Head Overtaking (Blocked under Yellow Flag or Safety Car in Modo Profissional!)
        const activeCars = cars.filter(c => !c.dnf);

        if (!(isProMode && activeFlag !== 'green')) {
          // Sort active cars by their previous track position first so we can resolve on-track battles cleanly
          activeCars.sort((a, b) => a.prevPos - b.prevPos);
          const battledThisLap = new Set<string>();

          for (let i = 0; i < activeCars.length - 1; i++) {
            const leader = activeCars[i];
            const attacker = activeCars[i + 1];
            if (!leader || !attacker || leader.dnf || attacker.dnf) continue;
            if (leader.inPit || attacker.inPit) continue;
            if (battledThisLap.has(attacker.driverName)) continue;

            const leaderTime = leader.cumulativeTime ?? 0;
            const attackerTime = attacker.cumulativeTime ?? 0;
            const preLapGapSec = preLapGapToAheadMap.get(attacker.driverName) ?? 99;
            const wasInOneSecondSlipstream = preLapGapSec > 0 && preLapGapSec <= 1.35;

            // Attacker caught up to leader on track (or lunged from within the 1s slipstream window)
            if (attackerTime < leaderTime || (wasInOneSecondSlipstream && attackerTime <= leaderTime + 0.22)) {
              battledThisLap.add(attacker.driverName);

              const aiLatePushBoost = isProMode && (remainingLaps <= 1 || wasScRestart) ? 3.2 : 0;
              const attackerErsBoost = isProMode
                ? attacker.isPlayer
                  ? attacker.playerCarSlot === 2
                    ? playerProCombatBoost2
                    : playerProCombatBoost
                  : aiLatePushBoost
                : 0;
              const defenderErsBoost = isProMode
                ? leader.isPlayer
                  ? leader.playerCarSlot === 2
                    ? playerProCombatBoost2
                    : playerProCombatBoost
                  : aiLatePushBoost
                : 0;

              // Straight-line slipstream / DRS overtake power boost when attacking from <= ~1s behind on the straights
              const slipstreamOvertakeBoost = wasInOneSecondSlipstream
                ? track.straightWeight * (14.5 + (attacker.speedStat - leader.speedStat) * 0.18)
                : track.straightWeight * 7.5;
              const attackerStyleMod =
                attacker.currentStyle === 'agressivo' ? 5.5 : attacker.currentStyle === 'conservador' ? -3.0 : 0;
              const defenderStyleMod =
                leader.currentStyle === 'conservador' ? 2.5 : leader.currentStyle === 'agressivo' ? -1.5 : 0;
              const attackerOvertaking = attacker.overtakingStat ?? attacker.cornerStat;

              const attackPower =
                attacker.speedStat * track.straightWeight +
                attackerOvertaking * (track.cornerWeight + 0.15) +
                attacker.carPerf * 0.3 +
                (attacker.tireHealth - leader.tireHealth) * 0.22 +
                slipstreamOvertakeBoost +
                attackerStyleMod +
                attackerErsBoost;

              // A quantidade de ultrapassagem reduz na chuva (maior dificuldade de visão/spray e linha única molhada)
              const rainDefenseBonus = isRain ? (isHeavyRain ? 8.2 : 5.5) : 0;
              const defensePower =
                leader.defenseStat * (0.50 + track.defenseWeight) +
                (leader.consistencyStat ?? leader.cornerStat) * (track.cornerWeight * 0.5) +
                leader.carPerf * 0.3 +
                1.4 +
                rainDefenseBonus +
                defenderStyleMod +
                defenderErsBoost;

              const wetSprayBlocked = isRain && Math.random() < (isHeavyRain ? 0.50 : 0.36);

              if (wetSprayBlocked || attackPower + (Math.random() * 12 - 5) <= defensePower) {
                // Defender holds position!
                attacker.cumulativeTime = Number((leaderTime + (isRain ? 0.32 : 0.22)).toFixed(3));
                if (leader.isPlayer || attacker.isPlayer || leader.pos <= 4) {
                  leader.statusTag = leader.statusTag || '🛡️ DEF';
                }
              } else {
                // Overtake executes! Ensure the passing car pulls cleanly ahead with its brief speed burst
                if ((attacker.cumulativeTime ?? 0) >= leaderTime - 0.18) {
                  attacker.cumulativeTime = Number(
                    (leaderTime - (0.20 + Math.random() * 0.18)).toFixed(3)
                  );
                }

                // Realistic wheel-to-wheel collision chance scaled by driving style (Agressivo raises risk, Seguro lowers it)
                if (isStrategicMode) {
                  const baseOvertakeRisk = isRain ? 0.016 : 0.008;
                  const styleRiskMult =
                    attacker.currentStyle === 'agressivo' || leader.currentStyle === 'agressivo'
                      ? 1.75
                      : attacker.currentStyle === 'conservador' && leader.currentStyle === 'conservador'
                      ? 0.35
                      : 1.0;
                  if (Math.random() < baseOvertakeRisk * styleRiskMult) {
                    resolveTwoCarAccident(attacker, leader, 'tentativa de ultrapassagem', 'Acidente (Ultrapassagem)');
                  }
                }
              }
            }
          }
        }

        // 2.5. Safety Car or Yellow Flag trigger (F1 Pro Mode)
        if (
          hasSafetyCarActive &&
          activeFlag === 'green' &&
          remainingLaps >= 2 &&
          lap >= 2 &&
          (dnfOccurredThisLap ||
            (incidentOccurredThisLap && Math.random() < 0.55) ||
            (!proModeHadFlagThisRace && lap === Math.floor(totalLaps * 0.55) && Math.random() < 0.45))
        ) {
          proModeHadFlagThisRace = true;
          const triggerSafetyCar = dnfOccurredThisLap || Math.random() < 0.55;
          if (triggerSafetyCar) {
            activeFlag = 'sc';
            trackFlagStateRef.current = 'sc';
            scLapsRemainingRef.current = totalLaps <= 9 ? 1 : Math.min(2, remainingLaps);
            setTrackFlagState('sc');
            setScLapsRemaining(scLapsRemainingRef.current);

            if (gameSettings.soundEnabled && !skipToFinishRef.current) {
              startLineAudio.playSafetyCarAlert('sc', gameSettings.soundVolume);
            }
            setTeamRadioBanner({
              text: '🚨 SAFETY CAR NA PISTA! Pelotão reagrupado e parada nos Boxes com 50% menos perda de tempo!',
              variant: 'sc'
            });
            lapEvents.unshift({
              lap,
              description: `🚨 SAFETY CAR NA PISTA! Direção de prova acionou o Safety Car (${scLapsRemainingRef.current} voltas) — janela de Box com 50% menos tempo perdido!`,
              type: 'incident',
              isPlayerInvolved: true,
              intensity: 'extreme'
            });
          } else {
            activeFlag = 'yellow';
            trackFlagStateRef.current = 'yellow';
            scLapsRemainingRef.current = 1;
            setTrackFlagState('yellow');
            setScLapsRemaining(1);

            if (gameSettings.soundEnabled && !skipToFinishRef.current) {
              startLineAudio.playSafetyCarAlert('yellow', gameSettings.soundVolume);
            }
            setTeamRadioBanner({
              text: '⚠️ BANDEIRA AMARELA! Ultrapassagens proibidas e janela de Box reduzida (-50% tempo)!',
              variant: 'warning'
            });
            lapEvents.unshift({
              lap,
              description: `⚠️ BANDEIRA AMARELA NO CIRCUITO! Ultrapassagens suspensas e desgaste de pneus reduzido nesta volta.`,
              type: 'incident',
              isPlayerInvolved: true,
              intensity: 'intense'
            });
          }
        }

        // Pure deterministic sort by cumulativeTime (active cars first, DNF cars at bottom)
        const finalActive = cars.filter(c => !c.dnf).sort((a, b) => (a.cumulativeTime ?? 0) - (b.cumulativeTime ?? 0));
        const finalRetired = cars.filter(c => c.dnf).sort((a, b) => (a.cumulativeTime ?? 0) - (b.cumulativeTime ?? 0));

        // Under Safety Car in Modo Profissional, compress the pack intervals to 0.25s per car!
        if (isProMode && activeFlag === 'sc' && finalActive.length > 1) {
          const scLeaderTime = finalActive[0].cumulativeTime ?? 0;
          finalActive.forEach((c, idx) => {
            if (idx > 0 && !c.inPit) {
              c.cumulativeTime = Number((scLeaderTime + idx * 0.25).toFixed(3));
            }
          });
        }

        cars = [...finalActive, ...finalRetired];

        // 3. Update positions, gaps, and record overtake badges/logs
        if (cars.length === 0) return;
        const leaderTime = cars[0]?.cumulativeTime ?? 0;
        const fallbackRefLapSec = baseLapSec + 2.0;
        cars.forEach((car, idx) => {
          if (!car) return;
          const newPos = idx + 1;
          const posDiff = car.prevPos - newPos;
          car.pos = newPos;
          if (!car.referenceLapSeconds || car.referenceLapSeconds <= 10) {
            car.referenceLapSeconds = fallbackRefLapSec;
          }

          if (car.dnf) {
            car.gap = car.dnfReason === 'Falha no Motor' ? 'OUT (MOTOR)' : 'OUT (ACIDENTE)';
            return;
          }

          const exactGapSec =
            idx === 0 ? 0 : Math.max(0, Number(((car.cumulativeTime ?? 0) - leaderTime).toFixed(3)));
          car.gapSeconds = exactGapSec;
          car.gap = idx === 0 ? 'LÍDER' : `+${Math.max(0.2, exactGapSec).toFixed(1)}s`;

          if (!car.inPit && posDiff > 0) {
            car.overtakesCount = (car.overtakesCount || 0) + posDiff;
            if (!car.statusTag || !car.statusTag.startsWith('💥')) {
              car.statusTag = `⬆️+${posDiff}`;
            }
            const overtakenCar = cars[idx + 1];
            const isPlayerAttacker = car.isPlayer;
            const isPlayerDefender = overtakenCar?.isPlayer;

            const struggleDescriptions = [
              "Freada tardia e mergulho agressivo por dentro!",
              "Vácuo fulminante e lado a lado na reta!",
              "Grip superior e aceleração total na saída de curva!",
              "Bote cirúrgico em alta velocidade no ponto de frenagem!",
              "Pressão contínua, xadrez de pista e manobra impecável!"
            ];
            const struggleText = struggleDescriptions[(lap + idx) % struggleDescriptions.length];

            if (isPlayerAttacker) {
              lapEvents.push({
                lap,
                description: `🔥 ULTRAPASSAGEM SENSACIONAL! ${car.driverName} superou ${overtakenCar?.driverName || 'o rival'} e assumiu a P${newPos}! (${struggleText})`,
                type: 'overtake',
                attackerName: car.driverName,
                defenderName: overtakenCar?.driverName || 'Rival',
                attackerTeamId: car.teamId,
                defenderTeamId: overtakenCar?.teamId,
                isPlayerInvolved: true,
                newPosition: newPos,
                intensity: 'extreme'
              });
            } else if (isPlayerDefender) {
              lapEvents.push({
                lap,
                description: `⚠️ PRESSÃO NO PADDOCK! ${car.driverName} ultrapassou ${overtakenCar?.driverName || 'seu carro'} pela P${newPos}! (${struggleText})`,
                type: 'overtake',
                attackerName: car.driverName,
                defenderName: overtakenCar?.driverName || 'Você',
                attackerTeamId: car.teamId,
                defenderTeamId: overtakenCar?.teamId || car.teamId,
                isPlayerInvolved: true,
                newPosition: newPos,
                intensity: 'extreme'
              });
            } else if (newPos <= 6 && lapEvents.length < 3) {
              lapEvents.push({
                lap,
                description: `⚔️ LUTA DE WHEEL-TO-WHEEL! ${car.driverName} ultrapassa ${overtakenCar?.driverName || 'o rival'} pela P${newPos}! (${struggleText})`,
                type: 'overtake',
                attackerName: car.driverName,
                defenderName: overtakenCar?.driverName || 'Rival',
                attackerTeamId: car.teamId,
                defenderTeamId: overtakenCar?.teamId,
                isPlayerInvolved: false,
                newPosition: newPos,
                intensity: 'intense'
              });
            }
          } else if (!car.inPit && posDiff < 0 && !car.statusTag) {
            car.statusTag = `⬇️${posDiff}`;
          }
        });

        if (lapEvents.length === 0 && cars[0]) {
          lapEvents.push({
            lap,
            description: `Volta ${lap}/${totalLaps} · ${cars[0].driverName} lidera (${cars[0].tireCompound?.[0] || 'M'} ${cars[0].tireHealth || 100}%).`,
            type: 'normal'
          });
        }

        allRaceEvents.push(...lapEvents);
        const startProgress = Math.max(0, Math.min(0.05, initialProgress));
        if (!skipToFinishRef.current) {
          cars.forEach(c => {
            if (!c.dnf && !c.inPit) {
              const sH = (c as any)._lapStartTireHealth ?? c.tireHealth;
              const eH = (c as any)._lapTargetTireHealth ?? c.tireHealth;
              c.tireHealth = Math.round(sH + (eH - sH) * startProgress);
            }
          });
        }
        setCurrentLap(lap);
        setRacePositions([...cars]);
        setMidLapPassed(false);
        lapProgressRef.current = startProgress;
        lapProgressListenerRef.current?.(startProgress);

        // If any player car retired (DNF) on this lap during a live race, pause and open the DNF modal
        // so the player sees the exact failure cause and can choose to Fast Simulate Remaining or Continue Watching.
        let dnfEventsCommittedEarly = false;
        if (newPlayerDnfsThisLap.length > 0 && !skipToFinishRef.current) {
          const primaryDnf = newPlayerDnfsThisLap[0];
          const secondaryDnf = newPlayerDnfsThisLap[1];
          const allPlayerCars = cars.filter(c => c.isPlayer);
          const survivingTeammate = allPlayerCars.find(c => !c.dnf);
          const allPlayerCarsDnf = allPlayerCars.length > 0 && !survivingTeammate;

          racePausedForDnfRef.current = true;
          dnfEventsCommittedEarly = true;
          setRaceEventsLog(prev => [...lapEvents, ...prev].slice(0, 6));
          if (gameSettings.soundEnabled) {
            startLineAudio.playTeamRadioBeep(gameSettings.soundVolume, 'warning');
          }
          setPlayerDnfModal({
            driverName: primaryDnf.car.driverName,
            carSlot: primaryDnf.car.playerCarSlot,
            lap,
            totalLaps,
            positionBeforeDnf: primaryDnf.positionBeforeDnf,
            dnfType: primaryDnf.dnfType,
            badgeLabel: primaryDnf.badgeLabel,
            title: primaryDnf.title,
            description: primaryDnf.description,
            otherDriverName: primaryDnf.otherDriverName,
            secondaryDnfSummary: secondaryDnf
              ? `${secondaryDnf.car.playerCarSlot ? `Carro #${secondaryDnf.car.playerCarSlot} · ` : ''}${secondaryDnf.car.driverName} também abandonou (${secondaryDnf.title.toLowerCase()}).`
              : undefined,
            allPlayerCarsDnf,
            survivingCarSlot: survivingTeammate?.playerCarSlot,
            survivingDriverName: survivingTeammate?.driverName,
          });
        }

        // If player clicked "Simular até o Fim" / Simulação Rápida, resolve remaining laps immediately!
        if (skipToFinishRef.current) {
          cars.forEach(c => {
            if (typeof (c as any)._lapTargetTireHealth === 'number') {
              c.tireHealth = (c as any)._lapTargetTireHealth;
            }
          });
          setRacePositions([...cars]);
          setRaceEventsLog(prev => [...lapEvents, ...prev].slice(0, 6));
          setCurrentLap(lap);
          if (lap < totalLaps) {
            stepLap();
          } else {
            lapProgressRef.current = 1;
            lapProgressListenerRef.current?.(1);
            setMidLapPassed(true);
            finishRaceActions(cars, track, allRaceEvents);
          }
          return;
        }

        // Duration for P1 to complete 1 full lap around the circuit (~15s average at 1x, scaled per track length):
        const baseLapDurationMs = track.lapDurationMs ?? 15000;
        const getLapDurationMs = () => {
          if (skipToFinishRef.current) {
            return 80;
          }
          const rawSpeed = simSpeedRef.current || 1;
          const speedMultiplier = rawSpeed === 1 ? 0.81 : rawSpeed;
          return Math.round(baseLapDurationMs / speedMultiplier);
        };

        let currentProgress = startProgress;
        let lastFrameTime = performance.now();
        let lastTireUiSyncTime = lastFrameTime;
        let eventsCommitted = dnfEventsCommittedEarly;
        let p1CompletedCommitted = false;

        // On the final lap (lap === totalLaps), continue the simulation past P1's finish (currentProgress = 1.0)
        // until EVERY active (non-DNF) car on the grid has crossed the finish line!
        const maxRemToFinish =
          lap < totalLaps
            ? 0
            : cars.reduce((maxRem, c) => {
                if (c.dnf) return maxRem;
                const refSec = Math.max(20, c.referenceLapSeconds || baseLapSec);
                const endOffset = Math.max(0, c.gapSeconds ?? 0) / refSec;
                const rem = ((endOffset % 1) + 1) % 1;
                return Math.max(maxRem, rem);
              }, 0);
        const targetEndProgress = lap < totalLaps ? 1 : 1 + maxRemToFinish + 0.025;

        const animateLapProgress = (now: number) => {
          if (skipToFinishRef.current) {
            cars.forEach(c => {
              if (typeof (c as any)._lapTargetTireHealth === 'number') {
                c.tireHealth = (c as any)._lapTargetTireHealth;
              }
            });
            setRacePositions([...cars]);
            if (!eventsCommitted) {
              eventsCommitted = true;
              setRaceEventsLog(prev => [...lapEvents, ...prev].slice(0, 6));
            }
            setCurrentLap(lap);
            if (lap < totalLaps) {
              stepLap();
            } else {
              lapProgressRef.current = targetEndProgress;
              lapProgressListenerRef.current?.(targetEndProgress);
              setMidLapPassed(true);
              finishRaceActions(cars, track, allRaceEvents);
            }
            return;
          }

          if (racePausedForDnfRef.current) {
            lastFrameTime = now;
            raceRafRef.current = requestAnimationFrame(animateLapProgress);
            return;
          }

          const dt = Math.max(0, Math.min(100, now - lastFrameTime));
          lastFrameTime = now;
          const lapDuration = getLapDurationMs();
          currentProgress += dt / lapDuration;

          // Step down each car's tireHealth 1 by 1 gradually across the lap
          const clampedProg = Math.max(0, Math.min(1, currentProgress));
          let playerTireTicked = false;
          let anyAiTireTicked = false;
          for (let i = 0; i < cars.length; i++) {
            const c = cars[i];
            if (c.dnf || c.inPit) continue;
            const sH = (c as any)._lapStartTireHealth ?? c.tireHealth;
            const eH = (c as any)._lapTargetTireHealth ?? c.tireHealth;
            const nextH = Math.round(sH + (eH - sH) * clampedProg);
            if (nextH !== c.tireHealth) {
              c.tireHealth = nextH;
              if (c.isPlayer) playerTireTicked = true;
              else anyAiTireTicked = true;
            }
          }
          if (playerTireTicked || (anyAiTireTicked && now - lastTireUiSyncTime >= 220)) {
            lastTireUiSyncTime = now;
            setRacePositions([...cars]);
          }

          // Commit overtake/incident log mid-lap right as the cars pass each other on track
          if (!eventsCommitted && currentProgress >= 0.48) {
            eventsCommitted = true;
            setMidLapPassed(true);
            setRaceEventsLog(prev => [...lapEvents, ...prev].slice(0, 6));
          }

          // When P1 crosses the finish line on the final lap (currentProgress >= 1), lock final lap tire targets
          // while trailing cars continue racing to the finish line
          if (!p1CompletedCommitted && currentProgress >= 1) {
            p1CompletedCommitted = true;
            cars.forEach(c => {
              if (typeof (c as any)._lapTargetTireHealth === 'number') {
                c.tireHealth = (c as any)._lapTargetTireHealth;
              }
            });
            setCurrentLap(lap);
            setRacePositions([...cars]);
          }

          if (currentProgress < targetEndProgress) {
            lapProgressRef.current = currentProgress;
            lapProgressListenerRef.current?.(currentProgress);
            raceRafRef.current = requestAnimationFrame(animateLapProgress);
          } else {
            // All active cars on the grid have now crossed the Start/Finish line!
            cars.forEach(c => {
              if (typeof (c as any)._lapTargetTireHealth === 'number') {
                c.tireHealth = (c as any)._lapTargetTireHealth;
              }
            });
            if (!eventsCommitted) {
              eventsCommitted = true;
              setMidLapPassed(true);
              setRaceEventsLog(prev => [...lapEvents, ...prev].slice(0, 6));
            }
            setCurrentLap(lap);

            if (lap < totalLaps) {
              const overshoot = Math.max(0, Math.min(0.04, currentProgress - 1));
              stepLap(overshoot);
            } else {
              setRacePositions([...cars]);
              lapProgressRef.current = targetEndProgress;
              lapProgressListenerRef.current?.(targetEndProgress);
              finishRaceActions(cars, track, allRaceEvents);
            }
          }
        };

        raceRafRef.current = requestAnimationFrame(animateLapProgress);
      } else {
        finishRaceActions(cars, track, allRaceEvents);
      }
    };

    stepLap();
  };

  const finishRaceActions = (finalCars: LiveRaceCar[], track: Track, allRaceEvents: RaceEvent[] = []) => {
    if (!driver) return;
    if (raceRafRef.current) cancelAnimationFrame(raceRafRef.current);
    racePausedForDnfRef.current = false;
    setPlayerDnfModal(null);
    setIsRacing(false);
    setHighlightIndex(0);

    const pointsTable = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
    const isTeamMode = driver.careerMode === 'team' && Boolean(driver.customTeam);
    const playerCars = finalCars.filter(c => c.isPlayer);
    const bestPlayerCar =
      [...playerCars].sort((a, b) => a.pos - b.pos)[0] ||
      finalCars.find(c => c.isPlayer) ||
      finalCars[0];
    const teamCar1Entry = finalCars.find(c => c.playerCarSlot === 1) || bestPlayerCar;
    const teamCar2Entry = finalCars.find(c => c.playerCarSlot === 2);

    const playerEntry = bestPlayerCar;
    const position = playerEntry.pos;
    const isPlayerDnf = isTeamMode
      ? playerCars.length > 0 && playerCars.every(c => c.dnf)
      : Boolean(playerEntry.dnf);

    if (!isPlayerDnf && position === 1 && gameSettings.soundEnabled) {
      startLineAudio.playVictoryFanfare(gameSettings.soundVolume);
    }

    // 1. Determine Fastest Lap of the race across all cars
    const fastestLapCar = [...finalCars].sort((a, b) => a.bestLapSeconds - b.bestLapSeconds)[0] || playerEntry;
    const fastestLapNum = (fastestLapCar as any).bestLapLap || Math.max(2, Math.floor(track.laps * 0.75));
    const isPlayerFastestLap = !fastestLapCar.dnf && fastestLapCar.isPlayer && fastestLapCar.pos <= 10;
    const extraFastestLapPoints = isPlayerFastestLap ? 1 : 0;

    // 2. Determine Driver with Most Overtakes (Piloto do Dia)
    const mostOvertakesCar = [...finalCars].sort((a, b) => (b.overtakesCount || 0) - (a.overtakesCount || 0))[0] || playerEntry;
    const maxOvertakesCount = mostOvertakesCar.overtakesCount || 0;
    const isPlayerMostOvertakes =
      !mostOvertakesCar.dnf &&
      mostOvertakesCar.isPlayer &&
      (mostOvertakesCar.overtakesCount || 0) === maxOvertakesCount &&
      maxOvertakesCount > 0;

    // Extra awards for player (scaled fairly by category in Team Mode)
    const catEconomyConfig =
      driver.category === 'kart'
        ? { fixedTv: 0.25, awardBonus: 0.15, p1: 0.50, p23: 0.35, p46: 0.24, p710: 0.15, p11: 0.08, dnf: 0.04 }
        : driver.category === 'f3'
        ? { fixedTv: 0.55, awardBonus: 0.28, p1: 0.95, p23: 0.68, p46: 0.46, p710: 0.30, p11: 0.15, dnf: 0.08 }
        : driver.category === 'f2'
        ? { fixedTv: 1.00, awardBonus: 0.45, p1: 1.55, p23: 1.12, p46: 0.76, p710: 0.48, p11: 0.25, dnf: 0.12 }
        : { fixedTv: 1.80, awardBonus: 0.75, p1: 2.50, p23: 1.85, p46: 1.30, p710: 0.85, p11: 0.45, dnf: 0.20 };

    let extraBonusXp = 0;
    let extraBonusMoney = 0;
    if (isPlayerFastestLap) {
      extraBonusXp += 2;
      extraBonusMoney += isTeamMode ? catEconomyConfig.awardBonus : 0.50;
    }
    if (isPlayerMostOvertakes) {
      extraBonusXp += 2;
      extraBonusMoney += isTeamMode ? catEconomyConfig.awardBonus : 0.50;
    }

    const calcCarPoints = (c?: LiveRaceCar) => {
      if (!c || c.dnf || c.pos > 10) return 0;
      const base = pointsTable[c.pos - 1] || 0;
      const fl = fastestLapCar.driverName === c.driverName ? 1 : 0;
      return base + fl;
    };
    const calcCarPrize = (c?: LiveRaceCar) => {
      if (!c) return 0;
      if (isTeamMode) {
        if (c.dnf) return catEconomyConfig.dnf;
        if (c.pos === 1) return catEconomyConfig.p1;
        if (c.pos <= 3) return catEconomyConfig.p23;
        if (c.pos <= 6) return catEconomyConfig.p46;
        if (c.pos <= 10) return catEconomyConfig.p710;
        return catEconomyConfig.p11;
      }
      if (c.dnf) return 0.05;
      if (c.pos === 1) return 1.8;
      if (c.pos <= 3) return 1.0;
      if (c.pos <= 10) return 0.4;
      return 0.1;
    };

    const pointsWon = isTeamMode
      ? calcCarPoints(teamCar1Entry) + calcCarPoints(teamCar2Entry)
      : (!isPlayerDnf && position <= 10 ? pointsTable[position - 1] : 0) + extraFastestLapPoints;

    const car1PrizeMoney = Number(calcCarPrize(teamCar1Entry).toFixed(2));
    const car2PrizeMoney = isTeamMode ? Number(calcCarPrize(teamCar2Entry).toFixed(2)) : 0;
    const rawPrizeSum = isTeamMode
      ? car1PrizeMoney + car2PrizeMoney
      : calcCarPrize(playerEntry);
    const prizeWon = Number((rawPrizeSum + extraBonusMoney).toFixed(2));
    const repGain = isPlayerDnf ? 0 : position === 1 ? 12 : position <= 3 ? 8 : position <= 10 ? 4 : 1;

    const podium = finalCars.slice(0, 3).map(c => ({
      driverName: c.driverName,
      teamId: c.teamId,
      gap: c.gap,
      isPlayer: c.isPlayer
    }));

    // 3. Track all 6 Season Goals (3 Fáceis, 2 Médias, 1 Difícil)
    const activeGoals = (driver.seasonGoals && driver.seasonGoals.length === 6)
      ? driver.seasonGoals
      : getInitialSeasonGoals();

    const totalRetainerMoney = activeGoals.reduce((sum, c) => sum + (c.perRaceRetainer || 0), 0);

    // Mixed per-race team economics: Fixed TV/Sponsor + Variable Car #1/#2 Prizes + Track Awards - Per-Race Driver Payroll
    const seasonTrackCount = Math.max(5, TRACKS.filter(t => t.category === driver.category).length);
    const perRaceDriverPayroll =
      isTeamMode && driver.customTeam
        ? Number(
            (
              (driver.customTeam.hiredDrivers[0].contract.salaryPerSeason +
                driver.customTeam.hiredDrivers[1].contract.salaryPerSeason) /
              seasonTrackCount
            ).toFixed(2)
          )
        : 0;
    const fixedTeamTvSponsor = isTeamMode ? catEconomyConfig.fixedTv : 0;
    const teamNetProfit = isTeamMode
      ? Number(
          (
            fixedTeamTvSponsor +
            totalRetainerMoney +
            car1PrizeMoney +
            car2PrizeMoney +
            extraBonusMoney -
            perRaceDriverPayroll
          ).toFixed(2)
        )
      : Number((prizeWon + totalRetainerMoney).toFixed(2));
    const projectedNewBalance = Number(Math.max(0, driver.money + teamNetProfit).toFixed(2));

    const updatedGoals = activeGoals.map(goal => {
      let curProg = goal.currentProgress || 0;
      let newlyProgressed = false;

      if (!isPlayerDnf) {
        switch (goal.id) {
          case 'goal_facil_1_points':
            if (position <= 10) {
              curProg += 1;
              newlyProgressed = true;
            }
            break;
          case 'goal_facil_2_pit':
            if (playerEntry.pitStops <= 1) {
              curProg += 1;
              newlyProgressed = true;
            }
            break;
          case 'goal_facil_3_score':
            curProg += pointsWon;
            if (pointsWon > 0) newlyProgressed = true;
            break;
          case 'goal_media_1_podiums':
            if (position <= 3) {
              curProg += 1;
              newlyProgressed = true;
            }
            break;
          case 'goal_media_2_points':
            curProg += pointsWon;
            if (pointsWon > 0) newlyProgressed = true;
            break;
          case 'goal_dificil_1_victory_top3':
            if (position === 1) {
              curProg = Math.max(curProg, 1);
              newlyProgressed = true;
            }
            break;
          default:
            break;
        }
      }

      const isCompleted = curProg >= goal.targetValue;

      return {
        ...goal,
        currentProgress: curProg,
        isCompleted: isCompleted || (goal.isCompleted ?? false),
        newlyProgressed
      };
    });

    // 4. Evolve both contracted drivers in Team Career Mode automatically from race results + attribute preference
    const driverGrowthSummary: {
      driverName: string;
      carSlot: 1 | 2;
      pos: number;
      points: number;
      xpGained: number;
      xpProgressAfter?: number;
      preferenceLabel?: string;
      xpReason?: string;
      atMaxPotential?: boolean;
      grewAttributes: string[];
    }[] = [];

    let updatedHiredDrivers = driver.customTeam?.hiredDrivers;
    if (isTeamMode && driver.customTeam) {
      const deptEffects = getDepartmentPerformanceEffects(driver.customTeam.departments, driver.category);
      const attrLabels: Record<keyof Driver['attributes'], string> = {
        speed: 'Velocidade',
        overtaking: 'Ultrapassagem',
        defense: 'Defesa',
        consistency: 'Controle',
        starts: 'Largada',
      };
      const attrKeys: (keyof Driver['attributes'])[] = [
        'speed',
        'overtaking',
        'defense',
        'consistency',
        'starts',
      ];

      updatedHiredDrivers = driver.customTeam.hiredDrivers.map((contract, idx) => {
        const slotNum = (idx + 1) as 1 | 2;
        const finishCar = finalCars.find(
          c => c.playerCarSlot === slotNum || c.driverName === contract.name
        );
        const fPos = finishCar ? finishCar.pos : 15;
        const fDnf = Boolean(finishCar?.dnf);
        const fPts = calcCarPoints(finishCar);
        const overtakes = !fDnf ? finishCar?.overtakesCount || 0 : 0;
        const qIdx = qualifyingResults.findIndex(
          q => q.playerCarSlot === slotNum || q.driverName === contract.name
        );
        const startGridPos = qIdx !== -1 ? qIdx + 1 : fPos;
        const gridGain = !fDnf ? Math.max(0, startGridPos - fPos) : 0;
        const isFastestForDriver = !fDnf && fastestLapCar.driverName === contract.name;

        const posXp = fDnf
          ? 15
          : fPos === 1
          ? 68
          : fPos === 2
          ? 56
          : fPos === 3
          ? 48
          : fPos <= 5
          ? 40
          : fPos <= 10
          ? 32
          : fPos <= 15
          ? 24
          : 18;
        const gridXp = Math.min(16, gridGain * 4);
        const overtakeXp = Math.min(18, overtakes * 3);
        const fastestLapXp = isFastestForDriver ? 15 : 0;
        const cleanTop10Xp = !fDnf && fPos <= 10 ? 6 : 0;

        const initialOvr = Math.round(
          (contract.attributes.speed +
            contract.attributes.overtaking +
            contract.attributes.defense +
            contract.attributes.consistency +
            contract.attributes.starts) /
            5
        );
        const youthMult = contract.age <= 20 && contract.potential - initialOvr >= 8 ? 1.12 : 1.0;
        const rawResultXp = posXp + gridXp + overtakeXp + fastestLapXp + cleanTop10Xp;
        const xpGain = Math.round(rawResultXp * deptEffects.driverXpMultiplier * youthMult);

        const reasonParts: string[] = [fDnf ? `DNF (+${posXp})` : `P${fPos} (+${posXp})`];
        if (gridXp > 0) reasonParts.push(`+${gridGain} pos (+${gridXp})`);
        if (overtakeXp > 0) reasonParts.push(`${overtakes} ultrap. (+${overtakeXp})`);
        if (fastestLapXp > 0) reasonParts.push(`Volta Rápida (+${fastestLapXp})`);
        if (deptEffects.driverXpMultiplier > 1.01) {
          reasonParts.push(`CT ${deptEffects.driverXpMultiplier.toFixed(2)}x`);
        }
        const xpReason = reasonParts.join(' · ');

        const pref: AttributePreference = contract.attributePreference || 'equilibrado';
        const raceHighlightAttr: keyof Driver['attributes'] = isFastestForDriver
          ? 'speed'
          : overtakes >= 3
          ? 'overtaking'
          : gridGain >= 2
          ? 'starts'
          : !fDnf && fPos <= 10
          ? 'consistency'
          : 'defense';

        let totalXp = (contract.xpProgress || 0) + xpGain;
        const nextAttrs = { ...contract.attributes };
        const lastGrowth: Partial<Driver['attributes']> = {};
        const attrCap = Math.min(99, contract.potential + 5);
        let atMaxPotential = false;

        while (totalXp >= 100) {
          const curOvr = Math.round(
            (nextAttrs.speed +
              nextAttrs.overtaking +
              nextAttrs.defense +
              nextAttrs.consistency +
              nextAttrs.starts) /
              5
          );
          if (curOvr >= contract.potential) {
            totalXp = 100;
            atMaxPotential = true;
            break;
          }

          totalXp -= 100;
          const numUpgrades = driver.customTeam!.departments.centroTreino >= 5 ? 2 : 1;

          for (let u = 0; u < numUpgrades; u++) {
            const loopOvr = Math.round(
              (nextAttrs.speed +
                nextAttrs.overtaking +
                nextAttrs.defense +
                nextAttrs.consistency +
                nextAttrs.starts) /
                5
            );
            if (loopOvr >= contract.potential) {
              atMaxPotential = true;
              break;
            }

            let targetKey: keyof Driver['attributes'] | null = null;

            if (pref !== 'equilibrado' && nextAttrs[pref] < attrCap) {
              // 1st point always honors driver's attribute preference; 2nd bonus point also favors it unless far ahead
              if (u === 0 || nextAttrs[pref] <= loopOvr + 6) {
                targetKey = pref;
              }
            }

            if (!targetKey) {
              const eligible = attrKeys.filter(k => nextAttrs[k] < attrCap);
              if (eligible.length > 0) {
                eligible.sort((a, b) => {
                  const diff = nextAttrs[a] - nextAttrs[b];
                  if (Math.abs(diff) <= 1) {
                    if (a === raceHighlightAttr && b !== raceHighlightAttr) return -1;
                    if (b === raceHighlightAttr && a !== raceHighlightAttr) return 1;
                  }
                  return diff;
                });
                targetKey = eligible[0];
              }
            }

            if (targetKey && nextAttrs[targetKey] < attrCap) {
              nextAttrs[targetKey] += 1;
              lastGrowth[targetKey] = (lastGrowth[targetKey] || 0) + 1;
            }
          }
        }

        const finalOvr = Math.round(
          (nextAttrs.speed +
            nextAttrs.overtaking +
            nextAttrs.defense +
            nextAttrs.consistency +
            nextAttrs.starts) /
            5
        );
        if (finalOvr >= contract.potential) {
          atMaxPotential = true;
        }

        const grewLabels = (Object.entries(lastGrowth) as [keyof Driver['attributes'], number][])
          .filter(([, val]) => val > 0)
          .map(([k, val]) => `${attrLabels[k]} +${val}`);

        driverGrowthSummary.push({
          driverName: contract.name,
          carSlot: slotNum,
          pos: fPos,
          points: fPts,
          xpGained: xpGain,
          xpProgressAfter: totalXp,
          preferenceLabel: getAttributePreferenceLabel(pref),
          xpReason,
          atMaxPotential,
          grewAttributes: grewLabels,
        });

        return {
          ...contract,
          attributes: nextAttrs,
          xpProgress: totalXp,
          attributePreference: pref,
          lastRaceGrowth: Object.keys(lastGrowth).length > 0 ? lastGrowth : undefined,
          lastRaceXpBreakdown: xpReason,
          seasonStats: {
            ...contract.seasonStats,
            points: (contract.seasonStats?.points || 0) + fPts,
            wins: (contract.seasonStats?.wins || 0) + (!fDnf && fPos === 1 ? 1 : 0),
            podiums: (contract.seasonStats?.podiums || 0) + (!fDnf && fPos <= 3 ? 1 : 0),
          },
        };
      }) as unknown as [TeamContractDriver, TeamContractDriver];
    }

    // Build Top 3 Most Important Moments of the Race from the recorded log
    const winOvertakeEvent = [...allRaceEvents]
      .reverse()
      .find(e => e.type === 'overtake' && e.newPosition === 1);

    const winnerCar = finalCars[0] || playerEntry;
    const moment1 = winOvertakeEvent
      ? {
          id: 'moment-1-win',
          title: 'A Ultrapassagem da Vitória',
          lapLabel: `VOLTA ${winOvertakeEvent.lap}`,
          badge: 'DISPUTA PELA P1',
          description: winOvertakeEvent.description,
          category: 'win_overtake' as const,
        }
      : {
          id: 'moment-1-win',
          title: 'Vitória de Ponta a Ponta',
          lapLabel: `VOLTA 1 → ${track.laps}`,
          badge: 'DOMÍNIO P1',
          description: `🏁 ${winnerCar.driverName} controlou o pelotão ao longo das ${track.laps} voltas em ${track.name} e confirmou a vitória na bandeirada!`,
          category: 'win_overtake' as const,
        };

    const moment2 = {
      id: 'moment-2-fastest',
      title: 'A Volta Mais Rápida do GP',
      lapLabel: `VOLTA ${fastestLapNum}`,
      badge: fastestLapCar.isPlayer ? 'RECORDE DA PISTA (+1 PT)' : 'VOLTA MAIS RÁPIDA',
      description: `⚡ ${fastestLapCar.driverName} registrou a volta mais rápida da corrida na Volta ${fastestLapNum} cravando ${fastestLapCar.bestLapTimeStr || '1:14.280'} com compostos ${fastestLapCar.tireCompound}!`,
      category: 'fastest_lap' as const,
    };

    const remainingActionEvents = allRaceEvents.filter(
      e => e !== winOvertakeEvent && e.type !== 'normal'
    );
    const bestPlayerOvertake = [...remainingActionEvents]
      .filter(e => e.type === 'overtake' && e.isPlayerInvolved)
      .sort((a, b) => (a.newPosition || 20) - (b.newPosition || 20))[0];
    const bestPlayerDramaticEvent = [...remainingActionEvents]
      .reverse()
      .find(e => e.isPlayerInvolved && (e.type === 'incident' || e.type === 'pit' || e.type === 'overtake'));
    const bestRaceDramaticEvent = [...remainingActionEvents]
      .reverse()
      .find(e => e.intensity === 'extreme' || e.type === 'incident' || e.type === 'overtake' || e.type === 'pit');

    const chosenThirdEvent = bestPlayerOvertake || bestPlayerDramaticEvent || bestRaceDramaticEvent;
    const moment3 = chosenThirdEvent
      ? {
          id: 'moment-3-log',
          title:
            chosenThirdEvent.type === 'overtake'
              ? chosenThirdEvent.isPlayerInvolved
                ? 'Manobra Decisiva do Seu GP'
                : 'Duelo Roda a Roda no Pelotão'
              : chosenThirdEvent.type === 'incident'
              ? 'Momento de Alta Tensão na Pista'
              : 'Chamada Estratégica nos Boxes',
          lapLabel: `VOLTA ${chosenThirdEvent.lap}`,
          badge:
            chosenThirdEvent.type === 'overtake'
              ? `ULTRAPASSAGEM ${chosenThirdEvent.newPosition ? `P${chosenThirdEvent.newPosition}` : ''}`.trim()
              : chosenThirdEvent.type === 'incident'
              ? 'INCIDENTE DE PISTA'
              : 'PIT WALL BOX',
          description: chosenThirdEvent.description,
          category: (chosenThirdEvent.type === 'incident'
            ? 'incident'
            : chosenThirdEvent.type === 'pit'
            ? 'pit'
            : 'overtake') as 'overtake' | 'incident' | 'pit',
        }
      : {
          id: 'moment-3-log',
          title: 'Show de Ultrapassagens (Piloto do Dia)',
          lapLabel: `${track.laps} VOLTAS`,
          badge: `+${maxOvertakesCount} POSIÇÕES`,
          description: `🔥 ${mostOvertakesCar.driverName} protagonizou a maior escalada do GP com ${maxOvertakesCount} ultrapassagens confirmadas no log oficial!`,
          category: 'overtake' as const,
        };

    setPostRaceResult({
      position,
      points: pointsWon,
      prize: prizeWon,
      repGain,
      pitStops: playerEntry.pitStops,
      podium,
      fastestLap: {
        driverName: fastestLapCar.driverName,
        lapTime: fastestLapCar.bestLapTimeStr || '1:14.280',
        isPlayer: fastestLapCar.isPlayer,
        lap: fastestLapNum
      },
      mostOvertakes: {
        driverName: mostOvertakesCar.driverName,
        count: maxOvertakesCount,
        isPlayer: mostOvertakesCar.isPlayer
      },
      fastestLapBonusWon: isPlayerFastestLap,
      mostOvertakesBonusWon: isPlayerMostOvertakes,
      highlights: [moment1, moment2, moment3],
      sponsorBonuses: updatedGoals.map(c => ({
        name: c.name,
        logo: c.logo,
        title: c.title,
        currentProgress: c.currentProgress || 0,
        targetValue: c.targetValue,
        isCompleted: c.isCompleted || false,
        achieved: (c as any).newlyProgressed || c.isCompleted || false,
        rewardMoney: c.rewardMoney,
        rewardXp: c.rewardXp,
        perRaceRetainer: c.perRaceRetainer
      })),
      totalSponsorMoney: Number(totalRetainerMoney.toFixed(2)),
      totalSponsorXp: 0,
      ...(isTeamMode
        ? {
            driverGrowthSummary,
            teamFinanceBreakdown: {
              fixedTvSponsor: fixedTeamTvSponsor,
              sponsorRetainer: Number(totalRetainerMoney.toFixed(2)),
              car1Name: teamCar1Entry.driverName,
              car1Pos: teamCar1Entry.pos,
              car1Prize: car1PrizeMoney,
              car2Name: teamCar2Entry?.driverName || 'Carro #2',
              car2Pos: teamCar2Entry?.pos || 20,
              car2Prize: car2PrizeMoney,
              bonusAwards: Number(extraBonusMoney.toFixed(2)),
              driverPayrollCost: perRaceDriverPayroll,
              netProfit: teamNetProfit,
              newBalance: projectedNewBalance,
            },
            teamCar1Result: {
              driverName: teamCar1Entry.driverName,
              pos: teamCar1Entry.pos,
              points: calcCarPoints(teamCar1Entry),
              dnf: Boolean(teamCar1Entry.dnf),
            },
            teamCar2Result: teamCar2Entry
              ? {
                  driverName: teamCar2Entry.driverName,
                  pos: teamCar2Entry.pos,
                  points: calcCarPoints(teamCar2Entry),
                  dnf: Boolean(teamCar2Entry.dnf),
                }
              : undefined,
          }
        : (() => {
            const soloGridIdx = qualifyingResults.findIndex(q => q.isPlayer);
            const soloGridPos = soloGridIdx !== -1 ? soloGridIdx + 1 : position;
            const soloGridGain = !isPlayerDnf ? Math.max(0, soloGridPos - position) : 0;
            const soloBaseXp = isPlayerDnf
              ? 1
              : position === 1
              ? 6
              : position <= 3
              ? 5
              : position <= 6
              ? 4
              : position <= 10
              ? 3
              : 2;
            const soloGridBonusXp = soloGridGain >= 3 ? 1 : 0;
            const soloTotalXp = soloBaseXp + extraBonusXp + soloGridBonusXp;
            const soloReasons: string[] = [isPlayerDnf ? `DNF (+${soloBaseXp})` : `P${position} (+${soloBaseXp})`];
            if (isPlayerFastestLap) soloReasons.push('Volta Rápida (+2)');
            if (isPlayerMostOvertakes) soloReasons.push('Mais Ultrap. (+2)');
            if (soloGridBonusXp > 0) soloReasons.push(`+${soloGridGain} pos (+1)`);
            const soloPref: AttributePreference = driver.attributePreference || 'equilibrado';
            const soloAutoEnabled = driver.autoEvolveXp !== false;
            const soloHighlightAttr: keyof Driver['attributes'] = isPlayerFastestLap
              ? 'speed'
              : isPlayerMostOvertakes || (playerEntry.overtakesCount || 0) >= 3
              ? 'overtaking'
              : soloGridGain >= 2
              ? 'starts'
              : !isPlayerDnf && position <= 10
              ? 'consistency'
              : 'defense';
            const previewAuto = soloAutoEnabled
              ? applyAutoEvolutionToDriver(
                  driver.attributes,
                  trainingPoints + soloTotalXp,
                  soloPref,
                  soloHighlightAttr
                )
              : {
                  nextAttrs: driver.attributes,
                  remainingXp: trainingPoints + soloTotalXp,
                  grewAttributes: [] as string[],
                };
            return {
              xpGained: soloTotalXp,
              xpRemaining: previewAuto.remainingXp,
              xpReason: soloReasons.join(' · '),
              autoGrewAttributes: previewAuto.grewAttributes,
              autoPreferenceLabel: getAttributePreferenceLabel(soloPref),
            };
          })()),
    } as any);

    const totalMoneyWon = isTeamMode ? teamNetProfit : Number((prizeWon + totalRetainerMoney).toFixed(2));
    const soloGridIdxFinal = !isTeamMode ? qualifyingResults.findIndex(q => q.isPlayer) : -1;
    const soloGridPosFinal = soloGridIdxFinal !== -1 ? soloGridIdxFinal + 1 : position;
    const soloGridGainFinal = !isTeamMode && !isPlayerDnf ? Math.max(0, soloGridPosFinal - position) : 0;
    const soloBaseXpFinal = isPlayerDnf
      ? 1
      : position === 1
      ? 6
      : position <= 3
      ? 5
      : position <= 6
      ? 4
      : position <= 10
      ? 3
      : 2;
    const totalTpWon = isTeamMode
      ? 0
      : soloBaseXpFinal + extraBonusXp + (soloGridGainFinal >= 3 ? 1 : 0);

    let nextSoloAttributes = driver.attributes;
    let nextSoloTrainingPoints = trainingPoints + totalTpWon;
    let soloDidAutoEvolve = false;

    if (!isTeamMode && driver.autoEvolveXp !== false) {
      const soloPref: AttributePreference = driver.attributePreference || 'equilibrado';
      const soloHighlightAttr: keyof Driver['attributes'] = isPlayerFastestLap
        ? 'speed'
        : isPlayerMostOvertakes || (playerEntry.overtakesCount || 0) >= 3
        ? 'overtaking'
        : soloGridGainFinal >= 2
        ? 'starts'
        : !isPlayerDnf && position <= 10
        ? 'consistency'
        : 'defense';
      const autoResult = applyAutoEvolutionToDriver(
        driver.attributes,
        trainingPoints + totalTpWon,
        soloPref,
        soloHighlightAttr
      );
      nextSoloAttributes = autoResult.nextAttrs;
      nextSoloTrainingPoints = autoResult.remainingXp;
      soloDidAutoEvolve = autoResult.grewAttributes.length > 0;
    }

    updateActiveDriver(prev => ({
      ...prev,
      money: Number(Math.max(0, prev.money + totalMoneyWon).toFixed(2)),
      reputation: Math.min(100, prev.reputation + repGain),
      ...(prev.customTeam && updatedHiredDrivers
        ? {
            attributes: { ...updatedHiredDrivers[0].attributes },
            customTeam: {
              ...prev.customTeam,
              hiredDrivers: updatedHiredDrivers,
            },
          }
        : soloDidAutoEvolve
        ? {
            attributes: nextSoloAttributes,
            lockedAttributes: nextSoloAttributes,
            trainingPoints: nextSoloTrainingPoints,
            seasonAttributeHistory: {
              ...(prev.seasonAttributeHistory || {
                0: { ...(prev.lockedAttributes || prev.attributes) },
              }),
              [currentRaceIndex + 1]: { ...nextSoloAttributes },
            },
          }
        : {
            trainingPoints: nextSoloTrainingPoints,
          }),
      careerStats: {
        ...prev.careerStats,
        races: prev.careerStats.races + 1,
        wins:
          prev.careerStats.wins +
          (isTeamMode
            ? playerCars.filter(c => !c.dnf && c.pos === 1).length
            : !isPlayerDnf && position === 1
            ? 1
            : 0),
        podiums:
          prev.careerStats.podiums +
          (isTeamMode
            ? playerCars.filter(c => !c.dnf && c.pos <= 3).length
            : !isPlayerDnf && position <= 3
            ? 1
            : 0),
        points: prev.careerStats.points + pointsWon
      },
      seasonGoals: updatedGoals,
      activeSponsors: updatedGoals,
      sponsorshipEarnings: {
        money: Number(((prev.sponsorshipEarnings?.money || 0) + totalRetainerMoney).toFixed(2)),
        xp: (prev.sponsorshipEarnings?.xp || 0),
        completedCount: prev.sponsorshipEarnings?.completedCount || 0
      }
    }));

    if (!isTeamMode) {
      setTrainingPoints(nextSoloTrainingPoints);
    }

    const teamPointsGain: Record<string, { pts: number; wins: number }> = {};

    setDriverStandings(prev =>
      prev.map(ds => {
        const finishIdx = finalCars.findIndex(c => c.driverName === ds.driverName);
        const finishCar = finishIdx !== -1 ? finalCars[finishIdx] : undefined;
        const finishPos = finishIdx !== -1 ? finishIdx + 1 : 99;
        const isCarDnf = Boolean(finishCar?.dnf);
        let pts = !isCarDnf && finishPos <= 10 ? pointsTable[finishPos - 1] : 0;
        if (!isCarDnf && ds.driverName === fastestLapCar.driverName && finishPos <= 10) {
          pts += 1;
        }
        const win = !isCarDnf && finishPos === 1 ? 1 : 0;
        const pod = !isCarDnf && finishPos <= 3 ? 1 : 0;

        if (!teamPointsGain[ds.teamId]) {
          teamPointsGain[ds.teamId] = { pts: 0, wins: 0 };
        }
        teamPointsGain[ds.teamId].pts += pts;
        teamPointsGain[ds.teamId].wins += win;

        return {
          ...ds,
          points: ds.points + pts,
          wins: ds.wins + win,
          podiums: ds.podiums + pod
        };
      })
    );

    setConstructorStandings(prev =>
      prev.map(cs => ({
        ...cs,
        points: cs.points + (teamPointsGain[cs.teamId]?.pts || 0),
        wins: cs.wins + (teamPointsGain[cs.teamId]?.wins || 0)
      }))
    );

    setGameState('result');
    fetchAiNews(
      isTeamMode
        ? `Fim do ${track.name}! A ${driver.customTeam?.teamName} somou +${pointsWon} pts (${teamCar1Entry.driverName} P${teamCar1Entry.pos}${teamCar2Entry ? ` e ${teamCar2Entry.driverName} P${teamCar2Entry.pos}` : ''}).`
        : `Fim do ${track.name}! Pódio: 1º ${podium[0]?.driverName}, 2º ${podium[1]?.driverName} e 3º ${podium[2]?.driverName}. ${driver.name} terminou em P${position} (${playerEntry.pitStops} parada(s)). Melhor volta: ${fastestLapCar.driverName} (${fastestLapCar.bestLapTimeStr}).`
    );
  };

  // End of Race -> Check if Season Ended -> Record Season History, Season Goals Final Payout & Check Top 3 Promotion
  const handleContinueSeason = () => {
    if (!driver) return;
    const catTracks = TRACKS.filter(t => t.category === driver.category);
    if (currentRaceIndex < catTracks.length - 1) {
      const nextIdx = currentRaceIndex + 1;
      updateActiveDriver(prev => {
        const prevHist = prev.seasonAttributeHistory || {
          0: { ...(prev.lockedAttributes || prev.attributes) }
        };
        return {
          ...prev,
          seasonAttributeHistory: {
            ...prevHist,
            [currentRaceIndex + 1]: prevHist[currentRaceIndex + 1] || { ...prev.attributes },
            [nextIdx + 1]: { ...prev.attributes }
          }
        };
      });
      setCurrentRaceIndex(nextIdx);
      setCalendarViewMode('visao_gp');
      setGameState('hub');
    } else {
      const isTeamMode = driver.careerMode === 'team' && Boolean(driver.customTeam);
      const sortedStandings = [...driverStandings].sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.podiums - a.podiums;
      });
      const sortedConstructors = [...constructorStandings].sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        return b.wins - a.wins;
      });

      const playerRank = isTeamMode
        ? Math.max(1, sortedConstructors.findIndex(c => c.teamId === driver.teamId) + 1)
        : Math.max(1, sortedStandings.findIndex(d => d.driverName === driver.name) + 1);
      const playerStanding = sortedStandings.find(d => d.driverName === driver.name);
      const teamConstructorStanding = sortedConstructors.find(c => c.teamId === driver.teamId);
      const teamDriversStandings = sortedStandings.filter(d => d.teamId === driver.teamId);
      const totalTeamPodiums = teamDriversStandings.reduce((s, d) => s + d.podiums, 0);

      const activeCatTeams = getActiveCategoryTeams(driver.category, driver);
      const defendedTeam = activeCatTeams.find(t => t.id === driver.teamId) || activeCatTeams[0];
      const isPromoted = playerRank <= 3;

      const seasonPts = isTeamMode
        ? teamConstructorStanding?.points || 0
        : playerStanding?.points || 0;
      const seasonWins = isTeamMode
        ? teamConstructorStanding?.wins || 0
        : playerStanding?.wins || 0;
      const seasonPodiums = isTeamMode
        ? totalTeamPodiums
        : playerStanding?.podiums || 0;

      const historyEntry: SeasonHistoryEntry = {
        season: currentSeason,
        category: driver.category,
        teamId: defendedTeam.id,
        teamName: defendedTeam.name,
        teamColor: defendedTeam.color,
        finalPosition: playerRank,
        wins: seasonWins,
        podiums: seasonPodiums,
        points: seasonPts,
        promoted: isPromoted
      };

      setSeasonEndRank(playerRank);

      // Final season evaluation of all 6 season goals!
      const activeGoals = (driver.seasonGoals && driver.seasonGoals.length === 6)
        ? driver.seasonGoals
        : getInitialSeasonGoals();
      const playerPts = seasonPts;

      let seasonGoalMoney = 0;
      let seasonGoalXp = 0;
      let seasonGoalsCompleted = 0;

      const finalizedGoals = activeGoals.map(c => {
        let passed = false;
        if (c.id === 'goal_facil_1_points') {
          passed = (c.currentProgress || 0) >= c.targetValue;
        } else if (c.id === 'goal_facil_2_pit') {
          passed = (c.currentProgress || 0) >= c.targetValue;
        } else if (c.id === 'goal_facil_3_score') {
          passed = playerPts >= c.targetValue;
        } else if (c.id === 'goal_media_1_podiums') {
          passed = seasonPodiums >= c.targetValue;
        } else if (c.id === 'goal_media_2_points') {
          passed = playerPts >= c.targetValue;
        } else if (c.id === 'goal_dificil_1_victory_top3') {
          passed = playerRank <= 3 || seasonWins >= 1;
        }

        if (passed) {
          seasonGoalMoney += c.rewardMoney;
          seasonGoalXp += c.rewardXp;
          seasonGoalsCompleted += 1;
        }
        return {
          ...c,
          currentProgress: 0,
          isCompleted: false
        };
      });

      // Driver salaries in Team Mode are settled proportionally per race; season goal bonuses are credited at season end
      updateActiveDriver(prev => ({
        ...prev,
        money: Number(Math.max(0.2, prev.money + seasonGoalMoney).toFixed(2)),
        seasonGoals: finalizedGoals,
        activeSponsors: finalizedGoals,
        ...(prev.customTeam
          ? {
              customTeam: {
                ...prev.customTeam,
                hiredDrivers: prev.customTeam.hiredDrivers.map(hd => {
                  const nextYears = Math.max(1, hd.contract.yearsRemaining - 1);
                  return {
                    ...hd,
                    contract: {
                      ...hd.contract,
                      yearsRemaining: nextYears,
                      buyoutFee: Number((hd.contract.salaryPerSeason * nextYears * 0.7).toFixed(2)),
                    },
                    seasonStats: {
                      points: 0,
                      wins: 0,
                      podiums: 0,
                      poles: 0,
                    },
                  };
                }) as unknown as [TeamContractDriver, TeamContractDriver],
              },
            }
          : {}),
        careerStats: {
          ...prev.careerStats,
          championships: prev.careerStats.championships + (playerRank === 1 ? 1 : 0)
        },
        seasonHistory: [...(prev.seasonHistory || []), historyEntry],
        sponsorshipEarnings: {
          money: Number(((prev.sponsorshipEarnings?.money || 0) + seasonGoalMoney).toFixed(2)),
          xp: (prev.sponsorshipEarnings?.xp || 0) + seasonGoalXp,
          completedCount: (prev.sponsorshipEarnings?.completedCount || 0) + seasonGoalsCompleted
        }
      }));

      setTrainingPoints(prev => prev + seasonGoalXp);

      if (isPromoted) {
        setGameState('promotion');
      } else {
        setGameState('season_failed');
      }
    }
  };

  const retryCategorySeason = (chosenTeamId?: string) => {
    if (!driver) return;
    const isTeamMode = driver.careerMode === 'team' && Boolean(driver.customTeam);
    const catTeams = getActiveCategoryTeams(driver.category, driver);
    const nextTeam = isTeamMode
      ? catTeams.find(t => t.id === driver.teamId) || currentTeam
      : chosenTeamId
      ? catTeams.find(t => t.id === chosenTeamId) || currentTeam
      : currentTeam;
    const nextSeason = currentSeason + 1;
    setCurrentSeason(nextSeason);
    setCurrentRaceIndex(0);

    const autosave: SeasonAutosave = {
      season: nextSeason,
      category: driver.category,
      teamId: nextTeam.id,
      attributes: { ...driver.attributes },
      money: driver.money,
      reputation: driver.reputation,
      savedAt: new Date().toISOString()
    };

    const updatedDriver: Driver = {
      ...driver,
      teamId: nextTeam.id,
      careerStats: { ...driver.careerStats, seasons: driver.careerStats.seasons + 1 },
      seasonAutosaves: [...(driver.seasonAutosaves || []), autosave],
      seasonAttributeHistory: {
        0: { ...driver.attributes },
        1: { ...driver.attributes }
      }
    };

    updateActiveDriver(() => updatedDriver);
    initCategoryStandings(driver.category, updatedDriver);
    setGameState('hub');
    triggerSaveToast(`⚡ Autosave: Temporada ${nextSeason} na ${nextTeam.name} (${driver.category.toUpperCase()}) salva!`, 'autosave');
  };

  const promoteCategory = (nextCat: MotorsportCategory, chosenTeamId?: string) => {
    if (!driver) return;
    const isTeamMode = driver.careerMode === 'team' && Boolean(driver.customTeam);
    const catTeams = TEAMS.filter(t => t.category === nextCat);
    const nextTeamId = isTeamMode
      ? driver.customTeam!.teamId
      : (chosenTeamId ? (catTeams.find(t => t.id === chosenTeamId) || catTeams[0]) : catTeams[0]).id;
    const nextTeamName = isTeamMode
      ? driver.customTeam!.teamName
      : (catTeams.find(t => t.id === nextTeamId) || catTeams[0]).name;
    const nextSeason = currentSeason + 1;

    const autosave: SeasonAutosave = {
      season: nextSeason,
      category: nextCat,
      teamId: nextTeamId,
      attributes: { ...driver.attributes },
      money: driver.money,
      reputation: Math.min(100, driver.reputation + 12),
      savedAt: new Date().toISOString()
    };

    const updatedDriver: Driver = {
      ...driver,
      category: nextCat,
      teamId: nextTeamId,
      reputation: Math.min(100, driver.reputation + 12),
      careerStats: { ...driver.careerStats, seasons: driver.careerStats.seasons + 1 },
      seasonAutosaves: [...(driver.seasonAutosaves || []), autosave],
      seasonAttributeHistory: {
        0: { ...driver.attributes },
        1: { ...driver.attributes }
      }
    };

    updateActiveDriver(() => updatedDriver);
    setCurrentSeason(nextSeason);
    setCurrentRaceIndex(0);
    initCategoryStandings(nextCat, updatedDriver);
    setGameState('hub');
    triggerSaveToast(`⚡ Autosave: Início da Temporada ${nextSeason} (${nextCat.toUpperCase()}) salvo automaticamente!`, 'autosave');
    fetchAiNews(
      isTeamMode
        ? `PROMOÇÃO HISTÓRICA! A escuderia ${nextTeamName} conquistou o Top 3 no Mundial de Construtores e subiu oficialmente para a ${nextCat.toUpperCase()}!`
        : `PROMOÇÃO MERECIDA! Após terminar no Top 3 do campeonato, ${driver.name} sobe para a ${nextCat.toUpperCase()} assinando com a ${nextTeamName}!`
    );
  };

  const fetchAiNews = async (customPrompt?: string) => {
    if (!driver) return;
    setLoadingNews(true);
    try {
      const prompt = customPrompt || `Gere uma notícia esportiva da categoria ${driver.category.toUpperCase()} sobre o piloto ${driver.name}. Escreva em português, em um parágrafo cativante.`;
      const res = await fetch('/api/gemini/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.text) {
          setAiNews(data.text);
          return;
        }
      }
      // If endpoint returned non-ok or empty text, use local context
      if (customPrompt) {
        setAiNews(customPrompt);
      }
    } catch {
      // Offline or network fallback
      if (customPrompt) {
        setAiNews(customPrompt);
      } else {
        setAiNews(`BOLETIM DO PADDOCK: ${driver.name} segue com preparação intensiva no comando do carro da ${currentTeam.name}. Foco total no Top 3 da categoria ${driver.category.toUpperCase()}!`);
      }
    } finally {
      setLoadingNews(false);
    }
  };

  const currentTeam = useMemo(() => {
    if (!driver) return TEAMS[0];
    if (driver.careerMode === 'team' && driver.customTeam) {
      return getCustomTeamVirtualTeam(driver.customTeam, driver.category);
    }
    return TEAMS.find(t => t.id === driver.teamId) || TEAMS[0];
  }, [driver]);
  const catTracks = useMemo(
    () => (driver ? TRACKS.filter(t => t.category === driver.category) : TRACKS),
    [driver?.category]
  );
  const currentTrack = catTracks[currentRaceIndex] || catTracks[0];
  const displayRacePositions = useMemo(() => {
    if (racePositions.length === 0) return racePositions;
    if (liveTrackMap.size === 0 || !isRacing) return racePositions;
    const active: LiveRaceCar[] = [];
    const retired: LiveRaceCar[] = [];
    for (let i = 0; i < racePositions.length; i++) {
      const c = racePositions[i];
      if (c.dnf) {
        retired.push(c);
      } else {
        const live = liveTrackMap.get(c.driverName);
        if (live) {
          active.push({
            ...c,
            pos: live.livePos,
            gap: live.liveGapStr,
          });
        } else {
          active.push(c);
        }
      }
    }
    active.sort((a, b) => a.pos - b.pos);
    const normalizedActive = active.map((c, idx) => ({
      ...c,
      pos: idx + 1,
      gap: idx === 0 ? 'LÍDER' : c.gap,
    }));
    const normalizedRetired = retired
      .sort((a, b) => a.pos - b.pos)
      .map((c, idx) => ({
        ...c,
        pos: normalizedActive.length + idx + 1,
      }));
    return [...normalizedActive, ...normalizedRetired];
  }, [racePositions, liveTrackMap, isRacing]);

  const teamCar1 = useMemo(
    () => displayRacePositions.find(c => c.playerCarSlot === 1) || displayRacePositions.find(c => c.isPlayer),
    [displayRacePositions]
  );
  const teamCar2 = useMemo(
    () => displayRacePositions.find(c => c.playerCarSlot === 2),
    [displayRacePositions]
  );
  const playerRaceCar = useMemo(
    () =>
      isTeamCareerMode
        ? displayRacePositions.find(c => c.playerCarSlot === activeControlledCarSlot) ||
          displayRacePositions.find(c => c.isPlayer)
        : displayRacePositions.find(c => c.isPlayer),
    [displayRacePositions, isTeamCareerMode, activeControlledCarSlot]
  );
  const sortedSeasonStandings = useMemo(
    () => [...driverStandings].sort((a, b) => b.points - a.points || b.wins - a.wins),
    [driverStandings]
  );
  const sortedConstructorStandings = useMemo(
    () => [...constructorStandings].sort((a, b) => b.points - a.points || b.wins - a.wins),
    [constructorStandings]
  );
  const currentPlayerStanding = driver
    ? isTeamCareerMode
      ? sortedSeasonStandings.find(d => d.teamId === driver.teamId)
      : sortedSeasonStandings.find(d => d.driverName === driver.name)
    : null;
  const currentTeamConstructorStanding = driver
    ? sortedConstructorStandings.find(c => c.teamId === driver.teamId)
    : null;
  const currentPlayerRank = driver
    ? isTeamCareerMode
      ? Math.max(1, sortedConstructorStandings.findIndex(c => c.teamId === driver.teamId) + 1)
      : Math.max(1, sortedSeasonStandings.findIndex(d => d.driverName === driver.name) + 1)
    : 1;
  const playerPoints = isTeamCareerMode
    ? currentTeamConstructorStanding?.points || 0
    : currentPlayerStanding?.points || 0;

  // Top 3 Target & Gap Calculations (Driver Standings in Driver Mode, Constructor Standings in Team Mode)
  const thirdPlaceDriver = sortedSeasonStandings[2] || sortedSeasonStandings[0];
  const thirdPlaceConstructor = sortedConstructorStandings[2] || sortedConstructorStandings[0];
  const thirdPlacePoints = isTeamCareerMode
    ? thirdPlaceConstructor?.points || 0
    : thirdPlaceDriver?.points || 0;
  const thirdPlaceName = isTeamCareerMode
    ? (getActiveCategoryTeams(driver?.category || 'kart', driver).find(t => t.id === thirdPlaceConstructor?.teamId)?.name || '3ª Equipe')
    : thirdPlaceDriver?.driverName || '3º Colocado';
  const fourthPlaceDriver = sortedSeasonStandings[3];
  const fourthPlaceConstructor = sortedConstructorStandings[3];
  const fourthPlacePoints = isTeamCareerMode
    ? fourthPlaceConstructor?.points || 0
    : fourthPlaceDriver?.points || 0;
  const isInTop3 = currentPlayerRank <= 3;

  // Points gap to Top 3 (safety margin if in top 3, or deficit if outside top 3)
  const pointsDiffToTarget = isInTop3 
    ? ((isTeamCareerMode ? fourthPlaceConstructor : fourthPlaceDriver) ? playerPoints - fourthPlacePoints : playerPoints) 
    : (thirdPlacePoints - playerPoints);

  const racesRemaining = Math.max(0, catTracks.length - currentRaceIndex);
  const maxAvailablePoints = racesRemaining * (isTeamCareerMode ? 43 : 25);

  // Visual progress percentage (0 - 100%)
  let top3ProgressPercentage = 0;
  if (isInTop3) {
    top3ProgressPercentage = 100;
  } else if (thirdPlacePoints === 0) {
    top3ProgressPercentage = Math.max(10, Math.round((((isTeamCareerMode ? 10 : 20) - currentPlayerRank) / (isTeamCareerMode ? 7 : 17)) * 80));
  } else {
    top3ProgressPercentage = Math.min(96, Math.max(8, Math.round((playerPoints / Math.max(1, thirdPlacePoints)) * 100)));
  }

  const getTeamBonusBadges = (team: typeof TEAMS[number]) => {
    const b = team.attributeBonuses || {};
    const list: { key: string; label: string; short: string; val: number; colorClass: string }[] = [];
    if (b.speed) {
      list.push({ key: 'speed', label: 'Velocidade', short: 'VEL', val: b.speed, colorClass: 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/40' });
    }
    if (b.overtaking) {
      list.push({ key: 'overtaking', label: 'Ultrapassagem', short: 'ULT', val: b.overtaking, colorClass: 'bg-[#e6ff55]/20 text-[#e6ff55] border-[#e6ff55]/40' });
    }
    if (b.defense) {
      list.push({ key: 'defense', label: 'Defesa', short: 'DEF', val: b.defense, colorClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' });
    }
    if (b.consistency) {
      list.push({ key: 'consistency', label: 'Controle/Chuva', short: 'CON', val: b.consistency, colorClass: 'bg-[#ff5f8f]/20 text-[#ff5f8f] border-[#ff5f8f]/40' });
    }
    if (b.starts) {
      list.push({ key: 'starts', label: 'Largada', short: 'LAR', val: b.starts, colorClass: 'bg-purple-500/20 text-purple-300 border-purple-400/40' });
    }
    return list;
  };

  const handleSwitchTeamInCategory = (teamId: string) => {
    if (!driver) return;
    const found = TEAMS.find(t => t.id === teamId && t.category === driver.category);
    if (!found) return;
    const oldTeamId = driver.teamId;
    const updatedDriver: Driver = {
      ...driver,
      teamId: found.id
    };
    updateActiveDriver(() => updatedDriver);
    setDriverStandings(prev => {
      if (oldTeamId === found.id) return prev;
      // Swap seats with one AI driver from the target team so every team keeps strictly 2 drivers!
      let swappedRivalName: string | null = null;
      const targetTeamRivals = prev.filter(
        ds => ds.teamId === found.id && ds.driverName !== driver.name
      );
      if (targetTeamRivals.length >= 2) {
        swappedRivalName = targetTeamRivals[targetTeamRivals.length - 1].driverName;
      }
      return prev.map(ds => {
        if (ds.driverName === driver.name) {
          return { ...ds, teamId: found.id };
        }
        if (swappedRivalName && ds.driverName === swappedRivalName) {
          return { ...ds, teamId: oldTeamId };
        }
        return ds;
      });
    });
    setIsChoosingTeamModalOpen(false);
    triggerSaveToast(`🏎️ Contrato assinado com a ${found.name}! Bônus: ${found.bonusType}`);
  };

  const getTireShortCode = (compound: TireCompound) => {
    if (compound === 'Macio') return 'S';
    if (compound === 'Médio') return 'M';
    if (compound === 'Duro') return 'H';
    if (compound === 'Chuva Leve') return 'CL';
    return 'CP';
  };

  const getTireBadgeStyle = (compound: TireCompound) => {
    if (compound === 'Macio') return 'bg-red-500/20 text-red-400 border-red-500/50';
    if (compound === 'Médio') return 'bg-amber-500/20 text-amber-300 border-amber-500/50';
    if (compound === 'Duro') return 'bg-slate-200/20 text-white border-slate-300/60';
    if (compound === 'Chuva Leve') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50';
    return 'bg-blue-500/20 text-blue-300 border-blue-500/50';
  };

  const getTireStripeLabel = (compound: TireCompound) => {
    if (compound === 'Macio') return 'Faixa Vermelha';
    if (compound === 'Médio') return 'Faixa Amarela';
    if (compound === 'Duro') return 'Faixa Branca';
    if (compound === 'Chuva Leve') return 'Faixa Verde';
    return 'Faixa Azul';
  };

  const getTrackRainChance = (track: Track, raceIdx: number = currentRaceIndex, season: number = currentSeason) => {
    const forecast = buildRaceWeatherForecast(track, raceIdx, season, raceMode);
    const pct = forecast.baseRainChance;
    const mm = forecast.initialRainMm;
    const badgeClass =
      mm >= 4.0 || pct >= 75
        ? 'bg-blue-500/20 text-blue-300 border-blue-400/50'
        : mm >= 0.5 || pct >= 50
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
        : pct >= 30
        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50'
        : 'bg-slate-500/20 text-slate-300 border-white/15';

    const trackHasPitStops = CATEGORY_RULES[track.category].hasPitStops;
    return {
      rainChance: pct,
      rainMm: mm,
      initialWeather: forecast.initialWeather,
      changeProbability: trackHasPitStops ? pct / 100 : 0,
      badgeClass,
      shortLabel: trackHasPitStops
        ? `${pct}% Chuva · ${mm.toFixed(1)} mm`
        : `Clima Contínuo · ${mm.toFixed(1)} mm`,
      forecastText: trackHasPitStops
        ? `Sorteio de Chuva na Corrida: ${pct}% · Volume na Pista: ${mm.toFixed(1)} mm (0.5–3.9 mm = Chuva Leve | ≥ 4.0 mm = Chuva Pesada)`
        : `Clima Contínuo (Sem Pit Stop): ${forecast.initialWeather} fixo durante toda a prova · Volume na Pista: ${mm.toFixed(1)} mm`
    };
  };

  const getWeatherBadge = (weather: WeatherCondition) => {
    if (weather === 'Chuva Leve') {
      return {
        label: 'Chuva Leve',
        icon: '🌦️',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        hint: 'Pista úmida! Obrigatório pneu de Chuva Leve (CL) para evitar aquaplanagem.'
      };
    }
    if (weather === 'Chuva Pesada' || weather === 'Chuva') {
      return {
        label: 'Chuva Pesada',
        icon: '🌧️',
        badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
        hint: 'Tempestade! Obrigatório pneu de Chuva Pesada (CP) para drenar a pista.'
      };
    }
    if (weather === 'Nublado') {
      return {
        label: 'Nublado',
        icon: '☁️',
        badgeClass: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
        hint: 'Asfalto mais frio, menor degradação dos pneus.'
      };
    }
    return {
      label: 'Seco',
      icon: '☀️',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      hint: 'Pista seca com máxima aderência e velocidade.'
    };
  };

  return (
    <div
      className={`h-screen max-h-screen overflow-hidden text-[#f1f1f4] font-sans selection:bg-[#e6ff55] selection:text-black flex flex-col relative ${
        isWidescreenMode
          ? 'bg-[#070709] w-full'
          : 'bg-[#ebfa91] items-center justify-center sm:p-2'
      }`}
    >
      {/* GLOBAL SAVE / AUTOSAVE NOTIFICATION TOAST */}
      <AnimatePresence>
        {saveToast && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.92 }}
            className={`fixed top-3 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-2xl shadow-[0_15px_40px_rgba(0,0,0,0.8)] border flex items-center gap-2.5 backdrop-blur-xl ${
              saveToast.type === 'autosave'
                ? 'bg-[#14141c] text-[#e6ff55] border-[#e6ff55]/50'
                : 'bg-[#e6ff55] text-black border-black font-bold'
            }`}
          >
            <div className={`p-1 rounded-xl ${saveToast.type === 'autosave' ? 'bg-[#e6ff55]/20 text-[#e6ff55]' : 'bg-black text-[#e6ff55]'}`}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <span className="text-xs font-display font-black italic uppercase tracking-wide">
              {saveToast.message}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Top Floating View Toggle when in Compact Mobile Frame Mode */}
      {!isWidescreenMode && (
        <div className="hidden sm:flex items-center justify-between w-full max-w-[430px] mb-1 px-2 text-xs font-mono shrink-0">
          <span className="text-[#070709] font-black italic tracking-wide uppercase font-display text-xs">
            APEX RACING // CARREIRA DE PILOTO
          </span>
          <button
            onClick={() => setIsWidescreenMode(true)}
            className="px-2.5 py-0.5 bg-[#070709] text-[#e6ff55] rounded-full text-[10px] font-bold tracking-tight hover:brightness-125 transition-all cursor-pointer shadow"
          >
            🖥️ Alternar p/ Versão Desktop
          </button>
        </div>
      )}

      {/* Main Application Shell: Full-Viewport Desktop Workspace vs Smartphone Frame */}
      <div 
        className={`w-full flex-1 min-h-0 flex flex-col relative overflow-hidden transition-all duration-300 ${
          isWidescreenMode
            ? 'h-full bg-[#070709]'
            : 'sm:max-w-[420px] h-full sm:max-h-[94vh] bg-[#070709] sm:rounded-[36px] sm:border-[6px] sm:border-[#181822] sm:shadow-[0_25px_80px_rgba(0,0,0,0.6)] pb-14'
        }`}
      >
        {/* iOS Status Bar ONLY when in Mobile Frame Mode */}
        {!isWidescreenMode && (
          <div className="flex items-center justify-between px-5 pt-2 pb-1 text-white text-xs select-none z-30 shrink-0">
            <span className="font-semibold tracking-tight text-[11px] font-mono">9:41</span>
            <div className="w-20 h-3.5 bg-[#14141c] rounded-full mx-auto hidden sm:block border border-white/5 shadow-inner"></div>
            <div className="flex items-center gap-1.5 opacity-90 font-mono text-[10px]">
              <span className="font-bold">5G</span>
              <div className="w-4 h-2 border border-white/60 rounded-sm p-0.5 flex items-center">
                <div className="w-full h-full bg-[#e6ff55] rounded-2xs"></div>
              </div>
            </div>
          </div>
        )}

        {/* PRE-LAUNCH SCREEN: CHOOSE GOOGLE, EMAIL OR LOCAL PLAY */}
        {gameState === 'title' && !isCreatingDriver && !hasEnteredPaddockGate && (
          <PreLaunchScreen
            currentUser={currentUser}
            localSlots={slots}
            cloudSyncStatus={cloudSyncStatus}
            onPlayWithGoogle={handleGoogleSignIn}
            onPlayWithEmail={handleEmailAuth}
            onResetEmailPassword={handleResetEmailPassword}
            onPlayLocally={handlePlayLocally}
            onContinueLoggedIn={() => setHasEnteredPaddockGate(true)}
            onSignOut={handleGoogleSignOut}
          />
        )}

        {/* TITLE SCREEN / SAVE SLOTS SELECTOR (DESKTOP WIDESCREEN & MOBILE RESPONSIVE) */}
        {gameState === 'title' && !isCreatingDriver && hasEnteredPaddockGate && (
          <div className="flex-1 min-h-0 flex flex-col justify-between p-2.5 sm:p-4 lg:px-7 lg:py-3.5 max-w-[1440px] w-full mx-auto overflow-hidden gap-2">
            <div className="flex-1 min-h-0 flex flex-col gap-2 sm:gap-3 overflow-hidden">
              {/* Top Brand Navbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2 shrink-0 relative z-20">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setHasEnteredPaddockGate(false)}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#14141c] hover:bg-[#e6ff55] text-[#e6ff55] hover:text-black border border-white/15 flex items-center justify-center transition-all cursor-pointer shrink-0"
                    title="Voltar para a Pré-Página de Acesso (Google, E-mail ou Local)"
                  >
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#e6ff55] text-black flex items-center justify-center shadow-lg shadow-[#e6ff55]/20 shrink-0">
                    <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div>
                    <h1 className="text-lg sm:text-2xl font-display font-black italic text-white tracking-tight uppercase leading-none">
                      APEX RACING: <span className="text-[#e6ff55]">CARREIRA DE PILOTO</span>
                    </h1>
                    <p className="text-[10px] text-[#8e8e9c] font-mono hidden sm:block mt-0.5">
                      Selecione um slot abaixo para continuar sua carreira ou criar um novo piloto
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Cloud Auth Button / Status on Title Screen */}
                  {currentUser ? (
                    <div className="flex items-center gap-1.5 bg-[#14141c] border border-[#38bdf8]/40 rounded-xl px-2.5 py-1 min-h-[38px] shadow-sm relative z-20">
                      {currentUser.photoURL ? (
                        <img
                          src={currentUser.photoURL}
                          alt={currentUser.displayName || 'Avatar'}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full border border-[#38bdf8] object-cover shrink-0"
                        />
                      ) : (
                        <Cloud className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                      )}
                      <div className="text-left leading-tight hidden sm:block max-w-[140px]">
                        <span className="text-[10px] font-display font-black italic uppercase text-white block truncate">
                          {currentUser.displayName?.split(' ')[0] || currentUser.email?.split('@')[0] || 'Piloto'}
                        </span>
                        <span className="text-[8px] font-mono text-emerald-400 block truncate">
                          {cloudSyncStatus === 'syncing' ? 'Sincronizando...' : '☁️ Nuvem Ativa'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setHasEnteredPaddockGate(false)}
                        className="px-1.5 py-0.5 rounded-lg bg-white/5 hover:bg-white/10 text-[9px] font-mono text-[#c4c4d0] hover:text-white transition-colors cursor-pointer"
                        title="Abrir Pré-Página de Acesso / Trocar Modo"
                      >
                        Modo
                      </button>
                      <button
                        type="button"
                        onClick={handleGoogleSignOut}
                        className="p-1 rounded-lg hover:bg-white/10 text-[#8e8e9c] hover:text-red-300 transition-colors cursor-pointer"
                        title="Sair da conta (continuar offline)"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setHasEnteredPaddockGate(false)}
                      className="min-h-[38px] px-3 py-1.5 bg-[#38bdf8]/15 hover:bg-[#38bdf8] text-[#38bdf8] hover:text-black border border-[#38bdf8]/40 rounded-xl text-[11px] font-display font-black italic uppercase transition-all cursor-pointer flex items-center gap-1.5 shadow-sm relative z-20"
                      title="Escolher modo de acesso: Google, E-mail ou Local"
                    >
                      <Cloud className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {localEmailProfile
                          ? `LOCAL (${localEmailProfile.name.split(' ')[0]}) · CONECTAR NUVEM`
                          : 'MODO LOCAL · CONECTAR CONTA'}
                      </span>
                    </button>
                  )}

                  <PWAInstallButton variant="header" />

                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="min-h-[38px] px-3 py-1.5 bg-[#14141c] hover:bg-[#1e1e2a] text-[#e6ff55] border border-white/10 rounded-xl text-[11px] font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm relative z-20"
                    title="Abrir Configurações do Jogo"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#e6ff55]" />
                    <span>CONFIGURAÇÕES</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsWidescreenMode(prev => !prev)}
                    className="min-h-[38px] px-3 py-1.5 bg-[#14141c] hover:bg-[#1e1e2a] text-[#e6ff55] border border-white/10 rounded-xl text-[11px] font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 relative z-20"
                  >
                    <span>{isWidescreenMode ? '📱 Modo Mobile' : '🖥️ Modo Desktop'}</span>
                  </button>
                </div>
              </div>

              {/* RECOVERY BANNER FOR LAST DELETED DRIVER */}
              {lastDeletedDriverSlot && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-[#14141c] border border-[#e6ff55]/40 rounded-2xl p-2 px-3 flex flex-col sm:flex-row items-center justify-between gap-2 shadow-xl w-full shrink-0 relative z-20"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 rounded-xl bg-[#e6ff55]/20 text-[#e6ff55] shrink-0">
                      <RotateCcw className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[9px] font-mono font-bold text-[#e6ff55] uppercase tracking-wider">
                        ÚLTIMO PILOTO EXCLUÍDO
                      </div>
                      <div className="text-xs font-display font-black italic uppercase text-white truncate">
                        {lastDeletedDriverSlot.driver.name} ({lastDeletedDriverSlot.driver.category.toUpperCase()} · {lastDeletedDriverSlot.driver.careerStats?.wins || 0} Vitórias)
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRestoreLastDeletedDriver}
                    className="min-h-[40px] px-3.5 py-1.5 bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase text-xs rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-1.5 shrink-0 relative z-30"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>DESFAZER & RECUPERAR PILOTO</span>
                  </button>
                </motion.div>
              )}

              {/* Section Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-display font-black italic uppercase text-[#e6ff55] leading-tight">
                    SELECIONE SEU PILOTO // 4 SLOTS DE CARREIRA
                  </h2>
                  {currentUser ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[9px] sm:text-[10px] font-mono font-bold text-[#38bdf8] uppercase">
                      <Cloud className="w-3 h-3 text-[#38bdf8] shrink-0" />
                      <span>
                        {cloudSyncStatus === 'syncing'
                          ? 'Sincronizando com a Nuvem...'
                          : 'Sincronizado na Nuvem Google'}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[9px] sm:text-[10px] font-mono font-bold text-emerald-300 uppercase">
                      <Save className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span>Modo Offline · Salvo neste Navegador</span>
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-mono text-[#8e8e9c] hidden md:inline">
                  {currentUser
                    ? `Conectado como ${currentUser.email || currentUser.displayName} · Progresso salvo na nuvem e localmente`
                    : 'Jogue offline normalmente ou entre com Google para sincronizar seus pilotos na nuvem'}
                </span>
              </div>

              {/* 4 Slots Grid: Adaptive height so buttons are ALWAYS huge and never clipped */}
              <div className={`flex-1 min-h-0 grid gap-2.5 sm:gap-3 ${isWidescreenMode ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'}`}>
                {slots.map((slot, index) => {
                  const isSlotTeamMode = slot?.careerMode === 'team' && Boolean(slot?.customTeam);
                  const slotTeam = slot
                    ? isSlotTeamMode && slot.customTeam
                      ? getCustomTeamVirtualTeam(slot.customTeam, slot.category)
                      : TEAMS.find(t => t.id === slot.teamId) || TEAMS[0]
                    : null;
                  const slotAvg = slot
                    ? isSlotTeamMode && slot.customTeam
                      ? Math.round(
                          (calculateDriverAvg(slot.customTeam.hiredDrivers[0].attributes) +
                            calculateDriverAvg(slot.customTeam.hiredDrivers[1].attributes)) /
                            2
                        )
                      : calculateDriverAvg(slot.attributes)
                    : 0;
                  return (
                    <motion.div 
                      key={index}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04 }}
                      onClick={() => {
                        if (slot) {
                          selectDriverSlot(index);
                        } else {
                          setCreatingSlotId(index);
                          setIsCreatingDriver(true);
                        }
                      }}
                      className="relative bg-[#14141c] border-2 border-white/10 hover:border-[#e6ff55] rounded-2xl p-2.5 sm:p-3.5 flex flex-col justify-between shadow-xl transition-all group min-h-0 cursor-pointer select-none overflow-hidden"
                    >
                      {slot && slotTeam ? (
                        <>
                          {/* Top & Middle Content: Flex-1 min-h-0 so it adapts without ever pushing the button off-card */}
                          <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between gap-1.5 overflow-hidden">
                            {/* Slot Header */}
                            <div className="flex items-center justify-between border-b border-white/5 pb-1 shrink-0">
                              <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#e6ff55] uppercase flex items-center gap-1">
                                <span>SLOT 0{index + 1}</span>
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[8px] font-bold ${
                                    isSlotTeamMode
                                      ? 'bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/40'
                                      : 'bg-white/10 text-slate-300'
                                  }`}
                                >
                                  {isSlotTeamMode ? '🏎️ EQUIPE' : '👤 PILOTO'}
                                </span>
                              </span>
                              <div className="flex items-center gap-1">
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-white/5 text-white border border-white/10">
                                  OVR {slotAvg}
                                </span>
                                <span className="text-[9px] font-display font-black italic px-2 py-0.5 rounded-full bg-[#ff5f8f]/20 text-[#ff5f8f] border border-[#ff5f8f]/30 uppercase">
                                  {slot.category.toUpperCase()}
                                </span>
                              </div>
                            </div>

                            {/* Driver / Team Identity */}
                            <div className="flex items-center gap-2 shrink-0">
                              <HelmetVector 
                                primaryColor={slot.helmetColor} 
                                secondaryColor={slot.helmetSecondaryColor || '#1e3a8a'} 
                                className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 drop-shadow-lg" 
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs sm:text-base font-display font-black italic uppercase text-white truncate leading-tight">
                                  {isSlotTeamMode && slot.customTeam ? slot.customTeam.teamName : slot.name}
                                </div>
                                <div className="text-[9px] sm:text-[10px] text-[#8e8e9c] font-mono truncate">
                                  {isSlotTeamMode && slot.customTeam
                                    ? `Chefe: ${slot.customTeam.founderName} · ${slot.nationality}`
                                    : slot.nationality}
                                </div>
                                <div className="text-[10px] sm:text-[11px] font-bold truncate" style={{ color: slotTeam.color }}>
                                  {isSlotTeamMode && slot.customTeam
                                    ? `#1 ${slot.customTeam.hiredDrivers[0].name.split(' ')[0]} · #2 ${slot.customTeam.hiredDrivers[1].name.split(' ')[0]}`
                                    : slotTeam.name}
                                </div>
                              </div>
                            </div>

                            {/* Car Preview inside Card (Only shown on lg+ 4-col widescreen where cards are tall) */}
                            {isWidescreenMode && (
                              <div className="hidden lg:flex flex-1 min-h-[38px] max-h-[68px] bg-[#070709] rounded-xl px-2 py-1 border border-white/5 items-center justify-center overflow-hidden">
                                <CategoryCarVector 
                                  category={slot.category} 
                                  teamColor={slotTeam.color} 
                                  helmetColor={slot.helmetColor} 
                                  className="w-full h-full max-h-12 object-contain" 
                                />
                              </div>
                            )}

                            {/* Mini Career Stats */}
                            <div className="grid grid-cols-3 gap-1 text-center font-mono bg-[#070709]/80 p-1.5 rounded-xl border border-white/5 shrink-0">
                              <div>
                                <div className="text-[8px] text-[#8e8e9c] uppercase">Títulos</div>
                                <div className="text-[10px] sm:text-xs font-bold text-[#e6ff55]">{slot.careerStats.championships}</div>
                              </div>
                              <div>
                                <div className="text-[8px] text-[#8e8e9c] uppercase">Vitórias</div>
                                <div className="text-[10px] sm:text-xs font-bold text-white">{slot.careerStats.wins}</div>
                              </div>
                              <div>
                                <div className="text-[8px] text-[#8e8e9c] uppercase">
                                  {isSlotTeamMode ? 'Caixa' : 'Pódios'}
                                </div>
                                <div
                                  className={`text-[10px] sm:text-xs font-bold ${
                                    isSlotTeamMode ? 'text-emerald-400' : 'text-[#38bdf8]'
                                  }`}
                                >
                                  {isSlotTeamMode ? `$${slot.money.toFixed(2)}M` : slot.careerStats.podiums}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* LARGE UNOBSTRUCTED ACTION BUTTONS */}
                          <div className="flex items-center gap-2 pt-2 mt-1.5 border-t border-white/5 shrink-0 relative z-30 pointer-events-auto">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectDriverSlot(index);
                              }}
                              className="flex-1 min-h-[44px] sm:min-h-[48px] bg-[#e6ff55] hover:brightness-110 active:scale-[0.98] text-black font-display font-black italic uppercase py-2.5 px-3 rounded-xl text-xs sm:text-sm tracking-wider transition-all cursor-pointer shadow-lg shadow-[#e6ff55]/20 flex items-center justify-center gap-1.5"
                            >
                              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                              <span className="truncate">JOGAR</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSlot(index);
                              }}
                              className="min-h-[44px] sm:min-h-[48px] min-w-[44px] sm:min-w-[48px] bg-[#1e1e28] hover:bg-red-600 hover:text-white active:scale-[0.98] text-slate-300 rounded-xl transition-all cursor-pointer shrink-0 flex items-center justify-center border border-white/10"
                              title="Excluir Carreira"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="flex-1 min-h-0 flex flex-col justify-between text-center gap-2 relative z-10">
                          <div className="flex items-center justify-between border-b border-white/5 pb-1 shrink-0">
                            <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#8e8e9c] uppercase">
                              SLOT 0{index + 1}
                            </span>
                            <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/5 text-[#8e8e9c]">
                              LIVRE
                            </span>
                          </div>

                          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 py-1">
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#191924] border border-dashed border-white/20 flex items-center justify-center text-[#e6ff55] group-hover:border-[#e6ff55] group-hover:scale-105 transition-all shrink-0">
                              <PlusCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                            </div>
                            <div>
                              <div className="text-xs sm:text-sm font-display font-black italic uppercase text-white">
                                SLOT 0{index + 1} DISPONÍVEL
                              </div>
                              <div className="text-[10px] font-mono text-[#8e8e9c] hidden sm:block">
                                Crie um Piloto ou funde sua Equipe rumo à F1
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCreatingSlotId(index);
                              setIsCreatingDriver(true);
                            }}
                            className="w-full min-h-[44px] sm:min-h-[48px] bg-[#1e1e28] group-hover:bg-[#e6ff55] group-hover:text-black hover:brightness-110 active:scale-[0.98] text-[#e6ff55] font-display font-black italic uppercase py-2.5 px-3 rounded-xl text-xs sm:text-sm tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-[#e6ff55]/30 shrink-0 relative z-30 pointer-events-auto shadow-md"
                          >
                            <PlusCircle className="w-4 h-4 shrink-0" />
                            <span className="truncate">CRIAR PILOTO / EQUIPE</span>
                          </button>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>

            <div className="text-center pt-1 text-[10px] text-[#8e8e9c] font-mono shrink-0">
              APEX RACING: CARREIRA DE PILOTO & MODO EQUIPE · TEMPORADA OFICIAL 2026 · DESKTOP & MOBILE EDITION
            </div>
          </div>
        )}

      {/* STEP 2: DRIVER DELETION CONFIRMATION MODAL */}
      {deletingSlotIndex !== null && slots[deletingSlotIndex] && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 bg-black/90 backdrop-blur-md overflow-hidden">
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-md w-full max-h-[95vh] bg-[#14141c] border border-red-500/40 rounded-3xl p-5 shadow-2xl space-y-3.5 text-white my-auto relative overflow-hidden"
          >
            <div className="flex items-center gap-3 border-b border-white/10 pb-2.5">
              <div className="p-2 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/30">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-red-400">
                  PASSO 2 DE 2 // CONFIRMAÇÃO
                </span>
                <h3 className="text-lg font-display font-black italic uppercase text-white leading-tight">
                  EXCLUIR CARREIRA?
                </h3>
              </div>
            </div>

            <p className="text-xs text-slate-300 font-mono leading-relaxed">
              Você está prestes a apagar o histórico de carreira de{' '}
              <strong className="text-[#e6ff55] font-bold">
                {slots[deletingSlotIndex]?.customTeam?.teamName || slots[deletingSlotIndex]?.name}
              </strong>
              .
            </p>

            <div className="bg-[#070709] border border-white/10 rounded-2xl p-3 space-y-1.5 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#8e8e9c]">Categoria:</span>
                <span className="text-white font-bold uppercase">{slots[deletingSlotIndex]?.category}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8e8e9c]">Retrospecto:</span>
                <span className="text-[#e6ff55] font-bold">
                  {slots[deletingSlotIndex]?.careerStats.wins} Vitórias · {slots[deletingSlotIndex]?.careerStats.championships} Títulos
                </span>
              </div>
            </div>

            <div className="bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-2xl text-[10px] font-mono text-amber-200 leading-snug flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" />
              <span>A carreira ficará salva na memória para você poder desfazer e recuperar posteriormente.</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1 relative z-30">
              <button
                type="button"
                onClick={() => setDeletingSlotIndex(null)}
                className="min-h-[48px] py-2.5 px-4 bg-[#1e1e28] hover:bg-[#282838] text-white font-display font-black italic uppercase rounded-2xl text-xs sm:text-sm transition-all cursor-pointer border border-white/10"
              >
                CANCELAR
              </button>
              <button
                type="button"
                onClick={confirmDeleteSlot}
                className="min-h-[48px] py-2.5 px-4 bg-red-600 hover:bg-red-500 text-white font-display font-black italic uppercase rounded-2xl text-xs sm:text-sm transition-all cursor-pointer shadow-lg shadow-red-600/30 flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>EXCLUIR</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* DRIVER OR TEAM CREATION MODAL */}
      {isCreatingDriver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto custom-scrollbar">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-2xl w-full max-h-[94vh] sm:max-h-[95vh] bg-[#14141c] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl my-auto flex flex-col justify-between gap-3 relative overflow-hidden text-white"
          >
            {/* Modal Header + Mode Switcher (Criar Piloto vs Criar Equipe) */}
            <div className="shrink-0 pb-2.5 border-b border-white/10 relative z-10 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xl font-display font-black italic uppercase text-[#e6ff55] leading-tight">
                    {creationCareerMode === 'team'
                      ? `Fundar Nova Equipe // Slot 0${creatingSlotId + 1}`
                      : `Novo Piloto // Slot 0${creatingSlotId + 1}`}
                  </h3>
                  <p className="text-[#8e8e9c] text-[11px] font-mono">
                    {creationCareerMode === 'team'
                      ? 'Contrate 2 pilotos para colocar na pista, assine contratos, veja eles evoluírem e leve sua equipe até a F1!'
                      : 'Personalize os dados do piloto e configure a pintura vetorial do seu capacete.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreatingDriver(false)}
                  className="p-1.5 rounded-xl bg-[#070709] border border-white/10 text-[#8e8e9c] hover:text-white transition-all cursor-pointer shrink-0"
                  title="Fechar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* TOP MODE SELECTOR: CRIAR PILOTO vs CRIAR EQUIPE */}
              <div className="grid grid-cols-2 gap-2 bg-[#070709] p-1 rounded-2xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setCreationCareerMode('driver')}
                  className={`min-h-[42px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    creationCareerMode === 'driver'
                      ? 'bg-[#e6ff55] text-black shadow-md'
                      : 'text-[#8e8e9c] hover:text-white'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span>👤 CRIAR PILOTO</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreationCareerMode('team')}
                  className={`min-h-[42px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    creationCareerMode === 'team'
                      ? 'bg-[#38bdf8] text-black shadow-md'
                      : 'text-[#8e8e9c] hover:text-white'
                  }`}
                >
                  <Wrench className="w-4 h-4 shrink-0" />
                  <span>🏎️ CRIAR EQUIPE (2 CARROS)</span>
                </button>
              </div>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleCreateDriver} className="flex-1 min-h-0 flex flex-col justify-between gap-3 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1.5 space-y-3">
                {creationCareerMode === 'driver' ? (
                  <div key="create-driver-fields" className="space-y-3">
                    {/* Helmet Preview */}
                    <div className="bg-[#070709] border border-white/5 rounded-2xl p-2.5 flex items-center justify-center gap-4">
                      <HelmetVector 
                        primaryColor={newHelmetPrimary} 
                        secondaryColor={newHelmetSecondary} 
                        className="w-12 h-12 sm:w-16 sm:h-16 shrink-0" 
                      />
                      <div className="text-left">
                        <span className="text-[10px] font-mono text-[#e6ff55] uppercase block font-bold">Prévia Oficial do Capacete</span>
                        <span className="text-[11px] font-mono text-[#8e8e9c]">Escolha as cores abaixo para personalizar</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">Nome do Piloto</label>
                        <input 
                          type="text" 
                          name="driverName" 
                          defaultValue="Lucas Serra" 
                          required
                          className="w-full min-h-[42px] bg-[#070709] border border-white/10 rounded-xl px-3.5 py-2 text-white text-xs sm:text-sm focus:outline-none focus:border-[#e6ff55]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">Nacionalidade</label>
                        <select name="nationality" className="w-full min-h-[42px] bg-[#070709] border border-white/10 rounded-xl px-3.5 py-2 text-white text-xs sm:text-sm">
                          <option value="Brasil 🇧🇷">Brasil 🇧🇷</option>
                          <option value="Portugal 🇵🇹">Portugal 🇵🇹</option>
                          <option value="Argentina 🇦🇷">Argentina 🇦🇷</option>
                          <option value="Itália 🇮🇹">Itália 🇮🇹</option>
                          <option value="Reino Unido 🇬🇧">Reino Unido 🇬🇧</option>
                          <option value="França 🇫🇷">França 🇫🇷</option>
                          <option value="Espanha 🇪🇸">Espanha 🇪🇸</option>
                          <option value="Alemanha 🇩🇪">Alemanha 🇩🇪</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">Cor Principal</label>
                        <label className="flex items-center gap-2 bg-[#070709] border border-white/10 hover:border-[#e6ff55] rounded-xl p-2 cursor-pointer">
                          <input 
                            type="color" 
                            value={newHelmetPrimary}
                            onChange={(e) => setNewHelmetPrimary(e.target.value)}
                            className="w-8 h-7 bg-transparent cursor-pointer rounded" 
                          />
                          <span className="text-xs font-mono text-slate-300 uppercase">{newHelmetPrimary}</span>
                        </label>
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">Faixas / Detalhes</label>
                        <label className="flex items-center gap-2 bg-[#070709] border border-white/10 hover:border-[#e6ff55] rounded-xl p-2 cursor-pointer">
                          <input 
                            type="color" 
                            value={newHelmetSecondary}
                            onChange={(e) => setNewHelmetSecondary(e.target.value)}
                            className="w-8 h-7 bg-transparent cursor-pointer rounded" 
                          />
                          <span className="text-xs font-mono text-slate-300 uppercase">{newHelmetSecondary}</span>
                        </label>
                      </div>
                    </div>

                    {/* STARTING KART TEAM SELECTION WITH CAR & BONUSES */}
                    <div className="bg-[#070709] border border-white/10 rounded-2xl p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#e6ff55]">
                          Escolha sua Equipe Inicial no Kart (Veja o Carro e Bônus)
                        </label>
                        <span className="text-[9px] font-mono text-[#8e8e9c]">3 Escuderias Oficiais</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {TEAMS.filter(t => t.category === 'kart').map(t => {
                          const isSelected = newDriverTeamId === t.id;
                          const bonuses = getTeamBonusBadges(t);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setNewDriverTeamId(t.id)}
                              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                                isSelected
                                  ? 'bg-[#1e1e2c] border-[#e6ff55] ring-2 ring-[#e6ff55]/35 text-white shadow-md'
                                  : 'bg-[#14141c] border-white/10 text-[#8e8e9c] hover:text-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 w-full">
                                <span className="text-[11px] font-display font-black italic uppercase truncate" style={{ color: t.color }}>
                                  {t.name}
                                </span>
                                <span className="text-[9px] font-mono text-white bg-black/50 px-1.5 py-0.5 rounded border border-white/10 shrink-0">
                                  Chassi {t.carPerformance}
                                </span>
                              </div>

                              <div className="bg-black/50 rounded-lg p-1.5 border border-white/5 flex items-center justify-center h-12 overflow-hidden">
                                <CategoryCarVector
                                  category="kart"
                                  teamColor={t.color}
                                  helmetColor={newHelmetPrimary}
                                  className="w-24 h-10 object-contain"
                                />
                              </div>

                              <div className="text-[9px] font-mono text-slate-300 truncate" title={t.bonusType}>
                                {t.bonusType}
                              </div>

                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {bonuses.map(b => (
                                  <span
                                    key={b.key}
                                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${b.colorClass}`}
                                  >
                                    +{b.val} {b.short}
                                  </span>
                                ))}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* TEAM CAREER CREATION FORM */
                  <div key="create-team-fields" className="space-y-3">
                    {/* Car Livery Preview + Starting Category (Kart or F3) */}
                    <div className="bg-[#070709] border border-[#38bdf8]/30 rounded-2xl p-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="bg-black/60 border border-white/10 rounded-xl px-3 py-2 flex items-center justify-center">
                          <CategoryCarVector
                            category={newTeamStartCategory}
                            teamColor={newTeamPrimaryColor}
                            secondaryColor={newTeamSecondaryColor}
                            helmetColor={newTeamPrimaryColor}
                            className="w-28 h-12 object-contain"
                          />
                        </div>
                        <div className="text-left">
                          <span className="text-[10px] font-mono text-[#38bdf8] uppercase block font-bold">
                            Pintura Oficial · {newTeamName || 'Sua Equipe'} ({newTeamShortName.toUpperCase() || 'EQP'})
                          </span>
                          <span className="text-[11px] font-mono text-slate-300 block">
                            Início no <strong className="text-[#e6ff55] uppercase">{newTeamStartCategory}</strong> rumo à Fórmula 1!
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 bg-[#14141c] p-1 rounded-xl border border-white/10 shrink-0">
                        {(['kart', 'f3'] as const).map(catOpt => {
                          const catPool = getDriverMarketCandidates(catOpt);
                          return (
                            <button
                              key={catOpt}
                              type="button"
                              onClick={() => {
                                setNewTeamStartCategory(catOpt);
                                if (catPool[0]) setNewTeamDriver1Id(catPool[0].id);
                                if (catPool[1]) setNewTeamDriver2Id(catPool[1].id);
                              }}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-display font-black italic uppercase cursor-pointer transition-all ${
                                newTeamStartCategory === catOpt
                                  ? 'bg-[#e6ff55] text-black shadow'
                                  : 'text-[#8e8e9c] hover:text-white'
                              }`}
                            >
                              Começar no {catOpt.toUpperCase()}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Team Name, Short Name, Founder Name & Country */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-5">
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">
                          Nome da Equipe
                        </label>
                        <input
                          type="text"
                          name="teamName"
                          value={newTeamName ?? ''}
                          onChange={e => setNewTeamName(e.target.value)}
                          required
                          placeholder="Ex: Apex Brasil Racing"
                          className="w-full min-h-[40px] bg-[#070709] border border-white/10 rounded-xl px-3 py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:border-[#38bdf8]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">
                          Sigla (3)
                        </label>
                        <input
                          type="text"
                          name="teamShortName"
                          maxLength={3}
                          value={newTeamShortName ?? ''}
                          onChange={e => setNewTeamShortName(e.target.value.toUpperCase())}
                          required
                          className="w-full min-h-[40px] bg-[#070709] border border-white/10 rounded-xl px-2.5 py-1.5 text-white text-xs sm:text-sm font-mono uppercase text-center focus:outline-none focus:border-[#38bdf8]"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">
                          Chefe / Fundador
                        </label>
                        <input
                          type="text"
                          name="founderName"
                          value={newTeamFounderName ?? ''}
                          onChange={e => setNewTeamFounderName(e.target.value)}
                          required
                          className="w-full min-h-[40px] bg-[#070709] border border-white/10 rounded-xl px-3 py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:border-[#38bdf8]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">
                          Sede / País
                        </label>
                        <select
                          name="nationality"
                          defaultValue="Brasil 🇧🇷"
                          className="w-full min-h-[40px] bg-[#070709] border border-white/10 rounded-xl px-2.5 py-1.5 text-white text-xs"
                        >
                          <option value="Brasil 🇧🇷">Brasil 🇧🇷</option>
                          <option value="Portugal 🇵🇹">Portugal 🇵🇹</option>
                          <option value="Itália 🇮🇹">Itália 🇮🇹</option>
                          <option value="Reino Unido 🇬🇧">Reino Unido 🇬🇧</option>
                          <option value="Alemanha 🇩🇪">Alemanha 🇩🇪</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">
                          Cor Principal
                        </label>
                        <label className="flex items-center gap-2 bg-[#070709] border border-white/10 hover:border-[#38bdf8] rounded-xl p-1.5 cursor-pointer">
                          <input
                            type="color"
                            value={newTeamPrimaryColor || '#38bdf8'}
                            onChange={e => setNewTeamPrimaryColor(e.target.value)}
                            className="w-7 h-6 bg-transparent cursor-pointer rounded"
                          />
                          <span className="text-[11px] font-mono text-slate-300 uppercase">{newTeamPrimaryColor}</span>
                        </label>
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e8e9c] mb-1">
                          Cor Secundária
                        </label>
                        <label className="flex items-center gap-2 bg-[#070709] border border-white/10 hover:border-[#38bdf8] rounded-xl p-1.5 cursor-pointer">
                          <input
                            type="color"
                            value={newTeamSecondaryColor || '#e6ff55'}
                            onChange={e => setNewTeamSecondaryColor(e.target.value)}
                            className="w-7 h-6 bg-transparent cursor-pointer rounded"
                          />
                          <span className="text-[11px] font-mono text-slate-300 uppercase">{newTeamSecondaryColor}</span>
                        </label>
                      </div>
                    </div>

                    {/* CONTRACT 2 INITIAL DRIVERS FOR CAR #1 AND CAR #2 */}
                    {(() => {
                      const catCandidates = getDriverMarketCandidates(newTeamStartCategory);
                      const d1 = catCandidates.find(c => c.id === newTeamDriver1Id) || catCandidates[0];
                      const d2 =
                        catCandidates.find(c => c.id === newTeamDriver2Id && c.id !== d1?.id) ||
                        catCandidates.find(c => c.id !== d1?.id) ||
                        catCandidates[1];

                      return (
                        <div className="bg-[#070709] border border-white/10 rounded-2xl p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#e6ff55] block">
                                Contratar Dupla Titular Inicial (2 Pilotos na Pista)
                              </span>
                              <span className="text-[10px] font-mono text-[#8e8e9c]">
                                Escolha o Piloto do Carro #1, o Piloto do Carro #2 e a duração do contrato inicial
                              </span>
                            </div>

                            <div className="flex items-center gap-1 bg-[#14141c] p-1 rounded-xl border border-white/10">
                              <span className="text-[9px] font-mono text-[#8e8e9c] px-1.5">Contrato:</span>
                              {([1, 2, 3] as const).map(yr => (
                                <button
                                  key={yr}
                                  type="button"
                                  onClick={() => setNewTeamContractYears(yr)}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold cursor-pointer ${
                                    newTeamContractYears === yr
                                      ? 'bg-[#e6ff55] text-black'
                                      : 'text-[#8e8e9c] hover:text-white'
                                  }`}
                                >
                                  {yr} {yr === 1 ? 'Ano' : 'Anos'}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {/* Car #1 Selector */}
                            <div className="bg-[#14141c] border border-[#e6ff55]/30 rounded-xl p-2.5 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-display font-black italic uppercase text-[#e6ff55]">
                                  🏎️ CARRO #1 (TITULAR 1)
                                </span>
                                {d1 && (
                                  <span className="text-[10px] font-mono text-emerald-400 font-bold tabular-nums">
                                    ${d1.baseSalaryPerSeason.toFixed(2)}M/ano · Pot {d1.potential}
                                  </span>
                                )}
                              </div>
                              <select
                                value={d1?.id || ''}
                                onChange={e => {
                                  const nextId = e.target.value;
                                  setNewTeamDriver1Id(nextId);
                                  if (nextId === newTeamDriver2Id) {
                                    const alt = catCandidates.find(c => c.id !== nextId);
                                    if (alt) setNewTeamDriver2Id(alt.id);
                                  }
                                }}
                                className="w-full min-h-[38px] bg-[#070709] border border-white/10 rounded-lg px-2.5 py-1 text-xs font-mono text-white"
                              >
                                {catCandidates.map(cand => {
                                  const ovr = Math.round(
                                    (cand.attributes.speed +
                                      cand.attributes.overtaking +
                                      cand.attributes.defense +
                                      cand.attributes.consistency +
                                      cand.attributes.starts) /
                                      5
                                  );
                                  return (
                                    <option key={cand.id} value={cand.id}>
                                      {cand.name} (OVR {ovr} → Pot {cand.potential} · ${cand.baseSalaryPerSeason.toFixed(2)}M/ano)
                                    </option>
                                  );
                                })}
                              </select>
                            </div>

                            {/* Car #2 Selector */}
                            <div className="bg-[#14141c] border border-[#38bdf8]/30 rounded-xl p-2.5 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-display font-black italic uppercase text-[#38bdf8]">
                                  🏎️ CARRO #2 (TITULAR 2)
                                </span>
                                {d2 && (
                                  <span className="text-[10px] font-mono text-emerald-400 font-bold tabular-nums">
                                    ${d2.baseSalaryPerSeason.toFixed(2)}M/ano · Pot {d2.potential}
                                  </span>
                                )}
                              </div>
                              <select
                                value={d2?.id || ''}
                                onChange={e => setNewTeamDriver2Id(e.target.value)}
                                className="w-full min-h-[38px] bg-[#070709] border border-white/10 rounded-lg px-2.5 py-1 text-xs font-mono text-white"
                              >
                                {catCandidates
                                  .filter(c => c.id !== d1?.id)
                                  .map(cand => {
                                    const ovr = Math.round(
                                      (cand.attributes.speed +
                                        cand.attributes.overtaking +
                                        cand.attributes.defense +
                                        cand.attributes.consistency +
                                        cand.attributes.starts) /
                                        5
                                    );
                                    return (
                                      <option key={cand.id} value={cand.id}>
                                        {cand.name} (OVR {ovr} → Pot {cand.potential} · ${cand.baseSalaryPerSeason.toFixed(2)}M/ano)
                                      </option>
                                    );
                                  })}
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

              </div>

              {/* Action Buttons Pinned at Bottom */}
              <div className="flex gap-2.5 pt-2 border-t border-white/10 shrink-0 relative z-30">
                <button
                  type="button"
                  onClick={() => setIsCreatingDriver(false)}
                  className="flex-1 min-h-[46px] bg-[#1e1e28] hover:bg-[#282836] text-white font-display font-black italic uppercase py-2.5 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer border border-white/10"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`flex-1 min-h-[46px] hover:brightness-110 text-black font-display font-black italic uppercase py-2.5 rounded-xl shadow-lg cursor-pointer text-xs sm:text-sm font-bold ${
                    creationCareerMode === 'team'
                      ? 'bg-[#38bdf8] shadow-[#38bdf8]/20'
                      : 'bg-[#e6ff55] shadow-[#e6ff55]/20'
                  }`}
                >
                  {creationCareerMode === 'team'
                    ? `FUNDAR EQUIPE NO ${newTeamStartCategory.toUpperCase()}`
                    : 'Iniciar Carreira de Piloto'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* HUB / CAREER DASHBOARD (FULL DESKTOP SIDEBAR + WIDESCREEN BENTO WORKSPACE) */}
      {gameState === 'hub' && !isRaceSetupModalOpen && driver && (
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden relative">
          
          {/* CLAIMED MILESTONE TOAST NOTIFICATION */}
          <AnimatePresence>
            {claimedMilestoneToast && (
              <motion.div
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#e6ff55] text-black border-2 border-black rounded-2xl px-5 py-2.5 shadow-[0_12px_40px_rgba(230,255,85,0.4)] flex items-center gap-3 pointer-events-auto"
              >
                <div className="p-1.5 bg-black text-[#e6ff55] rounded-xl shrink-0">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-black/70">
                    CONQUISTA DE CARREIRA RESGATADA!
                  </div>
                  <div className="text-xs sm:text-sm font-display font-black italic uppercase text-black">
                    {claimedMilestoneToast.title}
                  </div>
                  <div className="text-[11px] font-mono font-extrabold text-black">
                    +${claimedMilestoneToast.money.toFixed(1)}M no Orçamento · +{claimedMilestoneToast.xp} XP de Treino
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          
          {/* DESKTOP LEFT SIDEBAR NAVIGATION (VISIBLE WHEN WIDESCREEN MODE IS ACTIVE ON MD+ SCREENS) */}
          {isWidescreenMode && (
            <aside className="hidden md:flex w-56 lg:w-64 bg-[#101017] border-r border-white/5 flex-col justify-between p-3.5 shrink-0 select-none overflow-hidden">
              <div className="space-y-3.5 min-h-0">
                {/* Brand Logo */}
                <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#e6ff55] text-black flex items-center justify-center font-black shadow-md shadow-[#e6ff55]/20 shrink-0">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-base font-display font-black italic uppercase text-white leading-none">
                        APEX <span className="text-[#e6ff55]">RACING</span>
                      </div>
                      <span className="text-[9px] font-mono text-[#8e8e9c] uppercase">
                        {isTeamCareerMode ? 'Modo Equipe · 2 Carros' : 'Carreira de Piloto'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Active Driver / Team Mini Profile Card */}
                <div className="bg-[#14141c] border border-white/5 rounded-2xl p-2.5 space-y-2 shadow-inner">
                  <div className="flex items-center gap-2.5">
                    <HelmetVector 
                      primaryColor={driver.helmetColor} 
                      secondaryColor={driver.helmetSecondaryColor || '#1e3a8a'} 
                      className="w-9 h-9 shrink-0" 
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-display font-black italic uppercase text-white truncate">
                        {isTeamCareerMode && driver.customTeam ? driver.customTeam.teamName : driver.name}
                      </div>
                      <div className="text-[10px] font-mono truncate" style={{ color: currentTeam.color }}>
                        {isTeamCareerMode && driver.customTeam
                          ? `#1 ${driver.customTeam.hiredDrivers[0]?.name.split(' ')[0]} · #2 ${driver.customTeam.hiredDrivers[1]?.name.split(' ')[0]}`
                          : currentTeam.name}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[9px] font-mono pt-1.5 border-t border-white/5">
                    <span className="px-2 py-0.2 rounded-full bg-[#ff5f8f]/20 text-[#ff5f8f] font-bold uppercase">
                      {driver.category}
                    </span>
                    <span className="text-[#e6ff55] font-bold">
                      Temporada {currentSeason}
                    </span>
                  </div>
                  {isTeamCareerMode && driver.customTeam && (
                    <div className="pt-1.5 border-t border-white/5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                          <DollarSign className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[8px] font-mono uppercase text-[#8e8e9c] leading-none">
                            Caixa da Equipe
                          </div>
                          <div className="text-sm font-display font-black italic text-emerald-400 leading-tight tabular-nums">
                            ${driver.money.toFixed(2)}M
                          </div>
                        </div>
                      </div>
                      <span className="text-[9px] font-mono text-rose-300/90 tabular-nums shrink-0" title="Folha salarial dos 2 pilotos por corrida">
                        -${(
                          (driver.customTeam.hiredDrivers[0].contract.salaryPerSeason +
                            driver.customTeam.hiredDrivers[1].contract.salaryPerSeason) /
                          Math.max(5, catTracks.length)
                        ).toFixed(2)}M/GP
                      </span>
                    </div>
                  )}
                </div>

                {/* Vertical Navigation Menu */}
                <nav aria-label="Menu Desktop" className="space-y-1">
                  {[
                    {
                      id: 'garagem',
                      label: isTeamCareerMode ? 'Carro & Pilotos (2)' : 'Garagem & Troféus',
                      icon: User,
                      badge: isTeamCareerMode ? '2 Carros' : `${driver.careerStats?.championships || 0} Taças`,
                    },
                    {
                      id: 'treino',
                      label: isTeamCareerMode ? 'Fábrica & Mercado' : 'Centro de Evolução',
                      icon: Zap,
                      badge: isTeamCareerMode && driver.customTeam
                        ? `CT Nv.${driver.customTeam.departments.centroTreino}`
                        : trainingPoints > 0
                        ? `${trainingPoints} XP`
                        : undefined,
                    },
                    { id: 'calendario', label: 'PRÓXIMA CORRIDA 🏁', icon: Calendar, isHero: true, badge: `Etapa ${currentRaceIndex + 1}` },
                    { 
                      id: 'patrocinio', 
                      label: 'Metas & Conquistas', 
                      icon: Briefcase, 
                      badge: claimableMilestonesCount > 0 ? `+${claimableMilestonesCount} BÔNUS` : `${(driver.seasonGoals || []).filter(g => g.isCompleted || (g.currentProgress || 0) >= g.targetValue).length}/6` 
                    },
                    { id: 'classificacao', label: 'Campeonato & Histórico', icon: BarChart2, badge: `P${currentPlayerRank}` },
                  ].map(item => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    const isHero = (item as any).isHero;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => switchHubTab(item.id as HubTab)}
                        className={`w-full min-h-[42px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-mono transition-all cursor-pointer relative z-20 ${
                          isHero
                            ? isActive
                              ? 'bg-[#e6ff55] text-black font-display font-black italic uppercase shadow-lg shadow-[#e6ff55]/30 ring-2 ring-[#e6ff55]'
                              : 'bg-[#191924] text-[#8e8e9c] hover:bg-[#1e1e2d] hover:text-white font-display font-black italic uppercase border border-white/10 shadow-sm'
                            : isActive
                            ? 'bg-[#e6ff55] text-black font-bold shadow-lg shadow-[#e6ff55]/15'
                            : 'text-[#8e8e9c] hover:bg-[#181822] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </div>
                        {item.badge && (
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                            isActive ? 'bg-black/20 text-black' : 'bg-[#191924] text-[#e6ff55]'
                          }`}>
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>

              </div>

              {/* Bottom Quick Actions in Sidebar */}
              <div className="space-y-2 pt-3 border-t border-white/5 shrink-0 relative z-20">
                <button
                  type="button"
                  onClick={() => switchHubTab('calendario')}
                  className="w-full min-h-[44px] bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase py-2.5 px-3 rounded-xl text-xs tracking-wider transition-all shadow-lg shadow-[#e6ff55]/20 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span className="truncate">IR PARA CORRIDA ({currentTrack.circuit.split(' ')[0]})</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="w-full min-h-[38px] bg-[#191924] hover:bg-[#222232] text-white font-display font-black italic uppercase py-2 rounded-xl text-[11px] transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-white/10 shadow-sm"
                    title="Abrir configurações do jogo"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#e6ff55]" />
                    <span>CONFIG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsWidescreenMode(false)}
                    className="w-full min-h-[38px] py-2 bg-[#14141c] hover:bg-[#1e1e2a] text-[#8e8e9c] hover:text-white rounded-xl text-[11px] font-mono border border-white/5 transition-colors cursor-pointer text-center"
                    title="Visualizar no formato compacto de celular"
                  >
                    📱 Mobile
                  </button>
                </div>
              </div>
            </aside>
          )}

          {/* MAIN HUB CONTENT AREA (SINGLE VIEWPORT NO-SCROLL WORKSPACE) */}
          <div className={`flex-1 min-h-0 flex flex-col p-2 sm:p-3.5 lg:px-5 lg:py-3 overflow-hidden gap-2 max-w-[1560px] w-full mx-auto ${!isWidescreenMode ? 'pb-[88px]' : 'pb-[88px] md:pb-3'}`}>
            
            {/* TOP BAR & CHAMPIONSHIP PROGRESS - YOUR CAREER COLLAPSIBLE PANEL */}
            {isCareerPanelMinimized ? (
              /* MINIMIZED CAREER SUMMARY BAR (COMPACT & BALANCED ON MOBILE + DESKTOP) */
              <div className="bg-[#14141c] border border-white/10 rounded-2xl px-2.5 sm:px-3.5 py-2 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 transition-all shrink-0 relative z-20">
                <div className="flex items-center gap-2 min-w-0">
                  <HelmetVector primaryColor={driver.helmetColor} secondaryColor={driver.helmetSecondaryColor || '#1e3a8a'} className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
                  <span className="text-[9px] sm:text-[10px] font-display font-black italic uppercase px-2 py-0.5 rounded-full bg-[#ff5f8f]/20 text-[#ff5f8f] border border-[#ff5f8f]/30 shrink-0 truncate max-w-[155px] sm:max-w-none">
                    {driver.category.toUpperCase()} · {currentTeam.name}
                  </span>
                  <h2 className="text-xs sm:text-base font-display font-black italic uppercase text-[#e6ff55] truncate min-w-0">
                    {isTeamCareerMode && driver.customTeam
                      ? `${driver.customTeam.hiredDrivers[0]?.name.split(' ')[0]} & ${driver.customTeam.hiredDrivers[1]?.name.split(' ')[0]}`
                      : driver.name}
                  </h2>
                  <div className="hidden lg:flex items-center gap-2.5 text-xs font-mono text-[#8e8e9c] bg-[#070709] px-3 py-1 rounded-xl border border-white/5 shrink-0">
                    <span>{isTeamCareerMode ? 'Construtores' : 'Mundial'}: <strong className="text-white">P{currentPlayerRank} ({playerPoints}pts)</strong></span>
                    <span>·</span>
                    <span>Carro: <strong className="text-[#ff5f8f]">Perf {currentTeam.carPerformance}</strong></span>
                    {!isTeamCareerMode && (
                      <>
                        <span>·</span>
                        <span>Treino: <strong className="text-emerald-400">{trainingPoints} XP</strong></span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-1.5 min-w-0 w-full sm:w-auto">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isTeamCareerMode && (
                      <div className="flex items-center gap-0.5 px-2 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-mono text-[11px] sm:text-xs font-bold shadow-sm shrink-0 tabular-nums">
                        <DollarSign className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />
                        <span>{driver.money.toFixed(2)}M</span>
                      </div>
                    )}
                    <div className="flex lg:hidden items-center gap-1 text-[10px] font-mono text-[#8e8e9c] bg-[#070709] px-2 py-1 rounded-xl border border-white/5 shrink-0 tabular-nums">
                      <strong className="text-white">P{currentPlayerRank}</strong>
                      <span>·</span>
                      <span className="text-[#ff5f8f] font-bold">Perf {currentTeam.carPerformance}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <PWAInstallButton variant="header" />

                    <button
                      type="button"
                      onClick={() => setIsTutorialOpen(true)}
                      className="min-h-[30px] px-2 py-1 bg-[#191924] hover:bg-[#242434] text-[#e6ff55] font-mono text-[11px] font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1 border border-[#e6ff55]/30 shrink-0"
                      title="Abrir tutorial rápido de como o jogo funciona"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">TUTORIAL</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCareerPanelMinimized(false)}
                      className="min-h-[30px] px-2 py-1 bg-[#191924] hover:bg-[#242434] text-white font-mono text-[11px] font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1 border border-white/10 shrink-0"
                    >
                      <span>CARRO</span>
                      <ChevronDown className="w-3.5 h-3.5 text-[#e6ff55]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSettingsOpen(true)}
                      className="min-h-[30px] px-2 py-1 bg-[#191924] hover:bg-[#242434] text-[#e6ff55] rounded-xl transition-all border border-white/10 cursor-pointer flex items-center justify-center shadow-md shrink-0"
                      title="Configurações do Jogo"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* EXPANDED CAREER PANEL */
              <div className="bg-[#14141c] border border-white/10 rounded-2xl p-3 sm:px-4 sm:py-3 shadow-xl relative z-20 overflow-hidden space-y-2.5 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <HelmetVector primaryColor={driver.helmetColor} secondaryColor={driver.helmetSecondaryColor || '#1e3a8a'} className="w-7 h-7 shrink-0" />
                    <div className="min-w-0 flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm sm:text-base font-display font-black italic uppercase text-[#e6ff55] leading-none tracking-tight truncate">
                        {isTeamCareerMode && driver.customTeam
                          ? `ESCUDERIA // ${driver.customTeam.teamName}`
                          : `CARREIRA // ${driver.name}`}
                      </h2>
                      <span className="text-[10px] font-display font-black italic uppercase px-2.5 py-0.5 rounded-full bg-[#ff5f8f]/20 text-[#ff5f8f] border border-[#ff5f8f]/30 shrink-0">
                        {driver.category.toUpperCase()} · {currentTeam.name}
                      </span>
                      <span className="text-xs font-mono text-[#8e8e9c] hidden sm:inline">
                        · ANO {currentSeason} · ETAPA {currentRaceIndex + 1}/{catTracks.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                    <button
                      type="button"
                      onClick={() => setIsCareerPanelMinimized(true)}
                      className="min-h-[32px] px-2.5 py-1 bg-[#070709] hover:bg-[#191924] border border-white/10 hover:border-[#e6ff55] text-white rounded-xl text-[11px] font-mono font-bold transition-all cursor-pointer flex items-center gap-1 shadow-sm shrink-0"
                    >
                      <ChevronUp className="w-3.5 h-3.5 text-[#e6ff55]" />
                      <span>OCULTAR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSettingsOpen(true)}
                      className="min-h-[32px] px-2 py-1 bg-[#191924] hover:bg-[#242434] text-[#e6ff55] rounded-xl transition-all border border-white/10 cursor-pointer flex items-center justify-center shadow-md shrink-0"
                      title="Configurações do Jogo"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col md:flex-row items-center gap-2.5">
                  <div className="w-full md:w-auto md:shrink-0 bg-[#070709] border border-white/10 rounded-xl px-3 py-1.5 flex items-center justify-between md:justify-start gap-3 relative overflow-hidden">
                    <div className="text-left">
                      <div className="text-[9px] font-mono text-[#8e8e9c] uppercase">{currentTeam.name}</div>
                      <div className="text-xs font-display font-black italic text-white uppercase">{driver.category.toUpperCase()} SPEC</div>
                    </div>
                    <CategoryCarVector 
                      category={driver.category} 
                      teamColor={currentTeam.color} 
                      secondaryColor={driver.customTeam?.secondaryColor || '#ffffff'} 
                      helmetColor={driver.helmetColor} 
                      className="w-28 sm:w-32 h-9 sm:h-10 object-contain" 
                    />
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 flex-1 w-full">
                    <div className="bg-[#070709] p-2 rounded-xl border border-white/5 flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#38bdf8] text-black flex items-center justify-center font-bold shrink-0">
                        <Trophy className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-mono text-[#8e8e9c] leading-none">
                          {isTeamCareerMode ? 'Construtores' : 'Mundial'}
                        </div>
                        <div className="text-xs font-display font-black italic text-white truncate">
                          P{currentPlayerRank} <span className="text-[10px] text-[#38bdf8] font-normal">({playerPoints}p)</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#070709] p-2 rounded-xl border border-white/5 flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#ff5f8f] text-black flex items-center justify-center font-bold shrink-0">
                        <Activity className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-mono text-[#8e8e9c] leading-none">
                          {isTeamCareerMode ? 'Chassi / Carro' : 'Média FIA'}
                        </div>
                        <div className="text-xs font-display font-black italic text-white truncate">
                          {isTeamCareerMode
                            ? `Perf ${currentTeam.carPerformance}`
                            : `${calculateDriverAvg(driver.attributes)}/90`}
                        </div>
                      </div>
                    </div>

                    {isTeamCareerMode ? (
                      <div className="bg-emerald-500/10 p-2 rounded-xl border border-emerald-400/30 flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-emerald-400 text-black flex items-center justify-center font-bold shrink-0">
                          <DollarSign className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[9px] font-mono text-emerald-200/80 leading-none">Caixa da Equipe</div>
                          <div className="text-xs font-display font-black italic text-emerald-300 truncate tabular-nums">
                            ${driver.money.toFixed(2)}M
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#070709] p-2 rounded-xl border border-white/5 flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-[#e6ff55] text-black flex items-center justify-center font-bold shrink-0">
                          <Award className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[9px] font-mono text-[#8e8e9c] leading-none">Pódios</div>
                          <div className="text-xs font-display font-black italic text-[#e6ff55] truncate">
                            {driver.careerStats.podiums} Pódios
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => switchHubTab('treino')}
                      className="bg-[#070709] hover:border-emerald-400/50 p-2 rounded-xl border border-white/5 flex items-center gap-2 cursor-pointer transition-colors min-w-0 text-left"
                    >
                      <div className="w-7 h-7 rounded-lg bg-emerald-400 text-black flex items-center justify-center font-bold shrink-0">
                        <Zap className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-mono text-[#8e8e9c] leading-none">
                          {isTeamCareerMode ? 'Fábrica P&D' : 'Treino'}
                        </div>
                        <div className="text-xs font-display font-black italic text-emerald-400 truncate">
                          {isTeamCareerMode && driver.customTeam
                            ? `CT Nv.${driver.customTeam.departments.centroTreino}`
                            : `${trainingPoints} XP`}
                        </div>
                      </div>
                    </button>

                    <div className="bg-[#070709] p-2 rounded-xl border border-white/5 flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-amber-400 text-black flex items-center justify-center font-bold shrink-0">
                        <Award className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-mono text-[#8e8e9c] leading-none">Carreira</div>
                        <div className="text-xs font-display font-black italic text-white truncate">
                          {driver.careerStats?.wins || 0}V · {driver.careerStats?.podiums || 0}Pd
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#070709] p-2 rounded-xl border border-white/5 flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-purple-400 text-black flex items-center justify-center font-bold shrink-0">
                        <Wrench className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-mono text-[#8e8e9c] leading-none">Bônus</div>
                        <div className="text-[11px] font-display font-black italic text-purple-300 truncate">
                          {currentTeam.bonusType}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
              <AnimatePresence mode="wait" custom={tabDirection}>
                
                {/* TAB 1: GARAGEM (CHASSI & CAPACETE OU DUPLA DE PILOTOS & MERCADO + SALA DE TROFÉUS) */}
                {activeTab === 'garagem' && (
                  <motion.div 
                    key="garagem"
                    custom={tabDirection}
                    variants={hubTabSlideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden"
                  >
                    {/* INTERNAL 2-IN-1 TOGGLE BAR IN PADDOCK GARAGE */}
                    <div className="flex items-center justify-between gap-2 bg-[#14141c] border border-white/10 rounded-2xl p-1.5 shadow-lg shrink-0 relative z-20">
                      <button
                        type="button"
                        onClick={() => setGarageViewMode('equipe_saves')}
                        className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          garageViewMode === 'equipe_saves'
                            ? 'bg-[#e6ff55] text-black shadow-md'
                            : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Wrench className="w-4 h-4" />
                        <span>{isTeamCareerMode ? 'Carro & Dupla de Pilotos' : 'Chassi & Capacete'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGarageViewMode('sala_trofeus')}
                        className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          garageViewMode === 'sala_trofeus'
                            ? 'bg-[#e6ff55] text-black shadow-md'
                            : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Trophy className="w-4 h-4" />
                        <span>Sala de Troféus ({driver.careerStats?.championships || 0})</span>
                      </button>
                    </div>

                    {garageViewMode === 'equipe_saves' ? (
                      isTeamCareerMode && driver.customTeam ? (
                        <TeamDriversAndMarketPanel
                          driver={driver}
                          currentSeason={currentSeason}
                          constructorRank={currentPlayerRank}
                          constructorPoints={playerPoints}
                          onSignMarketDriver={handleSignMarketDriver}
                          onRenewDriverContract={handleRenewDriverContract}
                          onUpgradeDepartment={handleUpgradeDepartment}
                          onUpdateTeamColors={handleUpdateTeamColors}
                        />
                      ) : (
                      /* SUB-PAGE 1: CHASSI & CAPACETE (BEM ENCAIXADOS SEM VAZAR PARA FORA) */
                      <div className={`flex-1 min-h-0 grid gap-2.5 ${isWidescreenMode ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'} overflow-y-auto lg:overflow-hidden pr-0.5`}>
                        {/* LEFT / TOP: CHASSI & ESCUDERIA OFICIAL */}
                        <div className={`${isWidescreenMode ? 'lg:col-span-7' : ''} bg-[#14141c] border border-white/5 rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-2.5 shadow-xl min-h-0 overflow-hidden`}>
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="min-w-0">
                              <span className="text-[9px] font-mono uppercase text-[#8e8e9c] block leading-none">Chassi Oficial & Escuderia</span>
                              <h4 className="text-base sm:text-xl font-display font-black italic uppercase truncate mt-0.5" style={{ color: currentTeam.color }}>
                                {currentTeam.name}
                              </h4>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 shrink-0 max-w-full truncate">
                                {currentTeam.bonusType}
                              </span>
                              <button
                                type="button"
                                onClick={() => setIsChoosingTeamModalOpen(true)}
                                className="min-h-[28px] px-2.5 py-1 rounded-xl bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase text-[10px] cursor-pointer transition-all shadow-sm shrink-0"
                              >
                                Trocar Equipe / Ver Bônus
                              </button>
                            </div>
                          </div>

                          <div className="flex-1 min-h-[84px] max-h-[140px] flex items-center justify-center p-2.5 bg-black/50 rounded-xl border border-white/5 overflow-hidden">
                            <CategoryCarVector 
                              category={driver.category} 
                              teamColor={currentTeam.color} 
                              helmetColor={driver.helmetColor} 
                              className="w-full max-w-[220px] h-16 sm:h-24 object-contain mx-auto" 
                            />
                          </div>

                          {/* Active Team Attribute Bonus Chips */}
                          <div className="flex flex-wrap items-center justify-between gap-1.5 bg-[#070709] px-3 py-2 rounded-xl border border-white/5 shrink-0">
                            <span className="text-[10px] font-mono text-[#8e8e9c] uppercase font-bold">
                              Bônus da Equipe:
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {getTeamBonusBadges(currentTeam).map(b => (
                                <span
                                  key={b.key}
                                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${b.colorClass}`}
                                >
                                  +{b.val} {b.label} ({b.short})
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono bg-[#070709] p-2.5 rounded-xl border border-white/5 shrink-0">
                            <div className="min-w-0">
                              <span className="text-[9px] text-[#8e8e9c] uppercase block">Categoria & Chassi</span>
                              <strong className="text-white uppercase truncate block">{driver.category} · Perf {currentTeam.carPerformance}</strong>
                            </div>
                            <div className="text-center min-w-0">
                              <span className="text-[9px] text-[#8e8e9c] uppercase block">Acerto Base</span>
                              <strong className="text-[#38bdf8] truncate block">{currentTeam.bonusType}</strong>
                            </div>
                            <div className="text-right min-w-0">
                              <span className="text-[9px] text-[#8e8e9c] uppercase block">Temporada</span>
                              <strong className="text-[#e6ff55] truncate block">Ano {currentSeason}</strong>
                            </div>
                          </div>
                        </div>

                        {/* RIGHT / BOTTOM: PINTURA & PERSONALIZAÇÃO DO CAPACETE */}
                        <div className={`${isWidescreenMode ? 'lg:col-span-5' : ''} bg-[#14141c] border border-white/5 rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-2.5 shadow-xl min-h-0 overflow-hidden`}>
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[9px] font-mono uppercase text-[#8e8e9c] block leading-none">Identidade Visual na Pista</span>
                              <h4 className="text-base sm:text-lg font-display font-black italic uppercase text-white truncate mt-0.5">
                                PINTURA DO CAPACETE
                              </h4>
                            </div>
                            <span className="text-[10px] font-mono text-[#8e8e9c] truncate shrink-0">
                              Piloto: <strong className="text-white">{driver.name}</strong>
                            </span>
                          </div>

                          <div className="flex-1 min-h-[76px] max-h-[130px] bg-black/50 rounded-xl border border-white/5 p-2.5 flex items-center justify-center overflow-hidden">
                            <HelmetVector 
                              primaryColor={driver.helmetColor} 
                              secondaryColor={driver.helmetSecondaryColor || '#1e3a8a'} 
                              className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 object-contain" 
                            />
                          </div>

                          {/* Helmet Customizer with Clean Contained Targets */}
                          <div className="grid grid-cols-2 gap-2 relative z-20 shrink-0">
                            <label className="min-h-[42px] flex items-center justify-between gap-2 bg-[#070709] px-2.5 py-1.5 rounded-xl border border-white/10 cursor-pointer hover:border-[#e6ff55] transition-colors overflow-hidden">
                              <div className="min-w-0">
                                <span className="text-[11px] font-display font-black italic uppercase text-white block truncate">Cor 1</span>
                                <span className="text-[9px] font-mono text-[#8e8e9c] uppercase block truncate">{driver.helmetColor}</span>
                              </div>
                              <input 
                                type="color" 
                                value={driver.helmetColor || '#e6ff55'}
                                onChange={(e) => updateActiveDriver(prev => ({ ...prev, helmetColor: e.target.value }))}
                                className="w-7 h-7 bg-transparent cursor-pointer rounded shrink-0"
                                title="Cor Principal" 
                              />
                            </label>
                            <label className="min-h-[42px] flex items-center justify-between gap-2 bg-[#070709] px-2.5 py-1.5 rounded-xl border border-white/10 cursor-pointer hover:border-[#e6ff55] transition-colors overflow-hidden">
                              <div className="min-w-0">
                                <span className="text-[11px] font-display font-black italic uppercase text-white block truncate">Cor 2</span>
                                <span className="text-[9px] font-mono text-[#8e8e9c] uppercase block truncate">{driver.helmetSecondaryColor || '#1e3a8a'}</span>
                              </div>
                              <input 
                                type="color" 
                                value={driver.helmetSecondaryColor || '#1e3a8a'}
                                onChange={(e) => updateActiveDriver(prev => ({ ...prev, helmetSecondaryColor: e.target.value }))}
                                className="w-7 h-7 bg-transparent cursor-pointer rounded shrink-0"
                                title="Cor Secundária" 
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                      )
                    ) : (
                      /* SUB-PAGE 3: SALA DE TROFÉUS INTERATIVA & GALERIA DE RECORDES */
                      <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto custom-scrollbar pr-1">
                        {/* ESTANTE DE TAÇAS MUNDIAIS POR CATEGORIA */}
                        <div className="bg-[#14141c] border border-amber-400/25 rounded-2xl p-3.5 sm:p-4 shadow-xl flex flex-col gap-3 shrink-0">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2">
                            <div>
                              <span className="text-[10px] font-mono uppercase text-amber-300 font-bold block">
                                Galeria Oficial FIA · Hall da Fama
                              </span>
                              <h4 className="text-base sm:text-lg font-display font-black italic uppercase text-white">
                                SALA DE TROFÉUS & TÍTULOS MUNDIAIS ({driver.careerStats?.championships || 0} TAÇAS)
                              </h4>
                            </div>
                            <button
                              type="button"
                              onClick={() => switchHubTab('patrocinio')}
                              className="min-h-[32px] px-3 py-1 bg-[#191924] hover:bg-[#e6ff55] hover:text-black text-[#e6ff55] border border-[#e6ff55]/40 rounded-xl text-[11px] font-display font-black italic uppercase transition-all cursor-pointer"
                            >
                              Ver Bônus de Conquistas →
                            </button>
                          </div>

                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                            {(['kart', 'f3', 'f2', 'f1'] as MotorsportCategory[]).map((catKey) => {
                              const titlesInCat = (driver.seasonHistory || []).filter(
                                h => h.category === catKey && h.finalPosition === 1
                              );
                              const bestFinish = (driver.seasonHistory || [])
                                .filter(h => h.category === catKey)
                                .reduce((best, cur) => (cur.finalPosition < best ? cur.finalPosition : best), 99);
                              const hasTitle = titlesInCat.length > 0;
                              const catNames: Record<MotorsportCategory, string> = {
                                kart: 'Mundial de Kart',
                                f3: 'FIA Fórmula 3',
                                f2: 'FIA Fórmula 2',
                                f1: 'Mundial de Fórmula 1',
                              };

                              return (
                                <div
                                  key={catKey}
                                  className={`rounded-2xl p-3 border flex flex-col items-center justify-between gap-2 text-center relative overflow-hidden transition-all ${
                                    hasTitle
                                      ? 'bg-gradient-to-b from-amber-500/15 via-[#14141c] to-[#070709] border-amber-400/60 shadow-[0_0_25px_rgba(251,191,36,0.15)]'
                                      : 'bg-[#070709]/90 border-white/10 opacity-75'
                                  }`}
                                >
                                  <div className="w-full flex items-center justify-between text-[10px] font-mono">
                                    <span className="uppercase font-bold text-slate-300">{catKey.toUpperCase()}</span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full font-bold ${
                                        hasTitle
                                          ? 'bg-amber-400 text-black'
                                          : 'bg-white/5 text-[#8e8e9c] border border-white/10'
                                      }`}
                                    >
                                      {hasTitle ? `${titlesInCat.length}x CAMPEÃO` : 'NÃO CONQUISTADO'}
                                    </span>
                                  </div>

                                  <div className="my-1 flex items-center justify-center">
                                    {hasTitle ? (
                                      <ChampionshipTrophyVector
                                        label={`${catKey.toUpperCase()} · ANO ${titlesInCat[titlesInCat.length - 1].season}`}
                                        className="w-20 h-24 sm:w-24 sm:h-28 drop-shadow-[0_8px_16px_rgba(251,191,36,0.35)]"
                                      />
                                    ) : (
                                      <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-2xl bg-[#14141c] border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-[#8e8e9c]">
                                        <Trophy className="w-7 h-7 opacity-30" />
                                        <span className="text-[9px] font-mono uppercase">Pedestal Vazio</span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="w-full border-t border-white/10 pt-2">
                                    <div className="text-xs font-display font-black italic uppercase text-white truncate">
                                      {catNames[catKey]}
                                    </div>
                                    <div className="text-[10px] font-mono text-[#8e8e9c] truncate mt-0.5">
                                      {hasTitle
                                        ? `Equipe: ${titlesInCat[titlesInCat.length - 1].teamName}`
                                        : bestFinish < 99
                                        ? `Melhor campanha: P${bestFinish} no Mundial`
                                        : 'Dispute uma temporada completa'}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* MEDALHAS HISTÓRICAS E RECORDES DA CARREIRA */}
                        <div className="bg-[#14141c] border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-xl flex flex-col gap-2.5 shrink-0">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs sm:text-sm font-display font-black italic uppercase text-[#e6ff55] flex items-center gap-2">
                              <Award className="w-4 h-4" />
                              <span>ESTATÍSTICAS HISTÓRICAS & MEDALHAS DE CARREIRA</span>
                            </h4>
                            <span className="text-[11px] font-mono text-[#8e8e9c]">
                              {(driver.claimedMilestones || []).length}/{CAREER_MILESTONES.length} Conquistas Resgatadas
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono">
                            {[
                              { label: 'Títulos Mundiais', val: driver.careerStats?.championships || 0, color: 'text-amber-400', border: 'border-amber-400/30' },
                              { label: 'Vitórias em GPs', val: driver.careerStats?.wins || 0, color: 'text-[#e6ff55]', border: 'border-[#e6ff55]/30' },
                              { label: 'Pódios (Top 3)', val: driver.careerStats?.podiums || 0, color: 'text-[#38bdf8]', border: 'border-[#38bdf8]/30' },
                              { label: 'Pole Positions', val: driver.careerStats?.poles || 0, color: 'text-purple-400', border: 'border-purple-400/30' },
                              { label: 'Pontos na Carreira', val: driver.careerStats?.points || 0, color: 'text-emerald-400', border: 'border-emerald-400/30' },
                              { label: 'Largadas Disputadas', val: driver.careerStats?.races || 0, color: 'text-white', border: 'border-white/15' },
                            ].map((stat) => (
                              <div
                                key={stat.label}
                                className={`bg-[#070709] border ${stat.border} rounded-xl p-2.5 flex flex-col justify-between`}
                              >
                                <span className="text-[9px] text-[#8e8e9c] uppercase truncate">{stat.label}</span>
                                <span className={`text-lg sm:text-xl font-display font-black italic tabular-nums ${stat.color}`}>
                                  {stat.val}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* TAB 2: TREINAMENTO (5 ATRIBUTOS DO PILOTO OU 5 DEPARTAMENTOS DA FÁBRICA NO MODO EQUIPE) */}
                {activeTab === 'treino' && (
                  <motion.div 
                    key="treino"
                    custom={tabDirection}
                    variants={hubTabSlideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden"
                  >
                    {isTeamCareerMode && driver.customTeam ? (
                      <TeamDepartmentsFactoryPanel
                        driver={driver}
                        currentSeason={currentSeason}
                        constructorRank={currentPlayerRank}
                        constructorPoints={playerPoints}
                        onSignMarketDriver={handleSignMarketDriver}
                        onRenewDriverContract={handleRenewDriverContract}
                        onUpgradeDepartment={handleUpgradeDepartment}
                        onUpdateTeamColors={handleUpdateTeamColors}
                      />
                    ) : (
                      <>
                    {/* COMPACT TOP HEADER BAR */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#14141c] border border-white/10 rounded-2xl px-4 py-2.5 shadow-lg shrink-0">
                      <div>
                        <h3 className="text-base sm:text-lg font-display font-black italic uppercase text-[#e6ff55] leading-none">
                          CENTRO DE EVOLUÇÃO DO PILOTO
                        </h3>
                        <p className="text-[11px] text-[#8e8e9c] font-mono mt-0.5">
                          Seu XP evolui automaticamente a partir dos resultados nas corridas de acordo com a preferência abaixo.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs shrink-0">
                        <span className="px-3 py-1 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                          XP Acumulado: {trainingPoints} XP
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-[#ff5f8f]/15 text-[#ff5f8f] border border-[#ff5f8f]/30 font-bold">
                          Média FIA: {calculateDriverAvg(driver.attributes)} / 90
                        </span>
                      </div>
                    </div>

                    {/* PREFERÊNCIA DE ATRIBUTOS & EVOLUÇÃO AUTOMÁTICA DE XP */}
                    <div className="bg-[#14141c] border border-white/10 rounded-2xl p-3 sm:p-3.5 shadow-lg flex flex-col gap-2 shrink-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Target className="w-4 h-4 text-[#e6ff55] shrink-0" />
                          <span className="text-xs font-display font-black italic uppercase text-white">
                            PREFERÊNCIA DE EVOLUÇÃO AUTOMÁTICA
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#e6ff55]/15 text-[#e6ff55] border border-[#e6ff55]/30 font-bold">
                            Foco: {getAttributePreferenceLabel(driver.attributePreference)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleToggleAutoEvolveXp}
                            className={`px-2.5 py-1 rounded-xl text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                              driver.autoEvolveXp !== false
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                                : 'bg-[#070709] text-[#8e8e9c] border-white/15 hover:text-white'
                            }`}
                          >
                            {driver.autoEvolveXp !== false ? 'AUTO-XP: ATIVO' : 'AUTO-XP: MANUAL'}
                          </button>
                          {trainingPoints >= 2 && (
                            <button
                              type="button"
                              onClick={handleApplyAutoEvolutionNow}
                              className="px-2.5 py-1 rounded-xl text-[10px] font-display font-black italic uppercase bg-[#e6ff55] hover:brightness-110 text-black transition-all cursor-pointer shadow"
                            >
                              Evoluir Agora ({trainingPoints} XP)
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {([
                          { id: 'equilibrado' as const, label: 'Equilibrado', activeClass: 'bg-white text-black border-white' },
                          { id: 'speed' as const, label: 'VEL · Velocidade', activeClass: 'bg-[#38bdf8] text-black border-[#38bdf8]' },
                          { id: 'overtaking' as const, label: 'ULT · Ultrap.', activeClass: 'bg-[#e6ff55] text-black border-[#e6ff55]' },
                          { id: 'defense' as const, label: 'DEF · Defesa', activeClass: 'bg-emerald-400 text-black border-emerald-400' },
                          { id: 'consistency' as const, label: 'CON · Controle', activeClass: 'bg-[#ff5f8f] text-black border-[#ff5f8f]' },
                          { id: 'starts' as const, label: 'LAR · Largada', activeClass: 'bg-purple-400 text-black border-purple-400' },
                        ]).map(opt => {
                          const isActive = (driver.attributePreference || 'equilibrado') === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleUpdateSoloDriverPreference(opt.id)}
                              className={`py-1.5 px-2 rounded-xl border text-[10px] font-mono font-bold transition-all cursor-pointer truncate ${
                                isActive
                                  ? `${opt.activeClass} shadow`
                                  : 'bg-[#070709] text-[#8e8e9c] border-white/10 hover:text-white hover:border-white/25'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* AJUSTE DOS 5 ATRIBUTOS NA HORIZONTAL (SÓ SÍMBOLO, NOMES CURTOS E + E -) */}
                    <div className="bg-[#14141c] border border-white/5 rounded-2xl p-3.5 sm:p-5 shadow-xl flex flex-col justify-between gap-3.5 shrink-0 overflow-hidden">
                      <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2.5 shrink-0">
                        <h4 className="text-xs sm:text-sm font-display font-black italic uppercase text-white truncate">
                          ATRIBUTOS DO PILOTO (AJUSTE FINO OPCIONAL)
                        </h4>
                        <span className="text-[11px] sm:text-xs font-mono text-[#e6ff55] font-bold shrink-0">
                          Soma: {driver.attributes.speed + driver.attributes.overtaking + driver.attributes.defense + driver.attributes.consistency + driver.attributes.starts} / 450
                        </span>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
                        {([
                          { icon: Zap, key: 'speed' as const, shortLabel: 'VEL', badge: 'bg-[#38bdf8]/20 text-[#38bdf8]' },
                          { icon: Flame, key: 'overtaking' as const, shortLabel: 'ULT', badge: 'bg-[#e6ff55]/20 text-[#e6ff55]' },
                          { icon: Shield, key: 'defense' as const, shortLabel: 'DEF', badge: 'bg-emerald-500/20 text-emerald-400' },
                          { icon: Activity, key: 'consistency' as const, shortLabel: 'CON', badge: 'bg-[#ff5f8f]/20 text-[#ff5f8f]' },
                          { icon: Target, key: 'starts' as const, shortLabel: 'LAR', badge: 'bg-purple-500/20 text-purple-400' }
                        ]).map(item => {
                          const Icon = item.icon;
                          const val = driver.attributes[item.key];
                          const cost = getUpgradeCost(val);
                          const currentSum = driver.attributes.speed + driver.attributes.overtaking + driver.attributes.defense + driver.attributes.consistency + driver.attributes.starts;
                          const isCapReached = currentSum >= 450;

                          return (
                            <div 
                              key={item.key}
                              onClick={() => setSelectedTrainAttr(item.key)}
                              className={`p-2 sm:p-3 rounded-xl border transition-all cursor-pointer flex flex-col items-center justify-between gap-2 overflow-hidden min-w-0 ${
                                selectedTrainAttr === item.key
                                  ? 'bg-[#1e1e2c] border-[#e6ff55] ring-1 ring-[#e6ff55]/40 shadow-md'
                                  : 'bg-[#070709] border-white/5 hover:border-white/15'
                              }`}
                            >
                              <div className="flex items-center justify-center gap-1 w-full">
                                <div className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg ${item.badge} flex items-center justify-center shrink-0`}>
                                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </div>
                                <span className="text-[10px] sm:text-xs font-display font-black italic uppercase text-white truncate">
                                  {item.shortLabel}
                                </span>
                              </div>

                              <div className="flex flex-col items-center">
                                <span className="text-xl sm:text-3xl font-display font-black italic text-[#e6ff55] tabular-nums leading-none">
                                  {val}
                                </span>
                                <span className="text-[9px] sm:text-[10px] font-mono text-[#8e8e9c] mt-0.5">
                                  {cost} XP
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-1 w-full relative z-20">
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); downgradeAttribute(item.key); }}
                                  disabled={val <= 40}
                                  className="min-h-[32px] sm:min-h-[36px] rounded-lg bg-[#191924] hover:bg-[#282838] disabled:opacity-30 text-white font-mono font-bold text-sm sm:text-base flex items-center justify-center cursor-pointer border border-white/10"
                                  title={`Reduzir ${item.shortLabel}`}
                                >
                                  −
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); upgradeAttribute(item.key); }}
                                  disabled={trainingPoints < cost || val >= 99 || isCapReached}
                                  className="min-h-[32px] sm:min-h-[36px] rounded-lg bg-[#e6ff55] hover:brightness-110 disabled:opacity-30 text-black font-mono font-bold text-sm sm:text-base flex items-center justify-center cursor-pointer shadow"
                                  title={`Aumentar ${item.shortLabel} (${cost} XP)`}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                        {(['speed', 'overtaking', 'defense', 'consistency', 'starts'] as const).some(
                          k => driver.attributes[k] > (driver.lockedAttributes?.[k] ?? driver.attributes[k])
                        ) && (
                          <button
                            type="button"
                            onClick={resetPendingUpgrades}
                            className="w-full sm:w-auto min-h-[40px] py-2 px-4 bg-[#191924] hover:bg-[#252535] text-amber-400 font-mono text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-amber-400/30 shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Desfazer gastos desta etapa</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => switchHubTab('calendario')}
                          className="w-full min-h-[42px] bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase py-2.5 px-4 rounded-xl text-xs sm:text-sm tracking-wider transition-all shadow-lg shadow-[#e6ff55]/20 cursor-pointer block text-center"
                        >
                          CONFIRMAR & IR PARA ESTRATÉGIA
                        </button>
                      </div>
                    </div>

                    {/* GRÁFICO COMPARATIVO RECHARTS: EVOLUÇÃO NA TEMPORADA VS MÉDIA DA CATEGORIA */}
                    <DriverEvolutionChart
                      driver={driver}
                      tracks={catTracks}
                      currentRaceIndex={currentRaceIndex}
                      rivals={getCategoryRivals(driver.category)}
                      selectedAttr={selectedTrainAttr}
                      onSelectAttr={setSelectedTrainAttr}
                    />
                      </>
                    )}
                  </motion.div>
                )}

                {/* TAB 4: METAS DE PATROCÍNIO & CONQUISTAS DE CARREIRA (ROLAGEM INTERNA SOMENTE NA LISTA, CARDS AMPLOS E COMPLETOS) */}
                {activeTab === 'patrocinio' && (
                  <motion.div 
                    key="patrocinio"
                    custom={tabDirection}
                    variants={hubTabSlideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden"
                  >
                    {/* TOP TOGGLE SWITCH + SUMMARY KPI BAR COMBINED (FIXO FORA DA ROLAGEM) */}
                    <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2 bg-[#14141c] border border-white/10 rounded-2xl p-2 shadow-lg shrink-0 relative z-20">
                      <div className="flex items-center gap-2 bg-[#070709] p-1 rounded-xl border border-white/5 flex-1">
                        <button
                          type="button"
                          onClick={() => setGoalsViewMode('metas')}
                          className={`flex-1 min-h-[42px] py-2 px-3 rounded-lg text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                            goalsViewMode === 'metas'
                              ? 'bg-[#e6ff55] text-black shadow-md'
                              : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Briefcase className="w-4 h-4" />
                          <span>Metas da Temporada ({currentSeason})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setGoalsViewMode('milestones')}
                          className={`flex-1 min-h-[42px] py-2 px-3 rounded-lg text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                            goalsViewMode === 'milestones'
                              ? 'bg-[#e6ff55] text-black shadow-md'
                              : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Award className="w-4 h-4" />
                          <span>Marcos de Carreira</span>
                          {claimableMilestonesCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#ff5f8f] text-white animate-pulse">
                              +{claimableMilestonesCount}
                            </span>
                          )}
                        </button>
                      </div>

                      {goalsViewMode === 'metas' ? (
                        <div className="grid grid-cols-3 gap-2 shrink-0">
                          <div className="bg-[#191924] px-3 py-1.5 rounded-xl border border-white/5 text-center">
                            <div className="text-[9px] text-[#8e8e9c] font-mono uppercase">Salário/GP</div>
                            <div className="text-xs sm:text-sm font-display font-black italic text-[#38bdf8] tabular-nums">
                              +${(() => {
                                const goals = driver.seasonGoals && driver.seasonGoals.length === 6 ? driver.seasonGoals : getInitialSeasonGoals();
                                return goals.reduce((acc, g) => acc + (g.perRaceRetainer || 0), 0).toFixed(2);
                              })()}M
                            </div>
                          </div>
                          <div className="bg-[#191924] px-3 py-1.5 rounded-xl border border-white/5 text-center">
                            <div className="text-[9px] text-[#8e8e9c] font-mono uppercase">XP Final</div>
                            <div className="text-xs sm:text-sm font-display font-black italic text-[#ff5f8f] tabular-nums">
                              +{(() => {
                                const goals = driver.seasonGoals && driver.seasonGoals.length === 6 ? driver.seasonGoals : getInitialSeasonGoals();
                                return goals.reduce((acc, g) => acc + g.rewardXp, 0);
                              })()} XP
                            </div>
                          </div>
                          <div className="bg-[#191924] px-3 py-1.5 rounded-xl border border-white/5 text-center">
                            <div className="text-[9px] text-[#8e8e9c] font-mono uppercase">Concluídas</div>
                            <div className="text-xs sm:text-sm font-display font-black italic text-[#e6ff55] tabular-nums">
                              {(() => {
                                const goals = driver.seasonGoals && driver.seasonGoals.length === 6 ? driver.seasonGoals : getInitialSeasonGoals();
                                return goals.filter(g => g.isCompleted || (g.currentProgress || 0) >= g.targetValue).length;
                              })()}/6
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 shrink-0">
                          <div className="bg-[#191924] px-3 py-1.5 rounded-xl border border-white/5 text-center">
                            <div className="text-[9px] text-[#8e8e9c] font-mono uppercase">Concluídas</div>
                            <div className="text-xs sm:text-sm font-display font-black italic text-[#e6ff55] tabular-nums">
                              {(driver.claimedMilestones || []).length} / {CAREER_MILESTONES.length}
                            </div>
                          </div>
                          <div className="bg-[#191924] px-3 py-1.5 rounded-xl border border-white/5 text-center">
                            <div className="text-[9px] text-[#8e8e9c] font-mono uppercase">Disponíveis</div>
                            <div className="text-xs sm:text-sm font-display font-black italic text-[#ff5f8f] tabular-nums">
                              {claimableMilestonesCount}
                            </div>
                          </div>
                          <div className="bg-[#191924] px-3 py-1.5 rounded-xl border border-white/5 text-center">
                            <div className="text-[9px] text-[#8e8e9c] font-mono uppercase">Bônus Ganho</div>
                            <div className="text-xs sm:text-sm font-display font-black italic text-[#38bdf8] tabular-nums">
                              ${CAREER_MILESTONES.filter(m => (driver.claimedMilestones || []).includes(m.id)).reduce((acc, m) => acc + m.rewardMoney, 0).toFixed(1)}M
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {goalsViewMode === 'metas' ? (
                      /* LISTA INTERNA ROLÁVEL DE METAS ANUAIS (CARDS ESPAÇADOS COM TEXTOS COMPLETOS) */
                      <div className="flex-1 min-h-0 overflow-y-auto pr-1.5 pb-3 grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
                        {(() => {
                          const allGoals = driver.seasonGoals && driver.seasonGoals.length === 6 ? driver.seasonGoals : getInitialSeasonGoals();
                          return allGoals.map((goal, gIdx) => {
                            const currentVal = goal.currentProgress || 0;
                            const targetVal = goal.targetValue;
                            const isDone = goal.isCompleted || currentVal >= targetVal;
                            const progressPct = Math.min(100, Math.round((currentVal / targetVal) * 100));
                            const diffMeta = goal.difficulty === 'facil'
                              ? { label: '🟢 Fácil', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' }
                              : goal.difficulty === 'media'
                              ? { label: '🟡 Média', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/30' }
                              : { label: '👑 Difícil', cls: 'bg-[#ff5f8f]/20 text-[#ff5f8f] border-[#ff5f8f]/30' };

                            return (
                              <motion.div
                                key={goal.id}
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: gIdx * 0.03 }}
                                className={`bg-[#14141c] border rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-lg relative ${
                                  isDone 
                                    ? 'border-[#e6ff55] shadow-[#e6ff55]/10' 
                                    : 'border-white/10 hover:border-white/20'
                                }`}
                              >
                                <div className="space-y-2.5">
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <span className="text-2xl p-2.5 bg-[#070709] rounded-xl border border-white/5 shrink-0">
                                        {goal.logo}
                                      </span>
                                      <div className="min-w-0">
                                        <h5 className="font-display font-black italic uppercase text-white text-sm sm:text-base leading-snug">
                                          {goal.name}
                                        </h5>
                                        <span className="text-xs text-[#e6ff55] uppercase font-mono font-bold block mt-0.5">
                                          {goal.title}
                                        </span>
                                      </div>
                                    </div>
                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase border shrink-0 ${diffMeta.cls}`}>
                                      {diffMeta.label}
                                    </span>
                                  </div>

                                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                                    {goal.description}
                                  </p>

                                  <div className="space-y-1.5 bg-[#070709] p-3 rounded-xl border border-white/5">
                                    <div className="flex items-center justify-between text-xs font-mono">
                                      <span className="text-[#8e8e9c]">Progresso na Temporada</span>
                                      <span className="font-bold text-[#e6ff55]">
                                        {currentVal} / {targetVal} ({progressPct}%)
                                      </span>
                                    </div>
                                    <div className="w-full bg-[#1e1e28] h-2 rounded-full overflow-hidden">
                                      <div 
                                        className={`h-full transition-all duration-500 ${isDone ? 'bg-[#e6ff55]' : 'bg-[#38bdf8]'}`}
                                        style={{ width: `${progressPct}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>

                                <div className="pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono shrink-0">
                                  <span className="text-[#8e8e9c]">
                                    Fixo por GP: <strong className="text-[#38bdf8]">+${goal.perRaceRetainer?.toFixed(2) || '0.10'}M</strong>
                                  </span>
                                  <div className="flex items-center gap-2 bg-[#070709] px-3 py-1.5 rounded-xl border border-white/5">
                                    <span className="text-[#e6ff55] font-bold">Bônus: +${goal.rewardMoney.toFixed(2)}M</span>
                                    <span className="text-[#8e8e9c]">·</span>
                                    <span className="text-[#ff5f8f] font-bold">+{goal.rewardXp} XP</span>
                                  </div>
                                </div>
                              </motion.div>
                            );
                          });
                        })()}
                      </div>
                    ) : (
                      /* LISTA INTERNA ROLÁVEL DE MARCOS DE CARREIRA (CARDS AMPLOS E TEXTOS COMPLETOS) */
                      <div className="flex-1 min-h-0 overflow-y-auto pr-1.5 pb-3 grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
                        {CAREER_MILESTONES.map((m, idx) => {
                          const currentVal = getMilestoneCurrentValue(m, driver);
                          const isCompleted = currentVal >= m.targetValue;
                          const isClaimed = (driver.claimedMilestones || []).includes(m.id);
                          const canClaim = isCompleted && !isClaimed;
                          const progressPct = Math.min(100, Math.round((currentVal / m.targetValue) * 100));

                          return (
                            <motion.div
                              key={m.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.03 }}
                              className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between gap-3.5 relative ${
                                isClaimed
                                  ? 'bg-[#0e0e14] border-emerald-500/20 opacity-85'
                                  : canClaim
                                  ? 'bg-[#1e1e2d] border-[#e6ff55] ring-2 ring-[#e6ff55]/30 shadow-lg shadow-[#e6ff55]/10'
                                  : 'bg-[#14141c] border-white/10 hover:border-white/20'
                              }`}
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full bg-white/5 text-slate-300 border border-white/10">
                                    {m.categoryTag}
                                  </span>
                                  <span className="text-xs sm:text-sm font-display font-black italic text-[#e6ff55] bg-[#070709] px-3 py-1 rounded-xl border border-white/5">
                                    +${m.rewardMoney.toFixed(1)}M · +{m.rewardXp} XP
                                  </span>
                                </div>

                                <h4 className="text-sm sm:text-base font-display font-black italic uppercase text-white leading-snug">
                                  {m.title}
                                </h4>
                                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                                  {m.description}
                                </p>
                              </div>

                              <div className="space-y-3 shrink-0 relative z-20">
                                <div className="space-y-1.5 bg-[#070709] p-3 rounded-xl border border-white/5">
                                  <div className="flex items-center justify-between text-xs font-mono text-[#8e8e9c]">
                                    <span>Progresso: <strong className="text-white">{currentVal} / {m.targetValue}</strong></span>
                                    <span className={isCompleted ? 'text-emerald-400 font-bold' : 'text-[#e6ff55] font-bold'}>{progressPct}%</span>
                                  </div>
                                  <div className="w-full h-2 bg-[#14141c] rounded-full overflow-hidden border border-white/5">
                                    <div
                                      className={`h-full transition-all duration-500 ${
                                        isClaimed ? 'bg-emerald-500' : isCompleted ? 'bg-[#e6ff55]' : 'bg-[#38bdf8]'
                                      }`}
                                      style={{ width: `${progressPct}%` }}
                                    />
                                  </div>
                                </div>

                                {canClaim ? (
                                  <button
                                    type="button"
                                    onClick={() => claimMilestoneReward(m.id)}
                                    className="w-full min-h-[44px] bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase py-2.5 px-4 rounded-xl text-xs sm:text-sm tracking-wider transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
                                  >
                                    <Gift className="w-4 h-4 fill-current" />
                                    <span>RESGATAR BÔNUS AGORA</span>
                                  </button>
                                ) : isClaimed ? (
                                  <div className="w-full min-h-[42px] py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-center text-xs font-mono font-bold text-emerald-400 flex items-center justify-center gap-2">
                                    <Check className="w-4 h-4" />
                                    <span>CONQUISTA RESGATADA</span>
                                  </div>
                                ) : (
                                  <div className="w-full min-h-[42px] py-2 bg-[#070709] border border-white/5 rounded-xl text-center text-xs font-mono text-[#8e8e9c] flex items-center justify-center gap-2">
                                    <Lock className="w-4 h-4" />
                                    <span>EM PROGRESSO</span>
                                  </div>
                                )}
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}

                {/* TAB 3: CORRIDA & CALENDÁRIO (2 ABAS LIMPAS + MODAL UNIFICADO DE CLIMA, PNEUS & ESTRATÉGIA) */}
                {activeTab === 'calendario' && (
                  <motion.div 
                    key="calendario"
                    custom={tabDirection}
                    variants={hubTabSlideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden"
                  >
                    {/* TOP 2-BUTTON TOGGLE BAR: PRÓXIMO GP vs CALENDÁRIO */}
                    <div className="grid grid-cols-2 gap-1.5 bg-[#14141c] border border-white/10 rounded-2xl p-1 shadow-lg shrink-0 relative z-20">
                      <button
                        type="button"
                        onClick={() => setCalendarViewMode('visao_gp')}
                        className={`min-w-0 w-full min-h-[38px] py-1.5 px-2 sm:px-3 rounded-xl text-[10px] sm:text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          calendarViewMode === 'visao_gp'
                            ? 'bg-[#e6ff55] text-black shadow-md'
                            : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate sm:hidden">Próximo GP (E{currentRaceIndex + 1})</span>
                        <span className="truncate hidden sm:inline">Próximo GP & {isTeamCareerMode ? 'Dupla' : 'Atributos'} (Etapa {currentRaceIndex + 1})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalendarViewMode('etapas')}
                        className={`min-w-0 w-full min-h-[38px] py-1.5 px-2 sm:px-3 rounded-xl text-[10px] sm:text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          calendarViewMode === 'etapas'
                            ? 'bg-[#e6ff55] text-black shadow-md'
                            : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Calendário ({catTracks.length}<span className="hidden sm:inline"> Etapas</span>)</span>
                      </button>
                    </div>

                    {calendarViewMode === 'visao_gp' ? (
                      /* ABA 1: PRÓXIMO GP + ATRIBUTOS DO PILOTO + BOTÃO INICIAR CORRIDA SEMPRE VISÍVEL */
                      <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
                        {/* SCROLLABLE BODY (PISTA + DUPLA/ATRIBUTOS) */}
                        <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto lg:overflow-hidden pr-0.5 custom-scrollbar">
                          {/* TOP SECTION: DESENHO COMPLETO DA PRÓXIMA PISTA */}
                          <div className="shrink-0 lg:flex-1 lg:min-h-[175px] bg-[#14141c] border border-white/5 rounded-2xl p-2.5 sm:p-3.5 bg-dark-grid relative overflow-hidden flex flex-col justify-between gap-1.5 sm:gap-2 shadow-xl">
                            <div className="flex flex-wrap items-center justify-between gap-1 shrink-0">
                              <div className="min-w-0">
                                <span className="text-[10px] sm:text-[11px] font-mono uppercase text-[#e6ff55] font-bold block leading-tight">
                                  Etapa {currentRaceIndex + 1} de {catTracks.length} · {driver.category.toUpperCase()} · {getEffectiveRaceLaps(currentTrack, raceMode)} Voltas
                                </span>
                                <h4 className="text-[15px] sm:text-xl font-display font-black italic uppercase text-white leading-tight truncate">
                                  {currentTrack.name} ({currentTrack.country})
                                </h4>
                                <p className="text-[10px] sm:text-[11px] text-[#8e8e9c] font-mono truncate">{currentTrack.circuit} · {currentTrack.profileType}</p>
                              </div>
                              {(() => {
                                const rf = getTrackRainChance(currentTrack);
                                const wb = getWeatherBadge(rf.initialWeather);
                                const tod = getTimeOfDayMeta(currentTrack.timeOfDay);
                                return (
                                  <div className="flex flex-wrap items-center justify-start sm:justify-end gap-1 min-w-0 max-w-full">
                                    <span className={`text-[9px] sm:text-[10px] font-mono font-bold px-1.5 sm:px-2 py-0.5 rounded-full border flex items-center gap-1 ${tod.badgeClass}`}>
                                      <span>{tod.icon}</span>
                                      <span>{tod.label} ({tod.clock})</span>
                                    </span>
                                    <span className="text-[9px] sm:text-[10px] font-mono font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-[#1e1e28] text-white border border-white/10 flex items-center gap-1">
                                      <span>{wb.icon}</span>
                                      <span>{wb.label}</span>
                                    </span>
                                    <span className={`text-[9px] sm:text-[10px] font-mono font-bold px-1.5 sm:px-2 py-0.5 rounded-full border flex items-center gap-1 ${rf.badgeClass}`}>
                                      <CloudRain className="w-3 h-3 shrink-0" />
                                      <span>{rf.shortLabel}</span>
                                    </span>
                                  </div>
                                );
                              })()}
                            </div>

                            <div className="w-full h-[112px] sm:h-36 lg:flex-1 lg:min-h-[120px] flex items-center justify-center bg-black/50 rounded-xl p-1.5 sm:p-2 border border-white/5">
                              <TrackMapVector 
                                svgPath={currentTrack.svgPath} 
                                accentColor="#e6ff55" 
                                className="w-full h-full"
                                showDirectionArrow={true}
                              />
                            </div>
                          </div>

                          {/* MIDDLE SECTION: TELEMETRIA DO PILOTO OU DUPLA DA EQUIPE COMPACTA */}
                          <div className="bg-[#14141c] border border-white/5 rounded-2xl p-2.5 sm:p-3 flex flex-col gap-1.5 shadow-xl shrink-0">
                            <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-1.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <h4 className="text-xs sm:text-sm font-display font-black italic uppercase text-white truncate">
                                  {isTeamCareerMode ? (
                                    <>
                                      <span className="sm:hidden">DUPLA TITULAR DA EQUIPE</span>
                                      <span className="hidden sm:inline">DUPLA TITULAR & DEPARTAMENTOS DA EQUIPE</span>
                                    </>
                                  ) : (
                                    'ATRIBUTOS & TELEMETRIA DO PILOTO'
                                  )}
                                </h4>
                                <span className="text-[10px] font-mono text-[#8e8e9c] hidden md:inline truncate">
                                  {isTeamCareerMode
                                    ? '· Evolução automática de XP conforme resultado e foco natural'
                                    : `· Evolução automática (${getAttributePreferenceLabel(driver.attributePreference)}) ativa após cada corrida`}
                                </span>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-[#e6ff55]/15 text-[#e6ff55] font-mono text-[10px] sm:text-[11px] font-bold border border-[#e6ff55]/30 shrink-0">
                                {isTeamCareerMode && driver.customTeam
                                  ? `CT Nv.${driver.customTeam.departments.centroTreino} · XP Auto`
                                  : `${trainingPoints} XP · ${getAttributePreferenceLabel(driver.attributePreference)}`}
                              </span>
                            </div>

                            {isTeamCareerMode && driver.customTeam ? (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 sm:gap-2">
                                {driver.customTeam.hiredDrivers.map((hd, idx) => {
                                  const ovr = Math.round(
                                    (hd.attributes.speed +
                                      hd.attributes.overtaking +
                                      hd.attributes.defense +
                                      hd.attributes.consistency +
                                      hd.attributes.starts) /
                                      5
                                  );
                                  const statItems = [
                                    { label: 'VEL', value: hd.attributes.speed, cls: 'text-[#38bdf8]' },
                                    { label: 'ULT', value: hd.attributes.overtaking, cls: 'text-[#e6ff55]' },
                                    { label: 'DEF', value: hd.attributes.defense, cls: 'text-emerald-400' },
                                    { label: 'CON', value: hd.attributes.consistency, cls: 'text-[#ff5f8f]' },
                                    { label: 'LAR', value: hd.attributes.starts, cls: 'text-purple-400' },
                                  ];
                                  return (
                                    <button
                                      key={hd.id}
                                      type="button"
                                      onClick={() => switchHubTab('garagem')}
                                      className="bg-[#070709] hover:bg-[#191924] border border-white/10 hover:border-[#38bdf8] rounded-xl p-2 flex flex-col gap-1.5 cursor-pointer transition-all text-left w-full"
                                    >
                                      {/* Row 1: Helmet + Slot/Name/Focus + OVR/XP */}
                                      <div className="flex items-center justify-between gap-2 w-full min-w-0">
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                          <HelmetVector
                                            primaryColor={hd.helmetColor}
                                            secondaryColor={hd.helmetSecondaryColor}
                                            className="w-7 h-7 shrink-0"
                                          />
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <span
                                                className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                                  idx === 0 ? 'bg-[#e6ff55] text-black' : 'bg-[#38bdf8] text-black'
                                                }`}
                                              >
                                                #{idx + 1}
                                              </span>
                                              <span className="text-xs font-display font-black italic uppercase text-white truncate">
                                                {hd.name}
                                              </span>
                                            </div>
                                            <div className="text-[9px] font-mono text-[#e6ff55]/90 truncate leading-tight mt-0.5">
                                              Foco: {getAttributePreferenceLabel(hd.attributePreference)}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="text-right font-mono shrink-0 leading-tight">
                                          <div className="text-sm font-display font-black italic text-[#e6ff55] leading-none">
                                            OVR {ovr}
                                          </div>
                                          <div className="text-[9px] text-emerald-400 mt-0.5 tabular-nums">
                                            XP {ovr >= hd.potential ? 'MÁX' : `${hd.xpProgress}%`} · Pot {hd.potential}
                                          </div>
                                        </div>
                                      </div>

                                      {/* Row 2: Clean Full-Width 5-Column Attribute Strip (Zero Wrapping) */}
                                      <div className="grid grid-cols-5 gap-1 w-full">
                                        {statItems.map((st) => (
                                          <div
                                            key={st.label}
                                            className="bg-[#12121a] border border-white/5 rounded-lg py-0.5 px-1 flex items-center justify-center gap-1 font-mono text-[10px] tabular-nums"
                                          >
                                            <span className="text-[#8e8e9c] font-bold">{st.label}</span>
                                            <span className={`font-black ${st.cls}`}>{st.value}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                                {[
                                  { icon: Zap, key: 'speed' as const, val: driver.attributes.speed, short: 'VEL', label: 'Velocidade', bar: 'bg-[#38bdf8]', badge: 'bg-[#38bdf8]/20 text-[#38bdf8]' },
                                  { icon: Flame, key: 'overtaking' as const, val: driver.attributes.overtaking, short: 'ULT', label: 'Ultrapassagem', bar: 'bg-[#e6ff55]', badge: 'bg-[#e6ff55]/20 text-[#e6ff55]' },
                                  { icon: Shield, key: 'defense' as const, val: driver.attributes.defense, short: 'DEF', label: 'Defesa', bar: 'bg-emerald-400', badge: 'bg-emerald-500/20 text-emerald-400' },
                                  { icon: Activity, key: 'consistency' as const, val: driver.attributes.consistency, short: 'CON', label: 'Condução', bar: 'bg-[#ff5f8f]', badge: 'bg-[#ff5f8f]/20 text-[#ff5f8f]' },
                                  { icon: Target, key: 'starts' as const, val: driver.attributes.starts, short: 'LAR', label: 'Largada', bar: 'bg-purple-400', badge: 'bg-purple-500/20 text-purple-400' }
                                ].map((attr) => {
                                  const Icon = attr.icon;
                                  const teamBonus = currentTeam.attributeBonuses?.[attr.key] || 0;
                                  return (
                                    <button
                                      key={attr.key}
                                      type="button"
                                      onClick={() => {
                                        setSelectedTrainAttr(attr.key);
                                        switchHubTab('treino');
                                      }}
                                      title={`${attr.label}: ${attr.val}${teamBonus > 0 ? ` (+${teamBonus} Equipe)` : ''}`}
                                      className="bg-[#070709] hover:bg-[#191924] border border-white/5 hover:border-[#e6ff55]/50 rounded-xl p-2 sm:p-2.5 flex flex-col justify-between gap-1.5 transition-all cursor-pointer text-left relative z-20 overflow-hidden min-w-0"
                                    >
                                      <div className="flex items-center justify-between gap-1 w-full min-w-0">
                                        <div className={`w-6 h-6 rounded-lg ${attr.badge} flex items-center justify-center shrink-0`}>
                                          <Icon className="w-3.5 h-3.5" />
                                        </div>
                                        {teamBonus > 0 && (
                                          <span className="text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/15 px-1 py-0.5 rounded leading-none shrink-0">
                                            +{teamBonus}
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-baseline justify-between gap-1 w-full min-w-0">
                                        <span className="text-[10px] sm:text-[11px] font-display font-black italic uppercase text-white truncate">
                                          {attr.short}
                                        </span>
                                        <span className="text-sm sm:text-base font-display font-black italic text-[#e6ff55] tabular-nums leading-none shrink-0">
                                          {attr.val}
                                        </span>
                                      </div>

                                      <div className="w-full h-1.5 bg-[#191924] rounded-full overflow-hidden">
                                        <div className={`h-full ${attr.bar}`} style={{ width: `${attr.val}%` }} />
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* PINNED BOTTOM CTA: BOTÃO DE INICIAR CORRIDA SEMPRE VISÍVEL E SEM CORTES */}
                        <button
                          type="button"
                          onClick={() => setIsRaceSetupModalOpen(true)}
                          className="w-full min-h-[46px] sm:min-h-[52px] px-5 py-2.5 sm:py-3 bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase rounded-2xl text-sm sm:text-base tracking-wider transition-all shadow-lg shadow-[#e6ff55]/25 flex items-center justify-center gap-2 cursor-pointer shrink-0"
                        >
                          <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                          <span>INICIAR CORRIDA ({getEffectiveRaceLaps(currentTrack, raceMode)} VOLTAS)</span>
                        </button>
                      </div>
                    ) : (
                      /* ABA 2: CALENDÁRIO COMPLETO DAS 10 ETAPAS (5x2 SPACIOUS GRID) */
                      <div className="flex-1 min-h-0 bg-[#14141c] border border-white/5 rounded-2xl p-4 shadow-xl flex flex-col justify-between gap-3 overflow-hidden">
                        <div className="flex items-center justify-between border-b border-white/5 pb-2 shrink-0">
                          <div>
                            <h3 className="text-sm sm:text-base font-display font-black italic uppercase text-[#e6ff55]">
                              CALENDÁRIO OFICIAL DA TEMPORADA ({catTracks.length} ETAPAS)
                            </h3>
                            <p className="text-xs font-mono text-[#8e8e9c]">
                              Apenas os 3 primeiros do campeonato ao final das {catTracks.length} etapas sobem de categoria.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCalendarViewMode('visao_gp')}
                            className="min-h-[38px] px-3.5 py-1.5 bg-[#e6ff55] text-black font-display font-black italic uppercase text-xs rounded-xl cursor-pointer shrink-0"
                          >
                            Voltar p/ Próximo GP
                          </button>
                        </div>

                        <div className="flex-1 min-h-0 grid grid-cols-2 lg:grid-cols-5 gap-2.5 overflow-y-auto lg:overflow-hidden">
                          {catTracks.map((tr, idx) => {
                            const trWb = getWeatherBadge(tr.weather);
                            const trTod = getTimeOfDayMeta(tr.timeOfDay);
                            const isCurrent = idx === currentRaceIndex;
                            const isPast = idx < currentRaceIndex;
                            return (
                              <div 
                                key={tr.id}
                                className={`p-3 rounded-2xl border flex flex-col justify-between transition-all ${
                                  isCurrent 
                                    ? 'bg-[#1e1e2c] border-[#e6ff55] ring-2 ring-[#e6ff55]/30 text-white shadow-lg' 
                                    : isPast 
                                    ? 'bg-[#070709]/60 border-white/5 text-[#8e8e9c] opacity-70' 
                                    : 'bg-[#070709] border-white/5 text-slate-200'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="text-[10px] font-mono font-bold text-[#e6ff55]">
                                      ETAPA {idx + 1} · {trTod.icon} {trTod.label}
                                    </span>
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono shrink-0 ${trWb.badgeClass}`}>
                                      {trWb.icon} {trWb.label}
                                    </span>
                                  </div>
                                  <h4 className="font-display font-black italic uppercase text-sm text-white truncate">
                                    {tr.name}
                                  </h4>
                                  <p className="text-[11px] font-mono text-[#8e8e9c] truncate">{tr.circuit}</p>
                                </div>

                                <div className="flex items-center justify-between text-[11px] font-mono pt-2 border-t border-white/5 mt-2">
                                  <span className="text-slate-300 font-bold">{tr.laps} Voltas</span>
                                  {isCurrent ? (
                                    <span className="text-[10px] text-black font-display font-black italic uppercase px-2 py-0.5 rounded-full bg-[#e6ff55]">
                                      ATUAL
                                    </span>
                                  ) : isPast ? (
                                    <span className="text-[10px] text-emerald-400 font-mono">✓ CONCLUÍDA</span>
                                  ) : (
                                    <span className="text-[10px] text-[#8e8e9c]">FUTURA</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* TAB 5: CLASSIFICAÇÃO (3-WAY TOGGLE: PILOTOS / CONSTRUTORES / HISTÓRICO) */}
                {activeTab === 'classificacao' && (
                  <motion.div 
                    key="classificacao"
                    custom={tabDirection}
                    variants={hubTabSlideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden"
                  >
                    {/* TOP 3-WAY TOGGLE SWITCH */}
                    <div className="flex items-center justify-between gap-2 p-1.5 bg-[#14141c] rounded-2xl border border-white/10 shadow-lg shrink-0 relative z-20">
                      <button
                        type="button"
                        onClick={() => setChampionshipViewMode('pilotos')}
                        className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          championshipViewMode === 'pilotos'
                            ? 'bg-[#e6ff55] text-black shadow-md'
                            : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Trophy className="w-4 h-4" />
                        <span>Pilotos (20)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setChampionshipViewMode('construtores')}
                        className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          championshipViewMode === 'construtores'
                            ? 'bg-[#e6ff55] text-black shadow-md'
                            : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Award className="w-4 h-4" />
                        <span>Construtores (10)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setChampionshipViewMode('historico')}
                        className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          championshipViewMode === 'historico'
                            ? 'bg-[#e6ff55] text-black shadow-md'
                            : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <History className="w-4 h-4" />
                        <span>Histórico de Carreira</span>
                      </button>
                    </div>

                    {championshipViewMode === 'pilotos' ? (
                      /* SUB-PAGE 1: 20 PILOTOS EM GRADE 4x5 LARGURA TOTAL SEM ROLAGEM */
                      <div className="flex-1 min-h-0 bg-[#14141c] border border-white/5 rounded-2xl p-4 shadow-xl flex flex-col justify-between gap-2.5 overflow-hidden">
                        <div className="flex items-center justify-between shrink-0">
                          <h3 className="text-sm sm:text-base font-display font-black italic uppercase text-white tracking-wider flex items-center gap-2">
                            <Trophy className="w-4 h-4 text-[#e6ff55]" />
                            MUNDIAL DE PILOTOS ({driver.category.toUpperCase()} · TEMPORADA {currentSeason})
                          </h3>
                          <span className="text-xs font-mono text-[#e6ff55] font-bold px-3 py-1 rounded-full bg-[#e6ff55]/10 border border-[#e6ff55]/30">
                            Zona de Promoção: Top 3
                          </span>
                        </div>
                        <div className="flex-1 min-h-0 grid grid-cols-2 lg:grid-cols-4 gap-2 overflow-y-auto lg:overflow-hidden font-mono text-xs content-between">
                          {(() => {
                            const activeTeams = getActiveCategoryTeams(driver.category, driver);
                            const hiredNames =
                              isTeamCareerMode && driver.customTeam
                                ? driver.customTeam.hiredDrivers.map(d => d.name)
                                : [driver.name];
                            return sortedSeasonStandings.map((ds, idx) => {
                              const isTop3 = idx < 3;
                              const isPlayer = hiredNames.includes(ds.driverName);
                              const tm = activeTeams.find(t => t.id === ds.teamId) || TEAMS.find(t => t.id === ds.teamId);
                              return (
                                <div 
                                  key={ds.driverName} 
                                  className={`px-3 py-2 rounded-xl border flex items-center justify-between transition-all ${
                                    isPlayer 
                                      ? 'bg-[#1e1e2c] border-[#e6ff55] ring-1 ring-[#e6ff55]/40 text-white font-bold shadow-md' 
                                      : isTop3 
                                      ? 'bg-[#191924] border-[#ff5f8f]/40 text-white' 
                                      : 'bg-[#070709] border-white/5 text-[#8e8e9c]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className={`w-6 font-bold tabular-nums shrink-0 ${isTop3 ? 'text-[#e6ff55]' : 'text-[#8e8e9c]'}`}>
                                      #{idx + 1}
                                    </span>
                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: tm?.color || '#38bdf8' }} />
                                    <span className={`truncate ${isPlayer ? 'text-[#e6ff55]' : 'text-white'}`}>{ds.driverName}</span>
                                  </div>
                                  <span className="text-[#e6ff55] font-bold tabular-nums shrink-0 ml-2">
                                    {ds.points}p <span className="text-[10px] text-[#8e8e9c]">({ds.wins}V)</span>
                                  </span>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    ) : championshipViewMode === 'construtores' ? (
                      /* SUB-PAGE 2: 10 CONSTRUTORES EM GRADE 2x5 ESPAÇADA */
                      <div className="flex-1 min-h-0 bg-[#14141c] border border-white/5 rounded-2xl p-4 shadow-xl flex flex-col justify-between gap-2.5 overflow-hidden">
                        <div className="flex items-center justify-between shrink-0">
                          <h3 className="text-sm sm:text-base font-display font-black italic uppercase text-white tracking-wider flex items-center gap-2">
                            <Award className="w-4 h-4 text-[#38bdf8]" />
                            MUNDIAL DE CONSTRUTORES ({driver.category.toUpperCase()})
                          </h3>
                          <span className="text-xs font-mono text-[#38bdf8] font-bold">
                            Sua Equipe: {currentTeam.name} {isTeamCareerMode ? '(Top 3 Sobe de Categoria)' : ''}
                          </span>
                        </div>
                        <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto lg:overflow-hidden font-mono text-xs content-between">
                          {(() => {
                            const activeTeams = getActiveCategoryTeams(driver.category, driver);
                            return [...constructorStandings].sort((a, b) => b.points - a.points).map((cs, idx) => {
                              const t = activeTeams.find(x => x.id === cs.teamId) || TEAMS.find(x => x.id === cs.teamId)!;
                              const isPlayerTeam = t?.id === driver.teamId;
                              return (
                                <div 
                                  key={cs.teamId} 
                                  className={`px-4 py-3 rounded-2xl border flex items-center justify-between ${
                                    isPlayerTeam
                                      ? 'bg-[#1e1e2c] border-[#38bdf8] ring-1 ring-[#38bdf8]/40 text-white font-bold shadow-md'
                                      : 'bg-[#070709] border-white/5 text-slate-300'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="text-sm font-display font-black italic text-[#8e8e9c] w-6">#{idx + 1}</span>
                                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t?.color }} />
                                    <div className="min-w-0">
                                      <span className="text-sm font-display font-black italic uppercase truncate block" style={{ color: t?.color }}>
                                        {t?.name}
                                      </span>
                                      <span className="text-[10px] text-[#8e8e9c] block">{t?.bonusType}</span>
                                    </div>
                                  </div>
                                  <span className="text-[#38bdf8] text-sm font-bold tabular-nums shrink-0 ml-2">
                                    {cs.points} pts ({cs.wins}V)
                                  </span>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    ) : (
                      /* SUB-PAGE 3: HISTÓRICO DE CARREIRA */
                      <div className="flex-1 min-h-0 bg-[#14141c] border border-white/5 rounded-2xl p-4 flex flex-col gap-3 shadow-xl overflow-hidden">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-white/5 pb-2 shrink-0">
                          <div>
                            <h3 className="text-sm sm:text-base font-display font-black italic uppercase text-white flex items-center gap-2">
                              <History className="w-4 h-4 text-[#e6ff55]" />
                              HISTÓRICO DE TEMPORADAS
                            </h3>
                            <p className="text-xs text-[#8e8e9c]">
                              Registro oficial de todas as temporadas disputadas.
                            </p>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-xs">
                            <div className="bg-[#191924] px-3 py-1 rounded-xl border border-white/5 text-center">
                              <span className="text-[9px] text-[#8e8e9c] block">ANOS</span>
                              <strong className="text-white">{driver.careerStats.seasons}</strong>
                            </div>
                            <div className="bg-[#191924] px-3 py-1 rounded-xl border border-white/5 text-center">
                              <span className="text-[9px] text-[#8e8e9c] block">TÍTULOS</span>
                              <strong className="text-[#e6ff55]">{driver.careerStats.championships}</strong>
                            </div>
                            <div className="bg-[#191924] px-3 py-1 rounded-xl border border-white/5 text-center">
                              <span className="text-[9px] text-[#8e8e9c] block">VITÓRIAS</span>
                              <strong className="text-[#ff5f8f]">{driver.careerStats.wins}</strong>
                            </div>
                          </div>
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto">
                          <table className="w-full text-left border-collapse font-mono text-xs">
                            <thead className="sticky top-0 bg-[#14141c]">
                              <tr className="border-b border-white/5 text-[10px] uppercase text-[#8e8e9c]">
                                <th className="py-2 px-3">Ano</th>
                                <th className="py-2 px-3">Cat</th>
                                <th className="py-2 px-3">Equipe</th>
                                <th className="py-2 px-3 text-center">Vit</th>
                                <th className="py-2 px-3 text-center">Pts</th>
                                <th className="py-2 px-3 text-right">Pos Final</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {(driver.seasonHistory || []).map((entry, i) => (
                                <tr key={i} className="bg-[#070709] hover:bg-[#191924] transition-colors">
                                  <td className="py-2.5 px-3 font-bold text-white">{entry.season}</td>
                                  <td className="py-2.5 px-3">
                                    <span className="px-2 py-0.5 rounded-full bg-[#191924] text-slate-200 uppercase text-[10px] font-bold">
                                      {entry.category.toUpperCase()}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: entry.teamColor }}></span>
                                      <span className="font-semibold text-slate-200">{entry.teamName}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-bold text-[#e6ff55] tabular-nums">{entry.wins}</td>
                                  <td className="py-2.5 px-3 text-center text-slate-300 tabular-nums">{entry.points}</td>
                                  <td className="py-2.5 px-3 text-right">
                                    <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                                      entry.finalPosition === 1
                                        ? 'bg-[#e6ff55]/20 text-[#e6ff55] border border-[#e6ff55]/40'
                                        : entry.finalPosition <= 3
                                        ? 'bg-[#ff5f8f]/20 text-[#ff5f8f] border border-[#ff5f8f]/40'
                                        : 'bg-[#191924] text-slate-300'
                                    }`}>
                                      {entry.finalPosition}º
                                    </span>
                                  </td>
                                </tr>
                              ))}

                              <tr className="bg-[#1e1e2c]">
                                <td className="py-2.5 px-3 font-bold text-white">
                                  {currentSeason} <span className="text-[10px] text-[#e6ff55] uppercase ml-1">(Atual)</span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="px-2 py-0.5 rounded-full bg-[#e6ff55]/20 text-[#e6ff55] uppercase text-[10px] font-bold">
                                    {driver.category.toUpperCase()}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: currentTeam.color }}></span>
                                    <span className="font-semibold text-white">{currentTeam.name}</span>
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center font-bold text-[#e6ff55] tabular-nums">
                                  {currentPlayerStanding?.wins ?? 0}
                                </td>
                                <td className="py-2.5 px-3 text-center text-slate-300 tabular-nums">
                                  {currentPlayerStanding?.points ?? 0}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <span className="px-2.5 py-0.5 rounded-full bg-[#e6ff55]/20 text-[#e6ff55] font-bold text-[10px]">
                                    {currentPlayerRank}º (Ativo)
                                  </span>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

              </AnimatePresence>
            </div>
          </div>

          {/* FLOATING CURVED PILL NAVIGATION DOCK (VISIBLE ON MOBILE OR WHEN MOBILE FRAME MODE IS ACTIVE) */}
          <nav 
            aria-label="Navegação Principal" 
            className={`${isWidescreenMode ? 'md:hidden' : ''} fixed bottom-2.5 left-0 right-0 w-[94%] max-w-[420px] mx-auto bg-[#14141c]/95 border border-white/15 rounded-full px-3 py-2 z-40 backdrop-blur-xl flex items-center justify-between shadow-[0_12px_40px_rgba(0,0,0,0.85)]`}
          >
            {[
              { id: 'garagem', label: 'Garagem', icon: User },
              { id: 'treino', label: 'Treino', icon: Zap },
              { id: 'calendario', label: 'Próxima Corrida', icon: Calendar, isCenterHero: true },
              { id: 'patrocinio', label: 'Metas', icon: Briefcase },
              { id: 'classificacao', label: 'Campeonato', icon: BarChart2 },
            ].map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              if (item.isCenterHero) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchHubTab(item.id as HubTab)}
                    className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-full font-display font-black italic uppercase transition-all cursor-pointer relative -translate-y-2 shadow-xl ${
                      isActive
                        ? 'bg-[#e6ff55] text-black ring-4 ring-[#e6ff55]/30 shadow-[#e6ff55]/40 scale-105'
                        : 'bg-[#191924] text-[#8e8e9c] border border-white/10 hover:text-white hover:border-white/20'
                    }`}
                    title="Próxima Corrida"
                  >
                    <Calendar className="w-4 h-4 shrink-0" />
                    <span className="text-xs tracking-wider leading-none">CORRIDA</span>
                  </button>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchHubTab(item.id as HubTab)}
                  className={`flex flex-col items-center justify-center transition-all cursor-pointer relative ${
                    isActive 
                      ? 'w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#e6ff55] text-black shadow-lg shadow-[#e6ff55]/30 scale-105' 
                      : 'w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[#8e8e9c] hover:text-white'
                  }`}
                  title={item.label}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* PRE-RACE SETUP MODAL (CLIMA, PNEUS & ESTRATÉGIA - FUNCIONA EXATAMENTE IGUAL AO MODAL DE CLASSIFICAÇÃO) */}
      {gameState === 'hub' && isRaceSetupModalOpen && driver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/92 backdrop-blur-md overflow-hidden">
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-5xl w-full max-h-[96vh] bg-[#14141c] border border-white/10 rounded-3xl p-3 sm:p-4 shadow-2xl flex flex-col gap-2.5 overflow-hidden"
          >
            {/* TOP HEADER */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/5 shrink-0 relative z-20">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-0.5 flex-wrap min-w-0">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#e6ff55] font-bold">
                    CONFIGURAÇÃO OFICIAL // ETAPA {currentRaceIndex + 1}/{catTracks.length}
                  </span>
                  {(() => {
                    const rf = getTrackRainChance(currentTrack);
                    const wb = getWeatherBadge(rf.initialWeather);
                    const tod = getTimeOfDayMeta(currentTrack.timeOfDay);
                    return (
                      <>
                        <span className={`text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold flex items-center gap-1 ${tod.badgeClass}`}>
                          <span>{tod.icon}</span>
                          <span>{tod.label} ({tod.clock})</span>
                        </span>
                        <span className={`text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold flex items-center gap-1 ${wb.badgeClass}`}>
                          <span>{wb.icon}</span>
                          <span>{wb.label}</span>
                        </span>
                        <span className={`text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold flex items-center gap-1 ${rf.badgeClass}`}>
                          <CloudRain className="w-3 h-3 shrink-0" />
                          <span>{rf.shortLabel}</span>
                        </span>
                      </>
                    );
                  })()}
                </div>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <h3 className="text-base sm:text-xl font-display font-black italic uppercase text-white leading-tight truncate">
                    {currentTrack.name}
                  </h3>
                  <p className="text-[11px] text-[#8e8e9c] font-mono shrink-0">
                    {getEffectiveRaceLaps(currentTrack, raceMode)} Voltas · Retas {Math.round(currentTrack.straightWeight * 100)}% · Curvas {Math.round(currentTrack.cornerWeight * 100)}%
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsRaceSetupModalOpen(false)}
                  className="min-h-[30px] px-2.5 py-1 bg-[#191924] hover:bg-[#232332] text-white font-display font-black italic uppercase rounded-xl text-[10px] transition-all cursor-pointer border border-white/10 flex items-center gap-1 shadow-sm shrink-0"
                  title="Voltar para a visão da pista e atributos"
                >
                  <ChevronLeft className="w-3.5 h-3.5 text-[#e6ff55]" />
                  <span>Voltar p/ Pista</span>
                </button>
              </div>
            </div>

            {/* PINNED TOP ACTION BUTTON (SEMPRE VISÍVEL LOGO ABAIXO SEM ROLAGEM) */}
            <button
              type="button"
              onClick={() => {
                setIsRaceSetupModalOpen(false);
                startQualifying();
              }}
              className="w-full min-h-[44px] sm:min-h-[48px] bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase py-2 px-3.5 rounded-2xl text-xs sm:text-sm tracking-wider transition-all shadow-lg shadow-[#e6ff55]/25 cursor-pointer flex items-center justify-center gap-2 shrink-0 relative z-20"
            >
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">
                {isTeamCareerMode
                  ? `APROVAR E IR P/ CLASSIFICAÇÃO (#1 ${getCategoryTireShortCode(startingTire, driver.category)} · #2 ${getCategoryTireShortCode(startingTire2, driver.category)})`
                  : `APROVAR E IR PARA CLASSIFICAÇÃO (${getCategoryTireLabel(startingTire, driver.category).toUpperCase()}${
                      CATEGORY_RULES[driver.category].hasPitStops
                        ? ` · BOX: ${getCategoryTireShortCode(nextPitTire, driver.category)}`
                        : ' · SPRINT'
                    })`}
              </span>
            </button>

            {/* MODAL CONTENT AREA (COMPACT & SCROLLABLE) */}
            <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto pr-1 custom-scrollbar relative z-20">
              {/* RADAR METEOROLÓGICO (COMPACTO) */}
              <div className="shrink-0">
                <WeatherRadar
                  track={currentTrack}
                  raceIndex={currentRaceIndex}
                  season={currentSeason}
                  raceMode={raceMode}
                  startingTire={isTeamCareerMode && activeControlledCarSlot === 2 ? startingTire2 : startingTire}
                  nextPitTire={isTeamCareerMode && activeControlledCarSlot === 2 ? nextPitTire2 : nextPitTire}
                  onSelectStartingTire={handleSelectStartingTire}
                  onSelectNextPitTire={handleSelectNextPitTire}
                  variant="compact"
                />
              </div>

              {/* MIDDLE ROW: ESCOLHA DE PNEUS, 1º PIT STOP, RITMO E POSTURA DE BOX (PROGRESSIVO POR CATEGORIA) */}
              <div className="bg-[#070709] border border-white/10 rounded-2xl p-3.5 flex flex-col justify-between gap-3 shadow-lg shrink-0">
                {isTeamCareerMode && driver.customTeam && (
                  <div className="bg-[#14141c] border border-[#38bdf8]/40 rounded-xl p-2 flex flex-col sm:flex-row items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-bold uppercase text-[#38bdf8] px-2">
                      🏎️ ESTRATÉGIA SEPARADA POR CARRO ({driver.customTeam.teamName}):
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 w-full sm:w-auto">
                      {driver.customTeam.hiredDrivers.map((hd, idx) => {
                        const slot = (idx + 1) as 1 | 2;
                        const isSel = activeControlledCarSlot === slot;
                        const slotStartTire = slot === 2 ? startingTire2 : startingTire;
                        const slotStyle = slot === 2 ? drivingStyle2 : drivingStyle;
                        return (
                          <button
                            key={hd.id}
                            type="button"
                            onClick={() => setActiveControlledCarSlot(slot)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-display font-black italic uppercase cursor-pointer border transition-all flex items-center justify-between gap-2 ${
                              isSel
                                ? slot === 1
                                  ? 'bg-[#e6ff55] text-black border-[#e6ff55] shadow-md'
                                  : 'bg-[#38bdf8] text-black border-[#38bdf8] shadow-md'
                                : 'bg-[#070709] text-[#8e8e9c] border-white/10 hover:text-white'
                            }`}
                          >
                            <span>CARRO #{slot} · {hd.name.split(' ')[0]}</span>
                            <span className="text-[9px] font-mono not-italic font-bold opacity-85">
                              {getCategoryTireShortCode(slotStartTire, driver.category)} · {slotStyle.slice(0, 3).toUpperCase()}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(() => {
                  const catRules = CATEGORY_RULES[driver.category];
                  const rf = getTrackRainChance(currentTrack);
                  const effLaps = getEffectiveRaceLaps(currentTrack, raceMode);
                  const activeStartTire = isTeamCareerMode && activeControlledCarSlot === 2 ? startingTire2 : startingTire;
                  const activeNextTire = isTeamCareerMode && activeControlledCarSlot === 2 ? nextPitTire2 : nextPitTire;
                  const activeStyle = isTeamCareerMode && activeControlledCarSlot === 2 ? drivingStyle2 : drivingStyle;
                  const chassiLvl = driver.customTeam?.departments.chassi;

                  const tireDurability = getTireDurabilityDetails(
                    { ...currentTrack, weather: rf.initialWeather },
                    effLaps,
                    driver.category
                  );

                  const allTires = (
                    [
                      {
                        id: 'Macio' as TireCompound,
                        badge: getCategoryTireShortCode('Macio', driver.category),
                        color: 'border-red-500 text-red-400 bg-red-500/10',
                        stripeText: '0.0 mm · Tira Vermelha',
                        title: getCategoryTireLabel('Macio', driver.category),
                        info: tireDurability.Macio
                      },
                      {
                        id: 'Médio' as TireCompound,
                        badge: getCategoryTireShortCode('Médio', driver.category),
                        color: 'border-[#e6ff55] text-[#e6ff55] bg-[#e6ff55]/10',
                        stripeText:
                          driver.category === 'kart'
                            ? '0.0 mm · Composto Único Seco'
                            : '0.0 mm · Tira Amarela',
                        title: getCategoryTireLabel('Médio', driver.category),
                        info: tireDurability.Médio
                      },
                      {
                        id: 'Duro' as TireCompound,
                        badge: getCategoryTireShortCode('Duro', driver.category),
                        color: 'border-slate-200 text-white bg-slate-200/10',
                        stripeText: '0.0 mm · Tira Branca',
                        title: getCategoryTireLabel('Duro', driver.category),
                        info: tireDurability.Duro
                      },
                      {
                        id: 'Chuva Leve' as TireCompound,
                        badge: getCategoryTireShortCode('Chuva Leve', driver.category),
                        color: 'border-emerald-400 text-emerald-300 bg-emerald-500/15',
                        stripeText:
                          driver.category === 'kart' || driver.category === 'f3'
                            ? '≥ 0.5 mm · Pneu de Chuva Oficial'
                            : '0.5–3.9 mm · Verde',
                        title: getCategoryTireLabel('Chuva Leve', driver.category),
                        info: tireDurability['Chuva Leve']
                      },
                      {
                        id: 'Chuva Pesada' as TireCompound,
                        badge: getCategoryTireShortCode('Chuva Pesada', driver.category),
                        color: 'border-blue-400 text-blue-300 bg-blue-500/15',
                        stripeText: '≥ 4.0 mm · Azul',
                        title: getCategoryTireLabel('Chuva Pesada', driver.category),
                        info: tireDurability['Chuva Pesada']
                      }
                    ]
                  ).filter(t => catRules.allowedCompounds.includes(t.id));

                  const gridColsCls =
                    allTires.length === 2
                      ? 'grid-cols-2'
                      : allTires.length === 3
                      ? 'grid-cols-3'
                      : 'grid-cols-2 sm:grid-cols-5';

                  const chosenStartWearEst = getEstimatedTireWearPerLap({
                    track: currentTrack,
                    totalLaps: effLaps,
                    category: driver.category,
                    compound: activeStartTire,
                    drivingStyle: activeStyle,
                    raceMode,
                    weather: rf.initialWeather,
                    chassiLevel: chassiLvl,
                  });
                  const chosenNextPitWearEst = getEstimatedTireWearPerLap({
                    track: currentTrack,
                    totalLaps: effLaps,
                    category: driver.category,
                    compound: activeNextTire,
                    drivingStyle: activeStyle,
                    raceMode,
                    weather: rf.initialWeather,
                    chassiLevel: chassiLvl,
                  });

                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-display font-black italic uppercase text-white tracking-wider">
                          1. PNEU DE LARGADA {isTeamCareerMode ? `(CARRO #${activeControlledCarSlot})` : `(${catRules.badgeLabel} · ${allTires.length} COMPOSTOS LIBERADOS)`}
                        </span>
                        <span className="text-[11px] font-mono text-[#e6ff55] font-bold">
                          Desgaste c/ Configuração Atual: {chosenStartWearEst.formatted} (~{chosenStartWearEst.estTotalLapsFromFresh} voltas)
                        </span>
                      </div>

                      <div className={`grid ${gridColsCls} gap-2`}>
                        {allTires.map(t => {
                          const isSelected = activeStartTire === t.id;
                          const isOpt = t.info.isOptimal;
                          const tireWearEst = getEstimatedTireWearPerLap({
                            track: currentTrack,
                            totalLaps: effLaps,
                            category: driver.category,
                            compound: t.id,
                            drivingStyle: activeStyle,
                            raceMode,
                            weather: rf.initialWeather,
                            chassiLevel: chassiLvl,
                          });

                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => handleSelectStartingTire(t.id)}
                              className={`min-h-[118px] p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                                isSelected
                                  ? 'bg-[#1e1e2c] border-[#e6ff55] ring-2 ring-[#e6ff55]/40 shadow-lg scale-[1.01]'
                                  : isOpt
                                  ? 'bg-[#14141c] border-[#e6ff55]/40 hover:bg-[#222230]'
                                  : 'bg-[#14141c] border-white/10 hover:bg-[#222230]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 w-full">
                                <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-mono font-black shrink-0 ${t.color}`}>
                                  {t.badge}
                                </span>
                                {isOpt && (
                                  <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-[#e6ff55]/20 text-[#e6ff55] border border-[#e6ff55]/40 font-mono font-bold shrink-0">
                                    ★ IDEAL
                                  </span>
                                )}
                              </div>

                              <div className="my-1 flex justify-center">
                                <TireVector compound={t.id} className="w-11 h-11 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]" />
                              </div>

                              <div>
                                <div className="text-xs font-display font-black italic uppercase text-white leading-tight">
                                  {t.title}
                                </div>
                                <div className="text-[9px] font-mono text-[#8e8e9c] leading-tight">
                                  {t.stripeText}
                                </div>
                                <div className="flex items-center justify-between gap-1 mt-1 pt-1 border-t border-white/10">
                                  <span className="text-[10px] font-mono text-[#e6ff55] font-extrabold tabular-nums">
                                    {tireWearEst.formatted}
                                  </span>
                                  <span className="text-[10px] font-mono text-slate-300 font-bold tabular-nums">
                                    {!catRules.hasPitStops
                                      ? `${effLaps}v`
                                      : `~${tireWearEst.estTotalLapsFromFresh}v`}
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Progressive Category Controls Row: Pit Stop Tire + Driving Style + Pit Posture */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
                        {catRules.hasPitStops ? (
                          <div className="lg:col-span-5 bg-[#14141c] p-2.5 rounded-xl border border-white/5 flex flex-col justify-between gap-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-display font-black italic uppercase text-slate-300">
                                PNEU PROGRAMADO P/ 1º PIT STOP
                              </span>
                              <span className="text-[10px] font-mono font-bold text-[#e6ff55] tabular-nums">
                                {chosenNextPitWearEst.formatted} (~{chosenNextPitWearEst.estTotalLapsFromFresh}v)
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              {allTires.map(t => {
                                const nextOptWear = getEstimatedTireWearPerLap({
                                  track: currentTrack,
                                  totalLaps: effLaps,
                                  category: driver.category,
                                  compound: t.id,
                                  drivingStyle: activeStyle,
                                  raceMode,
                                  weather: rf.initialWeather,
                                  chassiLevel: chassiLvl,
                                });
                                return (
                                  <button
                                    key={`modal-next-${t.id}`}
                                    type="button"
                                    onClick={() => handleSelectNextPitTire(t.id)}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border cursor-pointer transition-all flex items-center gap-1 ${
                                      activeNextTire === t.id
                                        ? 'bg-[#e6ff55] text-black border-[#e6ff55] shadow'
                                        : 'bg-[#070709] text-slate-300 border-white/10 hover:border-white/30'
                                    }`}
                                  >
                                    <TireVector compound={t.id} className="w-3.5 h-3.5" showLabelBadge={false} />
                                    <span>{t.title}</span>
                                    <span className="text-[9px] opacity-80 tabular-nums">({nextOptWear.formatted})</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="lg:col-span-5 bg-[#14141c] p-2.5 rounded-xl border border-[#e6ff55]/30 flex flex-col justify-center gap-1">
                            <span className="text-[10px] font-display font-black italic uppercase text-[#e6ff55]">
                              🏁 CORRIDA SPRINT DIRETA (SEM PIT STOP NO KART)
                            </span>
                            <span className="text-[11px] font-mono text-slate-300">
                              Desgaste configurado: <strong className="text-[#e6ff55]">{chosenStartWearEst.formatted}</strong> · Pneus duram toda a bateria ({effLaps}v).
                            </span>
                          </div>
                        )}

                        <div className="lg:col-span-4 bg-[#14141c] p-2.5 rounded-xl border border-white/5 flex flex-col justify-between gap-1.5">
                          <span className="text-[10px] font-display font-black italic uppercase text-slate-300">
                            2. RITMO INICIAL DE PILOTAGEM (IMPACTO NO DESGASTE)
                          </span>
                          {catRules.allowedDrivingStyles.length > 0 ? (
                            <div
                              className={`grid ${
                                catRules.allowedDrivingStyles.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                              } gap-1.5`}
                            >
                              {([
                                { id: 'conservador', label: 'Seguro' },
                                { id: 'equilibrado', label: 'Equilibrado' },
                                { id: 'agressivo', label: 'Agressivo' }
                              ] as const)
                                .filter(st => catRules.allowedDrivingStyles.includes(st.id))
                                .map(st => {
                                  const stWear = getEstimatedTireWearPerLap({
                                    track: currentTrack,
                                    totalLaps: effLaps,
                                    category: driver.category,
                                    compound: activeStartTire,
                                    drivingStyle: st.id,
                                    raceMode,
                                    weather: rf.initialWeather,
                                    chassiLevel: chassiLvl,
                                  });
                                  return (
                                    <button
                                      key={st.id}
                                      type="button"
                                      onClick={() => handleSetActiveDrivingStyle(st.id)}
                                      className={`min-h-[38px] py-1 px-1.5 rounded-xl text-[11px] font-display font-black italic uppercase cursor-pointer border transition-all flex flex-col items-center justify-center leading-tight ${
                                        activeStyle === st.id
                                          ? st.id === 'agressivo'
                                            ? 'bg-[#ff5f8f] text-black border-[#ff5f8f] shadow-md'
                                            : st.id === 'conservador'
                                            ? 'bg-[#38bdf8] text-black border-[#38bdf8] shadow-md'
                                            : 'bg-[#e6ff55] text-black border-[#e6ff55] shadow-md'
                                          : 'bg-[#070709] border-white/10 text-[#8e8e9c] hover:text-white'
                                      }`}
                                    >
                                      <span>{st.label}</span>
                                      <span className="text-[9px] font-mono font-bold not-italic opacity-85 tabular-nums">
                                        {stWear.formatted}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          ) : (
                            <div className="text-[11px] font-mono text-slate-400">
                              Ritmo Equilibrado Fixo ({catRules.badgeLabel}) · Desgaste: {chosenStartWearEst.formatted}.
                            </div>
                          )}
                        </div>

                        <div className="lg:col-span-3 bg-[#14141c] p-2.5 rounded-xl border border-white/5 flex flex-col justify-between gap-1.5">
                          <span className="text-[10px] font-display font-black italic uppercase text-slate-300">
                            3. POSTURA NO PIT STOP
                          </span>
                          {catRules.hasPitStops && catRules.hasPitModeChoice ? (
                            <div className="grid grid-cols-2 gap-1.5">
                              {([
                                { id: 'conservador', label: 'Seguro (13.5s)' },
                                { id: 'arriscado', label: 'Rápido (11.8s)' }
                              ] as const).map(pm => (
                                <button
                                  key={pm.id}
                                  type="button"
                                  onClick={() => setAutoPitMode(pm.id)}
                                  className={`min-h-[38px] py-1 rounded-xl text-[11px] font-display font-black italic uppercase cursor-pointer border transition-all ${
                                    autoPitMode === pm.id
                                      ? 'bg-[#e6ff55] text-black border-[#e6ff55] shadow-md'
                                      : 'bg-[#070709] border-white/10 text-[#8e8e9c] hover:text-white'
                                  }`}
                                >
                                  {pm.label}
                                </button>
                              ))}
                            </div>
                          ) : catRules.hasPitStops ? (
                            <div className="text-[11px] font-mono text-slate-300">
                              🔧 Parada Padrão F3: <strong className="text-[#e6ff55]">13.5s</strong> (Pit Lane + Troca)
                            </div>
                          ) : (
                            <div className="text-[11px] font-mono text-slate-400">
                              Sem paradas de box na categoria Kart.
                            </div>
                          )}
                        </div>
                      </div>

                      {/* RESUMO DO DESGASTE POR VOLTA COM AS CONFIGURAÇÕES ESCOLHIDAS */}
                      <div className="bg-[#14141c] border border-[#e6ff55]/35 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#e6ff55] text-black font-display font-black italic uppercase">
                            TELEMETRIA DE DESGASTE {isTeamCareerMode ? `(CARRO #${activeControlledCarSlot})` : ''}
                          </span>
                          <span className="text-slate-300">
                            Largada ({getCategoryTireLabel(activeStartTire, driver.category)} · Ritmo{' '}
                            <strong className="text-white uppercase">{activeStyle}</strong>):
                          </span>
                          <strong className="text-[#e6ff55] text-sm tabular-nums">
                            {chosenStartWearEst.formatted} por volta
                          </strong>
                          <span className="text-slate-400">
                            ({catRules.hasPitStops
                              ? `Janela de box em ~${chosenStartWearEst.estTotalLapsFromFresh} voltas`
                              : `Completa as ${effLaps} voltas sem parada`})
                          </span>
                        </div>
                        {catRules.hasPitStops && (
                          <div className="text-[11px] text-slate-300">
                            1º Box ({getCategoryTireLabel(activeNextTire, driver.category)}):{' '}
                            <strong className="text-amber-300 tabular-nums">{chosenNextPitWearEst.formatted}</strong> (~{chosenNextPitWearEst.estTotalLapsFromFresh}v)
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* QUALIFYING SESSION SCREEN WITH 2-IN-1 TOGGLE (ESTRATÉGIA & TOP 3 vs GRID COMPLETO 20 PILOTOS) */}
      {gameState === 'qualifying' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/92 backdrop-blur-md overflow-hidden">
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-5xl w-full max-h-[96vh] bg-[#14141c] border border-white/10 rounded-3xl p-3 sm:p-4 shadow-2xl flex flex-col gap-2.5 overflow-hidden"
          >
            {/* TOP HEADER */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/5 shrink-0 relative z-20">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#e6ff55] font-bold">CLASSIFICAÇÃO // Q3</span>
                  {(() => {
                    const rf = getTrackRainChance(currentTrack);
                    const wb = getWeatherBadge(rf.initialWeather);
                    return (
                      <>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold flex items-center gap-1 ${wb.badgeClass}`}>
                          <span>{wb.icon}</span>
                          <span>{wb.label}</span>
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold flex items-center gap-1 ${rf.badgeClass}`}>
                          <CloudRain className="w-3 h-3" />
                          <span>{rf.shortLabel}</span>
                        </span>
                      </>
                    );
                  })()}
                </div>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-base sm:text-xl font-display font-black italic uppercase text-white leading-tight truncate">
                    {currentTrack.name}
                  </h3>
                  <p className="text-[11px] text-[#8e8e9c] font-mono shrink-0">{getEffectiveRaceLaps(currentTrack, raceMode)} Voltas</p>
                </div>
              </div>
            </div>

            {isQualifyingRunning ? (
              <div className="py-12 text-center space-y-3 my-auto">
                <div className="w-10 h-10 border-3 border-[#e6ff55] border-t-transparent rounded-full animate-spin mx-auto"></div>
                <div className="text-sm text-[#e6ff55] font-mono animate-pulse uppercase tracking-wider">
                  Pilotos na pista marcando volta rápida no Q3...
                </div>
              </div>
            ) : (
              <>
                {/* PINNED IMMEDIATE ACTION BAR: IR PARA CORRIDA + SIMULAÇÃO RÁPIDA + CÂMERA (SEMPRE VISÍVEL SEM ROLAGEM) */}
                <div className="shrink-0 space-y-1.5 relative z-20">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => startRaceFromQualifying('live')}
                      className="w-full min-h-[44px] sm:min-h-[46px] bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase py-2 px-3.5 rounded-2xl text-xs sm:text-sm tracking-wider transition-all shadow-lg shadow-[#e6ff55]/25 cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Play className="w-4 h-4 fill-current shrink-0" />
                      <span className="truncate">
                        IR PARA CORRIDA ({getEffectiveRaceLaps(currentTrack, raceMode)}V · {getCategoryTireShortCode(startingTire, driver?.category || 'f1')})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startRaceFromQualifying('quick_sim')}
                      className="w-full min-h-[40px] sm:min-h-[46px] bg-[#191924] hover:bg-[#38bdf8] text-[#38bdf8] hover:text-black border-2 border-[#38bdf8]/70 font-display font-black italic uppercase py-1.5 px-3.5 rounded-2xl text-xs sm:text-sm tracking-wider transition-all shadow-lg shadow-[#38bdf8]/15 cursor-pointer flex items-center justify-center gap-2"
                    >
                      <FastForward className="w-4 h-4 shrink-0" />
                      <span className="truncate">SIMULAÇÃO RÁPIDA (RESULTADO DIRETO)</span>
                    </button>
                  </div>

                  {/* COMPACT INLINE START CAMERA CHOICE */}
                  <div className="bg-[#09090d] border border-white/10 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Video className="w-3.5 h-3.5 text-[#e6ff55] shrink-0" />
                      <span className="text-[10px] font-mono font-bold uppercase text-slate-300">
                        Largada:
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 flex-1 sm:flex-initial">
                      <button
                        type="button"
                        onClick={() => {
                          setStartViewMode('isometric');
                          setRaceViewLayout('isometric');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-1 border truncate ${
                          startViewMode === 'isometric'
                            ? 'bg-[#e6ff55] text-black border-[#e6ff55] shadow-sm'
                            : 'bg-[#14141c] text-[#8e8e9c] border-white/10 hover:text-white'
                        }`}
                      >
                        <span className="truncate">🏎️ Na Pista (Iso)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStartViewMode('vertical')}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-1 border truncate ${
                          startViewMode === 'vertical'
                            ? 'bg-[#e6ff55] text-black border-[#e6ff55] shadow-sm'
                            : 'bg-[#14141c] text-[#8e8e9c] border-white/10 hover:text-white'
                        }`}
                      >
                        <span className="truncate">⬆️ Por Cima</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* SCROLLABLE QUALIFYING SUMMARY & FULL 20-CAR GRID */}
                <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto pr-1 custom-scrollbar relative z-20">
                  {/* COMPACT ROW: SUA LARGADA vs RIVAL + TOP 3 POLE POSITION + ESTRATÉGIA */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 shrink-0">
                    {/* LEFT 5 COLS: SUA LARGADA & RIVAL / DUPLA + CONFIGURAÇÃO APROVADA */}
                    <div className="lg:col-span-5 bg-[#070709] border border-white/10 rounded-2xl p-2.5 flex flex-col justify-between gap-2 shadow-lg">
                      {(() => {
                        if (!driver) return null;
                        if (isTeamCareerMode && driver.customTeam) {
                          const car1Res = qualifyingResults.find(q => q.playerCarSlot === 1) || qualifyingResults.find(q => q.isPlayer);
                          const car1Pos = car1Res ? qualifyingResults.findIndex(q => q.driverName === car1Res.driverName) + 1 : 1;
                          const car2Res = qualifyingResults.find(q => q.playerCarSlot === 2);
                          const car2Pos = car2Res ? qualifyingResults.findIndex(q => q.driverName === car2Res.driverName) + 1 : 2;
                          return (
                            <div className="grid grid-cols-2 gap-2">
                              <div className="p-2 rounded-xl border bg-[#1e1e2c] border-[#e6ff55]">
                                <div className="text-[9px] font-mono text-[#e6ff55] uppercase font-bold">Carro #1 ({driver.customTeam.shortName})</div>
                                <div className="flex items-baseline justify-between mt-0.5">
                                  <span className="text-xl font-display font-black italic text-[#e6ff55]">P{car1Pos}</span>
                                  <span className="text-[11px] font-mono font-bold text-white tabular-nums">{car1Res?.lapTime}</span>
                                </div>
                                <div className="text-[11px] font-bold text-white truncate">{car1Res?.driverName}</div>
                              </div>
                              <div className="p-2 rounded-xl border bg-[#1e1e2c] border-[#38bdf8]">
                                <div className="text-[9px] font-mono text-[#38bdf8] uppercase font-bold">Carro #2 ({driver.customTeam.shortName})</div>
                                <div className="flex items-baseline justify-between mt-0.5">
                                  <span className="text-xl font-display font-black italic text-[#38bdf8]">P{car2Pos}</span>
                                  <span className="text-[11px] font-mono font-bold text-white tabular-nums">{car2Res?.lapTime}</span>
                                </div>
                                <div className="text-[11px] font-bold text-white truncate">{car2Res?.driverName}</div>
                              </div>
                            </div>
                          );
                        }

                        const rivalTargetName = driver.seasonGoals?.find(g => g.targetRivalName)?.targetRivalName 
                          || getCategoryRivals(driver.category)[0]?.name;
                        const playerResult = qualifyingResults.find(q => q.isPlayer);
                        const playerPos = qualifyingResults.findIndex(q => q.isPlayer) + 1;
                        const rivalResult = qualifyingResults.find(q => q.driverName === rivalTargetName) 
                          || qualifyingResults.find(q => !q.isPlayer);
                        const rivalPos = rivalResult ? qualifyingResults.findIndex(q => q.driverName === rivalResult.driverName) + 1 : 0;

                        if (!playerResult || !rivalResult) return null;
                        const isPlayerFaster = playerResult.rawTime < rivalResult.rawTime;

                        return (
                          <div className="grid grid-cols-2 gap-2">
                            <div className={`p-2 rounded-xl border ${isPlayerFaster ? 'bg-[#1e1e2c] border-[#e6ff55]' : 'bg-[#14141c] border-[#e6ff55]/40'}`}>
                              <div className="text-[9px] font-mono text-[#e6ff55] uppercase font-bold">Sua Largada</div>
                              <div className="flex items-baseline justify-between mt-0.5">
                                <span className="text-xl font-display font-black italic text-[#e6ff55]">P{playerPos}</span>
                                <span className="text-[11px] font-mono font-bold text-white tabular-nums">{playerResult.lapTime}</span>
                              </div>
                              <div className="text-[11px] font-bold text-white truncate">{playerResult.driverName}</div>
                            </div>

                            <div className={`p-2 rounded-xl border ${!isPlayerFaster ? 'bg-[#1e1e2c] border-[#ff5f8f]' : 'bg-[#14141c] border-white/10'}`}>
                              <div className="text-[9px] font-mono text-[#ff5f8f] uppercase font-bold">Rival Direto</div>
                              <div className="flex items-baseline justify-between mt-0.5">
                                <span className="text-xl font-display font-black italic text-[#ff5f8f]">P{rivalPos}</span>
                                <span className="text-[11px] font-mono font-bold text-white tabular-nums">{rivalResult.lapTime}</span>
                              </div>
                              <div className="text-[11px] font-bold text-white truncate">{rivalResult.driverName}</div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* APPROVED STRATEGY SUMMARY BAR WITH TIRE WEAR PER LAP */}
                      {(() => {
                        const effLaps = getEffectiveRaceLaps(currentTrack, raceMode);
                        const rf = getTrackRainChance(currentTrack);
                        const qualWearEst = getEstimatedTireWearPerLap({
                          track: currentTrack,
                          totalLaps: effLaps,
                          category: driver?.category || 'f1',
                          compound: startingTire,
                          drivingStyle,
                          raceMode,
                          weather: rf.initialWeather,
                          chassiLevel: driver?.customTeam?.departments.chassi,
                        });
                        return (
                          <div className="bg-[#14141c] border border-white/5 rounded-xl px-2.5 py-1.5 flex items-center gap-2 text-[11px] font-mono">
                            <TireVector compound={startingTire} className="w-6 h-6 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[9px] text-[#8e8e9c] uppercase flex items-center gap-1.5 truncate">
                                <span>Estratégia</span>
                                <span className="text-[#e6ff55] font-bold">· {qualWearEst.formatted} (~{qualWearEst.estTotalLapsFromFresh}v)</span>
                              </div>
                              <div className="text-white font-bold truncate">
                                {isTeamCareerMode
                                  ? `#1: ${startingTire} (${drivingStyle}) · #2: ${startingTire2} (${drivingStyle2})`
                                  : `${startingTire} · 1º Box: ${nextPitTire} · ${drivingStyle.toUpperCase()}`}
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* RIGHT 7 COLS: TOP 3 DO GRID DE LARGADA */}
                    <div className="lg:col-span-7 bg-[#070709] border border-white/10 rounded-2xl p-2.5 flex flex-col justify-between gap-2 shadow-lg">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-display font-black italic uppercase text-[#e6ff55] flex items-center gap-1.5">
                          <Crown className="w-3.5 h-3.5" />
                          TOP 3 DA CLASSIFICAÇÃO (POLE)
                        </span>
                        <span className="text-[10px] font-mono text-[#8e8e9c]">
                          20 Carros no Grid
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        {qualifyingResults.slice(0, 3).map((q, idx) => {
                          const gapToPole = idx === 0 ? 'POLE' : `+${(q.rawTime - qualifyingResults[0].rawTime).toFixed(3)}s`;
                          const teamColor = getDriverTeamColor(q.teamId);
                          return (
                            <div
                              key={q.driverName}
                              className={`p-2 rounded-xl border flex flex-col justify-between gap-1 min-w-0 ${
                                q.isPlayer
                                  ? 'bg-[#1e1e2c] border-[#e6ff55] text-white'
                                  : 'bg-[#14141c] border-white/5 text-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                  idx === 0 ? 'bg-[#e6ff55] text-black' : idx === 1 ? 'bg-slate-300 text-black' : 'bg-amber-600 text-white'
                                }`}>
                                  P{idx + 1}
                                </span>
                                <span className="text-[9px] font-mono text-[#8e8e9c] truncate">{gapToPole}</span>
                              </div>
                              <div className="flex items-center gap-1 min-w-0">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: teamColor }} />
                                <span className="font-display font-black italic uppercase text-[10px] sm:text-xs truncate">
                                  {q.driverName} {q.isPlayer && (q.playerCarSlot ? `(#${q.playerCarSlot})` : '(VOCÊ)')}
                                </span>
                              </div>
                              <div className="text-[10px] sm:text-xs font-mono font-bold text-[#e6ff55] tabular-nums">{q.lapTime}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* FULL 20-CAR STARTING GRID */}
                  <div className="bg-[#070709] border border-white/10 rounded-2xl p-2.5 sm:p-3 flex flex-col gap-2 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-display font-black italic uppercase text-white">
                        GRID COMPLETO DE LARGADA (20 PILOTOS)
                      </span>
                      <span className="text-[10px] font-mono text-[#8e8e9c] shrink-0">
                        Tempos oficiais Q3
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px]">
                      {qualifyingResults.map((q, idx) => (
                        <div 
                          key={q.driverName}
                          className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-1.5 transition-all min-w-0 ${
                            q.isPlayer 
                              ? 'bg-[#1e1e2c] border-[#e6ff55] ring-1 ring-[#e6ff55]/40 text-white font-bold shadow-md' 
                              : 'bg-[#14141c] border-white/5 text-[#8e8e9c]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`w-5 font-bold tabular-nums shrink-0 ${idx < 3 ? 'text-[#e6ff55]' : 'text-[#8e8e9c]'}`}>P{idx + 1}</span>
                            <span className={`truncate ${q.isPlayer ? 'text-[#e6ff55]' : 'text-white'}`}>
                              {q.driverName} {q.playerCarSlot ? `(#${q.playerCarSlot})` : ''}
                            </span>
                          </div>
                          <span className="text-[#e6ff55] font-bold tabular-nums shrink-0 text-[10px]">{q.lapTime}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}

      {/* FULLSCREEN DESKTOP PIT WALL LIVE RACE VIEW */}
      {gameState === 'race' && driver && (
        <div className="fixed inset-0 z-50 h-screen max-h-screen w-screen bg-[#070709] flex flex-col justify-between p-2.5 sm:p-3.5 gap-2.5 overflow-hidden select-none">
          
          {/* START-LINE ANIMATION OVERLAY (ISOMETRIC ON-TRACK VIEW OR TOP-DOWN VERTICAL CARS LAUNCHING UPWARDS) */}
          <AnimatePresence>
            {startLineStage !== 'none' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={
                  startViewMode === 'isometric'
                    ? 'fixed inset-x-0 top-0 z-[70] pointer-events-none flex flex-col select-none'
                    : 'fixed inset-0 z-[70] h-screen max-h-screen bg-[#070709]/95 backdrop-blur-xl flex flex-col overflow-y-auto select-none custom-scrollbar'
                }
              >
                {/* STICKY HEADER + FIA 5-RED-LIGHTS GANTRY */}
                <div
                  className={`sticky top-0 z-40 pointer-events-auto ${
                    startViewMode === 'isometric'
                      ? 'bg-[#070709]/85 backdrop-blur-md border-b border-white/15 px-3 sm:px-6 py-2 shadow-2xl space-y-2'
                      : 'bg-[#070709]/95 backdrop-blur-xl border-b border-white/10 px-3 sm:px-6 py-2.5 shadow-2xl space-y-2.5 shrink-0'
                  }`}
                >
                  {/* TOP BAR: TRACK, START VIEW SWITCHER & SKIP BUTTON */}
                  <div className="flex flex-wrap items-center justify-between gap-2 max-w-5xl w-full mx-auto">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 bg-[#e6ff55]/20 text-[#e6ff55] rounded-xl border border-[#e6ff55]/30 shrink-0">
                        <Flag className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono text-[#e6ff55] font-bold uppercase tracking-widest truncate">
                          {startViewMode === 'isometric'
                            ? 'LARGADA NA PISTA // VISÃO ISOMÉTRICA 2.5D'
                            : 'PROCEDIMENTO DE LARGADA OFICIAL FIA // VISÃO POR CIMA'}
                        </div>
                        <h3 className="text-base sm:text-xl font-display font-black italic uppercase text-white leading-none truncate">
                          {currentTrack.name}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
                      {/* LIVE TOGGLE BETWEEN ISOMETRIC TRACK START AND TOP-DOWN VERTICAL START */}
                      <div className="flex items-center bg-[#14141c] p-1 rounded-xl border border-white/15">
                        <button
                          type="button"
                          onClick={() => {
                            setStartViewMode('isometric');
                            setRaceViewLayout('isometric');
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-display font-black italic uppercase transition-all cursor-pointer flex items-center gap-1 ${
                            startViewMode === 'isometric'
                              ? 'bg-[#e6ff55] text-black shadow-sm'
                              : 'text-[#8e8e9c] hover:text-white'
                          }`}
                          title="Ver largada diretamente na pista com visão isométrica 2.5D"
                        >
                          <span>🏎️ Visão Isométrica</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStartViewMode('vertical')}
                          className={`px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-display font-black italic uppercase transition-all cursor-pointer flex items-center gap-1 ${
                            startViewMode === 'vertical'
                              ? 'bg-[#e6ff55] text-black shadow-sm'
                              : 'text-[#8e8e9c] hover:text-white'
                          }`}
                          title="Ver largada por cima com os 20 corredores subindo na reta"
                        >
                          <span>⬆️ Visão por Cima</span>
                        </button>
                      </div>

                      <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14141c] border border-white/10 text-[11px] font-mono text-[#8e8e9c]">
                        <span>Grid:</span>
                        <strong className="text-[#e6ff55]">P{playerRaceCar?.pos || '-'}</strong>
                        <span>·</span>
                        <span>{startingTire}</span>
                      </span>

                      <button
                        type="button"
                        onClick={toggleQuickSound}
                        className={`min-h-[38px] px-2.5 py-1.5 font-mono text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                          gameSettings.soundEnabled
                            ? 'bg-[#191924] hover:bg-[#252535] text-[#e6ff55] border-[#e6ff55]/40'
                            : 'bg-[#14141c] hover:bg-[#1e1e2a] text-[#8e8e9c] border-white/10'
                        }`}
                        title={gameSettings.soundEnabled ? 'Desativar som da largada' : 'Ativar som do motor e semáforo'}
                      >
                        {gameSettings.soundEnabled ? (
                          <>
                            <Volume2 className="w-4 h-4 text-[#e6ff55]" />
                            <span className="hidden sm:inline">Som ON</span>
                          </>
                        ) : (
                          <>
                            <VolumeX className="w-4 h-4 text-[#8e8e9c]" />
                            <span className="hidden sm:inline">Som OFF</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => skipStartLineAnimation(racePositions, currentTrack)}
                        className="min-h-[38px] px-3 py-1.5 bg-[#191924] hover:bg-[#252535] text-white font-mono text-xs font-bold rounded-xl border border-white/15 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 shadow-md"
                      >
                        <span>Pular</span>
                        <FastForward className="w-4 h-4 text-[#e6ff55]" />
                      </button>
                    </div>
                  </div>

                  {/* CENTER GANTRY: F1 5-RED-LIGHTS BAR + ACTION BUTTON INSIDE GANTRY */}
                  <div className="max-w-3xl mx-auto w-full">
                    <div className="bg-[#14141c]/95 border-2 border-white/15 rounded-2xl p-2.5 sm:p-3 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-2.5 relative overflow-hidden">
                      <div className="flex flex-col items-center sm:items-start gap-1">
                        <div className="text-[10px] font-mono uppercase text-[#8e8e9c] tracking-widest flex items-center gap-2">
                          <span>SEMÁFORO DE LARGADA // FIA GANTRY</span>
                          {gameSettings.soundEnabled && (
                            <span className="text-[#e6ff55] font-bold">
                              {startLineStage === 'lights_out'
                                ? '· 🔊 ACELERAÇÃO MÁXIMA (12.800 RPM)'
                                : startLineStage === 'lights_count'
                                ? `· 🔊 GIRO SUBINDO (${4500 + redLightsCount * 1450} RPM)`
                                : '· 🔊 MOTOR EM MARCHA LENTA'}
                            </span>
                          )}
                        </div>
                        {/* 5 LED LIGHT PAIRS */}
                        <div className="flex items-center gap-2.5 sm:gap-3.5">
                          {[1, 2, 3, 4, 5].map((lightNum) => {
                            const isLit = startLineStage === 'lights_count' && lightNum <= redLightsCount;
                            const isLightsOut = startLineStage === 'lights_out';

                            return (
                              <div
                                key={lightNum}
                                className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                                  isLightsOut
                                    ? 'bg-emerald-500 border-emerald-400 shadow-[0_0_25px_#10b981] scale-105'
                                    : isLit
                                    ? 'bg-[#ff003b] border-[#ff4d6d] shadow-[0_0_28px_#ff003b] scale-105'
                                    : 'bg-[#070709] border-white/10'
                                }`}
                              >
                                <div
                                  className={`w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rounded-full ${
                                    isLightsOut ? 'bg-emerald-200' : isLit ? 'bg-red-200' : 'bg-white/5'
                                  }`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col items-center sm:items-end justify-center w-full sm:w-auto">
                        {startLineStage === 'grid_intro' && (
                          <button
                            type="button"
                            onClick={() => startLightsCountdown(racePositions, currentTrack)}
                            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase text-xs sm:text-sm rounded-2xl shadow-xl shadow-[#e6ff55]/30 cursor-pointer tracking-wider flex items-center justify-center gap-2"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>ACENDER LUZES E LARGAR 🚥</span>
                          </button>
                        )}
                        {startLineStage === 'lights_count' && (
                          <span className="text-xs sm:text-sm font-mono text-[#ff5f8f] uppercase tracking-wider font-bold animate-pulse py-1.5">
                            ATENÇÃO: LUZES ACENDENDO ({redLightsCount}/5)...
                          </span>
                        )}
                        {startLineStage === 'lights_out' && (
                          <span className="text-sm sm:text-lg font-display font-black italic uppercase text-[#e6ff55] tracking-widest py-1.5">
                            🟢 LUZES APAGADAS! LARGADA!
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* SCROLLABLE VERTICAL ASPHALT STRAIGHT & 2x2 STAGGERED STARTING GRID (ONLY WHEN startViewMode === 'vertical') */}
                {startViewMode === 'vertical' && (
                <div className="max-w-3xl w-full mx-auto px-2 sm:px-6 pt-3 pb-16 flex-1">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#8e8e9c] mb-2 px-1">
                    <span className="uppercase font-bold text-white flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-[#ff5f8f]" />
                      RETA DE LARGADA // ROLE PARA VER OS 20 CARROS NO GRID
                    </span>
                    <span className="text-[#e6ff55] font-bold">↑ Sentido da Largada</span>
                  </div>

                  {/* VERTICAL TRACK SURFACE */}
                  <div className="relative bg-[#111218] border-x-4 border-white/10 rounded-3xl overflow-hidden shadow-[0_20px_70px_rgba(0,0,0,0.85)] py-8 px-6 sm:px-14">
                    {/* LEFT RED/WHITE CURB (ZEBRA FIXA NA PISTA) */}
                    <div
                      className="absolute top-0 bottom-0 left-0 w-3 sm:w-4 pointer-events-none opacity-85"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(to bottom, #ef4444 0px, #ef4444 24px, #f8fafc 24px, #f8fafc 48px)'
                      }}
                    />

                    {/* RIGHT RED/WHITE CURB (ZEBRA FIXA NA PISTA) */}
                    <div
                      className="absolute top-0 bottom-0 right-0 w-3 sm:w-4 pointer-events-none opacity-85"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(to bottom, #ef4444 0px, #ef4444 24px, #f8fafc 24px, #f8fafc 48px)'
                      }}
                    />

                    {/* VERTICAL CENTER DASHED TRACK LINE */}
                    <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-white/15 pointer-events-none" />

                    {/* CHECKERED START LINE AT THE TOP OF THE ASPHALT */}
                    <div className="relative z-10 mb-8">
                      <div
                        className="w-full h-5 rounded-md border border-white/25 shadow-md"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(90deg, #ffffff 0px, #ffffff 16px, #09090d 16px, #09090d 32px)'
                        }}
                      />
                      <div className="text-center text-[10px] font-mono uppercase tracking-[0.3em] text-white/60 mt-1 font-bold">
                        LINHA DE LARGADA // START LINE
                      </div>
                    </div>

                    {/* 2-COLUMN STAGGERED VERTICAL GRID (STATIONARY SLOTS, ONLY CARS ACCELERATE SMOOTHLY UPWARDS) */}
                    <div className="relative z-20 grid grid-cols-2 gap-x-6 sm:gap-x-12 gap-y-5 overflow-visible">
                      {racePositions.map((car, idx) => {
                        const gridPos = idx + 1;
                        const isPlayer = car.isPlayer;
                        const isRightColumn = idx % 2 === 1;
                        const teamColor = getDriverTeamColor(car.teamId);
                        // Instant, crisp launch reaction delay for each car when lights go out
                        const launchDistance = -880 - (20 - idx) * 18;
                        const launchDelay = idx * 0.008;
                        const lateralLineWeave = isRightColumn ? -4 : 4;

                        return (
                          <div
                            key={car.driverName}
                            className={`flex flex-col items-center overflow-visible ${isRightColumn ? 'mt-8 sm:mt-12' : ''}`}
                          >
                            {/* FIA PAINTED STARTING BOX TOP LINE (STATIONARY ON ASPHALT) */}
                            <div
                              className={`w-full max-w-[190px] h-3 border-t-4 border-x-2 rounded-t-sm mb-1 transition-colors ${
                                isPlayer
                                  ? 'border-[#e6ff55] shadow-[0_-4px_15px_rgba(230,255,85,0.45)]'
                                  : gridPos === 1
                                  ? 'border-amber-400/80'
                                  : 'border-white/35'
                              }`}
                            />

                            {/* STATIONARY GRID SLOT HUD (STAYS ON ASPHALT WHILE ONLY THE CAR LAUNCHES UPWARDS) */}
                            <div
                              className={`w-full max-w-[190px] rounded-2xl p-2.5 border flex flex-col items-center gap-2 relative overflow-visible transition-colors ${
                                isPlayer
                                  ? 'bg-[#1a1c28]/85 border-[#e6ff55]/70 ring-1 ring-[#e6ff55]/30 shadow-[0_0_24px_rgba(230,255,85,0.18)]'
                                  : 'bg-[#090a0f]/80 border-white/10'
                              }`}
                            >
                              {/* POSITION & TIRE TOP TAGS (STATIONARY) */}
                              <div className="w-full flex items-center justify-between gap-1 relative z-10">
                                <span
                                  className={`px-2 py-0.5 rounded-md font-display font-black italic text-xs ${
                                    gridPos === 1
                                      ? 'bg-amber-400 text-black font-bold'
                                      : gridPos <= 3
                                      ? 'bg-[#38bdf8] text-black font-bold'
                                      : isPlayer
                                      ? 'bg-[#e6ff55] text-black font-bold'
                                      : 'bg-[#191924] text-white border border-white/10'
                                  }`}
                                >
                                  P{gridPos}
                                </span>

                                {isPlayer && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#e6ff55] text-black font-display font-black italic uppercase">
                                    {car.playerCarSlot ? `CARRO #${car.playerCarSlot}` : 'VOCÊ'}
                                  </span>
                                )}

                                <div className="flex items-center gap-1">
                                  <TireVector compound={car.tireCompound} className="w-5 h-5" showLabelBadge={false} />
                                  <span
                                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full border ${getTireBadgeStyle(
                                      car.tireCompound
                                    )}`}
                                  >
                                    {getTireShortCode(car.tireCompound)}
                                  </span>
                                </div>
                              </div>

                              {/* TIRE MARKS LEFT IN THE SLOT + ANIMATED CAR LAUNCHING SMOOTHLY UPWARDS */}
                              <div className="relative h-28 sm:h-32 w-full flex items-center justify-center overflow-visible my-1">
                                {/* Subtle painted slot number watermark on asphalt when car leaves */}
                                <span className="text-2xl font-display font-black italic text-white/10 select-none pointer-events-none">
                                  P{gridPos}
                                </span>

                                {/* ONLY THE CAR + EXHAUST TRAIL ACCELERATES UPWARDS */}
                                <motion.div
                                  initial={{ y: 14, opacity: 0 }}
                                  animate={
                                    startLineStage === 'lights_out'
                                      ? {
                                          y: [0, -14, -75, -240, -540, launchDistance],
                                          x: [0, lateralLineWeave * 0.4, lateralLineWeave, lateralLineWeave * 0.5, 0, 0],
                                          scale: [1, 1.02, 1.04, 1.03, 1.01, 1],
                                          opacity: 1
                                        }
                                      : startLineStage === 'lights_count'
                                      ? {
                                          y: [0, -1.2, 0],
                                          x: [0, 0.5, -0.5, 0],
                                          scale: 1,
                                          opacity: 1
                                        }
                                      : {
                                          y: 0,
                                          x: 0,
                                          scale: 1,
                                          opacity: 1
                                        }
                                  }
                                  transition={
                                    startLineStage === 'lights_out'
                                      ? {
                                          duration: 1.0,
                                          delay: launchDelay,
                                          ease: [0.22, 0.04, 0.14, 1],
                                          times: [0, 0.1, 0.25, 0.5, 0.78, 1]
                                        }
                                      : startLineStage === 'lights_count'
                                      ? {
                                          duration: 0.16,
                                          repeat: Infinity,
                                          ease: 'linear'
                                        }
                                      : {
                                          duration: 0.4,
                                          delay: idx * 0.018,
                                          ease: 'easeOut'
                                        }
                                  }
                                  className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none overflow-visible"
                                >
                                  <div
                                    className={`w-28 sm:w-32 h-14 sm:h-16 flex items-center justify-center shrink-0 ${
                                      driver.category === 'kart' ? '-rotate-90' : 'rotate-90'
                                    }`}
                                  >
                                    <CategoryCarVector
                                      category={driver.category}
                                      teamColor={teamColor}
                                      secondaryColor={isPlayer ? (car.helmetSecondaryColor || driver.helmetSecondaryColor || '#ffffff') : '#ffffff'}
                                      helmetColor={isPlayer ? (car.helmetColor || driver.helmetColor) : '#facc15'}
                                      helmetSecondaryColor={isPlayer ? (car.helmetSecondaryColor || driver.helmetSecondaryColor || '#1e3a8a') : '#1e3a8a'}
                                      className="w-full h-full object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
                                    />
                                  </div>

                                  {/* TIRE SMOKE / LAUNCH FLAME TRAIL FOLLOWING THE CAR */}
                                  {startLineStage === 'lights_out' && (
                                    <motion.div
                                      initial={{ opacity: 0, scaleY: 0.5 }}
                                      animate={{ opacity: [0.85, 0.35, 0], scaleY: [1, 2.4, 3], y: [10, 32, 48] }}
                                      transition={{ duration: 0.65, repeat: Infinity }}
                                      className="absolute -bottom-5 w-7 h-12 rounded-full bg-gradient-to-b from-[#e6ff55]/60 via-orange-500/35 to-transparent blur-md pointer-events-none"
                                    />
                                  )}
                                </motion.div>
                              </div>

                              {/* DRIVER NAME & HELMET FOOTER (STATIONARY ON GRID BOX) */}
                              <div className="w-full border-t border-white/10 pt-1.5 relative z-10 flex items-center justify-center gap-1.5">
                                <HelmetVector
                                  primaryColor={isPlayer ? (car.helmetColor || driver.helmetColor) : teamColor}
                                  secondaryColor={isPlayer ? (car.helmetSecondaryColor || driver.helmetSecondaryColor || '#1e3a8a') : '#ffffff'}
                                  className="w-5 h-5 shrink-0 object-contain"
                                />
                                <div className="min-w-0 text-left">
                                  <div
                                    className={`text-xs font-display font-black italic uppercase truncate leading-tight ${
                                      isPlayer ? 'text-[#e6ff55]' : 'text-white'
                                    }`}
                                  >
                                    {car.driverName}
                                  </div>
                                  <div className="text-[9px] font-mono text-[#8e8e9c] truncate leading-tight">
                                    Pneu {car.tireCompound}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {raceViewLayout === 'isometric' && playerRaceCar ? (
            <FullscreenIsometricRace
              currentTrack={currentTrack}
              currentRaceIndex={currentRaceIndex}
              currentSeason={currentSeason}
              raceMode={raceMode}
              isRacing={isRacing}
              playerRaceCar={playerRaceCar}
              racePositions={displayRacePositions}
              rawRacePositions={racePositions}
              onLiveTrackStandings={handleLiveTrackStandings}
              teams={getActiveCategoryTeams(driver.category, driver)}
              currentLap={currentLap}
              totalLaps={getEffectiveRaceLaps(currentTrack, raceMode)}
              initialLapProgress={lapProgressRef.current}
              lapProgressListenerRef={lapProgressListenerRef}
              liveWeather={liveWeather}
              trackFlagState={trackFlagState}
              scLapsRemaining={scLapsRemaining}
              driverHelmetColor={playerRaceCar.helmetColor || driver.helmetColor}
              driverHelmetSecondaryColor={playerRaceCar.helmetSecondaryColor || driver.helmetSecondaryColor}
              category={driver.category}
              drivingStyle={isTeamCareerMode && activeControlledCarSlot === 2 ? drivingStyle2 : drivingStyle}
              onSetDrivingStyle={handleSetActiveDrivingStyle}
              nextPitTire={isTeamCareerMode && activeControlledCarSlot === 2 ? nextPitTire2 : nextPitTire}
              onSelectNextPitTire={handleSelectNextPitTire}
              autoPitMode={autoPitMode}
              onSetAutoPitMode={setAutoPitMode}
              forcePitNextLap={isTeamCareerMode && activeControlledCarSlot === 2 ? forcePitNextLap2 : forcePitNextLap}
              onTriggerManualPitNow={triggerManualPitNow}
              tireTempC={isTeamCareerMode && activeControlledCarSlot === 2 ? tireTempC2 : tireTempC}
              ersBattery={isTeamCareerMode && activeControlledCarSlot === 2 ? ersBattery2 : ersBattery}
              ersBoostArmed={isTeamCareerMode && activeControlledCarSlot === 2 ? ersBoostArmed2 : ersBoostArmed}
              ersBoostActiveThisLap={isTeamCareerMode && activeControlledCarSlot === 2 ? ersBoostActiveThisLap2 : ersBoostActiveThisLap}
              ersAutoMode={ersAutoMode}
              onToggleErsBoost={handleToggleErsBoost}
              onToggleErsAuto={handleToggleErsAuto}
              simSpeed={simSpeed}
              onSetSimSpeed={setSimSpeed}
              onSwitchToClassicView={() => setRaceViewLayout('classic')}
              teamRadioBanner={teamRadioBanner}
              onDismissTeamRadio={() => setTeamRadioBanner(null)}
              startLineStage={startLineStage}
              redLightsCount={redLightsCount}
              isTeamCareerMode={isTeamCareerMode}
              teamCar1={teamCar1}
              teamCar2={teamCar2}
              activeControlledCarSlot={activeControlledCarSlot}
              onSelectControlledCarSlot={setActiveControlledCarSlot}
              car1ForcePit={forcePitNextLap}
              car2ForcePit={forcePitNextLap2}
              chassiLevel={driver.customTeam?.departments.chassi}
            />
          ) : (
            <>
          {/* 1. RACE HEADER BAR + 2-PAGE VIEW SWITCHER (PÁGINA 1: COMANDOS & PISTA | PÁGINA 2: CLASSIFICAÇÃO AO VIVO) */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#14141c] border border-white/10 rounded-2xl px-3.5 py-2 shrink-0 shadow-xl relative z-20">
            <div className="min-w-0 flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
              <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#e6ff55] text-black font-display font-black italic uppercase shrink-0">
                PIT WALL AO VIVO
              </span>
              <span className="text-base sm:text-xl font-display font-black italic uppercase text-[#e6ff55] truncate">
                {currentTrack.name}
              </span>
              {(() => {
                const wb = getWeatherBadge(liveWeather);
                const tod = getTimeOfDayMeta(currentTrack.timeOfDay);
                const liveForecast = buildRaceWeatherForecast(currentTrack, currentRaceIndex, currentSeason, raceMode);
                const currentLapData = liveForecast.laps[Math.max(0, (currentLap || 1) - 1)];
                const currentLapMm = currentLapData?.rainMm ?? liveForecast.initialRainMm;
                return (
                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <span className={`text-xs px-2.5 py-0.5 rounded-full border font-mono font-bold flex items-center gap-1 shrink-0 ${tod.badgeClass}`}>
                      <span>{tod.icon}</span>
                      <span>{tod.label}{tod.id === 'noite' ? ' · Iluminada' : ''}</span>
                    </span>
                    <span className={`text-xs px-2.5 py-0.5 rounded-full border font-mono font-bold flex items-center gap-1.5 shrink-0 ${wb.badgeClass}`}>
                      <span>{wb.icon}</span>
                      <span>{wb.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentLapMm.toFixed(1)} mm</span>
                      <span aria-hidden="true">·</span>
                      <span>Chance de Chuva: {liveForecast.baseRainChance}%</span>
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* 2-MODE TOGGLE BAR (1: COMANDOS & PISTA | 2: CLASSIFICAÇÃO AO VIVO | TELA CHEIA ISOMÉTRICA) */}
            <div className="flex items-center gap-1 bg-[#070709] p-1 rounded-xl border border-white/10 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setRaceViewLayout('isometric')}
                className="flex-1 sm:flex-initial min-h-[34px] py-1 px-3 rounded-lg text-[11px] font-display font-black italic uppercase cursor-pointer transition-all flex items-center justify-center gap-1.5 bg-amber-400 text-black shadow-md hover:brightness-110"
              >
                <Video className="w-3.5 h-3.5 shrink-0" />
                <span>Tela Cheia 2.5D</span>
              </button>
              <button
                type="button"
                onClick={() => setRaceLeftTab('comandos')}
                className={`flex-1 sm:flex-initial min-h-[34px] py-1 px-3 rounded-lg text-[11px] font-display font-black italic uppercase cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                  raceLeftTab === 'comandos'
                    ? 'bg-[#e6ff55] text-black shadow-md'
                    : 'text-[#8e8e9c] hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>1. GPS & Comandos de Box</span>
              </button>
              <button
                type="button"
                onClick={() => setRaceLeftTab('radio')}
                className={`flex-1 sm:flex-initial min-h-[34px] py-1 px-3 rounded-lg text-[11px] font-display font-black italic uppercase cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                  raceLeftTab === 'radio'
                    ? 'bg-[#e6ff55] text-black shadow-md'
                    : 'text-[#8e8e9c] hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span>2. Classificação (20)</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 font-mono w-full lg:w-auto min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <div
                  className="flex items-center gap-0.5 bg-[#070709] p-1 rounded-xl border border-white/15 shadow-md shrink-0"
                  title="Velocidade da Corrida (1x = Normal ~15s/volta, 2x = Rápida ~7.5s/volta, 3x = Ultra ~5s/volta)"
                >
                  <FastForward className="w-3.5 h-3.5 text-[#e6ff55] ml-1 mr-0.5 shrink-0" />
                  {([1, 2, 3] as const).map(spd => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setSimSpeed(spd)}
                      className={`min-h-[26px] px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold cursor-pointer transition-all ${
                        simSpeed === spd
                          ? 'bg-[#e6ff55] text-black shadow-sm'
                          : 'text-[#8e8e9c] hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="text-right">
                  <div className="text-[8px] text-[#8e8e9c] uppercase leading-none font-mono">Posição</div>
                  <div className="text-sm sm:text-lg font-display font-black italic text-white tabular-nums leading-tight">
                    {playerRaceCar ? (playerRaceCar.dnf ? 'OUT' : `P${playerRaceCar.pos}`) : '-'}
                  </div>
                </div>
                <div className="w-px h-5 bg-white/10"></div>
                <div className="text-right">
                  <div className="text-[8px] text-[#8e8e9c] uppercase leading-none font-mono">Voltas (P1)</div>
                  <div className="text-sm sm:text-lg font-display font-black italic text-[#e6ff55] tabular-nums leading-tight">
                    {currentLap}/{getEffectiveRaceLaps(currentTrack, raceMode)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. PIT WALL WORKSPACE (COMANDOS & PISTA | CLASSIFICAÇÃO AO VIVO) */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {raceLeftTab !== 'radio' && playerRaceCar ? (
              /* PÁGINA 1: GPS DO CIRCUITO GRANDE (20 PILOTOS) & CONTROLES DE PNEUS E BOX */
              <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-3 overflow-y-auto custom-scrollbar pr-0.5">
                {/* LEFT 6 COLUMNS: GPS DO CIRCUITO GRANDE & TELEMETRIA ENXUTA */}
                <div className="w-full shrink-0 lg:shrink lg:col-span-6 lg:h-full lg:min-h-0 bg-[#14141c] border border-white/10 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 shadow-lg lg:overflow-y-auto custom-scrollbar">
                  <LiveRaceTrackPanel
                    trackId={currentTrack.id}
                    trackName={currentTrack.name}
                    svgPath={currentTrack.svgPath}
                    accentColor={currentTeam.color}
                    isRacing={isRacing}
                    playerRaceCar={playerRaceCar}
                    racePositions={racePositions}
                    onLiveTrackStandings={handleLiveTrackStandings}
                    teams={getActiveCategoryTeams(driver.category, driver)}
                    currentLap={currentLap}
                    totalLaps={getEffectiveRaceLaps(currentTrack, raceMode)}
                    initialLapProgress={lapProgressRef.current}
                    lapProgressListenerRef={lapProgressListenerRef}
                    liveWeather={liveWeather}
                    timeOfDay={currentTrack.timeOfDay || 'tarde'}
                    trackFlagState={trackFlagState}
                    driverHelmetColor={playerRaceCar.helmetColor || driver.helmetColor}
                    driverHelmetSecondaryColor={playerRaceCar.helmetSecondaryColor || driver.helmetSecondaryColor}
                    ersBoostActiveThisLap={isTeamCareerMode && activeControlledCarSlot === 2 ? ersBoostActiveThisLap2 : ersBoostActiveThisLap}
                    category={driver.category}
                  />

                  {/* BANDEIRA AMARELA / SAFETY CAR BANNER (MODO PROFISSIONAL) */}
                  {raceMode === 'profissional' && trackFlagState !== 'green' && (
                    <div
                      className={`px-3.5 py-2.5 rounded-2xl border-2 font-mono flex items-center justify-between gap-2 shrink-0 animate-pulse shadow-lg ${
                        trackFlagState === 'sc'
                          ? 'bg-amber-400 text-black border-white shadow-amber-400/30'
                          : 'bg-amber-500/20 text-amber-200 border-amber-400'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-md bg-black text-amber-400 font-display font-black italic uppercase text-xs shrink-0">
                          {trackFlagState === 'sc' ? '🚨 SAFETY CAR NA PISTA' : '⚠️ BANDEIRA AMARELA'}
                        </span>
                        <span className="text-xs font-bold truncate">
                          {trackFlagState === 'sc'
                            ? 'Pelotão agrupado (0.25s) · Ultrapassagens proibidas · Janela de Box -50% tempo!'
                            : 'Setor em atenção · Desgaste reduzido · Janela de Box -50% tempo!'}
                        </span>
                      </div>
                      <span className="text-[11px] font-display font-black italic uppercase px-2 py-0.5 rounded bg-black/20 shrink-0">
                        {scLapsRemaining}V RESTANTE{scLapsRemaining > 1 ? 'S' : ''}
                      </span>
                    </div>
                  )}

                  {/* RÁDIO DA EQUIPE AO VIVO (TEAM RADIO BANNER COMPACTO) */}
                  {teamRadioBanner && (
                    <div
                      className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono flex items-center justify-between gap-1.5 shrink-0 ${
                        teamRadioBanner.variant === 'sc'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : teamRadioBanner.variant === 'warning'
                          ? 'bg-[#ff5f8f]/20 border-[#ff5f8f]/60 text-rose-200'
                          : teamRadioBanner.variant === 'box'
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                          : 'bg-[#38bdf8]/15 border-[#38bdf8]/50 text-sky-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-display font-black italic uppercase text-[9px] px-1.5 py-0.5 rounded bg-black/50 text-[#e6ff55] shrink-0">
                          📻 RÁDIO
                        </span>
                        <span className="truncate font-semibold">{teamRadioBanner.text}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTeamRadioBanner(null)}
                        className="text-[9px] opacity-75 hover:opacity-100 px-1 py-0.5 rounded bg-black/30 cursor-pointer shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* LIVE TELEMETRY INCIDENT / OVERTAKE BANNER */}
                  {raceEventsLog[0] && (
                    <div className={`px-3 py-2 rounded-xl border text-xs font-mono flex items-center gap-2 shrink-0 ${
                      raceEventsLog[0].type === 'incident'
                        ? 'bg-[#ff5f8f]/15 border-[#ff5f8f]/40 text-rose-200'
                        : raceEventsLog[0].type === 'weather'
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-sky-200'
                        : raceEventsLog[0].type === 'overtake'
                        ? 'bg-[#e6ff55]/15 border-[#e6ff55]/40 text-[#e6ff55]'
                        : 'bg-[#070709] border-white/10 text-slate-300'
                    }`}>
                      <span className="font-bold shrink-0 uppercase text-[10px] px-1.5 py-0.5 rounded bg-black/40">
                        V.{raceEventsLog[0].lap}
                      </span>
                      <span className="truncate font-semibold">{raceEventsLog[0].description}</span>
                    </div>
                  )}

                  {/* LIVE RACE RADAR DE CHUVA - PRÓXIMAS 5 VOLTAS COM VOLUME (MM) */}
                  <WeatherRadar
                    track={currentTrack}
                    raceIndex={currentRaceIndex}
                    season={currentSeason}
                    raceMode={raceMode}
                    currentLap={currentLap}
                    nextPitTire={isTeamCareerMode && activeControlledCarSlot === 2 ? nextPitTire2 : nextPitTire}
                    onSelectNextPitTire={handleSelectNextPitTire}
                    variant="compact"
                  />
                </div>

                {/* RIGHT 6 COLUMNS: CENTRAL DE ESTRATÉGIA, TROCA DE PNEU AO VIVO, RITMO & CHAMADA DE BOX */}
                <div className="w-full shrink-0 lg:shrink lg:col-span-6 lg:h-full lg:min-h-0 bg-[#14141c] border border-white/10 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 shadow-lg lg:overflow-y-auto custom-scrollbar">
                  <div className="flex items-center justify-between border-b border-white/5 pb-1.5 shrink-0">
                    <span className="text-xs sm:text-sm font-display font-black italic uppercase text-white flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-[#e6ff55]" />
                      ESTRATEGISTA DE PIT WALL & TROCA DE PNEUS
                    </span>
                    <span className="text-xs font-mono text-[#8e8e9c]">
                      {isTeamCareerMode
                        ? 'Modo Equipe (2 Carros)'
                        : 'Modo Profissional (ERS + Safety Car + Temp.)'} · V.{currentLap}/{getEffectiveRaceLaps(currentTrack, raceMode)}
                    </span>
                  </div>

                  {isTeamCareerMode && (teamCar1 || teamCar2) && (
                    <div className="bg-[#070709] border border-[#38bdf8]/40 rounded-xl p-2 flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
                      <span className="text-[10px] font-mono font-bold uppercase text-[#38bdf8] px-1">
                        🏎️ COMANDO SEPARADO:
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 w-full sm:w-auto">
                        {[
                          { slot: 1 as const, car: teamCar1, forcePit: forcePitNextLap },
                          { slot: 2 as const, car: teamCar2, forcePit: forcePitNextLap2 },
                        ].map(({ slot, car, forcePit }) => {
                          if (!car) return null;
                          const isSel = activeControlledCarSlot === slot;
                          return (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => setActiveControlledCarSlot(slot)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-display font-black italic uppercase cursor-pointer border transition-all flex items-center justify-between gap-2 ${
                                isSel
                                  ? slot === 1
                                    ? 'bg-[#e6ff55] text-black border-[#e6ff55] shadow-md'
                                    : 'bg-[#38bdf8] text-black border-[#38bdf8] shadow-md'
                                  : 'bg-[#14141c] text-[#8e8e9c] border-white/10 hover:text-white'
                              }`}
                            >
                              <span>#{slot} {car.driverName.split(' ')[0]}</span>
                              <span className="text-[10px] font-mono not-italic font-bold">
                                {car.dnf ? 'OUT' : `P${car.pos} · ${car.tireHealth}%`}
                                {forcePit ? ' · BOX' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Current Tire Health Bar with Tire Illustration */}
                  {(() => {
                    const catRules = CATEGORY_RULES[driver.category];
                    const activeDriveStyle = isTeamCareerMode && activeControlledCarSlot === 2 ? drivingStyle2 : drivingStyle;
                    const activeNextPit = isTeamCareerMode && activeControlledCarSlot === 2 ? nextPitTire2 : nextPitTire;
                    const activeForcePit = isTeamCareerMode && activeControlledCarSlot === 2 ? forcePitNextLap2 : forcePitNextLap;
                    const activeTempC = isTeamCareerMode && activeControlledCarSlot === 2 ? tireTempC2 : tireTempC;
                    const activeErsBat = isTeamCareerMode && activeControlledCarSlot === 2 ? ersBattery2 : ersBattery;
                    const activeErsArm = isTeamCareerMode && activeControlledCarSlot === 2 ? ersBoostArmed2 : ersBoostArmed;
                    const activeErsAct = isTeamCareerMode && activeControlledCarSlot === 2 ? ersBoostActiveThisLap2 : ersBoostActiveThisLap;
                    const chassiLvl = driver.customTeam?.departments.chassi;

                    const isScDiscount =
                      catRules.hasSafetyCar && raceMode === 'profissional' && trackFlagState !== 'green';
                    const allowedLiveTires = ([
                      {
                        id: 'Macio' as TireCompound,
                        label: getCategoryTireLabel('Macio', driver.category),
                        stripe: '0.0 mm',
                        code: getCategoryTireShortCode('Macio', driver.category),
                        style: 'border-red-500/50 text-red-400',
                      },
                      {
                        id: 'Médio' as TireCompound,
                        label: getCategoryTireLabel('Médio', driver.category),
                        stripe: '0.0 mm',
                        code: getCategoryTireShortCode('Médio', driver.category),
                        style: 'border-[#e6ff55]/50 text-[#e6ff55]',
                      },
                      {
                        id: 'Duro' as TireCompound,
                        label: getCategoryTireLabel('Duro', driver.category),
                        stripe: '0.0 mm',
                        code: getCategoryTireShortCode('Duro', driver.category),
                        style: 'border-slate-300/50 text-white',
                      },
                      {
                        id: 'Chuva Leve' as TireCompound,
                        label: getCategoryTireLabel('Chuva Leve', driver.category),
                        stripe:
                          driver.category === 'kart' || driver.category === 'f3'
                            ? '≥ 0.5 mm'
                            : '0.5–3.9 mm',
                        code: getCategoryTireShortCode('Chuva Leve', driver.category),
                        style: 'border-emerald-400/50 text-emerald-300',
                      },
                      {
                        id: 'Chuva Pesada' as TireCompound,
                        label: getCategoryTireLabel('Chuva Pesada', driver.category),
                        stripe: '≥ 4.0 mm',
                        code: getCategoryTireShortCode('Chuva Pesada', driver.category),
                        style: 'border-blue-400/50 text-blue-300',
                      },
                    ] as const).filter(t => catRules.allowedCompounds.includes(t.id));

                    const tireGridCols =
                      allowedLiveTires.length === 2
                        ? 'grid-cols-2'
                        : allowedLiveTires.length === 3
                        ? 'grid-cols-3'
                        : 'grid-cols-5';

                    const effRaceLaps = getEffectiveRaceLaps(currentTrack, raceMode);
                    const liveCurrentWearEst = getEstimatedTireWearPerLap({
                      track: currentTrack,
                      totalLaps: effRaceLaps,
                      category: driver.category,
                      compound: playerRaceCar.tireCompound,
                      drivingStyle: activeDriveStyle,
                      raceMode,
                      weather: liveWeather,
                      trackFlagState,
                      ersBoostActive: activeErsAct || activeErsArm,
                      tireTempC: activeTempC,
                      currentTireHealth: playerRaceCar.tireHealth,
                      chassiLevel: chassiLvl,
                    });
                    const liveNextPitWearEst = getEstimatedTireWearPerLap({
                      track: currentTrack,
                      totalLaps: effRaceLaps,
                      category: driver.category,
                      compound: activeNextPit,
                      drivingStyle: activeDriveStyle,
                      raceMode,
                      weather: liveWeather,
                      chassiLevel: chassiLvl,
                    });

                    return (
                      <>
                        <div className="bg-[#070709] p-3 rounded-2xl border border-white/5 flex items-center gap-3">
                          <TireVector compound={playerRaceCar.tireCompound} className="w-12 h-12 shrink-0" />
                          <div className="flex-1 space-y-1.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-mono gap-1.5">
                              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${getTireBadgeStyle(playerRaceCar.tireCompound)}`}>
                                  Pneu Atual: {getCategoryTireLabel(playerRaceCar.tireCompound, driver.category)} ({getTireStripeLabel(playerRaceCar.tireCompound)})
                                </span>
                                <span
                                  className="text-[10px] px-2 py-0.5 rounded-full font-bold border bg-amber-400/15 text-amber-300 border-amber-400/40 tabular-nums"
                                  title="Desgaste de pneu por volta com as configurações atuais (composto, ritmo, clima e pista)"
                                >
                                  Desgaste: {liveCurrentWearEst.formatted}
                                  {catRules.hasPitStops ? ` (~${liveCurrentWearEst.estRemainingLaps}v até box)` : ''}
                                </span>
                                {catRules.hasTireTemp && (
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${getTireTempStatus(activeTempC).badgeClass}`}
                                    title={getTireTempStatus(activeTempC).detail}
                                  >
                                    {getTireTempStatus(activeTempC).label}
                                  </span>
                                )}
                                {catRules.hasErs && activeErsAct && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold border bg-amber-400/20 text-amber-300 border-amber-400/50">
                                    ⚡ BOOST ERS ATIVO
                                  </span>
                                )}
                              </div>
                              <span className={`text-sm sm:text-base font-bold shrink-0 tabular-nums ${playerRaceCar.tireHealth <= 30 ? 'text-[#ff5f8f]' : 'text-[#e6ff55]'}`}>
                                {playerRaceCar.tireHealth}%
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-[#14141c] rounded-full overflow-hidden border border-white/5">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  playerRaceCar.tireHealth > 55 ? 'bg-[#e6ff55]' : playerRaceCar.tireHealth > 30 ? 'bg-amber-400' : 'bg-[#ff5f8f]'
                                }`}
                                style={{ width: `${playerRaceCar.tireHealth}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-mono text-[#8e8e9c]">
                              <span>
                                Config. Atual: <strong className="text-[#e6ff55]">{liveCurrentWearEst.formatted} por volta</strong> · Ritmo{' '}
                                <strong className="text-white uppercase">{activeDriveStyle}</strong>
                              </span>
                              {catRules.hasTireTemp ? (
                                <span>{getTireTempStatus(activeTempC).detail} (Ideal: 80°C–108°C)</span>
                              ) : (
                                <span>
                                  {catRules.hasPitStops
                                    ? `Autonomia restante: ~${liveCurrentWearEst.estRemainingLaps} voltas`
                                    : 'Bateria Sprint Direta'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* RITMO UNIFICADO + BOOST ERS TÁTICO (PROGRESSIVO POR CATEGORIA) */}
                        <div className="bg-[#070709] p-3 rounded-2xl border border-white/10 space-y-2.5">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="text-white font-display font-black italic uppercase text-xs flex items-center gap-1.5">
                              <Flame className="w-3.5 h-3.5 text-[#e6ff55]" />
                              <span>
                                RITMO DE PILOTAGEM{' '}
                                {catRules.hasErs
                                  ? '& CARGA ERS (F1)'
                                  : catRules.allowedDrivingStyles.length > 0
                                  ? `(${catRules.badgeLabel})`
                                  : `(${catRules.badgeLabel} · EQUILIBRADO FIXO)`}
                              </span>
                            </span>
                            {catRules.hasErs && (
                              <span className="text-[10px] font-mono text-[#8e8e9c] tabular-nums">
                                {trackFlagState !== 'green'
                                  ? 'Recarga SC: +18%/v'
                                  : activeDriveStyle === 'conservador'
                                  ? 'Recarga: +22%/v'
                                  : activeDriveStyle === 'equilibrado'
                                  ? 'Recarga: +8%/v'
                                  : 'Uso híbrido: -5%/v'}
                              </span>
                            )}
                          </div>

                          {catRules.allowedDrivingStyles.length > 0 ? (
                            <div
                              className={`grid ${
                                catRules.allowedDrivingStyles.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                              } gap-2`}
                            >
                              {([
                                {
                                  id: 'conservador',
                                  label: 'Seguro',
                                  subPro: '-70% Risco · +22% ERS',
                                  subStd: 'Seguro na Chuva · Menos Acidentes',
                                },
                                {
                                  id: 'equilibrado',
                                  label: 'Equilibrado',
                                  subPro: 'Ritmo Constante · +8%/v ERS',
                                  subStd: 'Balanço Velocidade e Controle',
                                },
                                {
                                  id: 'agressivo',
                                  label: 'Agressivo',
                                  subPro: 'Ataque Máx · +Risco · -5% ERS',
                                  subStd: 'Mais Velocidade · +Risco de Erro',
                                },
                              ] as const)
                                .filter(st => catRules.allowedDrivingStyles.includes(st.id))
                                .map(st => {
                                  const stWearEst = getEstimatedTireWearPerLap({
                                    track: currentTrack,
                                    totalLaps: effRaceLaps,
                                    category: driver.category,
                                    compound: playerRaceCar.tireCompound,
                                    drivingStyle: st.id,
                                    raceMode,
                                    weather: liveWeather,
                                    trackFlagState,
                                    ersBoostActive: activeErsAct || activeErsArm,
                                    tireTempC: activeTempC,
                                    chassiLevel: chassiLvl,
                                  });
                                  return (
                                    <button
                                      key={st.id}
                                      type="button"
                                      onClick={() => handleSetActiveDrivingStyle(st.id)}
                                      className={`min-h-[48px] px-2 py-1.5 rounded-xl text-center cursor-pointer border transition-all flex flex-col items-center justify-center ${
                                        activeDriveStyle === st.id
                                          ? st.id === 'agressivo'
                                            ? 'bg-[#ff5f8f] text-black border-[#ff5f8f] shadow-md shadow-[#ff5f8f]/20'
                                            : st.id === 'conservador'
                                            ? 'bg-[#38bdf8] text-black border-[#38bdf8] shadow-md shadow-[#38bdf8]/20'
                                            : 'bg-[#e6ff55] text-black border-[#e6ff55] shadow-md shadow-[#e6ff55]/20'
                                          : 'bg-[#14141c] border-white/10 text-[#8e8e9c] hover:text-white'
                                      }`}
                                    >
                                      <span className="text-xs font-display font-black italic uppercase leading-tight">
                                        {st.label} · {stWearEst.formatted}
                                      </span>
                                      <span className="text-[9px] font-mono leading-tight opacity-80">
                                        {catRules.hasErs ? st.subPro : st.subStd}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-[#14141c] border border-white/10 text-[11px] font-mono text-slate-300 flex items-center justify-between">
                              <span>Modo Equilibrado Fixo ({catRules.badgeLabel}) · Desgaste: {liveCurrentWearEst.formatted}</span>
                              <span className="text-[#8e8e9c] text-[10px]">
                                Controle manual de ritmo desbloqueia na Fórmula 2
                              </span>
                            </div>
                          )}

                          {/* BOTÃO TÁTICO DE ULTRAPASSAGEM ERS (EXCLUSIVO F1) */}
                          {catRules.hasErs && (
                            <div className="pt-2 border-t border-white/10 space-y-2">
                              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <span className="text-amber-300 font-display font-black italic uppercase text-[11px] flex items-center gap-1 shrink-0">
                                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                                    <span>ERS</span>
                                  </span>
                                  <div className="flex-1 h-2 bg-[#14141c] rounded-full overflow-hidden border border-white/10">
                                    <div
                                      className={`h-full transition-all duration-300 ${
                                        activeErsAct || activeErsArm
                                          ? 'bg-gradient-to-r from-amber-400 to-[#ff5f8f]'
                                          : activeErsBat >= 25
                                          ? 'bg-emerald-400'
                                          : 'bg-[#ff5f8f]'
                                      }`}
                                      style={{ width: `${activeErsBat}%` }}
                                    />
                                  </div>
                                </div>
                                <span className={`text-xs font-bold tabular-nums shrink-0 ${activeErsBat >= 25 ? 'text-amber-300' : 'text-[#ff5f8f]'}`}>
                                  {activeErsBat}%
                                </span>
                              </div>

                              <div className="flex items-stretch gap-2">
                                <button
                                  type="button"
                                  disabled={!activeErsArm && activeErsBat < 25}
                                  onClick={handleToggleErsBoost}
                                  className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl border font-display font-black italic uppercase text-xs transition-all flex items-center justify-center gap-2 ${
                                    !activeErsArm && activeErsBat < 25
                                      ? 'bg-[#14141c] border-white/5 text-[#8e8e9c]/40 cursor-not-allowed'
                                      : activeErsArm
                                      ? 'bg-amber-400 text-black border-white shadow-lg shadow-amber-400/25 cursor-pointer'
                                      : 'bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border-amber-400/50 cursor-pointer'
                                  }`}
                                >
                                  <Zap className="w-4 h-4 fill-current shrink-0" />
                                  <span className="truncate">
                                    {activeErsArm
                                      ? 'BOOST ARMADO (-25% NA PRÓX. VOLTA) · CANCELAR'
                                      : activeErsBat < 25
                                      ? 'CARREGANDO ERS (MÍN. 25%)'
                                      : 'USAR BOOST ERS (-25% · 1 VOLTA DE ULTRAPASSAGEM)'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={handleToggleErsAuto}
                                  title="Quando ligado, o engenheiro dispara o Boost ERS automaticamente em duelos (<1.2s), pneus frios ou nas 3 voltas finais."
                                  className={`min-h-[44px] px-3 py-2 rounded-xl border font-mono text-[11px] font-bold uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0 ${
                                    ersAutoMode
                                      ? 'bg-[#38bdf8] text-black border-[#38bdf8] shadow-md shadow-[#38bdf8]/20'
                                      : 'bg-[#14141c] text-[#8e8e9c] hover:text-white border-white/10'
                                  }`}
                                >
                                  <span>🤖 AUTO</span>
                                  <span>{ersAutoMode ? 'ON' : 'OFF'}</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* LIVE IN-RACE NEXT PIT STOP TIRE SELECTOR & BOX CALL (F3, F2, F1) OR DIRECT SPRINT (KART) */}
                        {catRules.hasPitStops ? (
                          <>
                            <div className="bg-[#070709] p-3 rounded-2xl border border-white/10 space-y-2">
                              <div className="flex items-center justify-between text-xs font-mono">
                                <span className="text-white font-display font-black italic uppercase text-xs">
                                  SELECIONAR PNEU PARA O PRÓXIMO PIT STOP ({catRules.badgeLabel}):
                                </span>
                                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold flex items-center gap-1 ${getTireBadgeStyle(activeNextPit)}`}>
                                  <span>Próx. Box: {getCategoryTireLabel(activeNextPit, driver.category)} ({liveNextPitWearEst.formatted})</span>
                                </span>
                              </div>

                              <div className={`grid ${tireGridCols} gap-1.5`}>
                                {allowedLiveTires.map(t => {
                                  const isSelectedNext = activeNextPit === t.id;
                                  const nextCardWear = getEstimatedTireWearPerLap({
                                    track: currentTrack,
                                    totalLaps: effRaceLaps,
                                    category: driver.category,
                                    compound: t.id,
                                    drivingStyle: activeDriveStyle,
                                    raceMode,
                                    weather: liveWeather,
                                    chassiLevel: chassiLvl,
                                  });
                                  return (
                                    <button
                                      key={t.id}
                                      type="button"
                                      onClick={() => handleSelectNextPitTire(t.id)}
                                      className={`min-h-[92px] p-1.5 rounded-xl border text-center cursor-pointer transition-all flex flex-col items-center justify-between gap-0.5 ${
                                        isSelectedNext
                                          ? 'bg-[#1e1e2c] border-[#e6ff55] ring-2 ring-[#e6ff55]/40 text-white shadow-md scale-[1.02]'
                                          : 'bg-[#14141c] border-white/10 text-[#8e8e9c] hover:text-white hover:bg-[#191924]'
                                      }`}
                                    >
                                      <TireVector compound={t.id} className="w-10 h-10" />
                                      <span className="text-[10px] font-display font-black italic uppercase leading-tight truncate max-w-full">
                                        {t.label}
                                      </span>
                                      <span className="text-[9px] font-mono font-extrabold text-[#e6ff55] tabular-nums">
                                        {nextCardWear.formatted} (~{nextCardWear.estTotalLapsFromFresh}v)
                                      </span>
                                      <span className={`text-[8px] font-mono font-bold px-1 rounded border ${t.style}`}>
                                        {t.stripe}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="space-y-2">
                              {catRules.hasPitModeChoice ? (
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setAutoPitMode('conservador')}
                                    className={`min-h-[42px] py-2 px-3 rounded-xl text-xs font-mono font-bold cursor-pointer border flex items-center justify-center gap-2 transition-all ${
                                      autoPitMode === 'conservador'
                                        ? 'bg-[#e6ff55]/20 border-[#e6ff55] text-[#e6ff55]'
                                        : 'bg-[#191924] border-white/10 text-[#8e8e9c] hover:text-white'
                                    }`}
                                  >
                                    <Shield className="w-3.5 h-3.5" />
                                    <span>
                                      Box Seguro ({isScDiscount ? '6.8s SC' : '13.5s'})
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setAutoPitMode('arriscado')}
                                    className={`min-h-[42px] py-2 px-3 rounded-xl text-xs font-mono font-bold cursor-pointer border flex items-center justify-center gap-2 transition-all ${
                                      autoPitMode === 'arriscado'
                                        ? 'bg-[#ff5f8f]/20 border-[#ff5f8f] text-[#ff5f8f]'
                                        : 'bg-[#191924] border-white/10 text-[#8e8e9c] hover:text-white'
                                    }`}
                                  >
                                    <Flame className="w-3.5 h-3.5" />
                                    <span>
                                      Box Rápido ({isScDiscount ? '5.9s SC' : '11.8s'})
                                    </span>
                                  </button>
                                </div>
                              ) : (
                                <div className="p-2.5 rounded-xl bg-[#070709] border border-white/10 text-xs font-mono text-slate-300 flex items-center justify-between">
                                  <span>🔧 Pit Stop Padrão {catRules.badgeLabel}</span>
                                  <strong className="text-[#e6ff55]">13.5s (Pit Lane + Troca)</strong>
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={triggerManualPitNow}
                                disabled={Boolean(playerRaceCar.dnf)}
                                className={`w-full min-h-[48px] py-2.5 px-4 rounded-2xl text-xs sm:text-sm font-display font-black italic uppercase cursor-pointer border transition-all flex items-center justify-center gap-2 ${
                                  playerRaceCar.dnf
                                    ? 'bg-[#ff5f8f]/20 border-[#ff5f8f]/50 text-[#ff5f8f] cursor-not-allowed'
                                    : activeForcePit
                                    ? 'bg-[#ff5f8f] border-white text-black animate-pulse shadow-lg shadow-[#ff5f8f]/30'
                                    : isScDiscount
                                    ? 'bg-amber-400 hover:brightness-110 text-black border-white shadow-lg shadow-amber-400/25'
                                    : 'bg-[#1e1e2d] hover:bg-[#e6ff55] hover:text-black border-[#e6ff55]/50 text-[#e6ff55]'
                                }`}
                              >
                                <Wrench className="w-4 h-4" />
                                <span>
                                  {playerRaceCar.dnf
                                    ? `FORA DA PROVA (${playerRaceCar.dnfReason?.toUpperCase() || 'ABANDONO'})`
                                    : activeForcePit
                                    ? `BOX AGENDADO P/ PRÓX. VOLTA → ${getCategoryTireLabel(activeNextPit, driver.category).toUpperCase()} (CANCELAR)`
                                    : isScDiscount
                                    ? `🚨 JANELA SAFETY CAR (-50% TEMPO) → BOX P/ ${getCategoryTireLabel(activeNextPit, driver.category).toUpperCase()}`
                                    : `CHAMAR BOX NA PRÓX. VOLTA (COLOCAR ${getCategoryTireLabel(activeNextPit, driver.category).toUpperCase()})`}
                                </span>
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="bg-[#070709] p-3.5 rounded-2xl border border-[#e6ff55]/30 space-y-1">
                            <div className="text-xs font-display font-black italic uppercase text-[#e6ff55]">
                              🏁 CORRIDA SPRINT DIRETA (KARTING · SEM PIT STOP)
                            </div>
                            <p className="text-[11px] font-mono text-slate-300 leading-snug">
                              No Kart não há parada nos boxes. Os compostos Slick Kart e Chuva Kart são dimensionados para durar toda a corrida mantendo entre 42% e 55% de aderência até a bandeirada.
                            </p>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            ) : (
              /* PÁGINA 2: CLASSIFICAÇÃO AO VIVO DOS 20 CARROS EM TELA CHEIA */
              <div className="flex-1 min-h-0 bg-[#14141c] border border-white/10 rounded-2xl p-3 sm:p-3.5 overflow-hidden shadow-2xl flex flex-col justify-between gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/5 shrink-0 relative z-20">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Trophy className="w-4 h-4 text-[#e6ff55] shrink-0" />
                    <span className="text-xs sm:text-sm font-display font-black italic uppercase text-white truncate">
                      CLASSIFICAÇÃO AO VIVO (20 CARROS)
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                    <div className="flex items-center gap-1 bg-[#070709] p-0.5 rounded-xl border border-white/10 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRaceTowerCols(2)}
                        className={`min-h-[28px] px-2 py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer transition-all ${
                          raceTowerCols === 2 ? 'bg-[#e6ff55] text-black' : 'text-[#8e8e9c] hover:text-white'
                        }`}
                      >
                        2 Colunas
                      </button>
                      <button
                        type="button"
                        onClick={() => setRaceTowerCols(1)}
                        className={`min-h-[28px] px-2 py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer transition-all ${
                          raceTowerCols === 1 ? 'bg-[#e6ff55] text-black' : 'text-[#8e8e9c] hover:text-white'
                        }`}
                      >
                        Lista Vertical
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setRaceLeftTab('comandos')}
                      className="min-h-[30px] px-2.5 py-1 bg-[#191924] hover:bg-[#252535] text-[#e6ff55] font-display font-black italic uppercase text-[10px] sm:text-xs rounded-xl border border-[#e6ff55]/30 cursor-pointer shrink-0"
                    >
                      ← Comandos
                    </button>
                  </div>
                </div>

                <div className={`flex-1 min-h-0 grid ${raceTowerCols === 2 ? 'grid-cols-1 md:grid-cols-2 gap-1.5 content-start' : 'grid-cols-1 gap-1 content-start'} overflow-y-auto font-mono custom-scrollbar pr-0.5`}>
                  {displayRacePositions.map((car) => {
                    const carTeam = TEAMS.find(t => t.id === car.teamId);
                    const tireColor = car.tireHealth > 55 ? 'bg-[#e6ff55]' : car.tireHealth > 30 ? 'bg-amber-400' : 'bg-[#ff5f8f]';
                    const posBadgeStyle = car.dnf
                      ? 'bg-[#ff5f8f]/25 text-[#ff5f8f] font-bold'
                      : car.pos === 1 
                      ? 'bg-[#e6ff55] text-black font-black' 
                      : car.pos === 2 
                      ? 'bg-[#38bdf8] text-black font-bold' 
                      : car.pos === 3 
                      ? 'bg-[#ff5f8f] text-black font-bold' 
                      : 'bg-[#191924] text-[#8e8e9c] font-medium';

                    const isOvertakingCar = car.statusTag?.startsWith('⬆️');
                    const compactStatusTag = !car.dnf && car.statusTag
                      ? car.statusTag.startsWith('⬆️')
                        ? '⬆️'
                        : car.statusTag.includes('🌀')
                        ? '🌀'
                        : car.statusTag.includes('🔧')
                        ? '🔧 BOX'
                        : null
                      : null;

                    return (
                      <div 
                        key={car.driverName}
                        className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-all min-h-[34px] overflow-hidden ${
                          car.dnf
                            ? 'bg-[#1a0f16]/80 border-[#ff5f8f]/40 text-rose-200 opacity-85'
                            : isOvertakingCar
                            ? 'bg-gradient-to-r from-[#1e1e2c] via-[#2a1a24] to-[#14141c] border-[#e6ff55] text-white font-bold'
                            : car.isPlayer 
                            ? 'bg-[#1e1e2c] border-[#e6ff55] text-white font-bold ring-1 ring-[#e6ff55]/40' 
                            : 'bg-[#070709] border-white/5 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className={`w-6 h-5 rounded-md flex items-center justify-center text-[10px] shrink-0 tabular-nums ${posBadgeStyle}`}>
                            {car.dnf ? 'OUT' : `P${car.pos}`}
                          </span>
                          <HelmetVector
                            primaryColor={car.isPlayer ? driver.helmetColor : (carTeam?.color || '#facc15')}
                            secondaryColor={car.isPlayer ? (driver.helmetSecondaryColor || '#1e3a8a') : '#ffffff'}
                            className="w-5 h-5 shrink-0 object-contain"
                          />
                          <div className="hidden sm:flex w-10 h-5 shrink-0 items-center justify-center">
                            <CategoryCarVector
                              category={driver.category}
                              teamColor={carTeam?.color || '#64748b'}
                              secondaryColor={car.isPlayer ? (driver.helmetSecondaryColor || '#ffffff') : '#ffffff'}
                              helmetColor={car.isPlayer ? driver.helmetColor : '#facc15'}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <span className={`truncate font-semibold text-[11px] sm:text-xs ${car.isPlayer ? 'text-[#e6ff55]' : 'text-white'}`}>
                            {car.driverName}
                          </span>
                          {car.isPlayer && (
                            <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-[#e6ff55] text-black font-display font-black italic uppercase shrink-0 leading-none">
                              VOCÊ
                            </span>
                          )}
                          {compactStatusTag && (
                            <span className="text-[9px] px-1 py-0.5 rounded bg-[#191924] text-[#e6ff55] border border-white/10 font-bold shrink-0 leading-none">
                              {compactStatusTag}
                            </span>
                          )}
                        </div>

                        {car.dnf ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-[#ff5f8f]/20 text-[#ff5f8f] border border-[#ff5f8f]/40 font-bold whitespace-nowrap">
                              {car.dnfReason === 'Falha no Motor' ? '⚙️ MOTOR (DNF)' : '💥 ACIDENTE (DNF)'}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0 tabular-nums text-[11px]">
                            {car.pitStops > 0 && (
                              <span className="text-[9px] px-1 py-0.5 rounded bg-[#191924] text-[#38bdf8] font-bold leading-none">
                                {car.pitStops}P
                              </span>
                            )}
                            <div className="flex items-center gap-1">
                              <TireVector compound={car.tireCompound} className="w-4 h-4 shrink-0" showLabelBadge={false} />
                              <span className={`px-1 py-0.5 rounded text-[9px] font-bold border leading-none ${getTireBadgeStyle(car.tireCompound)}`}>
                                {getTireShortCode(car.tireCompound)}
                              </span>
                            </div>
                            <div className="w-8 sm:w-10 h-1.5 bg-[#14141c] rounded-full overflow-hidden border border-white/5 shrink-0">
                              <div className={`h-full ${tireColor}`} style={{ width: `${car.tireHealth}%` }}></div>
                            </div>
                            <span className="font-mono font-bold min-w-[46px] text-right text-[11px] whitespace-nowrap text-slate-200">
                              {car.gap}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          </>
          )}

          {/* SPECTATOR FLOATING QUICK-SIM BAR WHEN ALL PLAYER CARS ARE DNF & USER CHOSE TO KEEP WATCHING */}
          {(() => {
            const livePlayerCars = racePositions.filter(c => c.isPlayer);
            const allOut = livePlayerCars.length > 0 && livePlayerCars.every(c => c.dnf);
            if (!isRacing || playerDnfModal || !allOut) return null;
            return (
              <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 bg-[#14141c]/95 border border-[#ff5f8f]/60 rounded-2xl px-3 py-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.75)] backdrop-blur-md">
                <span className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#ff5f8f] whitespace-nowrap">
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>ASSISTINDO APÓS DNF</span>
                </span>
                <button
                  type="button"
                  onClick={handleDnfFastSimulateRest}
                  className="px-3 py-1 rounded-xl bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase text-[11px] flex items-center gap-1 cursor-pointer transition shadow-md whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5 shrink-0" />
                  <span>Simular Rápido Restante</span>
                </button>
              </div>
            );
          })()}

          {/* PLAYER DNF INCIDENT MODAL (MOTOR / DERRAPAGEM / BATIDA / ACIDENTE) */}
          <AnimatePresence>
            {playerDnfModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
              >
                <motion.div
                  initial={{ scale: 0.92, opacity: 0, y: 16 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.94, opacity: 0, y: 10 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                  className="w-full max-w-lg bg-[#14141c] border-2 border-[#ff5f8f]/70 rounded-3xl p-5 sm:p-6 shadow-[0_0_60px_rgba(255,95,143,0.28)] flex flex-col gap-4 relative overflow-hidden"
                >
                  <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#ff5f8f] via-amber-400 to-[#ff5f8f]" />

                  {/* Header: Failure Badge + Icon + Title */}
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 border-2 ${
                        playerDnfModal.dnfType === 'engine'
                          ? 'bg-orange-500/20 border-orange-400/70 text-orange-400'
                          : 'bg-[#ff5f8f]/20 border-[#ff5f8f]/70 text-[#ff5f8f]'
                      }`}
                    >
                      {playerDnfModal.dnfType === 'engine' ? (
                        <Flame className="w-7 h-7" />
                      ) : (
                        <AlertTriangle className="w-7 h-7" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-[#ff5f8f] text-black font-display font-black italic uppercase text-[10px]">
                          ABANDONO · DNF
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/10 text-amber-300 font-mono font-bold text-[10px] uppercase">
                          {playerDnfModal.badgeLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#070709] border border-white/10 text-slate-300 font-mono font-bold text-[10px] tabular-nums">
                          VOLTA {playerDnfModal.lap}/{playerDnfModal.totalLaps}
                        </span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-display font-black italic uppercase text-white leading-tight">
                        {playerDnfModal.title}
                      </h3>
                      <div className="text-xs font-mono text-slate-300 flex flex-wrap items-center gap-2">
                        <span className="text-[#e6ff55] font-bold">
                          {playerDnfModal.carSlot ? `Carro #${playerDnfModal.carSlot} · ` : ''}
                          {playerDnfModal.driverName}
                        </span>
                        <span className="text-white/30">•</span>
                        <span>Estava em P{playerDnfModal.positionBeforeDnf}</span>
                      </div>
                    </div>
                  </div>

                  {/* Cause Description */}
                  <div className="bg-[#09090e] border border-white/10 rounded-2xl p-3.5 space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#ff5f8f] font-bold">
                      Causa do Abandono
                    </div>
                    <p className="text-xs sm:text-sm font-mono text-slate-200 leading-relaxed">
                      {playerDnfModal.description}
                    </p>
                    {playerDnfModal.secondaryDnfSummary && (
                      <p className="text-xs font-mono text-rose-300 pt-1.5 border-t border-white/10">
                        ⚠️ {playerDnfModal.secondaryDnfSummary}
                      </p>
                    )}
                  </div>

                  {/* Team Mode Surviving Teammate Banner */}
                  {!playerDnfModal.allPlayerCarsDnf && playerDnfModal.survivingDriverName && (
                    <div className="bg-emerald-500/15 border border-emerald-400/40 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-mono text-emerald-200">
                      <span>
                        🏎️ <strong>Carro #{playerDnfModal.survivingCarSlot} ({playerDnfModal.survivingDriverName})</strong> continua na pista disputando a corrida!
                      </span>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleDnfFastSimulateRest}
                      className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition shadow-lg shadow-[#e6ff55]/25"
                    >
                      <FastForward className="w-4 h-4 shrink-0" />
                      <span>Simular Rápido Restante</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDnfContinueWatching}
                      className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#191924] hover:bg-[#252536] text-white border border-white/20 font-display font-black italic uppercase text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                    >
                      <Eye className="w-4 h-4 shrink-0 text-[#38bdf8]" />
                      <span>
                        {!playerDnfModal.allPlayerCarsDnf && playerDnfModal.survivingCarSlot
                          ? `Continuar (Carro #${playerDnfModal.survivingCarSlot})`
                          : 'Continuar Assistindo'}
                      </span>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      )}

      {/* POST-RACE RESULT MODAL WITH 2-IN-1 TOGGLE (PÓDIO & DESTAQUES vs FINANÇAS & METAS) */}
      {gameState === 'result' && postRaceResult && (() => {
        const catTracks = driver ? TRACKS.filter(t => t.category === driver.category) : [];
        const isSeasonFinale = catTracks.length > 0 && currentRaceIndex >= catTracks.length - 1;
        const sortedLiveStandings = [...driverStandings].sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          if (b.wins !== a.wins) return b.wins - a.wins;
          return b.podiums - a.podiums;
        });
        const livePlayerRank = driver
          ? sortedLiveStandings.findIndex(d => d.driverName === driver.name) + 1
          : 99;
        const isChampionshipVictory = isSeasonFinale && livePlayerRank === 1;
        const isRaceVictory = postRaceResult.position === 1;
        const showConfettiCelebration = isChampionshipVictory || isRaceVictory || (isSeasonFinale && livePlayerRank <= 3);

        return (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/92 backdrop-blur-xl overflow-y-auto custom-scrollbar"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#e6ff55]/15 via-black/80 to-black pointer-events-none" />

          {showConfettiCelebration && (
            <VictoryConfettiParticles intensity={isChampionshipVictory ? 'championship' : 'standard'} />
          )}

          <motion.div 
            initial={{ scale: 0.94, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            className="max-w-2xl w-full max-h-[96vh] bg-[#14141c] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-[0_0_60px_rgba(0,0,0,0.9)] text-center my-auto flex flex-col justify-between gap-3 relative z-10 overflow-y-auto custom-scrollbar"
          >
            {/* Header + Championship Victory Banner + 2-in-1 Sub-View Toggle */}
            <div className="space-y-2.5 shrink-0 relative z-20">
              {isChampionshipVictory ? (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                  className="bg-gradient-to-r from-[#facc15]/20 via-[#e6ff55]/25 to-[#facc15]/20 border-2 border-[#facc15] rounded-2xl p-3 flex flex-col sm:flex-row items-center justify-center gap-3 shadow-[0_0_30px_rgba(250,204,21,0.25)]"
                >
                  <ChampionshipTrophyVector
                    className="w-16 h-20 sm:w-20 sm:h-24 shrink-0 drop-shadow-[0_0_18px_rgba(250,204,21,0.65)]"
                    accentColor="#e6ff55"
                    label="CAMPEÃO"
                  />
                  <div className="text-center sm:text-left">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-black bg-[#facc15] font-black px-2.5 py-0.5 rounded-full inline-block mb-1">
                      👑 TÍTULO DO CAMPEONATO CONQUISTADO 👑
                    </span>
                    <h3 className="text-lg sm:text-2xl font-display font-black italic uppercase text-[#e6ff55] leading-tight">
                      CAMPEÃO DA TEMPORADA {currentSeason} ({driver?.category.toUpperCase()})!
                    </h3>
                    <p className="text-[11px] font-mono text-white/90">
                      {driver?.name} encerra o campeonato em 1º Lugar Geral no {currentTrack.name}!
                    </p>
                  </div>
                </motion.div>
              ) : (
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#e6ff55] font-bold px-3 py-0.5 rounded-full bg-[#e6ff55]/10 border border-[#e6ff55]/30 inline-block mb-1">
                    🏆 RESULTADO OFICIAL DO GP 🏆
                  </span>
                  <h3 className="text-xl sm:text-2xl font-display font-black italic uppercase text-white leading-tight truncate">
                    {currentTrack.name}
                  </h3>
                </div>
              )}

              <div className="flex items-center gap-2 bg-[#070709] p-1.5 rounded-2xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setResultViewMode('podio')}
                  className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase cursor-pointer transition-all flex items-center justify-center gap-2 ${
                    resultViewMode === 'podio'
                      ? 'bg-[#e6ff55] text-black shadow-md'
                      : 'text-[#8e8e9c] hover:text-white'
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                  <span>Pódio & Destaques</span>
                </button>
                <button
                  type="button"
                  onClick={() => setResultViewMode('financas_metas')}
                  className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-display font-black italic uppercase cursor-pointer transition-all flex items-center justify-center gap-2 ${
                    resultViewMode === 'financas_metas'
                      ? 'bg-[#e6ff55] text-black shadow-md'
                      : 'text-[#8e8e9c] hover:text-white'
                  }`}
                >
                  <DollarSign className="w-4 h-4" />
                  <span>Premiação & Metas ({postRaceResult.sponsorBonuses?.filter(s => s.achieved).length || 0}/6)</span>
                </button>
              </div>
            </div>

            {resultViewMode === 'podio' ? (
              /* SUB-PAGE 1: PODIUM CEREMONY + AWARDS + SUMMARY */
              <div className="space-y-3 my-auto">
                <div className="grid grid-cols-3 gap-3 items-end pt-2 px-2">
                  {/* 2nd PLACE */}
                  {postRaceResult.podium[1] && (
                    <div className="flex flex-col items-center">
                      <Trophy className="w-5 h-5 text-[#38bdf8] mb-1" />
                      <div className="text-xs font-display font-black italic uppercase text-white truncate max-w-full">
                        {postRaceResult.podium[1].driverName}
                      </div>
                      <div className="text-[10px] font-mono text-[#38bdf8] font-bold mb-1">+18 pts</div>
                      <div className="w-full h-16 bg-gradient-to-b from-[#182838] to-[#0d121b] border-t-4 border-[#38bdf8] rounded-t-xl flex flex-col items-center justify-center p-2">
                        <span className="text-lg font-display font-black italic text-[#38bdf8]">2º</span>
                      </div>
                    </div>
                  )}

                  {/* 1st PLACE WITH GOLDEN CHAMPIONSHIP / GP TROPHY */}
                  {postRaceResult.podium[0] && (
                    <div className="flex flex-col items-center">
                      <motion.div
                        initial={{ scale: 0.75, y: 8 }}
                        animate={{ scale: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 16 }}
                      >
                        <ChampionshipTrophyVector
                          className="w-14 h-16 sm:w-16 sm:h-20 mb-0.5 drop-shadow-[0_0_16px_rgba(250,204,21,0.55)]"
                          accentColor="#e6ff55"
                          label={isChampionshipVictory ? 'CAMPEÃO' : '1º GP'}
                        />
                      </motion.div>
                      <div className="text-xs sm:text-sm font-display font-black italic uppercase text-[#e6ff55] truncate max-w-full">
                        {postRaceResult.podium[0].driverName}
                      </div>
                      <div className="text-[11px] font-mono text-[#e6ff55] font-bold mb-1">+25 pts</div>
                      <div className="w-full h-24 bg-gradient-to-b from-[#2e3318] to-[#12140b] border-t-4 border-[#e6ff55] rounded-t-xl flex flex-col items-center justify-center p-2 shadow-[0_0_25px_rgba(230,255,85,0.2)]">
                        <span className="text-2xl font-display font-black italic text-[#e6ff55]">1º</span>
                        <span className="text-[9px] font-mono font-bold text-[#e6ff55] uppercase">
                          {isChampionshipVictory ? 'CAMPEÃO' : 'VENCEDOR'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 3rd PLACE */}
                  {postRaceResult.podium[2] && (
                    <div className="flex flex-col items-center">
                      <Trophy className="w-5 h-5 text-[#ff5f8f] mb-1" />
                      <div className="text-xs font-display font-black italic uppercase text-white truncate max-w-full">
                        {postRaceResult.podium[2].driverName}
                      </div>
                      <div className="text-[10px] font-mono text-[#ff5f8f] font-bold mb-1">+15 pts</div>
                      <div className="w-full h-14 bg-gradient-to-b from-[#2a1a24] to-[#100d12] border-t-4 border-[#ff5f8f] rounded-t-xl flex flex-col items-center justify-center p-2">
                        <span className="text-base font-display font-black italic text-[#ff5f8f]">3º</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Fastest Lap & Driver of the Day */}
                <div className="grid grid-cols-2 gap-2.5 text-left font-mono">
                  <div className={`p-3 rounded-2xl border ${
                    postRaceResult.fastestLapBonusWon ? 'bg-[#e6ff55]/10 border-[#e6ff55]/50' : 'bg-[#070709] border-white/5'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] mb-0.5">
                      <span className="text-[#e6ff55] font-bold flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5" /> MELHOR VOLTA
                      </span>
                      {postRaceResult.fastestLapBonusWon && (
                        <span className="px-2 py-0.5 bg-[#e6ff55] text-black font-black text-[9px] rounded-full">+1 PT · +2 XP</span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-white truncate">{postRaceResult.fastestLap?.driverName}</div>
                    <div className="text-[11px] text-[#8e8e9c]">Tempo: <strong className="text-[#e6ff55]">{postRaceResult.fastestLap?.lapTime}</strong></div>
                  </div>

                  <div className={`p-3 rounded-2xl border ${
                    postRaceResult.mostOvertakesBonusWon ? 'bg-[#ff5f8f]/10 border-[#ff5f8f]/50' : 'bg-[#070709] border-white/5'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] mb-0.5">
                      <span className="text-[#ff5f8f] font-bold flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5" /> PILOTO DO DIA
                      </span>
                      {postRaceResult.mostOvertakesBonusWon && (
                        <span className="px-2 py-0.5 bg-[#ff5f8f] text-black font-black text-[9px] rounded-full">+2 XP EXTRA</span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-white truncate">{postRaceResult.mostOvertakes?.driverName}</div>
                    <div className="text-[11px] text-[#8e8e9c]">Ultrapassagens: <strong className="text-white">+{postRaceResult.mostOvertakes?.count || 0}</strong></div>
                  </div>
                </div>

                {/* 3 Most Important Race Moments Carousel (Log Highlights) */}
                {postRaceResult.highlights && postRaceResult.highlights.length > 0 && (() => {
                  const totalHighlights = postRaceResult.highlights.length;
                  const safeIdx = ((highlightIndex % totalHighlights) + totalHighlights) % totalHighlights;
                  const currentMoment = postRaceResult.highlights[safeIdx];
                  const accentColor =
                    currentMoment.category === 'win_overtake'
                      ? 'border-[#e6ff55]/40 bg-[#e6ff55]/5 text-[#e6ff55]'
                      : currentMoment.category === 'fastest_lap'
                      ? 'border-[#38bdf8]/40 bg-[#38bdf8]/5 text-[#38bdf8]'
                      : currentMoment.category === 'incident'
                      ? 'border-[#ff5f8f]/40 bg-[#ff5f8f]/5 text-[#ff5f8f]'
                      : 'border-emerald-400/40 bg-emerald-400/5 text-emerald-400';

                  return (
                    <div className="bg-[#070709] p-3 rounded-2xl border border-white/10 text-left relative overflow-hidden">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-[#e6ff55]" />
                          <span className="text-[10px] font-mono font-black uppercase tracking-wider text-white">
                            3 Momentos Mais Importantes da Corrida
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setHighlightIndex(prev => (prev - 1 + totalHighlights) % totalHighlights)}
                            className="w-6 h-6 rounded-lg bg-[#121217] hover:bg-white/10 border border-white/10 flex items-center justify-center text-white transition-colors"
                            aria-label="Momento anterior"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <div className="flex items-center gap-1 px-1.5">
                            {postRaceResult.highlights.map((h, i) => (
                              <button
                                key={h.id}
                                type="button"
                                onClick={() => setHighlightIndex(i)}
                                className={`h-1.5 rounded-full transition-all ${
                                  i === safeIdx ? 'w-5 bg-[#e6ff55]' : 'w-1.5 bg-white/20 hover:bg-white/40'
                                }`}
                                aria-label={`Momento ${i + 1}`}
                              />
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => setHighlightIndex(prev => (prev + 1) % totalHighlights)}
                            className="w-6 h-6 rounded-lg bg-[#121217] hover:bg-white/10 border border-white/10 flex items-center justify-center text-white transition-colors"
                            aria-label="Próximo momento"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <AnimatePresence mode="wait">
                        <motion.div
                          key={currentMoment.id}
                          initial={{ opacity: 0, x: 14 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -14 }}
                          transition={{ duration: 0.18 }}
                          className={`p-2.5 rounded-xl border ${accentColor}`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-black/50 border border-white/10 text-[9px] font-mono font-black uppercase tracking-wider text-white shrink-0">
                                #{safeIdx + 1}/{totalHighlights} · {currentMoment.lapLabel}
                              </span>
                              <span className="text-xs font-display font-black italic uppercase text-white truncate">
                                {currentMoment.title}
                              </span>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-black/40 border border-current/30 text-[9px] font-mono font-bold uppercase shrink-0">
                              {currentMoment.badge}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-white/90 leading-snug line-clamp-2">
                            {currentMoment.description}
                          </p>
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  );
                })()}

                {/* Quick Player / Team Result Bar */}
                {isTeamCareerMode && driver?.customTeam && Array.isArray(postRaceResult.driverGrowthSummary) ? (
                  <div className="bg-[#070709] p-3 rounded-2xl border border-[#38bdf8]/30 space-y-2 font-mono text-xs text-left">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase text-[#38bdf8]">
                        RESULTADO & EVOLUÇÃO DOS 2 PILOTOS ({driver.customTeam.teamName})
                      </span>
                      <div className="flex items-center gap-2 text-[11px] font-bold tabular-nums">
                        <span className="text-emerald-400">
                          {postRaceResult.teamFinanceBreakdown
                            ? `${postRaceResult.teamFinanceBreakdown.netProfit >= 0 ? '+' : ''}$${postRaceResult.teamFinanceBreakdown.netProfit.toFixed(2)}M Líq.`
                            : `+$${(postRaceResult.prize + (postRaceResult.totalSponsorMoney || 0)).toFixed(2)}M`}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                          Caixa: ${driver.money.toFixed(2)}M
                        </span>
                        <span className="text-[#e6ff55]">+{postRaceResult.points} PTS</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {postRaceResult.driverGrowthSummary.map((dg, idx) => (
                        <div
                          key={dg.driverName + idx}
                          className="bg-[#12121a] border border-white/10 rounded-xl p-2.5 flex flex-col justify-between gap-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-display font-black italic uppercase text-white truncate">
                                #{dg.carSlot} {dg.driverName}
                              </span>
                              {dg.preferenceLabel && (
                                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[#e6ff55] text-[9px] font-bold shrink-0">
                                  Foco: {dg.preferenceLabel}
                                </span>
                              )}
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-[#e6ff55]/15 text-[#e6ff55] font-bold text-[10px] shrink-0">
                              P{dg.pos} · +{dg.points} pts
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className="text-[#38bdf8] font-bold shrink-0">+{dg.xpGained} XP</span>
                            {dg.grewAttributes.length > 0 ? (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold truncate">
                                ✨ {dg.grewAttributes.join(' · ')}
                              </span>
                            ) : dg.atMaxPotential ? (
                              <span className="text-amber-300 font-bold">Potencial Máximo</span>
                            ) : (
                              <span className="text-[#8e8e9c] tabular-nums">
                                Progresso: {dg.xpProgressAfter ?? 0}% / 100%
                              </span>
                            )}
                          </div>
                          {dg.xpReason && (
                            <div className="text-[9px] text-[#8e8e9c] truncate">
                              {dg.xpReason}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#070709] p-3.5 rounded-2xl border border-white/5 space-y-2 font-mono text-xs">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <div className="text-[10px] text-[#8e8e9c] uppercase">Sua Chegada</div>
                        <div className="text-base font-display font-black italic text-white">P{postRaceResult.position} ({postRaceResult.pitStops} Pit)</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#8e8e9c] uppercase">Pontos Ganhos</div>
                        <div className="text-base font-display font-black italic text-[#e6ff55]">+{postRaceResult.points} pts</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#8e8e9c] uppercase">XP do Resultado</div>
                        <div className="text-base font-display font-black italic text-emerald-400">
                          +{postRaceResult.xpGained ?? (3 + (postRaceResult.fastestLapBonusWon ? 2 : 0) + (postRaceResult.mostOvertakesBonusWon ? 2 : 0))} XP
                        </div>
                      </div>
                    </div>
                    {(postRaceResult.autoGrewAttributes && postRaceResult.autoGrewAttributes.length > 0) || postRaceResult.xpReason ? (
                      <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px] text-left">
                        <span className="text-[#8e8e9c] truncate">
                          {postRaceResult.xpReason || 'Evolução automática'}
                          {postRaceResult.autoPreferenceLabel ? ` · Foco: ${postRaceResult.autoPreferenceLabel}` : ''}
                        </span>
                        {postRaceResult.autoGrewAttributes && postRaceResult.autoGrewAttributes.length > 0 ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                            ✨ Auto-Evolução: {postRaceResult.autoGrewAttributes.join(' · ')}
                          </span>
                        ) : (
                          <span className="text-[#38bdf8] font-bold">
                            Acumulado: {postRaceResult.xpRemaining ?? trainingPoints} XP
                          </span>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ) : (
              /* SUB-PAGE 2: FINANCIAL BREAKDOWN & ALL 6 SEASON GOALS */
              <div className="space-y-3 my-auto text-left font-mono">
                {isTeamCareerMode && postRaceResult.teamFinanceBreakdown ? (
                  <div className="bg-[#070709] p-3.5 rounded-2xl border border-emerald-400/25 space-y-1.5 text-xs tabular-nums">
                    <div className="text-[10px] font-bold uppercase text-emerald-400 pb-1 border-b border-white/5 flex items-center justify-between">
                      <span>BALANÇO FINANCEIRO MISTO DO GP ({driver?.category.toUpperCase()})</span>
                      <span>CAIXA ATUAL: ${driver?.money.toFixed(2)}M</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8e8e9c]">Cota Fixa TV & Patrocinadores da Categoria:</span>
                      <span className="font-bold text-white">
                        +${(postRaceResult.teamFinanceBreakdown.fixedTvSponsor + postRaceResult.teamFinanceBreakdown.sponsorRetainer).toFixed(2)}M
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8e8e9c]">Prêmio Carro #1 ({postRaceResult.teamFinanceBreakdown.car1Name} · P{postRaceResult.teamFinanceBreakdown.car1Pos}):</span>
                      <span className="font-bold text-[#e6ff55]">+${postRaceResult.teamFinanceBreakdown.car1Prize.toFixed(2)}M</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8e8e9c]">Prêmio Carro #2 ({postRaceResult.teamFinanceBreakdown.car2Name} · P{postRaceResult.teamFinanceBreakdown.car2Pos}):</span>
                      <span className="font-bold text-[#38bdf8]">+${postRaceResult.teamFinanceBreakdown.car2Prize.toFixed(2)}M</span>
                    </div>
                    {postRaceResult.teamFinanceBreakdown.bonusAwards > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[#8e8e9c]">Bônus de Pista (Melhor Volta / Piloto do Dia):</span>
                        <span className="font-bold text-emerald-400">+${postRaceResult.teamFinanceBreakdown.bonusAwards.toFixed(2)}M</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-[#8e8e9c]">Salário da Dupla de Pilotos nesta Etapa:</span>
                      <span className="font-bold text-rose-400">-${postRaceResult.teamFinanceBreakdown.driverPayrollCost.toFixed(2)}M</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-white/10 text-sm">
                      <span className="font-bold text-white uppercase">Lucro Líquido do GP:</span>
                      <span className={`font-display font-black italic ${postRaceResult.teamFinanceBreakdown.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {postRaceResult.teamFinanceBreakdown.netProfit >= 0 ? '+' : ''}${postRaceResult.teamFinanceBreakdown.netProfit.toFixed(2)}M
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#070709] p-3.5 rounded-2xl border border-white/5 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#8e8e9c]">Experiência de Corrida (P{postRaceResult.position}):</span>
                      <span className="font-bold text-emerald-400">+3 XP de Treino</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8e8e9c]">Reputação Conquistada no GP:</span>
                      <span className="font-bold text-[#e6ff55]">+{postRaceResult.repGain} Rep</span>
                    </div>
                  </div>
                )}

                {postRaceResult.sponsorBonuses && postRaceResult.sponsorBonuses.length > 0 && (
                  <div className="bg-[#070709] p-3.5 rounded-2xl border border-white/5 space-y-2">
                    <div className="text-[11px] font-bold text-[#8e8e9c] uppercase">
                      PROGRESSO DAS 6 METAS DA TEMPORADA
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {postRaceResult.sponsorBonuses.map(sb => (
                        <div 
                          key={sb.title} 
                          className={`p-2 px-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                            sb.achieved 
                              ? 'bg-[#191924] border-[#e6ff55]/40 text-white' 
                              : 'bg-[#14141c] border-white/5 text-[#8e8e9c]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="shrink-0">{sb.logo}</span>
                            <span className="font-bold truncate">{sb.name}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-black/40 text-[#e6ff55] shrink-0">
                            {sb.currentProgress}/{sb.targetValue}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CONTINUE BUTTON (PROCEED TO NEXT RACE) */}
            <button
              type="button"
              onClick={handleContinueSeason}
              className="w-full min-h-[50px] bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase py-3.5 rounded-2xl text-sm sm:text-base tracking-wider transition-all shadow-lg shadow-[#e6ff55]/25 cursor-pointer flex items-center justify-center gap-2 shrink-0 relative z-20"
            >
              <span>{isSeasonFinale ? 'RECEBER TROFÉU & ENCERRAR TEMPORADA' : 'CONTINUAR CAMPEONATO'}</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </motion.div>
        </motion.div>
        );
      })()}


      {/* PROMOTION MODAL (ONLY UNLOCKED WHEN FINISHING TOP 3 IN THE SEASON STANDINGS — SHOWS NEW TEAM CAR & BONUSES) */}
      {gameState === 'promotion' && driver && (() => {
        const nextCat: MotorsportCategory =
          driver.category === 'kart' ? 'f3' : driver.category === 'f3' ? 'f2' : 'f1';
        const availableTeams = TEAMS.filter(t => t.category === nextCat);
        const isChampion = seasonEndRank === 1;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/92 backdrop-blur-md overflow-hidden">
            <VictoryConfettiParticles intensity={isChampion ? 'championship' : 'standard'} />

            <motion.div 
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="max-w-4xl w-full max-h-[96vh] bg-[#14141c] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl text-center my-auto flex flex-col justify-between gap-3.5 overflow-hidden relative z-10"
            >
              <div className="space-y-1.5 shrink-0">
                <motion.div
                  initial={{ scale: 0.7, rotate: -6, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                  className="flex justify-center"
                >
                  <ChampionshipTrophyVector
                    className="w-20 h-24 sm:w-24 sm:h-28 drop-shadow-[0_0_24px_rgba(250,204,21,0.6)]"
                    accentColor={isChampion ? '#e6ff55' : '#38bdf8'}
                    label={isChampion ? 'CAMPEÃO' : `${seasonEndRank}º LUGAR`}
                  />
                </motion.div>
                <span className="text-[10px] font-mono uppercase text-[#e6ff55] font-bold block">
                  {isChampion
                    ? `👑 CAMPEÃO DA TEMPORADA ${currentSeason} (${driver.category.toUpperCase()}) · TROFÉU ARQUIVADO NA GALERIA!`
                    : `${seasonEndRank}º LUGAR GERAL · TEMPORADA ${currentSeason} ARQUIVADA NO HISTÓRICO!`}
                </span>
                <h3 className="text-lg sm:text-2xl font-display font-black italic uppercase text-white leading-tight">
                  {isTeamCareerMode && driver.customTeam
                    ? driver.category === 'f1'
                      ? `${driver.customTeam.teamName.toUpperCase()} NO TOPO DA FÓRMULA 1!`
                      : `PROMOÇÃO DA EQUIPE ${driver.customTeam.teamName.toUpperCase()} PARA A ${nextCat.toUpperCase()}!`
                    : driver.category === 'f1'
                    ? 'ESCOLHA SUA ESCUDERIA DE F1 PARA A PRÓXIMA TEMPORADA'
                    : `PROMOÇÃO PARA A ${nextCat.toUpperCase()} // ESCOLHA SUA NOVA EQUIPE`}
                </h3>
                <p className="text-[#8e8e9c] text-xs font-mono">
                  {isTeamCareerMode && driver.customTeam
                    ? `Sua escuderia terminou no Top 3 de Construtores! Avance com sua fábrica e seus 2 pilotos para o campeonato de ${nextCat.toUpperCase()}.`
                    : 'Compare o carro de cada escuderia, performance de chassi e os bônus de atributos antes de assinar seu contrato:'}
                </p>
              </div>

              {/* Complete Season Summary Box */}
              <div className="bg-[#070709] p-2.5 sm:p-3 rounded-2xl border border-white/5 text-left font-mono text-xs shrink-0">
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="bg-[#191924] p-1.5 rounded-xl border border-white/5">
                    <div className="text-[8px] text-[#8e8e9c] uppercase">Pos Final</div>
                    <div className="text-xs font-display font-black italic text-[#e6ff55]">{seasonEndRank}º Lugar</div>
                  </div>
                  <div className="bg-[#191924] p-1.5 rounded-xl border border-white/5">
                    <div className="text-[8px] text-[#8e8e9c] uppercase">Pontos</div>
                    <div className="text-xs font-display font-black italic text-white">{playerPoints} pts</div>
                  </div>
                  <div className="bg-[#191924] p-1.5 rounded-xl border border-white/5">
                    <div className="text-[8px] text-[#8e8e9c] uppercase">Vitórias</div>
                    <div className="text-xs font-display font-black italic text-[#ff5f8f]">
                      {isTeamCareerMode && driver.customTeam
                        ? constructorStandings.find(t => t.teamId === driver.customTeam?.teamId)?.wins || 0
                        : currentPlayerStanding?.wins || 0}V
                    </div>
                  </div>
                  <div className="bg-[#191924] p-1.5 rounded-xl border border-white/5">
                    <div className="text-[8px] text-[#8e8e9c] uppercase">Nova Categoria</div>
                    <div className="text-xs font-display font-black italic text-[#38bdf8] uppercase">{nextCat}</div>
                  </div>
                </div>
              </div>

              {/* TEAM CARDS WITH CAR VISUALIZATION & BONUSES */}
              {isTeamCareerMode && driver.customTeam ? (
                <div className="bg-[#070709] border border-[#38bdf8]/40 rounded-2xl p-4 sm:p-5 flex flex-col items-center gap-4">
                  <div className="w-full max-w-md bg-[#12121a] border border-white/10 rounded-2xl p-4 flex flex-col items-center gap-2">
                    <span className="text-[10px] font-mono uppercase text-[#38bdf8] font-bold">
                      NOVO CHASSI {nextCat.toUpperCase()} · {driver.customTeam.teamName}
                    </span>
                    <CategoryCarVector
                      category={nextCat}
                      teamColor={driver.customTeam.primaryColor}
                      secondaryColor={driver.customTeam.secondaryColor}
                      helmetColor={driver.customTeam.hiredDrivers[0]?.helmetColor || driver.helmetColor}
                      className="w-full max-w-[240px] h-20 object-contain"
                    />
                    <div className="grid grid-cols-2 gap-2 w-full pt-2 text-left font-mono text-[11px]">
                      {driver.customTeam.hiredDrivers.map((hd, idx) => (
                        <div key={hd.id} className="bg-[#191924] p-2 rounded-xl border border-white/10">
                          <div className="text-[9px] text-[#8e8e9c] uppercase">Carro #{idx + 1}</div>
                          <div className="font-bold text-white truncate">{hd.name}</div>
                          <div className="text-[10px] text-[#e6ff55]">Contrato: {hd.contract.yearsRemaining} temp.</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => promoteCategory(nextCat)}
                    className="w-full min-h-[48px] py-3.5 px-6 bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase rounded-2xl text-sm sm:text-base transition-all cursor-pointer shadow-lg shadow-[#e6ff55]/25"
                  >
                    {driver.category === 'f1'
                      ? `INICIAR NOVA TEMPORADA NA F1 COM ${driver.customTeam.teamName}`
                      : `PROMOVER ${driver.customTeam.teamName} PARA A ${nextCat.toUpperCase()}`}
                  </button>
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 custom-scrollbar">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-left">
                    {availableTeams.map(t => {
                      const bonusBadges = getTeamBonusBadges(t);
                      return (
                        <div
                          key={t.id}
                          onClick={() => promoteCategory(nextCat, t.id)}
                          className="bg-[#070709] hover:bg-[#191926] border border-white/10 hover:border-[#e6ff55] rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 transition-all cursor-pointer group shadow-lg"
                        >
                          {/* Header: Team Name & Car Performance */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[9px] font-mono uppercase text-[#8e8e9c] block">
                                Escuderia Oficial {nextCat.toUpperCase()}
                              </span>
                              <h4
                                className="text-sm sm:text-base font-display font-black italic uppercase truncate"
                                style={{ color: t.color }}
                              >
                                {t.name}
                              </h4>
                            </div>
                            <div className="text-right font-mono shrink-0">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-white border border-white/15 block">
                                Carro {t.carPerformance}
                              </span>
                              <span className="text-[9px] text-[#8e8e9c] block mt-0.5">
                                Conf. {t.reliability}%
                              </span>
                            </div>
                          </div>

                          {/* NEW TEAM CAR SHOWCASE */}
                          <div className="bg-[#12121a] border border-white/5 rounded-xl p-2.5 flex items-center justify-center h-20 sm:h-24 overflow-hidden relative">
                            <CategoryCarVector
                              category={nextCat}
                              teamColor={t.color}
                              secondaryColor="#ffffff"
                              helmetColor={driver.helmetColor}
                              className="w-full max-w-[190px] h-14 sm:h-16 object-contain group-hover:scale-105 transition-transform"
                            />
                          </div>

                          {/* Team Specialty & Attribute Bonuses */}
                          <div className="space-y-1.5">
                            <div className="text-[10px] font-mono text-emerald-400 font-bold truncate" title={t.bonusType}>
                              ★ {t.bonusType}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {bonusBadges.map(b => (
                                <span
                                  key={b.key}
                                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${b.colorClass}`}
                                >
                                  +{b.val} {b.label} ({b.short})
                                </span>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              promoteCategory(nextCat, t.id);
                            }}
                            className="w-full min-h-[38px] py-2 px-3 bg-[#191924] group-hover:bg-[#e6ff55] group-hover:text-black text-[#e6ff55] font-display font-black italic uppercase rounded-xl text-xs transition-all cursor-pointer border border-[#e6ff55]/40 text-center"
                          >
                            ASSINAR COM {t.name}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        );
      })()}

      {/* SEASON FAILED TO REACH TOP 3 MODAL (ALSO SHOWS TEAMS, CARS & BONUSES FOR NEXT SEASON) */}
      {gameState === 'season_failed' && driver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/92 backdrop-blur-md overflow-hidden">
          <motion.div 
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-4xl w-full max-h-[96vh] bg-[#14141c] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl text-center my-auto flex flex-col justify-between gap-3.5 overflow-hidden"
          >
            <div className="space-y-1 shrink-0">
              <div className="w-10 h-10 bg-[#ff5f8f]/20 text-[#ff5f8f] rounded-2xl flex items-center justify-center mx-auto border border-[#ff5f8f]/30">
                <AlertTriangle className="w-5 h-5" />
              </div>

              <h3 className="text-lg sm:text-2xl font-display font-black italic uppercase text-white leading-tight">
                FIM DA TEMPORADA {currentSeason} · {seasonEndRank}º LUGAR ({driver.category.toUpperCase()})
              </h3>
              <p className="text-[#8e8e9c] text-xs leading-relaxed font-mono">
                {isTeamCareerMode && driver.customTeam
                  ? `Apenas o Top 3 do Mundial de Construtores sobe de categoria. Continue evoluindo sua fábrica e seus pilotos para a Temporada ${currentSeason + 1}!`
                  : `Apenas o Top 3 sobe de categoria. Escolha sua equipe para a Temporada ${currentSeason + 1} (veja o carro e os bônus de cada escuderia):`}
              </p>
            </div>

            {/* End of Season Complete Summary */}
            <div className="bg-[#070709] p-2.5 rounded-2xl border border-white/5 text-left font-mono text-xs shrink-0">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-[#191924] p-1.5 rounded-xl border border-white/5">
                  <div className="text-[8px] text-[#8e8e9c] uppercase">Pos Final</div>
                  <div className="text-xs font-display font-black italic text-white">{seasonEndRank}º</div>
                </div>
                <div className="bg-[#191924] p-1.5 rounded-xl border border-white/5">
                  <div className="text-[8px] text-[#8e8e9c] uppercase">Pontos</div>
                  <div className="text-xs font-display font-black italic text-[#e6ff55]">{playerPoints} pts</div>
                </div>
                <div className="bg-[#191924] p-1.5 rounded-xl border border-white/5">
                  <div className="text-[8px] text-[#8e8e9c] uppercase">Vitórias</div>
                  <div className="text-xs font-display font-black italic text-white">
                    {isTeamCareerMode && driver.customTeam
                      ? constructorStandings.find(t => t.teamId === driver.customTeam?.teamId)?.wins || 0
                      : currentPlayerStanding?.wins || 0}V
                  </div>
                </div>
                <div className="bg-[#191924] p-1.5 rounded-xl border border-white/5">
                  <div className="text-[8px] text-[#8e8e9c] uppercase">Déficit Top 3</div>
                  <div className="text-xs font-display font-black italic text-[#ff5f8f]">
                    -{Math.max(1, thirdPlacePoints - playerPoints)} pts
                  </div>
                </div>
              </div>
            </div>

            {/* CHOOSE TEAM FOR NEXT SEASON WITH CAR & BONUSES */}
            {isTeamCareerMode && driver.customTeam ? (
              <div className="bg-[#070709] border border-white/10 rounded-2xl p-4 flex flex-col items-center gap-3">
                <CategoryCarVector
                  category={driver.category}
                  teamColor={driver.customTeam.primaryColor}
                  secondaryColor={driver.customTeam.secondaryColor}
                  helmetColor={driver.customTeam.hiredDrivers[0]?.helmetColor || driver.helmetColor}
                  className="w-full max-w-[220px] h-16 object-contain"
                />
                <button
                  type="button"
                  onClick={() => retryCategorySeason()}
                  className="w-full min-h-[46px] py-3 px-6 bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase rounded-2xl text-sm transition-all cursor-pointer"
                >
                  INICIAR TEMPORADA {currentSeason + 1} COM {driver.customTeam.teamName}
                </button>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto pr-1 custom-scrollbar">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                  {TEAMS.filter(t => t.category === driver.category).map(t => {
                    const bonusBadges = getTeamBonusBadges(t);
                    const isCurrentTeam = t.id === driver.teamId;
                    return (
                      <div
                        key={t.id}
                        onClick={() => retryCategorySeason(t.id)}
                        className={`bg-[#070709] hover:bg-[#191926] border rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 transition-all cursor-pointer group shadow-lg ${
                          isCurrentTeam ? 'border-[#e6ff55]/60' : 'border-white/10 hover:border-[#e6ff55]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[9px] font-mono uppercase text-[#8e8e9c] block">
                              {isCurrentTeam ? 'Sua Equipe Atual' : `Proposta ${driver.category.toUpperCase()}`}
                            </span>
                            <h4
                              className="text-sm sm:text-base font-display font-black italic uppercase truncate"
                              style={{ color: t.color }}
                            >
                              {t.name}
                            </h4>
                          </div>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/10 text-white border border-white/15 shrink-0">
                            Carro {t.carPerformance}
                          </span>
                        </div>

                        <div className="bg-[#12121a] border border-white/5 rounded-xl p-2.5 flex items-center justify-center h-20 overflow-hidden">
                          <CategoryCarVector
                            category={driver.category}
                            teamColor={t.color}
                            secondaryColor="#ffffff"
                            helmetColor={driver.helmetColor}
                            className="w-full max-w-[180px] h-14 object-contain group-hover:scale-105 transition-transform"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-[10px] font-mono text-emerald-400 font-bold truncate" title={t.bonusType}>
                            ★ {t.bonusType}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {bonusBadges.map(b => (
                              <span
                                key={b.key}
                                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${b.colorClass}`}
                              >
                                +{b.val} {b.label} ({b.short})
                              </span>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            retryCategorySeason(t.id);
                          }}
                          className="w-full min-h-[38px] py-2 px-3 bg-[#191924] group-hover:bg-[#e6ff55] group-hover:text-black text-[#e6ff55] font-display font-black italic uppercase rounded-xl text-xs transition-all cursor-pointer border border-[#e6ff55]/40 text-center"
                        >
                          {isCurrentTeam ? `RENOVAR COM ${t.shortName}` : `ASSINAR COM ${t.shortName}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* IN-GARAGE CHOOSE NEW TEAM MODAL (SHOWS NEW TEAM CAR & BONUSES FOR EACH TEAM) */}
      {isChoosingTeamModalOpen && driver && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-2.5 sm:p-4 bg-black/90 backdrop-blur-md overflow-hidden">
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-4xl w-full max-h-[94vh] bg-[#14141c] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col justify-between gap-3.5 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#e6ff55] font-bold">
                  ESCUDERIAS OFICIAIS // CATEGORIA {driver.category.toUpperCase()}
                </span>
                <h3 className="text-lg sm:text-xl font-display font-black italic uppercase text-white">
                  ESCOLHER NOVA EQUIPE & COMPARAR BÔNUS DE CARRO
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsChoosingTeamModalOpen(false)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#191924] hover:bg-[#252534] text-white font-mono text-xs font-bold border border-white/10 cursor-pointer"
              >
                FECHAR ✕
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pr-1 custom-scrollbar">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-left">
                {TEAMS.filter(t => t.category === driver.category).map(t => {
                  const bonusBadges = getTeamBonusBadges(t);
                  const isCurrentTeam = t.id === driver.teamId;
                  return (
                    <div
                      key={t.id}
                      onClick={() => handleSwitchTeamInCategory(t.id)}
                      className={`bg-[#070709] hover:bg-[#191926] border rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 transition-all cursor-pointer group shadow-lg ${
                        isCurrentTeam
                          ? 'border-[#e6ff55] ring-1 ring-[#e6ff55]/40'
                          : 'border-white/10 hover:border-[#e6ff55]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[9px] font-mono uppercase text-[#8e8e9c] block">
                            {isCurrentTeam ? '★ Equipe Atual' : `Escuderia ${driver.category.toUpperCase()}`}
                          </span>
                          <h4
                            className="text-sm sm:text-base font-display font-black italic uppercase truncate"
                            style={{ color: t.color }}
                          >
                            {t.name}
                          </h4>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-white border border-white/15 block">
                            Carro {t.carPerformance}
                          </span>
                          <span className="text-[9px] text-[#8e8e9c] block mt-0.5">
                            Conf. {t.reliability}%
                          </span>
                        </div>
                      </div>

                      <div className="bg-[#12121a] border border-white/5 rounded-xl p-2.5 flex items-center justify-center h-20 sm:h-24 overflow-hidden">
                        <CategoryCarVector
                          category={driver.category}
                          teamColor={t.color}
                          secondaryColor="#ffffff"
                          helmetColor={driver.helmetColor}
                          className="w-full max-w-[190px] h-14 sm:h-16 object-contain group-hover:scale-105 transition-transform"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[10px] font-mono text-emerald-400 font-bold truncate" title={t.bonusType}>
                          ★ {t.bonusType}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {bonusBadges.map(b => (
                            <span
                              key={b.key}
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${b.colorClass}`}
                            >
                              +{b.val} {b.label} ({b.short})
                            </span>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSwitchTeamInCategory(t.id);
                        }}
                        className={`w-full min-h-[38px] py-2 px-3 font-display font-black italic uppercase rounded-xl text-xs transition-all cursor-pointer border text-center ${
                          isCurrentTeam
                            ? 'bg-[#e6ff55] text-black border-[#e6ff55]'
                            : 'bg-[#191924] group-hover:bg-[#e6ff55] group-hover:text-black text-[#e6ff55] border-[#e6ff55]/40'
                        }`}
                      >
                        {isCurrentTeam ? 'EQUIPE ATUAL (SELECIONADA)' : `ESCOLHER ${t.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* SETTINGS MODAL COMPONENT */}
      <SettingsModal
        isOpen={isSettingsOpen}
        settings={gameSettings}
        onSave={handleSaveSettings}
        onClose={() => setIsSettingsOpen(false)}
        onReturnToSlots={handleSaveAndReturnToMenu}
        currentUser={currentUser}
        cloudSyncStatus={cloudSyncStatus}
        lastCloudSyncAt={lastCloudSyncAt}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
        onForceCloudSync={handleForceCloudSync}
      />

      {/* NEW DRIVER BRIEF TUTORIAL MODAL (OPENS AUTOMATICALLY WHEN CREATING A NEW DRIVER, SKIPPABLE ANYTIME) */}
      <NewDriverTutorialModal
        isOpen={isTutorialOpen}
        driverName={driver?.name || 'Piloto'}
        onClose={() => setIsTutorialOpen(false)}
      />

      </div>
    </div>
  );
}
