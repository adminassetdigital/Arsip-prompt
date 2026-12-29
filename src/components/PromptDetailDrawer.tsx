import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Files, Pencil, Star, Trash2, X } from 'lucide-react';
import {
  applyTemplateVariables,
  extractTemplateVariables,
  formatRelativeTimeId,
  type PromptRecord,
} from '../lib/schema';

interface PromptDetailDrawerProps {
  prompt: PromptRecord | null;
  collectionName: string | null;
  onClose: () => void;
  onCopyText: (prompt: PromptRecord, textToCopy: string) => void;
  onToggleFavorite: (prompt: PromptRecord) => void;
  onEdit: (prompt: PromptRecord) => void;
  onDuplicate: (prompt: PromptRecord) => void;
  onRequestDelete: (prompt: PromptRecord) => void;
}

export function PromptDetailDrawer({
  prompt,
  collectionName,
  onClose,
  onCopyText,
  onToggleFavorite,
  onEdit,
  onDuplicate,
  onRequestDelete,
}: PromptDetailDrawerProps) {
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [copiedState, setCopiedState] = useState(false);

  const variables = useMemo(
    () => (prompt ? extractTemplateVariables(prompt.content) : []),
    [prompt],
  );

  useEffect(() => {
    setVariableValues({});
    setCopiedState(false);
  }, [prompt?.id]);

  useEffect(() => {
    if (!prompt) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [prompt, onClose]);

  if (!prompt) return null;

  const renderedContent =
    variables.length > 0 ? applyTemplateVariables(prompt.content, variableValues) : prompt.content;
  const filledCount = variables.filter((v) => (variableValues[v] ?? '').trim().length > 0).length;

  const metaParts: string[] = [prompt.category];
  if (prompt.targetModel) metaParts.push(prompt.targetModel);
  if (collectionName) metaParts.push(collectionName);
  metaParts.push(`${prompt.usageCount}x disalin`);
  metaParts.push(`Diubah ${formatRelativeTimeId(prompt.updatedAt)}`);

  const handleCopy = () => {
    onCopyText(prompt, renderedContent);
    setCopiedState(true);
    window.setTimeout(() => setCopiedState(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-detail-title"
    >
      <div
        className="w-full max-w-2xl h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="prompt-detail-title"
              className="text-lg font-semibold leading-snug text-slate-900 dark:text-slate-100"
            >
              {prompt.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {metaParts.join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            aria-label="Tutup detail prompt"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {prompt.description && (
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {prompt.description}
            </p>
          )}

          {variables.length > 0 && (
            <section className="space-y-3 pb-6 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Isi Variabel ({filledCount}/{variables.length})
                </h3>
                {filledCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setVariableValues({})}
                    className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Bersihkan isian
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {variables.map((varName) => (
                  <label key={varName} className="block space-y-1">
                    <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                      {`{{${varName}}}`}
                    </span>
                    <input
                      type="text"
                      value={variableValues[varName] ?? ''}
                      onChange={(e) =>
                        setVariableValues((prev) => ({
                          ...prev,
                          [varName]: e.target.value,
                        }))
                      }
                      placeholder={`Masukkan ${varName.replace(/_/g, ' ')}...`}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {variables.length > 0 ? 'Pratinjau Hasil Prompt' : 'Isi Prompt'}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {renderedContent.length} karakter
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 overflow-x-auto">
              <pre className="font-mono text-[13px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                {renderedContent}
              </pre>
            </div>
          </section>

          {prompt.tags.length > 0 && (
            <div className="pt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-600 dark:text-slate-300">Tag:</span>
              <span>{prompt.tags.map((t) => `#${t}`).join(' · ')}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(prompt)}
              className={`p-2 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer ${
                prompt.isFavorite
                  ? 'text-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
                  : 'text-slate-500 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={prompt.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
              aria-label={prompt.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
            >
              <Star className={`w-4 h-4 ${prompt.isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onEdit(prompt)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Ubah
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(prompt)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Files className="w-3.5 h-3.5" />
              Duplikat
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(prompt)}
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Hapus prompt"
              aria-label="Hapus prompt"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedState ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedState
              ? 'Berhasil Disalin'
              : variables.length > 0
                ? 'Salin Hasil Prompt'
                : 'Salin Prompt'}
          </button>
        </div>
      </div>
    </div>
  );
}
