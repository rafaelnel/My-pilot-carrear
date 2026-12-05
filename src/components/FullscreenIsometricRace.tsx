import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FastForward,
  Flame,
  Map as MapIcon,
  Shield,
  SlidersHorizontal,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  LiveRaceCar,
  MotorsportCategory,
  RaceMode,
  Team,
  TireCompound,
  Track,
  TrackFlagState,
  WeatherCondition,
} from '../types';
import {
  IsometricRaceCanvas,
  IsometricRaceCanvasHandle,
  LiveTrackStandingEntry,
} from './IsometricRaceCanvas';
import type { PhysicsFrameSnapshot } from '../utils/continuousRacePhysics';
import { TireVector } from './MotorsportVectors';
import { WeatherRadar } from './WeatherRadar';
import {
  CATEGORY_RULES,
  getCategoryTireLabel,
  getCategoryTireShortCode,
  getEstimatedTireWearPerLap,
  getTimeOfDayMeta,
} from '../data/gameData';

interface FullscreenIsometricRaceProps {
  currentTrack: Track;
  currentRaceIndex: number;
  currentSeason: number;
  raceMode: RaceMode;
  isRacing: boolean;
  playerRaceCar: LiveRaceCar;
  racePositions: LiveRaceCar[];
  rawRacePositions?: LiveRaceCar[];
  teams: Team[];
  currentLap: number;
  totalLaps: number;
  initialLapProgress: number;
  lapProgressListenerRef: React.MutableRefObject<((progress: number) => void) | null>;
  liveWeather: WeatherCondition;
  trackFlagState: TrackFlagState;
  scLapsRemaining: number;
  driverHelmetColor: string;
  driverHelmetSecondaryColor?: string;
  category: MotorsportCategory;
  // Strategy & Tire Controls
  drivingStyle: 'conservador' | 'equilibrado' | 'agressivo';
  onSetDrivingStyle: (style: 'conservador' | 'equilibrado' | 'agressivo') => void;
  nextPitTire: TireCompound;
  onSelectNextPitTire: (compound: TireCompound) => void;
  autoPitMode: 'conservador' | 'arriscado';
  onSetAutoPitMode: (mode: 'conservador' | 'arriscado') => void;
  autoPitEnabled: boolean;
  onToggleAutoPit: () => void;
  forcePitNextLap: boolean;
  onTriggerManualPitNow: () => void;
  // Pro Mode ERS & Tire Temp
  tireTempC: number;
  ersBattery: number;
  ersBoostArmed: boolean;
  ersBoostActiveThisLap: boolean;
  ersAutoMode: boolean;
  onToggleErsBoost: () => void;
  onToggleErsAuto: () => void;
  // Speed & Mode Controls
  simSpeed: 1 | 2 | 3;
  onSetSimSpeed: (spd: 1 | 2 | 3) => void;
  onSwitchToClassicView: () => void;
  teamRadioBanner: { text: string; variant: 'info' | 'warning' | 'box' | 'sc' } | null;
  onDismissTeamRadio: () => void;
  startLineStage?: 'none' | 'grid_intro' | 'lights_count' | 'lights_out';
  redLightsCount?: number;
  // Team Career Mode (Dual Car Separate Commands)
  isTeamCareerMode?: boolean;
  teamCar1?: LiveRaceCar;
  teamCar2?: LiveRaceCar;
  activeControlledCarSlot?: 1 | 2;
  onSelectControlledCarSlot?: (slot: 1 | 2) => void;
  car1ForcePit?: boolean;
  car2ForcePit?: boolean;
  chassiLevel?: number;
  onLiveTrackStandings?: (entries: LiveTrackStandingEntry[]) => void;
  physicsFrameRef?: React.MutableRefObject<PhysicsFrameSnapshot | null>;
}

const TIRE_OPTIONS: {
  id: TireCompound;
  short: string;
  label: string;
  color: string;
  rainInfo: string;
}[] = [
  { id: 'Macio', short: 'S', label: 'Macio', color: '#ef4444', rainInfo: 'Seco' },
  { id: 'Médio', short: 'M', label: 'Médio', color: '#facc15', rainInfo: 'Seco' },
  { id: 'Duro', short: 'H', label: 'Duro', color: '#f8fafc', rainInfo: 'Seco' },
  { id: 'Chuva Leve', short: 'CL', label: 'Chuva L.', color: '#22c55e', rainInfo: '0.5–3.9mm' },
  { id: 'Chuva Pesada', short: 'CP', label: 'Chuva P.', color: '#3b82f6', rainInfo: '≥4.0mm' },
];

export const FullscreenIsometricRace = React.memo(function FullscreenIsometricRace({
  currentTrack,
  currentRaceIndex,
  currentSeason,
  raceMode,
  isRacing,
  playerRaceCar,
  racePositions,
  rawRacePositions,
  teams,
  currentLap,
  totalLaps,
  initialLapProgress,
  lapProgressListenerRef,
  liveWeather,
  trackFlagState,
  scLapsRemaining,
  driverHelmetColor,
  driverHelmetSecondaryColor,
  category,
  drivingStyle,
  onSetDrivingStyle,
  nextPitTire,
  onSelectNextPitTire,
  autoPitMode,
  onSetAutoPitMode,
  autoPitEnabled,
  onToggleAutoPit,
  forcePitNextLap,
  onTriggerManualPitNow,
  tireTempC,
  ersBattery,
  ersBoostArmed,
  ersBoostActiveThisLap,
  ersAutoMode,
  onToggleErsBoost,
  onToggleErsAuto,
  simSpeed,
  onSetSimSpeed,
  onSwitchToClassicView,
  teamRadioBanner,
  onDismissTeamRadio,
  startLineStage = 'none',
  redLightsCount = 0,
  isTeamCareerMode = false,
  teamCar1,
  teamCar2,
  activeControlledCarSlot = 1,
  onSelectControlledCarSlot,
  car1ForcePit = false,
  car2ForcePit = false,
  chassiLevel = 1,
  onLiveTrackStandings,
  physicsFrameRef,
}: FullscreenIsometricRaceProps) {
  const isoCanvasRef = useRef<IsometricRaceCanvasHandle | null>(null);
  const [isDrawerExpanded, setIsDrawerExpanded] = useState<boolean>(false);

  const catRules = CATEGORY_RULES[category];
  const allowedTireOptions = TIRE_OPTIONS.filter((t) =>
    catRules.allowedCompounds.includes(t.id)
  );

  useEffect(() => {
    lapProgressListenerRef.current = (nextProgress: number) => {
      isoCanvasRef.current?.renderProgress(nextProgress);
    };
    return () => {
      lapProgressListenerRef.current = null;
    };
  }, [lapProgressListenerRef]);

  const currentTireMeta =
    TIRE_OPTIONS.find((t) => t.id === playerRaceCar.tireCompound) || TIRE_OPTIONS[1];
  const currentTireDisplayLabel = getCategoryTireLabel(playerRaceCar.tireCompound, category);
  const nextPitTireShort = getCategoryTireShortCode(nextPitTire, category);

  const coldThresh =
    playerRaceCar.strategyStat >= 85
      ? Math.round(80 - (playerRaceCar.strategyStat - 85) * 0.35)
      : playerRaceCar.strategyStat < 80
      ? 82
      : 80;
  const hotThresh =
    playerRaceCar.strategyStat >= 85
      ? Math.round(108 + (playerRaceCar.strategyStat - 85) * 0.35)
      : playerRaceCar.strategyStat < 80
      ? 106
      : 108;

  const tempBadge =
    tireTempC < coldThresh
      ? { label: `❄️ ${Math.round(tireTempC)}°C`, cls: 'text-sky-300 border-sky-400/40 bg-sky-500/15' }
      : tireTempC > hotThresh
      ? { label: `🔥 ${Math.round(tireTempC)}°C`, cls: 'text-rose-300 border-rose-400/40 bg-rose-500/15' }
      : { label: `🌡️ ${Math.round(tireTempC)}°C`, cls: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15' };

  const isScDiscountActive =
    catRules.hasSafetyCar && raceMode === 'profissional' && trackFlagState !== 'green';

  const todMeta = getTimeOfDayMeta(currentTrack.timeOfDay);

  const currentTireWearEst = getEstimatedTireWearPerLap({
    track: currentTrack,
    totalLaps,
    category,
    compound: playerRaceCar.tireCompound,
    drivingStyle,
    raceMode,
    weather: liveWeather,
    trackFlagState,
    ersBoostActive: ersBoostActiveThisLap || ersBoostArmed,
    tireTempC,
    currentTireHealth: playerRaceCar.tireHealth,
    chassiLevel,
    strategyStat: playerRaceCar.strategyStat,
  });

  return (
    <div
      className={`fixed inset-0 w-screen h-screen overflow-hidden select-none ${
        todMeta.id === 'noite' ? 'bg-[#0c1911]' : 'bg-[#629b45]'
      }`}
    >
      {/* 1. PISTA ISOMÉTRICA COBRINDO 100% DA TELA */}
      <div className="absolute inset-0">
        <IsometricRaceCanvas
          ref={isoCanvasRef}
          trackId={currentTrack.id}
          trackName={currentTrack.name}
          svgPath={currentTrack.svgPath}
          isRacing={isRacing}
          racePositions={rawRacePositions || racePositions}
          teams={teams}
          currentLap={currentLap}
          totalLaps={totalLaps}
          initialLapProgress={initialLapProgress}
          liveWeather={liveWeather}
          timeOfDay={todMeta.id}
          trackFlagState={trackFlagState}
          driverHelmetColor={driverHelmetColor}
          driverHelmetSecondaryColor={driverHelmetSecondaryColor}
          ersBoostActiveThisLap={ersBoostActiveThisLap}
          category={category}
          fullscreenMode={true}
          startLineStage={startLineStage}
          redLightsCount={redLightsCount}
          preferredDriverName={
            isTeamCareerMode
              ? (activeControlledCarSlot === 2 ? teamCar2?.driverName : teamCar1?.driverName) ||
                playerRaceCar?.driverName
              : playerRaceCar?.driverName
          }
          onLiveTrackStandings={onLiveTrackStandings}
          physicsFrameRef={physicsFrameRef}
        />
      </div>

      {/* 2. ALERTA DISCRETO NO TOPO CENTRAL APENAS SE HOUVER SAFETY CAR */}
      {catRules.hasSafetyCar && raceMode === 'profissional' && trackFlagState !== 'green' && (
        <div className="pointer-events-none fixed inset-x-0 top-[76px] sm:top-3 z-30 flex flex-col items-center gap-1 px-4">
          <div
            className={`pointer-events-auto px-3 py-1 rounded-xl border font-mono text-[11px] font-bold flex items-center gap-1.5 shadow-xl ${
              trackFlagState === 'sc'
                ? 'bg-amber-400 text-black border-white'
                : 'bg-amber-500/90 text-black border-amber-200'
            }`}
          >
            <span>{trackFlagState === 'sc' ? '🚨 SAFETY CAR NA PISTA' : '⚠️ BANDEIRA AMARELA'}</span>
            <span>·</span>
            <span>Box -50% tempo ({scLapsRemaining}V)</span>
          </div>
        </div>
      )}

      {/* 3. MENU INFERIOR FLUTUANTE (+ RÁDIO COMPACTO LOGO ACIMA DO MENU) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-2.5 sm:bottom-3.5 z-30 flex flex-col items-center px-2.5 sm:px-4">
        {teamRadioBanner && (
          <div
            onClick={onDismissTeamRadio}
            title="Clique para fechar mensagem de rádio"
            className="pointer-events-auto max-w-xs sm:max-w-md mb-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono text-white flex items-center gap-1.5 cursor-pointer shadow-lg transition hover:brightness-110"
            style={{
              background: 'rgba(15, 20, 29, 0.94)',
              border: '1px solid rgba(230, 255, 85, 0.45)',
            }}
          >
            <span className="text-[#e6ff55] font-bold shrink-0">📻 RÁDIO:</span>
            <span className="truncate">{teamRadioBanner.text}</span>
            <span className="text-[9px] text-slate-400 ml-1 shrink-0">✕</span>
          </div>
        )}

        {/* MODO EQUIPE: BARRA DE SELEÇÃO RÁPIDA E TELEMETRIA DOS 2 CARROS (COMANDO SEPARADO) */}
        {isTeamCareerMode && (teamCar1 || teamCar2) && (
          <div
            className="pointer-events-auto w-full max-w-3xl lg:max-w-4xl mb-1.5 rounded-xl px-2 py-1 flex items-center justify-between gap-2 text-white shadow-lg"
            style={{
              background: 'rgba(14, 18, 25, 0.95)',
              border: '1px solid rgba(230, 255, 85, 0.35)',
            }}
          >
            <span className="hidden sm:inline text-[10px] font-display font-black italic uppercase text-[#e6ff55] tracking-wider shrink-0">
              🏁 EQUIPE:
            </span>
            <div className="grid grid-cols-2 gap-1.5 flex-1">
              {([
                { slot: 1 as const, car: teamCar1, forcePit: car1ForcePit, badge: 'CARRO #1' },
                { slot: 2 as const, car: teamCar2, forcePit: car2ForcePit, badge: 'CARRO #2' },
              ]).map((item) => {
                if (!item.car) return null;
                const isSelected = activeControlledCarSlot === item.slot;
                const cShort = getCategoryTireShortCode(item.car.tireCompound, category);
                return (
                  <button
                    key={item.slot}
                    type="button"
                    onClick={() => onSelectControlledCarSlot?.(item.slot)}
                    className={`px-2 py-1 rounded-lg border text-left transition cursor-pointer flex items-center justify-between gap-1.5 min-w-0 ${
                      isSelected
                        ? 'bg-[#e6ff55] text-black border-white shadow-md font-bold'
                        : 'bg-white/5 hover:bg-white/10 text-white border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold tabular-nums shrink-0 ${
                          isSelected ? 'bg-black text-[#e6ff55]' : 'bg-[#e6ff55]/20 text-[#e6ff55]'
                        }`}
                      >
                        {item.car.dnf ? 'OUT' : `P${item.car.pos}`}
                      </span>
                      <span className="text-[10px] font-display font-black italic uppercase truncate">
                        #{item.slot} {item.car.driverName.split(' ')[0]}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 font-mono text-[10px] tabular-nums">
                      <span>
                        {cShort} {item.car.tireHealth}%
                      </span>
                      {item.forcePit && (
                        <span className="px-1 rounded bg-[#ff5f8f] text-black text-[8px] font-extrabold">
                          BOX
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Gaveta Expansível (Mais Configurações: Modo de Box, Radar de Clima, Simular Fim, Alternar p/ Tela Padrão) */}
        {isDrawerExpanded && (
          <div
            className="pointer-events-auto w-full max-w-3xl mb-2 rounded-2xl p-3 text-white space-y-2.5 transition-all"
            style={{
              background: 'rgba(16, 20, 28, 0.96)',
              border: '1.5px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#e6ff55]" />
                <span className="text-xs font-display font-black italic uppercase text-white">
                  {catRules.badgeLabel} · CONFIGURAÇÕES DE CORRIDA & CLIMA
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  · {currentTrack.name} ({liveWeather} · {todMeta.icon} {todMeta.label})
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onSwitchToClassicView}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[10px] font-mono font-bold text-white flex items-center gap-1 cursor-pointer"
                >
                  <MapIcon className="w-3 h-3 text-[#e6ff55]" />
                  <span>Painel GPS Padrão</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
              {/* Seleção do Tipo de Parada (Box Seguro vs Box Rápido) & Auto-ERS conforme Categoria */}
              <div className="md:col-span-5 space-y-2">
                {catRules.hasPitStops && catRules.hasPitModeChoice ? (
                  <>
                    <div className="text-[10px] font-mono uppercase text-slate-400 font-bold">
                      Estilo de Parada nos Boxes ({catRules.badgeLabel})
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSetAutoPitMode('conservador')}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-mono font-bold cursor-pointer border flex items-center justify-center gap-1.5 transition ${
                          autoPitMode === 'conservador'
                            ? 'bg-[#e6ff55]/20 border-[#e6ff55] text-[#e6ff55]'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>
                          Seguro ({isScDiscountActive ? '6.8s SC' : '13.5s'})
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSetAutoPitMode('arriscado')}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-mono font-bold cursor-pointer border flex items-center justify-center gap-1.5 transition ${
                          autoPitMode === 'arriscado'
                            ? 'bg-[#ff5f8f]/20 border-[#ff5f8f] text-[#ff5f8f]'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>
                          Rápido ({isScDiscountActive ? '5.9s SC' : '11.8s'})
                        </span>
                      </button>
                    </div>
                  </>
                ) : catRules.hasPitStops ? (
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-[11px] font-mono text-slate-300 space-y-1">
                    <div className="text-[#e6ff55] font-bold uppercase">
                      🔧 Pit Stop Padrão {catRules.badgeLabel} (13.5s)
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Tempo de pit lane + troca de pneus calibrado em ~13.5s. Escolha entre Macio, Médio ou Chuva.
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-[#e6ff55]/10 border border-[#e6ff55]/30 text-[11px] font-mono text-slate-200 space-y-1">
                    <div className="text-[#e6ff55] font-bold uppercase">
                      🏁 Corrida Sprint Direta (Sem Pit Stop)
                    </div>
                    <div className="text-[10px] text-slate-300">
                      No Kart os pneus Slick Kart / Chuva Kart são dimensionados para durar toda a bateria até a bandeirada.
                    </div>
                  </div>
                )}

                {catRules.hasPitStops && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] font-mono text-slate-400">
                      Pit Stop Automático (≤25%):
                    </span>
                    <button
                      type="button"
                      onClick={onToggleAutoPit}
                      title="Quando ligado, o carro entra nos boxes automaticamente ao atingir 25% de pneu. Desative para controle 100% manual."
                      className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] font-bold uppercase cursor-pointer transition ${
                        autoPitEnabled
                          ? 'bg-[#38bdf8] text-black border-[#38bdf8]'
                          : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      🔧 AUTO-BOX {autoPitEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}

                {catRules.hasErs && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] font-mono text-slate-400">
                      Engenheiro Auto-ERS:
                    </span>
                    <button
                      type="button"
                      onClick={onToggleErsAuto}
                      className={`px-2.5 py-1 rounded-lg border font-mono text-[10px] font-bold uppercase cursor-pointer transition ${
                        ersAutoMode
                          ? 'bg-[#38bdf8] text-black border-[#38bdf8]'
                          : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      🤖 AUTO {ersAutoMode ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}
              </div>

              {/* Previsão de Clima Compacta nas Próximas 5 Voltas */}
              <div className="md:col-span-7">
                <WeatherRadar
                  track={currentTrack}
                  raceIndex={currentRaceIndex}
                  season={currentSeason}
                  raceMode={raceMode}
                  currentLap={currentLap}
                  nextPitTire={nextPitTire}
                  onSelectNextPitTire={onSelectNextPitTire}
                  variant="compact"
                />
              </div>
            </div>
          </div>
        )}

        {/* Barra Principal Inferior Balanceada: Linha 1 (Posição + Pneu + ERS + Velocidade + Opções) | Linha 2 (Ritmo + Pneu Box + Botão Box) */}
        <div
          className="pointer-events-auto w-full max-w-3xl lg:max-w-4xl rounded-2xl px-2.5 py-1.5 sm:px-3 sm:py-2 text-white flex flex-col gap-1.5"
          style={{
            background: 'rgba(16, 20, 28, 0.95)',
            border: '1.5px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 6px 22px rgba(0, 0, 0, 0.45)',
          }}
        >
          {/* LINHA 1: POSIÇÃO + PNEU ATUAL <---> ERS + VELOCIDADE + OPÇÕES */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pb-1.5 border-b border-white/10">
            <div className="flex items-center gap-2.5 shrink-0">
              {/* Posição Atual */}
              <div className="flex items-center gap-1.5 pr-2.5 border-r border-white/10 shrink-0">
                <div className="px-2.5 py-1 rounded-lg bg-[#e6ff55] text-black font-display font-black italic text-sm leading-none tabular-nums shadow-sm">
                  {playerRaceCar.dnf ? 'OUT' : `P${playerRaceCar.pos}`}
                </div>
                <div className="leading-tight font-mono">
                  <span className="text-[9px] text-slate-400 uppercase block">
                    {isTeamCareerMode ? `CAR #${activeControlledCarSlot}` : 'POS'}
                  </span>
                  <span className="text-[11px] font-bold text-white tabular-nums truncate max-w-[74px] block">
                    {isTeamCareerMode
                      ? playerRaceCar.driverName.split(' ')[0]
                      : playerRaceCar.dnf
                      ? 'DNF'
                      : `${playerRaceCar.pos}/${racePositions.length}`}
                  </span>
                </div>
              </div>

              {/* Pneu Atual + Desgaste + Temperatura */}
              <div className="flex items-center gap-2 shrink-0">
                <TireVector compound={playerRaceCar.tireCompound} className="w-8 h-8 shrink-0" />
                <div className="w-[108px] sm:w-[124px]">
                  <div className="flex items-center justify-between gap-1.5 text-[11px] font-mono font-bold leading-none">
                    <span className="truncate" style={{ color: currentTireMeta.color }}>
                      {currentTireDisplayLabel}
                    </span>
                    <span
                      className={`tabular-nums shrink-0 ${
                        playerRaceCar.tireHealth <= 30 ? 'text-[#ff5f8f]' : 'text-[#e6ff55]'
                      }`}
                    >
                      {playerRaceCar.tireHealth}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden border border-white/10 my-1">
                    <div
                      className={`h-full transition-all duration-300 ${
                        playerRaceCar.tireHealth > 55
                          ? 'bg-[#e6ff55]'
                          : playerRaceCar.tireHealth > 30
                          ? 'bg-amber-400'
                          : 'bg-[#ff5f8f]'
                      }`}
                      style={{ width: `${playerRaceCar.tireHealth}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 leading-none">
                    <span
                      className="text-[9px] sm:text-[10px] font-mono font-extrabold text-amber-300 tabular-nums"
                      title="Desgaste de pneu por volta com o composto, ritmo, clima e pista atuais"
                    >
                      {currentTireWearEst.formatted}
                    </span>
                    {catRules.hasTireTemp ? (
                      <span
                        className={`inline-block text-[9px] font-mono font-bold px-1 rounded border ${tempBadge.cls}`}
                      >
                        {tempBadge.label}
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono text-slate-400 tabular-nums">
                        {catRules.hasPitStops ? `~${currentTireWearEst.estRemainingLaps}v` : 'Sprint'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Direita: ERS (F1) + Velocidade 1x/2x/3x + Botão Opções */}
            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              {catRules.hasErs && (
                <button
                  type="button"
                  disabled={!ersBoostArmed && ersBattery < 25}
                  onClick={onToggleErsBoost}
                  className={`min-h-[32px] px-2.5 py-1 rounded-xl border font-mono text-[10px] font-bold uppercase transition flex items-center gap-1 shrink-0 ${
                    !ersBoostArmed && ersBattery < 25
                      ? 'bg-black/30 border-white/10 text-slate-500 cursor-not-allowed'
                      : ersBoostArmed || ersBoostActiveThisLap
                      ? 'bg-amber-400 text-black border-white shadow-md cursor-pointer'
                      : 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border-amber-400/50 cursor-pointer'
                  }`}
                  title="Disparar Boost ERS (-25% bateria para 1 volta de ataque máximo)"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>{ersBattery}%</span>
                </button>
              )}

              <div className="flex items-center gap-0.5 bg-black/40 p-0.5 rounded-xl border border-white/10">
                <FastForward className="w-3 h-3 text-[#e6ff55] mx-1 hidden sm:block" />
                {([1, 2, 3] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onSetSimSpeed(spd)}
                    className={`px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold cursor-pointer transition ${
                      simSpeed === spd
                        ? 'bg-[#e6ff55] text-black'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setIsDrawerExpanded((prev) => !prev)}
                className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[10px] font-mono font-bold uppercase flex items-center gap-1 cursor-pointer transition ${
                  isDrawerExpanded
                    ? 'bg-[#e6ff55] text-black border-[#e6ff55]'
                    : 'bg-white/10 hover:bg-white/15 text-white border-white/15'
                }`}
                title="Abrir radar de chuva, estilo de pit stop e opções de visualização"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Opções</span>
                {isDrawerExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* LINHA 2: RITMO DE PILOTAGEM <---> SELETOR DE PNEU BOX + BOTÃO BOX */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-1.5">
            {/* Ritmo de Pilotagem */}
            {catRules.allowedDrivingStyles.length > 0 && (
              <div className="grid grid-cols-3 gap-1 bg-black/40 p-0.5 rounded-xl border border-white/10 flex-1">
                {(
                  [
                    { id: 'conservador', label: 'Seguro', title: 'Ritmo Seguro: menos risco de acidente/chuva e menor desgaste' },
                    { id: 'equilibrado', label: 'Equilibrado', title: 'Ritmo Equilibrado: balanço entre velocidade e controle' },
                    { id: 'agressivo', label: 'Agressivo', title: 'Ritmo Agressivo: mais velocidade e ataque, maior risco de erro e acidente' },
                  ] as const
                )
                  .filter((st) => catRules.allowedDrivingStyles.includes(st.id))
                  .map((st) => {
                    const styleWear = getEstimatedTireWearPerLap({
                      track: currentTrack,
                      totalLaps,
                      category,
                      compound: playerRaceCar.tireCompound,
                      drivingStyle: st.id,
                      raceMode,
                      weather: liveWeather,
                      trackFlagState,
                      ersBoostActive: ersBoostActiveThisLap || ersBoostArmed,
                      tireTempC,
                      chassiLevel,
                      strategyStat: playerRaceCar.strategyStat,
                    });
                    return (
                      <button
                        key={st.id}
                        type="button"
                        title={`${st.title} · Desgaste neste ritmo: ${styleWear.formatted}`}
                        onClick={() => onSetDrivingStyle(st.id)}
                        className={`px-1.5 py-1 rounded-lg text-[9px] sm:text-[10px] font-display font-black italic uppercase cursor-pointer transition flex items-center justify-center gap-1 min-w-0 ${
                          drivingStyle === st.id
                            ? st.id === 'agressivo'
                              ? 'bg-[#ff5f8f] text-black shadow-sm'
                              : st.id === 'conservador'
                              ? 'bg-[#38bdf8] text-black shadow-sm'
                              : 'bg-[#e6ff55] text-black shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <span className="truncate">{st.label}</span>
                        <span className="text-[8px] font-mono font-bold not-italic opacity-85 tabular-nums shrink-0">
                          {styleWear.formatted}
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}

            {/* Seletor de Pneu para Box + Botão Chamar Box lado a lado */}
            {catRules.hasPitStops ? (
              <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                <div className="flex items-center justify-between sm:justify-start gap-0.5 bg-black/40 p-0.5 rounded-xl border border-white/10 flex-1 sm:flex-initial">
                  {allowedTireOptions.map((t) => {
                    const isSelected = nextPitTire === t.id;
                    const shortCode = getCategoryTireShortCode(t.id, category);
                    const fullLabel = getCategoryTireLabel(t.id, category);
                    const optWear = getEstimatedTireWearPerLap({
                      track: currentTrack,
                      totalLaps,
                      category,
                      compound: t.id,
                      drivingStyle,
                      raceMode,
                      weather: liveWeather,
                      chassiLevel,
                      strategyStat: playerRaceCar.strategyStat,
                    });
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectNextPitTire(t.id)}
                        title={`Selecionar pneu ${fullLabel} (${t.rainInfo}) · Desgaste estimado: ${optWear.formatted} (~${optWear.estTotalLapsFromFresh}v)`}
                        className={`px-1.5 sm:px-2 py-1 rounded-lg text-[10px] font-mono font-extrabold transition cursor-pointer flex items-center justify-center gap-1 flex-1 sm:flex-initial ${
                          isSelected
                            ? 'bg-white/15 text-white ring-1 ring-[#e6ff55]'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: t.color }}
                        />
                        <span>{shortCode}</span>
                        {isSelected && (
                          <span className="text-[8px] text-[#e6ff55] tabular-nums hidden xs:inline sm:inline">
                            {optWear.formatted}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onToggleAutoPit}
                  title={
                    autoPitEnabled
                      ? 'Pit Stop Automático ATIVADO (entra no box com ≤25% de pneu). Clique para desativar e controlar manualmente.'
                      : 'Pit Stop Automático DESATIVADO (controle 100% manual). Clique para ativar.'
                  }
                  className={`min-h-[30px] px-2 py-1 rounded-xl text-[9px] sm:text-[10px] font-mono font-bold uppercase cursor-pointer border transition flex items-center justify-center gap-1 shrink-0 ${
                    autoPitEnabled
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8]/70 text-[#38bdf8] hover:bg-[#38bdf8]/30'
                      : 'bg-white/5 border-white/15 text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span>AUTO {autoPitEnabled ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={onTriggerManualPitNow}
                  disabled={Boolean(playerRaceCar.dnf)}
                  className={`min-h-[30px] px-2.5 sm:px-3 py-1 rounded-xl text-[10px] sm:text-[11px] font-display font-black italic uppercase cursor-pointer border transition flex items-center justify-center gap-1 shrink-0 ${
                    playerRaceCar.dnf
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 cursor-not-allowed'
                      : forcePitNextLap
                      ? 'bg-[#ff5f8f] text-black border-white animate-pulse shadow-lg'
                      : isScDiscountActive
                      ? 'bg-amber-400 text-black border-white shadow-md'
                      : 'bg-[#e6ff55] hover:brightness-110 text-black border-[#e6ff55]'
                  }`}
                >
                  <Wrench className="w-3 h-3 shrink-0" />
                  <span>
                    {playerRaceCar.dnf
                      ? 'OUT'
                      : forcePitNextLap
                      ? `BOX (${nextPitTireShort}) ✕`
                      : `BOX → ${nextPitTireShort}`}
                  </span>
                </button>
              </div>
            ) : (
              <div className="px-2.5 py-1 rounded-xl bg-[#e6ff55]/10 border border-[#e6ff55]/30 text-[10px] font-mono font-bold text-[#e6ff55] flex items-center justify-center gap-1.5 shrink-0">
                <span>🏁 SPRINT DIRETA (SEM BOX)</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

