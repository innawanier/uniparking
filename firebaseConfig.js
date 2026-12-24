// Paste your Firebase web app config here (see README: "Set up Firebase").
// Until you do, the app runs in Demo mode: car park counts are saved on this phone only.

export const firebaseConfig = {
  apiKey: 'AIzaSyBLTPAdQcL_WphsDy5ssZsZi82FtayoI48',
  authDomain: 'uniparking-6371c.firebaseapp.com',
  projectId: 'uniparking-6371c',
  storageBucket: 'uniparking-6371c.firebasestorage.app',
  messagingSenderId: '657817597555',
  appId: '1:657817597555:web:d124d57159f1c6eecf5c06',
};

export const isFirebaseConfigured = () =>
  !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('PASTE') && !firebaseConfig.projectId.startsWith('PASTE');
