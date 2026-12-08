import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Palette, Shuffle, Check, X, Sparkles } from 'lucide-react';
import { HelmetPattern } from '../types';
import { HelmetVector } from './MotorsportVectors';

export interface HelmetDesignState {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  visorColor: string;
  pattern: HelmetPattern;
}

export interface HelmetPatternOption {
  id: HelmetPattern;
  label: string;
  group: 'listras' | 'geometrico';
  groupLabel: string;
}

export const HELMET_PATTERN_OPTIONS: HelmetPatternOption[] = [
  { id: 'classic', label: 'Clássico', group: 'listras', groupLabel: 'Listras' },
  { id: 'stripes', label: 'Listras Duplas', group: 'listras', groupLabel: 'Listras' },
  { id: 'split', label: 'Bicolor', group: 'listras', groupLabel: 'Listras' },
  { id: 'checkered', label: 'Quadriculado', group: 'listras', groupLabel: 'Listras' },
  { id: 'chevron', label: 'Chevron V', group: 'geometrico', groupLabel: 'Geométrico' },
  { id: 'geometric', label: 'Geométrico', group: 'geometrico', groupLabel: 'Geométrico' },
  { id: 'lightning', label: 'Relâmpago', group: 'geometrico', groupLabel: 'Geométrico' },
  { id: 'apex', label: 'Estrela Apex', group: 'geometrico', groupLabel: 'Geométrico' },
];

export const HELMET_QUICK_SWATCHES = [
  '#e10600',
  '#facc15',
  '#e6ff55',
  '#10b981',
  '#0ea5e9',
  '#1e3a8a',
  '#8b5cf6',
  '#f97316',
  '#f8fafc',
  '#18181b',
];

export const HELMET_VISOR_OPTIONS = [
  { id: 'cyan', label: 'Azul Iridium', color: '#38bdf8' },
  { id: 'gold', label: 'Ouro', color: '#facc15' },
  { id: 'ruby', label: 'Rubi', color: '#f43f5e' },
  { id: 'emerald', label: 'Esmeralda', color: '#10b981' },
  { id: 'stealth', label: 'Fumê', color: '#64748b' },
];

const HELMET_PRESETS: { name: string; design: HelmetDesignState }[] = [
  {
    name: 'Lenda Brasil',
    design: {
      primaryColor: '#facc15',
      secondaryColor: '#16a34a',
      accentColor: '#1d4ed8',
      visorColor: '#38bdf8',
      pattern: 'stripes',
    },
  },
  {
    name: 'Scuderia Rosso',
    design: {
      primaryColor: '#dc2626',
      secondaryColor: '#111827',
      accentColor: '#facc15',
      visorColor: '#f43f5e',
      pattern: 'chevron',
    },
  },
  {
    name: 'Cyber Neon',
    design: {
      primaryColor: '#111827',
      secondaryColor: '#0ea5e9',
      accentColor: '#e6ff55',
      visorColor: '#38bdf8',
      pattern: 'geometric',
    },
  },
  {
    name: 'Flecha de Prata',
    design: {
      primaryColor: '#e2e8f0',
      secondaryColor: '#0f172a',
      accentColor: '#10b981',
      visorColor: '#10b981',
      pattern: 'split',
    },
  },
  {
    name: 'Papaya Raio',
    design: {
      primaryColor: '#f97316',
      secondaryColor: '#0f172a',
      accentColor: '#38bdf8',
      visorColor: '#facc15',
      pattern: 'lightning',
    },
  },
  {
    name: 'Bandeirada GP',
    design: {
      primaryColor: '#f8fafc',
      secondaryColor: '#1e3a8a',
      accentColor: '#e10600',
      visorColor: '#64748b',
      pattern: 'checkered',
    },
  },
];

interface HelmetPatternQuickPickerProps {
  value: HelmetPattern;
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
  visorColor?: string;
  onChange: (pattern: HelmetPattern) => void;
  compact?: boolean;
}

export const HelmetPatternQuickPicker: React.FC<HelmetPatternQuickPickerProps> = ({
  value,
  primaryColor,
  secondaryColor,
  accentColor = '#ffffff',
  visorColor = '#38bdf8',
  onChange,
  compact = false,
}) => {
  return (
    <div className={`grid ${compact ? 'grid-cols-4 gap-1.5' : 'grid-cols-4 gap-2'}`}>
      {HELMET_PATTERN_OPTIONS.map((opt) => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            title={`${opt.label} (${opt.groupLabel})`}
            className={`group rounded-xl border transition-all cursor-pointer flex flex-col items-center justify-center ${
              compact ? 'p-1.5 gap-0.5' : 'p-2 gap-1'
            } ${
              isActive
                ? 'bg-[#1e1e2d] border-[#e6ff55] ring-1 ring-[#e6ff55]/45 text-white'
                : 'bg-[#070709] border-white/10 hover:border-white/30 text-[#9898aa] hover:text-white'
            }`}
          >
            <HelmetVector
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              accentColor={accentColor}
              visorColor={visorColor}
              pattern={opt.id}
              className={compact ? 'w-8 h-8 object-contain' : 'w-11 h-11 object-contain'}
            />
            <span
              className={`font-mono font-bold uppercase truncate w-full text-center leading-tight ${
                compact ? 'text-[8px]' : 'text-[9px]'
              } ${isActive ? 'text-[#e6ff55]' : ''}`}
            >
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

interface HelmetEditorModalProps {
  initialDesign: HelmetDesignState;
  driverName?: string;
  onSave: (design: HelmetDesignState) => void;
  onClose: () => void;
}

export const HelmetEditorModal: React.FC<HelmetEditorModalProps> = ({
  initialDesign,
  driverName = 'Piloto',
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<HelmetDesignState>({ ...initialDesign });
  const [patternFilter, setPatternFilter] = useState<'all' | 'listras' | 'geometrico'>('all');

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredPatterns =
    patternFilter === 'all'
      ? HELMET_PATTERN_OPTIONS
      : HELMET_PATTERN_OPTIONS.filter((p) => p.group === patternFilter);

  const activePatternMeta =
    HELMET_PATTERN_OPTIONS.find((p) => p.id === draft.pattern) || HELMET_PATTERN_OPTIONS[0];

  const handleRandomize = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    const p1 = pick(HELMET_QUICK_SWATCHES);
    const p2Pool = HELMET_QUICK_SWATCHES.filter((c) => c !== p1);
    const p2 = pick(p2Pool);
    const p3Pool = HELMET_QUICK_SWATCHES.filter((c) => c !== p1 && c !== p2);
    const p3 = pick(p3Pool);
    setDraft({
      primaryColor: p1,
      secondaryColor: p2,
      accentColor: p3,
      visorColor: pick(HELMET_VISOR_OPTIONS).color,
      pattern: pick(HELMET_PATTERN_OPTIONS).id,
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center p-2.5 sm:p-4 bg-black/90 backdrop-blur-md overflow-hidden"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="w-full max-w-4xl max-h-[95vh] bg-[#12131c] border border-white/15 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0 bg-[#0d0e15]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#e6ff55]/15 border border-[#e6ff55]/40 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4 text-[#e6ff55]" />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[#e6ff55] font-bold block leading-none">
                Estúdio de Pintura Oficial · {driverName}
              </span>
              <h3 className="text-base sm:text-xl font-display font-black italic uppercase text-white truncate mt-0.5">
                PERSONALIZAÇÃO DO CAPACETE
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de personalização do capacete"
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Studio Body */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            {/* LEFT COLUMN: Live Helmet Showcase Stage + Presets */}
            <div className="lg:col-span-5 flex flex-col gap-3.5">
              <div className="relative bg-[#07080e] border border-white/10 rounded-2xl p-5 flex flex-col items-center justify-center overflow-hidden min-h-[240px]">
                {/* Ambient color glow */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-30"
                  style={{
                    background: `radial-gradient(circle at 50% 48%, ${draft.primaryColor}88 0%, ${draft.secondaryColor}33 45%, transparent 72%)`,
                  }}
                />
                <motion.div
                  key={`${draft.pattern}-${draft.primaryColor}-${draft.secondaryColor}-${draft.accentColor}-${draft.visorColor}`}
                  initial={{ scale: 0.94, opacity: 0.8 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.18 }}
                  className="relative z-10"
                >
                  <HelmetVector
                    primaryColor={draft.primaryColor}
                    secondaryColor={draft.secondaryColor}
                    accentColor={draft.accentColor}
                    visorColor={draft.visorColor}
                    pattern={draft.pattern}
                    className="w-44 h-44 sm:w-52 sm:h-52 drop-shadow-[0_14px_28px_rgba(0,0,0,0.75)]"
                  />
                </motion.div>

                <div className="relative z-10 w-full flex items-center justify-between gap-2 pt-2 border-t border-white/10 mt-2">
                  <div className="text-left min-w-0">
                    <span className="text-[9px] font-mono uppercase text-[#8e8e9c] block">
                      Padrão · {activePatternMeta.groupLabel}
                    </span>
                    <span className="text-xs font-display font-black italic uppercase text-white truncate block">
                      {activePatternMeta.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRandomize}
                    className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-[11px] font-mono font-bold text-[#e6ff55] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Aleatório</span>
                  </button>
                </div>
              </div>

              {/* Curated Motorsport Presets */}
              <div className="bg-[#0b0c12] border border-white/10 rounded-2xl p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#9898aa]">
                  <Sparkles className="w-3.5 h-3.5 text-[#e6ff55]" />
                  <span>Pinturas Prontas (Inspiração)</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {HELMET_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setDraft({ ...preset.design })}
                      className="p-1.5 rounded-xl bg-[#141521] hover:bg-[#1d1e2f] border border-white/10 hover:border-[#e6ff55]/60 transition-all cursor-pointer flex flex-col items-center gap-1"
                    >
                      <HelmetVector
                        primaryColor={preset.design.primaryColor}
                        secondaryColor={preset.design.secondaryColor}
                        accentColor={preset.design.accentColor}
                        visorColor={preset.design.visorColor}
                        pattern={preset.design.pattern}
                        className="w-9 h-9"
                      />
                      <span className="text-[9px] font-mono font-bold text-slate-200 truncate w-full text-center">
                        {preset.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Pattern Selector + Color & Visor Controls */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* 1. Paint Patterns Gallery */}
              <div className="bg-[#0b0c12] border border-white/10 rounded-2xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#e6ff55] block">
                      1. Padrão de Pintura
                    </span>
                    <span className="text-[11px] font-mono text-[#8e8e9c]">
                      Escolha entre listras clássicas ou formas geométricas
                    </span>
                  </div>
                  <div className="flex items-center gap-1 bg-[#141521] p-1 rounded-xl border border-white/10">
                    {(
                      [
                        { id: 'all', label: 'Todos (8)' },
                        { id: 'listras', label: 'Listras' },
                        { id: 'geometrico', label: 'Geométrico' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPatternFilter(tab.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold uppercase transition-colors cursor-pointer whitespace-nowrap ${
                          patternFilter === tab.id
                            ? 'bg-[#e6ff55] text-black'
                            : 'text-[#9898aa] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {filteredPatterns.map((opt) => {
                    const isSelected = draft.pattern === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, pattern: opt.id }))}
                        className={`p-2 rounded-xl border transition-all cursor-pointer flex flex-col items-center gap-1 ${
                          isSelected
                            ? 'bg-[#1c1d2c] border-[#e6ff55] ring-2 ring-[#e6ff55]/30 text-white'
                            : 'bg-[#12131c] border-white/10 hover:border-white/30 text-[#9898aa] hover:text-white'
                        }`}
                      >
                        <HelmetVector
                          primaryColor={draft.primaryColor}
                          secondaryColor={draft.secondaryColor}
                          accentColor={draft.accentColor}
                          visorColor={draft.visorColor}
                          pattern={opt.id}
                          className="w-12 h-12 object-contain"
                        />
                        <span
                          className={`text-[10px] font-mono font-bold uppercase truncate w-full text-center ${
                            isSelected ? 'text-[#e6ff55]' : ''
                          }`}
                        >
                          {opt.label}
                        </span>
                        <span className="text-[8px] font-mono uppercase text-[#78788a]">
                          {opt.groupLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Colors & Visor Studio */}
              <div className="bg-[#0b0c12] border border-white/10 rounded-2xl p-3.5 space-y-3">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#e6ff55] block">
                  2. Cores da Pintura & Viseira
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { key: 'primaryColor', label: 'Cor Principal' },
                      { key: 'secondaryColor', label: 'Cor Secundária' },
                      { key: 'accentColor', label: 'Cor de Detalhe' },
                    ] as const
                  ).map(({ key, label }) => (
                    <div
                      key={key}
                      className="bg-[#12131c] border border-white/10 rounded-xl p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase text-white">
                          {label}
                        </span>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <span className="text-[9px] font-mono text-[#8e8e9c] uppercase">
                            {draft[key]}
                          </span>
                          <input
                            type="color"
                            value={draft[key]}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            className="w-6 h-6 bg-transparent cursor-pointer rounded border border-white/20"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {HELMET_QUICK_SWATCHES.map((hex) => {
                          const isCurrent = draft[key].toLowerCase() === hex.toLowerCase();
                          return (
                            <button
                              key={`${key}-${hex}`}
                              type="button"
                              onClick={() => setDraft((prev) => ({ ...prev, [key]: hex }))}
                              aria-label={`${label} ${hex}`}
                              className={`h-5 rounded-md border transition-transform cursor-pointer ${
                                isCurrent
                                  ? 'border-white scale-110 ring-1 ring-[#e6ff55]'
                                  : 'border-white/15 hover:scale-105'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Visor Iridium Tint Selector */}
                <div className="bg-[#12131c] border border-white/10 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase text-white">
                    Reflexo da Viseira
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {HELMET_VISOR_OPTIONS.map((v) => {
                      const isSelected =
                        draft.visorColor.toLowerCase() === v.color.toLowerCase();
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, visorColor: v.color }))
                          }
                          className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-white/10 border-[#e6ff55] text-white'
                              : 'bg-[#090a10] border-white/10 text-[#9898aa] hover:text-white'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: v.color }}
                          />
                          <span>{v.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-4 sm:px-6 py-3 border-t border-white/10 bg-[#0d0e15] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono font-bold text-slate-200 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-[#e6ff55]/20"
          >
            <Check className="w-4 h-4" />
            <span>Aplicar Pintura do Capacete</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
