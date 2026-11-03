import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { Driver, DriverAttributes, RivalDriver, Track } from '../types';

interface DriverEvolutionChartProps {
  driver: Driver;
  tracks: Track[];
  currentRaceIndex: number;
  rivals: RivalDriver[];
  selectedAttr: keyof DriverAttributes;
  onSelectAttr?: (attr: keyof DriverAttributes) => void;
}

type ChartFilterMode = 'all' | 'ovr' | keyof DriverAttributes;

const ATTR_META: Record<
  keyof DriverAttributes,
  { short: string; label: string; color: string }
> = {
  speed: { short: 'VEL', label: 'Velocidade', color: '#38bdf8' },
  overtaking: { short: 'ULT', label: 'Ultrapassagem', color: '#e6ff55' },
  defense: { short: 'DEF', label: 'Defesa', color: '#10b981' },
  consistency: { short: 'CON', label: 'Controle', color: '#ff5f8f' },
  starts: { short: 'LAR', label: 'Largada', color: '#a855f7' },
};

const calcAvg = (attrs: DriverAttributes): number =>
  Number(
    (
      (attrs.speed +
        attrs.overtaking +
        attrs.defense +
        attrs.consistency +
        attrs.starts) /
      5
    ).toFixed(1)
  );

export const DriverEvolutionChart: React.FC<DriverEvolutionChartProps> = ({
  driver,
  tracks,
  currentRaceIndex,
  rivals,
  selectedAttr,
  onSelectAttr,
}) => {
  const [viewMode, setViewMode] = useState<ChartFilterMode>('all');

  // 1. Compute category reference averages from actual rival drivers in the current category
  const categoryAverages = React.useMemo(() => {
    if (!rivals || rivals.length === 0) {
      return {
        ovr: 60,
        speed: 60,
        overtaking: 60,
        defense: 60,
        consistency: 60,
        starts: 60,
      };
    }
    const count = rivals.length;
    const sum = rivals.reduce(
      (acc, r) => ({
        ovr: acc.ovr + r.ovr,
        speed: acc.speed + r.speed,
        overtaking: acc.overtaking + r.cornering,
        defense: acc.defense + r.defense,
        consistency: acc.consistency + (r.consistency ?? r.cornering),
        starts: acc.starts + (r.starts ?? r.speed),
      }),
      { ovr: 0, speed: 0, overtaking: 0, defense: 0, consistency: 0, starts: 0 }
    );

    return {
      ovr: Number((sum.ovr / count).toFixed(1)),
      speed: Number((sum.speed / count).toFixed(1)),
      overtaking: Number((sum.overtaking / count).toFixed(1)),
      defense: Number((sum.defense / count).toFixed(1)),
      consistency: Number((sum.consistency / count).toFixed(1)),
      starts: Number((sum.starts / count).toFixed(1)),
    };
  }, [rivals]);

  // 2. Determine baseline attributes at the start of the current season
  const seasonStartAttrs: DriverAttributes = React.useMemo(() => {
    if (driver.seasonAttributeHistory && driver.seasonAttributeHistory[0]) {
      return driver.seasonAttributeHistory[0];
    }
    const autosaves = driver.seasonAutosaves || [];
    const currentSeasonSave =
      [...autosaves]
        .reverse()
        .find(
          s =>
            s.season === driver.currentSeason && s.category === driver.category
        ) || autosaves[autosaves.length - 1];

    if (currentSeasonSave?.attributes) {
      return currentSeasonSave.attributes;
    }
    return driver.lockedAttributes || driver.attributes;
  }, [driver]);

  // 3. Build chart data across the season (Início + E1..E5)
  const chartData = React.useMemo(() => {
    const history = driver.seasonAttributeHistory || {};
    const totalStages = Math.max(tracks.length, 5);

    const interpolateAttr = (
      startVal: number,
      endVal: number,
      step: number,
      maxStep: number
    ) => {
      if (maxStep <= 0) return endVal;
      return Math.round(startVal + ((endVal - startVal) * step) / maxStep);
    };

    const points: Array<{
      stage: string;
      fullTitle: string;
      isCurrent: boolean;
      isFuture: boolean;
      ovr: number | null;
      speed: number | null;
      overtaking: number | null;
      defense: number | null;
      consistency: number | null;
      starts: number | null;
      refLine: number;
    }> = [];

    const activeRefValue =
      viewMode === 'all' || viewMode === 'ovr'
        ? categoryAverages.ovr
        : categoryAverages[viewMode];

    // Point 0: Início da Temporada
    points.push({
      stage: 'Início',
      fullTitle: 'Pré-Temporada (Base)',
      isCurrent: false,
      isFuture: false,
      ovr: calcAvg(seasonStartAttrs),
      speed: seasonStartAttrs.speed,
      overtaking: seasonStartAttrs.overtaking,
      defense: seasonStartAttrs.defense,
      consistency: seasonStartAttrs.consistency,
      starts: seasonStartAttrs.starts,
      refLine: activeRefValue,
    });

    for (let idx = 0; idx < totalStages; idx++) {
      const stageNum = idx + 1;
      const track = tracks[idx];
      const isCurrent = idx === currentRaceIndex;
      const isPast = idx < currentRaceIndex;
      const isFuture = idx > currentRaceIndex;

      let stageAttrs: DriverAttributes | null = null;

      if (isCurrent) {
        // Live attributes including any pending upgrades in the Training tab
        stageAttrs = driver.attributes;
      } else if (isPast) {
        if (history[stageNum]) {
          stageAttrs = history[stageNum];
        } else {
          // Smooth interpolation between season start and current locked attributes for earlier rounds
          const target = driver.lockedAttributes || driver.attributes;
          const maxStep = Math.max(1, currentRaceIndex + 1);
          stageAttrs = {
            speed: interpolateAttr(seasonStartAttrs.speed, target.speed, stageNum, maxStep),
            overtaking: interpolateAttr(
              seasonStartAttrs.overtaking,
              target.overtaking,
              stageNum,
              maxStep
            ),
            defense: interpolateAttr(seasonStartAttrs.defense, target.defense, stageNum, maxStep),
            consistency: interpolateAttr(
              seasonStartAttrs.consistency,
              target.consistency,
              stageNum,
              maxStep
            ),
            starts: interpolateAttr(seasonStartAttrs.starts, target.starts, stageNum, maxStep),
          };
        }
      }

      points.push({
        stage: `E${stageNum}`,
        fullTitle: track ? `Etapa ${stageNum}: ${track.name}` : `Etapa ${stageNum}`,
        isCurrent,
        isFuture,
        ovr: stageAttrs ? calcAvg(stageAttrs) : null,
        speed: stageAttrs ? stageAttrs.speed : null,
        overtaking: stageAttrs ? stageAttrs.overtaking : null,
        defense: stageAttrs ? stageAttrs.defense : null,
        consistency: stageAttrs ? stageAttrs.consistency : null,
        starts: stageAttrs ? stageAttrs.starts : null,
        refLine: activeRefValue,
      });
    }

    return points;
  }, [driver, tracks, currentRaceIndex, seasonStartAttrs, categoryAverages, viewMode]);

  const activeReferenceValue =
    viewMode === 'all' || viewMode === 'ovr'
      ? categoryAverages.ovr
      : categoryAverages[viewMode];

  const currentPlayerValue =
    viewMode === 'all' || viewMode === 'ovr'
      ? calcAvg(driver.attributes)
      : driver.attributes[viewMode];

  const deltaVsCategory = Number((currentPlayerValue - activeReferenceValue).toFixed(1));

  // Compute clean Y-axis domain so lines and reference line are always well-framed
  const yDomain = React.useMemo((): [number, number] => {
    const vals: number[] = [activeReferenceValue];
    chartData.forEach(d => {
      if (d.ovr !== null) vals.push(d.ovr);
      if (d.speed !== null) vals.push(d.speed);
      if (d.overtaking !== null) vals.push(d.overtaking);
      if (d.defense !== null) vals.push(d.defense);
      if (d.consistency !== null) vals.push(d.consistency);
      if (d.starts !== null) vals.push(d.starts);
    });
    const minVal = Math.max(35, Math.floor((Math.min(...vals) - 4) / 5) * 5);
    const maxVal = Math.min(100, Math.ceil((Math.max(...vals) + 4) / 5) * 5);
    return [minVal, Math.max(minVal + 15, maxVal)];
  }, [chartData, activeReferenceValue]);

  const handleFilterClick = (mode: ChartFilterMode) => {
    setViewMode(mode);
    if (
      mode !== 'all' &&
      mode !== 'ovr' &&
      onSelectAttr
    ) {
      onSelectAttr(mode);
    }
  };

  return (
    <div className="bg-[#14141c] border border-white/5 rounded-2xl p-3.5 sm:px-5 sm:py-3.5 shadow-xl flex flex-col justify-between gap-2.5 flex-1 min-h-[210px] overflow-hidden">
      {/* Header & Interactive View Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <TrendingUp className="w-4 h-4 text-[#e6ff55] shrink-0" />
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-display font-black italic uppercase text-white truncate">
              EVOLUÇÃO NA TEMPORADA VS. MÉDIA DA CATEGORIA ({driver.category.toUpperCase()})
            </h4>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#8e8e9c]">
              <span>
                Ref. Categoria: <strong className="text-[#ff5f8f]">{activeReferenceValue}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Seu Nível:{' '}
                <strong className="text-[#e6ff55]">{currentPlayerValue}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  deltaVsCategory >= 0 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'
                }
              >
                {deltaVsCategory >= 0 ? `+${deltaVsCategory} acima` : `${deltaVsCategory} abaixo`} da média
              </span>
            </div>
          </div>
        </div>

        {/* Segmented Control for Chart Series */}
        <div className="flex items-center gap-1 p-1 bg-[#070709] rounded-xl border border-white/5 shrink-0 overflow-x-auto max-w-full">
          {[
            { id: 'all' as const, label: 'TODOS' },
            { id: 'ovr' as const, label: 'MÉDIA OVR' },
            { id: 'speed' as const, label: 'VEL' },
            { id: 'overtaking' as const, label: 'ULT' },
            { id: 'defense' as const, label: 'DEF' },
            { id: 'consistency' as const, label: 'CON' },
            { id: 'starts' as const, label: 'LAR' },
          ].map(tab => {
            const isActive = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterClick(tab.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-display font-black italic uppercase transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[#e6ff55] text-black shadow-sm'
                    : 'text-[#8e8e9c] hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Area */}
      <div className="w-full flex-1 min-h-[135px] sm:min-h-[155px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 8, right: 16, left: -18, bottom: 0 }}
          >
            <defs>
              <linearGradient id="ovrAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#e6ff55" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#e6ff55" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="focusAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor={
                    viewMode !== 'all' && viewMode !== 'ovr'
                      ? ATTR_META[viewMode].color
                      : '#38bdf8'
                  }
                  stopOpacity={0.28}
                />
                <stop
                  offset="95%"
                  stopColor={
                    viewMode !== 'all' && viewMode !== 'ovr'
                      ? ATTR_META[viewMode].color
                      : '#38bdf8'
                  }
                  stopOpacity={0.0}
                />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.06)"
              vertical={false}
            />

            <XAxis
              dataKey="stage"
              stroke="#8e8e9c"
              tick={{ fill: '#8e8e9c', fontSize: 10, fontFamily: 'monospace' }}
              axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
              tickLine={false}
            />

            <YAxis
              domain={yDomain}
              stroke="#8e8e9c"
              tick={{ fill: '#8e8e9c', fontSize: 10, fontFamily: 'monospace' }}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const row = payload[0]?.payload;
                if (!row) return null;

                return (
                  <div className="bg-[#0b0b10]/95 border border-white/15 rounded-xl px-3 py-2 shadow-2xl text-[11px] font-mono space-y-1">
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1">
                      <span className="font-display font-black italic uppercase text-white">
                        {row.fullTitle}
                      </span>
                      {row.isCurrent && (
                        <span className="text-[9px] text-[#e6ff55] uppercase">
                          Etapa Atual
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4 text-[#ff5f8f]">
                      <span>Média {driver.category.toUpperCase()} (Ref.):</span>
                      <strong>{row.refLine}</strong>
                    </div>

                    {row.ovr === null ? (
                      <div className="text-[#8e8e9c] text-[10px]">
                        Etapa futura da temporada
                      </div>
                    ) : viewMode === 'all' ? (
                      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 pt-0.5">
                        <div className="flex items-center justify-between gap-2 text-[#e6ff55] col-span-2 border-b border-white/5 pb-0.5 mb-0.5">
                          <span>Média do Piloto (OVR):</span>
                          <strong>{row.ovr}</strong>
                        </div>
                        {(['speed', 'overtaking', 'defense', 'consistency', 'starts'] as const).map(
                          k => (
                            <div
                              key={k}
                              className="flex items-center justify-between gap-2"
                              style={{ color: ATTR_META[k].color }}
                            >
                              <span>{ATTR_META[k].short}:</span>
                              <strong>{row[k]}</strong>
                            </div>
                          )
                        )}
                      </div>
                    ) : viewMode === 'ovr' ? (
                      <div className="flex items-center justify-between gap-4 text-[#e6ff55]">
                        <span>Média do Piloto (OVR):</span>
                        <strong>{row.ovr}</strong>
                      </div>
                    ) : (
                      <div
                        className="flex items-center justify-between gap-4"
                        style={{ color: ATTR_META[viewMode].color }}
                      >
                        <span>{ATTR_META[viewMode].label}:</span>
                        <strong>{row[viewMode]}</strong>
                      </div>
                    )}
                  </div>
                );
              }}
            />

            {/* Category Average Reference Line */}
            <ReferenceLine
              y={activeReferenceValue}
              stroke="#ff5f8f"
              strokeDasharray="6 4"
              strokeWidth={2}
              ifOverflow="extendDomain"
              label={{
                value: `Média ${driver.category.toUpperCase()}: ${activeReferenceValue}`,
                position: 'insideTopRight',
                fill: '#ff5f8f',
                fontSize: 10,
                fontFamily: 'monospace',
              }}
            />

            {/* Series when viewing All Attributes + OVR */}
            {viewMode === 'all' && (
              <>
                <Area
                  type="monotone"
                  dataKey="ovr"
                  fill="url(#ovrAreaGrad)"
                  stroke="none"
                  connectNulls={false}
                />
                {(['speed', 'overtaking', 'defense', 'consistency', 'starts'] as const).map(
                  attrKey => (
                    <Line
                      key={attrKey}
                      type="monotone"
                      dataKey={attrKey}
                      name={ATTR_META[attrKey].short}
                      stroke={ATTR_META[attrKey].color}
                      strokeWidth={selectedAttr === attrKey ? 2.5 : 1.4}
                      strokeOpacity={selectedAttr === attrKey ? 1 : 0.65}
                      dot={{ r: selectedAttr === attrKey ? 3.5 : 2 }}
                      activeDot={{ r: 5 }}
                      connectNulls={false}
                    />
                  )
                )}
                <Line
                  type="monotone"
                  dataKey="ovr"
                  name="OVR"
                  stroke="#ffffff"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#e6ff55', stroke: '#ffffff', strokeWidth: 1.5 }}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                />
              </>
            )}

            {/* Series when viewing Overall OVR only */}
            {viewMode === 'ovr' && (
              <>
                <Area
                  type="monotone"
                  dataKey="ovr"
                  fill="url(#ovrAreaGrad)"
                  stroke="none"
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="ovr"
                  name="Média OVR"
                  stroke="#e6ff55"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#e6ff55', stroke: '#070709', strokeWidth: 1.5 }}
                  activeDot={{ r: 6 }}
                  connectNulls={false}
                />
              </>
            )}

            {/* Series when viewing a single specific attribute */}
            {viewMode !== 'all' && viewMode !== 'ovr' && (
              <>
                <Area
                  type="monotone"
                  dataKey={viewMode}
                  fill="url(#focusAreaGrad)"
                  stroke="none"
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey={viewMode}
                  name={ATTR_META[viewMode].label}
                  stroke={ATTR_META[viewMode].color}
                  strokeWidth={3}
                  dot={{
                    r: 4,
                    fill: ATTR_META[viewMode].color,
                    stroke: '#070709',
                    strokeWidth: 1.5,
                  }}
                  activeDot={{ r: 6 }}
                  connectNulls={false}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Inline Legend Footer (Unboxed clean typography) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#8e8e9c] pt-0.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-white">
            <span className="w-2.5 h-0.5 bg-white inline-block" />
            OVR Geral
          </span>
          {(['speed', 'overtaking', 'defense', 'consistency', 'starts'] as const).map(k => (
            <span
              key={k}
              onClick={() => handleFilterClick(k)}
              className="inline-flex items-center gap-1 cursor-pointer hover:text-white transition-colors"
              style={{ color: ATTR_META[k].color }}
            >
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{ backgroundColor: ATTR_META[k].color }}
              />
              {ATTR_META[k].short}
            </span>
          ))}
        </div>

        <span className="inline-flex items-center gap-1.5 text-[#ff5f8f]">
          <span className="w-3 border-t-2 border-dashed border-[#ff5f8f] inline-block" />
          Linha de Referência: Média {driver.category.toUpperCase()} ({activeReferenceValue})
        </span>
      </div>
    </div>
  );
};
