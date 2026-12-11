import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  collection,
  doc,
  query,
  where,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  getDocFromServer,
  type Firestore,
  type QueryConstraint,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
const configuredDbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      configuredDbId
    );
  } catch {
    return configuredDbId ? getFirestore(app, configuredDbId) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();
export const googleAuthProvider = new GoogleAuthProvider();

export {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  collection,
  doc,
  query,
  where,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
};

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
    institutionId?: string | null;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  tenantId?: string
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      institutionId: tenantId,
    },
    operationType,
    path,
  };
  console.error('Firestore Tenant Security Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Creates a tenant-filtered Firestore query that is strictly enforced on both
 * client and through Firestore Security Rules (where institution_id == tenantId)
 */
export function createTenantQuery(
  collectionName: string,
  tenantId: string,
  ...additionalConstraints: QueryConstraint[]
) {
  const colRef = collection(db, collectionName);
  return query(colRef, where('institution_id', '==', tenantId), ...additionalConstraints);
}

/**
 * Syncs user profile document to /users/{uid} in Firestore with their bound institution_id
 */
export async function syncUserProfileToFirestore(
  uid: string,
  userData: {
    email: string;
    role: string;
    institution_id: string;
    name?: string;
  }
) {
  try {
    const userRef = doc(db, 'users', uid);
    const boundedEmail = (userData.email || '').trim().slice(0, 200);
    const boundedRole = (userData.role || 'student').trim().slice(0, 40);
    const boundedInstId = (userData.institution_id || '').trim().slice(0, 64);
    const boundedName = (userData.name || '').trim().slice(0, 200);

    if (!boundedInstId) {
      return;
    }

    await setDoc(userRef, {
      uid: uid.slice(0, 128),
      email: boundedEmail,
      role: boundedRole,
      institution_id: boundedInstId,
      name: boundedName,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (error) {
    console.warn('Note: Could not sync user profile to Firestore (using local/fallback store):', error);
  }
}

export async function validateFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    const message = error instanceof Error ? error.message : String(error);
    if (code === 'permission-denied') {
      // Server responded immediately (rules blocked /test/connection as expected) — backend is reachable.
      return true;
    }
    if (message.includes('the client is offline') || code === 'unavailable') {
      console.warn('Firestore client is currently in offline/cached mode.');
    }
    return false;
  }
}
