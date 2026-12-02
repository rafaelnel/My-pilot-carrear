import React, { useState } from 'react';
import {
  Mail,
  HardDrive,
  ChevronRight,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  LogOut,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type { Driver } from '../types';
import { CategoryCarVector } from './MotorsportVectors';

interface PreLaunchScreenProps {
  currentUser: FirebaseUser | null;
  localSlots: (Driver | null)[];
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  onPlayWithGoogle: () => Promise<{
    ok?: boolean;
    errorCode?: string;
    errorMessage?: string;
    unauthorizedDomain?: string;
    projectId?: string;
  } | void>;
  onPlayWithEmail: (
    mode: 'login' | 'register',
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onResetEmailPassword?: (email: string) => Promise<{ ok: boolean; message: string }>;
  onPlayLocally: (customLocalEmailProfile?: { name: string; email: string }) => void;
  onContinueLoggedIn: () => void;
  onSignOut: () => Promise<void>;
}

export const PreLaunchScreen: React.FC<PreLaunchScreenProps> = ({
  currentUser,
  localSlots,
  cloudSyncStatus,
  onPlayWithGoogle,
  onPlayWithEmail,
  onResetEmailPassword,
  onPlayLocally,
  onContinueLoggedIn,
  onSignOut,
}) => {
  const [selectedPanel, setSelectedPanel] = useState<'cards' | 'email_form'>('cards');
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [isLoadingEmail, setIsLoadingEmail] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'error' | 'success' | 'info';
    text: string;
    allowLocalFallback?: boolean;
    unauthorizedDomain?: string;
    projectId?: string;
  } | null>(null);

  const activeLocalDriversCount = localSlots.filter((s) => s !== null).length;

  const handleGoogleClick = async () => {
    setFeedbackMessage(null);
    setIsLoadingGoogle(true);
    try {
      const res = await onPlayWithGoogle();
      if (res && res.ok === false && res.errorMessage) {
        setFeedbackMessage({
          type: 'error',
          text: res.errorMessage,
          allowLocalFallback: true,
          unauthorizedDomain: res.unauthorizedDomain,
          projectId: res.projectId,
        });
      }
    } catch {
      setFeedbackMessage({
        type: 'error',
        text: 'Não foi possível conectar com o Google.',
        allowLocalFallback: true,
      });
    } finally {
      setIsLoadingGoogle(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMessage(null);

    const trimmedEmail = emailInput.trim();
    const trimmedName = displayNameInput.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setFeedbackMessage({
        type: 'error',
        text: 'Informe um e-mail válido.',
      });
      return;
    }

    if (passwordInput.length < 6) {
      setFeedbackMessage({
        type: 'error',
        text: 'A senha precisa ter pelo menos 6 caracteres.',
      });
      return;
    }

    if (emailMode === 'register' && trimmedName.length < 2) {
      setFeedbackMessage({
        type: 'error',
        text: 'Informe seu nome.',
      });
      return;
    }

    setIsLoadingEmail(true);
    try {
      const result = await onPlayWithEmail(
        emailMode,
        trimmedEmail,
        passwordInput,
        trimmedName || trimmedEmail.split('@')[0]
      );

      if (!result.ok) {
        const isProviderDisabled =
          result.errorMessage?.includes('operation-not-allowed') ||
          result.errorMessage?.includes('desativado no Console');

        setFeedbackMessage({
          type: 'error',
          text: result.errorMessage || 'Falha ao autenticar com e-mail.',
          allowLocalFallback: isProviderDisabled,
        });
      }
    } finally {
      setIsLoadingEmail(false);
    }
  };

  const handlePasswordReset = async () => {
    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setFeedbackMessage({
        type: 'error',
        text: 'Digite seu e-mail acima para recuperar a senha.',
      });
      return;
    }
    if (!onResetEmailPassword) return;

    setIsLoadingEmail(true);
    try {
      const res = await onResetEmailPassword(trimmedEmail);
      setFeedbackMessage({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
    } finally {
      setIsLoadingEmail(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0c0d12] text-[#f4f2ed] font-sans flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 0%, rgba(225, 6, 0, 0.28), transparent 55%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md flex flex-col gap-6">
        {/* Compact Brand Header */}
        <div className="text-center flex flex-col items-center">
          <div className="w-52 sm:w-60 mb-2">
            <CategoryCarVector
              category="f1"
              teamColor="#e10600"
              secondaryColor="#e6ff55"
              className="w-full h-16 drop-shadow-[0_10px_20px_rgba(225,6,0,0.35)]"
            />
          </div>

          <h1 className="text-3xl sm:text-4xl font-black italic tracking-tighter uppercase text-white leading-none">
            APEX <span className="text-[#e10600]">RACING</span>
          </h1>
          <p className="text-sm font-black italic uppercase tracking-wider text-[#e6ff55] mt-1">
            Carreira de Piloto
          </p>
          <p className="text-xs font-mono uppercase tracking-widest text-zinc-400 mt-1">
            Kart · F3 · F2 · Fórmula 1
          </p>
        </div>

        {/* Logged-in quick bar */}
        {currentUser && selectedPanel === 'cards' && (
          <div className="bg-[#151822] border border-emerald-500/30 rounded-xl p-4 flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3 min-w-0">
              {currentUser.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full border border-emerald-400/50 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 font-black text-sm shrink-0">
                  {(currentUser.displayName || currentUser.email || 'P')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {currentUser.displayName || currentUser.email}
                </p>
                <p className="text-[11px] text-emerald-400 font-mono">
                  {cloudSyncStatus === 'syncing' ? 'Sincronizando...' : 'Nuvem conectada'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={onContinueLoggedIn}
                className="px-4 py-2 rounded-lg bg-[#e6ff55] hover:bg-[#d8f342] text-black font-black uppercase tracking-wider text-xs flex items-center gap-1 transition-all cursor-pointer"
              >
                Jogar
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={onSignOut}
                title="Sair da conta"
                className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Feedback Alert */}
        {feedbackMessage && (
          <div
            className={`rounded-xl border p-3.5 flex flex-col gap-2.5 text-xs ${
              feedbackMessage.type === 'error'
                ? 'bg-red-950/60 border-red-500/40 text-red-200'
                : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="flex items-start gap-2">
              {feedbackMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{feedbackMessage.text}</span>
            </div>

            {feedbackMessage.unauthorizedDomain && (
              <div className="bg-black/40 border border-white/10 rounded-lg p-3 flex flex-col gap-2 text-[11px] text-zinc-300">
                <p className="font-bold text-amber-300">
                  Como ativar o Login Google no GitHub Pages (leva 30s):
                </p>
                <ol className="list-decimal list-inside space-y-1 text-zinc-300">
                  <li>
                    Copie o domínio:{' '}
                    <code className="px-1.5 py-0.5 rounded bg-zinc-900 text-emerald-300 font-mono">
                      {feedbackMessage.unauthorizedDomain}
                    </code>
                  </li>
                  <li>
                    No Console do Firebase (aba <b>Authentication &gt; Settings &gt; Domínios autorizados</b>), clique em <b>Adicionar domínio</b> e cole-o.
                  </li>
                </ol>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.clipboard && feedbackMessage.unauthorizedDomain) {
                        navigator.clipboard.writeText(feedbackMessage.unauthorizedDomain);
                        setCopiedDomain(true);
                        setTimeout(() => setCopiedDomain(false), 2500);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold uppercase tracking-wider text-[10px] transition-colors cursor-pointer"
                  >
                    {copiedDomain ? '✓ Domínio Copiado!' : `Copiar ${feedbackMessage.unauthorizedDomain}`}
                  </button>
                  {feedbackMessage.projectId && (
                    <a
                      href={`https://console.firebase.google.com/project/${feedbackMessage.projectId}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black uppercase tracking-wider text-[10px] transition-colors"
                    >
                      Abrir Firebase Console ↗
                    </a>
                  )}
                </div>
              </div>
            )}

            {feedbackMessage.allowLocalFallback && (
              <button
                type="button"
                onClick={() =>
                  onPlayLocally(
                    emailInput.trim()
                      ? {
                          name: displayNameInput.trim() || emailInput.split('@')[0] || 'Piloto',
                          email: emailInput.trim(),
                        }
                      : undefined
                  )
                }
                className="self-start px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black uppercase tracking-wider text-[11px] transition-colors cursor-pointer"
              >
                Jogar no Modo Local agora
              </button>
            )}
          </div>
        )}

        {/* Main Selection or Email Form */}
        {selectedPanel === 'cards' ? (
          <div className="bg-[#151822]/95 border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-2xl">
            <p className="text-xs font-mono uppercase tracking-wider text-zinc-400 text-center mb-1">
              Como deseja jogar?
            </p>

            {/* Option 1: Google */}
            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={isLoadingGoogle}
              className="w-full p-3.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 flex items-center justify-between gap-3 transition-all shadow-md cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-100 flex items-center justify-center shrink-0">
                  {isLoadingGoogle ? (
                    <Loader2 className="w-4 h-4 animate-spin text-zinc-800" />
                  ) : (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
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
                  )}
                </div>
                <div className="text-left">
                  <div className="font-black text-sm uppercase tracking-wide">
                    Entrar com Google
                  </div>
                  <div className="text-[11px] text-zinc-600 font-medium">
                    Salva na nuvem automaticamente
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
            </button>

            {/* Option 2: Email */}
            <button
              type="button"
              onClick={() => {
                setFeedbackMessage(null);
                setSelectedPanel('email_form');
              }}
              className="w-full p-3.5 rounded-xl bg-[#1d2230] hover:bg-[#252b3d] border border-white/10 text-white flex items-center justify-between gap-3 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4 text-sky-400" />
                </div>
                <div className="text-left">
                  <div className="font-black text-sm uppercase tracking-wide">
                    Entrar com E-mail
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Login ou criar conta com senha
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>

            {/* Option 3: Local */}
            <button
              type="button"
              onClick={() => onPlayLocally()}
              className="w-full p-3.5 rounded-xl bg-[#1d2230]/60 hover:bg-[#252b3d] border border-white/10 text-white flex items-center justify-between gap-3 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <HardDrive className="w-4 h-4 text-amber-300" />
                </div>
                <div className="text-left">
                  <div className="font-black text-sm uppercase tracking-wide">
                    Jogar Localmente
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Offline · {activeLocalDriversCount}/4 slots salvos
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>
          </div>
        ) : (
          /* Compact Email Form */
          <div className="bg-[#151822]/95 border border-white/10 rounded-2xl p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setFeedbackMessage(null);
                  setSelectedPanel('cards');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar
              </button>

              <div className="flex bg-[#0c0d12] p-0.5 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('login');
                    setFeedbackMessage(null);
                  }}
                  className={`px-3 py-1 rounded-md text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    emailMode === 'login'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('register');
                    setFeedbackMessage(null);
                  }}
                  className={`px-3 py-1 rounded-md text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    emailMode === 'register'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Criar Conta
                </button>
              </div>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {emailMode === 'register' && (
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    placeholder="Nome do piloto"
                    className="w-full bg-[#0c0d12] border border-white/15 focus:border-sky-400 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
                  />
                </div>
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="E-mail"
                  className="w-full bg-[#0c0d12] border border-white/15 focus:border-sky-400 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Senha (mín. 6 caracteres)"
                  className="w-full bg-[#0c0d12] border border-white/15 focus:border-sky-400 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {emailMode === 'login' && onResetEmailPassword && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-[11px] font-mono text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    Esqueci a senha
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoadingEmail}
                className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isLoadingEmail ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Conectando...
                  </>
                ) : (
                  <>
                    {emailMode === 'login' ? 'Entrar' : 'Criar Conta'}
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
