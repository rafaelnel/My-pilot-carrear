import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Trophy, Crown, ChevronRight, RotateCcw, Award } from 'lucide-react';
import { MotorsportCategory, HelmetPattern } from '../types';
import {
  ChampionshipTrophyVector,
  HelmetVector,
  CategoryCarVector,
  VictoryConfettiParticles,
} from './MotorsportVectors';

export interface CeremonyChampionEntry {
  name: string;
  teamName: string;
  teamColor: string;
  secondaryColor: string;
  helmetColor: string;
  helmetSecondaryColor?: string;
  helmetPattern?: HelmetPattern;
  helmetAccentColor?: string;
  helmetVisorColor?: string;
  points: number;
  wins: number;
  podiums: number;
  isPlayer: boolean;
}

export interface CeremonyPodiumEntry {
  position: number;
  name: string;
  teamName: string;
  teamColor: string;
  points: number;
  wins: number;
  isPlayer: boolean;
}

export interface ChampionshipCeremonyData {
  season: number;
  category: MotorsportCategory;
  isTeamMode: boolean;
  isPromoted: boolean;
  playerRank: number;
  champion: CeremonyChampionEntry;
  constructorChampion: {
    teamName: string;
    teamColor: string;
    points: number;
    wins: number;
    isPlayerTeam: boolean;
  };
  podiumTop3: CeremonyPodiumEntry[];
}

interface ChampionshipCeremonyModalProps {
  data: ChampionshipCeremonyData;
  onContinue: () => void;
}

const CATEGORY_TITLES: Record<MotorsportCategory, string> = {
  kart: 'CAMPEONATO DE KART',
  f3: 'CAMPEONATO DE FÓRMULA 3',
  f2: 'CAMPEONATO DE FÓRMULA 2',
  f1: 'MUNDIAL DE FÓRMULA 1',
};

function playTrophyFanfare() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    // Short celebratory brass/chime chord progression (C5 -> E5 -> G5 -> C6)
    const notes = [
      { freq: 523.25, start: 0.05, dur: 0.24, gain: 0.07 },
      { freq: 659.25, start: 0.22, dur: 0.24, gain: 0.075 },
      { freq: 783.99, start: 0.39, dur: 0.26, gain: 0.08 },
      { freq: 1046.5, start: 0.58, dur: 0.72, gain: 0.095 },
      { freq: 783.99, start: 0.58, dur: 0.72, gain: 0.05 },
      { freq: 523.25, start: 0.58, dur: 0.72, gain: 0.045 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.05);
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1600);
  } catch {
    // Ignore audio errors if autoplay policy blocks Web Audio
  }
}

export const ChampionshipCeremonyModal: React.FC<ChampionshipCeremonyModalProps> = ({
  data,
  onContinue,
}) => {
  // Phases: 'reveal' (trophy emerges) -> 'handover' (trophy slides & locks to champion) -> 'celebrate' (confetti + stats)
  const [phase, setPhase] = useState<'reveal' | 'handover' | 'celebrate'>('reveal');
  const [replaySeed, setReplaySeed] = useState(0);

  useEffect(() => {
    setPhase('reveal');
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('celebrate');
      return;
    }

    const t1 = window.setTimeout(() => {
      setPhase('handover');
      playTrophyFanfare();
    }, 650);

    const t2 = window.setTimeout(() => {
      setPhase('celebrate');
    }, 1650);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [replaySeed]);

  const { champion, constructorChampion, category, season, isTeamMode, playerRank, podiumTop3 } = data;
  const trophyDelivered = phase === 'handover' || phase === 'celebrate';
  const showCelebration = phase === 'celebrate';
  const accentGold = champion.isPlayer ? '#e6ff55' : '#facc15';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#05050a]/95 backdrop-blur-md overflow-hidden">
      {showCelebration && (
        <VictoryConfettiParticles intensity={champion.isPlayer ? 'championship' : 'standard'} />
      )}

      {/* Subtle golden stage spotlight beams */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 50% 24%, rgba(250, 204, 21, 0.18) 0%, rgba(14, 165, 233, 0.06) 38%, rgba(5, 5, 10, 0) 70%)',
        }}
      />

      <motion.div
        key={replaySeed}
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.32, ease: 'easeOut' }}
        className="relative z-10 max-w-4xl w-full max-h-[96vh] bg-[#101119] border border-[#facc15]/30 rounded-3xl p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.8)] flex flex-col justify-between gap-4 overflow-y-auto custom-scrollbar"
      >
        {/* Top Championship Header */}
        <div className="text-center space-y-1 shrink-0">
          <div className="flex items-center justify-center gap-2 text-[10px] sm:text-xs font-mono font-bold uppercase tracking-[0.22em] text-[#facc15]">
            <Crown className="w-3.5 h-3.5 text-[#facc15]" />
            <span>
              CERIMÔNIA DE PREMIAÇÃO · TEMPORADA {season} · {CATEGORY_TITLES[category]}
            </span>
            <Crown className="w-3.5 h-3.5 text-[#facc15]" />
          </div>
          <h2 className="text-xl sm:text-3xl font-display font-black italic uppercase tracking-tight text-white">
            {isTeamMode
              ? champion.isPlayer
                ? `TÍTULO MUNDIAL ENTREGUE À ${champion.teamName.toUpperCase()}!`
                : `TROFÉU DE CAMPEÃO ENTREGUE À ${champion.teamName.toUpperCase()}`
              : champion.isPlayer
              ? `TROFÉU DE CAMPEÃO ENTREGUE A ${champion.name.toUpperCase()}!`
              : `${champion.name.toUpperCase()} CONQUISTA O TÍTULO DA TEMPORADA`}
          </h2>
          <p className="text-xs font-mono text-[#a1a1b5]">
            {champion.isPlayer
              ? `Você terminou em 1º lugar geral com ${champion.points} pontos e ergue o troféu oficial da ${category.toUpperCase()}!`
              : `O título ficou com ${champion.name} (${champion.teamName}) com ${champion.points} pts · Sua classificação final: ${playerRank}º lugar.`}
          </p>
        </div>

        {/* Center Stage: Trophy Delivery Animation -> Handed to Champion */}
        <div className="relative bg-[#080910] border border-white/10 rounded-2xl p-4 sm:p-6 overflow-hidden">
          {/* Podium Stage Floor Horizon Line */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-70"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${champion.teamColor}1c 55%, rgba(250,204,21,0.16) 100%)`,
            }}
          />

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-[1fr_auto_1.25fr] items-center gap-4 sm:gap-6">
            {/* LEFT: Official Championship Trophy descending & moving toward the champion */}
            <div className="flex flex-col items-center justify-center">
              <motion.div
                initial={{ y: -42, scale: 0.72, opacity: 0 }}
                animate={
                  trophyDelivered
                    ? { y: 0, x: 0, scale: 1.04, opacity: 1 }
                    : { y: -8, scale: 0.92, opacity: 1 }
                }
                transition={{ type: 'spring', stiffness: 170, damping: 16 }}
                className="relative flex flex-col items-center"
              >
                <div
                  className="pointer-events-none absolute inset-0 rounded-full blur-2xl transition-opacity duration-500"
                  style={{
                    backgroundColor: accentGold,
                    opacity: trophyDelivered ? 0.28 : 0.12,
                  }}
                />
                <ChampionshipTrophyVector
                  className="w-36 h-40 sm:w-44 sm:h-48 relative z-10 drop-shadow-[0_12px_28px_rgba(250,204,21,0.45)]"
                  accentColor={accentGold}
                  category={category}
                  label={`CAMPEÃO ${category.toUpperCase()}`}
                  championName={isTeamMode ? champion.teamName : champion.name}
                />
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: trophyDelivered ? 1 : 0, y: trophyDelivered ? 0 : 8 }}
                  transition={{ duration: 0.35 }}
                  className="mt-1 flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#e6ff55]"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#facc15]" />
                  <span>{trophyDelivered ? 'TROFÉU ENTREGUE AO CAMPEÃO' : 'APRESENTANDO TROFÉU...'}</span>
                </motion.div>
              </motion.div>
            </div>

            {/* CENTER CONNECTOR: Ceremonial Handover Arrow / Seal */}
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: trophyDelivered ? 1 : 0.6, opacity: trophyDelivered ? 1 : 0.25 }}
              transition={{ duration: 0.35 }}
              className="hidden md:flex flex-col items-center justify-center gap-1.5 text-[#facc15]"
            >
              <div className="w-10 h-10 rounded-full border border-[#facc15]/50 bg-[#facc15]/10 flex items-center justify-center shadow-[0_0_20px_rgba(250,204,21,0.3)]">
                <Award className="w-5 h-5 text-[#facc15]" />
              </div>
              <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-[#facc15]/90">
                OFICIAL
              </span>
            </motion.div>

            {/* RIGHT: Champion Showcase (Helmet + Team Car + Engraved Honors) */}
            <motion.div
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.2 }}
              className="bg-[#12131e] border rounded-2xl p-4 flex flex-col gap-3 shadow-xl"
              style={{
                borderColor: trophyDelivered ? `${accentGold}88` : 'rgba(255,255,255,0.12)',
              }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#090a10] border border-white/10 flex items-center justify-center shrink-0 relative overflow-hidden"
                  style={{ boxShadow: `inset 0 0 18px ${champion.teamColor}33` }}
                >
                  <HelmetVector
                    primaryColor={champion.helmetColor}
                    secondaryColor={champion.helmetSecondaryColor || champion.teamColor}
                    accentColor={champion.helmetAccentColor}
                    visorColor={champion.helmetVisorColor}
                    pattern={champion.helmetPattern}
                    className="w-12 h-12 sm:w-14 sm:h-14"
                  />
                </div>
                <div className="min-w-0 text-left flex-1">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[#facc15] font-bold">
                    1º LUGAR · CAMPEÃO DA TEMPORADA {season}
                  </div>
                  <div className="text-lg sm:text-xl font-display font-black italic uppercase text-white truncate">
                    {isTeamMode ? champion.teamName : champion.name}
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#b4b4c6] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: champion.teamColor }}
                    />
                    <span className="truncate">
                      {isTeamMode ? `Piloto Líder: ${champion.name}` : champion.teamName}
                    </span>
                    {champion.isPlayer && (
                      <span className="text-[#e6ff55] font-bold">· VOCÊ</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Champion Car Silhouette */}
              <div className="bg-[#090a10] border border-white/5 rounded-xl px-3 py-2 flex items-center justify-center">
                <CategoryCarVector
                  category={category}
                  teamColor={champion.teamColor}
                  secondaryColor={champion.secondaryColor}
                  helmetColor={champion.helmetColor}
                  className="w-full max-w-[230px] h-14 sm:h-16 object-contain"
                />
              </div>

              {/* Champion Numbers Row (Clean typographic metric row) */}
              <div className="grid grid-cols-3 gap-2 text-center font-mono pt-0.5">
                <div className="bg-[#090a10] rounded-xl py-2 px-2 border border-white/5">
                  <div className="text-[9px] uppercase text-[#8e8e9c]">Pontos</div>
                  <div className="text-sm sm:text-base font-display font-black italic text-[#e6ff55]">
                    {champion.points}
                  </div>
                </div>
                <div className="bg-[#090a10] rounded-xl py-2 px-2 border border-white/5">
                  <div className="text-[9px] uppercase text-[#8e8e9c]">Vitórias</div>
                  <div className="text-sm sm:text-base font-display font-black italic text-white">
                    {champion.wins}
                  </div>
                </div>
                <div className="bg-[#090a10] rounded-xl py-2 px-2 border border-white/5">
                  <div className="text-[9px] uppercase text-[#8e8e9c]">Pódios</div>
                  <div className="text-sm sm:text-base font-display font-black italic text-[#38bdf8]">
                    {champion.podiums}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Bottom Strip: Final Championship Podium Top 3 & Constructors Champion */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-left font-mono">
          {podiumTop3.map((entry) => {
            const medalColor =
              entry.position === 1
                ? '#facc15'
                : entry.position === 2
                ? '#cbd5e1'
                : '#d97706';
            return (
              <div
                key={`${entry.position}-${entry.name}`}
                className="bg-[#161722] border rounded-xl px-3 py-2.5 flex items-center justify-between gap-2"
                style={{
                  borderColor: entry.isPlayer ? '#e6ff5566' : 'rgba(255,255,255,0.08)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="font-display font-black italic text-base w-6 text-center shrink-0"
                    style={{ color: medalColor }}
                  >
                    {entry.position}º
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {entry.name}
                      {entry.isPlayer ? ' ★' : ''}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-[#9898aa] truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: entry.teamColor }}
                      />
                      <span className="truncate">{entry.teamName}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-black text-[#e6ff55]">{entry.points} pts</div>
                  <div className="text-[10px] text-[#8e8e9c]">{entry.wins}V</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Constructor Champion Line + Action Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 border-t border-white/10">
          <div className="flex items-center gap-2 text-xs font-mono text-[#b4b4c6]">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: constructorChampion.teamColor }}
            />
            <span>
              Campeã de Construtores:{' '}
              <strong className="text-white">{constructorChampion.teamName}</strong> (
              {constructorChampion.points} pts · {constructorChampion.wins}V)
            </span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setReplaySeed((s) => s + 1)}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono font-bold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Rever Entrega</span>
            </button>
            <button
              type="button"
              onClick={onContinue}
              className="flex-1 sm:flex-none min-h-[44px] px-5 py-2.5 rounded-xl bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-[#e6ff55]/25 whitespace-nowrap"
            >
              <span>
                {data.isPromoted ? 'Avançar para Promoção' : 'Continuar Temporada'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
