import { BookMarked, FolderKanban, Moon, Search, SlidersHorizontal, Sun } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export function AuthGate({
  onSignIn,
  signingIn,
  error,
  darkMode,
  onToggleTheme,
}: AuthGateProps) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-teal-700 dark:text-teal-500" aria-hidden="true" />
          Arsip Prompt
        </span>
        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors shrink-0 cursor-pointer"
          aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <h1
            className="text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.15] text-slate-900 dark:text-slate-100"
            style={{ textWrap: 'balance' }}
          >
            Simpan dan kelola prompt terbaik Anda di satu tempat.
          </h1>
          <p className="text-base leading-relaxed text-slate-600 dark:text-slate-400 max-w-lg">
            Semua prompt tersimpan aman di akun Firebase Anda, mudah dicari kembali,
            dikelompokkan ke dalam koleksi, dan siap disalin dengan isian variabel otomatis.
          </p>

          <div className="pt-2 space-y-3">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-3 px-6 py-3 min-h-[44px] rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              {signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}
            </button>
            {error && (
              <p className="text-sm text-rose-700 dark:text-rose-400" role="alert">
                {error}
              </p>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Setiap prompt bersifat pribadi dan hanya dapat diakses oleh akun Anda.
            </p>
          </div>

          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <FolderKanban className="w-4 h-4 text-teal-700 dark:text-teal-500 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Koleksi rapi</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Atur berdasarkan kategori, tag, dan folder buatan Anda.
              </p>
            </div>
            <div>
              <SlidersHorizontal className="w-4 h-4 text-teal-700 dark:text-teal-500 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Variabel dinamis</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Tulis placeholder seperti {'{{topik}}'} untuk diisi saat disalin.
              </p>
            </div>
            <div>
              <Search className="w-4 h-4 text-teal-700 dark:text-teal-500 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Pencarian cepat</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Temukan prompt berdasarkan judul, isi, model, atau tag.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Alur Riset & Ringkasan Artikel
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Riset · Gemini · 2 prompt
                </p>
              </div>
              <span className="text-xs font-medium text-teal-700 dark:text-teal-400 whitespace-nowrap shrink-0">
                Contoh Project
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <div className="py-3 first:pt-0 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    1. Ringkasan Eksekutif
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Mengambil inti gagasan, fakta angka, dan poin utama dari teks panjang.
                  </p>
                </div>
                <span className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
                  Salin
                </span>
              </div>

              <div className="py-3 last:pb-0 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    2. Daftar Pertanyaan Kritis
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Mengidentifikasi celah informasi yang perlu diverifikasi ulang.
                  </p>
                </div>
                <span className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
                  Salin
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span>#riset · #ringkasan · #artikel</span>
              <span>Tiap prompt siap disalin</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
