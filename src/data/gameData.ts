import {
  Team,
  Track,
  RivalDriver,
  SponsorContract,
  TireCompound,
  CareerMilestone,
  MotorsportCategory,
  CategoryMechanicsRule,
  TimeOfDay,
  RaceMode,
  WeatherCondition,
  TrackFlagState,
  TeamContractDriver,
  TeamDepartments,
  CustomTeamCareerData,
  DriverAttributes,
} from '../types';

export const getTimeOfDayMeta = (timeOfDay: TimeOfDay = 'tarde') => {
  if (timeOfDay === 'manha') {
    return {
      id: 'manha' as TimeOfDay,
      label: 'Manhã',
      icon: '🌅',
      clock: '09:30',
      badgeClass: 'bg-amber-400/15 text-amber-200 border-amber-400/40',
    };
  }
  if (timeOfDay === 'noite') {
    return {
      id: 'noite' as TimeOfDay,
      label: 'Noite',
      icon: '🌙',
      clock: '20:30',
      badgeClass: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/50',
    };
  }
  return {
    id: 'tarde' as TimeOfDay,
    label: 'Tarde',
    icon: '☀️',
    clock: '15:00',
    badgeClass: 'bg-sky-400/15 text-sky-200 border-sky-400/40',
  };
};

export const CATEGORY_RULES: Record<MotorsportCategory, CategoryMechanicsRule> = {
  kart: {
    category: 'kart',
    label: 'Karting',
    badgeLabel: 'KART',
    summaryText: '🏁 Sprint Direta · Sem Pit Stop · Slick/Chuva Kart · Ritmo Seguro/Equilibrado/Agressivo',
    hasPitStops: false,
    hasPitModeChoice: false,
    hasSafetyCar: false,
    hasTireTemp: false,
    hasErs: false,
    allowedCompounds: ['Médio', 'Chuva Leve'],
    allowedDrivingStyles: ['conservador', 'equilibrado', 'agressivo'],
    tireDisplayNames: {
      Médio: 'Slick Kart',
      'Chuva Leve': 'Chuva Kart',
    },
    tireShortCodes: {
      Médio: 'SLK',
      'Chuva Leve': 'CHV',
    },
  },
  f3: {
    category: 'f3',
    label: 'Fórmula 3',
    badgeLabel: 'F3',
    summaryText: '🔧 Desbloqueia Pit Stops (13.5s) · Macio, Médio e Chuva · Ritmo Completo',
    hasPitStops: true,
    hasPitModeChoice: false,
    hasSafetyCar: false,
    hasTireTemp: false,
    hasErs: false,
    allowedCompounds: ['Macio', 'Médio', 'Chuva Leve'],
    allowedDrivingStyles: ['conservador', 'equilibrado', 'agressivo'],
    tireDisplayNames: {
      'Chuva Leve': 'Chuva F3',
    },
  },
  f2: {
    category: 'f2',
    label: 'Fórmula 2',
    badgeLabel: 'F2',
    summaryText: '🌡️ 5 Compostos · Temperatura de Pneu · Box Seguro/Rápido · Ritmo Completo',
    hasPitStops: true,
    hasPitModeChoice: true,
    hasSafetyCar: false,
    hasTireTemp: true,
    hasErs: false,
    allowedCompounds: ['Macio', 'Médio', 'Duro', 'Chuva Leve', 'Chuva Pesada'],
    allowedDrivingStyles: ['conservador', 'equilibrado', 'agressivo'],
  },
  f1: {
    category: 'f1',
    label: 'Fórmula 1',
    badgeLabel: 'F1',
    summaryText: '👑 Experiência Completa · 5 Compostos, ERS, Temperatura, Ritmo Total & Safety Car',
    hasPitStops: true,
    hasPitModeChoice: true,
    hasSafetyCar: true,
    hasTireTemp: true,
    hasErs: true,
    allowedCompounds: ['Macio', 'Médio', 'Duro', 'Chuva Leve', 'Chuva Pesada'],
    allowedDrivingStyles: ['conservador', 'equilibrado', 'agressivo'],
  },
};

export const getCategoryTireLabel = (
  compound: TireCompound,
  category?: MotorsportCategory
): string => {
  if (!category) return compound;
  return CATEGORY_RULES[category]?.tireDisplayNames?.[compound] || compound;
};

export const getCategoryTireShortCode = (
  compound: TireCompound,
  category?: MotorsportCategory
): string => {
  if (category && CATEGORY_RULES[category]?.tireShortCodes?.[compound]) {
    return CATEGORY_RULES[category].tireShortCodes![compound]!;
  }
  if (compound === 'Macio') return 'S';
  if (compound === 'Médio') return 'M';
  if (compound === 'Duro') return 'H';
  if (compound === 'Chuva Leve') return 'CL';
  return 'CP';
};

export const TEAMS: Team[] = [
  // ================= KART TEAMS (10 EQUIPES · 2 PILOTOS POR EQUIPE) =================
  {
    id: 'kart_birel',
    name: 'Birex ART Karting',
    shortName: 'BRX',
    color: '#3b82f6',
    secondaryColor: '#ef4444',
    category: 'kart',
    carPerformance: 52,
    reliability: 95,
    bonusType: 'Agilidade Técnica em Curvas',
    prestige: 2,
    attributeBonuses: { technique: 2, combat: 1 },
  },
  {
    id: 'kart_crg',
    name: 'CRX Racing Team',
    shortName: 'CRX',
    color: '#ef4444',
    secondaryColor: '#111827',
    category: 'kart',
    carPerformance: 52,
    reliability: 93,
    bonusType: 'Aceleração & Combate Inicial',
    prestige: 2,
    attributeBonuses: { combat: 2, speed: 1 },
  },
  {
    id: 'kart_tony',
    name: 'Toni Kart Official',
    shortName: 'TNI',
    color: '#10b981',
    secondaryColor: '#f8fafc',
    category: 'kart',
    carPerformance: 53,
    reliability: 94,
    bonusType: 'Estabilidade em Chassi & Foco',
    prestige: 2,
    attributeBonuses: { focus: 2, combat: 1 },
  },
  {
    id: 'kart_kosmic',
    name: 'Kosmic Mercury Kart',
    shortName: 'KSM',
    color: '#a855f7',
    secondaryColor: '#ec4899',
    category: 'kart',
    carPerformance: 51,
    reliability: 93,
    bonusType: 'Tração em Saída & Foco',
    prestige: 2,
    attributeBonuses: { speed: 2, focus: 1 },
  },
  {
    id: 'kart_exprit',
    name: 'Exprit Noesis Kart',
    shortName: 'EXP',
    color: '#f97316',
    secondaryColor: '#1e293b',
    category: 'kart',
    carPerformance: 51,
    reliability: 92,
    bonusType: 'Frenagem Tardia & Técnica',
    prestige: 1,
    attributeBonuses: { technique: 2, combat: 1 },
  },
  {
    id: 'kart_sodi',
    name: 'Sodi Sigma Karting',
    shortName: 'SOD',
    color: '#eab308',
    secondaryColor: '#0f172a',
    category: 'kart',
    carPerformance: 50,
    reliability: 94,
    bonusType: 'Combate & Defesa de Traçado',
    prestige: 1,
    attributeBonuses: { combat: 2, focus: 1 },
  },
  {
    id: 'kart_parolin',
    name: 'Parolin Factory Kart',
    shortName: 'PAR',
    color: '#06b6d4',
    secondaryColor: '#f8fafc',
    category: 'kart',
    carPerformance: 50,
    reliability: 92,
    bonusType: 'Equilíbrio & Gestão de Stint',
    prestige: 1,
    attributeBonuses: { focus: 2, strategy: 1 },
  },
  {
    id: 'kart_kr',
    name: 'KR Republic Motorsport',
    shortName: 'KRM',
    color: '#84cc16',
    secondaryColor: '#111827',
    category: 'kart',
    carPerformance: 52,
    reliability: 93,
    bonusType: 'Velocidade de Reta & Técnica',
    prestige: 2,
    attributeBonuses: { speed: 2, technique: 1 },
  },
  {
    id: 'kart_praga',
    name: 'Praga Dark Kart',
    shortName: 'PRG',
    color: '#38bdf8',
    secondaryColor: '#1e3a8a',
    category: 'kart',
    carPerformance: 49,
    reliability: 91,
    bonusType: 'Arrancada & Gestão Tática',
    prestige: 1,
    attributeBonuses: { combat: 2, strategy: 1 },
  },
  {
    id: 'kart_maranello',
    name: 'Maranello Corse Kart',
    shortName: 'MRN',
    color: '#f43f5e',
    secondaryColor: '#facc15',
    category: 'kart',
    carPerformance: 49,
    reliability: 91,
    bonusType: 'Combate Roda a Roda & Reta',
    prestige: 1,
    attributeBonuses: { technique: 2, speed: 1 },
  },

  // ================= F3 TEAMS (10 EQUIPES · 2 PILOTOS POR EQUIPE) =================
  {
    id: 'f3_prema',
    name: 'Prima Racing F3',
    shortName: 'PRI',
    color: '#e10600',
    secondaryColor: '#f8fafc',
    category: 'f3',
    carPerformance: 73,
    reliability: 91,
    bonusType: 'Equilíbrio, Foco & Ritmo de Traçado',
    prestige: 4,
    attributeBonuses: { focus: 3, speed: 2 },
  },
  {
    id: 'f3_trident',
    name: 'Tridente F3',
    shortName: 'TRD',
    color: '#0284c7',
    secondaryColor: '#facc15',
    category: 'f3',
    carPerformance: 72,
    reliability: 91,
    bonusType: 'Acerto de Reta & Combate',
    prestige: 4,
    attributeBonuses: { speed: 3, combat: 2 },
  },
  {
    id: 'f3_art',
    name: 'ARC Grand Prix F3',
    shortName: 'ARC',
    color: '#8b5cf6',
    secondaryColor: '#f8fafc',
    category: 'f3',
    carPerformance: 71,
    reliability: 90,
    bonusType: 'Técnica em Curvas & Chuva',
    prestige: 3,
    attributeBonuses: { technique: 3, focus: 2 },
  },
  {
    id: 'f3_campos',
    name: 'Campas Junior F3',
    shortName: 'CMP',
    color: '#eab308',
    secondaryColor: '#111827',
    category: 'f3',
    carPerformance: 71,
    reliability: 89,
    bonusType: 'Gestão de Pneus & Estratégia',
    prestige: 3,
    attributeBonuses: { strategy: 3, combat: 2 },
  },
  {
    id: 'f3_hitech',
    name: 'HiTech Pulse F3',
    shortName: 'HIT',
    color: '#cbd5e1',
    secondaryColor: '#ef4444',
    category: 'f3',
    carPerformance: 70,
    reliability: 90,
    bonusType: 'Combate de Largada & Técnica',
    prestige: 3,
    attributeBonuses: { combat: 3, technique: 2 },
  },
  {
    id: 'f3_mp',
    name: 'NP Junior Motorsport F3',
    shortName: 'NPM',
    color: '#fb923c',
    secondaryColor: '#1e293b',
    category: 'f3',
    carPerformance: 70,
    reliability: 89,
    bonusType: 'Traçado Técnico & Velocidade',
    prestige: 3,
    attributeBonuses: { technique: 3, speed: 2 },
  },
  {
    id: 'f3_var',
    name: 'Van Amersfoort F3',
    shortName: 'VAR',
    color: '#10b981',
    secondaryColor: '#0f172a',
    category: 'f3',
    carPerformance: 69,
    reliability: 88,
    bonusType: 'Velocidade em Curvas de Alta',
    prestige: 3,
    attributeBonuses: { speed: 3, focus: 1 },
  },
  {
    id: 'f3_rodin',
    name: 'Rodin Carlin F3',
    shortName: 'ROD',
    color: '#22d3ee',
    secondaryColor: '#0f172a',
    category: 'f3',
    carPerformance: 69,
    reliability: 88,
    bonusType: 'Combate Sólido & Estratégia',
    prestige: 3,
    attributeBonuses: { combat: 3, strategy: 2 },
  },
  {
    id: 'f3_aix',
    name: 'AIX Performance F3',
    shortName: 'AIX',
    color: '#f43f5e',
    secondaryColor: '#111827',
    category: 'f3',
    carPerformance: 68,
    reliability: 87,
    bonusType: 'Sprint Inicial & Ataque',
    prestige: 2,
    attributeBonuses: { combat: 3, speed: 1 },
  },
  {
    id: 'f3_jenzer',
    name: 'Jenzer Swiss F3',
    shortName: 'JNZ',
    color: '#3b82f6',
    secondaryColor: '#f8fafc',
    category: 'f3',
    carPerformance: 68,
    reliability: 89,
    bonusType: 'Regularidade, Foco & Estratégia',
    prestige: 2,
    attributeBonuses: { focus: 2, strategy: 2 },
  },

  // ================= F2 TEAMS (10 EQUIPES · 2 PILOTOS POR EQUIPE) =================
  {
    id: 'f2_invicta',
    name: 'Invictus Racing F2',
    shortName: 'INV',
    color: '#f59e0b',
    secondaryColor: '#111827',
    category: 'f2',
    carPerformance: 83,
    reliability: 89,
    bonusType: 'Velocidade Máxima & Foco',
    prestige: 6,
    attributeBonuses: { speed: 3, focus: 2 },
  },
  {
    id: 'f2_mp',
    name: 'NP Motorsport F2',
    shortName: 'NPM',
    color: '#f97316',
    secondaryColor: '#1e293b',
    category: 'f2',
    carPerformance: 82,
    reliability: 88,
    bonusType: 'Combate & Manobras Técnicas',
    prestige: 6,
    attributeBonuses: { combat: 3, technique: 2 },
  },
  {
    id: 'f2_cams',
    name: 'Campas Racing F2',
    shortName: 'CMP',
    color: '#06b6d4',
    secondaryColor: '#0f172a',
    category: 'f2',
    carPerformance: 82,
    reliability: 87,
    bonusType: 'Estratégia & Gestão de Pneus',
    prestige: 6,
    attributeBonuses: { strategy: 3, focus: 2 },
  },
  {
    id: 'f2_prema',
    name: 'Prima Powerteam F2',
    shortName: 'PRI',
    color: '#dc2626',
    secondaryColor: '#f8fafc',
    category: 'f2',
    carPerformance: 82,
    reliability: 89,
    bonusType: 'Equilíbrio Aerodinâmico & Técnica',
    prestige: 6,
    attributeBonuses: { focus: 3, technique: 2 },
  },
  {
    id: 'f2_art',
    name: 'ARC Grand Prix F2',
    shortName: 'ARC',
    color: '#8b5cf6',
    secondaryColor: '#e2e8f0',
    category: 'f2',
    carPerformance: 81,
    reliability: 88,
    bonusType: 'Classificação & Técnica de Curva',
    prestige: 5,
    attributeBonuses: { speed: 3, technique: 2 },
  },
  {
    id: 'f2_hitech',
    name: 'HiTech Pulse-Eight F2',
    shortName: 'HIT',
    color: '#38bdf8',
    secondaryColor: '#0f172a',
    category: 'f2',
    carPerformance: 81,
    reliability: 87,
    bonusType: 'Combate Roda a Roda & Estratégia',
    prestige: 5,
    attributeBonuses: { combat: 3, strategy: 2 },
  },
  {
    id: 'f2_rodin',
    name: 'Rodin Carlin F2',
    shortName: 'ROD',
    color: '#84cc16',
    secondaryColor: '#111827',
    category: 'f2',
    carPerformance: 80,
    reliability: 87,
    bonusType: 'Ritmo de Stint Longo & Pneus',
    prestige: 5,
    attributeBonuses: { strategy: 3, speed: 2 },
  },
  {
    id: 'f2_dams',
    name: 'DAMS Lucas Oil F2',
    shortName: 'DAM',
    color: '#2563eb',
    secondaryColor: '#facc15',
    category: 'f2',
    carPerformance: 80,
    reliability: 88,
    bonusType: 'Estabilidade & Combate Defensivo',
    prestige: 5,
    attributeBonuses: { combat: 3, focus: 2 },
  },
  {
    id: 'f2_trident',
    name: 'Tridente Motorsport F2',
    shortName: 'TRD',
    color: '#6366f1',
    secondaryColor: '#ef4444',
    category: 'f2',
    carPerformance: 79,
    reliability: 86,
    bonusType: 'Velocidade Final em Retas Longas',
    prestige: 5,
    attributeBonuses: { speed: 4, combat: 1 },
  },
  {
    id: 'f2_var',
    name: 'Van Amersfoort F2',
    shortName: 'VAR',
    color: '#ec4899',
    secondaryColor: '#18181b',
    category: 'f2',
    carPerformance: 78,
    reliability: 86,
    bonusType: 'Técnica em Frenagem & Duelo',
    prestige: 5,
    attributeBonuses: { technique: 3, combat: 2 },
  },

  // ================= F1 TEAMS (10 EQUIPES · 2 PILOTOS POR EQUIPE) =================
  {
    id: 'ferrari',
    name: 'Scuderia Ferrucci F1',
    shortName: 'FER',
    color: '#e10600',
    secondaryColor: '#111827',
    category: 'f1',
    carPerformance: 94,
    reliability: 89,
    bonusType: 'Motor V6 Potente (+4 Vel, +3 Téc, +1 Cmb)',
    prestige: 10,
    attributeBonuses: { speed: 4, technique: 3, combat: 1 },
  },
  {
    id: 'mclaren',
    name: 'McLaurin F1 Team',
    shortName: 'MCL',
    color: '#ff8000',
    secondaryColor: '#1e293b',
    category: 'f1',
    carPerformance: 95,
    reliability: 92,
    bonusType: 'Aerodinâmica de Ponta (+4 Téc, +3 Vel, +1 Est)',
    prestige: 10,
    attributeBonuses: { technique: 4, speed: 3, strategy: 1 },
  },
  {
    id: 'redbull',
    name: 'Red Toro Racing F1',
    shortName: 'RTR',
    color: '#1e3a8a',
    secondaryColor: '#facc15',
    category: 'f1',
    carPerformance: 96,
    reliability: 91,
    bonusType: 'Chassi Ágil & Estratégia (+3 Téc, +3 Est, +2 Cmb)',
    prestige: 10,
    attributeBonuses: { technique: 3, strategy: 3, combat: 2 },
  },
  {
    id: 'mercedes',
    name: 'Mercedez-AMG Silver F1',
    shortName: 'MER',
    color: '#2dd4bf',
    secondaryColor: '#1f2937',
    category: 'f1',
    carPerformance: 92,
    reliability: 95,
    bonusType: 'Precisão & Gestão (+4 Foc, +3 Est, +1 Cmb)',
    prestige: 9,
    attributeBonuses: { focus: 4, strategy: 3, combat: 1 },
  },
  {
    id: 'aston',
    name: 'Aston Verde F1 Team',
    shortName: 'ASV',
    color: '#059669',
    secondaryColor: '#bef264',
    category: 'f1',
    carPerformance: 87,
    reliability: 90,
    bonusType: 'Muralha & Tática (+4 Cmb, +3 Est, +1 Foc)',
    prestige: 8,
    attributeBonuses: { combat: 4, strategy: 3, focus: 1 },
  },
  {
    id: 'alpine',
    name: 'Alpen Blue F1 Team',
    shortName: 'ALP',
    color: '#0284c7',
    secondaryColor: '#ec4899',
    category: 'f1',
    carPerformance: 82,
    reliability: 85,
    bonusType: 'Balanço em Curvas (+3 Téc, +2 Vel, +2 Foc)',
    prestige: 7,
    attributeBonuses: { technique: 3, speed: 2, focus: 2 },
  },
  {
    id: 'vcarb',
    name: 'Veloce Cash RB F1',
    shortName: 'VCB',
    color: '#4f46e5',
    secondaryColor: '#f8fafc',
    category: 'f1',
    carPerformance: 81,
    reliability: 86,
    bonusType: 'Combate & Largada (+4 Cmb, +2 Téc, +1 Vel)',
    prestige: 6,
    attributeBonuses: { combat: 4, technique: 2, speed: 1 },
  },
  {
    id: 'williams',
    name: 'Willians Heritage F1',
    shortName: 'WIL',
    color: '#2563eb',
    secondaryColor: '#60a5fa',
    category: 'f1',
    carPerformance: 79,
    reliability: 86,
    bonusType: 'Velocidade Pura em Reta (+5 Vel, +2 Cmb)',
    prestige: 6,
    attributeBonuses: { speed: 5, combat: 2 },
  },
  {
    id: 'haas',
    name: 'Hess American F1',
    shortName: 'HES',
    color: '#e2e8f0',
    secondaryColor: '#ef4444',
    category: 'f1',
    carPerformance: 76,
    reliability: 82,
    bonusType: 'Combate Cerrado (+3 Cmb, +3 Foc, +1 Est)',
    prestige: 5,
    attributeBonuses: { combat: 3, focus: 3, strategy: 1 },
  },
  {
    id: 'sauber',
    name: 'Sauberon Audi F1',
    shortName: 'SBR',
    color: '#22c55e',
    secondaryColor: '#0f172a',
    category: 'f1',
    carPerformance: 74,
    reliability: 80,
    bonusType: 'Gestão Conservadora (+3 Est, +2 Foc, +2 Cmb)',
    prestige: 5,
    attributeBonuses: { strategy: 3, focus: 2, combat: 2 },
  },
];

export const TRACKS: Track[] = [
  // ================= KART (5 ETAPAS · 7 a 12 VOLTAS) =================
  {
    id: 'kart_lonato',
    name: 'Sul Garda Karting (Lonatto)',
    country: 'Itália',
    circuit: 'Lonatto Karting Circuit',
    category: 'kart',
    laps: 8,
    realLaps: 8,
    baseLapSec: 48.0,
    lapDurationMs: 12750,
    weather: 'Seco',
    timeOfDay: 'manha',
    difficulty: 40,
    characteristics: 'Traçado técnico e travado de alta aderência. Favorece controle nas curvas.',
    profileType: 'Técnico (Muitas Curvas)',
    straightWeight: 0.25,
    cornerWeight: 0.50,
    defenseWeight: 0.25,
    tireAbrasion: 1.0,
    svgPath: 'M 50 130 L 210 130 C 245 130, 255 95, 225 85 L 160 80 C 140 78, 145 50, 175 48 L 235 45 C 260 40, 255 20, 220 22 L 85 28 C 55 30, 45 60, 75 72 L 115 85 C 130 92, 115 110, 90 105 L 55 95 C 30 90, 25 130, 50 130 Z'
  },
  {
    id: 'kart_campina',
    name: 'Kartódromo Granja Vianna',
    country: 'Brasil',
    circuit: 'KGV Brasil Kart Circuit',
    category: 'kart',
    laps: 9,
    realLaps: 9,
    baseLapSec: 51.0,
    lapDurationMs: 13250,
    weather: 'Chuva Leve',
    timeOfDay: 'noite',
    difficulty: 48,
    characteristics: 'Prova noturna sob refletores na Granja Vianna. Exige atenção máxima à aderência.',
    profileType: 'Misto Equilibrado',
    straightWeight: 0.35,
    cornerWeight: 0.40,
    defenseWeight: 0.25,
    tireAbrasion: 1.05,
    svgPath: 'M 45 140 L 235 140 C 265 140, 270 105, 240 90 L 195 75 C 175 68, 195 40, 225 38 C 250 36, 245 18, 210 20 L 125 25 C 95 28, 100 65, 75 65 L 45 60 C 25 60, 20 140, 45 140 Z'
  },
  {
    id: 'kart_genk',
    name: 'Karting Genke',
    country: 'Bélgica',
    circuit: 'Arena dos Campeões',
    category: 'kart',
    laps: 11,
    realLaps: 11,
    baseLapSec: 54.0,
    lapDurationMs: 14000,
    weather: 'Seco',
    timeOfDay: 'tarde',
    difficulty: 52,
    characteristics: 'Retas longas para karts de competição. Premia velocidade máxima e vácuo.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.55,
    cornerWeight: 0.25,
    defenseWeight: 0.20,
    tireAbrasion: 1.08,
    svgPath: 'M 40 135 L 255 135 C 275 135, 275 95, 250 90 L 120 75 C 95 70, 100 40, 130 38 L 245 35 C 270 32, 265 15, 230 18 L 60 22 C 30 25, 25 65, 50 80 L 40 135 Z'
  },
  {
    id: 'kart_lemans',
    name: 'La Sarthe Karting International',
    country: 'França',
    circuit: 'Circuito Alain Proste',
    category: 'kart',
    laps: 10,
    realLaps: 10,
    baseLapSec: 52.0,
    lapDurationMs: 13500,
    weather: 'Chuva Pesada',
    timeOfDay: 'noite',
    difficulty: 55,
    characteristics: 'Clássico noturno iluminado em La Sarthe! Forte exigência nos pontos de frenagem.',
    profileType: 'Travado (Rua)',
    straightWeight: 0.30,
    cornerWeight: 0.35,
    defenseWeight: 0.35,
    tireAbrasion: 0.95,
    svgPath: 'M 45 130 L 230 135 L 255 85 L 185 70 L 210 30 L 90 25 L 65 75 L 115 95 L 45 110 Z'
  },
  {
    id: 'kart_portimao',
    name: 'Kartódromo Sul do Algarve',
    country: 'Portugal',
    circuit: 'Portimão Sul Karting',
    category: 'kart',
    laps: 12,
    realLaps: 12,
    baseLapSec: 55.0,
    lapDurationMs: 14250,
    weather: 'Seco',
    timeOfDay: 'tarde',
    difficulty: 58,
    characteristics: 'Traçado largo e veloz com curvas de raio longo e forte exigência dos pneus.',
    profileType: 'Misto Equilibrado',
    straightWeight: 0.42,
    cornerWeight: 0.38,
    defenseWeight: 0.20,
    tireAbrasion: 1.12,
    svgPath: 'M 40 140 L 250 140 L 260 75 L 195 45 L 155 80 L 115 35 L 55 40 L 40 140 Z'
  },

  // ================= F3 (6 ETAPAS · 10 a 15 VOLTAS) =================
  {
    id: 'f3_bahrain',
    name: 'Sahkir F3 Feature Race',
    country: 'Bahrein',
    circuit: 'Circuito Internacional de Sahkir',
    category: 'f3',
    laps: 11,
    realLaps: 11,
    baseLapSec: 94.0,
    lapDurationMs: 15500,
    weather: 'Seco',
    timeOfDay: 'noite',
    difficulty: 65,
    characteristics: 'Asfalto abrasivo do deserto sob os refletores de Sahkir, com 3 retas de DRS e fortes freadas.',
    profileType: 'Misto Equilibrado',
    straightWeight: 0.42,
    cornerWeight: 0.35,
    defenseWeight: 0.23,
    tireAbrasion: 1.12,
    svgPath: 'M 50 145 L 245 145 L 220 30 L 155 45 L 185 95 L 135 110 L 110 40 L 55 30 L 80 105 L 40 125 Z'
  },
  {
    id: 'f3_imola',
    name: 'GP da Emília F3 (Imolla)',
    country: 'Itália',
    circuit: 'Autódromo Santerno de Imolla',
    category: 'f3',
    laps: 12,
    realLaps: 12,
    baseLapSec: 91.0,
    lapDurationMs: 14750,
    weather: 'Chuva Leve',
    timeOfDay: 'manha',
    difficulty: 68,
    characteristics: 'Curvas técnicas de alta precisão sob chuva fina. Ideal para pneus de Chuva Leve.',
    profileType: 'Técnico (Muitas Curvas)',
    straightWeight: 0.30,
    cornerWeight: 0.45,
    defenseWeight: 0.25,
    tireAbrasion: 1.0,
    svgPath: 'M 40 120 L 145 125 L 225 110 C 260 102, 270 65, 240 50 L 195 35 L 165 55 L 125 35 L 65 45 C 35 55, 25 115, 40 120 Z'
  },
  {
    id: 'f3_monaco',
    name: 'GP de Monte Carlo Bay F3',
    country: 'Mônaco',
    circuit: 'Circuito Urbano do Principado',
    category: 'f3',
    laps: 14,
    realLaps: 14,
    baseLapSec: 84.0,
    lapDurationMs: 13250,
    weather: 'Seco',
    timeOfDay: 'tarde',
    difficulty: 78,
    characteristics: 'Ruas estreitas do Principado. Ultrapassar é dificílimo e defesa é soberana.',
    profileType: 'Travado (Rua)',
    straightWeight: 0.15,
    cornerWeight: 0.40,
    defenseWeight: 0.45,
    tireAbrasion: 0.90,
    svgPath: 'M 55 135 L 155 145 L 235 110 L 255 60 L 215 35 L 180 65 L 125 60 L 95 35 L 55 55 L 75 95 L 45 115 Z'
  },
  {
    id: 'f3_redbullring',
    name: 'GP dos Alpes F3 (Spielbergen)',
    country: 'Áustria',
    circuit: 'Red Toro Ring',
    category: 'f3',
    laps: 13,
    realLaps: 13,
    baseLapSec: 83.0,
    lapDurationMs: 13500,
    weather: 'Nublado',
    timeOfDay: 'manha',
    difficulty: 64,
    characteristics: 'Três longas retas em subida seguidas de curvas de alta no setor final.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.55,
    cornerWeight: 0.25,
    defenseWeight: 0.20,
    tireAbrasion: 1.02,
    svgPath: 'M 55 140 L 245 135 L 260 65 L 165 25 L 135 65 L 175 90 L 115 105 L 55 45 L 40 115 C 38 132, 45 140, 55 140 Z'
  },
  {
    id: 'f3_silverstone',
    name: 'GP da Britânia F3 (Silverston)',
    country: 'Reino Unido',
    circuit: 'Circuito de Silverston Abbey',
    category: 'f3',
    laps: 11,
    realLaps: 11,
    baseLapSec: 97.0,
    lapDurationMs: 16250,
    weather: 'Chuva Pesada',
    timeOfDay: 'tarde',
    difficulty: 74,
    characteristics: 'Pista encharcada nas curvas de alta! Exige pneu de Chuva Pesada para evitar aquaplanagem.',
    profileType: 'Técnico (Muitas Curvas)',
    straightWeight: 0.35,
    cornerWeight: 0.45,
    defenseWeight: 0.20,
    tireAbrasion: 1.14,
    svgPath: 'M 65 140 L 195 145 C 235 145, 265 115, 250 85 L 210 60 L 235 30 L 155 20 L 120 45 L 75 30 C 45 35, 35 80, 65 95 L 50 120 C 45 132, 52 140, 65 140 Z'
  },
  {
    id: 'f3_monza',
    name: 'GP da Lombardia F3 (Monzza)',
    country: 'Itália',
    circuit: 'Autódromo Real de Monzza',
    category: 'f3',
    laps: 12,
    realLaps: 12,
    baseLapSec: 92.0,
    lapDurationMs: 15250,
    weather: 'Seco',
    timeOfDay: 'noite',
    difficulty: 72,
    characteristics: 'Corrida noturna sob refletores nas longas retas de Monzza com vácuo constante.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.60,
    cornerWeight: 0.20,
    defenseWeight: 0.20,
    tireAbrasion: 0.98,
    svgPath: 'M 45 140 L 255 140 C 275 140, 275 95, 250 90 L 165 85 L 145 30 L 65 25 L 55 75 L 35 115 C 32 130, 38 140, 45 140 Z'
  },

  // ================= F2 (7 ETAPAS · 10 a 15 VOLTAS) =================
  {
    id: 'f2_jeddah',
    name: 'GP do Mar Vermelho F2 (Jiddah)',
    country: 'Arábia Saudita',
    circuit: 'Circuito Costeiro de Jiddah',
    category: 'f2',
    laps: 12,
    realLaps: 12,
    baseLapSec: 91.0,
    lapDurationMs: 16250,
    weather: 'Seco',
    timeOfDay: 'noite',
    difficulty: 82,
    characteristics: 'Circuito urbano noturno iluminado, entre muros e curvas de alta velocidade.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.50,
    cornerWeight: 0.30,
    defenseWeight: 0.20,
    tireAbrasion: 1.0,
    svgPath: 'M 40 140 L 255 130 L 265 95 L 175 90 L 140 60 L 60 50 L 35 85 L 95 105 L 40 140 Z'
  },
  {
    id: 'f2_imola',
    name: 'GP de Imolla F2',
    country: 'Itália',
    circuit: 'Autódromo Santerno de Imolla',
    category: 'f2',
    laps: 13,
    realLaps: 13,
    baseLapSec: 84.0,
    lapDurationMs: 14750,
    weather: 'Nublado',
    timeOfDay: 'manha',
    difficulty: 80,
    characteristics: 'Pista estreita e técnica que exige precisão milimétrica nas curvas sob céu encoberto.',
    profileType: 'Técnico (Muitas Curvas)',
    straightWeight: 0.28,
    cornerWeight: 0.47,
    defenseWeight: 0.25,
    tireAbrasion: 1.02,
    svgPath: 'M 40 120 L 145 125 L 225 110 C 260 102, 270 65, 240 50 L 195 35 L 165 55 L 125 35 L 65 45 C 35 55, 25 115, 40 120 Z'
  },
  {
    id: 'f2_monaco',
    name: 'GP de Monte Carlo Bay F2',
    country: 'Mônaco',
    circuit: 'Circuito Urbano do Principado',
    category: 'f2',
    laps: 15,
    realLaps: 15,
    baseLapSec: 77.0,
    lapDurationMs: 13250,
    weather: 'Seco',
    timeOfDay: 'tarde',
    difficulty: 95,
    characteristics: 'Ruas estreitas, baixa velocidade e defesa absoluta. Erros custam caro.',
    profileType: 'Travado (Rua)',
    straightWeight: 0.15,
    cornerWeight: 0.40,
    defenseWeight: 0.45,
    tireAbrasion: 0.88,
    svgPath: 'M 55 135 L 155 145 L 235 110 L 255 60 L 215 35 L 180 65 L 125 60 L 95 35 L 55 55 L 75 95 L 45 115 Z'
  },
  {
    id: 'f2_silverstone',
    name: 'GP da Britânia F2 (Silverston)',
    country: 'Reino Unido',
    circuit: 'Circuito de Silverston Abbey',
    category: 'f2',
    laps: 12,
    realLaps: 12,
    baseLapSec: 90.0,
    lapDurationMs: 16250,
    weather: 'Chuva Leve',
    timeOfDay: 'manha',
    difficulty: 84,
    characteristics: 'Chuva leve constante no asfalto inglês! Pneu de Chuva Leve (Intermediário) é indispensável.',
    profileType: 'Técnico (Muitas Curvas)',
    straightWeight: 0.34,
    cornerWeight: 0.46,
    defenseWeight: 0.20,
    tireAbrasion: 1.15,
    svgPath: 'M 65 140 L 195 145 C 235 145, 265 115, 250 85 L 210 60 L 235 30 L 155 20 L 120 45 L 75 30 C 45 35, 35 80, 65 95 L 50 120 C 45 132, 52 140, 65 140 Z'
  },
  {
    id: 'f2_spa',
    name: 'GP das Ardenas F2 (Spar-Francor)',
    country: 'Bélgica',
    circuit: 'Circuito de Spar-Francor',
    category: 'f2',
    laps: 10,
    realLaps: 10,
    baseLapSec: 108.0,
    lapDurationMs: 17750,
    weather: 'Chuva Pesada',
    timeOfDay: 'tarde',
    difficulty: 88,
    characteristics: 'Tempestade pesada na floresta das Ardenas! A subida radical exige pneu de Chuva Pesada.',
    profileType: 'Misto Equilibrado',
    straightWeight: 0.45,
    cornerWeight: 0.35,
    defenseWeight: 0.20,
    tireAbrasion: 1.10,
    svgPath: 'M 45 125 L 115 145 L 245 115 L 260 65 L 190 25 L 145 55 L 175 85 L 105 90 L 65 35 L 35 85 Z'
  },
  {
    id: 'f2_monza',
    name: 'GP da Lombardia F2 (Monzza)',
    country: 'Itália',
    circuit: 'Autódromo Real de Monzza',
    category: 'f2',
    laps: 13,
    realLaps: 13,
    baseLapSec: 85.0,
    lapDurationMs: 15250,
    weather: 'Seco',
    timeOfDay: 'manha',
    difficulty: 78,
    characteristics: 'Retas quilométricas e chicanes estreitas. Velocidade pura domina.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.60,
    cornerWeight: 0.20,
    defenseWeight: 0.20,
    tireAbrasion: 0.96,
    svgPath: 'M 45 140 L 255 140 C 275 140, 275 95, 250 90 L 165 85 L 145 30 L 65 25 L 55 75 L 35 115 C 32 130, 38 140, 45 140 Z'
  },
  {
    id: 'f2_abudhabi',
    name: 'GP do Golfo F2 (Yas Bay)',
    country: 'Emirados Árabes',
    circuit: 'Circuito Marina de Yas Bay',
    category: 'f2',
    laps: 14,
    realLaps: 14,
    baseLapSec: 86.0,
    lapDurationMs: 15250,
    weather: 'Seco',
    timeOfDay: 'noite',
    difficulty: 82,
    characteristics: 'Final da temporada sob refletores noturnos com longas retas de DRS e setor do Hotel.',
    profileType: 'Misto Equilibrado',
    straightWeight: 0.40,
    cornerWeight: 0.35,
    defenseWeight: 0.25,
    tireAbrasion: 1.05,
    svgPath: 'M 45 135 L 235 135 L 255 85 L 185 80 L 185 30 L 115 25 L 115 95 L 45 95 Z'
  },

  // ================= F1 (10 ETAPAS · 12 a 18 VOLTAS) =================
  {
    id: 'f1_bahrain',
    name: 'GP do Deserto (Sahkir)',
    country: 'Bahrein',
    circuit: 'Circuito Internacional de Sahkir',
    category: 'f1',
    laps: 14,
    realLaps: 14,
    baseLapSec: 81.0,
    lapDurationMs: 15500,
    weather: 'Seco',
    timeOfDay: 'noite',
    difficulty: 76,
    characteristics: 'Asfalto abrasivo sob refletores noturnos, com 3 zonas de DRS e fortes freadas.',
    profileType: 'Misto Equilibrado',
    straightWeight: 0.40,
    cornerWeight: 0.35,
    defenseWeight: 0.25,
    tireAbrasion: 1.15,
    svgPath: 'M 50 145 L 245 145 L 220 30 L 155 45 L 185 95 L 135 110 L 110 40 L 55 30 L 80 105 L 40 125 Z'
  },
  {
    id: 'f1_jeddah',
    name: 'GP do Mar Vermelho (Jiddah)',
    country: 'Arábia Saudita',
    circuit: 'Circuito Costeiro de Jiddah',
    category: 'f1',
    laps: 13,
    realLaps: 13,
    baseLapSec: 83.0,
    lapDurationMs: 16250,
    weather: 'Seco',
    timeOfDay: 'noite',
    difficulty: 84,
    characteristics: 'Circuito de rua noturno de altíssima velocidade às margens do Mar Vermelho.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.52,
    cornerWeight: 0.28,
    defenseWeight: 0.20,
    tireAbrasion: 0.96,
    svgPath: 'M 40 140 L 255 130 L 265 95 L 175 90 L 140 60 L 60 50 L 35 85 L 95 105 L 40 140 Z'
  },
  {
    id: 'f1_monaco',
    name: 'GP do Principado (Monte Carlo Bay)',
    country: 'Mônaco',
    circuit: 'Circuito Urbano do Principado',
    category: 'f1',
    laps: 18,
    realLaps: 18,
    baseLapSec: 69.0,
    lapDurationMs: 13000,
    weather: 'Seco',
    timeOfDay: 'tarde',
    difficulty: 96,
    characteristics: '18 voltas de precisão absoluta entre os guard-rails. Pneus duros rendem muito.',
    profileType: 'Travado (Rua)',
    straightWeight: 0.15,
    cornerWeight: 0.40,
    defenseWeight: 0.45,
    tireAbrasion: 0.85,
    svgPath: 'M 55 135 L 155 145 L 235 110 L 255 60 L 215 35 L 180 65 L 125 60 L 95 35 L 55 55 L 75 95 L 45 115 Z'
  },
  {
    id: 'f1_canada',
    name: 'GP de Montreal (Ilha Notre-Dame)',
    country: 'Canadá',
    circuit: 'Circuito Gilles-Villeneuv',
    category: 'f1',
    laps: 16,
    realLaps: 16,
    baseLapSec: 70.0,
    lapDurationMs: 13500,
    weather: 'Nublado',
    timeOfDay: 'manha',
    difficulty: 85,
    characteristics: 'Céu nublado e temperatura de pista fria na manhã da Ilha de Notre-Dame.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.48,
    cornerWeight: 0.28,
    defenseWeight: 0.24,
    tireAbrasion: 0.95,
    svgPath: 'M 35 125 L 250 135 L 265 95 L 180 85 L 120 55 L 45 55 L 35 125 Z'
  },
  {
    id: 'f1_austria',
    name: 'GP dos Alpes (Spielbergen)',
    country: 'Áustria',
    circuit: 'Red Toro Ring',
    category: 'f1',
    laps: 16,
    realLaps: 16,
    baseLapSec: 67.0,
    lapDurationMs: 13250,
    weather: 'Nublado',
    timeOfDay: 'manha',
    difficulty: 80,
    characteristics: 'Nuvens matinais nos Alpes austríacos. Volta curta e veloz com 3 zonas de DRS.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.54,
    cornerWeight: 0.26,
    defenseWeight: 0.20,
    tireAbrasion: 1.02,
    svgPath: 'M 55 140 L 245 135 L 260 65 L 165 25 L 135 65 L 175 90 L 115 105 L 55 45 L 40 115 C 38 132, 45 140, 55 140 Z'
  },
  {
    id: 'f1_silverstone',
    name: 'GP da Britânia (Silverston)',
    country: 'Reino Unido',
    circuit: 'Circuito de Silverston Abbey',
    category: 'f1',
    laps: 14,
    realLaps: 14,
    baseLapSec: 83.0,
    lapDurationMs: 16250,
    weather: 'Chuva Leve',
    timeOfDay: 'tarde',
    difficulty: 88,
    characteristics: 'Chuva leve britânica! Pista úmida exige composto de Chuva Leve (Intermediário) para manter aderência.',
    profileType: 'Técnico (Muitas Curvas)',
    straightWeight: 0.30,
    cornerWeight: 0.50,
    defenseWeight: 0.20,
    tireAbrasion: 1.15,
    svgPath: 'M 65 140 L 195 145 C 235 145, 265 115, 250 85 L 210 60 L 235 30 L 155 20 L 120 45 L 75 30 C 45 35, 35 80, 65 95 L 50 120 C 45 132, 52 140, 65 140 Z'
  },
  {
    id: 'f1_spa',
    name: 'GP das Ardenas (Spar-Francor)',
    country: 'Bélgica',
    circuit: 'Circuito de Spar-Francor',
    category: 'f1',
    laps: 12,
    realLaps: 12,
    baseLapSec: 100.0,
    lapDurationMs: 17750,
    weather: 'Chuva Pesada',
    timeOfDay: 'manha',
    difficulty: 90,
    characteristics: 'Tempestade pesada na floresta das Ardenas! Pista encharcada exige pneu de Chuva Pesada contra aquaplanagem.',
    profileType: 'Misto Equilibrado',
    straightWeight: 0.45,
    cornerWeight: 0.35,
    defenseWeight: 0.20,
    tireAbrasion: 1.10,
    svgPath: 'M 45 125 L 115 145 L 245 115 L 260 65 L 190 25 L 145 55 L 175 85 L 105 90 L 65 35 L 35 85 Z'
  },
  {
    id: 'f1_monza',
    name: 'GP da Lombardia (Monzza)',
    country: 'Itália',
    circuit: 'Autódromo Real de Monzza',
    category: 'f1',
    laps: 15,
    realLaps: 15,
    baseLapSec: 77.0,
    lapDurationMs: 15250,
    weather: 'Seco',
    timeOfDay: 'tarde',
    difficulty: 82,
    characteristics: 'O Templo da Velocidade. Asfalto seco e quente à tarde, velocidade pura nas retas.',
    profileType: 'Alta Velocidade (Retas)',
    straightWeight: 0.60,
    cornerWeight: 0.20,
    defenseWeight: 0.20,
    tireAbrasion: 0.94,
    svgPath: 'M 45 140 L 255 140 C 275 140, 275 95, 250 90 L 165 85 L 145 30 L 65 25 L 55 75 L 35 115 C 32 130, 38 140, 45 140 Z'
  },
  {
    id: 'f1_interlagos',
    name: 'GP Paulistano (Interlagos Sul)',
    country: 'Brasil',
    circuit: 'Autódromo Carlos Pacce',
    category: 'f1',
    laps: 16,
    realLaps: 16,
    baseLapSec: 70.0,
    lapDurationMs: 13750,
    weather: 'Chuva Pesada',
    timeOfDay: 'tarde',
    difficulty: 92,
    characteristics: 'Dilúvio histórico em Interlagos Sul! Pneu de Chuva Pesada é obrigatório para sobreviver à Curva do Sol.',
    profileType: 'Técnico (Muitas Curvas)',
    straightWeight: 0.32,
    cornerWeight: 0.45,
    defenseWeight: 0.23,
    tireAbrasion: 1.08,
    svgPath: 'M 45 135 L 240 145 C 265 140, 265 85, 230 75 L 140 85 C 115 88, 115 55, 145 52 L 220 45 C 240 40, 235 20, 200 22 L 75 28 C 45 35, 65 85, 95 95 L 60 110 C 40 115, 35 130, 45 135 Z'
  },
  {
    id: 'f1_abudhabi',
    name: 'GP do Golfo (Yas Bay)',
    country: 'Emirados Árabes',
    circuit: 'Circuito Marina de Yas Bay',
    category: 'f1',
    laps: 15,
    realLaps: 15,
    baseLapSec: 79.0,
    lapDurationMs: 15250,
    weather: 'Seco',
    timeOfDay: 'noite',
    difficulty: 84,
    characteristics: 'Duas longas retas de DRS seguidas pelo setor técnico do Hotel sob os refletores.',
    profileType: 'Misto Equilibrado',
    straightWeight: 0.40,
    cornerWeight: 0.35,
    defenseWeight: 0.25,
    tireAbrasion: 1.02,
    svgPath: 'M 45 135 L 235 135 L 255 85 L 185 80 L 185 30 L 115 25 L 115 95 L 45 95 Z'
  }
];

// F1 DRIVERS - 20 DRIVERS (EXACTLY 2 PER TEAM across the 10 F1 Teams)
export const REAL_F1_DRIVERS: RivalDriver[] = [
  // Red Toro Racing F1 (redbull) - 2 pilots (Vesterpen OVR 90 sum=450: Combate/Técnica elite, Estratégia < 82)
  { name: 'Max Vesterpen', nationality: 'Holanda 🇳🇱', category: 'f1', teamId: 'redbull', ovr: 90, speed: 93, technique: 96, combat: 97, focus: 86, strategy: 78 },
  { name: 'Liam Lauson', nationality: 'Nova Zelândia 🇳🇿', category: 'f1', teamId: 'redbull', ovr: 86, speed: 87, technique: 85, combat: 91, focus: 84, strategy: 83 },
  // Scuderia Ferrucci F1 (ferrari) - 2 pilots (Leclaire OVR 90 sum=450: 98 Vel + 95 Tec, Est < 82; Hamiltom OVR 90 sum=450: 97 Foc + 94 Est, Vel < 85)
  { name: 'Charles Leclaire', nationality: 'Mônaco 🇲🇨', category: 'f1', teamId: 'ferrari', ovr: 90, speed: 98, technique: 95, combat: 88, focus: 89, strategy: 80 },
  { name: 'Lewis Hamiltom', nationality: 'Reino Unido 🇬🇧', category: 'f1', teamId: 'ferrari', ovr: 90, speed: 83, technique: 92, combat: 84, focus: 97, strategy: 94 },
  // McLaurin F1 Team (mclaren) - 2 pilots (Norrix OVR 90 sum=450: 96 Vel + 94 Tec, Combate 81; Piastre OVR 90 sum=450: Foco & Combate equilibrado)
  { name: 'Lando Norrix', nationality: 'Reino Unido 🇬🇧', category: 'f1', teamId: 'mclaren', ovr: 90, speed: 96, technique: 94, combat: 81, focus: 90, strategy: 89 },
  { name: 'Oscar Piastre', nationality: 'Austrália 🇦🇺', category: 'f1', teamId: 'mclaren', ovr: 90, speed: 89, technique: 91, combat: 92, focus: 94, strategy: 84 },
  // Mercedez-AMG Silver F1 (mercedes) - 2 pilots (Rusell OVR 90 sum=450: Estratégia 96 + Foco 94; Antonelo: Vel 95, Est 81)
  { name: 'George Rusell', nationality: 'Reino Unido 🇬🇧', category: 'f1', teamId: 'mercedes', ovr: 90, speed: 90, technique: 88, combat: 82, focus: 94, strategy: 96 },
  { name: 'Kimi Antonelo', nationality: 'Itália 🇮🇹', category: 'f1', teamId: 'mercedes', ovr: 87, speed: 95, technique: 91, combat: 86, focus: 82, strategy: 81 },
  // Aston Verde F1 Team (aston) - 2 pilots (Alonzo OVR 90 sum=450: 97 Estratégia + 96 Combate, Vel 82 < 85)
  { name: 'Fernando Alonzo', nationality: 'Espanha 🇪🇸', category: 'f1', teamId: 'aston', ovr: 90, speed: 82, technique: 88, combat: 96, focus: 87, strategy: 97 },
  { name: 'Lance Strol', nationality: 'Canadá 🇨🇦', category: 'f1', teamId: 'aston', ovr: 85, speed: 86, technique: 82, combat: 90, focus: 82, strategy: 85 },
  // Willians Heritage F1 (williams) - 2 pilots (Saenz OVR 90 sum=450: 96 Estratégia + 91 Foco, Vel 84 < 85; Albom: 94 Vel)
  { name: 'Carlos Saenz', nationality: 'Espanha 🇪🇸', category: 'f1', teamId: 'williams', ovr: 90, speed: 84, technique: 89, combat: 90, focus: 91, strategy: 96 },
  { name: 'Alex Albom', nationality: 'Tailândia 🇹🇭', category: 'f1', teamId: 'williams', ovr: 88, speed: 94, technique: 86, combat: 88, focus: 85, strategy: 87 },
  // Alpen Blue F1 Team (alpine) - 2 pilots
  { name: 'Pierre Gasli', nationality: 'França 🇫🇷', category: 'f1', teamId: 'alpine', ovr: 87, speed: 88, technique: 89, combat: 87, focus: 87, strategy: 84 },
  { name: 'Jack Dohan', nationality: 'Austrália 🇦🇺', category: 'f1', teamId: 'alpine', ovr: 85, speed: 88, technique: 85, combat: 84, focus: 85, strategy: 83 },
  // Veloce Cash RB F1 (vcarb) - 2 pilots
  { name: 'Yuki Sunoda', nationality: 'Japão 🇯🇵', category: 'f1', teamId: 'vcarb', ovr: 87, speed: 91, technique: 89, combat: 93, focus: 82, strategy: 80 },
  { name: 'Franco Colapinta', nationality: 'Argentina 🇦🇷', category: 'f1', teamId: 'vcarb', ovr: 86, speed: 90, technique: 86, combat: 88, focus: 84, strategy: 82 },
  // Hess American F1 (haas) - 2 pilots (Okon: 96 Combate)
  { name: 'Esteban Okon', nationality: 'França 🇫🇷', category: 'f1', teamId: 'haas', ovr: 87, speed: 83, technique: 85, combat: 96, focus: 86, strategy: 85 },
  { name: 'Oliver Berman', nationality: 'Reino Unido 🇬🇧', category: 'f1', teamId: 'haas', ovr: 86, speed: 89, technique: 87, combat: 86, focus: 85, strategy: 83 },
  // Sauberon Audi F1 (sauber) - 2 pilots
  { name: 'Nico Hulkenburg', nationality: 'Alemanha 🇩🇪', category: 'f1', teamId: 'sauber', ovr: 88, speed: 94, technique: 86, combat: 87, focus: 89, strategy: 84 },
  { name: 'Gabriel Bortolatto', nationality: 'Brasil 🇧🇷', category: 'f1', teamId: 'sauber', ovr: 87, speed: 88, technique: 91, combat: 86, focus: 87, strategy: 83 },
];

// F2 DRIVERS - 20 DRIVERS (EXACTLY 2 PER TEAM across the 10 F2 Teams)
export const REAL_F2_DRIVERS: RivalDriver[] = [
  // Invictus Racing F2 (f2_invicta)
  { name: 'Isack Hajar', nationality: 'França 🇫🇷', category: 'f2', teamId: 'f2_invicta', ovr: 83, speed: 89, technique: 84, combat: 86, focus: 79, strategy: 77 },
  { name: 'Kush Mayni', nationality: 'Índia 🇮🇳', category: 'f2', teamId: 'f2_invicta', ovr: 79, speed: 82, technique: 78, combat: 80, focus: 78, strategy: 77 },
  // NP Motorsport F2 (f2_mp)
  { name: 'Paul Aronn', nationality: 'Estônia 🇪🇪', category: 'f2', teamId: 'f2_mp', ovr: 82, speed: 82, technique: 87, combat: 79, focus: 83, strategy: 79 },
  { name: 'Oliver Gothe', nationality: 'Alemanha 🇩🇪', category: 'f2', teamId: 'f2_mp', ovr: 78, speed: 79, technique: 78, combat: 77, focus: 78, strategy: 78 },
  // Campas Racing F2 (f2_cams)
  { name: 'Zane Malone', nationality: 'Barbados 🇧🇧', category: 'f2', teamId: 'f2_cams', ovr: 82, speed: 84, technique: 81, combat: 85, focus: 81, strategy: 79 },
  { name: 'Pepe Marti', nationality: 'Espanha 🇪🇸', category: 'f2', teamId: 'f2_cams', ovr: 80, speed: 79, technique: 84, combat: 81, focus: 78, strategy: 78 },
  // Prima Powerteam F2 (f2_prema)
  { name: 'Andrea Antoneli', nationality: 'Itália 🇮🇹', category: 'f2', teamId: 'f2_prema', ovr: 82, speed: 87, technique: 85, combat: 82, focus: 79, strategy: 77 },
  { name: 'Ollie Berman', nationality: 'Reino Unido 🇬🇧', category: 'f2', teamId: 'f2_prema', ovr: 81, speed: 85, technique: 82, combat: 81, focus: 79, strategy: 78 },
  // ARC Grand Prix F2 (f2_art)
  { name: 'Victor Martinz', nationality: 'França 🇫🇷', category: 'f2', teamId: 'f2_art', ovr: 81, speed: 87, technique: 83, combat: 78, focus: 79, strategy: 78 },
  { name: 'Zak Sullivan', nationality: 'Reino Unido 🇬🇧', category: 'f2', teamId: 'f2_art', ovr: 80, speed: 80, technique: 81, combat: 78, focus: 81, strategy: 80 },
  // HiTech Pulse-Eight F2 (f2_hitech)
  { name: 'Amaury Cordel', nationality: 'Bélgica 🇧🇪', category: 'f2', teamId: 'f2_hitech', ovr: 80, speed: 81, technique: 79, combat: 83, focus: 79, strategy: 78 },
  { name: 'Martinius Stenshorn', nationality: 'Noruega 🇳🇴', category: 'f2', teamId: 'f2_hitech', ovr: 79, speed: 81, technique: 80, combat: 78, focus: 78, strategy: 78 },
  // Rodin Carlin F2 (f2_rodin)
  { name: 'Ritomo Miyatta', nationality: 'Japão 🇯🇵', category: 'f2', teamId: 'f2_rodin', ovr: 80, speed: 78, technique: 82, combat: 77, focus: 82, strategy: 81 },
  { name: 'Alex Dunnn', nationality: 'Irlanda 🇮🇪', category: 'f2', teamId: 'f2_rodin', ovr: 79, speed: 82, technique: 79, combat: 80, focus: 77, strategy: 77 },
  // DAMS Lucas Oil F2 (f2_dams)
  { name: 'Jak Crauford', nationality: 'Estados Unidos 🇺🇸', category: 'f2', teamId: 'f2_dams', ovr: 81, speed: 80, technique: 79, combat: 85, focus: 81, strategy: 80 },
  { name: 'Juan Manuel Correa', nationality: 'Estados Unidos 🇺🇸', category: 'f2', teamId: 'f2_dams', ovr: 78, speed: 77, technique: 77, combat: 79, focus: 79, strategy: 78 },
  // Tridente Motorsport F2 (f2_trident)
  { name: 'Roman Stanek', nationality: 'República Tcheca 🇨🇿', category: 'f2', teamId: 'f2_trident', ovr: 79, speed: 77, technique: 80, combat: 80, focus: 79, strategy: 79 },
  { name: 'Richard Verschor', nationality: 'Holanda 🇳🇱', category: 'f2', teamId: 'f2_trident', ovr: 80, speed: 81, technique: 79, combat: 82, focus: 79, strategy: 79 },
  // Van Amersfoort F2 (f2_var)
  { name: 'Enzo Fittipalde', nationality: 'Brasil 🇧🇷', category: 'f2', teamId: 'f2_var', ovr: 80, speed: 80, technique: 81, combat: 81, focus: 79, strategy: 79 },
  { name: 'Rafael Villagomes', nationality: 'México 🇲🇽', category: 'f2', teamId: 'f2_var', ovr: 78, speed: 78, technique: 77, combat: 79, focus: 78, strategy: 78 },
];

// F3 DRIVERS - 20 DRIVERS (EXACTLY 2 PER TEAM across the 10 F3 Teams)
export const REAL_F3_DRIVERS: RivalDriver[] = [
  // Prima Racing F3 (f3_prema)
  { name: 'Gabriele Minni', nationality: 'Itália 🇮🇹', category: 'f3', teamId: 'f3_prema', ovr: 75, speed: 79, technique: 76, combat: 73, focus: 75, strategy: 72 },
  { name: 'Arvid Lindblade', nationality: 'Reino Unido 🇬🇧', category: 'f3', teamId: 'f3_prema', ovr: 75, speed: 77, technique: 75, combat: 78, focus: 73, strategy: 72 },
  // Tridente F3 (f3_trident)
  { name: 'Leonardo Fornarolli', nationality: 'Itália 🇮🇹', category: 'f3', teamId: 'f3_trident', ovr: 76, speed: 73, technique: 79, combat: 74, focus: 77, strategy: 77 },
  { name: 'Sami Meguetunif', nationality: 'França 🇫🇷', category: 'f3', teamId: 'f3_trident', ovr: 73, speed: 75, technique: 73, combat: 72, focus: 73, strategy: 72 },
  // ARC Grand Prix F3 (f3_art)
  { name: 'Christian Mansel', nationality: 'Austrália 🇦🇺', category: 'f3', teamId: 'f3_art', ovr: 74, speed: 74, technique: 76, combat: 75, focus: 73, strategy: 72 },
  { name: 'Nikola Solov', nationality: 'Bulgária 🇧🇬', category: 'f3', teamId: 'f3_art', ovr: 71, speed: 73, technique: 70, combat: 72, focus: 70, strategy: 70 },
  // Campas Junior F3 (f3_campos)
  { name: 'Mari Boia', nationality: 'Espanha 🇪🇸', category: 'f3', teamId: 'f3_campos', ovr: 72, speed: 71, technique: 74, combat: 72, focus: 72, strategy: 71 },
  { name: 'Sebastian Montoia', nationality: 'Colômbia 🇨🇴', category: 'f3', teamId: 'f3_campos', ovr: 72, speed: 74, technique: 72, combat: 75, focus: 70, strategy: 69 },
  // HiTech Pulse F3 (f3_hitech)
  { name: 'Luke Brownin', nationality: 'Reino Unido 🇬🇧', category: 'f3', teamId: 'f3_hitech', ovr: 74, speed: 75, technique: 74, combat: 76, focus: 73, strategy: 72 },
  { name: 'Cian Shiellds', nationality: 'Reino Unido 🇬🇧', category: 'f3', teamId: 'f3_hitech', ovr: 70, speed: 71, technique: 70, combat: 70, focus: 70, strategy: 69 },
  // NP Junior Motorsport F3 (f3_mp)
  { name: 'Tim Tramnit', nationality: 'Alemanha 🇩🇪', category: 'f3', teamId: 'f3_mp', ovr: 73, speed: 74, technique: 72, combat: 74, focus: 73, strategy: 72 },
  { name: 'Alex Giustti', nationality: 'França 🇫🇷', category: 'f3', teamId: 'f3_mp', ovr: 71, speed: 72, technique: 71, combat: 71, focus: 71, strategy: 70 },
  // Van Amersfoort F3 (f3_var)
  { name: 'Noel Leonn', nationality: 'México 🇲🇽', category: 'f3', teamId: 'f3_var', ovr: 72, speed: 72, technique: 74, combat: 71, focus: 72, strategy: 71 },
  { name: 'Sophia Florsch', nationality: 'Alemanha 🇩🇪', category: 'f3', teamId: 'f3_var', ovr: 70, speed: 71, technique: 70, combat: 70, focus: 70, strategy: 69 },
  // Rodin Carlin F3 (f3_rodin)
  { name: 'Callum Voisim', nationality: 'Reino Unido 🇬🇧', category: 'f3', teamId: 'f3_rodin', ovr: 73, speed: 74, technique: 73, combat: 73, focus: 73, strategy: 72 },
  { name: 'Joseph Loake', nationality: 'Reino Unido 🇬🇧', category: 'f3', teamId: 'f3_rodin', ovr: 70, speed: 70, technique: 71, combat: 70, focus: 70, strategy: 69 },
  // AIX Performance F3 (f3_aix)
  { name: 'Dino Beganovik', nationality: 'Suécia 🇸🇪', category: 'f3', teamId: 'f3_aix', ovr: 74, speed: 73, technique: 77, combat: 73, focus: 74, strategy: 73 },
  { name: 'Nikita Bedrim', nationality: 'Itália 🇮🇹', category: 'f3', teamId: 'f3_aix', ovr: 71, speed: 72, technique: 71, combat: 71, focus: 71, strategy: 70 },
  // Jenzer Swiss F3 (f3_jenzer)
  { name: 'Charlie Wurzz', nationality: 'Áustria 🇦🇹', category: 'f3', teamId: 'f3_jenzer', ovr: 71, speed: 71, technique: 72, combat: 70, focus: 71, strategy: 71 },
  { name: 'Matias Zagazetta', nationality: 'Peru 🇵🇪', category: 'f3', teamId: 'f3_jenzer', ovr: 70, speed: 70, technique: 70, combat: 71, focus: 70, strategy: 69 },
];

// KART RIVALS - 20 DRIVERS (EXACTLY 2 PER TEAM across the 10 Kart Teams)
export const KART_RIVAL_DRIVERS: RivalDriver[] = [
  // Toni Kart Official (kart_tony)
  { name: 'Enzo Rossini', nationality: 'Itália 🇮🇹', category: 'kart', teamId: 'kart_tony', ovr: 54, speed: 56, technique: 55, combat: 54, focus: 53, strategy: 52 },
  { name: 'Noah Beckert', nationality: 'Alemanha 🇩🇪', category: 'kart', teamId: 'kart_tony', ovr: 51, speed: 50, technique: 52, combat: 52, focus: 51, strategy: 50 },
  // Birex ART Karting (kart_birel)
  { name: 'Lucas Vancce', nationality: 'Reino Unido 🇬🇧', category: 'kart', teamId: 'kart_birel', ovr: 53, speed: 51, technique: 56, combat: 53, focus: 53, strategy: 52 },
  { name: 'Leo Laurenti', nationality: 'França 🇫🇷', category: 'kart', teamId: 'kart_birel', ovr: 50, speed: 51, technique: 50, combat: 50, focus: 50, strategy: 49 },
  // CRX Racing Team (kart_crg)
  { name: 'Matteo Silveira', nationality: 'Brasil 🇧🇷', category: 'kart', teamId: 'kart_crg', ovr: 52, speed: 55, technique: 51, combat: 53, focus: 51, strategy: 50 },
  { name: 'Daniel Santoro', nationality: 'Portugal 🇵🇹', category: 'kart', teamId: 'kart_crg', ovr: 49, speed: 48, technique: 51, combat: 49, focus: 49, strategy: 48 },
  // Kosmic Mercury Kart (kart_kosmic)
  { name: 'Julian Webner', nationality: 'Áustria 🇦🇹', category: 'kart', teamId: 'kart_kosmic', ovr: 51, speed: 52, technique: 50, combat: 52, focus: 51, strategy: 50 },
  { name: 'Marco Moretto', nationality: 'Itália 🇮🇹', category: 'kart', teamId: 'kart_kosmic', ovr: 48, speed: 48, technique: 49, combat: 48, focus: 48, strategy: 47 },
  // Exprit Noesis Kart (kart_exprit)
  { name: 'Theo Marten', nationality: 'Bélgica 🇧🇪', category: 'kart', teamId: 'kart_exprit', ovr: 50, speed: 51, technique: 49, combat: 51, focus: 50, strategy: 49 },
  { name: 'Alexandre Costta', nationality: 'Brasil 🇧🇷', category: 'kart', teamId: 'kart_exprit', ovr: 47, speed: 47, technique: 48, combat: 47, focus: 47, strategy: 46 },
  // Sodi Sigma Karting (kart_sodi)
  { name: 'Hugo Delacroix', nationality: 'França 🇫🇷', category: 'kart', teamId: 'kart_sodi', ovr: 50, speed: 50, technique: 51, combat: 51, focus: 49, strategy: 49 },
  { name: 'Arthur Vermeulen', nationality: 'Holanda 🇳🇱', category: 'kart', teamId: 'kart_sodi', ovr: 47, speed: 48, technique: 47, combat: 47, focus: 47, strategy: 46 },
  // Parolin Factory Kart (kart_parolin)
  { name: 'Lorenzo Bellini', nationality: 'Itália 🇮🇹', category: 'kart', teamId: 'kart_parolin', ovr: 49, speed: 50, technique: 49, combat: 49, focus: 49, strategy: 48 },
  { name: 'Gael Mendoza', nationality: 'Espanha 🇪🇸', category: 'kart', teamId: 'kart_parolin', ovr: 46, speed: 46, technique: 47, combat: 46, focus: 46, strategy: 45 },
  // KR Republic Motorsport (kart_kr)
  { name: 'Kasper Lindqvist', nationality: 'Suécia 🇸🇪', category: 'kart', teamId: 'kart_kr', ovr: 52, speed: 54, technique: 52, combat: 52, focus: 51, strategy: 51 },
  { name: 'Oliver Lindholm', nationality: 'Finlândia 🇫🇮', category: 'kart', teamId: 'kart_kr', ovr: 48, speed: 49, technique: 48, combat: 48, focus: 48, strategy: 47 },
  // Praga Dark Kart (kart_praga)
  { name: 'Tomas Novak', nationality: 'República Tcheca 🇨🇿', category: 'kart', teamId: 'kart_praga', ovr: 48, speed: 48, technique: 49, combat: 48, focus: 48, strategy: 47 },
  { name: 'Rafael Pinheiro', nationality: 'Brasil 🇧🇷', category: 'kart', teamId: 'kart_praga', ovr: 46, speed: 47, technique: 46, combat: 46, focus: 46, strategy: 45 },
  // Maranello Corse Kart (kart_maranello)
  { name: 'Dante Conti', nationality: 'Itália 🇮🇹', category: 'kart', teamId: 'kart_maranello', ovr: 49, speed: 50, technique: 49, combat: 49, focus: 49, strategy: 48 },
  { name: 'Kenji Takahashi', nationality: 'Japão 🇯🇵', category: 'kart', teamId: 'kart_maranello', ovr: 45, speed: 46, technique: 45, combat: 45, focus: 45, strategy: 44 },
];

export const LEGACY_DRIVER_NAME_MAP: Record<string, string> = {
  'Max Verstappen': 'Max Vesterpen',
  'Charles Leclerc': 'Charles Leclaire',
  'Lewis Hamilton': 'Lewis Hamiltom',
  'Fernando Alonso': 'Fernando Alonzo',
  'Lando Norris': 'Lando Norrix',
  'Oscar Piastri': 'Oscar Piastre',
  'George Russell': 'George Rusell',
  'Carlos Sainz': 'Carlos Saenz',
  'Alex Albon': 'Alex Albom',
  'Nico Hulkenberg': 'Nico Hulkenburg',
  'Yuki Tsunoda': 'Yuki Sunoda',
  'Pierre Gasly': 'Pierre Gasli',
  'Esteban Ocon': 'Esteban Okon',
  'Andrea Kimi Antonelli': 'Kimi Antonelo',
  'Gabriel Bortoleto': 'Gabriel Bortolatto',
  'Oliver Bearman': 'Oliver Berman',
  'Liam Lawson': 'Liam Lauson',
  'Franco Colapinto': 'Franco Colapinta',
  'Jack Doohan': 'Jack Dohan',
  'Lance Stroll': 'Lance Strol',
  'Isack Hadjar': 'Isack Hajar',
  'Paul Aron': 'Paul Aronn',
  'Zane Maloney': 'Zane Malone',
  'Victor Martins': 'Victor Martinz',
  'Jak Crawford': 'Jak Crauford',
  'Pepe Martí': 'Pepe Marti',
  "Zak O'Sullivan": 'Zak Sullivan',
  'Roman Staněk': 'Roman Stanek',
  'Kush Maini': 'Kush Mayni',
  'Oliver Goethe': 'Oliver Gothe',
  'Leonardo Fornaroli': 'Leonardo Fornarolli',
  'Gabriele Minì': 'Gabriele Minni',
  'Arvid Lindblad': 'Arvid Lindblade',
  'Luke Browning': 'Luke Brownin',
  'Dino Beganovic': 'Dino Beganovik',
  'Tim Tramnitz': 'Tim Tramnit',
  'Noel León': 'Noel Leonn',
  'Nikola Tsolov': 'Nikola Solov',
  'Mari Boya': 'Mari Boia',
  'Enzo Rossi': 'Enzo Rossini',
  'Lucas Vance': 'Lucas Vancce',
  'Matteo Silva': 'Matteo Silveira',
  'Noah Becker': 'Noah Beckert',
  'Leo Laurent': 'Leo Laurenti',
  'Daniel Santos': 'Daniel Santoro',
  'Julian Weber': 'Julian Webner',
  'Marco Moretti': 'Marco Moretto',
  'Theo Martin': 'Theo Marten',
  'Alexandre Costa': 'Alexandre Costta'
};

export const LEGACY_TEAM_NAME_MAP: Record<string, string> = {
  'Birel ART Karting': 'Birex ART Karting',
  'CRG Racing Team': 'CRX Racing Team',
  'Tony Kart Official': 'Toni Kart Official',
  'Prema Racing F3': 'Prima Racing F3',
  'Trident F3': 'Tridente F3',
  'ART Grand Prix F3': 'ARC Grand Prix F3',
  'Invicta Racing F2': 'Invictus Racing F2',
  'MP Motorsport F2': 'NP Motorsport F2',
  'Campos Racing F2': 'Campas Racing F2',
  'Scuderia Ferrari F1': 'Scuderia Ferrucci F1',
  'McLaren F1 Team': 'McLaurin F1 Team',
  'Red Bull Racing F1': 'Red Toro Racing F1',
  'Mercedes-AMG Petronas F1': 'Mercedez-AMG Silver F1',
  'Aston Martin Aramco F1': 'Aston Verde F1 Team',
  'BWT Alpine F1 Team': 'Alpen Blue F1 Team',
  'Visa Cash App RB F1': 'Veloce Cash RB F1',
  'Williams Racing F1': 'Willians Heritage F1',
  'Haas F1 Team': 'Hess American F1',
  'Stake F1 Team Sauber': 'Sauberon Kick F1'
};

// METAS DE PATROCÍNIO PARA A TEMPORADA (3 FÁCEIS, 2 MÉDIAS, 1 DIFÍCIL)
export const SPONSOR_CONTRACTS: SponsorContract[] = [
  // --- 3 METAS FÁCEIS ---
  {
    id: 'goal_facil_1_points',
    name: 'Apex Fuel Energy',
    brand: 'Apex Fuel',
    logo: '⚡',
    tier: 'local',
    difficulty: 'facil',
    category: 'all',
    objectiveType: 'points_finishes',
    targetValue: 2,
    title: 'Pontuar em 2 Corridas',
    description: 'Chegar no Top 10 e pontuar em pelo menos 2 etapas do campeonato.',
    rewardMoney: 1.20,
    rewardXp: 4,
    perRaceRetainer: 0.10
  },
  {
    id: 'goal_facil_2_pit',
    name: 'Duracool Radiators',
    brand: 'Duracool',
    logo: '🛡️',
    tier: 'local',
    difficulty: 'facil',
    category: 'all',
    objectiveType: 'clean_season_stints',
    targetValue: 2,
    title: '2 GPs com Máx 1 Pit Stop',
    description: 'Gerenciar os pneus e completar 2 etapas com no máximo 1 pit stop.',
    rewardMoney: 1.20,
    rewardXp: 4,
    perRaceRetainer: 0.10
  },
  {
    id: 'goal_facil_3_score',
    name: 'Nitro Surge Drinks',
    brand: 'Nitro Surge',
    logo: '🔥',
    tier: 'local',
    difficulty: 'facil',
    category: 'all',
    objectiveType: 'season_points',
    targetValue: 15,
    title: 'Somar 15+ Pontos no Ano',
    description: 'Acumular no mínimo 15 pontos na classificação geral do campeonato.',
    rewardMoney: 1.50,
    rewardXp: 5,
    perRaceRetainer: 0.10
  },

  // --- 2 METAS MÉDIAS ---
  {
    id: 'goal_media_1_podiums',
    name: 'Pirello P-Zero Pro',
    brand: 'Pirello',
    logo: '🟡',
    tier: 'regional',
    difficulty: 'media',
    category: 'all',
    objectiveType: 'season_podiums',
    targetValue: 2,
    title: 'Conquistar 2 Pódios',
    description: 'Subir ao pódio (Top 3) em pelo menos 2 Grandes Prêmios da temporada.',
    rewardMoney: 3.00,
    rewardXp: 9,
    perRaceRetainer: 0.20
  },
  {
    id: 'goal_media_2_points',
    name: 'Tag Chrono Watches',
    brand: 'Tag Chrono',
    logo: '⏱️',
    tier: 'regional',
    difficulty: 'media',
    category: 'all',
    objectiveType: 'season_points',
    targetValue: 40,
    title: 'Acumular 40+ Pontos',
    description: 'Demonstrar constância de ponta e somar 40 ou mais pontos no Mundial.',
    rewardMoney: 3.50,
    rewardXp: 9,
    perRaceRetainer: 0.20
  },

  // --- 1 META DIFÍCIL ---
  {
    id: 'goal_dificil_1_victory_top3',
    name: 'Rollex & Michellin Global Elite',
    brand: 'Rollex',
    logo: '👑',
    tier: 'global',
    difficulty: 'dificil',
    category: 'all',
    objectiveType: 'season_wins',
    targetValue: 1,
    title: 'Vitória em GP ou Top 3 Mundial',
    description: 'Vencer pelo menos 1 corrida em 1º lugar (P1) ou encerrar a temporada no Top 3 do Mundial!',
    rewardMoney: 6.50,
    rewardXp: 18,
    perRaceRetainer: 0.35
  }
];

export const getInitialSeasonGoals = (): SponsorContract[] => {
  return SPONSOR_CONTRACTS.map(g => ({
    ...g,
    currentProgress: 0,
    isCompleted: false
  }));
};

export interface TireDurabilityDetail {
  compound: TireCompound;
  minLaps: number;
  maxLaps: number;
  paceNote: string;
  durabilityNote: string;
  isOptimal: boolean;
  idealReason: string;
}

// Function to calculate precise lap lifespan and viability for any track (accounting for effective race laps and category rules)
export const getTireDurabilityDetails = (
  track: Track,
  effectiveLaps?: number,
  category?: MotorsportCategory
): Record<TireCompound, TireDurabilityDetail> => {
  const cat = category || track.category;
  const rules = CATEGORY_RULES[cat];
  const laps = Math.max(5, effectiveLaps ?? track.laps);
  const abrasion = track.tireAbrasion;
  const isLightRain = track.weather === 'Chuva Leve';
  const isHeavyRain = track.weather === 'Chuva Pesada' || track.weather === 'Chuva';
  const isWet = isLightRain || isHeavyRain;

  // Base durability in laps adjusted by track abrasion (calibrated for 10-18 lap races & no-pit Kart sprints)
  // Soft: ~45%-55% of race distance (~0.60s/v faster than Medium)
  const softMax = Math.max(3, Math.round((laps * 0.52) / (abrasion * 1.02)));
  const softMin = Math.max(2, Math.round(softMax * 0.80));

  // Medium: ~70%-80% of race distance (in Kart, Slick Kart covers 100% of the sprint race)
  const medMax =
    cat === 'kart'
      ? Math.max(laps, Math.round((laps * 1.25) / abrasion))
      : Math.max(4, Math.round((laps * 0.76) / abrasion));
  const medMin =
    cat === 'kart'
      ? laps
      : Math.max(3, Math.round(medMax * 0.82));

  // Hard: ~95%-105% of race distance (~0.45s/v slower than Medium)
  const hardMax = Math.max(6, Math.round((laps * 1.02) / abrasion));
  const hardMin = Math.max(5, Math.round(hardMax * 0.85));

  // Light Rain (Intermediário / Chuva Kart): optimal in light rain (and all rain in Kart/F3)
  const lightRainMax =
    cat === 'kart'
      ? Math.max(laps, Math.round((laps * 1.25) / abrasion))
      : isWet
      ? Math.max(4, Math.round((laps * 0.75) / abrasion))
      : Math.max(2, Math.round(laps * 0.30));
  const lightRainMin =
    cat === 'kart' && isWet
      ? laps
      : Math.max(2, Math.round(lightRainMax * 0.80));

  // Heavy Rain (Wet): optimal in heavy rain (F2/F1)
  const heavyRainMax = isHeavyRain
    ? Math.max(5, Math.round((laps * 0.82) / abrasion))
    : isLightRain
    ? Math.max(3, Math.round(laps * 0.55))
    : Math.max(2, Math.round(laps * 0.25));
  const heavyRainMin = Math.max(2, Math.round(heavyRainMax * 0.80));

  let optimalCompound: TireCompound = 'Médio';
  if (isLightRain) {
    optimalCompound = 'Chuva Leve';
  } else if (isHeavyRain) {
    optimalCompound = rules.allowedCompounds.includes('Chuva Pesada') ? 'Chuva Pesada' : 'Chuva Leve';
  } else if (cat === 'kart') {
    optimalCompound = 'Médio';
  } else if (
    (abrasion >= 1.08 || track.id === 'f1_bahrain') &&
    rules.allowedCompounds.includes('Duro')
  ) {
    optimalCompound = 'Duro';
  } else if (
    (abrasion <= 0.98 ||
      track.id === 'f1_monaco' ||
      track.id === 'f1_monza' ||
      track.id === 'f1_canada' ||
      track.id === 'f1_jeddah' ||
      track.id === 'kart_genk') &&
    rules.allowedCompounds.includes('Macio')
  ) {
    optimalCompound = 'Macio';
  } else {
    optimalCompound = 'Médio';
  }

  return {
    Macio: {
      compound: 'Macio',
      minLaps: softMin,
      maxLaps: softMax,
      paceNote: isWet ? 'Perigoso na chuva (Aquaplanagem)' : '-0.60s/volta vs Médio',
      durabilityNote: `Duração: ${softMin} a ${softMax} voltas`,
      isOptimal: optimalCompound === 'Macio',
      idealReason: isWet
        ? 'Pneu liso (Slick) não drena água! Alto risco de rodada e perda severa de tempo na chuva.'
        : optimalCompound === 'Macio'
        ? 'Asfalto de baixo desgaste! O pneu Macio entrega máxima velocidade (-0.60s/v vs Médio).'
        : 'Alto ganho inicial de velocidade (-0.60s/v), ideal para stints curtos ou ataque final.',
    },
    Médio: {
      compound: 'Médio',
      minLaps: medMin,
      maxLaps: medMax,
      paceNote: isWet
        ? 'Sem aderência na chuva'
        : cat === 'kart'
        ? 'Slick Oficial (Corrida Direta)'
        : 'Ritmo equilibrado (-0.45s/v vs Duro)',
      durabilityNote:
        cat === 'kart'
          ? `Dura toda a prova (${laps}v)`
          : `Duração: ${medMin} a ${medMax} voltas`,
      isOptimal: optimalCompound === 'Médio',
      idealReason: isWet
        ? 'Pneu de pista seca! Troque para pneu de Chuva para não aquaplanar.'
        : cat === 'kart'
        ? 'Composto Slick oficial do Karting: calibrado para completar a prova inteira com ~45-55% de borracha restante.'
        : 'Equilíbrio ideal entre velocidade e desgaste (~75% da prova) para estratégia de 1 pit stop.',
    },
    Duro: {
      compound: 'Duro',
      minLaps: hardMin,
      maxLaps: hardMax,
      paceNote: isWet ? 'Escorregadio na chuva' : '+0.45s/volta vs Médio (Alta duração)',
      durabilityNote: `Duração: ${hardMin} a ${hardMax} voltas`,
      isOptimal: optimalCompound === 'Duro',
      idealReason: isWet
        ? 'Composto rígido de pista seca; não aquece nem drena água sob chuva.'
        : `Asfalto abrasivo (${abrasion}x)! Aguenta até ~100% da prova com desgaste mínimo.`,
    },
    'Chuva Leve': {
      compound: 'Chuva Leve',
      minLaps: lightRainMin,
      maxLaps: lightRainMax,
      paceNote:
        cat === 'kart' || cat === 'f3'
          ? isWet
            ? '★ Composto Oficial de Chuva'
            : 'Superaquece no seco'
          : isLightRain
          ? '★ Ideal p/ Chuva Leve'
          : isHeavyRain
          ? 'Sofre com excesso de água'
          : 'Superaquece no seco',
      durabilityNote:
        cat === 'kart' && isWet
          ? `Dura toda a prova (${laps}v)`
          : `Duração: ${lightRainMin} a ${lightRainMax} voltas`,
      isOptimal: optimalCompound === 'Chuva Leve',
      idealReason: isWet
        ? 'Composto sulcado de chuva! Garante aderência nas curvas molhadas e evita rodadas.'
        : 'Borracha macia sulcada que superaquece rápido em asfalto seco.',
    },
    'Chuva Pesada': {
      compound: 'Chuva Pesada',
      minLaps: heavyRainMin,
      maxLaps: heavyRainMax,
      paceNote: isHeavyRain
        ? '★ Ideal p/ Tempestade'
        : isLightRain
        ? 'Seguro, porém mais lento que Chuva Leve'
        : 'Derrete no seco',
      durabilityNote: `Duração: ${heavyRainMin} a ${heavyRainMax} voltas`,
      isOptimal: optimalCompound === 'Chuva Pesada',
      idealReason: isHeavyRain
        ? 'Sulcos profundos para drenagem máxima! Obrigatório sob Chuva Pesada na F2/F1.'
        : isLightRain
        ? "Evita rodadas, mas aquece demais quando há pouca lâmina d'água."
        : 'Inadequado para pista seca: sofre superaquecimento severo.',
    },
  };
};

export interface TeamTireAdvice {
  recommendedTire: TireCompound;
  title: string;
  reason: string;
  badgeStyle: string;
}

export const getTeamTireAdvice = (
  track: Track,
  effectiveLaps?: number,
  category?: MotorsportCategory
): TeamTireAdvice => {
  const cat = category || track.category;
  const rules = CATEGORY_RULES[cat];
  const laps = Math.max(5, effectiveLaps ?? track.laps);
  const details = getTireDurabilityDetails(track, laps, cat);

  if (track.weather === 'Chuva Leve') {
    const label = getCategoryTireLabel('Chuva Leve', cat);
    return {
      recommendedTire: 'Chuva Leve',
      title: `Pista Úmida · ${label} Obrigatório`,
      reason: `Chuva leve no circuito! Equipe o pneu ${label} para manter aderência nas curvas e evitar aquaplanagem.`,
      badgeStyle: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    };
  }

  if (track.weather === 'Chuva Pesada' || track.weather === 'Chuva') {
    const recWet: TireCompound = rules.allowedCompounds.includes('Chuva Pesada')
      ? 'Chuva Pesada'
      : 'Chuva Leve';
    const label = getCategoryTireLabel(recWet, cat);
    return {
      recommendedTire: recWet,
      title: `Tempestade · ${label} Obrigatório`,
      reason: `Muita água acumulada no asfalto! O pneu ${label} é indispensável para drenar a pista e evitar rodadas.`,
      badgeStyle:
        recWet === 'Chuva Pesada'
          ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    };
  }

  if (cat === 'kart') {
    return {
      recommendedTire: 'Médio',
      title: 'Pista Seca · Slick Kart Oficial',
      reason: `Corrida Sprint direta de ${laps} voltas sem pit stop. O Slick Kart mantém aderência firme até a bandeirada (~45–55% de saúde final).`,
      badgeStyle: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    };
  }

  if (details.Duro.isOptimal && rules.allowedCompounds.includes('Duro')) {
    return {
      recommendedTire: 'Duro',
      title: 'Alta Abrasão · Pneu Duro Ideal',
      reason: `Asfalto abrasivo (${track.tireAbrasion}x) em ${laps} voltas. O pneu Duro aguenta ${details.Duro.minLaps}-${details.Duro.maxLaps} voltas com alta consistência!`,
      badgeStyle: 'bg-slate-700/50 text-slate-200 border-slate-500/40',
    };
  }

  if (details.Macio.isOptimal && rules.allowedCompounds.includes('Macio')) {
    return {
      recommendedTire: 'Macio',
      title: 'Baixa Degradação · Pneu Macio Ideal',
      reason: `Asfalto suave (${track.tireAbrasion}x). O pneu Macio rende -0.60s/volta sobre o Médio e dura até ${details.Macio.maxLaps} voltas!`,
      badgeStyle: 'bg-red-500/20 text-red-300 border-red-500/40',
    };
  }

  return {
    recommendedTire: 'Médio',
    title: 'Estratégia Equilibrada · Pneu Médio',
    reason: `Pista seca equilibrada (${laps} voltas). O pneu Médio dura ${details.Médio.minLaps} a ${details.Médio.maxLaps} voltas, ideal para estratégia de 1 pit stop.`,
    badgeStyle: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  };
};

export interface TireWearPerLapEstimate {
  wearPerLap: number;          // Percentage lost per lap (e.g. 9.4)
  formatted: string;           // e.g. "-9.4%/v"
  estTotalLapsFromFresh: number; // Estimated laps from 100% down to pit threshold (25% or 45% in Kart)
  estRemainingLaps: number;    // Estimated laps remaining from currentTireHealth down to pit threshold
}

export const getStrategyWearMultiplier = (strategyStat = 85): number => {
  const s = Math.max(40, Math.min(99, strategyStat));
  if (s >= 85) {
    // 85 -> 1.00 | 92 -> 0.923 (-7.7%) | 99 -> 0.832 (-16.8% wear vs avg)
    const basePart = Math.min(s, 92) - 85;
    const elitePart = Math.max(0, s - 92);
    return Number((1 - basePart * 0.011 - elitePart * 0.013).toFixed(4));
  }
  // 80..85 -> +0..4% | < 80 -> up to +12% wear (capped cleanly for Kart/F3 balance)
  const mildPenalty = (85 - Math.max(80, s)) * 0.008;
  const lowPenalty = Math.min(0.08, Math.max(0, 80 - s) * 0.006);
  return Number((1 + mildPenalty + lowPenalty).toFixed(4));
};

export const getEstimatedTireWearPerLap = (params: {
  track: Track;
  totalLaps: number;
  category: MotorsportCategory;
  compound: TireCompound;
  drivingStyle: 'conservador' | 'equilibrado' | 'agressivo';
  raceMode: RaceMode;
  weather?: WeatherCondition;
  trackFlagState?: TrackFlagState;
  ersBoostActive?: boolean;
  tireTempC?: number;
  currentTireHealth?: number;
  chassiLevel?: number;
  strategyStat?: number;
}): TireWearPerLapEstimate => {
  const {
    track,
    totalLaps,
    category,
    compound,
    drivingStyle,
    raceMode,
    weather = track.weather,
    trackFlagState = 'green',
    ersBoostActive = false,
    tireTempC = 90,
    currentTireHealth = 100,
    strategyStat = 85,
  } = params;

  const catRules = CATEGORY_RULES[category];
  const isStrategicMode = raceMode === 'estrategico' || raceMode === 'profissional';
  const isProMode = raceMode === 'profissional';
  const hasSafetyCarActive = catRules.hasSafetyCar && isProMode;
  const activeFlag: TrackFlagState = hasSafetyCarActive ? trackFlagState : 'green';

  const baseWearUnit = !catRules.hasPitStops
    ? 48 / Math.max(5, totalLaps)
    : 100 / Math.max(5.5, totalLaps * 0.72);

  const effectiveStyle: 'conservador' | 'equilibrado' | 'agressivo' =
    catRules.allowedDrivingStyles.includes(drivingStyle) ? drivingStyle : 'equilibrado';

  const wearStyleMult =
    effectiveStyle === 'agressivo' ? 1.26 : effectiveStyle === 'conservador' ? 0.78 : 1.0;

  const isLightRain = weather === 'Chuva Leve';
  const isHeavyRain = weather === 'Chuva Pesada' || weather === 'Chuva';
  const isRain = isLightRain || isHeavyRain;
  const hasHeavyWetCompound = catRules.allowedCompounds.includes('Chuva Pesada');

  let compoundWearMult = 1.0;
  if (!catRules.hasPitStops) {
    if (compound === 'Chuva Leve') {
      compoundWearMult = isRain ? 0.96 : 1.38;
    } else {
      compoundWearMult = !isRain ? 0.96 : 1.35;
    }
  } else if (compound === 'Macio') {
    compoundWearMult = isStrategicMode ? 1.38 : 1.28;
  } else if (compound === 'Médio') {
    compoundWearMult = isStrategicMode ? 0.98 : 0.94;
  } else if (compound === 'Duro') {
    compoundWearMult = isStrategicMode ? 0.72 : 0.70;
  } else if (compound === 'Chuva Leve') {
    compoundWearMult = isLightRain
      ? 0.96
      : isHeavyRain
      ? hasHeavyWetCompound
        ? 1.22
        : 1.0
      : 1.75;
  } else if (compound === 'Chuva Pesada') {
    compoundWearMult = isHeavyRain ? 0.94 : isLightRain ? 1.24 : 1.95;
  }

  if (!isRain && catRules.hasPitStops) {
    if (track.tireAbrasion >= 1.08) {
      if (compound === 'Macio') compoundWearMult *= 1.14;
      if (compound === 'Duro') compoundWearMult *= 0.88;
    } else if (track.tireAbrasion <= 0.98) {
      if (compound === 'Macio') compoundWearMult *= 0.88;
      if (compound === 'Duro') compoundWearMult *= 1.06;
    }
  }

  let proWearMult = 1.0;
  if (catRules.hasErs) {
    if (activeFlag !== 'green') {
      proWearMult = activeFlag === 'sc' ? 0.50 : 0.70;
    } else if (ersBoostActive) {
      proWearMult = 1.15;
    } else if (effectiveStyle === 'conservador') {
      proWearMult = 0.88;
    }
  }

  const hotThreshold = 108 + Math.max(0, (strategyStat - 85) * 0.35);
  if (catRules.hasTireTemp && tireTempC > hotThreshold) {
    proWearMult *= 1.25;
  }

  const proWearFactor = catRules.hasErs || catRules.hasTireTemp ? proWearMult : 1.0;
  const chassiWearMult = Math.max(0.76, 1 - ((params.chassiLevel ?? 1) - 1) * 0.025);
  const strategyWearMult = getStrategyWearMultiplier(strategyStat);
  const rawWear =
    baseWearUnit *
    track.tireAbrasion *
    wearStyleMult *
    compoundWearMult *
    proWearFactor *
    chassiWearMult *
    strategyWearMult;
  const wearPerLap = Math.max(0.5, Number(rawWear.toFixed(1)));

  const pitThreshold = !catRules.hasPitStops ? 42 : 25;
  const usableFromFresh = Math.max(10, 100 - pitThreshold);
  const usableRemaining = Math.max(0, currentTireHealth - pitThreshold);

  const estTotalLapsFromFresh = !catRules.hasPitStops
    ? totalLaps
    : Math.max(1, Math.round(usableFromFresh / Math.max(1, wearPerLap)));
  const estRemainingLaps = !catRules.hasPitStops
    ? Math.max(1, Math.round(usableRemaining / Math.max(1, wearPerLap)))
    : Math.max(0, Math.floor(usableRemaining / Math.max(1, wearPerLap)));

  return {
    wearPerLap,
    formatted: `-${wearPerLap.toFixed(1)}%/v`,
    estTotalLapsFromFresh,
    estRemainingLaps,
  };
};

export const CAREER_MILESTONES: CareerMilestone[] = [
  {
    id: 'first_win',
    title: 'Primeira Vitória',
    description: 'Vença sua primeira corrida oficial na carreira.',
    conditionType: 'wins',
    targetValue: 1,
    rewardMoney: 1.0,
    rewardXp: 8,
    categoryTag: 'Vitórias & Pódios'
  },
  {
    id: 'poles_5',
    title: '5 Pole Positions',
    description: 'Conquiste 5 pole positions oficiais na carreira.',
    conditionType: 'poles',
    targetValue: 5,
    rewardMoney: 1.8,
    rewardXp: 10,
    categoryTag: 'Vitórias & Pódios'
  },
  {
    id: 'podiums_10',
    title: '10 Pódios na Carreira',
    description: 'Suba ao pódio (Top 3) em 10 corridas ao longo da sua trajetória.',
    conditionType: 'podiums',
    targetValue: 10,
    rewardMoney: 2.5,
    rewardXp: 12,
    categoryTag: 'Vitórias & Pódios'
  },
  {
    id: 'podiums_25',
    title: 'Lenda dos Pódios (25 Pódios)',
    description: 'Acumule 25 pódios de prestígio no automobilismo.',
    conditionType: 'podiums',
    targetValue: 25,
    rewardMoney: 6.0,
    rewardXp: 20,
    categoryTag: 'Vitórias & Pódios'
  },
  {
    id: 'first_championship',
    title: 'Primeira Vitória no Campeonato',
    description: 'Conquiste seu primeiro título de Campeão da temporada.',
    conditionType: 'championships',
    targetValue: 1,
    rewardMoney: 5.0,
    rewardXp: 25,
    categoryTag: 'Evolução & Títulos'
  },
  {
    id: 'races_10',
    title: 'Estreante de Garra',
    description: 'Dispute 10 corridas no automobilismo profissional.',
    conditionType: 'races',
    targetValue: 10,
    rewardMoney: 0.8,
    rewardXp: 5,
    categoryTag: 'Experiência & Riqueza'
  },
  {
    id: 'races_30',
    title: 'Veterano das Pistas',
    description: 'Dispute 30 Grandes Prêmios ao longo da sua carreira.',
    conditionType: 'races',
    targetValue: 30,
    rewardMoney: 3.0,
    rewardXp: 15,
    categoryTag: 'Experiência & Riqueza'
  },
  {
    id: 'ovr_80',
    title: 'Mestre da Telemetria',
    description: 'Alcance uma Média FIA de 80 OVR ou mais.',
    conditionType: 'driver_ovr',
    targetValue: 80,
    rewardMoney: 2.0,
    rewardXp: 15,
    categoryTag: 'Evolução & Títulos'
  },
  {
    id: 'reach_f1',
    title: 'Chegada à Fórmula 1',
    description: 'Alcance o topo do automobilismo e ingresse na categoria F1.',
    conditionType: 'category_f1',
    targetValue: 1,
    rewardMoney: 10.0,
    rewardXp: 40,
    categoryTag: 'Evolução & Títulos'
  },
  {
    id: 'millionaire',
    title: 'Magnata das Pistas',
    description: 'Acumule $15.0M ou mais no seu orçamento bancário.',
    conditionType: 'money',
    targetValue: 15,
    rewardMoney: 2.5,
    rewardXp: 20,
    categoryTag: 'Experiência & Riqueza'
  }
];

// ================= MODO CARREIRA DE EQUIPE: MERCADO DE PILOTOS, CONTRATOS E ENGENHARIA =================

export interface MarketDriverCandidate {
  id: string;
  name: string;
  nationality: string;
  category: MotorsportCategory;
  tierLabel: 'Jovem Promessa' | 'Titular Sólido' | 'Estrela da Categoria';
  age: number;
  helmetColor: string;
  helmetSecondaryColor: string;
  attributes: DriverAttributes;
  potential: number;
  baseSalaryPerSeason: number; // $M por temporada
  signingBonus: number;        // $M luvas de assinatura
  buyoutMultiplier: number;    // Multiplicador para multa rescisória
  defaultPreference?: 'equilibrado' | 'speed' | 'technique' | 'combat' | 'focus' | 'strategy';
}

export const DRIVER_MARKET_POOL: MarketDriverCandidate[] = [
  // ---- KART MARKET ----
  {
    id: 'mkt_kart_1',
    name: 'Enzo Câmara',
    nationality: 'Brasil 🇧🇷',
    category: 'kart',
    tierLabel: 'Jovem Promessa',
    age: 15,
    helmetColor: '#10b981',
    helmetSecondaryColor: '#facc15',
    attributes: { speed: 52, technique: 50, combat: 49, focus: 49, strategy: 47 },
    potential: 89,
    baseSalaryPerSeason: 0.15,
    signingBonus: 0.08,
    buyoutMultiplier: 1.4,
  },
  {
    id: 'mkt_kart_2',
    name: 'Matteo Rossi',
    nationality: 'Itália 🇮🇹',
    category: 'kart',
    tierLabel: 'Jovem Promessa',
    age: 15,
    helmetColor: '#ef4444',
    helmetSecondaryColor: '#ffffff',
    attributes: { speed: 49, technique: 52, combat: 49, focus: 48, strategy: 48 },
    potential: 88,
    baseSalaryPerSeason: 0.15,
    signingBonus: 0.08,
    buyoutMultiplier: 1.4,
  },
  {
    id: 'mkt_kart_3',
    name: 'Lucas Ferreira',
    nationality: 'Portugal 🇵🇹',
    category: 'kart',
    tierLabel: 'Titular Sólido',
    age: 16,
    helmetColor: '#38bdf8',
    helmetSecondaryColor: '#1e3a8a',
    attributes: { speed: 54, technique: 53, combat: 52, focus: 53, strategy: 52 },
    potential: 85,
    baseSalaryPerSeason: 0.22,
    signingBonus: 0.12,
    buyoutMultiplier: 1.5,
  },
  {
    id: 'mkt_kart_4',
    name: 'Liam O’Connor',
    nationality: 'Reino Unido 🇬🇧',
    category: 'kart',
    tierLabel: 'Titular Sólido',
    age: 16,
    helmetColor: '#a855f7',
    helmetSecondaryColor: '#f8fafc',
    attributes: { speed: 53, technique: 53, combat: 55, focus: 52, strategy: 51 },
    potential: 86,
    baseSalaryPerSeason: 0.22,
    signingBonus: 0.12,
    buyoutMultiplier: 1.5,
  },
  {
    id: 'mkt_kart_5',
    name: 'Kenji Takahashi',
    nationality: 'Japão 🇯🇵',
    category: 'kart',
    tierLabel: 'Estrela da Categoria',
    age: 17,
    helmetColor: '#f97316',
    helmetSecondaryColor: '#111827',
    attributes: { speed: 56, technique: 56, combat: 57, focus: 55, strategy: 55 },
    potential: 90,
    baseSalaryPerSeason: 0.30,
    signingBonus: 0.18,
    buyoutMultiplier: 1.6,
  },
  {
    id: 'mkt_kart_6',
    name: 'Hugo Moreau',
    nationality: 'França 🇫🇷',
    category: 'kart',
    tierLabel: 'Estrela da Categoria',
    age: 17,
    helmetColor: '#e6ff55',
    helmetSecondaryColor: '#0f172a',
    attributes: { speed: 55, technique: 56, combat: 55, focus: 57, strategy: 55 },
    potential: 89,
    baseSalaryPerSeason: 0.28,
    signingBonus: 0.16,
    buyoutMultiplier: 1.6,
  },

  // ---- F3 MARKET ----
  {
    id: 'mkt_f3_1',
    name: 'Rafael Câmara Jr',
    nationality: 'Brasil 🇧🇷',
    category: 'f3',
    tierLabel: 'Jovem Promessa',
    age: 18,
    helmetColor: '#22c55e',
    helmetSecondaryColor: '#facc15',
    attributes: { speed: 72, technique: 70, combat: 69, focus: 69, strategy: 68 },
    potential: 91,
    baseSalaryPerSeason: 0.35,
    signingBonus: 0.20,
    buyoutMultiplier: 1.5,
  },
  {
    id: 'mkt_f3_2',
    name: 'Tuukka Taponen',
    nationality: 'Finlândia 🇫🇮',
    category: 'f3',
    tierLabel: 'Jovem Promessa',
    age: 18,
    helmetColor: '#38bdf8',
    helmetSecondaryColor: '#ffffff',
    attributes: { speed: 69, technique: 70, combat: 69, focus: 72, strategy: 69 },
    potential: 90,
    baseSalaryPerSeason: 0.34,
    signingBonus: 0.18,
    buyoutMultiplier: 1.5,
  },
  {
    id: 'mkt_f3_3',
    name: 'Arvid Lindblade',
    nationality: 'Reino Unido 🇬🇧',
    category: 'f3',
    tierLabel: 'Titular Sólido',
    age: 19,
    helmetColor: '#ef4444',
    helmetSecondaryColor: '#1e3a8a',
    attributes: { speed: 75, technique: 74, combat: 76, focus: 72, strategy: 70 },
    potential: 91,
    baseSalaryPerSeason: 0.48,
    signingBonus: 0.26,
    buyoutMultiplier: 1.6,
  },
  {
    id: 'mkt_f3_4',
    name: 'Charlie Wurz',
    nationality: 'Áustria 🇦🇹',
    category: 'f3',
    tierLabel: 'Titular Sólido',
    age: 19,
    helmetColor: '#f43f5e',
    helmetSecondaryColor: '#f8fafc',
    attributes: { speed: 72, technique: 72, combat: 73, focus: 73, strategy: 73 },
    potential: 88,
    baseSalaryPerSeason: 0.45,
    signingBonus: 0.24,
    buyoutMultiplier: 1.5,
  },
  {
    id: 'mkt_f3_5',
    name: 'Leonardo Fornarolli',
    nationality: 'Itália 🇮🇹',
    category: 'f3',
    tierLabel: 'Estrela da Categoria',
    age: 20,
    helmetColor: '#0284c7',
    helmetSecondaryColor: '#facc15',
    attributes: { speed: 73, technique: 79, combat: 74, focus: 77, strategy: 77 },
    potential: 92,
    baseSalaryPerSeason: 0.62,
    signingBonus: 0.35,
    buyoutMultiplier: 1.7,
  },
  {
    id: 'mkt_f3_6',
    name: 'Gabriele Minni',
    nationality: 'Itália 🇮🇹',
    category: 'f3',
    tierLabel: 'Estrela da Categoria',
    age: 20,
    helmetColor: '#e10600',
    helmetSecondaryColor: '#ffffff',
    attributes: { speed: 79, technique: 76, combat: 73, focus: 75, strategy: 72 },
    potential: 92,
    baseSalaryPerSeason: 0.60,
    signingBonus: 0.34,
    buyoutMultiplier: 1.7,
  },

  // ---- F2 MARKET ----
  {
    id: 'mkt_f2_1',
    name: 'Enzo Fittipalde',
    nationality: 'Brasil 🇧🇷',
    category: 'f2',
    tierLabel: 'Titular Sólido',
    age: 21,
    helmetColor: '#10b981',
    helmetSecondaryColor: '#facc15',
    attributes: { speed: 80, technique: 81, combat: 81, focus: 79, strategy: 79 },
    potential: 91,
    baseSalaryPerSeason: 0.78,
    signingBonus: 0.40,
    buyoutMultiplier: 1.6,
  },
  {
    id: 'mkt_f2_2',
    name: 'Pepe Marti',
    nationality: 'Espanha 🇪🇸',
    category: 'f2',
    tierLabel: 'Jovem Promessa',
    age: 19,
    helmetColor: '#f97316',
    helmetSecondaryColor: '#111827',
    attributes: { speed: 79, technique: 84, combat: 81, focus: 78, strategy: 78 },
    potential: 92,
    baseSalaryPerSeason: 0.70,
    signingBonus: 0.35,
    buyoutMultiplier: 1.5,
  },
  {
    id: 'mkt_f2_3',
    name: 'Paul Aronn',
    nationality: 'Estônia 🇪🇪',
    category: 'f2',
    tierLabel: 'Estrela da Categoria',
    age: 20,
    helmetColor: '#38bdf8',
    helmetSecondaryColor: '#0f172a',
    attributes: { speed: 82, technique: 87, combat: 79, focus: 83, strategy: 79 },
    potential: 93,
    baseSalaryPerSeason: 0.95,
    signingBonus: 0.50,
    buyoutMultiplier: 1.7,
  },
  {
    id: 'mkt_f2_4',
    name: 'Isack Hajar',
    nationality: 'França 🇫🇷',
    category: 'f2',
    tierLabel: 'Estrela da Categoria',
    age: 20,
    helmetColor: '#f59e0b',
    helmetSecondaryColor: '#1e3a8a',
    attributes: { speed: 89, technique: 84, combat: 86, focus: 79, strategy: 77 },
    potential: 94,
    baseSalaryPerSeason: 1.05,
    signingBonus: 0.55,
    buyoutMultiplier: 1.8,
  },
  {
    id: 'mkt_f2_5',
    name: 'Victor Martinz',
    nationality: 'França 🇫🇷',
    category: 'f2',
    tierLabel: 'Titular Sólido',
    age: 22,
    helmetColor: '#8b5cf6',
    helmetSecondaryColor: '#ffffff',
    attributes: { speed: 87, technique: 83, combat: 78, focus: 79, strategy: 78 },
    potential: 90,
    baseSalaryPerSeason: 0.85,
    signingBonus: 0.45,
    buyoutMultiplier: 1.6,
  },
  {
    id: 'mkt_f2_6',
    name: 'Jak Crauford',
    nationality: 'Estados Unidos 🇺🇸',
    category: 'f2',
    tierLabel: 'Jovem Promessa',
    age: 19,
    helmetColor: '#2563eb',
    helmetSecondaryColor: '#f43f5e',
    attributes: { speed: 80, technique: 79, combat: 85, focus: 81, strategy: 80 },
    potential: 91,
    baseSalaryPerSeason: 0.75,
    signingBonus: 0.38,
    buyoutMultiplier: 1.5,
  },

  // ---- F1 MARKET ----
  {
    id: 'mkt_f1_1',
    name: 'Gabriel Bortolatto',
    nationality: 'Brasil 🇧🇷',
    category: 'f1',
    tierLabel: 'Jovem Promessa',
    age: 20,
    helmetColor: '#22c55e',
    helmetSecondaryColor: '#facc15',
    attributes: { speed: 88, technique: 91, combat: 86, focus: 87, strategy: 83 },
    potential: 95,
    baseSalaryPerSeason: 1.40,
    signingBonus: 0.75,
    buyoutMultiplier: 1.7,
  },
  {
    id: 'mkt_f1_2',
    name: 'Kimi Antonelo',
    nationality: 'Itália 🇮🇹',
    category: 'f1',
    tierLabel: 'Jovem Promessa',
    age: 19,
    helmetColor: '#2dd4bf',
    helmetSecondaryColor: '#ffffff',
    attributes: { speed: 95, technique: 91, combat: 86, focus: 82, strategy: 81 },
    potential: 96,
    baseSalaryPerSeason: 1.45,
    signingBonus: 0.80,
    buyoutMultiplier: 1.7,
  },
  {
    id: 'mkt_f1_3',
    name: 'Carlos Saenz',
    nationality: 'Espanha 🇪🇸',
    category: 'f1',
    tierLabel: 'Titular Sólido',
    age: 29,
    helmetColor: '#ef4444',
    helmetSecondaryColor: '#facc15',
    attributes: { speed: 84, technique: 89, combat: 90, focus: 91, strategy: 96 },
    potential: 93,
    baseSalaryPerSeason: 2.10,
    signingBonus: 1.10,
    buyoutMultiplier: 1.8,
  },
  {
    id: 'mkt_f1_4',
    name: 'Pierre Gasli',
    nationality: 'França 🇫🇷',
    category: 'f1',
    tierLabel: 'Titular Sólido',
    age: 28,
    helmetColor: '#0284c7',
    helmetSecondaryColor: '#ec4899',
    attributes: { speed: 88, technique: 89, combat: 87, focus: 87, strategy: 84 },
    potential: 91,
    baseSalaryPerSeason: 1.75,
    signingBonus: 0.90,
    buyoutMultiplier: 1.7,
  },
  {
    id: 'mkt_f1_5',
    name: 'Lando Norrix',
    nationality: 'Reino Unido 🇬🇧',
    category: 'f1',
    tierLabel: 'Estrela da Categoria',
    age: 25,
    helmetColor: '#e6ff55',
    helmetSecondaryColor: '#ff8000',
    attributes: { speed: 96, technique: 94, combat: 81, focus: 90, strategy: 89 },
    potential: 96,
    baseSalaryPerSeason: 2.80,
    signingBonus: 1.50,
    buyoutMultiplier: 2.0,
  },
  {
    id: 'mkt_f1_6',
    name: 'Charles Leclaire',
    nationality: 'Mônaco 🇲🇨',
    category: 'f1',
    tierLabel: 'Estrela da Categoria',
    age: 26,
    helmetColor: '#e10600',
    helmetSecondaryColor: '#ffffff',
    attributes: { speed: 98, technique: 95, combat: 88, focus: 89, strategy: 80 },
    potential: 96,
    baseSalaryPerSeason: 2.95,
    signingBonus: 1.60,
    buyoutMultiplier: 2.0,
  },
];

export const getDriverMarketCandidates = (
  category: MotorsportCategory,
  excludeNames: string[] = []
): MarketDriverCandidate[] => {
  const excluded = new Set(excludeNames.map((n) => n.toLowerCase()));
  const primary = DRIVER_MARKET_POOL.filter(
    (c) => c.category === category && !excluded.has(c.name.toLowerCase())
  );
  // Also allow scouting top young talents from 1 category below if needed
  const lowerCat: MotorsportCategory | null =
    category === 'f1' ? 'f2' : category === 'f2' ? 'f3' : category === 'f3' ? 'kart' : null;
  const secondary = lowerCat
    ? DRIVER_MARKET_POOL.filter(
        (c) => c.category === lowerCat && !excluded.has(c.name.toLowerCase())
      ).slice(0, 2)
    : [];
  return [...primary, ...secondary];
};

const MARKET_DEFAULT_PREFERENCE_BY_ID: Record<
  string,
  'equilibrado' | 'speed' | 'technique' | 'combat' | 'focus' | 'strategy'
> = {
  mkt_kart_1: 'speed',
  mkt_kart_2: 'technique',
  mkt_kart_3: 'equilibrado',
  mkt_kart_4: 'combat',
  mkt_kart_5: 'combat',
  mkt_kart_6: 'focus',
  mkt_f3_1: 'speed',
  mkt_f3_2: 'focus',
  mkt_f3_3: 'combat',
  mkt_f3_4: 'strategy',
  mkt_f3_5: 'technique',
  mkt_f3_6: 'speed',
  mkt_f2_1: 'equilibrado',
  mkt_f2_2: 'technique',
  mkt_f2_3: 'technique',
  mkt_f2_4: 'speed',
  mkt_f2_5: 'speed',
  mkt_f2_6: 'combat',
  mkt_f1_1: 'technique',
  mkt_f1_2: 'speed',
  mkt_f1_3: 'strategy',
  mkt_f1_4: 'equilibrado',
  mkt_f1_5: 'focus',
  mkt_f1_6: 'speed',
};

export const getCandidateDefaultPreference = (
  candidate: MarketDriverCandidate
): 'equilibrado' | 'speed' | 'technique' | 'combat' | 'focus' | 'strategy' => {
  if (candidate.defaultPreference) return candidate.defaultPreference;
  if (MARKET_DEFAULT_PREFERENCE_BY_ID[candidate.id]) {
    return MARKET_DEFAULT_PREFERENCE_BY_ID[candidate.id];
  }
  const attrKeys: (keyof DriverAttributes)[] = ['speed', 'technique', 'combat', 'focus', 'strategy'];
  const avgAttr = attrKeys.reduce((acc, k) => acc + candidate.attributes[k], 0) / 5;
  const strongestKey = [...attrKeys].sort((a, b) => candidate.attributes[b] - candidate.attributes[a])[0];
  return candidate.attributes[strongestKey] >= avgAttr + 2 ? strongestKey : 'equilibrado';
};

export const buildContractFromCandidate = (
  candidate: MarketDriverCandidate,
  years: 1 | 2 | 3,
  currentSeason: number
): TeamContractDriver => {
  // Multi-year contract offers slight annual discount per season, higher buyout fee
  const yearMult = years === 1 ? 1.05 : years === 2 ? 1.0 : 0.94;
  const salaryPerSeason = Number((candidate.baseSalaryPerSeason * yearMult).toFixed(2));
  const buyoutFee = Number((salaryPerSeason * years * candidate.buyoutMultiplier * 0.65).toFixed(2));
  const initialPreference = getCandidateDefaultPreference(candidate);
  return {
    id: `${candidate.id}_${currentSeason}_${Math.floor(Math.random() * 999)}`,
    name: candidate.name,
    nationality: candidate.nationality,
    age: candidate.age,
    helmetColor: candidate.helmetColor,
    helmetSecondaryColor: candidate.helmetSecondaryColor,
    attributes: { ...candidate.attributes },
    potential: candidate.potential,
    xpProgress: 0,
    attributePreference: initialPreference,
    contract: {
      salaryPerSeason,
      yearsRemaining: years,
      buyoutFee,
      signedSeason: currentSeason,
    },
    seasonStats: {
      points: 0,
      wins: 0,
      podiums: 0,
      poles: 0,
    },
  };
};

export const getDepartmentUpgradeCost = (
  dept: keyof TeamDepartments,
  currentLevel: number,
  category: MotorsportCategory
): number => {
  const catBaseMult =
    category === 'kart' ? 0.35 : category === 'f3' ? 0.65 : category === 'f2' ? 1.0 : 1.45;
  const deptWeight =
    dept === 'motor'
      ? 1.15
      : dept === 'aero'
      ? 1.1
      : dept === 'chassi'
      ? 1.05
      : dept === 'centroTreino'
      ? 1.0
      : 0.9;
  return Number((catBaseMult * deptWeight * (0.85 + currentLevel * 0.55)).toFixed(2));
};

export const getDepartmentPerformanceEffects = (
  departments: TeamDepartments,
  category: MotorsportCategory
) => {
  const baseCarPerf =
    category === 'kart' ? 50 : category === 'f3' ? 69 : category === 'f2' ? 79 : 81;
  const baseReliability =
    category === 'kart' ? 92 : category === 'f3' ? 88 : category === 'f2' ? 86 : 84;

  const carPerformance = Math.min(
    99,
    Math.round(
      baseCarPerf +
        (departments.motor - 1) * 1.4 +
        (departments.aero - 1) * 1.3 +
        (departments.chassi - 1) * 0.9
    )
  );
  const reliability = Math.min(99, Math.round(baseReliability + (departments.chassi - 1) * 1.2));
  const pitStopReductionSec = Number(((departments.box - 1) * 0.24).toFixed(2));
  const tireWearReductionPct = Math.round((departments.chassi - 1) * 2.5);
  const chassiWearMult = Number(Math.max(0.75, 1 - tireWearReductionPct / 100).toFixed(3));
  const tireWearMultiplier = chassiWearMult;
  const pitErrorReduction = Number(Math.min(0.65, (departments.box - 1) * 0.07).toFixed(2));
  const pitErrorRiskMult = Number(Math.max(0.35, 1 - pitErrorReduction).toFixed(2));
  const trainingXpPerRace = 28 + (departments.centroTreino - 1) * 14;
  const driverXpMultiplier = Number((1 + (departments.centroTreino - 1) * 0.18).toFixed(2));

  const attributeBonuses: Partial<DriverAttributes> = {
    speed: Math.max(1, Math.round(departments.motor * 0.8)),
    technique: Math.max(1, Math.round(departments.aero * 0.8)),
    combat: Math.max(1, Math.round((departments.motor + departments.aero) * 0.38)),
    focus: Math.max(1, Math.round(departments.chassi * 0.75)),
    strategy: Math.max(1, Math.round((departments.box + departments.centroTreino) * 0.38)),
  };

  return {
    carPerformance,
    reliability,
    pitStopReductionSec,
    tireWearReductionPct,
    chassiWearMult,
    tireWearMultiplier,
    pitErrorReduction,
    pitErrorRiskMult,
    trainingXpPerRace,
    driverXpMultiplier,
    attributeBonuses,
  };
};

export const getCustomTeamVirtualTeam = (
  customTeam: CustomTeamCareerData,
  category: MotorsportCategory
): Team => {
  const effects = getDepartmentPerformanceEffects(customTeam.departments, category);
  return {
    id: customTeam.teamId,
    name: customTeam.teamName,
    shortName: customTeam.shortName,
    color: customTeam.primaryColor,
    secondaryColor: customTeam.secondaryColor,
    category,
    carPerformance: effects.carPerformance,
    reliability: effects.reliability,
    bonusType: `Motor Nv.${customTeam.departments.motor} · Aero Nv.${customTeam.departments.aero} · Chassi Nv.${customTeam.departments.chassi}`,
    prestige: Math.min(10, Math.round((effects.carPerformance - 40) / 6)),
    attributeBonuses: effects.attributeBonuses,
  };
};

