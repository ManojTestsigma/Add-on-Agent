import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey:     process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || "battlecard-nine.vercel.app",
  projectId:  process.env.REACT_APP_FIREBASE_PROJECT_ID,
  appId:      process.env.REACT_APP_FIREBASE_APP_ID,
};

// Only initialise once (handles HMR reloads) and only if config is present
const app = firebaseConfig.apiKey
  ? (getApps().length ? getApps()[0] : initializeApp(firebaseConfig))
  : null;

export const auth     = app ? getAuth(app) : null;
export const provider = (() => {
  const p = new GoogleAuthProvider();
  return p;
})();
