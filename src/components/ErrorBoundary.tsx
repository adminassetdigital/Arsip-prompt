import { Component, type ErrorInfo, type ReactNode } from 'react';
import { firebaseConfig } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

function parseErrorState(error: Error): { message: string; isQuotaError: boolean } {
  const raw = error.message || '';
  const isQuotaError =
    raw.includes('Quota exceeded') || raw.includes('Free daily') || raw.includes('resource-exhausted');

  if (isQuotaError) {
    return {
      isQuotaError: true,
      message:
        'Batas penggunaan harian database Firestore telah tercapai. Kuota gratis akan direset otomatis keesokan hari (tengah malam waktu Pasifik).',
    };
  }

  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed === 'object' && parsed.error) {
      return {
        isQuotaError: false,
        message: `Terjadi kendala saat mengakses database (${parsed.operationType ?? 'operasi'} di ${parsed.path ?? 'koleksi'}). Pastikan akun Google Anda sudah terverifikasi dan coba muat ulang halaman.`,
      };
    }
  } catch {
    // Plain error message
  }

  return {
    isQuotaError: false,
    message: raw || 'Terjadi kesalahan tak terduga saat memuat aplikasi.',
  };
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
    isQuotaError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const parsed = parseErrorState(error);
    return {
      hasError: true,
      message: parsed.message,
      isQuotaError: parsed.isQuotaError,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-6 py-12">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {this.state.isQuotaError ? 'Kuota Database Tercapai' : 'Tidak Dapat Memuat Data'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {this.state.message}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Muat Ulang Halaman
              </button>
              {this.state.isQuotaError && (
                <a
                  href={upgradeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Lihat Penggunaan di Console
                </a>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
