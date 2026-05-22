// Firebase Version 10.8.1 ESM SDKs
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut, 
    onAuthStateChanged,
    updateProfile,
    GoogleAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    getDocs, 
    doc, 
    updateDoc,
    setDoc, 
    getDoc, 
    query, 
    where,
    orderBy,
    deleteDoc,
    arrayUnion,
    arrayRemove,
    onSnapshot,
    writeBatch
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { 
    getStorage, 
    ref, 
    uploadBytes, 
    getDownloadURL 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyDFgUsUxWdL1FZuVJGSbAcVKCOcCrQmOSQ",
  authDomain: "rangpreet-a4f0b.firebaseapp.com",
  projectId: "rangpreet-a4f0b",
  storageBucket: "rangpreet-a4f0b.firebasestorage.app",
  messagingSenderId: "861578363585",
  appId: "1:861578363585:web:30f235a2448bc4883f0a40",
  measurementId: "G-QR9H53P6TH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

auth.useDeviceLanguage(); // Ensures SMS arrives in correct language if possible

export { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut, 
    onAuthStateChanged,
    updateProfile,
    GoogleAuthProvider,
    signInWithPopup,
    collection, 
    addDoc, 
    getDocs, 
    doc, 
    updateDoc,
    setDoc, 
    getDoc,
    query,
    where,
    orderBy,
    deleteDoc,
    arrayUnion,
    arrayRemove,
    onSnapshot,
    writeBatch,
    ref, 
    uploadBytes, 
    getDownloadURL 
};
