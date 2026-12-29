import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Files,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  applyTemplateVariables,
  extractTemplateVariables,
  formatRelativeTimeId,
  PROMPT_LIMITS,
  type ProjectRecord,
  type PromptEntryInput,
  type PromptEntryRecord,
} from '../lib/schema';

interface PromptDetailDrawerProps {
  project: ProjectRecord | null;
  entries: PromptEntryRecord[];
  loadingEntries: boolean;
  collectionName: string | null;
  copiedEntryId: string | null;
  onClose: () => void;
  onCopyEntryText: (project: ProjectRecord, entry: PromptEntryRecord, textToCopy: string) => void;
  onAddEntry: (project: ProjectRecord, entry: PromptEntryInput) => Promise<void>;
  onDeleteEntry: (project: ProjectRecord, entry: PromptEntryRecord) => Promise<void>;
  onToggleFavorite: (project: ProjectRecord) => void;
  onEditProject: (project: ProjectRecord) => void;
  onDuplicateProject: (project: ProjectRecord) => void;
  onRequestDeleteProject: (project: ProjectRecord) => void;
}

export function PromptDetailDrawer({
  project,
  entries,
  loadingEntries,
  collectionName,
  copiedEntryId,
  onClose,
  onCopyEntryText,
  onAddEntry,
  onDeleteEntry,
  onToggleFavorite,
  onEditProject,
  onDuplicateProject,
  onRequestDeleteProject,
}: PromptDetailDrawerProps) {
  const [varValuesByEntry, setVarValuesByEntry] = useState<
    Record<string, Record<string, string>>
  >({});
  const [addingInline, setAddingInline] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newContent, setNewContent] = useState('');
  const [addingBusy, setAddingBusy] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    setVarValuesByEntry({});
    setAddingInline(false);
    setNewTitle('');
    setNewDescription('');
    setNewContent('');
    setInlineError(null);
  }, [project?.id]);

  useEffect(() => {
    if (!project) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [project, onClose]);

  if (!project) return null;

  const metaParts: string[] = [project.category];
  if (project.targetModel) metaParts.push(project.targetModel);
  if (collectionName) metaParts.push(collectionName);
  metaParts.push(`${entries.length || project.promptCount} prompt`);
  metaParts.push(`${project.usageCount}x disalin`);
  metaParts.push(`Diubah ${formatRelativeTimeId(project.updatedAt)}`);

  const handleVariableChange = (entryId: string, varName: string, value: string) => {
    setVarValuesByEntry((prev) => ({
      ...prev,
      [entryId]: {
        ...(prev[entryId] ?? {}),
        [varName]: value,
      },
    }));
  };

  const handleSubmitQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addingBusy) return;
    setInlineError(null);

    if (!newTitle.trim()) {
      setInlineError('Judul prompt wajib diisi.');
      return;
    }
    if (!newContent.trim()) {
      setInlineError('Isi prompt wajib diisi.');
      return;
    }

    setAddingBusy(true);
    try {
      await onAddEntry(project, {
        title: newTitle,
        description: newDescription,
        content: newContent,
      });
      setNewTitle('');
      setNewDescription('');
      setNewContent('');
      setAddingInline(false);
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'Gagal menambahkan prompt.');
    } finally {
      setAddingBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-detail-title"
    >
      <div
        className="w-full max-w-2xl h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="project-detail-title"
              className="text-lg font-semibold leading-snug text-slate-900 dark:text-slate-100"
            >
              {project.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {metaParts.join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            aria-label="Tutup detail project"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {(project.description || project.tags.length > 0) && (
            <div className="space-y-2.5 pb-5 border-b border-slate-200 dark:border-slate-800">
              {project.description && (
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {project.description}
                </p>
              )}
              {project.tags.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {project.tags.map((t) => `#${t}`).join(' · ')}
                </p>
              )}
            </div>
          )}

          {loadingEntries && entries.length === 0 ? (
            <div className="space-y-4 animate-pulse">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-20 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {entries.map((entry, idx) => {
                const vars = extractTemplateVariables(entry.content);
                const entryValues = varValuesByEntry[entry.id] ?? {};
                const renderedContent =
                  vars.length > 0
                    ? applyTemplateVariables(entry.content, entryValues)
                    : entry.content;
                const isCopied = copiedEntryId === entry.id;

                return (
                  <section key={entry.id} className="py-6 first:pt-0 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          <span className="text-slate-400 dark:text-slate-500 tabular-nums mr-1.5">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          {entry.title}
                        </h3>
                        {entry.description && (
                          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {entry.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {entries.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(project, entry)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title={`Hapus "${entry.title}"`}
                            aria-label={`Hapus prompt ${entry.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onCopyEntryText(project, entry, renderedContent)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isCopied
                              ? 'bg-teal-700/15 text-teal-800 dark:text-teal-300 border border-teal-600/30'
                              : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white'
                          }`}
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {isCopied ? 'Tersalin' : 'Salin'}
                        </button>
                      </div>
                    </div>

                    {vars.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {vars.map((varName) => (
                          <label key={varName} className="block space-y-1">
                            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                              {`{{${varName}}}`}
                            </span>
                            <input
                              type="text"
                              value={entryValues[varName] ?? ''}
                              onChange={(e) =>
                                handleVariableChange(entry.id, varName, e.target.value)
                              }
                              placeholder={`Isi ${varName.replace(/_/g, ' ')}...`}
                              className="w-full px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                            />
                          </label>
                        ))}
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 overflow-x-auto">
                      <pre className="font-mono text-[13px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                        {renderedContent}
                      </pre>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {entry.usageCount > 0 ? `${entry.usageCount}x disalin · ` : ''}
                      {renderedContent.length} karakter
                    </p>
                  </section>
                );
              })}
            </div>
          )}

          {/* Quick-add prompt directly inside the drawer */}
          {entries.length < PROMPT_LIMITS.PROJECT_ENTRIES_MAX && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              {addingInline ? (
                <form onSubmit={handleSubmitQuickAdd} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Tambah Prompt Baru
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingInline(false);
                        setInlineError(null);
                      }}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>

                  {inlineError && (
                    <p className="text-xs text-rose-700 dark:text-rose-400" role="alert">
                      {inlineError}
                    </p>
                  )}

                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    maxLength={PROMPT_LIMITS.TITLE_MAX}
                    placeholder="Judul prompt"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    maxLength={PROMPT_LIMITS.DESCRIPTION_MAX}
                    placeholder="Deskripsi singkat fungsi prompt ini"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  />
                  <textarea
                    required
                    rows={4}
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    maxLength={PROMPT_LIMITS.CONTENT_MAX}
                    placeholder="Isi prompt..."
                    className="w-full px-3 py-2.5 text-[13px] font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none resize-y"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={addingBusy}
                      className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {addingBusy ? 'Menyimpan...' : 'Simpan Prompt'}
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingInline(true)}
                  className="w-full py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-400 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Prompt ke Project Ini
                </button>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(project)}
              className={`p-2 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer ${
                project.isFavorite
                  ? 'text-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
                  : 'text-slate-500 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={project.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
              aria-label={project.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
            >
              <Star className={`w-4 h-4 ${project.isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onEditProject(project)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Ubah Project
            </button>
            <button
              type="button"
              onClick={() => onDuplicateProject(project)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Files className="w-3.5 h-3.5" />
              Duplikat
            </button>
          </div>

          <button
            type="button"
            onClick={() => onRequestDeleteProject(project)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Hapus Project
          </button>
        </div>
      </div>
    </div>
  );
}
