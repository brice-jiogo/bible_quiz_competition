import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBr-lYKPVZMQUZB2d-CPFNFtMe15sBXwUw",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "biblequiz-5a951.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "biblequiz-5a951",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "biblequiz-5a951.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "210436122745",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:210436122745:web:6818fe4175d1e906f94ca8",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
