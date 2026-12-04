import React, { useState } from 'react';
import {
  Users,
  Wrench,
  TrendingUp,
  DollarSign,
  Award,
  Zap,
  Shield,
  Flame,
  Activity,
  Target,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  UserPlus,
  Sparkles,
  FileText,
  Clock
} from 'lucide-react';
import {
  Driver,
  MotorsportCategory,
  TeamContractDriver,
  TeamDepartments,
  DriverAttributes,
  AttributePreference
} from '../types';
import {
  MarketDriverCandidate,
  getDriverMarketCandidates,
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
  onUpdateDriverAttributePreference?: (slotIndex: 0 | 1, pref: AttributePreference) => void;
}

const ATTRIBUTE_PREF_OPTIONS: {
  id: AttributePreference;
  short: string;
  label: string;
  activeClass: string;
}[] = [
  { id: 'equilibrado', short: 'Equilibrado', label: 'Equilibrado', activeClass: 'bg-white text-black border-white' },
  { id: 'speed', short: 'VEL', label: 'Velocidade', activeClass: 'bg-[#38bdf8] text-black border-[#38bdf8]' },
  { id: 'overtaking', short: 'ULT', label: 'Ultrapassagem', activeClass: 'bg-[#e6ff55] text-black border-[#e6ff55]' },
  { id: 'defense', short: 'DEF', label: 'Defesa', activeClass: 'bg-emerald-400 text-black border-emerald-400' },
  { id: 'consistency', short: 'CON', label: 'Controle', activeClass: 'bg-[#ff5f8f] text-black border-[#ff5f8f]' },
  { id: 'starts', short: 'LAR', label: 'Largada', activeClass: 'bg-purple-400 text-black border-purple-400' },
];

const calculateOvr = (attrs: DriverAttributes): number => {
  const sum = attrs.speed + attrs.overtaking + attrs.defense + attrs.consistency + attrs.starts;
  return Number((sum / 5).toFixed(1));
};

export const TeamDriversAndMarketPanel: React.FC<TeamManagementHubProps> = ({
  driver,
  currentSeason,
  constructorRank,
  constructorPoints,
  onSignMarketDriver,
  onRenewDriverContract,
  onUpdateTeamColors,
  onUpdateDriverAttributePreference
}) => {
  const customTeam = driver.customTeam;
  const [selectedSlotForMarket, setSelectedSlotForMarket] = useState<0 | 1>(0);
  const [selectedContractYears, setSelectedContractYears] = useState<1 | 2 | 3>(2);
  const [marketFilter, setMarketFilter] = useState<'todos' | 'jovens' | 'elite'>('todos');

  if (!customTeam) return null;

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

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-3 overflow-y-auto custom-scrollbar pr-1">
      {/* LEFT 6 COLS: OS 2 PILOTOS TITULARES DA SUA EQUIPE + PINTURA DA ESCUDERIA */}
      <div className="lg:col-span-6 flex flex-col gap-2.5 min-h-0">
        {/* EQUIPE HEADER & PINTURA DO CARRO */}
        <div className="bg-[#14141c] border border-white/10 rounded-2xl p-3.5 shadow-xl flex flex-col gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[9px] font-mono uppercase text-[#e6ff55] font-bold block">
                ESCUDERIA PRÓPRIA · MODO EQUIPE ({driver.category.toUpperCase()})
              </span>
              <h4
                className="text-base sm:text-xl font-display font-black italic uppercase truncate"
                style={{ color: customTeam.primaryColor }}
              >
                {customTeam.teamName} ({customTeam.shortName})
              </h4>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="px-2.5 py-1 rounded-xl bg-[#070709] border border-white/10 text-white font-bold tabular-nums">
                Construtores: <strong className="text-[#e6ff55]">P{constructorRank} ({constructorPoints} pts)</strong>
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold tabular-nums">
                Caixa: ${driver.money.toFixed(2)}M
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-[#070709] p-2.5 rounded-xl border border-white/5">
            <div className="sm:col-span-7 flex items-center justify-center h-16 sm:h-20">
              <CategoryCarVector
                category={driver.category}
                teamColor={customTeam.primaryColor}
                secondaryColor={customTeam.secondaryColor}
                helmetColor={hiredDrivers[0]?.helmetColor || '#e6ff55'}
                className="w-full max-w-[200px] h-14 sm:h-16 object-contain"
              />
            </div>
            <div className="sm:col-span-5 grid grid-cols-2 gap-1.5">
              <label className="flex items-center justify-between gap-1.5 bg-[#14141c] px-2.5 py-1.5 rounded-xl border border-white/10 cursor-pointer hover:border-[#e6ff55]">
                <div className="min-w-0">
                  <span className="text-[10px] font-display font-black italic uppercase text-white block">Cor 1</span>
                  <span className="text-[8px] font-mono text-[#8e8e9c] uppercase block truncate">{customTeam.primaryColor}</span>
                </div>
                <input
                  type="color"
                  value={customTeam.primaryColor}
                  onChange={e => onUpdateTeamColors(e.target.value, customTeam.secondaryColor)}
                  className="w-6 h-6 bg-transparent cursor-pointer rounded shrink-0"
                />
              </label>
              <label className="flex items-center justify-between gap-1.5 bg-[#14141c] px-2.5 py-1.5 rounded-xl border border-white/10 cursor-pointer hover:border-[#e6ff55]">
                <div className="min-w-0">
                  <span className="text-[10px] font-display font-black italic uppercase text-white block">Cor 2</span>
                  <span className="text-[8px] font-mono text-[#8e8e9c] uppercase block truncate">{customTeam.secondaryColor}</span>
                </div>
                <input
                  type="color"
                  value={customTeam.secondaryColor}
                  onChange={e => onUpdateTeamColors(customTeam.primaryColor, e.target.value)}
                  className="w-6 h-6 bg-transparent cursor-pointer rounded shrink-0"
                />
              </label>
            </div>
          </div>
        </div>

        {/* DUPLA DE PILOTOS CONTRATADOS (CARRO #1 & CARRO #2) */}
        <div className="grid grid-cols-1 gap-2.5">
          {([0, 1] as const).map(slotIdx => {
            const d = hiredDrivers[slotIdx];
            if (!d) return null;
            const ovr = calculateOvr(d.attributes);
            const isSelectedForSwap = selectedSlotForMarket === slotIdx;
            const renewalCost = Number((d.contract.salaryPerSeason * 0.5).toFixed(2));
            const growthEntries = d.lastRaceGrowth
              ? (Object.entries(d.lastRaceGrowth) as [keyof DriverAttributes, number][]).filter(([, v]) => v && v > 0)
              : [];

            return (
              <div
                key={d.id}
                className={`bg-[#14141c] border rounded-2xl p-3.5 shadow-xl flex flex-col justify-between gap-2.5 transition-all ${
                  isSelectedForSwap
                    ? 'border-[#e6ff55] ring-1 ring-[#e6ff55]/40'
                    : 'border-white/10'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/5 pb-2">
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
                      <div className="flex items-center gap-2 text-[10px] font-mono mt-0.5">
                        <span className="px-2 py-0.2 rounded bg-white/10 text-white font-bold tabular-nums">
                          OVR {ovr}
                        </span>
                        <span className="px-2 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold tabular-nums">
                          Potencial Máx: {d.potential}
                        </span>
                        <span className="text-[#8e8e9c] tabular-nums">
                          {d.seasonStats.points} pts · {d.seasonStats.wins}V · {d.seasonStats.podiums}Pd
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Evolution Growth Badges from last race */}
                  {growthEntries.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        <span>Evoluiu no último GP!</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* 5 Attributes + XP Progress Bar */}
                <div className="grid grid-cols-5 gap-1.5 text-center font-mono bg-[#070709] p-2 rounded-xl border border-white/5">
                  {([
                    { k: 'speed' as const, label: 'VEL', color: 'text-[#38bdf8]' },
                    { k: 'overtaking' as const, label: 'ULT', color: 'text-[#e6ff55]' },
                    { k: 'defense' as const, label: 'DEF', color: 'text-emerald-400' },
                    { k: 'consistency' as const, label: 'CON', color: 'text-[#ff5f8f]' },
                    { k: 'starts' as const, label: 'LAR', color: 'text-purple-400' }
                  ]).map(attr => {
                    const gain = d.lastRaceGrowth?.[attr.k] || 0;
                    const isFocusedAttr = (d.attributePreference || 'equilibrado') === attr.k;
                    return (
                      <div
                        key={attr.k}
                        className={`bg-[#14141c] py-1 px-1.5 rounded-lg border transition-colors ${
                          isFocusedAttr ? 'border-[#e6ff55]/70 ring-1 ring-[#e6ff55]/30' : 'border-white/5'
                        }`}
                      >
                        <div className="text-[9px] text-[#8e8e9c] uppercase flex items-center justify-center gap-0.5">
                          <span>{attr.label}</span>
                          {isFocusedAttr && <span className="text-[#e6ff55]" title="Atributo prioritário">★</span>}
                        </div>
                        <div className={`text-xs sm:text-sm font-display font-black italic tabular-nums ${attr.color}`}>
                          {d.attributes[attr.k]}
                          {gain > 0 && (
                            <span className="text-[9px] font-mono text-emerald-400 ml-0.5">+{gain}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Attribute Preference Selector for Automatic XP Evolution */}
                <div className="bg-[#070709] p-2 rounded-xl border border-white/5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
                    <span className="text-[#8e8e9c] uppercase font-bold flex items-center gap-1">
                      <Target className="w-3 h-3 text-[#e6ff55]" />
                      <span>Preferência de Atributo (XP Auto):</span>
                    </span>
                    <span className="text-[#e6ff55] font-bold">
                      {ATTRIBUTE_PREF_OPTIONS.find(o => o.id === (d.attributePreference || 'equilibrado'))?.label || 'Equilibrado'}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {ATTRIBUTE_PREF_OPTIONS.map(opt => {
                      const isActive = (d.attributePreference || 'equilibrado') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateDriverAttributePreference?.(slotIdx, opt.id)}
                          title={`Priorizar evolução automática em ${opt.label}`}
                          className={`py-1 px-1 rounded-lg border text-[9px] sm:text-[10px] font-mono font-bold transition-all cursor-pointer truncate ${
                            isActive
                              ? `${opt.activeClass} shadow-sm`
                              : 'bg-[#14141c] text-[#8e8e9c] border-white/10 hover:text-white hover:border-white/25'
                          }`}
                        >
                          {opt.id === 'equilibrado' ? 'EQUIL' : opt.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Progression Bar to Next Attribute Point */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#8e8e9c] flex items-center gap-1">
                      <TrendingUp className="w-3 h-3 text-emerald-400" />
                      <span>Evolução Automática por Resultado (CT Nv.{customTeam.departments.centroTreino}):</span>
                    </span>
                    <span className="text-emerald-400 font-bold tabular-nums">
                      {Math.round(ovr) >= d.potential ? 'Potencial Máx.' : `${d.xpProgress}% / 100%`}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#070709] rounded-full overflow-hidden border border-white/10">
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

                {/* Contract Details & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-xs font-mono">
                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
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

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={driver.money < renewalCost || d.contract.yearsRemaining >= 4}
                      onClick={() => onRenewDriverContract(slotIdx, 1, renewalCost)}
                      className="min-h-[32px] px-2.5 py-1 rounded-xl bg-[#191924] hover:bg-emerald-400 hover:text-black disabled:opacity-40 text-emerald-300 border border-emerald-400/40 font-display font-black italic uppercase text-[10px] transition-all cursor-pointer tabular-nums"
                      title="Renovar contrato por +1 temporada pagando 50% de luvas anuais"
                    >
                      Renovar +1 Ano (${renewalCost.toFixed(2)}M)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSlotForMarket(slotIdx)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-xl font-display font-black italic uppercase text-[10px] transition-all cursor-pointer border ${
                        isSelectedForSwap
                          ? 'bg-[#e6ff55] text-black border-[#e6ff55]'
                          : 'bg-[#070709] text-[#8e8e9c] hover:text-white border-white/15'
                      }`}
                    >
                      {isSelectedForSwap ? 'Substituindo Este Assento' : `Trocar Carro #${slotIdx + 1}`}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT 6 COLS: MERCADO DE PILOTOS & ASSINATURA DE CONTRATOS */}
      <div className="lg:col-span-6 bg-[#14141c] border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-xl flex flex-col justify-between gap-3 min-h-0 overflow-hidden">
        <div className="space-y-2 shrink-0 border-b border-white/10 pb-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#38bdf8] font-bold block">
                SCOUTING & TRANSFERÊNCIAS FIA ({driver.category.toUpperCase()})
              </span>
              <h4 className="text-base sm:text-lg font-display font-black italic uppercase text-white">
                MERCADO DE PILOTOS & CONTRATOS
              </h4>
            </div>

            {/* Target Car Slot Switcher */}
            <div className="flex items-center gap-1 bg-[#070709] p-1 rounded-xl border border-white/10">
              {([0, 1] as const).map(slotIdx => (
                <button
                  key={slotIdx}
                  type="button"
                  onClick={() => setSelectedSlotForMarket(slotIdx)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-display font-black italic uppercase cursor-pointer transition-all ${
                    selectedSlotForMarket === slotIdx
                      ? slotIdx === 0
                        ? 'bg-[#e6ff55] text-black shadow'
                        : 'bg-[#38bdf8] text-black shadow'
                      : 'text-[#8e8e9c] hover:text-white'
                  }`}
                >
                  Vaga Carro #{slotIdx + 1} ({hiredDrivers[slotIdx]?.name.split(' ')[0]})
                </button>
              ))}
            </div>
          </div>

          {/* Contract Duration Picker + Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#070709] p-2 rounded-xl border border-white/5 text-xs font-mono">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#e6ff55]" />
              <span className="text-[10px] text-[#8e8e9c] uppercase font-bold">Duração do Contrato:</span>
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

          {/* Buyout Warning if Current Driver still has years on contract */}
          {currentDriverBuyout > 0 && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono text-rose-200">
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="truncate">
                  Rescindir com <strong>{targetCurrentDriver.name}</strong> ({targetCurrentDriver.contract.yearsRemaining}a restantes) exige multa:
                </span>
              </div>
              <strong className="text-rose-400 shrink-0 tabular-nums">${currentDriverBuyout.toFixed(2)}M</strong>
            </div>
          )}
        </div>

        {/* SCROLLABLE CANDIDATE LIST */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2 pr-1">
          {filteredCandidates.map(cand => {
            const candOvr = calculateOvr(cand.attributes);
            const previewContract = buildContractFromCandidate(cand, selectedContractYears, currentSeason);
            const totalSignCost = Number((cand.signingBonus + currentDriverBuyout).toFixed(2));
            const canAfford = driver.money >= totalSignCost;

            return (
              <div
                key={cand.id}
                className="bg-[#070709] border border-white/10 hover:border-white/25 rounded-xl p-3 flex flex-col justify-between gap-2 transition-all"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <HelmetVector
                      primaryColor={cand.helmetColor}
                      secondaryColor={cand.helmetSecondaryColor}
                      className="w-8 h-8 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-display font-black italic uppercase text-white truncate">
                          {cand.name}
                        </span>
                        <span className="text-[10px] font-mono text-[#8e8e9c]">
                          {cand.nationality} · {cand.age} anos
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[#38bdf8]/15 text-[#38bdf8] border border-[#38bdf8]/30 font-bold">
                          {cand.tierLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-mono mt-0.5 tabular-nums">
                        <span className="text-white font-bold">OVR {candOvr}</span>
                        <span>·</span>
                        <span className="text-emerald-400 font-bold">Potencial: {cand.potential}</span>
                        <span>·</span>
                        <span className="text-[#8e8e9c]">
                          VEL {cand.attributes.speed} | ULT {cand.attributes.overtaking} | DEF {cand.attributes.defense} | CON {cand.attributes.consistency}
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

                <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-white/5 text-[10px] font-mono tabular-nums">
                  <div className="bg-[#14141c] px-2 py-1 rounded-lg">
                    <span className="text-[#8e8e9c] block text-[8px] uppercase">Salário Anual ({selectedContractYears}a)</span>
                    <strong className="text-[#e6ff55]">${previewContract.contract.salaryPerSeason.toFixed(2)}M/ano</strong>
                  </div>
                  <div className="bg-[#14141c] px-2 py-1 rounded-lg">
                    <span className="text-[#8e8e9c] block text-[8px] uppercase">Luvas + Rescisão Atual</span>
                    <strong className="text-white">
                      ${cand.signingBonus.toFixed(2)}M{currentDriverBuyout > 0 ? ` + $${currentDriverBuyout.toFixed(2)}M` : ''}
                    </strong>
                  </div>
                  <div className="bg-[#14141c] px-2 py-1 rounded-lg">
                    <span className="text-[#8e8e9c] block text-[8px] uppercase">Nova Multa Rescisória</span>
                    <strong className="text-rose-300">${previewContract.contract.buyoutFee.toFixed(2)}M</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const TeamDepartmentsFactoryPanel: React.FC<TeamManagementHubProps> = ({
  driver,
  constructorRank,
  constructorPoints,
  onUpgradeDepartment
}) => {
  const customTeam = driver.customTeam;
  if (!customTeam) return null;

  const depts = customTeam.departments;
  const effects = getDepartmentPerformanceEffects(depts, driver.category);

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
      subtitle: 'Aumenta a potência de reta, velocidade final e desempenho geral do carro.',
      icon: Zap,
      accentClass: 'text-[#38bdf8]',
      badgeClass: 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/40',
      currentEffectLabel: `+${(depts.motor - 1) * 2} VEL nos 2 carros · Perf Carro ${effects.carPerformance}`,
      nextEffectLabel: `+2 Velocidade de Reta & +2.2 Performance de Chassi`
    },
    {
      key: 'aero',
      title: '2. Túnel de Vento & Aerodinâmica',
      subtitle: 'Melhora o downforce em curvas de alta, poder de ultrapassagem e defesa.',
      icon: Flame,
      accentClass: 'text-[#e6ff55]',
      badgeClass: 'bg-[#e6ff55]/20 text-[#e6ff55] border-[#e6ff55]/40',
      currentEffectLabel: `+${(depts.aero - 1) * 2} ULT / +${depts.aero - 1} DEF nos 2 carros`,
      nextEffectLabel: `+2 Ultrapassagem em Curva & +1 Defesa`
    },
    {
      key: 'chassi',
      title: '3. Engenharia de Chassi & Suspensão',
      subtitle: 'Reduz o desgaste de pneus por volta dos 2 carros e aumenta a confiabilidade.',
      icon: Shield,
      accentClass: 'text-emerald-400',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
      currentEffectLabel: `-${Math.round((1 - effects.tireWearMultiplier) * 100)}% Desgaste de Pneu/volta · Conf. ${effects.reliability}%`,
      nextEffectLabel: `-2.5% Desgaste de Pneu por volta & +1.2% Confiabilidade`
    },
    {
      key: 'box',
      title: '4. Equipe de Pit Stop & Pistolas Pneumáticas',
      subtitle: 'Reduz o tempo parado no box e diminui o risco de erro na troca de pneus.',
      icon: Wrench,
      accentClass: 'text-amber-400',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
      currentEffectLabel: `-${effects.pitStopReductionSec.toFixed(2)}s no tempo de Box · -${Math.round(effects.pitErrorReduction * 100)}% Risco de Erro`,
      nextEffectLabel: `-0.22s em todos os Pit Stops dos 2 carros`
    },
    {
      key: 'centroTreino',
      title: '5. Centro de Treino & Simulador de Pilotos',
      subtitle: 'Acelera o ganho de XP e evolução de atributos da dupla de pilotos a cada GP.',
      icon: TrendingUp,
      accentClass: 'text-purple-400',
      badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
      currentEffectLabel: `${effects.driverXpMultiplier.toFixed(2)}x Velocidade de Evolução dos 2 Pilotos`,
      nextEffectLabel: `+18% Ganho de XP e Evolução Pós-Corrida para os 2 pilotos`
    }
  ];

  return (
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
            Invista o orçamento da equipe nos 5 departamentos para melhorar seus 2 carros na pista e acelerar a evolução dos pilotos contratados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-[#070709] border border-white/10 text-white tabular-nums">
            Performance Geral do Carro: <strong className="text-[#e6ff55]">{effects.carPerformance}/99</strong>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#070709] border border-white/10 text-white tabular-nums">
            Mundial de Construtores: <strong className="text-[#38bdf8]">P{constructorRank} ({constructorPoints} pts)</strong>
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
  );
};
