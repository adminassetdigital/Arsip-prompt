import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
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
  type LegacyPromptRecord,
  type ProjectInput,
  type ProjectRecord,
  type PromptCategory,
  type PromptEntryInput,
  type PromptEntryRecord,
  PROMPT_LIMITS,
  sanitizeCollectionName,
  sanitizeEntryInput,
  sanitizeProjectInput,
  STARTER_PROJECTS,
} from './schema';

const PROJECTS_COL = 'projects';
const ENTRIES_SUBCOL = 'entries';
const COLLECTIONS_COL = 'collections';
const LEGACY_PROMPTS_COL = 'prompts';

export function subscribeProjects(
  uid: string,
  onData: (projects: ProjectRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, PROJECTS_COL),
    where('ownerId', '==', uid),
    limit(100),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ProjectRecord[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          ownerId: String(d.ownerId ?? ''),
          title: String(d.title ?? ''),
          description: String(d.description ?? ''),
          category: (d.category as PromptCategory) ?? 'Umum',
          targetModel: String(d.targetModel ?? ''),
          collectionId: String(d.collectionId ?? ''),
          tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
          isFavorite: Boolean(d.isFavorite),
          promptCount: typeof d.promptCount === 'number' ? d.promptCount : 0,
          usageCount: typeof d.usageCount === 'number' ? d.usageCount : 0,
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PROJECTS_COL);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function fetchProjectEntries(
  uid: string,
  projectId: string,
): Promise<PromptEntryRecord[]> {
  const path = `${PROJECTS_COL}/${projectId}/${ENTRIES_SUBCOL}`;
  try {
    const q = query(
      collection(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL),
      where('ownerId', '==', uid),
      limit(PROMPT_LIMITS.PROJECT_ENTRIES_MAX),
    );
    const snap = await getDocs(q);
    const items: PromptEntryRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId ?? ''),
        projectId: String(d.projectId ?? projectId),
        title: String(d.title ?? ''),
        description: String(d.description ?? ''),
        content: String(d.content ?? ''),
        order: typeof d.order === 'number' ? d.order : 0,
        usageCount: typeof d.usageCount === 'number' ? d.usageCount : 0,
        createdAt: d.createdAt ?? null,
        updatedAt: d.updatedAt ?? null,
      };
    });
    items.sort((a, b) => a.order - b.order);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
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

export async function createProjectWithEntries(
  uid: string,
  input: ProjectInput,
): Promise<string> {
  const cleaned = sanitizeProjectInput(input);
  if (cleaned.title.length < PROMPT_LIMITS.TITLE_MIN) {
    throw new Error('Nama project wajib diisi.');
  }
  if (cleaned.entries.length < 1) {
    throw new Error('Project minimal harus berisi 1 prompt.');
  }
  for (let i = 0; i < cleaned.entries.length; i += 1) {
    const e = cleaned.entries[i];
    if (e.title.length < PROMPT_LIMITS.TITLE_MIN) {
      throw new Error(`Judul untuk Prompt #${i + 1} wajib diisi.`);
    }
    if (e.content.length < PROMPT_LIMITS.CONTENT_MIN) {
      throw new Error(`Isi untuk Prompt #${i + 1} wajib diisi.`);
    }
  }

  try {
    const batch = writeBatch(db);
    const projectRef = doc(collection(db, PROJECTS_COL));

    batch.set(projectRef, {
      ownerId: uid,
      title: cleaned.title,
      description: cleaned.description,
      category: cleaned.category,
      targetModel: cleaned.targetModel,
      collectionId: cleaned.collectionId,
      tags: cleaned.tags,
      isFavorite: Boolean(input.isFavorite),
      promptCount: cleaned.entries.length,
      usageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    cleaned.entries.forEach((entry, index) => {
      const entryRef = doc(collection(db, PROJECTS_COL, projectRef.id, ENTRIES_SUBCOL));
      batch.set(entryRef, {
        ownerId: uid,
        projectId: projectRef.id,
        title: entry.title,
        description: entry.description,
        content: entry.content,
        order: index,
        usageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    return projectRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, PROJECTS_COL);
  }
}

export async function updateProjectWithEntries(
  uid: string,
  projectId: string,
  input: ProjectInput,
  existingEntryIds: string[],
): Promise<void> {
  const cleaned = sanitizeProjectInput(input);
  if (cleaned.title.length < PROMPT_LIMITS.TITLE_MIN) {
    throw new Error('Nama project wajib diisi.');
  }
  if (cleaned.entries.length < 1) {
    throw new Error('Project minimal harus berisi 1 prompt.');
  }
  for (let i = 0; i < cleaned.entries.length; i += 1) {
    const e = cleaned.entries[i];
    if (e.title.length < PROMPT_LIMITS.TITLE_MIN) {
      throw new Error(`Judul untuk Prompt #${i + 1} wajib diisi.`);
    }
    if (e.content.length < PROMPT_LIMITS.CONTENT_MIN) {
      throw new Error(`Isi untuk Prompt #${i + 1} wajib diisi.`);
    }
  }

  const path = `${PROJECTS_COL}/${projectId}`;
  try {
    const batch = writeBatch(db);
    const keptIds = new Set<string>();

    batch.update(doc(db, PROJECTS_COL, projectId), {
      title: cleaned.title,
      description: cleaned.description,
      category: cleaned.category,
      targetModel: cleaned.targetModel,
      collectionId: cleaned.collectionId,
      tags: cleaned.tags,
      promptCount: cleaned.entries.length,
      updatedAt: serverTimestamp(),
    });

    cleaned.entries.forEach((entry, index) => {
      if (entry.id && existingEntryIds.includes(entry.id)) {
        keptIds.add(entry.id);
        batch.update(doc(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL, entry.id), {
          title: entry.title,
          description: entry.description,
          content: entry.content,
          order: index,
          updatedAt: serverTimestamp(),
        });
      } else {
        const newEntryRef = doc(collection(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL));
        batch.set(newEntryRef, {
          ownerId: uid,
          projectId,
          title: entry.title,
          description: entry.description,
          content: entry.content,
          order: index,
          usageCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    for (const oldId of existingEntryIds) {
      if (!keptIds.has(oldId)) {
        batch.delete(doc(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL, oldId));
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addEntryToProject(
  uid: string,
  projectId: string,
  entryInput: PromptEntryInput,
  nextOrder: number,
  currentPromptCount: number,
): Promise<string> {
  const cleaned = sanitizeEntryInput(entryInput);
  if (cleaned.title.length < PROMPT_LIMITS.TITLE_MIN) {
    throw new Error('Judul prompt wajib diisi.');
  }
  if (cleaned.content.length < PROMPT_LIMITS.CONTENT_MIN) {
    throw new Error('Isi prompt wajib diisi.');
  }
  if (currentPromptCount >= PROMPT_LIMITS.PROJECT_ENTRIES_MAX) {
    throw new Error(`Maksimal ${PROMPT_LIMITS.PROJECT_ENTRIES_MAX} prompt dalam satu project.`);
  }

  const path = `${PROJECTS_COL}/${projectId}/${ENTRIES_SUBCOL}`;
  try {
    const batch = writeBatch(db);
    const entryRef = doc(collection(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL));

    batch.set(entryRef, {
      ownerId: uid,
      projectId,
      title: cleaned.title,
      description: cleaned.description,
      content: cleaned.content,
      order: Math.min(nextOrder, PROMPT_LIMITS.ORDER_MAX),
      usageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, PROJECTS_COL, projectId), {
      promptCount: Math.min(currentPromptCount + 1, PROMPT_LIMITS.PROJECT_ENTRIES_MAX),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return entryRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteEntryFromProject(
  projectId: string,
  entryId: string,
  remainingOrderedEntries: PromptEntryRecord[],
): Promise<void> {
  const path = `${PROJECTS_COL}/${projectId}/${ENTRIES_SUBCOL}/${entryId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL, entryId));

    remainingOrderedEntries.forEach((item, index) => {
      if (item.order !== index) {
        batch.update(doc(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL, item.id), {
          order: index,
          updatedAt: serverTimestamp(),
        });
      }
    });

    batch.update(doc(db, PROJECTS_COL, projectId), {
      promptCount: remainingOrderedEntries.length,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleProjectFavorite(
  projectId: string,
  nextFavorite: boolean,
): Promise<void> {
  const path = `${PROJECTS_COL}/${projectId}`;
  try {
    await updateDoc(doc(db, PROJECTS_COL, projectId), {
      isFavorite: nextFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementEntryAndProjectUsage(
  projectId: string,
  entryId: string,
): Promise<void> {
  const path = `${PROJECTS_COL}/${projectId}/${ENTRIES_SUBCOL}/${entryId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL, entryId), {
      usageCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, PROJECTS_COL, projectId), {
      usageCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectWithEntries(
  projectId: string,
  entryIds: string[],
): Promise<void> {
  const path = `${PROJECTS_COL}/${projectId}`;
  try {
    const batch = writeBatch(db);
    for (const entryId of entryIds) {
      batch.delete(doc(db, PROJECTS_COL, projectId, ENTRIES_SUBCOL, entryId));
    }
    batch.delete(doc(db, PROJECTS_COL, projectId));
    await batch.commit();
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
  projectIdsToUnlink: string[],
): Promise<void> {
  const path = `${COLLECTIONS_COL}/${collectionId}`;
  try {
    const batch = writeBatch(db);
    for (const projectId of projectIdsToUnlink) {
      batch.update(doc(db, PROJECTS_COL, projectId), {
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

export async function seedStarterProjects(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const sample of STARTER_PROJECTS) {
      const cleaned = sanitizeProjectInput(sample);
      const projectRef = doc(collection(db, PROJECTS_COL));

      batch.set(projectRef, {
        ownerId: uid,
        title: cleaned.title,
        description: cleaned.description,
        category: cleaned.category,
        targetModel: cleaned.targetModel,
        collectionId: '',
        tags: cleaned.tags,
        isFavorite: false,
        promptCount: cleaned.entries.length,
        usageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      cleaned.entries.forEach((entry, index) => {
        const entryRef = doc(collection(db, PROJECTS_COL, projectRef.id, ENTRIES_SUBCOL));
        batch.set(entryRef, {
          ownerId: uid,
          projectId: projectRef.id,
          title: entry.title,
          description: entry.description,
          content: entry.content,
          order: index,
          usageCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, PROJECTS_COL);
  }
}

export async function fetchLegacyPrompts(uid: string): Promise<LegacyPromptRecord[]> {
  try {
    const q = query(
      collection(db, LEGACY_PROMPTS_COL),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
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
      };
    });
  } catch {
    return [];
  }
}

export async function migrateLegacyPromptsToProjects(
  uid: string,
  legacyPrompts: LegacyPromptRecord[],
): Promise<number> {
  if (legacyPrompts.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const legacy of legacyPrompts) {
      const projectRef = doc(collection(db, PROJECTS_COL));
      batch.set(projectRef, {
        ownerId: uid,
        title: legacy.title.slice(0, PROMPT_LIMITS.TITLE_MAX) || 'Project Tanpa Judul',
        description: legacy.description.slice(0, PROMPT_LIMITS.DESCRIPTION_MAX),
        category: legacy.category,
        targetModel: legacy.targetModel.slice(0, PROMPT_LIMITS.TARGET_MODEL_MAX),
        collectionId: legacy.collectionId,
        tags: legacy.tags.slice(0, PROMPT_LIMITS.TAGS_MAX_COUNT),
        isFavorite: legacy.isFavorite,
        promptCount: 1,
        usageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const entryRef = doc(collection(db, PROJECTS_COL, projectRef.id, ENTRIES_SUBCOL));
      batch.set(entryRef, {
        ownerId: uid,
        projectId: projectRef.id,
        title: legacy.title.slice(0, PROMPT_LIMITS.TITLE_MAX) || 'Prompt 1',
        description: legacy.description.slice(0, PROMPT_LIMITS.DESCRIPTION_MAX),
        content: legacy.content.slice(0, PROMPT_LIMITS.CONTENT_MAX),
        order: 0,
        usageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.delete(doc(db, LEGACY_PROMPTS_COL, legacy.id));
    }
    await batch.commit();
    return legacyPrompts.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PROJECTS_COL);
  }
}
