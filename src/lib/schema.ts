import { Timestamp } from 'firebase/firestore';

export const PROMPT_CATEGORIES = [
  'Umum',
  'Menulis',
  'Pemrograman',
  'Desain',
  'Pemasaran',
  'Riset',
  'Produktivitas',
] as const;

export type PromptCategory = (typeof PROMPT_CATEGORIES)[number];

export const MODEL_PRESETS = [
  'Umum',
  'Gemini',
  'ChatGPT',
  'Claude',
  'Midjourney',
  'Perplexity',
] as const;

/**
 * Mirrors constraints declared in firebase-blueprint.json and firestore.rules.
 */
export const PROMPT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  TITLE_MIN: 1,
  TITLE_MAX: 120,
  CONTENT_MIN: 1,
  CONTENT_MAX: 20000,
  DESCRIPTION_MAX: 500,
  TARGET_MODEL_MAX: 80,
  COLLECTION_NAME_MIN: 1,
  COLLECTION_NAME_MAX: 60,
  TAGS_MAX_COUNT: 10,
  TAG_MAX_LENGTH: 32,
  PROJECT_ENTRIES_MAX: 50,
  ORDER_MAX: 1000,
  USAGE_MAX: 1000000,
} as const;

export interface PromptEntryRecord {
  id: string;
  ownerId: string;
  projectId: string;
  title: string;
  description: string;
  content: string;
  order: number;
  usageCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ProjectRecord {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: PromptCategory;
  targetModel: string;
  collectionId: string;
  tags: string[];
  isFavorite: boolean;
  promptCount: number;
  usageCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PromptEntryInput {
  id?: string;
  title: string;
  description: string;
  content: string;
}

export interface ProjectInput {
  title: string;
  description: string;
  category: PromptCategory;
  targetModel: string;
  collectionId: string;
  tags: string[];
  isFavorite?: boolean;
  entries: PromptEntryInput[];
}

export interface LegacyPromptRecord {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  description: string;
  category: PromptCategory;
  targetModel: string;
  collectionId: string;
  tags: string[];
  isFavorite: boolean;
  usageCount: number;
}

export interface CollectionRecord {
  id: string;
  ownerId: string;
  name: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type ActiveFilter =
  | { type: 'all' }
  | { type: 'favorites' }
  | { type: 'category'; category: PromptCategory }
  | { type: 'collection'; collectionId: string };

export type SortOption = 'updatedAt' | 'usageCount' | 'title';
export type ViewMode = 'grid' | 'list';

export function isValidCategory(value: string): value is PromptCategory {
  return (PROMPT_CATEGORIES as readonly string[]).includes(value);
}

export function sanitizeTags(rawTags: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of rawTags) {
    const normalized = raw
      .trim()
      .replace(/^#+/, '')
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, PROMPT_LIMITS.TAG_MAX_LENGTH);

    if (normalized.length >= 1 && !seen.has(normalized)) {
      seen.add(normalized);
      cleaned.push(normalized);
    }
    if (cleaned.length >= PROMPT_LIMITS.TAGS_MAX_COUNT) {
      break;
    }
  }

  return cleaned;
}

export function sanitizeEntryInput(entry: PromptEntryInput): {
  id?: string;
  title: string;
  description: string;
  content: string;
} {
  return {
    id: entry.id,
    title: entry.title.trim().slice(0, PROMPT_LIMITS.TITLE_MAX),
    description: entry.description.trim().slice(0, PROMPT_LIMITS.DESCRIPTION_MAX),
    content: entry.content.trim().slice(0, PROMPT_LIMITS.CONTENT_MAX),
  };
}

export function sanitizeProjectInput(input: ProjectInput): {
  title: string;
  description: string;
  category: PromptCategory;
  targetModel: string;
  collectionId: string;
  tags: string[];
  entries: Array<{ id?: string; title: string; description: string; content: string }>;
} {
  const title = input.title.trim().slice(0, PROMPT_LIMITS.TITLE_MAX);
  const description = input.description.trim().slice(0, PROMPT_LIMITS.DESCRIPTION_MAX);
  const category: PromptCategory = isValidCategory(input.category) ? input.category : 'Umum';
  const targetModel = input.targetModel.trim().slice(0, PROMPT_LIMITS.TARGET_MODEL_MAX);
  const rawColId = input.collectionId.trim();
  const collectionId =
    rawColId.length > 0 &&
    rawColId.length <= PROMPT_LIMITS.ID_MAX &&
    PROMPT_LIMITS.ID_PATTERN.test(rawColId)
      ? rawColId
      : '';
  const tags = sanitizeTags(input.tags);
  const entries = input.entries
    .slice(0, PROMPT_LIMITS.PROJECT_ENTRIES_MAX)
    .map(sanitizeEntryInput);

  return {
    title,
    description,
    category,
    targetModel,
    collectionId,
    tags,
    entries,
  };
}

export function sanitizeCollectionName(name: string): string {
  return name.trim().slice(0, PROMPT_LIMITS.COLLECTION_NAME_MAX);
}

/**
 * Extracts unique {{variabel}} placeholder names preserving order of first appearance.
 */
export function extractTemplateVariables(content: string): string[] {
  const regex = /\{\{\s*([^{}]+?)\s*\}\}/g;
  const found: string[] = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    const varName = match[1].trim();
    if (varName && !seen.has(varName)) {
      seen.add(varName);
      found.push(varName);
    }
  }
  return found;
}

export function applyTemplateVariables(
  content: string,
  values: Record<string, string>,
): string {
  return content.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (full, rawName: string) => {
    const key = rawName.trim();
    const replacement = values[key];
    return replacement && replacement.trim().length > 0 ? replacement : full;
  });
}

export function formatRelativeTimeId(timestamp: Timestamp | null): string {
  if (!timestamp) return 'Baru saja';
  const now = Date.now();
  const then = timestamp.toMillis();
  const diffSec = Math.max(0, Math.floor((now - then) / 1000));

  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} hari lalu`;

  return timestamp.toDate().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const STARTER_PROJECTS: ProjectInput[] = [
  {
    title: 'Alur Riset & Ringkasan Artikel',
    description: 'Kumpulan prompt berurutan untuk membedah artikel panjang menjadi poin keputusan dan draf tulisan.',
    category: 'Riset',
    targetModel: 'Gemini',
    collectionId: '',
    tags: ['riset', 'ringkasan', 'artikel'],
    entries: [
      {
        title: 'Ringkasan Eksekutif',
        description: 'Mengambil inti gagasan, fakta angka, dan poin utama dari teks panjang.',
        content:
          'Bertindaklah sebagai analis riset. Ringkas teks berikut dalam bahasa Indonesia yang ringkas dan objektif.\n\nFormat keluaran:\n1. Gagasan Utama (maksimal 2 kalimat)\n2. 5 Poin Penting\n3. Fakta atau Angka Kunci\n\nTeks:\n{{teks_artikel}}',
      },
      {
        title: 'Daftar Pertanyaan Kritis',
        description: 'Mengidentifikasi celah informasi dan hal yang perlu diverifikasi ulang.',
        content:
          'Berdasarkan ringkasan berikut, susun 5 pertanyaan kritis yang perlu diverifikasi sebelum mengambil keputusan.\n\nRingkasan:\n{{ringkasan}}',
      },
    ],
  },
  {
    title: 'Review & Perbaikan Kode',
    description: 'Dua prompt praktis untuk memeriksa potensi bug lalu menyusun refactor yang lebih bersih.',
    category: 'Pemrograman',
    targetModel: 'Claude',
    collectionId: '',
    tags: ['code-review', 'debugging', 'refactor'],
    entries: [
      {
        title: 'Audit Bug & Edge Case',
        description: 'Mendeteksi kesalahan logika, bottleneck performa, dan kondisi batas yang terlewat.',
        content:
          'Lakukan tinjauan kode untuk cuplikan {{bahasa_pemrograman}} di bawah ini.\n\nFokus pada:\n- Potensi bug logika atau edge case\n- Masalah performa atau kebocoran memori\n- Saran perbaikan yang langsung bisa diterapkan\n\nKode:\n{{kode}}',
      },
      {
        title: 'Rancang Unit Test',
        description: 'Menyusun skenario pengujian otomatis untuk memastikan perbaikan aman.',
        content:
          'Buatkan daftar kasus uji (unit test) untuk fungsi {{nama_fungsi}} menggunakan {{framework_test}}.\nSertakan kasus normal, input kosong, dan kondisi error.',
      },
    ],
  },
  {
    title: 'Kampanye Peluncuran Produk',
    description: 'Rangkaian prompt pemasaran dari penentuan sudut pesan hingga draf email pengumuman.',
    category: 'Pemasaran',
    targetModel: 'ChatGPT',
    collectionId: '',
    tags: ['kampanye', 'copywriting', 'email'],
    entries: [
      {
        title: 'Sudut Pandang Pesan',
        description: 'Membuat 5 pendekatan headline dan ajakan bertindak sesuai audiens.',
        content:
          'Buatkan 5 sudut pandang pesan pemasaran untuk produk {{nama_produk}} yang ditujukan kepada {{target_audiens}}.\n\nUntuk setiap sudut pandang, tuliskan:\n- Judul utama singkat\n- Alasan mengapa relevan bagi audiens\n- Ajakan bertindak (CTA) yang natural',
      },
      {
        title: 'Email Pengumuman Singkat',
        description: 'Menulis email peluncuran yang ringkas dan jelas tanpa bahasa berlebihan.',
        content:
          'Tuliskan email pengumuman peluncuran {{nama_produk}} dengan nada {{nada_bahasa}} untuk {{target_audiens}}.\nPanjang maksimal 160 kata, dengan satu tombol CTA menuju {{tujuan_cta}}.',
      },
      {
        title: 'Ringkasan Posting Media Sosial',
        description: 'Mengadaptasi pesan utama ke caption pendek untuk Instagram atau LinkedIn.',
        content:
          'Ubah pesan peluncuran {{nama_produk}} berikut menjadi 3 variasi caption media sosial yang ringkas dan mudah dibaca.\n\nPesan utama:\n{{pesan_utama}}',
      },
    ],
  },
];
