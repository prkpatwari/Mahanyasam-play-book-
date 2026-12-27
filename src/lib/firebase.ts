import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Chapter, CloudUser, PlaybookData, Sloka } from '../types/playbook';
import {
  generateSafeId,
  LIMITS,
  sanitizeForFirestore,
  stripLocalOnlyMedia,
  validateImportedPlaybook,
} from '../utils/playbookLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function mapFirebaseUser(user: User | null): CloudUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    emailVerified: user.emailVerified,
  };
}

export function subscribeAuth(callback: (user: CloudUser | null) => void): () => void {
  return onAuthStateChanged(auth, (u) => callback(mapFirebaseUser(u)));
}

export async function signInWithGoogle(): Promise<CloudUser> {
  const result = await signInWithPopup(auth, googleProvider);
  return mapFirebaseUser(result.user)!;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

function buildCleanMediaMap(sloka: Sloka): Record<string, string> {
  return {
    slokaAudioUrl: (sloka.media.slokaAudioUrl || '').slice(0, LIMITS.url),
    slokaAudioName: (sloka.media.slokaAudioUrl ? sloka.media.slokaAudioName || '' : '').slice(0, LIMITS.url),
    pravachanaAudioUrl: (sloka.media.pravachanaAudioUrl || '').slice(0, LIMITS.url),
    pravachanaAudioName: (sloka.media.pravachanaAudioUrl ? sloka.media.pravachanaAudioName || '' : '').slice(0, LIMITS.url),
    imageUrl: (sloka.media.imageUrl || '').slice(0, LIMITS.url),
    imageName: (sloka.media.imageUrl ? sloka.media.imageName || '' : '').slice(0, LIMITS.url),
    videoUrl: (sloka.media.videoUrl || '').slice(0, LIMITS.url),
    videoName: (sloka.media.videoUrl ? sloka.media.videoName || '' : '').slice(0, LIMITS.url),
  };
}

export async function savePlaybookToCloud(playbook: PlaybookData): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with a verified Google account to sync to the cloud.');
  }

  const pbId = playbook.id;
  const pbRef = doc(db, 'playbooks', pbId);

  try {
    const existingSnap = await getDoc(pbRef);
    if (!existingSnap.exists()) {
      await setDoc(pbRef, {
        title: playbook.title.slice(0, LIMITS.playbookTitle),
        subtitle: playbook.subtitle.slice(0, LIMITS.playbookSubtitle),
        ownerId: user.uid,
        version: Math.max(1, playbook.version),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        pbRef,
        {
          title: playbook.title.slice(0, LIMITS.playbookTitle),
          subtitle: playbook.subtitle.slice(0, LIMITS.playbookSubtitle),
          ownerId: existingSnap.data().ownerId,
          version: Math.max(1, playbook.version),
          createdAt: existingSnap.data().createdAt,
          updatedAt: serverTimestamp(),
        },
      );
    }

    // Read existing remote chapter/sloka IDs to clean up deletions
    const chaptersCol = collection(db, 'playbooks', pbId, 'chapters');
    const slokasCol = collection(db, 'playbooks', pbId, 'slokas');
    const [existingChSnap, existingSlSnap] = await Promise.all([
      getDocs(query(chaptersCol, where('ownerId', '==', user.uid), limit(50))),
      getDocs(query(slokasCol, where('ownerId', '==', user.uid), limit(160))),
    ]);

    const existingChDocs = new Map(existingChSnap.docs.map((d) => [d.id, d.data()]));
    const existingSlDocs = new Map(existingSlSnap.docs.map((d) => [d.id, d.data()]));

    const batch = writeBatch(db);
    const activeChapterIds = new Set(playbook.chapters.map((c) => c.id));
    const activeSlokaIds = new Set(playbook.slokas.map((s) => s.id));

    for (const ch of playbook.chapters.slice(0, LIMITS.maxChapters)) {
      const chRef = doc(db, 'playbooks', pbId, 'chapters', ch.id);
      const prev = existingChDocs.get(ch.id);
      batch.set(chRef, {
        playbookId: pbId,
        ownerId: user.uid,
        title: ch.title.slice(0, LIMITS.chapterTitle),
        description: ch.description.slice(0, LIMITS.chapterDescription),
        order: ch.order,
        tables: sanitizeForFirestore(ch.tables.slice(0, LIMITS.maxTables)),
        createdAt: prev?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const [id] of existingChDocs) {
      if (!activeChapterIds.has(id)) {
        batch.delete(doc(db, 'playbooks', pbId, 'chapters', id));
      }
    }

    for (const sl of playbook.slokas.slice(0, LIMITS.maxSlokas)) {
      const slRef = doc(db, 'playbooks', pbId, 'slokas', sl.id);
      const prev = existingSlDocs.get(sl.id);
      batch.set(slRef, {
        playbookId: pbId,
        chapterId: sl.chapterId,
        ownerId: user.uid,
        title: sl.title.slice(0, LIMITS.slokaTitle),
        order: sl.order,
        telugu: sl.telugu.slice(0, LIMITS.scriptText),
        devanagari: sl.devanagari.slice(0, LIMITS.scriptText),
        transliteration: sl.transliteration.slice(0, LIMITS.scriptText),
        meaning: sl.meaning.slice(0, LIMITS.meaningText),
        notes: sl.notes.slice(0, LIMITS.notesText),
        media: buildCleanMediaMap(sl),
        tables: sanitizeForFirestore(sl.tables.slice(0, LIMITS.maxTables)),
        createdAt: prev?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const [id] of existingSlDocs) {
      if (!activeSlokaIds.has(id)) {
        batch.delete(doc(db, 'playbooks', pbId, 'slokas', id));
      }
    }

    await batch.commit();
    return pbId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `playbooks/${pbId}`);
  }
}

export async function loadLatestCloudPlaybook(): Promise<PlaybookData | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  try {
    const q = query(
      collection(db, 'playbooks'),
      where('ownerId', '==', user.uid),
      limit(10),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;

    const pbDoc = snap.docs[0];
    const pbData = pbDoc.data();
    const pbId = pbDoc.id;

    const [chSnap, slSnap] = await Promise.all([
      getDocs(query(collection(db, 'playbooks', pbId, 'chapters'), where('ownerId', '==', user.uid), limit(50))),
      getDocs(query(collection(db, 'playbooks', pbId, 'slokas'), where('ownerId', '==', user.uid), limit(160))),
    ]);

    const chapters: Chapter[] = chSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || 'Chapter'),
        description: String(data.description || ''),
        order: Number(data.order ?? 0),
        tables: Array.isArray(data.tables) ? data.tables : [],
      };
    });

    const slokas: Sloka[] = slSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        chapterId: String(data.chapterId || chapters[0]?.id || ''),
        title: String(data.title || 'Sloka'),
        order: Number(data.order ?? 0),
        telugu: String(data.telugu || ''),
        devanagari: String(data.devanagari || ''),
        transliteration: String(data.transliteration || ''),
        meaning: String(data.meaning || ''),
        notes: String(data.notes || ''),
        media: data.media && typeof data.media === 'object' ? data.media : {},
        tables: Array.isArray(data.tables) ? data.tables : [],
      };
    });

    return validateImportedPlaybook({
      id: pbId,
      title: pbData.title,
      subtitle: pbData.subtitle,
      version: pbData.version,
      chapters,
      slokas,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'playbooks');
  }
}

export async function publishSharedSnapshot(playbook: PlaybookData): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with Google to publish a cloud share link.');
  }

  const clean = stripLocalOnlyMedia(playbook);
  const shareId = generateSafeId('share');
  const path = `sharedPlaybooks/${shareId}`;

  try {
    await setDoc(doc(db, 'sharedPlaybooks', shareId), {
      ownerId: user.uid,
      title: clean.title.slice(0, LIMITS.playbookTitle),
      subtitle: clean.subtitle.slice(0, LIMITS.playbookSubtitle),
      chapters: sanitizeForFirestore(clean.chapters.slice(0, LIMITS.maxChapters)),
      slokas: sanitizeForFirestore(
        clean.slokas.slice(0, LIMITS.maxSlokas).map((s) => ({
          ...s,
          media: buildCleanMediaMap(s),
        })),
      ),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return shareId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchSharedSnapshot(shareId: string): Promise<PlaybookData | null> {
  const path = `sharedPlaybooks/${shareId}`;
  try {
    const snap = await getDoc(doc(db, 'sharedPlaybooks', shareId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return validateImportedPlaybook({
      id: `shared_${shareId}`,
      title: data.title,
      subtitle: data.subtitle,
      version: 1,
      chapters: data.chapters,
      slokas: data.slokas,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
