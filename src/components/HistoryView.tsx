import React, { useMemo, useState } from 'react';
import { MessageSquare, Mic, Search, Trash2 } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type { AppLanguage, ConversationDTO } from '../lib/types';

interface HistoryViewProps {
  t: Translations;
  lang: AppLanguage;
  conversations: ConversationDTO[];
  onOpenConversation: (convId: string, mode: 'text-chat' | 'voice-chat') => void;
  onDeleteConversation: (convId: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  t,
  lang,
  conversations,
  onOpenConversation,
  onDeleteConversation,
}) => {
  const [query, setQuery] = useState('');
  const [modalityFilter, setModalityFilter] = useState<'all' | 'text' | 'voice'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((c) => {
      if (modalityFilter !== 'all' && c.lastModality !== modalityFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
      );
    });
  }, [conversations, modalityFilter, query]);

  return (
    <main className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.navHistory}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'ar'
              ? 'تصفح جميع محادثاتك السابقة أو تابع أي محادثة بالكتابة أو بالصوت.'
              : 'Browse your saved conversations and resume any thread by text or voice.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث في المحادثات...' : 'Search conversations...'}
              className="w-full min-h-[44px] ps-10 pe-4 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-white/[0.05] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] border border-transparent dark:border-white/[0.1] shrink-0">
            {(['all', 'text', 'voice'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModalityFilter(m)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  modalityFilter === m
                    ? 'bg-white dark:bg-sky-500/20 text-slate-900 dark:text-sky-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m === 'all'
                  ? lang === 'ar' ? 'الكل' : 'All'
                  : m === 'text'
                  ? lang === 'ar' ? 'كتابة' : 'Text'
                  : lang === 'ar' ? 'صوت' : 'Voice'}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl text-center text-sm text-slate-500 dark:text-slate-400">
            {t.historyEmpty}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-white/[0.08] rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
            {filtered.map((conv) => (
              <div
                key={conv.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <h2 dir="auto" className="text-base font-semibold text-slate-900 dark:text-white truncate">
                    {conv.title}
                  </h2>
                  <p dir="auto" className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {conv.lastMessagePreview || '—'}
                  </p>
                  <p className="text-xs text-slate-400 font-mono-num">
                    {conv.lastModality === 'voice'
                      ? lang === 'ar' ? 'صوت' : 'Voice'
                      : lang === 'ar' ? 'نص' : 'Text'}{' '}
                    · {conv.messageCount} {lang === 'ar' ? 'رسائل' : 'messages'} ·{' '}
                    {new Date(conv.updatedAtMs).toLocaleDateString(
                      lang === 'ar' ? 'ar-SA' : 'en-US',
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenConversation(conv.id, 'text-chat')}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'متابعة كتابياً' : 'Open Text'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenConversation(conv.id, 'voice-chat')}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Mic className="w-3.5 h-3.5 text-sky-500" />
                    <span>{lang === 'ar' ? 'متابعة صوتياً' : 'Open Voice'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteConversation(conv.id)}
                    aria-label={`${t.deleteBtn} ${conv.title}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
