import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import {
  type CollectionRecord,
  extractTemplateVariables,
  MODEL_PRESETS,
  PROMPT_CATEGORIES,
  PROMPT_LIMITS,
  type ProjectInput,
  type ProjectRecord,
  type PromptCategory,
  type PromptEntryInput,
  type PromptEntryRecord,
  sanitizeTags,
} from '../lib/schema';

interface PromptFormModalProps {
  open: boolean;
  editingProject: ProjectRecord | null;
  editingEntries: PromptEntryRecord[];
  defaultCollectionId?: string;
  collections: CollectionRecord[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: ProjectInput, existingEntryIds: string[]) => Promise<void>;
}

interface DraftEntry extends PromptEntryInput {
  localKey: string;
}

function makeLocalKey(): string {
  return `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function PromptFormModal({
  open,
  editingProject,
  editingEntries,
  defaultCollectionId = '',
  collections,
  saving,
  onClose,
  onSubmit,
}: PromptFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PromptCategory>('Umum');
  const [targetModel, setTargetModel] = useState('Gemini');
  const [collectionId, setCollectionId] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [existingEntryIds, setExistingEntryIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    if (editingProject) {
      setTitle(editingProject.title);
      setDescription(editingProject.description);
      setCategory(editingProject.category);
      setTargetModel(editingProject.targetModel);
      setCollectionId(editingProject.collectionId);
      setTags(editingProject.tags);
      setExistingEntryIds(editingEntries.map((e) => e.id));
      setEntries(
        editingEntries.length > 0
          ? editingEntries.map((e) => ({
              localKey: e.id,
              id: e.id,
              title: e.title,
              description: e.description,
              content: e.content,
            }))
          : [
              {
                localKey: makeLocalKey(),
                title: '',
                description: '',
                content: '',
              },
            ],
      );
    } else {
      setTitle('');
      setDescription('');
      setCategory('Umum');
      setTargetModel('Gemini');
      setCollectionId(defaultCollectionId);
      setTags([]);
      setExistingEntryIds([]);
      setEntries([
        {
          localKey: makeLocalKey(),
          title: '',
          description: '',
          content: '',
        },
      ]);
    }
    setTagDraft('');
    setFormError(null);
  }, [open, editingProject, editingEntries, defaultCollectionId]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const addTagFromDraft = () => {
    if (!tagDraft.trim()) return;
    const next = sanitizeTags([...tags, ...tagDraft.split(',')]);
    setTags(next);
    setTagDraft('');
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTagFromDraft();
    }
  };

  const removeTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const updateEntry = (
    localKey: string,
    field: keyof Pick<DraftEntry, 'title' | 'description' | 'content'>,
    value: string,
  ) => {
    setEntries((prev) =>
      prev.map((item) => (item.localKey === localKey ? { ...item, [field]: value } : item)),
    );
  };

  const handleAddEntry = () => {
    if (entries.length >= PROMPT_LIMITS.PROJECT_ENTRIES_MAX) return;
    setEntries((prev) => [
      ...prev,
      {
        localKey: makeLocalKey(),
        title: '',
        description: '',
        content: '',
      },
    ]);
  };

  const handleRemoveEntry = (localKey: string) => {
    if (entries.length <= 1) return;
    setEntries((prev) => prev.filter((item) => item.localKey !== localKey));
  };

  const handleMoveEntry = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= entries.length) return;
    setEntries((prev) => {
      const clone = [...prev];
      const temp = clone[index];
      clone[index] = clone[nextIndex];
      clone[nextIndex] = temp;
      return clone;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const pendingTags = tagDraft.trim()
      ? sanitizeTags([...tags, ...tagDraft.split(',')])
      : tags;

    if (title.trim().length < PROMPT_LIMITS.TITLE_MIN) {
      setFormError('Nama project wajib diisi.');
      return;
    }

    for (let i = 0; i < entries.length; i += 1) {
      const item = entries[i];
      if (item.title.trim().length < PROMPT_LIMITS.TITLE_MIN) {
        setFormError(`Judul untuk Prompt ${i + 1} wajib diisi.`);
        return;
      }
      if (item.content.trim().length < PROMPT_LIMITS.CONTENT_MIN) {
        setFormError(`Isi untuk Prompt ${i + 1} wajib diisi.`);
        return;
      }
    }

    try {
      await onSubmit(
        {
          title,
          description,
          category,
          targetModel,
          collectionId,
          tags: pendingTags,
          isFavorite: editingProject?.isFavorite ?? false,
          entries: entries.map(({ id, title: t, description: d, content: c }) => ({
            id,
            title: t,
            description: d,
            content: c,
          })),
        },
        existingEntryIds,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan project.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
    >
      <div className="w-full max-w-3xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <h2
            id="project-form-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {editingProject ? 'Ubah Project Prompt' : 'Buat Project Prompt Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Tutup formulir"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {formError && (
            <div
              className="px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200"
              role="alert"
            >
              {formError}
            </div>
          )}

          {/* Project Metadata */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Informasi Project
            </h3>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Project
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {title.length}/{PROMPT_LIMITS.TITLE_MAX}
                </span>
              </div>
              <input
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={PROMPT_LIMITS.TITLE_MAX}
                placeholder="Contoh: Alur Riset Konten Blog"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Deskripsi Singkat Project (Opsional)
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {description.length}/{PROMPT_LIMITS.DESCRIPTION_MAX}
                </span>
              </div>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={PROMPT_LIMITS.DESCRIPTION_MAX}
                placeholder="Gambaran singkat kegunaan rangkaian prompt dalam project ini"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Kategori
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PromptCategory)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                >
                  {PROMPT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Koleksi
                </span>
                <select
                  value={collectionId}
                  onChange={(e) => setCollectionId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                >
                  <option value="">Tanpa koleksi</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Model Tujuan
                </span>
                <input
                  type="text"
                  list="model-presets"
                  value={targetModel}
                  onChange={(e) => setTargetModel(e.target.value)}
                  maxLength={PROMPT_LIMITS.TARGET_MODEL_MAX}
                  placeholder="Gemini, ChatGPT, ..."
                  className="w-full px-3 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                />
                <datalist id="model-presets">
                  {MODEL_PRESETS.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="project-tag-input"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Tag (Opsional)
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {tags.length}/{PROMPT_LIMITS.TAGS_MAX_COUNT}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="project-tag-input"
                  type="text"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  maxLength={PROMPT_LIMITS.TAG_MAX_LENGTH}
                  disabled={tags.length >= PROMPT_LIMITS.TAGS_MAX_COUNT}
                  placeholder="Ketik tag lalu tekan Enter..."
                  className="flex-1 min-w-0 px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={addTagFromDraft}
                  disabled={!tagDraft.trim() || tags.length >= PROMPT_LIMITS.TAGS_MAX_COUNT}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </div>
              {tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs text-slate-600 dark:text-slate-300">
                  {tags.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1">
                      #{t}
                      <button
                        type="button"
                        onClick={() => removeTag(t)}
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        aria-label={`Hapus tag ${t}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Dynamic Prompt Entries Builder */}
          <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Daftar Prompt ({entries.length})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Setiap prompt memiliki judul, deskripsi singkat, dan tombol salin sendiri.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddEntry}
                disabled={entries.length >= PROMPT_LIMITS.PROJECT_ENTRIES_MAX}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Prompt
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {entries.map((entry, idx) => {
                const detectedVars = extractTemplateVariables(entry.content);
                return (
                  <div key={entry.localKey} className="py-5 first:pt-1 last:pb-1 space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                        Prompt {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveEntry(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                          aria-label={`Pindahkan Prompt ${idx + 1} ke atas`}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveEntry(idx, 1)}
                          disabled={idx === entries.length - 1}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                          aria-label={`Pindahkan Prompt ${idx + 1} ke bawah`}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveEntry(entry.localKey)}
                          disabled={entries.length <= 1}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 cursor-pointer"
                          aria-label={`Hapus Prompt ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Judul Prompt
                        </span>
                        <input
                          type="text"
                          required
                          value={entry.title}
                          onChange={(e) => updateEntry(entry.localKey, 'title', e.target.value)}
                          maxLength={PROMPT_LIMITS.TITLE_MAX}
                          placeholder={`Contoh: Tahap ${idx + 1} — Riset Awal`}
                          className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Deskripsi Singkat
                        </span>
                        <input
                          type="text"
                          value={entry.description}
                          onChange={(e) =>
                            updateEntry(entry.localKey, 'description', e.target.value)
                          }
                          maxLength={PROMPT_LIMITS.DESCRIPTION_MAX}
                          placeholder="Jelaskan singkat fungsi prompt ini"
                          className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Isi Prompt
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {entry.content.length}/{PROMPT_LIMITS.CONTENT_MAX}
                        </span>
                      </div>
                      <textarea
                        required
                        rows={4}
                        value={entry.content}
                        onChange={(e) => updateEntry(entry.localKey, 'content', e.target.value)}
                        maxLength={PROMPT_LIMITS.CONTENT_MAX}
                        placeholder="Tuliskan instruksi lengkap prompt di sini. Gunakan {{variabel}} agar bisa diisi saat disalin."
                        className="w-full px-3 py-2.5 text-[13px] font-mono leading-relaxed rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none resize-y"
                      />
                      {detectedVars.length > 0 && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Variabel terdeteksi: {detectedVars.map((v) => `{{${v}}}`).join(', ')}
                        </p>
                      )}
                    </label>
                  </div>
                );
              })}
            </div>

            {entries.length < PROMPT_LIMITS.PROJECT_ENTRIES_MAX && (
              <button
                type="button"
                onClick={handleAddEntry}
                className="w-full py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-400 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Prompt Lain ke Project Ini
              </button>
            )}
          </section>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {saving
                ? 'Menyimpan...'
                : editingProject
                  ? 'Simpan Perubahan'
                  : 'Simpan Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
