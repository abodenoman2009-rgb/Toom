import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import type { CompanionState } from '../lib/types';

interface CompanionOrbProps {
  state: CompanionState;
  audioLevel: number;
  stateLabel: string;
  compact?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  muted?: boolean;
  ariaLabel?: string;
}

const SIDE_BAR_WEIGHTS = [0.35, 0.72, 0.52, 0.95, 0.65, 0.42, 0.78, 0.48, 0.3];

export const AcousticWaveform: React.FC<{
  active: boolean;
  audioLevel: number;
  barCount?: number;
}> = ({ active, audioLevel, barCount = 9 }) => {
  const clamped = Math.min(1, Math.max(0, audioLevel));
  return (
    <div className="flex items-center gap-[3px] h-7" aria-hidden="true">
      {Array.from({ length: barCount }).map((_, idx) => {
        const w = SIDE_BAR_WEIGHTS[idx % SIDE_BAR_WEIGHTS.length];
        const heightPx = active
          ? Math.max(5, Math.min(26, Math.round(7 + (0.35 + clamped * 0.65) * 19 * w)))
          : Math.round(4 + w * 7);
        return (
          <span
            key={idx}
            className={`w-[2.5px] rounded-full transition-all duration-150 ${
              active
                ? 'bg-gradient-to-t from-sky-500/75 via-sky-300 to-white/95 animate-wave-bar'
                : 'bg-sky-400/35'
            }`}
            style={{
              height: `${heightPx}px`,
              animationDelay: `${idx * 90}ms`,
            }}
          />
        );
      })}
    </div>
  );
};

export const CompanionOrb: React.FC<CompanionOrbProps> = ({
  state,
  audioLevel,
  stateLabel,
  compact = false,
  onPress,
  disabled = false,
  muted = false,
  ariaLabel,
}) => {
  const clamped = Math.min(1, Math.max(0, audioLevel));
  const isActive = state === 'speaking' || state === 'listening';

  if (compact) {
    return (
      <div
        className="flex flex-row items-center gap-3"
        data-testid="companion-orb"
        data-state={state}
      >
        <div
          className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all ${
            state === 'error'
              ? 'bg-rose-500/20 border-rose-400/40 text-rose-300'
              : isActive
              ? 'bg-[radial-gradient(circle_at_35%_30%,#6EC2FF,#2274F5_70%,#1555CC)] border-sky-300/60 text-white shadow-[0_0_18px_rgba(47,136,255,0.45)]'
              : 'bg-white/[0.08] border-white/[0.15] text-sky-300'
          }`}
        >
          <Mic className="w-4 h-4" />
        </div>
        <p className="text-xs font-medium text-slate-700 dark:text-slate-200 tracking-tight">
          {stateLabel}
        </p>
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-center gap-3 sm:gap-5"
      data-testid="companion-orb"
      data-state={state}
    >
      <AcousticWaveform active={isActive} audioLevel={audioLevel} barCount={7} />

      <button
        type="button"
        onClick={onPress}
        disabled={disabled}
        aria-label={ariaLabel || stateLabel}
        className={`relative w-[76px] h-[76px] rounded-full flex items-center justify-center transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 ${
          disabled ? 'opacity-55 cursor-not-allowed' : 'active:scale-95 cursor-pointer'
        }`}
      >
        {/* Outer soft sapphire halo */}
        <span
          aria-hidden="true"
          className={`absolute -inset-2 rounded-full transition-all duration-200 ${
            state === 'error'
              ? 'bg-rose-500/25 border border-rose-300/35'
              : isActive
              ? 'bg-sky-500/30 border border-sky-300/50 shadow-[0_0_34px_rgba(47,136,255,0.55)]'
              : 'bg-sky-500/15 border border-white/25 shadow-[0_0_24px_rgba(47,136,255,0.3)]'
          }`}
          style={{ transform: `scale(${1 + clamped * 0.1})` }}
        />

        {/* Core sapphire sphere matching the reference mic button */}
        <span
          className={`relative w-full h-full rounded-full flex items-center justify-center border border-white/40 transition-all ${
            state === 'error'
              ? 'bg-[radial-gradient(circle_at_35%_28%,#FB7185,#E11D48_70%,#9F1239)]'
              : 'bg-[radial-gradient(circle_at_35%_25%,#7FD0FF,#2B85FF_62%,#165CD4)]'
          }`}
        >
          {muted ? (
            <MicOff className="w-7 h-7 text-white drop-shadow" />
          ) : (
            <Mic className="w-7 h-7 text-white drop-shadow" />
          )}
        </span>
      </button>

      <AcousticWaveform active={isActive} audioLevel={audioLevel} barCount={7} />
    </div>
  );
};
