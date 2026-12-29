import { useState } from 'react';
import {
  BookMarked,
  Check,
  Folder,
  FolderPlus,
  Layers,
  LogOut,
  Moon,
  Pencil,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  type ActiveFilter,
  type CollectionRecord,
  PROMPT_CATEGORIES,
  PROMPT_LIMITS,
  type PromptCategory,
} from '../lib/schema';

interface SidebarProps {
  user: User;
  openMobile: boolean;
  onCloseMobile: () => void;
  activeFilter: ActiveFilter;
  onSelectFilter: (filter: ActiveFilter) => void;
  totalCount: number;
  favoriteCount: number;
  categoryCounts: Record<PromptCategory, number>;
  collections: CollectionRecord[];
  collectionCounts: Record<string, number>;
  onCreateCollection: (name: string) => Promise<void>;
  onRenameCollection: (id: string, name: string) => Promise<void>;
  onRequestDeleteCollection: (collection: CollectionRecord) => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  user,
  openMobile,
  onCloseMobile,
  activeFilter,
  onSelectFilter,
  totalCount,
  favoriteCount,
  categoryCounts,
  collections,
  collectionCounts,
  onCreateCollection,
  onRenameCollection,
  onRequestDeleteCollection,
  darkMode,
  onToggleTheme,
  onSignOut,
}: SidebarProps) {
  const [addingCollection, setAddingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSelect = (filter: ActiveFilter) => {
    onSelectFilter(filter);
    onCloseMobile();
  };

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCollectionName.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onCreateCollection(trimmed);
      setNewCollectionName('');
      setAddingCollection(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRename = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = editingName.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onRenameCollection(id, trimmed);
      setEditingId(null);
      setEditingName('');
    } finally {
      setBusy(false);
    }
  };

  const navItemClass = (isActive: boolean) =>
    `w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
      isActive
        ? 'bg-teal-700/10 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 font-medium'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
    }`;

  const initials = (user.displayName || user.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="px-5 py-4 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <span className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          <BookMarked className="w-5 h-5 text-teal-700 dark:text-teal-500" aria-hidden="true" />
          Arsip Prompt
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Navigasi prompt">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => handleSelect({ type: 'all' })}
            className={navItemClass(activeFilter.type === 'all')}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              Semua Project
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              {totalCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect({ type: 'favorites' })}
            className={navItemClass(activeFilter.type === 'favorites')}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Star className="w-4 h-4 shrink-0" aria-hidden="true" />
              Favorit
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              {favoriteCount}
            </span>
          </button>
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Kategori
          </p>
          {PROMPT_CATEGORIES.map((category) => {
            const isActive =
              activeFilter.type === 'category' && activeFilter.category === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => handleSelect({ type: 'category', category })}
                className={navItemClass(isActive)}
              >
                <span className="truncate">{category}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {categoryCounts[category] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1 flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Koleksi</p>
            <button
              type="button"
              onClick={() => setAddingCollection((v) => !v)}
              className="p-1 rounded-md text-slate-500 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Buat koleksi baru"
              aria-label="Buat koleksi baru"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {addingCollection && (
            <form onSubmit={handleSubmitNew} className="px-2 pb-2 flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                maxLength={PROMPT_LIMITS.COLLECTION_NAME_MAX}
                placeholder="Nama koleksi..."
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !newCollectionName.trim()}
                className="p-1.5 rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer shrink-0"
                aria-label="Simpan koleksi"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingCollection(false);
                  setNewCollectionName('');
                }}
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Batal membuat koleksi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {collections.length === 0 && !addingCollection && (
            <p className="px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400">
              Belum ada koleksi khusus.
            </p>
          )}

          {collections.map((col) => {
            const isActive =
              activeFilter.type === 'collection' && activeFilter.collectionId === col.id;

            if (editingId === col.id) {
              return (
                <form
                  key={col.id}
                  onSubmit={(e) => handleSubmitRename(e, col.id)}
                  className="px-2 py-1 flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    autoFocus
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    maxLength={PROMPT_LIMITS.COLLECTION_NAME_MAX}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy || !editingName.trim()}
                    className="p-1.5 rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer shrink-0"
                    aria-label="Simpan nama baru"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    aria-label="Batal ubah nama"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              );
            }

            return (
              <div
                key={col.id}
                className={`group flex items-center gap-1 rounded-lg pr-1 ${
                  isActive
                    ? 'bg-teal-700/10 dark:bg-teal-500/15'
                    : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelect({ type: 'collection', collectionId: col.id })}
                  className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 text-sm text-left cursor-pointer ${
                    isActive
                      ? 'text-teal-800 dark:text-teal-300 font-medium'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Folder className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{col.name}</span>
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0 group-hover:hidden">
                    {collectionCounts[col.id] ?? 0}
                  </span>
                </button>
                <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(col.id);
                      setEditingName(col.name);
                    }}
                    className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded cursor-pointer"
                    aria-label={`Ubah nama koleksi ${col.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteCollection(col)}
                    className="p-1 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer"
                    aria-label={`Hapus koleksi ${col.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName ?? 'Pengguna'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <span className="w-8 h-8 rounded-full bg-teal-700/15 dark:bg-teal-500/20 text-teal-800 dark:text-teal-300 text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
              {user.displayName || 'Pengguna'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.email || ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {darkMode ? 'Terang' : 'Gelap'}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {openMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
