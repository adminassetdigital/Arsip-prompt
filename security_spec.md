# Spesifikasi Keamanan Firestore — Arsip Prompt

## 1. Data Invariants
1. **Isolasi Kepemilikan Penuh**: Setiap dokumen `prompts` dan `collections` hanya dapat dibaca (`get`, `list`), dibuat (`create`), diubah (`update`), dan dihapus (`delete`) oleh pemiliknya (`ownerId == request.auth.uid`) dengan email terverifikasi (`request.auth.token.email_verified == true`).
2. **Integritas Field Imutabel**: `ownerId` dan `createdAt` tidak pernah dapat diubah setelah dokumen dibuat.
3. **Integritas Timestamp Server**: `createdAt` pada pembuatan dan `updatedAt` pada pembuatan maupun pembaruan harus sama dengan `request.time`.
4. **Skema Tertutup (Anti Shadow Field)**: Hanya key yang didefinisikan pada `firebase-blueprint.json` yang diizinkan (`hasAll` dan `hasOnly`).
5. **Integritas Referensi Koleksi**: Jika `collectionId` pada prompt tidak kosong (`""`), dokumen `/collections/{collectionId}` harus ada di database dan dimiliki oleh `request.auth.uid`.
6. **Batas Volume & Tipe**: Seluruh string memiliki batas `.size()`, `tags` dibatasi maksimal 10 elemen string (`<= 32` karakter), `usageCount` wajib integer `>= 0` dan hanya dapat naik `+1` per aksi salin.
7. **ID Dokumen Aman**: Semua operasi single-document (`get`, `create`, `update`, `delete`) memvalidasi `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` karakter).

## 2. "Dirty Dozen" Attack Payloads
1. **Identity Spoofing (Create Prompt)**: Mengirim `ownerId: "victim-uid"` saat login sebagai `attacker-uid`. → **DITOLAK** (`ownerId == request.auth.uid`).
2. **Unverified Email Access**: Mengakses `/prompts` dengan token JWT `email_verified: false`. → **DITOLAK** (`isVerifiedUser()`).
3. **Shadow Field Injection**: Menyisipkan field liar `isAdmin: true` saat membuat prompt. → **DITOLAK** (`hasOnly([...])`).
4. **Cross-Tenant List Scraping**: Melakukan query `list` pada `/prompts` tanpa filter `where('ownerId', '==', uid)`. → **DITOLAK** (`existing().ownerId == request.auth.uid`).
5. **Orphan / Foreign Collection Reference**: Membuat prompt dengan `collectionId` milik pengguna lain atau ID fiktif. → **DITOLAK** (`isValidCollectionRef()`).
6. **Immutable Owner Tampering**: Mengubah `ownerId` pada prompt yang sudah ada saat `update`. → **DITOLAK** (`incoming().ownerId == existing().ownerId`).
7. **Timestamp Forgery**: Mengirim `createdAt` atau `updatedAt` buatan klien (misal tahun 2020). → **DITOLAK** (`== request.time`).
8. **ID Poisoning**: Membuat dokumen di `/prompts/` dengan ID berisi karakter spesial atau panjang > 128 karakter. → **DITOLAK** (`isValidId(promptId)`).
9. **Value Poisoning (Content Bomb)**: Mengirim `content` sepanjang 100.000 karakter. → **DITOLAK** (`size() <= 20000`).
10. **Usage Count Manipulation**: Mengubah `usageCount` dari `0` langsung ke `999999` atau nilai negatif `-5`. → **DITOLAK** (`usageCount == existing().usageCount + 1`).
11. **Unbounded Tag Array**: Mengirim 50 item di `tags` atau elemen pertama bertipe angka. → **DITOLAK** (`isValidTags()`).
12. **Blanket Collection Read**: Mengirim `get` ke `/collections/{otherUserColId}` milik pengguna lain. → **DITOLAK** (`existing().ownerId == request.auth.uid`).

## 3. Verifikasi
Aturan diuji menggunakan `@firebase/eslint-plugin-security-rules` dan audit manual Red Team terhadap kedua belas skenario di atas sebelum ditulis ke `firestore.rules` dan di-deploy.
