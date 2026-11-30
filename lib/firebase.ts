import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// Firebase Client Configuration
// You can provide these either via NEXT_PUBLIC_FIREBASE_* environment variables or paste your firebaseConfig object here.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyAyEGzWN03FsjvQ40TXgRwefQIiUmZF624",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "healthcare-plus-9ede6.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "healthcare-plus-9ede6",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "healthcare-plus-9ede6.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "256519686506",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:256519686506:web:dea8270fa57293fd45bd13",
};

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export default app;
