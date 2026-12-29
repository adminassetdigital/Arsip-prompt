import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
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
  type LegacyPromptRecord,
  PROMPT_CATEGORIES,
  type ProjectInput,
  type ProjectRecord,
  type PromptCategory,
  type PromptEntryInput,
  type PromptEntryRecord,
  type SortOption,
  type ViewMode,
} from './lib/schema';
import {
  addEntryToProject,
  createCollection,
  createProjectWithEntries,
  deleteCollectionAndUnlink,
  deleteEntryFromProject,
  deleteProjectWithEntries,
  fetchLegacyPrompts,
  fetchProjectEntries,
  incrementEntryAndProjectUsage,
  migrateLegacyPromptsToProjects,
  renameCollection,
  seedStarterProjects,
  subscribeCollections,
  subscribeProjects,
  toggleProjectFavorite,
  updateProjectWithEntries,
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

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [entriesByProject, setEntriesByProject] = useState<
    Record<string, PromptEntryRecord[]>
  >({});
  const [loadingEntriesMap, setLoadingEntriesMap] = useState<Record<string, boolean>>({});
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [legacyPrompts, setLegacyPrompts] = useState<LegacyPromptRecord[]>([]);
  const [migrating, setMigrating] = useState(false);

  const [loadingData, setLoadingData] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [activeFilter, setActiveFilter] = useState<ActiveFilter>({ type: 'all' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('updatedAt');
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectRecord | null>(null);
  const [savingProject, setSavingProject] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [deleteProjectTarget, setDeleteProjectTarget] = useState<ProjectRecord | null>(null);
  const [deleteEntryTarget, setDeleteEntryTarget] = useState<{
    project: ProjectRecord;
    entry: PromptEntryRecord;
  } | null>(null);
  const [deleteCollectionTarget, setDeleteCollectionTarget] =
    useState<CollectionRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [copiedEntryId, setCopiedEntryId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const loadedProjectIdsRef = useRef<Set<string>>(new Set());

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
        setProjects([]);
        setEntriesByProject({});
        setLoadingEntriesMap({});
        setCollections([]);
        setLegacyPrompts([]);
        loadedProjectIdsRef.current.clear();
        setLoadingData(false);
        setSelectedProjectId(null);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  const refreshProjectEntries = useCallback(
    async (projectId: string) => {
      if (!uid) return;
      setLoadingEntriesMap((prev) => ({ ...prev, [projectId]: true }));
      try {
        const items = await fetchProjectEntries(uid, projectId);
        setEntriesByProject((prev) => ({ ...prev, [projectId]: items }));
        loadedProjectIdsRef.current.add(projectId);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setLoadingEntriesMap((prev) => ({ ...prev, [projectId]: false }));
      }
    },
    [uid],
  );

  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingData(true);

    let projectsLoaded = false;
    let collectionsLoaded = false;

    const markReady = () => {
      if (projectsLoaded && collectionsLoaded) {
        setLoadingData(false);
      }
    };

    const unsubProjects = subscribeProjects(
      uid,
      (items) => {
        setProjects(items);
        projectsLoaded = true;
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

    // Check once for legacy single-prompt records so user can migrate in one click
    fetchLegacyPrompts(uid).then((items) => {
      setLegacyPrompts(items);
    });

    return () => {
      unsubProjects();
      unsubCollections();
    };
  }, [authReady, uid]);

  // Fetch entries subcollection once for any newly discovered project so inline Copy works right on cards
  useEffect(() => {
    if (!uid || projects.length === 0) return;

    const missing = projects.filter(
      (p) => Boolean(p.createdAt) && !loadedProjectIdsRef.current.has(p.id),
    );
    if (missing.length === 0) return;

    missing.forEach((p) => {
      loadedProjectIdsRef.current.add(p.id);
      void refreshProjectEntries(p.id);
    });
  }, [uid, projects, refreshProjectEntries]);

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
    for (const p of projects) {
      if (counts[p.category] !== undefined) {
        counts[p.category] += 1;
      }
    }
    return counts;
  }, [projects]);

  const collectionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of projects) {
      if (p.collectionId) {
        counts[p.collectionId] = (counts[p.collectionId] ?? 0) + 1;
      }
    }
    return counts;
  }, [projects]);

  const favoriteCount = useMemo(
    () => projects.reduce((acc, p) => acc + (p.isFavorite ? 1 : 0), 0),
    [projects],
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = projects.filter((p) => {
      if (activeFilter.type === 'favorites' && !p.isFavorite) return false;
      if (activeFilter.type === 'category' && p.category !== activeFilter.category) return false;
      if (activeFilter.type === 'collection' && p.collectionId !== activeFilter.collectionId) {
        return false;
      }

      if (!q) return true;
      const entries = entriesByProject[p.id] ?? [];
      const matchesProject =
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.targetModel.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      const matchesEntry = entries.some(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q),
      );
      return matchesProject || matchesEntry;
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
  }, [projects, entriesByProject, activeFilter, searchQuery, sortOption]);

  const activeTitle = useMemo(() => {
    if (activeFilter.type === 'all') return 'Semua Project';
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
    setEditingProject(null);
    setFormOpen(true);
  };

  const handleOpenEdit = async (project: ProjectRecord) => {
    if (!entriesByProject[project.id]) {
      await refreshProjectEntries(project.id);
    }
    setEditingProject(project);
    setFormOpen(true);
  };

  const handleSaveProject = async (input: ProjectInput, existingEntryIds: string[]) => {
    if (!uid) return;
    setSavingProject(true);
    try {
      if (editingProject) {
        await updateProjectWithEntries(uid, editingProject.id, input, existingEntryIds);
        await refreshProjectEntries(editingProject.id);
        showToast('Perubahan project berhasil disimpan.');
      } else {
        const newProjectId = await createProjectWithEntries(uid, input);
        loadedProjectIdsRef.current.add(newProjectId);
        await refreshProjectEntries(newProjectId);
        setSelectedProjectId(newProjectId);
        showToast('Project baru beserta semua prompt berhasil disimpan.');
      }
      setFormOpen(false);
      setEditingProject(null);
    } catch (err) {
      showToast('Gagal menyimpan project. Periksa kembali isian Anda.', 'error');
      throw err;
    } finally {
      setSavingProject(false);
    }
  };

  const handleDuplicateProject = async (project: ProjectRecord) => {
    if (!uid) return;
    const sourceEntries =
      entriesByProject[project.id] ?? (await fetchProjectEntries(uid, project.id));

    if (sourceEntries.length === 0) {
      showToast('Tidak ada prompt yang dapat diduplikasi.', 'error');
      return;
    }

    try {
      const dupId = await createProjectWithEntries(uid, {
        title: `${project.title} (Salinan)`.slice(0, 120),
        description: project.description,
        category: project.category,
        targetModel: project.targetModel,
        collectionId: project.collectionId,
        tags: project.tags,
        isFavorite: false,
        entries: sourceEntries.map((e) => ({
          title: e.title,
          description: e.description,
          content: e.content,
        })),
      });
      loadedProjectIdsRef.current.add(dupId);
      await refreshProjectEntries(dupId);
      setSelectedProjectId(dupId);
      showToast('Project berhasil diduplikasi.');
    } catch {
      showToast('Gagal menduplikasi project.', 'error');
    }
  };

  const handleCopyEntryText = async (
    project: ProjectRecord,
    entry: PromptEntryRecord,
    textToCopy: string,
  ) => {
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

    setCopiedEntryId(entry.id);
    window.setTimeout(() => {
      setCopiedEntryId((prev) => (prev === entry.id ? null : prev));
    }, 1800);
    showToast(`"${entry.title}" disalin ke papan klip.`);

    try {
      await incrementEntryAndProjectUsage(project.id, entry.id);
      setEntriesByProject((prev) => ({
        ...prev,
        [project.id]: (prev[project.id] ?? []).map((item) =>
          item.id === entry.id ? { ...item, usageCount: item.usageCount + 1 } : item,
        ),
      }));
    } catch {
      // Usage counter failure should not undo clipboard copy
    }
  };

  const handleAddEntryToProject = async (
    project: ProjectRecord,
    entryInput: PromptEntryInput,
  ) => {
    if (!uid) return;
    const currentEntries = entriesByProject[project.id] ?? [];
    try {
      await addEntryToProject(
        uid,
        project.id,
        entryInput,
        currentEntries.length,
        currentEntries.length || project.promptCount,
      );
      await refreshProjectEntries(project.id);
      showToast('Prompt baru ditambahkan ke project.');
    } catch (err) {
      showToast('Gagal menambahkan prompt.', 'error');
      throw err;
    }
  };

  const handleConfirmDeleteEntry = async () => {
    if (!deleteEntryTarget || deleting) return;
    setDeleting(true);
    try {
      const { project, entry } = deleteEntryTarget;
      const remaining = (entriesByProject[project.id] ?? []).filter(
        (item) => item.id !== entry.id,
      );
      await deleteEntryFromProject(project.id, entry.id, remaining);
      await refreshProjectEntries(project.id);
      setDeleteEntryTarget(null);
      showToast('Prompt dihapus dari project.');
    } catch {
      showToast('Gagal menghapus prompt.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleFavorite = async (project: ProjectRecord) => {
    try {
      await toggleProjectFavorite(project.id, !project.isFavorite);
    } catch {
      showToast('Gagal memperbarui status favorit.', 'error');
    }
  };

  const handleConfirmDeleteProject = async () => {
    if (!deleteProjectTarget || deleting || !uid) return;
    setDeleting(true);
    try {
      const targetId = deleteProjectTarget.id;
      const loadedEntries =
        entriesByProject[targetId] ?? (await fetchProjectEntries(uid, targetId));
      await deleteProjectWithEntries(
        targetId,
        loadedEntries.map((e) => e.id),
      );
      loadedProjectIdsRef.current.delete(targetId);
      setEntriesByProject((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      if (selectedProjectId === targetId) setSelectedProjectId(null);
      setDeleteProjectTarget(null);
      showToast('Project beserta seluruh prompt di dalamnya telah dihapus.');
    } catch {
      showToast('Gagal menghapus project.', 'error');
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
      const affectedIds = projects.filter((p) => p.collectionId === colId).map((p) => p.id);
      await deleteCollectionAndUnlink(colId, affectedIds);
      if (activeFilter.type === 'collection' && activeFilter.collectionId === colId) {
        setActiveFilter({ type: 'all' });
      }
      setDeleteCollectionTarget(null);
      showToast('Koleksi dihapus. Project di dalamnya tetap tersimpan.');
    } catch {
      showToast('Gagal menghapus koleksi.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleSeedStarterProjects = async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedStarterProjects(uid);
      showToast('3 contoh project berhasil ditambahkan.');
    } catch {
      showToast('Gagal memuat contoh project.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleMigrateLegacy = async () => {
    if (!uid || legacyPrompts.length === 0 || migrating) return;
    setMigrating(true);
    try {
      const count = await migrateLegacyPromptsToProjects(uid, legacyPrompts);
      setLegacyPrompts([]);
      showToast(`${count} prompt lama berhasil dipindahkan ke format project.`);
    } catch {
      showToast('Gagal memindahkan prompt lama.', 'error');
    } finally {
      setMigrating(false);
    }
  };

  const handleExportJson = () => {
    if (projects.length === 0) {
      showToast('Belum ada project untuk diekspor.', 'error');
      return;
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      totalProjects: projects.length,
      collections: collections.map((c) => ({ id: c.id, name: c.name })),
      projects: projects.map((p) => ({
        title: p.title,
        description: p.description,
        category: p.category,
        targetModel: p.targetModel,
        collection: p.collectionId ? (collectionMap.get(p.collectionId) ?? '') : '',
        tags: p.tags,
        isFavorite: p.isFavorite,
        usageCount: p.usageCount,
        prompts: (entriesByProject[p.id] ?? []).map((e) => ({
          title: e.title,
          description: e.description,
          content: e.content,
          usageCount: e.usageCount,
        })),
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
        totalCount={projects.length}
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
                {filteredProjects.length} project
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Project
          </button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-6">
          {/* Optional one-click migration banner for legacy single prompts */}
          {legacyPrompts.length > 0 && (
            <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Ditemukan {legacyPrompts.length} prompt versi lama
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Pindahkan ke format project agar seluruh arsip Anda berada di satu tampilan yang rapi.
                </p>
              </div>
              <button
                type="button"
                onClick={handleMigrateLegacy}
                disabled={migrating}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {migrating ? 'Memindahkan...' : 'Pindahkan ke Project'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </section>
          )}

          {/* Toolbar */}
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
                placeholder="Cari project, judul prompt, deskripsi, isi, atau tag..."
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
                aria-label="Urutkan project"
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

              {projects.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Unduh cadangan seluruh project dalam format JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Ekspor JSON</span>
                </button>
              )}
            </div>
          </div>

          {/* Content States */}
          {loadingData ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 animate-pulse space-y-3"
                >
                  <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-20 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
                </div>
              ))}
            </div>
          ) : projects.length === 0 ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-6 py-16 text-center">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Belum ada project prompt tersimpan
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                Buat satu project berisi beberapa prompt terkait lengkap dengan deskripsi singkat
                dan tombol salin di tiap prompt.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Buat Project Pertama
                </button>
                <button
                  type="button"
                  onClick={handleSeedStarterProjects}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <BookOpen className="w-4 h-4" />
                  {seeding ? 'Memuat contoh...' : 'Isi 3 Contoh Project'}
                </button>
              </div>
            </section>
          ) : filteredProjects.length === 0 ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-6 py-14 text-center">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Tidak ada project yang cocok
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
                  Tampilkan Semua Project
                </button>
              )}
            </section>
          ) : viewMode === 'list' ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {filteredProjects.map((project) => (
                <PromptCard
                  key={project.id}
                  project={project}
                  entries={entriesByProject[project.id] ?? []}
                  loadingEntries={Boolean(loadingEntriesMap[project.id])}
                  collectionName={
                    project.collectionId ? (collectionMap.get(project.collectionId) ?? null) : null
                  }
                  viewMode="list"
                  copiedEntryId={copiedEntryId}
                  onOpen={(p) => setSelectedProjectId(p.id)}
                  onCopyEntry={(p, e) => handleCopyEntryText(p, e, e.content)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </section>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProjects.map((project) => (
                <PromptCard
                  key={project.id}
                  project={project}
                  entries={entriesByProject[project.id] ?? []}
                  loadingEntries={Boolean(loadingEntriesMap[project.id])}
                  collectionName={
                    project.collectionId ? (collectionMap.get(project.collectionId) ?? null) : null
                  }
                  viewMode="grid"
                  copiedEntryId={copiedEntryId}
                  onOpen={(p) => setSelectedProjectId(p.id)}
                  onCopyEntry={(p, e) => handleCopyEntryText(p, e, e.content)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </section>
          )}
        </main>
      </div>

      <PromptDetailDrawer
        project={selectedProject}
        entries={selectedProject ? (entriesByProject[selectedProject.id] ?? []) : []}
        loadingEntries={selectedProject ? Boolean(loadingEntriesMap[selectedProject.id]) : false}
        collectionName={
          selectedProject?.collectionId
            ? (collectionMap.get(selectedProject.collectionId) ?? null)
            : null
        }
        copiedEntryId={copiedEntryId}
        onClose={() => setSelectedProjectId(null)}
        onCopyEntryText={handleCopyEntryText}
        onAddEntry={handleAddEntryToProject}
        onDeleteEntry={async (project, entry) => {
          setDeleteEntryTarget({ project, entry });
        }}
        onToggleFavorite={handleToggleFavorite}
        onEditProject={handleOpenEdit}
        onDuplicateProject={handleDuplicateProject}
        onRequestDeleteProject={setDeleteProjectTarget}
      />

      <PromptFormModal
        open={formOpen}
        editingProject={editingProject}
        editingEntries={editingProject ? (entriesByProject[editingProject.id] ?? []) : []}
        defaultCollectionId={defaultCollectionId}
        collections={collections}
        saving={savingProject}
        onClose={() => {
          if (!savingProject) {
            setFormOpen(false);
            setEditingProject(null);
          }
        }}
        onSubmit={handleSaveProject}
      />

      <ConfirmDialog
        open={Boolean(deleteProjectTarget)}
        title="Hapus project ini?"
        description={`Project "${deleteProjectTarget?.title ?? ''}" beserta seluruh prompt di dalamnya akan dihapus secara permanen dari Firebase.`}
        confirmLabel="Hapus Project"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDeleteProject}
        onCancel={() => {
          if (!deleting) setDeleteProjectTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteEntryTarget)}
        title="Hapus prompt dari project?"
        description={`Prompt "${deleteEntryTarget?.entry.title ?? ''}" akan dihapus dari project "${deleteEntryTarget?.project.title ?? ''}".`}
        confirmLabel="Hapus Prompt"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDeleteEntry}
        onCancel={() => {
          if (!deleting) setDeleteEntryTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteCollectionTarget)}
        title="Hapus koleksi ini?"
        description={`Koleksi "${deleteCollectionTarget?.name ?? ''}" akan dihapus. Project di dalamnya tidak ikut terhapus dan tetap muncul di Semua Project.`}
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
