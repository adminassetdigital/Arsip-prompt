import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BookOpen,
  Download,
  LayoutGrid,
  List,
  Menu,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  type ActiveFilter,
  type CollectionRecord,
  PROMPT_CATEGORIES,
  type PromptCategory,
  type PromptInput,
  type PromptRecord,
  type SortOption,
  type ViewMode,
} from './lib/schema';
import {
  createCollection,
  createPrompt,
  deleteCollectionAndUnlink,
  deletePrompt,
  incrementPromptUsage,
  renameCollection,
  seedStarterPrompts,
  subscribeCollections,
  subscribePrompts,
  togglePromptFavorite,
  updatePrompt,
} from './lib/promptService';
import { AuthGate } from './components/AuthGate';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PromptCard } from './components/PromptCard';
import { PromptDetailDrawer } from './components/PromptDetailDrawer';
import { PromptFormModal } from './components/PromptFormModal';
import { Sidebar } from './components/Sidebar';
import { Toast, type ToastMessage } from './components/Toast';

const THEME_STORAGE_KEY = 'arsip-prompt-theme';
const VIEW_STORAGE_KEY = 'arsip-prompt-view';

function copyTextFallback(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // Ignore storage errors
    }
    return false;
  });

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [prompts, setPrompts] = useState<PromptRecord[]>([]);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [activeFilter, setActiveFilter] = useState<ActiveFilter>({ type: 'all' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('updatedAt');
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);

  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<PromptRecord | null>(null);
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [deletePromptTarget, setDeletePromptTarget] = useState<PromptRecord | null>(null);
  const [deleteCollectionTarget, setDeleteCollectionTarget] =
    useState<CollectionRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
    } catch {
      // Ignore storage errors
    }
  }, [viewMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setPrompts([]);
        setCollections([]);
        setLoadingData(false);
        setSelectedPromptId(null);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingData(true);

    let promptsLoaded = false;
    let collectionsLoaded = false;

    const markReady = () => {
      if (promptsLoaded && collectionsLoaded) {
        setLoadingData(false);
      }
    };

    const unsubPrompts = subscribePrompts(
      uid,
      (items) => {
        setPrompts(items);
        promptsLoaded = true;
        markReady();
      },
      (err) => {
        setLoadingData(false);
        setFatalError(err);
      },
    );

    const unsubCollections = subscribeCollections(
      uid,
      (items) => {
        setCollections(items);
        collectionsLoaded = true;
        markReady();
      },
      (err) => {
        setLoadingData(false);
        setFatalError(err);
      },
    );

    return () => {
      unsubPrompts();
      unsubCollections();
    };
  }, [authReady, uid]);

  // Surface Firestore listener failures cleanly to the ErrorBoundary
  if (fatalError) {
    throw fatalError;
  }

  const collectionMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of collections) {
      map.set(c.id, c.name);
    }
    return map;
  }, [collections]);

  const categoryCounts = useMemo(() => {
    const counts = {} as Record<PromptCategory, number>;
    for (const cat of PROMPT_CATEGORIES) {
      counts[cat] = 0;
    }
    for (const p of prompts) {
      if (counts[p.category] !== undefined) {
        counts[p.category] += 1;
      }
    }
    return counts;
  }, [prompts]);

  const collectionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of prompts) {
      if (p.collectionId) {
        counts[p.collectionId] = (counts[p.collectionId] ?? 0) + 1;
      }
    }
    return counts;
  }, [prompts]);

  const favoriteCount = useMemo(
    () => prompts.reduce((acc, p) => acc + (p.isFavorite ? 1 : 0), 0),
    [prompts],
  );

  const selectedPrompt = useMemo(
    () => prompts.find((p) => p.id === selectedPromptId) ?? null,
    [prompts, selectedPromptId],
  );

  const filteredPrompts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = prompts.filter((p) => {
      if (activeFilter.type === 'favorites' && !p.isFavorite) return false;
      if (activeFilter.type === 'category' && p.category !== activeFilter.category) return false;
      if (activeFilter.type === 'collection' && p.collectionId !== activeFilter.collectionId) {
        return false;
      }

      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.targetModel.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    list.sort((a, b) => {
      if (sortOption === 'title') {
        return a.title.localeCompare(b.title, 'id');
      }
      if (sortOption === 'usageCount') {
        if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
        return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
      }
      return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
    });

    return list;
  }, [prompts, activeFilter, searchQuery, sortOption]);

  const activeTitle = useMemo(() => {
    if (activeFilter.type === 'all') return 'Semua Prompt';
    if (activeFilter.type === 'favorites') return 'Favorit';
    if (activeFilter.type === 'category') return activeFilter.category;
    return collectionMap.get(activeFilter.collectionId) ?? 'Koleksi';
  }, [activeFilter, collectionMap]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Jendela masuk diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domain "${window.location.hostname}" belum terdaftar di Firebase Authentication. Tambahkan domain ini di menu Authentication > Settings > Authorized domains pada Firebase Console.`,
        );
      } else {
        setAuthError('Gagal masuk dengan Google. Silakan coba kembali.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleOpenCreate = () => {
    setEditingPrompt(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (prompt: PromptRecord) => {
    setEditingPrompt(prompt);
    setFormOpen(true);
  };

  const handleSavePrompt = async (input: PromptInput) => {
    if (!uid) return;
    setSavingPrompt(true);
    try {
      if (editingPrompt) {
        await updatePrompt(editingPrompt.id, input);
        showToast('Perubahan prompt berhasil disimpan.');
      } else {
        const newId = await createPrompt(uid, input);
        setSelectedPromptId(newId);
        showToast('Prompt baru berhasil disimpan ke Firebase.');
      }
      setFormOpen(false);
      setEditingPrompt(null);
    } catch (err) {
      showToast('Gagal menyimpan prompt. Periksa kembali isian Anda.', 'error');
      throw err;
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleDuplicatePrompt = async (prompt: PromptRecord) => {
    if (!uid) return;
    try {
      const duplicatedId = await createPrompt(uid, {
        title: `${prompt.title} (Salinan)`.slice(0, 120),
        content: prompt.content,
        description: prompt.description,
        category: prompt.category,
        targetModel: prompt.targetModel,
        collectionId: prompt.collectionId,
        tags: prompt.tags,
        isFavorite: false,
      });
      setSelectedPromptId(duplicatedId);
      showToast('Prompt berhasil diduplikasi.');
    } catch {
      showToast('Gagal menduplikasi prompt.', 'error');
    }
  };

  const handleCopyPromptText = async (prompt: PromptRecord, textToCopy: string) => {
    let copiedOk = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(textToCopy);
        copiedOk = true;
      } catch {
        copiedOk = copyTextFallback(textToCopy);
      }
    } else {
      copiedOk = copyTextFallback(textToCopy);
    }

    if (!copiedOk) {
      showToast('Tidak dapat menyalin teks secara otomatis.', 'error');
      return;
    }

    setCopiedId(prompt.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === prompt.id ? null : prev));
    }, 1800);
    showToast('Prompt disalin ke papan klip.');

    try {
      await incrementPromptUsage(prompt.id);
    } catch {
      // Usage counter failure should not undo successful clipboard copy
    }
  };

  const handleToggleFavorite = async (prompt: PromptRecord) => {
    try {
      await togglePromptFavorite(prompt.id, !prompt.isFavorite);
    } catch {
      showToast('Gagal memperbarui status favorit.', 'error');
    }
  };

  const handleConfirmDeletePrompt = async () => {
    if (!deletePromptTarget || deleting) return;
    setDeleting(true);
    try {
      const targetId = deletePromptTarget.id;
      await deletePrompt(targetId);
      if (selectedPromptId === targetId) setSelectedPromptId(null);
      setDeletePromptTarget(null);
      showToast('Prompt telah dihapus.');
    } catch {
      showToast('Gagal menghapus prompt.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateCollection = async (name: string) => {
    if (!uid) return;
    try {
      await createCollection(uid, name);
      showToast(`Koleksi "${name}" dibuat.`);
    } catch {
      showToast('Gagal membuat koleksi baru.', 'error');
    }
  };

  const handleRenameCollection = async (id: string, name: string) => {
    try {
      await renameCollection(id, name);
      showToast('Nama koleksi diperbarui.');
    } catch {
      showToast('Gagal mengubah nama koleksi.', 'error');
    }
  };

  const handleConfirmDeleteCollection = async () => {
    if (!deleteCollectionTarget || deleting) return;
    setDeleting(true);
    try {
      const colId = deleteCollectionTarget.id;
      const affectedIds = prompts.filter((p) => p.collectionId === colId).map((p) => p.id);
      await deleteCollectionAndUnlink(colId, affectedIds);
      if (activeFilter.type === 'collection' && activeFilter.collectionId === colId) {
        setActiveFilter({ type: 'all' });
      }
      setDeleteCollectionTarget(null);
      showToast('Koleksi dihapus. Prompt di dalamnya tetap tersimpan.');
    } catch {
      showToast('Gagal menghapus koleksi.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleSeedStarterPrompts = async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedStarterPrompts(uid);
      showToast('5 contoh prompt berhasil ditambahkan.');
    } catch {
      showToast('Gagal memuat contoh prompt.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleExportJson = () => {
    if (prompts.length === 0) {
      showToast('Belum ada prompt untuk diekspor.', 'error');
      return;
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      totalPrompts: prompts.length,
      collections: collections.map((c) => ({ id: c.id, name: c.name })),
      prompts: prompts.map((p) => ({
        title: p.title,
        category: p.category,
        targetModel: p.targetModel,
        collection: p.collectionId ? (collectionMap.get(p.collectionId) ?? '') : '',
        description: p.description,
        tags: p.tags,
        isFavorite: p.isFavorite,
        usageCount: p.usageCount,
        content: p.content,
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `arsip-prompt-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Berkas cadangan JSON berhasil diunduh.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="text-sm text-slate-500 dark:text-slate-400">Menyiapkan ruang kerja...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        onSignIn={handleSignIn}
        signingIn={signingIn}
        error={authError}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((prev) => !prev)}
      />
    );
  }

  const defaultCollectionId =
    activeFilter.type === 'collection' ? activeFilter.collectionId : '';
  const hasFiltersActive = searchQuery.trim().length > 0 || activeFilter.type !== 'all';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        user={user}
        openMobile={sidebarOpenMobile}
        onCloseMobile={() => setSidebarOpenMobile(false)}
        activeFilter={activeFilter}
        onSelectFilter={setActiveFilter}
        totalCount={prompts.length}
        favoriteCount={favoriteCount}
        categoryCounts={categoryCounts}
        collections={collections}
        collectionCounts={collectionCounts}
        onCreateCollection={handleCreateCollection}
        onRenameCollection={handleRenameCollection}
        onRequestDeleteCollection={setDeleteCollectionTarget}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((prev) => !prev)}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                {activeTitle}
              </h1>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                {filteredPrompts.length} prompt
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Prompt
          </button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-6">
          {/* Toolbar: Search, sort, view mode, export */}
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, isi prompt, model, atau tag..."
                className="w-full pl-10 pr-9 py-2.5 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                aria-label="Urutkan prompt"
                className="px-3 py-2.5 text-xs font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 focus:border-teal-600 focus:outline-none cursor-pointer"
              >
                <option value="updatedAt">Terbaru Diubah</option>
                <option value="usageCount">Paling Sering Disalin</option>
                <option value="title">Judul A–Z</option>
              </select>

              <div
                className="flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80"
                role="group"
                aria-label="Mode tampilan"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                  aria-label="Tampilan kisi"
                  aria-pressed={viewMode === 'grid'}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                  aria-label="Tampilan daftar"
                  aria-pressed={viewMode === 'list'}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

              {prompts.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Unduh cadangan seluruh prompt dalam format JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Ekspor JSON</span>
                </button>
              )}
            </div>
          </div>

          {/* Content States */}
          {loadingData ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 animate-pulse space-y-3"
                >
                  <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-12 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
                </div>
              ))}
            </div>
          ) : prompts.length === 0 ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-6 py-16 text-center">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Arsip prompt Anda masih kosong
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                Mulai simpan prompt yang sering Anda pakai ke Firebase agar rapi, mudah dicari,
                dan bisa digunakan ulang kapan saja.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Prompt Pertama
                </button>
                <button
                  type="button"
                  onClick={handleSeedStarterPrompts}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <BookOpen className="w-4 h-4" />
                  {seeding ? 'Memuat contoh...' : 'Isi 5 Contoh Prompt'}
                </button>
              </div>
            </section>
          ) : filteredPrompts.length === 0 ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-6 py-14 text-center">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Tidak ada prompt yang cocok
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Coba ubah kata kunci pencarian atau pilih kategori lain.
              </p>
              {hasFiltersActive && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveFilter({ type: 'all' });
                  }}
                  className="mt-5 px-4 py-2 text-sm font-medium text-teal-700 dark:text-teal-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Tampilkan Semua Prompt
                </button>
              )}
            </section>
          ) : viewMode === 'list' ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {filteredPrompts.map((prompt) => (
                <PromptCard
                  key={prompt.id}
                  prompt={prompt}
                  collectionName={
                    prompt.collectionId ? (collectionMap.get(prompt.collectionId) ?? null) : null
                  }
                  viewMode="list"
                  copied={copiedId === prompt.id}
                  onOpen={(p) => setSelectedPromptId(p.id)}
                  onCopy={(p) => handleCopyPromptText(p, p.content)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </section>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredPrompts.map((prompt) => (
                <PromptCard
                  key={prompt.id}
                  prompt={prompt}
                  collectionName={
                    prompt.collectionId ? (collectionMap.get(prompt.collectionId) ?? null) : null
                  }
                  viewMode="grid"
                  copied={copiedId === prompt.id}
                  onOpen={(p) => setSelectedPromptId(p.id)}
                  onCopy={(p) => handleCopyPromptText(p, p.content)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </section>
          )}
        </main>
      </div>

      <PromptDetailDrawer
        prompt={selectedPrompt}
        collectionName={
          selectedPrompt?.collectionId
            ? (collectionMap.get(selectedPrompt.collectionId) ?? null)
            : null
        }
        onClose={() => setSelectedPromptId(null)}
        onCopyText={handleCopyPromptText}
        onToggleFavorite={handleToggleFavorite}
        onEdit={handleOpenEdit}
        onDuplicate={handleDuplicatePrompt}
        onRequestDelete={setDeletePromptTarget}
      />

      <PromptFormModal
        open={formOpen}
        editingPrompt={editingPrompt}
        defaultCollectionId={defaultCollectionId}
        collections={collections}
        saving={savingPrompt}
        onClose={() => {
          if (!savingPrompt) {
            setFormOpen(false);
            setEditingPrompt(null);
          }
        }}
        onSubmit={handleSavePrompt}
      />

      <ConfirmDialog
        open={Boolean(deletePromptTarget)}
        title="Hapus prompt ini?"
        description={`Prompt "${deletePromptTarget?.title ?? ''}" akan dihapus secara permanen dari database Firebase Anda.`}
        confirmLabel="Hapus Prompt"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDeletePrompt}
        onCancel={() => {
          if (!deleting) setDeletePromptTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteCollectionTarget)}
        title="Hapus koleksi ini?"
        description={`Koleksi "${deleteCollectionTarget?.name ?? ''}" akan dihapus. Prompt di dalamnya tidak ikut terhapus dan tetap muncul di Semua Prompt.`}
        confirmLabel="Hapus Koleksi"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDeleteCollection}
        onCancel={() => {
          if (!deleting) setDeleteCollectionTarget(null);
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
