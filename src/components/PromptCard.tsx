import { Check, ChevronRight, Copy, Star } from 'lucide-react';
import {
  formatRelativeTimeId,
  type ProjectRecord,
  type PromptEntryRecord,
  type ViewMode,
} from '../lib/schema';

interface PromptCardProps {
  project: ProjectRecord;
  entries: PromptEntryRecord[];
  loadingEntries: boolean;
  collectionName: string | null;
  viewMode: ViewMode;
  copiedEntryId: string | null;
  onOpen: (project: ProjectRecord) => void;
  onCopyEntry: (project: ProjectRecord, entry: PromptEntryRecord) => void;
  onToggleFavorite: (project: ProjectRecord) => void;
}

export function PromptCard({
  project,
  entries,
  loadingEntries,
  collectionName,
  viewMode,
  copiedEntryId,
  onOpen,
  onCopyEntry,
  onToggleFavorite,
}: PromptCardProps) {
  const promptTotal = entries.length > 0 ? entries.length : project.promptCount;
  const metaParts: string[] = [project.category];
  if (project.targetModel) metaParts.push(project.targetModel);
  if (collectionName) metaParts.push(collectionName);
  metaParts.push(`${promptTotal} prompt`);
  if (project.usageCount > 0) metaParts.push(`${project.usageCount}x disalin`);
  metaParts.push(formatRelativeTimeId(project.updatedAt));

  if (viewMode === 'list') {
    const firstEntry = entries[0];
    const isCopied = firstEntry ? copiedEntryId === firstEntry.id : false;

    return (
      <article className="group flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 last:border-b-0 hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors">
        <button
          type="button"
          onClick={() => onOpen(project)}
          className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 rounded"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
            {project.title}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
            {metaParts.join(' · ')}
          </p>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(project)}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              project.isFavorite
                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            aria-label={project.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
          >
            <Star className={`w-4 h-4 ${project.isFavorite ? 'fill-current' : ''}`} />
          </button>

          {firstEntry && promptTotal === 1 && (
            <button
              type="button"
              onClick={() => onCopyEntry(project, firstEntry)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCopied
                  ? 'border-teal-600/40 bg-teal-700/10 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {isCopied ? 'Tersalin' : 'Salin'}
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpen(project)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buka
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </article>
    );
  }

  const visibleEntries = entries.slice(0, 3);
  const remainingCount = Math.max(0, entries.length - visibleEntries.length);

  return (
    <article className="group flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-xl p-5 transition-colors">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onOpen(project)}
            className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 rounded"
          >
            <h3 className="text-base font-semibold leading-snug text-slate-900 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors line-clamp-2">
              {project.title}
            </h3>
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(project)}
            className={`p-1.5 -mr-1.5 -mt-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
              project.isFavorite
                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            aria-label={project.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
          >
            <Star className={`w-4 h-4 ${project.isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums line-clamp-1">
          {metaParts.join(' · ')}
        </p>

        {project.description && (
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
            {project.description}
          </p>
        )}

        {/* Inline prompt list with individual Copy button and short description */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {loadingEntries && entries.length === 0 ? (
            <div className="py-3 space-y-2 animate-pulse">
              <div className="h-3.5 w-3/4 rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
            </div>
          ) : (
            visibleEntries.map((entry, idx) => {
              const isCopied = copiedEntryId === entry.id;
              return (
                <div
                  key={entry.id}
                  className="py-2.5 first:pt-1.5 last:pb-1 flex items-start justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpen(project)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      <span className="text-slate-400 dark:text-slate-500 tabular-nums mr-1.5">
                        {idx + 1}.
                      </span>
                      {entry.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400 line-clamp-1">
                      {entry.description || entry.content}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onCopyEntry(project, entry)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isCopied
                        ? 'border-teal-600/40 bg-teal-700/10 text-teal-800 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title={`Salin "${entry.title}"`}
                  >
                    {isCopied ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {isCopied ? 'Tersalin' : 'Salin'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 text-xs text-slate-500 dark:text-slate-400 truncate">
          {project.tags.length > 0
            ? project.tags.slice(0, 3).map((t) => `#${t}`).join(' · ')
            : 'Tanpa tag'}
        </div>

        <button
          type="button"
          onClick={() => onOpen(project)}
          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          {remainingCount > 0 ? `+${remainingCount} lainnya` : 'Lihat semua'}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </article>
  );
}
