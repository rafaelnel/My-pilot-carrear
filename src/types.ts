export type MotorsportCategory = 'kart' | 'f3' | 'f2' | 'f1';

export type TireCompound = 'Macio' | 'Médio' | 'Duro' | 'Chuva Leve' | 'Chuva Pesada';

export type RaceMode = 'rapido' | 'estrategico' | 'profissional';

export type ErsMode = 'save' | 'neutral' | 'attack';

export type TrackFlagState = 'green' | 'yellow' | 'sc';

export type TireTempState = 'cold' | 'optimal' | 'hot';

export type HelmetPattern =
  | 'classic'
  | 'stripes'
  | 'chevron'
  | 'geometric'
  | 'checkered'
  | 'lightning'
  | 'split'
  | 'apex';

export interface DriverAttributes {
  speed: number;
  technique: number;
  combat: number;
  focus: number;
  strategy: number;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  color: string;
  secondaryColor?: string;
  category: MotorsportCategory;
  carPerformance: number; 
  reliability: number;     
  bonusType: string;
  prestige: number;        
  attributeBonuses?: Partial<DriverAttributes>;
}

export type DrivingStyleMode = 'conservador' | 'equilibrado' | 'agressivo';

export interface CategoryMechanicsRule {
  category: MotorsportCategory;
  label: string;
  badgeLabel: string;
  summaryText: string;
  hasPitStops: boolean;
  hasPitModeChoice: boolean;
  hasSafetyCar: boolean;
  hasTireTemp: boolean;
  hasErs: boolean;
  allowedCompounds: TireCompound[];
  allowedDrivingStyles: DrivingStyleMode[];
  tireDisplayNames?: Partial<Record<TireCompound, string>>;
  tireShortCodes?: Partial<Record<TireCompound, string>>;
}

export type WeatherCondition = 'Seco' | 'Nublado' | 'Chuva' | 'Chuva Leve' | 'Chuva Pesada';
export type TimeOfDay = 'manha' | 'tarde' | 'noite';

export interface Track {
  id: string;
  name: string;
  country: string;
  circuit: string;
  category: MotorsportCategory;
  laps: number;
  realLaps: number;
  weather: WeatherCondition;
  timeOfDay?: TimeOfDay;
  difficulty: number;
  characteristics: string;
  profileType: 'Alta Velocidade (Retas)' | 'Técnico (Muitas Curvas)' | 'Misto Equilibrado' | 'Travado (Rua)';
  straightWeight: number; // 0.1 to 0.6
  cornerWeight: number;   // 0.1 to 0.6
  defenseWeight: number;  // 0.1 to 0.5
  tireAbrasion: number;   // 0.85 to 1.25 multiplier
  baseLapSec?: number;    // Tempo base fictício de 1 volta seca (s) por circuito/categoria
  lapDurationMs?: number; // Duração visual real de 1 volta em 1x (ms) proporcional ao circuito
  svgPath: string;        // SVG path d string in a 300x180 viewBox
}

export interface SeasonHistoryEntry {
  season: number;
  category: MotorsportCategory;
  teamId: string;
  teamName: string;
  teamColor: string;
  finalPosition: number;
  wins: number;
  podiums: number;
  points: number;
  promoted: boolean;
}

export type SponsorDifficulty = 'facil' | 'media' | 'dificil';

export type SponsorObjectiveType = 
  | 'season_podiums'      // Conquistar X pódios na temporada
  | 'season_wins'         // Vencer X corridas na temporada
  | 'season_points'       // Conquistar X pontos no campeonato mundial
  | 'season_top_pos'      // Terminar a temporada no Top X (ex: Top 3, Top 5)
  | 'beat_rival_season'   // Terminar a temporada à frente do Rival no Mundial
  | 'points_finishes'     // Pontuar (Top 10) em pelo menos X corridas da temporada
  | 'clean_season_stints'; // Completar X corridas com no máximo 1 pit stop

export interface SponsorContract {
  id: string;
  name: string;
  brand: string;
  logo: string;
  tier: 'local' | 'regional' | 'global';
  difficulty: SponsorDifficulty;
  category: MotorsportCategory | 'all';
  objectiveType: SponsorObjectiveType;
  targetValue: number;
  targetRivalName?: string;
  title: string;
  description: string;
  rewardMoney: number; // Em Milhões ($ M) - Bônus de fim de temporada
  rewardXp: number;    // Pontos de Treino (XP) - Bônus de fim de temporada
  perRaceRetainer?: number; // Estipêndio fixo pago por corrida ($ M)
  currentProgress?: number; // Progresso atual na temporada
  isCompleted?: boolean;
}

export interface SeasonAutosave {
  season: number;
  category: MotorsportCategory;
  teamId: string;
  attributes: DriverAttributes;
  money: number;
  reputation: number;
  savedAt: string;
}

export interface GameSettings {
  soundEnabled: boolean;
  soundVolume: number;
  isWidescreenMode: boolean;
  simulationSpeed: 1 | 2 | 3;
  autosaveNotifications: boolean;
  aiDifficulty: 'Normal' | 'Desafiador' | 'Hardcore';
}

export type AttributePreference =
  | 'equilibrado'
  | 'speed'
  | 'technique'
  | 'combat'
  | 'focus'
  | 'strategy';

export interface TeamContractDriver {
  id: string;
  name: string;
  nationality: string;
  age: number;
  helmetColor: string;
  helmetSecondaryColor: string;
  helmetPattern?: HelmetPattern;
  helmetAccentColor?: string;
  helmetVisorColor?: string;
  attributes: DriverAttributes;
  potential: number;
  xpProgress: number; // 0..100; at 100, driver gains attribute points
  attributePreference?: AttributePreference;
  lastRaceGrowth?: Partial<DriverAttributes>;
  lastRaceXpBreakdown?: string;
  contract: {
    salaryPerSeason: number; // $M per season
    yearsRemaining: number;  // 1..3 seasons
    buyoutFee: number;       // $M termination penalty
    signedSeason: number;
  };
  seasonStats: {
    points: number;
    wins: number;
    podiums: number;
    poles: number;
  };
}

export interface TeamDepartments {
  motor: number;        // 1..10: Velocidade de Reta & Potência
  aero: number;         // 1..10: Curvas & Ultrapassagem
  chassi: number;       // 1..10: Menor Desgaste de Pneu & Confiabilidade
  box: number;          // 1..10: Tempo de Pit Stop & Segurança da Equipe
  centroTreino: number; // 1..10: Velocidade de Evolução dos 2 Pilotos Contratados
}

export interface CustomTeamCareerData {
  teamId: string;
  teamName: string;
  shortName: string;
  founderName: string;
  nationality: string;
  primaryColor: string;
  secondaryColor: string;
  hiredDrivers: [TeamContractDriver, TeamContractDriver];
  departments: TeamDepartments;
}

export interface Driver {
  id: number; // Slot 1, 2, 3, 4
  careerMode?: 'driver' | 'team';
  customTeam?: CustomTeamCareerData;
  name: string;
  nationality: string;
  helmetColor: string;
  helmetSecondaryColor?: string;
  helmetPattern?: HelmetPattern;
  helmetAccentColor?: string;
  helmetVisorColor?: string;
  category: MotorsportCategory;
  teamId: string;
  attributes: DriverAttributes;
  lockedAttributes: DriverAttributes;
  reputation: number; 
  money: number;      
  careerStats: {
    seasons: number;
    races: number;
    wins: number;
    podiums: number;
    poles: number;
    championships: number;
    points: number;
  };
  seasonHistory: SeasonHistoryEntry[];
  seasonAutosaves?: SeasonAutosave[]; // Autosaves automáticos ao início de todo novo ano
  // Slot persistence data
  currentSeason?: number;
  currentRaceIndex?: number;
  trainingPoints?: number;
  savedDriverStandings?: DriverStanding[];
  savedConstructorStandings?: ConstructorStanding[];
  activeSponsors?: SponsorContract[];
  seasonGoals?: SponsorContract[];
  sponsorshipEarnings?: {
    money: number;
    xp: number;
    completedCount: number;
  };
  claimedMilestones?: string[]; // IDs das conquistas resgatadas
  raceMode?: RaceMode; // Modo de corrida selecionado na carreira (Rápido ou Estratégico)
  attributePreference?: AttributePreference; // Preferência de atributo para evolução automática de XP
  autoEvolveXp?: boolean; // Se verdadeiro (padrão), distribui XP automaticamente após cada corrida
  seasonAttributeHistory?: Record<number, DriverAttributes>; // Evolução dos atributos por etapa da temporada (0 = Início, 1..5 = Etapas)
  lastSaved?: string;
}

export type MilestoneConditionType =
  | 'podiums'        // Total de pódios na carreira
  | 'poles'          // Total de pole positions na carreira
  | 'wins'           // Total de vitórias na carreira
  | 'races'          // Total de corridas disputadas na carreira
  | 'championships'  // Títulos de campeonato conquistados
  | 'driver_ovr'     // Média OVR dos atributos do piloto
  | 'money'          // Saldo bancário em milhões ($ M)
  | 'category_f1';   // Alcançar a Fórmula 1

export interface CareerMilestone {
  id: string;
  title: string;
  description: string;
  conditionType: MilestoneConditionType;
  targetValue: number;
  rewardMoney: number; // Em Milhões ($ M)
  rewardXp: number;    // Pontos de Treino (XP)
  categoryTag: 'Vitórias & Pódios' | 'Evolução & Títulos' | 'Experiência & Riqueza';
}

export interface RivalDriver {
  name: string;
  nationality: string;
  category: MotorsportCategory;
  teamId: string;
  ovr: number;
  speed: number;
  technique: number;
  combat: number;
  focus: number;
  strategy: number;
}

export interface QualifyingResult {
  driverName: string;
  teamId: string;
  lapTime: string; 
  rawTime: number; 
  isPlayer: boolean;
  playerCarSlot?: 1 | 2;
  helmetColor?: string;
  helmetSecondaryColor?: string;
}

export type CarTrafficState = 'RACING' | 'FOLLOWING' | 'OVERTAKING' | 'IN_PIT' | 'DNF';

export interface LiveRaceCar {
  driverName: string;
  teamId: string;
  pos: number;
  prevPos: number;
  startGridPos: number;
  isPlayer: boolean;
  playerCarSlot?: 1 | 2;
  gap: string;
  gapSeconds?: number;
  prevGapSeconds?: number;
  referenceLapSeconds?: number;
  cumulativeTime: number;
  lastLapTime: string;
  bestLapSeconds: number;
  bestLapTimeStr: string;
  overtakesCount: number;
  tireHealth: number;       // 0 to 100
  tireCompound: TireCompound;
  pitStops: number;
  inPit: boolean;
  pitPenaltySeconds?: number;
  speedStat: number;
  techniqueStat: number;
  combatStat: number;
  focusStat: number;
  strategyStat: number;
  currentStyle?: DrivingStyleMode;
  carPerf: number;
  statusTag?: string;       // e.g. '⬆️ +1', '🔧 BOX', '🛡️ DEF'
  dnf?: boolean;
  dnfReason?: 'Acidente (Derrapagem)' | 'Acidente (Ultrapassagem)' | 'Falha no Motor';
  dnfDetail?: string;
  willFailEngineLap?: number;
  aggressiveRainLaps?: number;
  tireTempC?: number;
  helmetColor?: string;
  helmetSecondaryColor?: string;
  // Continuous real-time physics state (Single Source of Truth)
  totalProgress?: number;
  currentSpeed?: number;
  laneOffset?: number;
  targetLane?: number;
  trafficState?: CarTrafficState;
  pitPhase?: 'none' | 'entering' | 'stopping' | 'stopped' | 'exiting';
  pitProgress?: number;
  hasCrossedFinish?: boolean;
}

export interface RaceEvent {
  lap: number;
  description: string;
  type: 'overtake' | 'defense' | 'incident' | 'pit' | 'weather' | 'normal';
  attackerName?: string;
  defenderName?: string;
  attackerTeamId?: string;
  defenderTeamId?: string;
  isPlayerInvolved?: boolean;
  newPosition?: number;
  intensity?: 'mild' | 'intense' | 'extreme';
}

export interface ConstructorStanding {
  teamId: string;
  points: number;
  wins: number;
}

export interface DriverStanding {
  driverName: string;
  teamId: string;
  points: number;
  wins: number;
  podiums: number;
}
