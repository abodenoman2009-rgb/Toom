import React from 'react';
import {
  Activity,
  Brain,
  History,
  Home,
  Laptop,
  LogOut,
  MessageSquare,
  Mic,
  Plus,
  Settings,
  UserCheck,
  X,
} from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type { AppLanguage, AppRouteView, AuthUserDTO, ConversationDTO } from '../lib/types';

interface SidebarProps {
  t: Translations;
  lang: AppLanguage;
  open: boolean;
  onClose: () => void;
  activeView: AppRouteView;
  onSelectView: (view: AppRouteView) => void;
  conversations: ConversationDTO[];
  activeConversationId: string;
  onSelectConversation: (convId: string) => void;
  onNewConversation: (targetView?: 'text-chat' | 'voice-chat') => void;
  user: AuthUserDTO;
  preferredName?: string;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  t,
  lang,
  open,
  onClose,
  activeView,
  onSelectView,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  user,
  preferredName,
  onLogout,
}) => {
  const navItems: Array<{ id: AppRouteView; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: t.navHome, icon: <Home className="w-4 h-4" /> },
    { id: 'text-chat', label: t.navTextChat, icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'voice-chat', label: t.navVoiceChat, icon: <Mic className="w-4 h-4" /> },
    { id: 'history', label: t.navHistory, icon: <History className="w-4 h-4" /> },
    { id: 'memory', label: t.navMemory, icon: <Brain className="w-4 h-4" /> },
    { id: 'settings', label: t.navSettings, icon: <Settings className="w-4 h-4" /> },
    { id: 'account', label: t.navAccount, icon: <UserCheck className="w-4 h-4" /> },
    { id: 'devices', label: t.navDevices, icon: <Laptop className="w-4 h-4" /> },
    { id: 'usage-health', label: t.navHealth, icon: <Activity className="w-4 h-4" /> },
  ];

  const handleNav = (view: AppRouteView) => {
    onSelectView(view);
    onClose();
  };

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        aria-label={lang === 'ar' ? 'القائمة الجانبية' : 'Sidebar Navigation'}
        className={`fixed inset-y-0 ${
          lang === 'ar' ? 'right-0' : 'left-0'
        } z-50 w-72 bg-white dark:bg-[#0B0F18] border-e border-slate-200 dark:border-white/[0.08] ${
          open ? 'flex' : 'hidden'
        } lg:static lg:flex flex-col`}
      >
        <div className="h-14 px-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="text-base font-bold text-slate-900 dark:text-white tracking-tight whitespace-nowrap"
          >
            {t.brandName}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onNewConversation('voice-chat');
              onClose();
            }}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-sky-950/30 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.newConversationBtn}</span>
          </button>
        </div>

        <nav className="px-3 space-y-0.5 shrink-0">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full min-h-[40px] px-3 rounded-xl text-sm flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold border border-sky-200/60 dark:border-sky-400/25'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-4 px-3 flex-1 overflow-y-auto border-t border-slate-200 dark:border-slate-800/80 pt-3">
          <p className="px-2 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.navHistory}
          </p>
          <div className="space-y-1">
            {conversations.slice(0, 8).map((c) => {
              const selected =
                c.id === activeConversationId &&
                (activeView === 'text-chat' || activeView === 'voice-chat');
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelectConversation(c.id);
                    onClose();
                  }}
                  className={`w-full min-h-[40px] px-2.5 py-2 rounded-lg text-start text-xs transition-colors flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span dir="auto" className="truncate">{c.title}</span>
                  <span className="text-[11px] text-slate-400 shrink-0 font-mono-num">
                    {c.messageCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {preferredName || user.email.split('@')[0]}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label={t.signOutBtn}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </>
  );
};
