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
  enableNetwork,
  disableNetwork,
  setLogLevel,
  type Firestore,
  type FirestoreSettings,
  type QueryConstraint,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
const configuredDbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;

function createFirestoreInstance(): Firestore {
  const isBrowser = typeof window !== 'undefined';
  if (isBrowser) {
    // Suppress noisy internal WebChannel OnlineStateTracker console.error logs on
    // transient mobile/iframe network hiccups; real operation errors are still
    // surfaced through handleFirestoreError() and explicit catch handlers.
    setLogLevel('silent');
  }
  try {
    const settings: FirestoreSettings = isBrowser
      ? {
          // Use modern Fetch streaming by default and auto-detect buffering proxies
          // instead of forcing legacy XHR long-polling on every request.
          experimentalAutoDetectLongPolling: true,
          ignoreUndefinedProperties: true,
        }
      : {
          ignoreUndefinedProperties: true,
        };
    return initializeFirestore(app, settings, configuredDbId);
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

let firestoreNetworkPaused = false;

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
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  if (firestoreNetworkPaused) {
    const recovered = await validateFirestoreConnection();
    if (!recovered) return;
  }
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

let connectionCheckPromise: Promise<boolean> | null = null;
let networkListenersBound = false;
let visibilityDeferredBound = false;

/**
 * Lightweight HTTP 200 pre-warm probe against Firestore's batchGet REST endpoint.
 * Warms DNS/TLS/HTTP2 and the Firestore Enterprise backend before the WebChannel
 * Listen stream starts its 10-second OnlineState timeout, and detects blocked/offline
 * networks cleanly without triggering 404 or 10s SDK timeout console errors.
 */
async function probeFirestoreReachability(timeoutMs: number = 4500): Promise<boolean> {
  if (typeof fetch !== 'function') return true;
  const projectId = (firebaseConfig as { projectId?: string }).projectId;
  const apiKey = (firebaseConfig as { apiKey?: string }).apiKey;
  if (!projectId || !apiKey) return true;

  const dbSegment = configuredDbId || '(default)';
  const docPath = `projects/${projectId}/databases/${dbSegment}/documents/test/connection`;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbSegment)}/documents:batchGet?key=${encodeURIComponent(apiKey)}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documents: [docPath] }),
      signal: controller?.signal,
    });
    // 200 (found/missing), 401/403 (rules responded) all prove backend reachability
    return res.status < 500;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function validateFirestoreConnection(): Promise<boolean> {
  if (typeof window !== 'undefined' && !networkListenersBound) {
    networkListenersBound = true;
    let onlineReconnectTimer: number | null = null;
    window.addEventListener('offline', () => {
      if (onlineReconnectTimer !== null) {
        window.clearTimeout(onlineReconnectTimer);
        onlineReconnectTimer = null;
      }
      firestoreNetworkPaused = true;
      void disableNetwork(db).catch(() => {});
    });
    window.addEventListener('online', () => {
      // Allow browser/mobile radio routes a brief settle window before probing Firestore
      if (onlineReconnectTimer !== null) {
        window.clearTimeout(onlineReconnectTimer);
      }
      onlineReconnectTimer = window.setTimeout(() => {
        onlineReconnectTimer = null;
        void validateFirestoreConnection();
      }, 900);
    });
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    firestoreNetworkPaused = true;
    void disableNetwork(db).catch(() => {});
    return false;
  }

  // Defer startup probe if the tab is backgrounded so browser timer/network throttling
  // does not trigger a false 10-second Firestore backend timeout.
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    if (!visibilityDeferredBound) {
      visibilityDeferredBound = true;
      const onVisible = () => {
        if (document.visibilityState === 'visible') {
          document.removeEventListener('visibilitychange', onVisible);
          visibilityDeferredBound = false;
          void validateFirestoreConnection();
        }
      };
      document.addEventListener('visibilitychange', onVisible);
    }
    return false;
  }

  if (connectionCheckPromise) {
    return connectionCheckPromise;
  }

  connectionCheckPromise = (async () => {
    // 1. Pre-warm DNS/TLS/HTTP2 and verify Firestore is reachable via HTTP 200 batchGet
    const reachable = await probeFirestoreReachability(4500);
    if (!reachable) {
      firestoreNetworkPaused = true;
      await disableNetwork(db).catch(() => {});
      return false;
    }

    if (firestoreNetworkPaused) {
      await enableNetwork(db).catch(() => {});
      firestoreNetworkPaused = false;
    }

    // 2. Validate SDK server connectivity with a single automatic retry on transient
    // transport resets (`unavailable`) before pausing network for offline resilience.
    const attemptServerRead = async (): Promise<void> => {
      let guardTimer: ReturnType<typeof setTimeout> | null = null;
      let timedOut = false;
      try {
        await Promise.race([
          getDocFromServer(doc(db, 'test', 'connection')).catch((err) => {
            if (timedOut) return null;
            throw err;
          }),
          new Promise<never>((_, reject) => {
            guardTimer = setTimeout(() => {
              timedOut = true;
              reject(new Error('firestore-connect-guard-timeout'));
            }, 8500);
          }),
        ]);
      } finally {
        if (guardTimer) clearTimeout(guardTimer);
      }
    };

    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await attemptServerRead();
          firestoreNetworkPaused = false;
          return true;
        } catch (error) {
          const code = (error as { code?: string })?.code || '';
          const message = error instanceof Error ? error.message : String(error);
          if (code === 'permission-denied') {
            // Server responded immediately (rules blocked /test/connection as expected) — backend is reachable.
            firestoreNetworkPaused = false;
            return true;
          }
          const isTransient =
            code === 'unavailable' ||
            message.includes('the client is offline') ||
            message === 'firestore-connect-guard-timeout';
          if (attempt === 0 && isTransient) {
            await new Promise((r) => setTimeout(r, 800));
            continue;
          }
          if (isTransient) {
            firestoreNetworkPaused = true;
            await disableNetwork(db).catch(() => {});
          }
          return false;
        }
      }
      return false;
    } finally {
      connectionCheckPromise = null;
    }
  })();

  return connectionCheckPromise;
}
