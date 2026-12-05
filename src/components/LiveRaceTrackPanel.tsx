import React, { useState, useEffect, useRef } from 'react';
import { Activity, Eye, Map as MapIcon, Video, Zap } from 'lucide-react';
import {
  LiveRaceCar,
  MotorsportCategory,
  Team,
  TimeOfDay,
  TrackFlagState,
  WeatherCondition,
} from '../types';
import { TrackMapVector } from './MotorsportVectors';
import {
  IsometricRaceCanvas,
  IsometricRaceCanvasHandle,
  LiveTrackStandingEntry,
} from './IsometricRaceCanvas';
import type { PhysicsFrameSnapshot } from '../utils/continuousRacePhysics';

interface LiveRaceTrackPanelProps {
  trackId?: string;
  trackName?: string;
  svgPath: string;
  accentColor: string;
  isRacing: boolean;
  playerRaceCar: LiveRaceCar;
  racePositions: LiveRaceCar[];
  teams: Team[];
  currentLap: number;
  totalLaps: number;
  initialLapProgress: number;
  lapProgressListenerRef: React.MutableRefObject<((progress: number) => void) | null>;
  liveWeather?: WeatherCondition;
  timeOfDay?: TimeOfDay;
  trackFlagState?: TrackFlagState;
  driverHelmetColor?: string;
  driverHelmetSecondaryColor?: string;
  ersBoostActiveThisLap?: boolean;
  category?: MotorsportCategory;
  onLiveTrackStandings?: (entries: LiveTrackStandingEntry[]) => void;
  physicsFrameRef?: React.MutableRefObject<PhysicsFrameSnapshot | null>;
}

export const LiveRaceTrackPanel = React.memo(function LiveRaceTrackPanel({
  trackId,
  trackName,
  svgPath,
  accentColor,
  isRacing,
  playerRaceCar,
  racePositions,
  teams,
  currentLap,
  totalLaps,
  initialLapProgress,
  lapProgressListenerRef,
  liveWeather = 'Seco',
  timeOfDay = 'tarde',
  trackFlagState = 'green',
  driverHelmetColor = '#fde047',
  driverHelmetSecondaryColor,
  ersBoostActiveThisLap = false,
  category = 'f1',
  onLiveTrackStandings,
  physicsFrameRef,
}: LiveRaceTrackPanelProps) {
  const [viewMode, setViewMode] = useState<'isometric' | 'gps'>('isometric');
  const [cameraTarget, setCameraTarget] = useState<'player' | 'leader'>('player');
  const [lapProgress, setLapProgress] = useState<number>(initialLapProgress);

  const isoCanvasRef = useRef<IsometricRaceCanvasHandle | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const pctTextRef = useRef<HTMLElement | null>(null);
  const livePosTextRef = useRef<HTMLElement | null>(null);
  const lastProgressRef = useRef<number>(initialLapProgress);
  const lastGpsPushRef = useRef<number>(0);

  // Keep player live pos accessible inside imperative listener without re-binding on every lap
  const playerPosMetaRef = useRef({
    pos: playerRaceCar.pos,
    dnf: Boolean(playerRaceCar.dnf),
  });
  playerPosMetaRef.current = {
    pos: playerRaceCar.pos,
    dnf: Boolean(playerRaceCar.dnf),
  };

  useEffect(() => {
    lapProgressListenerRef.current = (nextProgress: number) => {
      lastProgressRef.current = nextProgress;
      const pct = Math.min(100, Math.max(0, nextProgress * 100));

      // Imperatively update progress bar & telemetry numbers with ZERO React re-renders
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${pct / 100})`;
      }
      if (pctTextRef.current) {
        pctTextRef.current.textContent = `${Math.round(pct)}%`;
      }
      if (livePosTextRef.current) {
        const meta = playerPosMetaRef.current;
        livePosTextRef.current.textContent = meta.dnf ? 'OUT' : `P${meta.pos}`;
      }

      if (viewMode === 'isometric') {
        // Native 60 FPS canvas render with zero React state overhead
        isoCanvasRef.current?.renderProgress(nextProgress);
      } else {
        // Throttle SVG GPS map updates to ~30 FPS
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - lastGpsPushRef.current >= 33 || nextProgress === 0 || nextProgress >= 1) {
          lastGpsPushRef.current = now;
          setLapProgress(nextProgress);
        }
      }
    };

    return () => {
      lapProgressListenerRef.current = null;
    };
  }, [lapProgressListenerRef, viewMode]);

  // Sync immediate visual frame when switching between views
  useEffect(() => {
    if (viewMode === 'isometric') {
      isoCanvasRef.current?.renderProgress(lastProgressRef.current);
    } else {
      setLapProgress(lastProgressRef.current);
    }
  }, [viewMode]);

  // Ao alternar entre os dois pilotos no Modo Equipe, focar imediatamente no piloto selecionado
  useEffect(() => {
    setCameraTarget('player');
  }, [playerRaceCar.driverName]);

  const initialPct = Math.min(100, Math.max(0, lastProgressRef.current * 100));
  const initialLivePosText = playerRaceCar.dnf ? 'OUT' : `P${playerRaceCar.pos}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#8e8e9c] shrink-0">
        <span className="uppercase font-display font-black italic text-sm text-white flex items-center gap-1.5">
          {viewMode === 'isometric' ? (
            <Video className="w-4 h-4 text-[#e6ff55] shrink-0" />
          ) : (
            <Activity className="w-4 h-4 text-[#e6ff55] shrink-0" />
          )}
          <span>{viewMode === 'isometric' ? 'SIMULADOR ISOMÉTRICO 2.5D' : 'GPS DO CIRCUITO'}</span>
        </span>

        <div className="flex items-center gap-1.5">
          {viewMode === 'isometric' && (
            <button
              type="button"
              onClick={() => setCameraTarget((prev) => (prev === 'player' ? 'leader' : 'player'))}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-[#d4d4df] flex items-center gap-1 transition-colors cursor-pointer"
              title="Alternar foco da câmera entre seu carro e o líder"
            >
              <Eye className="w-3 h-3 text-[#facc15]" />
              <span>{cameraTarget === 'player' ? 'Você' : 'Líder'}</span>
            </button>
          )}
          <div className="inline-flex rounded-lg bg-[#09090d] p-0.5 border border-white/10">
            <button
              type="button"
              onClick={() => setViewMode('isometric')}
              className={`px-2 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === 'isometric'
                  ? 'bg-[#e6ff55] text-black'
                  : 'text-[#8e8e9c] hover:text-white'
              }`}
            >
              <Video className="w-3 h-3" />
              <span>Isométrica</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('gps')}
              className={`px-2 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === 'gps'
                  ? 'bg-[#e6ff55] text-black'
                  : 'text-[#8e8e9c] hover:text-white'
              }`}
            >
              <MapIcon className="w-3 h-3" />
              <span>GPS</span>
            </button>
          </div>
        </div>
      </div>

      {/* MAIN LIVE TRACK VIEWPORT (2.5D ISOMETRIC CAMERA OR FULL WIREFRAME GPS MAP) */}
      <div className="w-full flex-1 min-h-[320px] sm:min-h-[380px] bg-[#070709] rounded-2xl p-2 sm:p-2.5 border border-white/10 flex flex-col justify-between gap-2 relative overflow-hidden">
        {viewMode === 'isometric' ? (
          <div className="w-full flex-1 min-h-[280px] sm:min-h-[340px] flex">
            <IsometricRaceCanvas
              ref={isoCanvasRef}
              trackId={trackId}
              trackName={trackName}
              svgPath={svgPath}
              isRacing={isRacing}
              racePositions={racePositions}
              teams={teams}
              currentLap={currentLap}
              totalLaps={totalLaps}
              initialLapProgress={lastProgressRef.current}
              liveWeather={liveWeather}
              timeOfDay={timeOfDay}
              trackFlagState={trackFlagState}
              driverHelmetColor={driverHelmetColor}
              driverHelmetSecondaryColor={driverHelmetSecondaryColor}
              ersBoostActiveThisLap={ersBoostActiveThisLap}
              category={category}
              cameraTarget={cameraTarget}
              preferredDriverName={playerRaceCar.driverName}
              onLiveTrackStandings={onLiveTrackStandings}
              physicsFrameRef={physicsFrameRef}
            />
          </div>
        ) : (
          <>
            {/* Top Mini Legend for GPS Mode */}
            <div className="w-full flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono text-[#8e8e9c] z-10 shrink-0 px-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-[#facc15] text-black font-black">P1</span>
                <span className="px-1.5 py-0.5 rounded bg-[#38bdf8] text-black font-black">P2</span>
                <span className="px-1.5 py-0.5 rounded bg-[#ff5f8f] text-black font-black">P3</span>
                <span className="px-1.5 py-0.5 rounded bg-[#e6ff55] text-black font-black border border-white">
                  VOCÊ
                </span>
              </div>
              <span className="text-[#e6ff55] flex items-center gap-1 font-bold">
                <Zap className="w-3 h-3" />
                <span>Brilho Lateral = Ultrapassagem</span>
              </span>
            </div>

            <div className="w-full flex-1 min-h-[195px] sm:min-h-[235px] flex items-center justify-center">
              <TrackMapVector
                trackId={trackId}
                svgPath={svgPath}
                accentColor={accentColor}
                isRacing={isRacing}
                playerColor={playerRaceCar.dnf ? '#ff5f8f' : '#e6ff55'}
                racePositions={racePositions}
                lapProgress={lapProgress}
                teams={teams}
                currentLap={currentLap}
                totalLaps={totalLaps}
                preferredDriverName={playerRaceCar.driverName}
                onLiveTrackStandings={onLiveTrackStandings}
                className="w-full h-44 sm:h-52"
              />
            </div>
          </>
        )}

        {/* P1 Lap Progress Bar & Live Gap Footer */}
        <div className="space-y-1.5 z-10 shrink-0 px-0.5">
          <div className="w-full h-1.5 bg-[#14141c] rounded-full overflow-hidden border border-white/5">
            <div
              ref={progressBarRef}
              className="h-full bg-gradient-to-r from-[#38bdf8] via-[#e6ff55] to-[#facc15] transition-none will-change-transform"
              style={{ transform: `scaleX(${initialPct / 100})`, transformOrigin: 'left center' }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs font-mono text-[#8e8e9c] tabular-nums">
            <div className="flex items-center gap-2">
              <span>
                Pos:{' '}
                <strong ref={livePosTextRef} className="text-[#e6ff55]">
                  {initialLivePosText}
                </strong>
              </span>
              <span>·</span>
              <span>
                Líder:{' '}
                <strong className={playerRaceCar.dnf ? 'text-[#ff5f8f]' : 'text-white'}>
                  {playerRaceCar.gap}
                </strong>
              </span>
              <span>·</span>
              <span>
                Volta:{' '}
                <strong ref={pctTextRef} className="text-[#e6ff55]">
                  {Math.round(initialPct)}%
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span>
                Últ:{' '}
                <strong className={playerRaceCar.dnf ? 'text-[#ff5f8f]' : 'text-white'}>
                  {playerRaceCar.lastLapTime}
                </strong>
              </span>
              <span>·</span>
              <span>
                Ultrap.: <strong className="text-[#38bdf8]">{playerRaceCar.overtakesCount || 0}</strong>
              </span>
              <span>·</span>
              <span>
                Box: <strong className="text-white">{playerRaceCar.pitStops}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
});
