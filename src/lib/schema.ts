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
  USAGE_MAX: 1000000,
} as const;

export interface PromptRecord {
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
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PromptInput {
  title: string;
  content: string;
  description: string;
  category: PromptCategory;
  targetModel: string;
  collectionId: string;
  tags: string[];
  isFavorite?: boolean;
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

export function sanitizePromptInput(input: PromptInput): {
  title: string;
  content: string;
  description: string;
  category: PromptCategory;
  targetModel: string;
  collectionId: string;
  tags: string[];
} {
  const title = input.title.trim().slice(0, PROMPT_LIMITS.TITLE_MAX);
  const content = input.content.trim().slice(0, PROMPT_LIMITS.CONTENT_MAX);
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

  return {
    title,
    content,
    description,
    category,
    targetModel,
    collectionId,
    tags,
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

export const STARTER_PROMPTS: PromptInput[] = [
  {
    title: 'Ringkasan Artikel Terstruktur',
    category: 'Riset',
    targetModel: 'Gemini',
    collectionId: '',
    description: 'Mengubah artikel atau laporan panjang menjadi poin-poin keputusan yang mudah dipindai.',
    tags: ['ringkasan', 'riset', 'artikel'],
    content:
      'Bertindaklah sebagai analis riset. Ringkas teks berikut dalam bahasa Indonesia yang ringkas dan objektif.\n\nFormat keluaran:\n1. Gagasan Utama (maksimal 2 kalimat)\n2. 5 Poin Penting\n3. Fakta atau Angka Kunci\n4. Pertanyaan Lanjutan yang Perlu Diverifikasi\n\nTeks:\n{{teks_artikel}}',
  },
  {
    title: 'Tinjauan Kode & Deteksi Bug',
    category: 'Pemrograman',
    targetModel: 'Claude',
    collectionId: '',
    description: 'Minta audit singkat atas potongan kode untuk mencari potensi bug, performa, dan keterbacaan.',
    tags: ['code-review', 'debugging'],
    content:
      'Lakukan tinjauan kode untuk cuplikan {{bahasa_pemrograman}} di bawah ini.\n\nFokus pada:\n- Potensi bug logika atau edge case\n- Masalah performa atau kebocoran memori\n- Saran perbaikan yang langsung bisa diterapkan (sertakan contoh kode)\n\nKode:\n{{kode}}',
  },
  {
    title: 'Draf Email Profesional',
    category: 'Menulis',
    targetModel: 'ChatGPT',
    collectionId: '',
    description: 'Menyusun email kerja yang sopan, jelas, dan langsung ke inti pesan.',
    tags: ['email', 'komunikasi'],
    content:
      'Tuliskan email profesional dengan nada {{nada_bahasa}} kepada {{penerima}}.\n\nTujuan email: {{tujuan_email}}\nPoin penting yang wajib disampaikan:\n- {{poin_utama}}\n\nJaga agar panjang email tetap ringkas (maksimal 180 kata) dengan penutup yang jelas.',
  },
  {
    title: 'Brief Desain Antarmuka Produk',
    category: 'Desain',
    targetModel: 'Gemini',
    collectionId: '',
    description: 'Membantu menyusun struktur halaman, alur pengguna, dan hierarki informasi sebelum membuat mockup.',
    tags: ['ui-ux', 'brief'],
    content:
      'Bantu susun brief desain antarmuka untuk fitur {{nama_fitur}} pada aplikasi {{jenis_aplikasi}}.\n\nSertakan:\n1. Masalah pengguna yang ingin diselesaikan\n2. Alur interaksi utama (maksimal 5 langkah)\n3. Struktur tata letak layar\n4. Keadaan penting yang harus dirancang (kosong, memuat, error)',
  },
  {
    title: 'Sudut Pandang Konten Produk',
    category: 'Pemasaran',
    targetModel: 'ChatGPT',
    collectionId: '',
    description: 'Merancang ide variasi pesan pemasaran untuk menguji respons audiens yang berbeda.',
    tags: ['copywriting', 'kampanye'],
    content:
      'Buatkan 5 sudut pandang pesan pemasaran untuk produk {{nama_produk}} yang ditujukan kepada {{target_audiens}}.\n\nUntuk setiap sudut pandang, tuliskan:\n- Judul utama singkat\n- Alasan mengapa relevan bagi audiens\n- Ajakan bertindak (CTA) yang natural\n\nHindari bahasa berlebihan atau janji yang tidak realistis.',
  },
];
