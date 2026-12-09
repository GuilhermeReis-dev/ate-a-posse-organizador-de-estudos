// Firebase do app (opcional). A configuração vem do .env.local (VITE_FB_*); sem ela o app não toca no Firebase
// e funciona só neste aparelho.
// Firestore com cache no aparelho: funciona sem internet e sincroniza quando a conexão volta.

import { initializeApp } from 'firebase/app';
import { Auth, deleteUser, getAuth, GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup, signOut } from 'firebase/auth';
import { Firestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

export const firebaseConfigurado = Boolean(import.meta.env.VITE_FB_API_KEY && import.meta.env.VITE_FB_PROJECT_ID);

let auth: Auth | null = null;
let db: Firestore | null = null;

if (firebaseConfigurado) {
  const app = initializeApp({
    apiKey: import.meta.env.VITE_FB_API_KEY,
    authDomain: import.meta.env.VITE_FB_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FB_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FB_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FB_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FB_APP_ID,
  });
  auth = getAuth(app);
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
}

export { auth, db };

const SEM_FIREBASE = 'Sincronização desligada: este app ainda não tem um Firebase configurado.';

export const entrarComGoogle = async () => {
  if (!auth) throw new Error(SEM_FIREBASE);
  return signInWithPopup(auth, new GoogleAuthProvider());
};
export const sair = async () => {
  if (!auth) return;
  return signOut(auth);
};

/** Pede ao Google para confirmar a conta de novo (janela). Lança se falhar ou se a pessoa fechar a janela. */
export const confirmarIdentidade = async () => {
  if (!auth || !auth.currentUser) throw new Error(SEM_FIREBASE);
  await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider());
};
/** Apaga o cadastro de login (Firebase Authentication) deste app. Já encerra a sessão. */
export const apagarCadastro = async () => {
  if (!auth || !auth.currentUser) throw new Error(SEM_FIREBASE);
  await deleteUser(auth.currentUser);
};
