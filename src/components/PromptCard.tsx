import { Check, Copy, Star } from 'lucide-react';
import {
  extractTemplateVariables,
  formatRelativeTimeId,
  type PromptRecord,
  type ViewMode,
} from '../lib/schema';

interface PromptCardProps {
  prompt: PromptRecord;
  collectionName: string | null;
  viewMode: ViewMode;
  copied: boolean;
  onOpen: (prompt: PromptRecord) => void;
  onCopy: (prompt: PromptRecord) => void;
  onToggleFavorite: (prompt: PromptRecord) => void;
}

export function PromptCard({
  prompt,
  collectionName,
  viewMode,
  copied,
  onOpen,
  onCopy,
  onToggleFavorite,
}: PromptCardProps) {
  const vars = extractTemplateVariables(prompt.content);
  const metaParts: string[] = [prompt.category];
  if (prompt.targetModel) metaParts.push(prompt.targetModel);
  if (collectionName) metaParts.push(collectionName);
  if (prompt.usageCount > 0) metaParts.push(`${prompt.usageCount}x disalin`);
  metaParts.push(formatRelativeTimeId(prompt.updatedAt));

  if (viewMode === 'list') {
    return (
      <article className="group flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 last:border-b-0 hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors">
        <button
          type="button"
          onClick={() => onOpen(prompt)}
          className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 rounded"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
            {prompt.title}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
            {metaParts.join(' · ')}
            {vars.length > 0 ? ` · ${vars.length} variabel` : ''}
          </p>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(prompt)}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              prompt.isFavorite
                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            aria-label={prompt.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
          >
            <Star className={`w-4 h-4 ${prompt.isFavorite ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onCopy(prompt)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              copied
                ? 'border-teal-600/40 bg-teal-700/10 text-teal-800 dark:text-teal-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Tersalin' : 'Salin'}
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-xl p-5 transition-colors">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onOpen(prompt)}
            className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 rounded"
          >
            <h3 className="text-base font-semibold leading-snug text-slate-900 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors line-clamp-2">
              {prompt.title}
            </h3>
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(prompt)}
            className={`p-1.5 -mr-1.5 -mt-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
              prompt.isFavorite
                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            aria-label={prompt.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
          >
            <Star className={`w-4 h-4 ${prompt.isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums line-clamp-1">
          {metaParts.join(' · ')}
        </p>

        <button
          type="button"
          onClick={() => onOpen(prompt)}
          className="w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 rounded"
        >
          <p className="font-mono text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap">
            {prompt.content}
          </p>
        </button>
      </div>

      <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 text-xs text-slate-500 dark:text-slate-400 truncate">
          {prompt.tags.length > 0
            ? prompt.tags.slice(0, 3).map((t) => `#${t}`).join(' · ')
            : vars.length > 0
              ? `${vars.length} variabel`
              : 'Tanpa tag'}
        </div>

        <button
          type="button"
          onClick={() => onCopy(prompt)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            copied
              ? 'border-teal-600/40 bg-teal-700/10 text-teal-800 dark:text-teal-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Tersalin' : 'Salin'}
        </button>
      </div>
    </article>
  );
}
