import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDh4IYasqOEQdDHocjj82bTRJjYADwI8YI",
  authDomain: "maicosmetics-db.firebaseapp.com",
  databaseURL: "https://maicosmetics-db-default-rtdb.firebaseio.com",
  projectId: "maicosmetics-db",
  storageBucket: "maicosmetics-db.firebasestorage.app",
  messagingSenderId: "255587510807",
  appId: "1:255587510807:web:1c4b6e7f73b6fb01160a52"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app);