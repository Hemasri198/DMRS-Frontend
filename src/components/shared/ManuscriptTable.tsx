import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { getStatusLabel, getStatusTone, getToneClasses } from '../../config/roles';
import { useDmrs } from '../../context/DmrsContext';
import { Manuscript } from '../../types/dmrs';

interface ManuscriptTableProps {
  title: string;
  subtitle?: string;
  manuscripts: Manuscript[];
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  actionLabel?: string;
}

export const ManuscriptTable: React.FC<ManuscriptTableProps> = ({
  title,
  subtitle,
  manuscripts,
  emptyTitle = 'No manuscripts in this queue',
  emptyDescription = 'Records matching this workflow stage or role filter will appear here automatically.',
  emptyActionLabel,
  onEmptyAction,
  actionLabel = 'Open Dossier',
}) => {
  const { openManuscript } = useDmrs();
  const [query, setQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'ALL' | 'English' | 'Hindi' | 'Bilingual'>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return manuscripts.filter((ms) => {
      const matchLang = langFilter === 'ALL' || ms.language === langFilter;
      if (!matchLang) return false;
      if (!q) return true;
      return (
        ms.referenceNumber.toLowerCase().includes(q) ||
        ms.title.toLowerCase().includes(q) ||
        ms.primaryAuthorName.toLowerCase().includes(q) ||
        ms.currentStage.toLowerCase().includes(q) ||
        getStatusLabel(ms.currentStatus).toLowerCase().includes(q)
      );
    });
  }, [manuscripts, query, langFilter]);

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header & Controls */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ID, title, author..."
              className="pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 w-52 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['ALL', 'English', 'Hindi'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLangFilter(lang)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  langFilter === lang
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ALL' ? 'All Languages' : lang}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table / Empty State */}
      {filtered.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-slate-900">{emptyTitle}</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{emptyDescription}</p>
          {emptyActionLabel && onEmptyAction && (
            <button
              type="button"
              onClick={onEmptyAction}
              className="mt-4 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors"
            >
              {emptyActionLabel}
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-semibold text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">Manuscript ID</th>
                <th className="py-2.5 px-4">Title & Metadata</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Submission Date</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Current Stage</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Current Status</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Pending With</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((ms) => {
                const statusTone = getStatusTone(ms.currentStatus);
                const statusColor = getToneClasses(statusTone);
                return (
                  <tr key={ms.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {ms.referenceNumber}
                    </td>
                    <td className="py-3 px-4 max-w-md">
                      <div className="font-medium text-slate-900 truncate">{ms.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        {ms.primaryAuthorName} · {ms.department} · {ms.language} · v
                        <span className="tabular-nums">{ms.currentVersion}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {ms.submissionDate}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {ms.currentStage}
                    </td>
                    <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${statusColor}`}>
                      {getStatusLabel(ms.currentStatus)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {ms.pendingWithLabel}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openManuscript(ms.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded-md transition-colors"
                      >
                        <span>{actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
