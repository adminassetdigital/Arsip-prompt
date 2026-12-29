# Arsip Prompt

Aplikasi web untuk menyimpan, mengelompokkan, dan menggunakan kembali prompt AI dengan database **Firebase Firestore** dan autentikasi **Google Sign-In**.

## Deploy ke Vercel

Konfigurasi `vercel.json` sudah disiapkan (Vite build, output `dist`, SPA rewrite, dan header `Cross-Origin-Opener-Policy: same-origin-allow-popups` untuk popup login Google).

### Opsi 1 — Via GitHub + Vercel (Disarankan)
1. Push repositori ini ke GitHub.
2. Buka [vercel.com/new](https://vercel.com/new) dan impor repositori tersebut.
3. Pengaturan build akan terdeteksi otomatis dari `vercel.json`:
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Klik **Deploy**.

### Opsi 2 — Via Vercel CLI
```bash
npm install -g vercel
vercel
vercel --prod
```

## Langkah Wajib Setelah Deploy (Login Google)

Agar login Google berjalan di domain Vercel Anda, daftarkan domain tersebut di Firebase:

1. Buka [Firebase Console — Authorized domains](https://console.firebase.google.com/project/gen-lang-client-0590941035/authentication/settings).
2. Pada bagian **Authorized domains**, klik **Add domain**.
3. Masukkan domain Vercel Anda (contoh: `arsip-prompt.vercel.app`, tanpa `https://`).
4. Simpan perubahan, lalu buka ulang aplikasi di Vercel.

## Catatan Keamanan

File `firestore.rules` berisi aturan keamanan yang membatasi setiap prompt dan koleksi hanya untuk pemiliknya (`ownerId == request.auth.uid` dengan email terverifikasi). Tinjau dan sesuaikan kembali aturan tersebut sebelum membagikan aplikasi secara luas.
