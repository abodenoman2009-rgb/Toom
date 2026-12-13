import React from 'react';
import { Compass, LayoutGrid, MessageCircle } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type { AppRouteView } from '../lib/types';

interface MobileBottomNavProps {
  t: Translations;
  activeView: AppRouteView;
  moreOpen: boolean;
  onSelectChat: () => void;
  onSelectDiscover: () => void;
  onToggleMore: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  t,
  activeView,
  moreOpen,
  onSelectChat,
  onSelectDiscover,
  onToggleMore,
}) => {
  const isChatActive =
    !moreOpen && (activeView === 'voice-chat' || activeView === 'text-chat');
  const isDiscoverActive = !moreOpen && activeView === 'home';
  const isMoreActive =
    moreOpen ||
    (activeView !== 'voice-chat' &&
      activeView !== 'text-chat' &&
      activeView !== 'home');

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden shrink-0 px-3 pb-2 pt-1 bg-[#080B12]/90 dark:bg-[#080B12]/95"
    >
      <div className="grid grid-cols-3 h-[64px] rounded-[26px] border border-white/[0.14] bg-white/[0.06] backdrop-blur-xl shadow-lg shadow-black/40 overflow-hidden">
        <button
          type="button"
          onClick={onSelectChat}
          aria-current={isChatActive ? 'page' : undefined}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            isChatActive ? 'text-sky-300' : 'text-slate-300 hover:text-white'
          }`}
        >
          {isChatActive && (
            <span
              aria-hidden="true"
              className="absolute top-0 inset-x-8 h-[2.5px] rounded-full bg-gradient-to-r from-transparent via-sky-400 to-transparent shadow-[0_0_12px_rgba(56,189,248,0.85)]"
            />
          )}
          <MessageCircle
            className={`w-5 h-5 ${isChatActive ? 'fill-sky-400/20 text-sky-400' : ''}`}
          />
          <span>{t.tabChat}</span>
        </button>

        <button
          type="button"
          onClick={onSelectDiscover}
          aria-current={isDiscoverActive ? 'page' : undefined}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            isDiscoverActive ? 'text-sky-300' : 'text-slate-300 hover:text-white'
          }`}
        >
          {isDiscoverActive && (
            <span
              aria-hidden="true"
              className="absolute top-0 inset-x-8 h-[2.5px] rounded-full bg-gradient-to-r from-transparent via-sky-400 to-transparent shadow-[0_0_12px_rgba(56,189,248,0.85)]"
            />
          )}
          <Compass
            className={`w-5 h-5 ${isDiscoverActive ? 'text-sky-400' : ''}`}
          />
          <span>{t.tabDiscover}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMore}
          aria-expanded={moreOpen}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            isMoreActive ? 'text-sky-300' : 'text-slate-300 hover:text-white'
          }`}
        >
          {isMoreActive && (
            <span
              aria-hidden="true"
              className="absolute top-0 inset-x-8 h-[2.5px] rounded-full bg-gradient-to-r from-transparent via-sky-400 to-transparent shadow-[0_0_12px_rgba(56,189,248,0.85)]"
            />
          )}
          <LayoutGrid
            className={`w-5 h-5 ${isMoreActive ? 'text-sky-400' : ''}`}
          />
          <span>{t.tabMore}</span>
        </button>
      </div>
    </nav>
  );
};
