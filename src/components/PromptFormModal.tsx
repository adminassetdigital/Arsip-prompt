import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  type CollectionRecord,
  extractTemplateVariables,
  MODEL_PRESETS,
  PROMPT_CATEGORIES,
  PROMPT_LIMITS,
  type PromptCategory,
  type PromptInput,
  type PromptRecord,
  sanitizeTags,
} from '../lib/schema';

interface PromptFormModalProps {
  open: boolean;
  editingPrompt: PromptRecord | null;
  defaultCollectionId?: string;
  collections: CollectionRecord[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: PromptInput) => Promise<void>;
}

export function PromptFormModal({
  open,
  editingPrompt,
  defaultCollectionId = '',
  collections,
  saving,
  onClose,
  onSubmit,
}: PromptFormModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PromptCategory>('Umum');
  const [targetModel, setTargetModel] = useState('Gemini');
  const [collectionId, setCollectionId] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingPrompt) {
      setTitle(editingPrompt.title);
      setContent(editingPrompt.content);
      setDescription(editingPrompt.description);
      setCategory(editingPrompt.category);
      setTargetModel(editingPrompt.targetModel);
      setCollectionId(editingPrompt.collectionId);
      setTags(editingPrompt.tags);
    } else {
      setTitle('');
      setContent('');
      setDescription('');
      setCategory('Umum');
      setTargetModel('Gemini');
      setCollectionId(defaultCollectionId);
      setTags([]);
    }
    setTagDraft('');
    setFormError(null);
  }, [open, editingPrompt, defaultCollectionId]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const detectedVars = extractTemplateVariables(content);

  const addTagFromDraft = () => {
    if (!tagDraft.trim()) return;
    const parts = tagDraft.split(',');
    const next = sanitizeTags([...tags, ...parts]);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const pendingTags = tagDraft.trim()
      ? sanitizeTags([...tags, ...tagDraft.split(',')])
      : tags;

    if (title.trim().length < PROMPT_LIMITS.TITLE_MIN) {
      setFormError('Judul prompt wajib diisi.');
      return;
    }
    if (content.trim().length < PROMPT_LIMITS.CONTENT_MIN) {
      setFormError('Isi prompt wajib diisi.');
      return;
    }

    try {
      await onSubmit({
        title,
        content,
        description,
        category,
        targetModel,
        collectionId,
        tags: pendingTags,
        isFavorite: editingPrompt?.isFavorite ?? false,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan prompt.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-form-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <h2
            id="prompt-form-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {editingPrompt ? 'Ubah Prompt' : 'Tambah Prompt Baru'}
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {formError && (
            <div
              className="px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200"
              role="alert"
            >
              {formError}
            </div>
          )}

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Judul Prompt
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
              placeholder="Contoh: Ringkasan Rapat Proyek"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Isi Prompt
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {content.length}/{PROMPT_LIMITS.CONTENT_MAX}
              </span>
            </div>
            <textarea
              required
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={PROMPT_LIMITS.CONTENT_MAX}
              placeholder="Tuliskan instruksi lengkap Anda di sini. Gunakan {{nama_variabel}} agar bisa diisi cepat saat disalin."
              className="w-full px-3.5 py-3 text-[13px] font-mono leading-relaxed rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none resize-y"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {detectedVars.length > 0
                ? `Variabel terdeteksi: ${detectedVars.map((v) => `{{${v}}}`).join(', ')}`
                : 'Tips: tulis {{topik}} atau {{bahasa}} untuk membuat kolom isian otomatis.'}
            </p>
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

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Catatan Singkat (Opsional)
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
              placeholder="Kapan atau bagaimana prompt ini paling efektif digunakan"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
            />
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="prompt-tag-input"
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
                id="prompt-tag-input"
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
              {saving ? 'Menyimpan...' : editingPrompt ? 'Simpan Perubahan' : 'Simpan Prompt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
