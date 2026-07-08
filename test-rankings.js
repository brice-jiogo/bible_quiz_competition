const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, limit } = require('firebase/firestore');

// I need to use firebase admin or fetch? I can't easily connect without credentials.
