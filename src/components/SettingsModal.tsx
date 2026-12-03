import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Volume2, VolumeX, Monitor, Smartphone, FastForward, ShieldAlert, Bell, Check, X, Save, Home, Cloud, LogOut, RefreshCw, UserCheck } from 'lucide-react';
import { GameSettings } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import type { User } from '../firebase';

interface SettingsModalProps {
  isOpen: boolean;
  settings: GameSettings;
  onSave: (newSettings: GameSettings) => void;
  onClose: () => void;
  onReturnToSlots?: () => void;
  currentUser?: User | null;
  cloudSyncStatus?: 'idle' | 'syncing' | 'synced' | 'error';
  lastCloudSyncAt?: string | null;
  onGoogleSignIn?: () => void;
  onGoogleSignOut?: () => void;
  onForceCloudSync?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  onSave,
  onClose,
  onReturnToSlots,
  currentUser,
  cloudSyncStatus = 'idle',
  lastCloudSyncAt,
  onGoogleSignIn,
  onGoogleSignOut,
  onForceCloudSync,
}) => {
  const [tempSettings, setTempSettings] = useState<GameSettings>(settings);

  // Sync draft state whenever modal opens or active settings change
  useEffect(() => {
    if (isOpen) {
      setTempSettings(settings);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  // Apply settings changes and remain in current paddock/game
  const handleApplyAndStayInGame = () => {
    onSave(tempSettings);
    onClose();
  };

  // Save current game progress and exit to driver slots screen
  const handleSaveAndExit = () => {
    onSave(tempSettings);
    if (onReturnToSlots) {
      onReturnToSlots();
    } else {
      onClose();
    }
  };

  const handleExitWithoutSaving = () => {
    onClose();
  };

  const formattedSyncTime = lastCloudSyncAt
    ? new Date(lastCloudSyncAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/90 backdrop-blur-xl overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ type: 'spring', stiffness: 350, damping: 30 }}
            className="max-w-xl w-full max-h-[96vh] bg-[#14141c] border border-white/15 rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col justify-between gap-3.5 my-auto text-white relative overflow-hidden"
          >
            {/* Background Accent Glow */}
            <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-3/4 h-28 bg-gradient-to-b from-[#e6ff55]/20 via-[#e6ff55]/5 to-transparent blur-3xl pointer-events-none" />

            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 relative z-10 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#e6ff55] text-black shadow-lg shadow-[#e6ff55]/20">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[9px] font-mono font-bold text-[#e6ff55] tracking-widest uppercase block">
                    PAINEL DE PREFERÊNCIAS
                  </span>
                  <h3 className="text-lg sm:text-xl font-display font-black italic uppercase tracking-tight text-white leading-none">
                    CONFIGURAÇÕES
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={handleExitWithoutSaving}
                className="p-1.5 rounded-xl bg-[#070709] border border-white/10 text-[#8e8e9c] hover:text-white hover:border-white/20 transition-all cursor-pointer"
                title="Fechar (Sair)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Config Options Body */}
            <div className="space-y-2.5 relative z-10 flex-1 min-h-0 overflow-y-auto pr-0.5">
              {/* 0. Conta Google & Sincronização na Nuvem (Firebase Cloud Save) */}
              <div className="bg-[#070709] border border-[#38bdf8]/30 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Cloud className="w-4 h-4 text-[#38bdf8] shrink-0" />
                    <span className="text-xs font-display font-black italic uppercase text-white tracking-wide truncate">
                      Conta Google & Cloud Save (Firebase)
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase border shrink-0 ${
                      currentUser
                        ? cloudSyncStatus === 'syncing'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                        : 'bg-white/5 text-[#8e8e9c] border-white/10'
                    }`}
                  >
                    {currentUser
                      ? cloudSyncStatus === 'syncing'
                        ? 'Sincronizando...'
                        : formattedSyncTime
                        ? `Nuvem OK (${formattedSyncTime})`
                        : 'Sincronizado'
                      : 'Modo Offline'}
                  </span>
                </div>

                {currentUser ? (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 bg-[#14141c] border border-white/10 rounded-xl p-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {currentUser.photoURL ? (
                        <img
                          src={currentUser.photoURL}
                          alt={currentUser.displayName || 'Avatar'}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full border border-[#38bdf8]/50 shrink-0 object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#38bdf8]/20 border border-[#38bdf8]/40 text-[#38bdf8] flex items-center justify-center font-display font-black text-xs shrink-0">
                          <UserCheck className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-display font-black italic uppercase text-white truncate">
                          {currentUser.displayName || 'Piloto Conectado'}
                        </div>
                        <div className="text-[10px] font-mono text-[#8e8e9c] truncate">
                          {currentUser.email || 'Seus 4 slots e configurações estão salvos na nuvem'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end shrink-0">
                      {onForceCloudSync && (
                        <button
                          type="button"
                          onClick={onForceCloudSync}
                          disabled={cloudSyncStatus === 'syncing'}
                          className="px-2.5 py-1.5 rounded-xl bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 text-[#38bdf8] border border-[#38bdf8]/40 text-[10px] font-mono font-bold transition-all cursor-pointer flex items-center gap-1"
                          title="Sincronizar slots e configurações agora"
                        >
                          <RefreshCw className={`w-3 h-3 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                          <span>SINCRONIZAR</span>
                        </button>
                      )}
                      {onGoogleSignOut && (
                        <button
                          type="button"
                          onClick={onGoogleSignOut}
                          className="px-2.5 py-1.5 rounded-xl bg-[#191924] hover:bg-red-500/20 text-[#8e8e9c] hover:text-red-300 border border-white/10 hover:border-red-500/40 text-[10px] font-mono font-bold transition-all cursor-pointer flex items-center gap-1"
                          title="Desconectar conta Google e continuar offline"
                        >
                          <LogOut className="w-3 h-3" />
                          <span>SAIR</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 bg-[#14141c] border border-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] font-mono text-[#8e8e9c] leading-snug">
                      Você está jogando no modo local. Conecte sua conta Google para salvar e sincronizar seus <strong className="text-white">4 slots de carreira</strong> e <strong className="text-white">configurações</strong> na nuvem.
                    </p>
                    {onGoogleSignIn && (
                      <button
                        type="button"
                        onClick={onGoogleSignIn}
                        className="w-full sm:w-auto px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 font-display font-black italic uppercase text-[11px] tracking-wide transition-all cursor-pointer flex items-center justify-center gap-2 shrink-0 shadow-md"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                          />
                        </svg>
                        <span>ENTRAR COM GOOGLE</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              
              {/* 1. Áudio e Efeitos Sonoros */}
              <div className="bg-[#070709] border border-white/10 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {tempSettings.soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-[#e6ff55]" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-[#8e8e9c]" />
                    )}
                    <span className="text-xs font-display font-black italic uppercase text-white tracking-wide">
                      Efeitos Sonoros & Áudio
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTempSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                    }
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold transition-all cursor-pointer border ${
                      tempSettings.soundEnabled
                        ? 'bg-[#e6ff55]/20 border-[#e6ff55] text-[#e6ff55]'
                        : 'bg-[#191924] border-white/10 text-[#8e8e9c]'
                    }`}
                  >
                    {tempSettings.soundEnabled ? 'ATIVADO' : 'DESATIVADO'}
                  </button>
                </div>

                {tempSettings.soundEnabled && (
                  <div className="space-y-1 pt-0.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#8e8e9c]">
                      <span>Volume dos Motores e SFX</span>
                      <span className="font-bold text-[#e6ff55]">{tempSettings.soundVolume}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={tempSettings.soundVolume}
                      onChange={(e) =>
                        setTempSettings((prev) => ({
                          ...prev,
                          soundVolume: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#e6ff55] cursor-pointer bg-[#191924] rounded-lg h-1.5"
                    />
                  </div>
                )}
              </div>

              {/* 2. Modo de Exibição de Tela */}
              <div className="bg-[#070709] border border-white/10 rounded-2xl p-3 space-y-2">
                <span className="text-xs font-display font-black italic uppercase text-white tracking-wide block">
                  Modo de Layout da Interface
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setTempSettings((prev) => ({ ...prev, isWidescreenMode: true }))
                    }
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      tempSettings.isWidescreenMode
                        ? 'bg-[#1e1e2c] border-[#e6ff55] text-white ring-1 ring-[#e6ff55]/30'
                        : 'bg-[#191924] border-white/5 text-[#8e8e9c] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Monitor className="w-3.5 h-3.5 text-[#e6ff55]" />
                      <span className="text-[11px] font-bold font-mono">Widescreen</span>
                    </div>
                    <span className="text-[9px] text-[#8e8e9c] leading-tight">
                      Grade expandida multi-colunas para telas grandes
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setTempSettings((prev) => ({ ...prev, isWidescreenMode: false }))
                    }
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      !tempSettings.isWidescreenMode
                        ? 'bg-[#1e1e2c] border-[#e6ff55] text-white ring-1 ring-[#e6ff55]/30'
                        : 'bg-[#191924] border-white/5 text-[#8e8e9c] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#38bdf8]" />
                      <span className="text-[11px] font-bold font-mono">Mobile / Vertical</span>
                    </div>
                    <span className="text-[9px] text-[#8e8e9c] leading-tight">
                      Coluna única otimizada para smartphones
                    </span>
                  </button>
                </div>
              </div>

              {/* 3. Simulação & Dificuldade */}
              <div className="bg-[#070709] border border-white/10 rounded-2xl p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <FastForward className="w-3.5 h-3.5 text-[#e6ff55]" />
                  <span className="text-xs font-display font-black italic uppercase text-white tracking-wide">
                    Simulação & Dificuldade dos Rivais
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[9px] font-mono text-[#8e8e9c] mb-1 font-bold">
                      Velocidade Padrão da Corrida
                    </label>
                    <select
                      value={tempSettings.simulationSpeed}
                      onChange={(e) =>
                        setTempSettings((prev) => ({
                          ...prev,
                          simulationSpeed: Number(e.target.value) as 1 | 2 | 3,
                        }))
                      }
                      className="w-full bg-[#191924] border border-white/10 rounded-xl px-2.5 py-1.5 text-white text-[11px] font-mono focus:outline-none focus:border-[#e6ff55]"
                    >
                      <option value={1}>1x Velocidade Normal (~15s/volta)</option>
                      <option value={2}>2x Velocidade Acelerada (~7.5s/volta)</option>
                      <option value={3}>3x Velocidade Ultra (~5s/volta)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono text-[#8e8e9c] mb-1 font-bold">
                      Ritmo dos Adversários IA
                    </label>
                    <select
                      value={tempSettings.aiDifficulty}
                      onChange={(e) =>
                        setTempSettings((prev) => ({
                          ...prev,
                          aiDifficulty: e.target.value as 'Normal' | 'Desafiador' | 'Hardcore',
                        }))
                      }
                      className="w-full bg-[#191924] border border-white/10 rounded-xl px-2.5 py-1.5 text-white text-[11px] font-mono focus:outline-none focus:border-[#e6ff55]"
                    >
                      <option value="Normal">Normal (Equilibrado)</option>
                      <option value="Desafiador">Desafiador (+2% Ritmo IA)</option>
                      <option value="Hardcore">Hardcore (+5% Ritmo IA)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 4. Notificações de Autosave */}
              <div className="bg-[#070709] border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="p-1.5 rounded-xl bg-[#191924] border border-white/5 text-[#e6ff55] shrink-0">
                    <Bell className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-display font-black italic uppercase text-white block truncate">
                      Alertas de Autosave no Início do Ano
                    </span>
                    <span className="text-[9px] font-mono text-[#8e8e9c] block truncate">
                      Avisar quando um backup automático for gerado
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setTempSettings((prev) => ({
                      ...prev,
                      autosaveNotifications: !prev.autosaveNotifications,
                    }))
                  }
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold transition-all cursor-pointer border shrink-0 ${
                    tempSettings.autosaveNotifications
                      ? 'bg-[#e6ff55]/20 border-[#e6ff55] text-[#e6ff55]'
                      : 'bg-[#191924] border-white/10 text-[#8e8e9c]'
                  }`}
                >
                  {tempSettings.autosaveNotifications ? 'SIM' : 'NÃO'}
                </button>
              </div>

              {/* 5. Instalação do Aplicativo no Celular (PWA) */}
              <PWAInstallButton variant="settings" />

            </div>

            {/* Modal Footer with "VOLTAR AO JOGO" and "SALVAR E SAIR" (Salva o jogo atual e sai para os slots) */}
            <div className="pt-2.5 border-t border-white/10 grid grid-cols-2 gap-2.5 relative z-10 shrink-0">
              <button
                type="button"
                onClick={handleApplyAndStayInGame}
                className="py-2.5 px-3 sm:px-4 rounded-2xl bg-[#191924] hover:bg-[#242434] text-white font-display font-black italic uppercase text-xs tracking-wider border border-white/10 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                title="Aplicar preferências e continuar no jogo"
              >
                <Check className="w-4 h-4 text-[#e6ff55] shrink-0" />
                <span>VOLTAR AO JOGO</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAndExit}
                className="py-2.5 px-3 sm:px-4 rounded-2xl bg-[#e6ff55] hover:brightness-110 text-black font-display font-black italic uppercase text-xs tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-[#e6ff55]/20"
                title="Salvar o jogo atual e sair para os slots de pilotos"
              >
                <Home className="w-4 h-4 fill-current shrink-0" />
                <span>SALVAR E SAIR</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
