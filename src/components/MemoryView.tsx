import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import { sanitizeSensitiveMemory } from '../lib/rafiqLogic';
import type {
  AppLanguage,
  MemoryCategory,
  MemoryImportance,
  MemoryItemDTO,
} from '../lib/types';

interface MemoryViewProps {
  t: Translations;
  lang: AppLanguage;
  memories: MemoryItemDTO[];
  memoryEnabled: boolean;
  onToggleMemoryEnabled: (enabled: boolean) => void;
  onCreateMemory: (input: {
    category: MemoryCategory;
    content: string;
    keywords: string[];
    importance: MemoryImportance;
  }) => Promise<void>;
  onUpdateMemory: (
    id: string,
    patch: { category: MemoryCategory; content: string; importance: MemoryImportance },
  ) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
}

export const MemoryView: React.FC<MemoryViewProps> = ({
  t,
  lang,
  memories,
  memoryEnabled,
  onToggleMemoryEnabled,
  onCreateMemory,
  onUpdateMemory,
  onDeleteMemory,
}) => {
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('preference');
  const [importance, setImportance] = useState<MemoryImportance>('medium');
  const [consentChecked, setConsentChecked] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('preference');
  const [editImportance, setEditImportance] = useState<MemoryImportance>('medium');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return memories;
    return memories.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.keywords.some((k) => k.toLowerCase().includes(q)),
    );
  }, [memories, search]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!consentChecked) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى تأكيد الموافقة الصريحة على حفظ المعلومة.'
          : 'Explicit consent is required before saving.',
      );
      return;
    }
    const check = sanitizeSensitiveMemory(content);
    if (!check.safe) {
      setErrorMsg(check.reason || 'Unsafe memory content.');
      return;
    }
    try {
      await onCreateMemory({
        category,
        content: content.trim(),
        keywords: content
          .trim()
          .split(/\s+/)
          .filter((w) => w.length > 2)
          .slice(0, 6),
        importance,
      });
      setContent('');
      setAdding(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save memory.');
    }
  };

  const handleSaveEdit = async (id: string) => {
    setErrorMsg(null);
    const check = sanitizeSensitiveMemory(editContent);
    if (!check.safe) {
      setErrorMsg(check.reason || 'Unsafe memory content.');
      return;
    }
    try {
      await onUpdateMemory(id, {
        category: editCategory,
        content: editContent.trim(),
        importance: editImportance,
      });
      setEditingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update memory.');
    }
  };

  return (
    <main className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.navMemory}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {lang === 'ar'
                ? 'تحكم كامل في ذكرياتك طويلة المدى: عرض، تعديل، حذف، أو إيقاف الحفظ تماماً.'
                : 'Complete control over long-term personal memory: inspect, edit, delete, or pause completely.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-md shadow-sky-950/30"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إضافة ذاكرة جديدة' : 'Add Memory'}</span>
          </button>
        </div>

        <label className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl cursor-pointer">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {lang === 'ar'
              ? 'تفعيل استخدام الذاكرة الشخصية في المحادثات'
              : 'Enable personal memory context across chats'}
          </span>
          <input
            type="checkbox"
            checked={memoryEnabled}
            onChange={(e) => onToggleMemoryEnabled(e.target.checked)}
            className="w-5 h-5 rounded accent-sky-500"
          />
        </label>

        {!memoryEnabled && (
          <p className="text-xs text-amber-700 dark:text-amber-300">{t.memoryDisabledNote}</p>
        )}

        {errorMsg && (
          <div role="alert" className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-sm text-rose-700 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        {adding && (
          <form
            onSubmit={(e) => void handleAdd(e)}
            className="p-5 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl space-y-4"
          >
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'مثال: أفضّل الردود الهادئة والمختصرة بدون مقدمات طويلة...'
                  : 'Example: I prefer calm, concise technical explanations...'
              }
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm text-slate-900 dark:text-slate-100"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                aria-label="Category"
                className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              >
                <option value="preference">{lang === 'ar' ? 'تفضيل شخصي' : 'Preference'}</option>
                <option value="goal">{lang === 'ar' ? 'هدف' : 'Goal'}</option>
                <option value="project">{lang === 'ar' ? 'مشروع' : 'Project'}</option>
                <option value="fact">{lang === 'ar' ? 'معلومة' : 'Fact'}</option>
                <option value="style">{lang === 'ar' ? 'أسلوب' : 'Style'}</option>
              </select>
              <select
                value={importance}
                onChange={(e) => setImportance(e.target.value as MemoryImportance)}
                aria-label="Importance"
                className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              >
                <option value="high">{lang === 'ar' ? 'أهمية عالية' : 'High'}</option>
                <option value="medium">{lang === 'ar' ? 'أهمية متوسطة' : 'Medium'}</option>
                <option value="low">{lang === 'ar' ? 'أهمية منخفضة' : 'Low'}</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="accent-sky-500"
              />
              <span>
                {lang === 'ar'
                  ? 'أوافق على حفظ هذه المعلومة في ذاكرتي الشخصية (يُمنع حفظ كلمات المرور أو المفاتيح السرية).'
                  : 'I consent to storing this in my personal memory (passwords and keys are blocked).'}
              </span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-semibold"
              >
                {t.saveBtn}
              </button>
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-white/[0.14] text-xs font-medium"
              >
                {t.cancelBtn}
              </button>
            </div>
          </form>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'ابحث في الذاكرة...' : 'Search memories...'}
            className="w-full min-h-[44px] ps-10 pe-4 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-white/[0.05] text-sm"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl text-center text-sm text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'لا توجد ذكريات محفوظة بعد.' : 'No memories saved yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-white/[0.08] rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
            {filtered.map((mem) => (
              <div key={mem.id} className="p-4 sm:p-5 space-y-3">
                {editingId === mem.id ? (
                  <div className="space-y-3">
                    <textarea
                      rows={2}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as MemoryCategory)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-xs"
                      >
                        <option value="preference">{lang === 'ar' ? 'تفضيل شخصي' : 'Preference'}</option>
                        <option value="goal">{lang === 'ar' ? 'هدف' : 'Goal'}</option>
                        <option value="project">{lang === 'ar' ? 'مشروع' : 'Project'}</option>
                        <option value="fact">{lang === 'ar' ? 'معلومة' : 'Fact'}</option>
                        <option value="style">{lang === 'ar' ? 'أسلوب' : 'Style'}</option>
                      </select>
                      <select
                        value={editImportance}
                        onChange={(e) => setEditImportance(e.target.value as MemoryImportance)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-xs"
                      >
                        <option value="high">{lang === 'ar' ? 'أهمية عالية' : 'High'}</option>
                        <option value="medium">{lang === 'ar' ? 'أهمية متوسطة' : 'Medium'}</option>
                        <option value="low">{lang === 'ar' ? 'أهمية منخفضة' : 'Low'}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(mem.id)}
                        className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-medium"
                      >
                        {t.saveBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] text-xs"
                      >
                        {t.cancelBtn}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p dir="auto" className="text-sm text-slate-900 dark:text-slate-100">{mem.content}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'ar'
                          ? ({ preference: 'تفضيل شخصي', goal: 'هدف', project: 'مشروع', fact: 'معلومة', style: 'أسلوب' }[mem.category] ?? mem.category)
                          : mem.category}{' '}
                        ·{' '}
                        {lang === 'ar'
                          ? ({ high: 'أهمية عالية', medium: 'أهمية متوسطة', low: 'أهمية منخفضة' }[mem.importance] ?? mem.importance)
                          : mem.importance}{' '}
                        ·{' '}
                        {new Date(mem.updatedAtMs).toLocaleDateString(
                          lang === 'ar' ? 'ar-SA' : 'en-US',
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(mem.id);
                          setEditContent(mem.content);
                          setEditCategory(mem.category);
                          setEditImportance(mem.importance);
                        }}
                        aria-label={`${t.editBtn} ${mem.content}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-sky-500 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteMemory(mem.id)}
                        aria-label={`${t.deleteBtn} ${mem.content}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
