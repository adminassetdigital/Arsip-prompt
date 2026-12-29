import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  type CollectionRecord,
  type PromptCategory,
  type PromptInput,
  type PromptRecord,
  PROMPT_LIMITS,
  sanitizeCollectionName,
  sanitizePromptInput,
  STARTER_PROMPTS,
} from './schema';

const PROMPTS_COL = 'prompts';
const COLLECTIONS_COL = 'collections';

export function subscribePrompts(
  uid: string,
  onData: (prompts: PromptRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, PROMPTS_COL),
    where('ownerId', '==', uid),
    limit(200),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PromptRecord[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          ownerId: String(d.ownerId ?? ''),
          title: String(d.title ?? ''),
          content: String(d.content ?? ''),
          description: String(d.description ?? ''),
          category: (d.category as PromptCategory) ?? 'Umum',
          targetModel: String(d.targetModel ?? ''),
          collectionId: String(d.collectionId ?? ''),
          tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
          isFavorite: Boolean(d.isFavorite),
          usageCount: typeof d.usageCount === 'number' ? d.usageCount : 0,
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PROMPTS_COL);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeCollections(
  uid: string,
  onData: (collections: CollectionRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, COLLECTIONS_COL),
    where('ownerId', '==', uid),
    limit(50),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: CollectionRecord[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          ownerId: String(d.ownerId ?? ''),
          name: String(d.name ?? ''),
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        };
      });
      items.sort((a, b) => a.name.localeCompare(b.name, 'id'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTIONS_COL);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createPrompt(uid: string, input: PromptInput): Promise<string> {
  const cleaned = sanitizePromptInput(input);
  if (cleaned.title.length < PROMPT_LIMITS.TITLE_MIN) {
    throw new Error('Judul prompt tidak boleh kosong.');
  }
  if (cleaned.content.length < PROMPT_LIMITS.CONTENT_MIN) {
    throw new Error('Isi prompt tidak boleh kosong.');
  }

  try {
    const docRef = await addDoc(collection(db, PROMPTS_COL), {
      ownerId: uid,
      title: cleaned.title,
      content: cleaned.content,
      description: cleaned.description,
      category: cleaned.category,
      targetModel: cleaned.targetModel,
      collectionId: cleaned.collectionId,
      tags: cleaned.tags,
      isFavorite: Boolean(input.isFavorite),
      usageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, PROMPTS_COL);
  }
}

export async function updatePrompt(promptId: string, input: PromptInput): Promise<void> {
  const cleaned = sanitizePromptInput(input);
  if (cleaned.title.length < PROMPT_LIMITS.TITLE_MIN) {
    throw new Error('Judul prompt tidak boleh kosong.');
  }
  if (cleaned.content.length < PROMPT_LIMITS.CONTENT_MIN) {
    throw new Error('Isi prompt tidak boleh kosong.');
  }

  const path = `${PROMPTS_COL}/${promptId}`;
  try {
    await updateDoc(doc(db, PROMPTS_COL, promptId), {
      title: cleaned.title,
      content: cleaned.content,
      description: cleaned.description,
      category: cleaned.category,
      targetModel: cleaned.targetModel,
      collectionId: cleaned.collectionId,
      tags: cleaned.tags,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePromptFavorite(
  promptId: string,
  nextFavorite: boolean,
): Promise<void> {
  const path = `${PROMPTS_COL}/${promptId}`;
  try {
    await updateDoc(doc(db, PROMPTS_COL, promptId), {
      isFavorite: nextFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementPromptUsage(promptId: string): Promise<void> {
  const path = `${PROMPTS_COL}/${promptId}`;
  try {
    await updateDoc(doc(db, PROMPTS_COL, promptId), {
      usageCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePrompt(promptId: string): Promise<void> {
  const path = `${PROMPTS_COL}/${promptId}`;
  try {
    await deleteDoc(doc(db, PROMPTS_COL, promptId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCollection(uid: string, rawName: string): Promise<string> {
  const name = sanitizeCollectionName(rawName);
  if (name.length < PROMPT_LIMITS.COLLECTION_NAME_MIN) {
    throw new Error('Nama koleksi tidak boleh kosong.');
  }

  try {
    const docRef = await addDoc(collection(db, COLLECTIONS_COL), {
      ownerId: uid,
      name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS_COL);
  }
}

export async function renameCollection(collectionId: string, rawName: string): Promise<void> {
  const name = sanitizeCollectionName(rawName);
  if (name.length < PROMPT_LIMITS.COLLECTION_NAME_MIN) {
    throw new Error('Nama koleksi tidak boleh kosong.');
  }

  const path = `${COLLECTIONS_COL}/${collectionId}`;
  try {
    await updateDoc(doc(db, COLLECTIONS_COL, collectionId), {
      name,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCollectionAndUnlink(
  collectionId: string,
  promptIdsToUnlink: string[],
): Promise<void> {
  const path = `${COLLECTIONS_COL}/${collectionId}`;
  try {
    const batch = writeBatch(db);
    for (const promptId of promptIdsToUnlink) {
      batch.update(doc(db, PROMPTS_COL, promptId), {
        collectionId: '',
        updatedAt: serverTimestamp(),
      });
    }
    batch.delete(doc(db, COLLECTIONS_COL, collectionId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterPrompts(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const sample of STARTER_PROMPTS) {
      const cleaned = sanitizePromptInput(sample);
      const docRef = doc(collection(db, PROMPTS_COL));
      batch.set(docRef, {
        ownerId: uid,
        title: cleaned.title,
        content: cleaned.content,
        description: cleaned.description,
        category: cleaned.category,
        targetModel: cleaned.targetModel,
        collectionId: '',
        tags: cleaned.tags,
        isFavorite: false,
        usageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, PROMPTS_COL);
  }
}
