import React, { useState } from 'react';
import { User } from 'lucide-react';
import type { AppLanguage, CompanionState } from '../lib/types';

interface RafiqPortraitProps {
  state: CompanionState;
  audioLevel: number;
  lang: AppLanguage;
  variant?: 'stage' | 'showcase';
}

export const RAFIQ_PORTRAIT_SRC =
  '/assets/aistudio/45282285-0080-4fdb-959a-541a984c7c18_46045928.jpg';

export const RafiqPortrait: React.FC<RafiqPortraitProps> = ({
  state,
  audioLevel,
  lang,
  variant = 'stage',
}) => {
  const [imgError, setImgError] = useState(false);
  const clamped = Math.min(1, Math.max(0, audioLevel));
  const isActive = state === 'speaking' || state === 'listening';

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${
        variant === 'showcase'
          ? 'max-w-[420px] aspect-[5/4] mx-auto rounded-3xl border border-slate-200/70 dark:border-white/10 shadow-2xl shadow-black/40'
          : 'max-w-[440px] aspect-[5/4] mx-auto'
      }`}
    >
      {/* Warm ambient glow matching the interior lighting */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_78%_30%,rgba(217,155,67,0.16),transparent_55%),radial-gradient(circle_at_50%_42%,rgba(47,136,255,0.16),transparent_62%)] pointer-events-none"
      />

      {/* Subtle orbital halo ring behind companion portrait */}
      <div
        aria-hidden="true"
        className={`absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 w-[68%] aspect-square rounded-full border transition-all duration-300 pointer-events-none z-10 ${
          isActive
            ? 'border-sky-300/45 shadow-[0_0_40px_rgba(56,152,255,0.28)]'
            : 'border-white/20'
        }`}
        style={{
          transform: `translate(-50%, -50%) scale(${1 + clamped * 0.04})`,
        }}
      />

      {!imgError ? (
        <img
          src={RAFIQ_PORTRAIT_SRC}
          alt={
            lang === 'ar'
              ? 'صورة رفيق الذكي'
              : 'Rafiq AI personal companion portrait'
          }
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute left-1/2 -translate-x-1/2 w-[126%] max-w-none pointer-events-none"
          style={{ top: '-32%' }}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-slate-800 to-[#080B12]">
          <div className="w-24 h-24 rounded-full bg-white/10 border border-white/15 flex items-center justify-center">
            <User className="w-10 h-10 text-sky-300" />
          </div>
        </div>
      )}

      {/* Seamless horizontal & radial vignette into obsidian #080B12 */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-20 bg-gradient-to-r from-[#080B12] via-transparent via-18% to-[#080B12]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-20 bg-[radial-gradient(ellipse_at_50%_40%,transparent_48%,rgba(8,11,18,0.92)_92%,#080B12_100%)]"
      />
      {/* Bottom fade fully masks lower mockup region before the status headline */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[44%] pointer-events-none z-20 bg-gradient-to-t from-[#080B12] from-48% via-[#080B12]/90 via-72% to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-12 pointer-events-none z-20 bg-gradient-to-b from-[#080B12] via-[#080B12]/60 to-transparent"
      />
    </div>
  );
};
