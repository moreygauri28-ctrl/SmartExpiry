import { initializeApp } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

const firebaseConfig = {

    apiKey: "AIzaSyAEhZo966seRpe15F6qlKCtlO0w6-xTW7M",

    authDomain:
        "smartexpiry-1ae24.firebaseapp.com",

    projectId:
        "smartexpiry-1ae24",

    storageBucket:
        "smartexpiry-1ae24.firebasestorage.app",

    messagingSenderId:
        "1035471124550",

    appId:
        "1:1035471124550:web:837796e8904cbeb0beb247",

    measurementId:
        "G-NBDLLGPPLG"
};
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);