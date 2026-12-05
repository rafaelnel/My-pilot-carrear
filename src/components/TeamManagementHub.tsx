import React, { useState } from 'react';
import {
  Users,
  Wrench,
  TrendingUp,
  Zap,
  Shield,
  Flame,
  Target,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  Sparkles,
  Clock
} from 'lucide-react';
import {
  Driver,
  TeamDepartments,
  DriverAttributes,
  AttributePreference
} from '../types';
import {
  MarketDriverCandidate,
  getDriverMarketCandidates,
  getCandidateDefaultPreference,
  buildContractFromCandidate,
  getDepartmentUpgradeCost,
  getDepartmentPerformanceEffects
} from '../data/gameData';
import { HelmetVector, CategoryCarVector } from './MotorsportVectors';

interface TeamManagementHubProps {
  driver: Driver;
  currentSeason: number;
  constructorRank: number;
  constructorPoints: number;
  onSignMarketDriver: (
    slotIndex: 0 | 1,
    candidate: MarketDriverCandidate,
    contractYears: 1 | 2 | 3,
    totalUpfrontCost: number
  ) => void;
  onRenewDriverContract: (slotIndex: 0 | 1, extraYears: 1 | 2, renewalCost: number) => void;
  onUpgradeDepartment: (deptKey: keyof TeamDepartments, cost: number) => void;
  onUpdateTeamColors: (primaryColor: string, secondaryColor: string) => void;
}

const ATTRIBUTE_PREF_META: Record<
  AttributePreference,
  { short: string; label: string; badgeClass: string }
> = {
  equilibrado: {
    short: 'EQUIL',
    label: 'Equilibrado',
    badgeClass: 'bg-white/10 text-white border-white/25'
  },
  speed: {
    short: 'VEL',
    label: 'Velocidade',
    badgeClass: 'bg-[#38bdf8]/15 text-[#38bdf8] border-[#38bdf8]/40'
  },
  technique: {
    short: 'TEC',
    label: 'Técnica',
    badgeClass: 'bg-[#e6ff55]/15 text-[#e6ff55] border-[#e6ff55]/40'
  },
  combat: {
    short: 'CMB',
    label: 'Combate',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
  },
  focus: {
    short: 'FOC',
    label: 'Foco',
    badgeClass: 'bg-[#ff5f8f]/15 text-[#ff5f8f] border-[#ff5f8f]/40'
  },
  strategy: {
    short: 'EST',
    label: 'Estratégia',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-400/40'
  }
};

const calculateOvr = (attrs: DriverAttributes): number => {
  const sum = attrs.speed + attrs.technique + attrs.combat + attrs.focus + attrs.strategy;
  return Number((sum / 5).toFixed(1));
};

/**
 * TAB 1 (GARAGEM NO MODO EQUIPE): SOMENTE INFORMAÇÕES DO CARRO & INFORMAÇÕES DA DUPLA DE PILOTOS
 * - Sem mercado de pilotos nesta tela
 * - Evolução automática dos pilotos sem controle do jogador (cada piloto exibe seu foco natural padrão)
 */
export const TeamDriversAndMarketPanel: React.FC<TeamManagementHubProps> = ({
  driver,
  constructorRank,
  constructorPoints,
  onUpdateTeamColors
}) => {
  const customTeam = driver.customTeam;
  if (!customTeam) return null;

  const hiredDrivers = customTeam.hiredDrivers;
  const depts = customTeam.departments;
  const effects = getDepartmentPerformanceEffects(depts, driver.category);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto custom-scrollbar pr-1">
      {/* TOP: INFORMAÇÕES DO CARRO & ESCUDERIA */}
      <div className="bg-[#14141c] border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-xl flex flex-col gap-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase text-[#e6ff55] font-bold block">
              CARRO OFICIAL & ESCUDERIA ({driver.category.toUpperCase()})
            </span>
            <h4
              className="text-base sm:text-xl font-display font-black italic uppercase truncate"
              style={{ color: customTeam.primaryColor }}
            >
              {customTeam.teamName} ({customTeam.shortName})
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="px-2.5 py-1 rounded-xl bg-[#070709] border border-white/10 text-white font-bold tabular-nums">
              Construtores: <strong className="text-[#e6ff55]">P{constructorRank} ({constructorPoints} pts)</strong>
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold tabular-nums">
              Caixa: ${driver.money.toFixed(2)}M
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center bg-[#070709] p-3 rounded-xl border border-white/5">
          {/* Livery Preview */}
          <div className="lg:col-span-4 flex items-center justify-center h-20 sm:h-24">
            <CategoryCarVector
              category={driver.category}
              teamColor={customTeam.primaryColor}
              secondaryColor={customTeam.secondaryColor}
              helmetColor={hiredDrivers[0]?.helmetColor || '#e6ff55'}
              className="w-full max-w-[230px] h-16 sm:h-20 object-contain"
            />
          </div>

          {/* Car Specs & Department Summary */}
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono">
            <div className="bg-[#14141c] p-2 rounded-xl border border-white/5">
              <span className="text-[9px] text-[#8e8e9c] uppercase block">Perf. Carro</span>
              <strong className="text-sm sm:text-base font-display font-black italic text-[#e6ff55] tabular-nums">
                {effects.carPerformance}/99
              </strong>
            </div>
            <div className="bg-[#14141c] p-2 rounded-xl border border-white/5">
              <span className="text-[9px] text-[#8e8e9c] uppercase block">Confiabilid.</span>
              <strong className="text-sm sm:text-base font-display font-black italic text-emerald-400 tabular-nums">
                {effects.reliability}%
              </strong>
            </div>
            <div className="bg-[#14141c] p-2 rounded-xl border border-white/5">
              <span className="text-[9px] text-[#8e8e9c] uppercase block">Desgaste</span>
              <strong className="text-sm sm:text-base font-display font-black italic text-[#38bdf8] tabular-nums">
                -{Math.round((1 - effects.tireWearMultiplier) * 100)}%
              </strong>
            </div>
            <div className="bg-[#14141c] p-2 rounded-xl border border-white/5">
              <span className="text-[9px] text-[#8e8e9c] uppercase block">Bônus Box</span>
              <strong className="text-sm sm:text-base font-display font-black italic text-amber-400 tabular-nums">
                -{effects.pitStopReductionSec.toFixed(2)}s
              </strong>
            </div>
            <div className="col-span-2 sm:col-span-4 bg-[#14141c] px-2.5 py-1.5 rounded-xl border border-white/5 text-[10px] text-slate-300 flex flex-wrap items-center justify-around gap-1.5">
              <span>Motor <strong className="text-[#38bdf8]">Nv.{depts.motor}</strong></span>
              <span>·</span>
              <span>Aero <strong className="text-[#e6ff55]">Nv.{depts.aero}</strong></span>
              <span>·</span>
              <span>Chassi <strong className="text-emerald-400">Nv.{depts.chassi}</strong></span>
              <span>·</span>
              <span>Box <strong className="text-amber-400">Nv.{depts.box}</strong></span>
              <span>·</span>
              <span>CT <strong className="text-purple-400">Nv.{depts.centroTreino}</strong></span>
            </div>
          </div>

          {/* Team Colors */}
          <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-2">
            <label className="flex items-center justify-between gap-2 bg-[#14141c] px-3 py-2 rounded-xl border border-white/10 cursor-pointer hover:border-[#e6ff55]">
              <div className="min-w-0">
                <span className="text-[11px] font-display font-black italic uppercase text-white block">Cor 1</span>
                <span className="text-[9px] font-mono text-[#8e8e9c] uppercase block truncate">{customTeam.primaryColor}</span>
              </div>
              <input
                type="color"
                value={customTeam.primaryColor}
                onChange={e => onUpdateTeamColors(e.target.value, customTeam.secondaryColor)}
                className="w-7 h-7 bg-transparent cursor-pointer rounded shrink-0"
              />
            </label>
            <label className="flex items-center justify-between gap-2 bg-[#14141c] px-3 py-2 rounded-xl border border-white/10 cursor-pointer hover:border-[#e6ff55]">
              <div className="min-w-0">
                <span className="text-[11px] font-display font-black italic uppercase text-white block">Cor 2</span>
                <span className="text-[9px] font-mono text-[#8e8e9c] uppercase block truncate">{customTeam.secondaryColor}</span>
              </div>
              <input
                type="color"
                value={customTeam.secondaryColor}
                onChange={e => onUpdateTeamColors(customTeam.primaryColor, e.target.value)}
                className="w-7 h-7 bg-transparent cursor-pointer rounded shrink-0"
              />
            </label>
          </div>
        </div>
      </div>

      {/* BOTTOM: INFORMAÇÕES DA DUPLA DE PILOTOS (CARRO #1 & CARRO #2) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 shrink-0">
        {([0, 1] as const).map(slotIdx => {
          const d = hiredDrivers[slotIdx];
          if (!d) return null;
          const ovr = calculateOvr(d.attributes);
          const prefKey: AttributePreference = d.attributePreference || 'equilibrado';
          const prefMeta = ATTRIBUTE_PREF_META[prefKey] || ATTRIBUTE_PREF_META.equilibrado;
          const growthEntries = d.lastRaceGrowth
            ? (Object.entries(d.lastRaceGrowth) as [keyof DriverAttributes, number][]).filter(([, v]) => v && v > 0)
            : [];

          return (
            <div
              key={d.id}
              className="bg-[#14141c] border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-xl flex flex-col justify-between gap-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/5 pb-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-md font-display font-black italic text-xs shrink-0 ${
                      slotIdx === 0
                        ? 'bg-[#e6ff55] text-black'
                        : 'bg-[#38bdf8] text-black'
                    }`}
                  >
                    CARRO #{slotIdx + 1}
                  </span>
                  <HelmetVector
                    primaryColor={d.helmetColor}
                    secondaryColor={d.helmetSecondaryColor}
                    className="w-9 h-9 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h5 className="text-sm sm:text-base font-display font-black italic uppercase text-white truncate">
                        {d.name}
                      </h5>
                      <span className="text-[10px] font-mono text-[#8e8e9c]">
                        {d.nationality} · {d.age} anos
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono mt-0.5">
                      <span className="px-2 py-0.5 rounded bg-white/10 text-white font-bold tabular-nums">
                        OVR {ovr}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold tabular-nums">
                        Potencial Máx: {d.potential}
                      </span>
                      <span className="text-[#8e8e9c] tabular-nums">
                        {d.seasonStats.points} pts · {d.seasonStats.wins}V · {d.seasonStats.podiums}Pd
                      </span>
                    </div>
                  </div>
                </div>

                {growthEntries.length > 0 && (
                  <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 flex items-center gap-1 shrink-0">
                    <Sparkles className="w-3 h-3" />
                    <span>Evoluiu no último GP!</span>
                  </span>
                )}
              </div>

              {/* 5 Attributes */}
              <div className="grid grid-cols-5 gap-1.5 text-center font-mono bg-[#070709] p-2 rounded-xl border border-white/5">
                {([
                  { k: 'speed' as const, label: 'VEL', color: 'text-[#38bdf8]' },
                  { k: 'technique' as const, label: 'TEC', color: 'text-[#e6ff55]' },
                  { k: 'combat' as const, label: 'CMB', color: 'text-emerald-400' },
                  { k: 'focus' as const, label: 'FOC', color: 'text-[#ff5f8f]' },
                  { k: 'strategy' as const, label: 'EST', color: 'text-purple-400' }
                ]).map(attr => {
                  const gain = d.lastRaceGrowth?.[attr.k] || 0;
                  const isFocusedAttr = prefKey === attr.k;
                  return (
                    <div
                      key={attr.k}
                      className={`bg-[#14141c] py-1.5 px-1 rounded-lg border transition-colors ${
                        isFocusedAttr ? 'border-[#e6ff55]/70 ring-1 ring-[#e6ff55]/30' : 'border-white/5'
                      }`}
                    >
                      <div className="text-[9px] text-[#8e8e9c] uppercase flex items-center justify-center gap-0.5">
                        <span>{attr.label}</span>
                        {isFocusedAttr && <span className="text-[#e6ff55]" title="Foco natural do piloto">★</span>}
                      </div>
                      <div className={`text-sm sm:text-base font-display font-black italic tabular-nums ${attr.color}`}>
                        {d.attributes[attr.k]}
                        {gain > 0 && (
                          <span className="text-[9px] font-mono text-emerald-400 ml-0.5">+{gain}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Read-Only Natural Evolution Focus & Automatic Progression */}
              <div className="bg-[#070709] p-2.5 rounded-xl border border-white/5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="text-[#8e8e9c] flex items-center gap-1 font-bold uppercase">
                    <Target className="w-3 h-3 text-[#e6ff55]" />
                    <span>Foco Natural de Evolução:</span>
                  </span>
                  <span className={`px-2 py-0.5 rounded-full border font-bold ${prefMeta.badgeClass}`}>
                    {prefMeta.label} (Automático)
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#8e8e9c] flex items-center gap-1">
                      <TrendingUp className="w-3 h-3 text-emerald-400" />
                      <span>Evolução por Resultado (CT Nv.{customTeam.departments.centroTreino}):</span>
                    </span>
                    <span className="text-emerald-400 font-bold tabular-nums">
                      {Math.round(ovr) >= d.potential ? 'Potencial Máx.' : `${d.xpProgress}% / 100%`}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#14141c] rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 to-[#e6ff55] transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.round(ovr) >= d.potential ? 100 : d.xpProgress)}%` }}
                    />
                  </div>
                  {d.lastRaceXpBreakdown && (
                    <div className="text-[9px] font-mono text-[#8e8e9c] truncate">
                      Último GP: <span className="text-slate-300">{d.lastRaceXpBreakdown}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Read-Only Contract Summary */}
              <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/5 text-[10px] font-mono">
                <span className="px-2 py-1 rounded-lg bg-[#070709] border border-white/10 text-slate-300 tabular-nums">
                  Salário: <strong className="text-[#e6ff55]">${d.contract.salaryPerSeason.toFixed(2)}M/ano</strong>
                </span>
                <span
                  className={`px-2 py-1 rounded-lg border font-bold tabular-nums ${
                    d.contract.yearsRemaining <= 1
                      ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                      : 'bg-[#070709] border-white/10 text-slate-300'
                  }`}
                >
                  Contrato: {d.contract.yearsRemaining} {d.contract.yearsRemaining === 1 ? 'ano restante' : 'anos restantes'}
                </span>
                <span className="px-2 py-1 rounded-lg bg-[#070709] border border-white/10 text-rose-300 tabular-nums">
                  Multa: ${d.contract.buyoutFee.toFixed(2)}M
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * TAB 2 (FÁBRICA NO MODO EQUIPE): 2 SUB-PÁGINAS
 * - Sub-página 1: Departamentos da Fábrica (Motor, Aero, Chassi, Box, Centro de Treino)
 * - Sub-página 2: Mercado de Pilotos (Pilotos Disponíveis, Foco Natural, Assinatura & Renovação de Contratos)
 */
export const TeamDepartmentsFactoryPanel: React.FC<TeamManagementHubProps> = ({
  driver,
  currentSeason,
  constructorRank,
  constructorPoints,
  onSignMarketDriver,
  onRenewDriverContract,
  onUpgradeDepartment
}) => {
  const customTeam = driver.customTeam;
  const [factoryViewMode, setFactoryViewMode] = useState<'departamentos' | 'mercado'>('departamentos');
  const [selectedSlotForMarket, setSelectedSlotForMarket] = useState<0 | 1>(0);
  const [selectedContractYears, setSelectedContractYears] = useState<1 | 2 | 3>(2);
  const [marketFilter, setMarketFilter] = useState<'todos' | 'jovens' | 'elite'>('todos');

  if (!customTeam) return null;

  const depts = customTeam.departments;
  const effects = getDepartmentPerformanceEffects(depts, driver.category);

  const hiredDrivers = customTeam.hiredDrivers;
  const activeNames = hiredDrivers.map(d => d.name);
  const allCandidates = getDriverMarketCandidates(driver.category, activeNames);

  const filteredCandidates = allCandidates.filter(c => {
    if (marketFilter === 'jovens') return c.age <= 20 || c.potential >= 88;
    if (marketFilter === 'elite') return calculateOvr(c.attributes) >= 65;
    return true;
  });

  const targetCurrentDriver = hiredDrivers[selectedSlotForMarket];
  const currentDriverBuyout =
    targetCurrentDriver && targetCurrentDriver.contract.yearsRemaining > 0
      ? targetCurrentDriver.contract.buyoutFee
      : 0;

  const departmentConfigs: {
    key: keyof TeamDepartments;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accentClass: string;
    badgeClass: string;
    currentEffectLabel: string;
    nextEffectLabel: string;
  }[] = [
    {
      key: 'motor',
      title: '1. Departamento de Motor (Power Unit)',
      subtitle: 'Aumenta a potência de reta, velocidade final e arranque em largadas e duelos.',
      icon: Zap,
      accentClass: 'text-[#38bdf8]',
      badgeClass: 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/40',
      currentEffectLabel: `+${effects.attributeBonuses?.speed || 1} VEL / +${effects.attributeBonuses?.combat || 1} CMB nos 2 carros · Perf Carro ${effects.carPerformance}`,
      nextEffectLabel: `+Velocidade de Reta, Combate & +1.4 Performance de Chassi`
    },
    {
      key: 'aero',
      title: '2. Túnel de Vento & Aerodinâmica',
      subtitle: 'Melhora a aderência técnica em curvas e chuva, além do poder de duelo roda a roda.',
      icon: Flame,
      accentClass: 'text-[#e6ff55]',
      badgeClass: 'bg-[#e6ff55]/20 text-[#e6ff55] border-[#e6ff55]/40',
      currentEffectLabel: `+${effects.attributeBonuses?.technique || 1} TEC / +${effects.attributeBonuses?.combat || 1} CMB nos 2 carros`,
      nextEffectLabel: `+Técnica em Curva/Chuva & +1.3 Performance de Chassi`
    },
    {
      key: 'chassi',
      title: '3. Engenharia de Chassi & Suspensão',
      subtitle: 'Reduz o desgaste de pneus, melhora o Foco/estabilidade dos pilotos e eleva a confiabilidade.',
      icon: Shield,
      accentClass: 'text-emerald-400',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
      currentEffectLabel: `-${Math.round((1 - effects.tireWearMultiplier) * 100)}% Desgaste · +${effects.attributeBonuses?.focus || 1} FOC · Conf. ${effects.reliability}%`,
      nextEffectLabel: `-2.5% Desgaste de Pneu por volta & +Foco/Confiabilidade`
    },
    {
      key: 'box',
      title: '4. Equipe de Pit Stop & Estratégia',
      subtitle: 'Reduz o tempo parado no box, eleva a Estratégia da dupla e reduz risco de erro.',
      icon: Wrench,
      accentClass: 'text-amber-400',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
      currentEffectLabel: `-${effects.pitStopReductionSec.toFixed(2)}s no Box · +${effects.attributeBonuses?.strategy || 1} EST · -${Math.round(effects.pitErrorReduction * 100)}% Erro`,
      nextEffectLabel: `-0.24s nos Pit Stops & +Estratégia para os 2 carros`
    },
    {
      key: 'centroTreino',
      title: '5. Centro de Treino & Simulador de Pilotos',
      subtitle: 'Acelera o ganho de XP automático e a evolução natural dos pilotos contratados a cada GP.',
      icon: TrendingUp,
      accentClass: 'text-purple-400',
      badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
      currentEffectLabel: `${effects.driverXpMultiplier.toFixed(2)}x Velocidade de Evolução dos 2 Pilotos`,
      nextEffectLabel: `+18% Ganho de XP e Evolução Pós-Corrida para os 2 pilotos`
    }
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
      {/* SUB-TAB SWITCHER INSIDE FÁBRICA: DEPARTAMENTOS vs MERCADO DE PILOTOS */}
      <div className="grid grid-cols-2 gap-1.5 bg-[#14141c] border border-white/10 rounded-2xl p-1 shadow-lg shrink-0 relative z-20">
        <button
          type="button"
          onClick={() => setFactoryViewMode('departamentos')}
          className={`min-w-0 w-full min-h-[38px] py-1.5 px-2 sm:px-3 rounded-xl text-[10px] sm:text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            factoryViewMode === 'departamentos'
              ? 'bg-[#e6ff55] text-black shadow-md'
              : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
          }`}
        >
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Departamentos da Fábrica</span>
        </button>
        <button
          type="button"
          onClick={() => setFactoryViewMode('mercado')}
          className={`min-w-0 w-full min-h-[38px] py-1.5 px-2 sm:px-3 rounded-xl text-[10px] sm:text-xs font-display font-black italic uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            factoryViewMode === 'mercado'
              ? 'bg-[#e6ff55] text-black shadow-md'
              : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Mercado de Pilotos ({allCandidates.length})</span>
        </button>
      </div>

      {factoryViewMode === 'departamentos' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto custom-scrollbar pr-1">
          {/* FACTORY TOP SUMMARY BAR */}
          <div className="bg-[#14141c] border border-white/10 rounded-2xl p-3.5 shadow-xl flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#e6ff55] font-bold block">
                CENTRO TECNOLÓGICO & SIMULADOR · RUMO À FÓRMULA 1
              </span>
              <h3 className="text-base sm:text-xl font-display font-black italic uppercase text-white">
                FÁBRICA DA {customTeam.teamName} ({driver.category.toUpperCase()})
              </h3>
              <p className="text-[11px] font-mono text-[#8e8e9c]">
                Invista o orçamento da equipe nos 5 departamentos para melhorar seus 2 carros na pista e acelerar a evolução natural dos pilotos.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-xs shrink-0">
              <div className="px-3 py-1.5 rounded-xl bg-[#070709] border border-white/10 text-white tabular-nums">
                Performance do Carro: <strong className="text-[#e6ff55]">{effects.carPerformance}/99</strong>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-[#070709] border border-white/10 text-white tabular-nums">
                Construtores: <strong className="text-[#38bdf8]">P{constructorRank} ({constructorPoints} pts)</strong>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold tabular-nums">
                Orçamento: ${driver.money.toFixed(2)}M
              </div>
            </div>
          </div>

          {/* 5 DEPARTMENTS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {departmentConfigs.map(dept => {
              const Icon = dept.icon;
              const level = depts[dept.key];
              const isMax = level >= 10;
              const upgradeCost = getDepartmentUpgradeCost(dept.key, level, driver.category);
              const canAfford = !isMax && driver.money >= upgradeCost;

              return (
                <div
                  key={dept.key}
                  className="bg-[#14141c] border border-white/10 hover:border-white/20 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-lg"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${dept.badgeClass}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-display font-black italic uppercase text-white leading-tight">
                            {dept.title}
                          </h4>
                          <span className={`text-[10px] font-mono font-bold ${dept.accentClass} tabular-nums`}>
                            Nível {level} / 10
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] font-mono text-[#8e8e9c] leading-snug">
                      {dept.subtitle}
                    </p>

                    {/* Level 1..10 Progress Segments */}
                    <div className="grid grid-cols-10 gap-1 pt-1">
                      {Array.from({ length: 10 }, (_, i) => i + 1).map(seg => (
                        <div
                          key={seg}
                          className={`h-2 rounded-sm transition-all ${
                            seg <= level ? 'bg-[#e6ff55]' : 'bg-[#070709] border border-white/10'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-white/5 font-mono">
                    <div className="bg-[#070709] p-2.5 rounded-xl border border-white/5 space-y-1">
                      <div className="text-[9px] text-[#8e8e9c] uppercase">Efeito Atual nos 2 Carros:</div>
                      <div className="text-[11px] font-bold text-white tabular-nums">{dept.currentEffectLabel}</div>
                      {!isMax && (
                        <div className="text-[10px] text-emerald-400">
                          Próx. Nível: {dept.nextEffectLabel}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => onUpgradeDepartment(dept.key, upgradeCost)}
                      className={`w-full min-h-[42px] py-2 px-3 rounded-xl font-display font-black italic uppercase text-xs transition-all flex items-center justify-center gap-2 tabular-nums ${
                        isMax
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : canAfford
                          ? 'bg-[#e6ff55] hover:brightness-110 text-black cursor-pointer shadow-lg shadow-[#e6ff55]/20'
                          : 'bg-[#191924] text-[#8e8e9c]/50 border border-white/5 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>NÍVEL MÁXIMO (NV. 10)</span>
                        </>
                      ) : (
                        <>
                          <Wrench className="w-4 h-4" />
                          <span>EVOLUIR P/ NV. {level + 1} (${upgradeCost.toFixed(2)}M)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* SUB-PÁGINA 2 DA FÁBRICA: MERCADO DE PILOTOS, CONTRATOS & PILOTOS DISPONÍVEIS */
        <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          {/* TOP CONTROLS: ASSENTOS ATUAIS + RENOVAÇÃO + DURAÇÃO + FILTROS */}
          <div className="bg-[#14141c] border border-white/10 rounded-2xl p-3 sm:p-3.5 shadow-xl space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#38bdf8] font-bold block">
                  SCOUTING & TRANSFERÊNCIAS FIA ({driver.category.toUpperCase()})
                </span>
                <h3 className="text-base sm:text-lg font-display font-black italic uppercase text-white">
                  MERCADO DE PILOTOS & CONTRATOS
                </h3>
              </div>

              <span className="px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold tabular-nums">
                Orçamento Disponível: ${driver.money.toFixed(2)}M
              </span>
            </div>

            {/* CURRENT DUO SEATS: CHOOSE WHICH SEAT TO REPLACE OR RENEW CONTRACT */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {([0, 1] as const).map(slotIdx => {
                const incumbent = hiredDrivers[slotIdx];
                if (!incumbent) return null;
                const isSelected = selectedSlotForMarket === slotIdx;
                const incumbentOvr = calculateOvr(incumbent.attributes);
                const renewalCost = Number((incumbent.contract.salaryPerSeason * 0.5).toFixed(2));
                const incPref = ATTRIBUTE_PREF_META[incumbent.attributePreference || 'equilibrado'] || ATTRIBUTE_PREF_META.equilibrado;

                return (
                  <div
                    key={incumbent.id}
                    onClick={() => setSelectedSlotForMarket(slotIdx)}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer flex flex-wrap items-center justify-between gap-2 ${
                      isSelected
                        ? slotIdx === 0
                          ? 'bg-[#1e1e2c] border-[#e6ff55] ring-1 ring-[#e6ff55]/40'
                          : 'bg-[#1e1e2c] border-[#38bdf8] ring-1 ring-[#38bdf8]/40'
                        : 'bg-[#070709] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-display font-black italic shrink-0 ${
                          slotIdx === 0 ? 'bg-[#e6ff55] text-black' : 'bg-[#38bdf8] text-black'
                        }`}
                      >
                        CARRO #{slotIdx + 1}
                      </span>
                      <HelmetVector
                        primaryColor={incumbent.helmetColor}
                        secondaryColor={incumbent.helmetSecondaryColor}
                        className="w-7 h-7 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-display font-black italic uppercase text-white truncate">
                          {incumbent.name}
                        </div>
                        <div className="text-[10px] font-mono text-[#8e8e9c] flex items-center gap-1.5 flex-wrap">
                          <span className="text-white font-bold">OVR {incumbentOvr}</span>
                          <span>·</span>
                          <span>Pot {incumbent.potential}</span>
                          <span>·</span>
                          <span>{incumbent.contract.yearsRemaining}a rest.</span>
                          <span>·</span>
                          <span className="text-[#e6ff55]">{incPref.label}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={driver.money < renewalCost || incumbent.contract.yearsRemaining >= 4}
                        onClick={() => onRenewDriverContract(slotIdx, 1, renewalCost)}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#14141c] hover:bg-emerald-400 hover:text-black disabled:opacity-40 text-emerald-300 border border-emerald-400/40 font-display font-black italic uppercase text-[10px] transition-all cursor-pointer tabular-nums"
                        title="Renovar contrato por +1 ano"
                      >
                        Renovar +1A (${renewalCost.toFixed(2)}M)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* CONTRACT YEARS & FILTER BAR */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#070709] p-2 rounded-xl border border-white/5 text-xs font-mono">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Clock className="w-3.5 h-3.5 text-[#e6ff55]" />
                <span className="text-[10px] text-[#8e8e9c] uppercase font-bold">Contrato p/ Carro #{selectedSlotForMarket + 1}:</span>
                {([1, 2, 3] as const).map(yrs => (
                  <button
                    key={yrs}
                    type="button"
                    onClick={() => setSelectedContractYears(yrs)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer border transition-all tabular-nums ${
                      selectedContractYears === yrs
                        ? 'bg-[#e6ff55] text-black border-[#e6ff55]'
                        : 'bg-[#14141c] text-slate-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {yrs} {yrs === 1 ? 'Ano' : 'Anos'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                {([
                  { id: 'todos' as const, label: 'Todos' },
                  { id: 'jovens' as const, label: 'Jovens Promessas' },
                  { id: 'elite' as const, label: 'Prontos' }
                ]).map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMarketFilter(f.id)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-mono cursor-pointer transition-all ${
                      marketFilter === f.id
                        ? 'bg-white/15 text-white font-bold'
                        : 'text-[#8e8e9c] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* BUYOUT WARNING */}
            {currentDriverBuyout > 0 && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono text-rose-200">
                <div className="flex items-center gap-1.5 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="truncate">
                    Substituir <strong>{targetCurrentDriver.name}</strong> ({targetCurrentDriver.contract.yearsRemaining}a restantes) inclui multa rescisória:
                  </span>
                </div>
                <strong className="text-rose-400 shrink-0 tabular-nums">${currentDriverBuyout.toFixed(2)}M</strong>
              </div>
            )}
          </div>

          {/* AVAILABLE DRIVERS GRID */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pb-2">
              {filteredCandidates.map(cand => {
                const candOvr = calculateOvr(cand.attributes);
                const previewContract = buildContractFromCandidate(cand, selectedContractYears, currentSeason);
                const totalSignCost = Number((cand.signingBonus + currentDriverBuyout).toFixed(2));
                const canAfford = driver.money >= totalSignCost;
                const candPref = getCandidateDefaultPreference(cand);
                const candPrefMeta = ATTRIBUTE_PREF_META[candPref] || ATTRIBUTE_PREF_META.equilibrado;

                return (
                  <div
                    key={cand.id}
                    className="bg-[#14141c] border border-white/10 hover:border-white/25 rounded-2xl p-3 flex flex-col justify-between gap-2.5 transition-all shadow-lg"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <HelmetVector
                          primaryColor={cand.helmetColor}
                          secondaryColor={cand.helmetSecondaryColor}
                          className="w-9 h-9 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs sm:text-sm font-display font-black italic uppercase text-white truncate">
                              {cand.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#8e8e9c]">
                              {cand.nationality} · {cand.age} anos
                            </span>
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#38bdf8]/15 text-[#38bdf8] border border-[#38bdf8]/30 font-bold">
                              {cand.tierLabel}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono mt-1 tabular-nums">
                            <span className="text-white font-bold">OVR {candOvr}</span>
                            <span>·</span>
                            <span className="text-emerald-400 font-bold">Potencial: {cand.potential}</span>
                            <span>·</span>
                            <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${candPrefMeta.badgeClass}`}>
                              Foco: {candPrefMeta.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() =>
                          onSignMarketDriver(selectedSlotForMarket, cand, selectedContractYears, totalSignCost)
                        }
                        className={`min-h-[34px] px-3 py-1.5 rounded-xl font-display font-black italic uppercase text-[11px] transition-all flex items-center gap-1.5 shrink-0 tabular-nums ${
                          canAfford
                            ? 'bg-[#e6ff55] hover:brightness-110 text-black cursor-pointer shadow-md'
                            : 'bg-[#191924] text-[#8e8e9c]/50 border border-white/5 cursor-not-allowed'
                        }`}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Assinar (${totalSignCost.toFixed(2)}M)</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-5 gap-1 text-center font-mono text-[10px] bg-[#070709] p-1.5 rounded-xl border border-white/5 tabular-nums">
                      <div>
                        <span className="text-[8px] text-[#8e8e9c] block">VEL</span>
                        <strong className="text-[#38bdf8]">{cand.attributes.speed}</strong>
                      </div>
                      <div>
                        <span className="text-[8px] text-[#8e8e9c] block">TEC</span>
                        <strong className="text-[#e6ff55]">{cand.attributes.technique}</strong>
                      </div>
                      <div>
                        <span className="text-[8px] text-[#8e8e9c] block">CMB</span>
                        <strong className="text-emerald-400">{cand.attributes.combat}</strong>
                      </div>
                      <div>
                        <span className="text-[8px] text-[#8e8e9c] block">FOC</span>
                        <strong className="text-[#ff5f8f]">{cand.attributes.focus}</strong>
                      </div>
                      <div>
                        <span className="text-[8px] text-[#8e8e9c] block">EST</span>
                        <strong className="text-purple-400">{cand.attributes.strategy}</strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono tabular-nums">
                      <div className="bg-[#070709] px-2 py-1 rounded-lg border border-white/5">
                        <span className="text-[#8e8e9c] block text-[8px] uppercase">Salário ({selectedContractYears}a)</span>
                        <strong className="text-[#e6ff55]">${previewContract.contract.salaryPerSeason.toFixed(2)}M/ano</strong>
                      </div>
                      <div className="bg-[#070709] px-2 py-1 rounded-lg border border-white/5">
                        <span className="text-[#8e8e9c] block text-[8px] uppercase">Luvas + Rescisão</span>
                        <strong className="text-white">
                          ${cand.signingBonus.toFixed(2)}M{currentDriverBuyout > 0 ? ` + $${currentDriverBuyout.toFixed(2)}M` : ''}
                        </strong>
                      </div>
                      <div className="bg-[#070709] px-2 py-1 rounded-lg border border-white/5">
                        <span className="text-[#8e8e9c] block text-[8px] uppercase">Nova Multa</span>
                        <strong className="text-rose-300">${previewContract.contract.buyoutFee.toFixed(2)}M</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
