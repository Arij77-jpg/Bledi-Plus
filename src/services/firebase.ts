/**
 * Production Firebase Configuration & Hardened Initialization
 *
 * Uses `expo-secure-store` (chunked Keychain/Keystore adapter) via Firebase Auth's
 * `getReactNativePersistence` instead of plaintext AsyncStorage.
 */

import { Platform } from 'react-native';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { secureStorage } from './secureStorage';

const env = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

/**
 * True once `.env` holds a Firebase project (see `.env.example`).
 * Otherwise the app runs in demo mode: data stays in memory and any password works.
 * With live Firebase credentials, demo sign-in is disabled.
 */
export const isFirebaseConfigured: boolean = Boolean(env.apiKey && env.projectId && env.appId);

export const firebaseConfig = isFirebaseConfigured
  ? env
  : { apiKey: 'demo-key', projectId: 'demo-bledi', appId: 'demo-app' };

/** `firestore` works on the free plan; `storage` needs the Blaze plan. */
export const usesFirebaseStorage: boolean = process.env.EXPO_PUBLIC_PHOTO_STORAGE === 'storage';

// Singleton pattern: Avoid re-initializing the Firebase app on React Native Fast Refresh
const app: FirebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

/**
 * Hardware-backed React Native auth persistence via expo-secure-store.
 * On Web, Firebase defaults to secure IndexedDB/session persistence.
 */
let auth: firebaseAuth.Auth;
const getReactNativePersistence = (firebaseAuth as any).getReactNativePersistence;

if (Platform.OS !== 'web' && typeof getReactNativePersistence === 'function') {
  try {
    auth = firebaseAuth.initializeAuth(app, {
      persistence: getReactNativePersistence(secureStorage),
    });
  } catch {
    // Fallback when auth was already initialized during Fast Refresh
    auth = firebaseAuth.getAuth(app);
  }
} else {
  auth = firebaseAuth.getAuth(app);
}

const db: Firestore = getFirestore(app);
const storage: FirebaseStorage = getStorage(app);

export { app, auth, db, storage };
