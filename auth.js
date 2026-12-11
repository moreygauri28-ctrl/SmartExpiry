
import { auth } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const showSignup = document.getElementById("showSignup");
const showLogin = document.getElementById("showLogin");

const message = document.getElementById("message");

// Switch to registration form
showSignup.addEventListener("click", () => {
    loginForm.style.display = "none";
    signupForm.style.display = "block";
    message.textContent = "";
});

// Switch to login form
showLogin.addEventListener("click", () => {
    signupForm.style.display = "none";
    loginForm.style.display = "block";
    message.textContent = "";
});

// Register new user
signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("signupEmail").value;
    const password = document.getElementById("signupPassword").value;

    try {
        message.style.color = "green";
        message.textContent = "Creating account...";

        await createUserWithEmailAndPassword(auth, email, password);

        window.location.href = "index.html";

    } catch (error) {
        message.style.color = "red";
        message.textContent = error.message;
    }
});

// Login existing user
loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value;
    const password = document.getElementById("loginPassword").value;

    try {
        message.style.color = "green";
        message.textContent = "Logging in...";

        await signInWithEmailAndPassword(auth, email, password);

        window.location.href = "index.html";

    } catch (error) {
        message.style.color = "red";
        message.textContent = error.message;
    }
});

// If already logged in, open dashboard
onAuthStateChanged(auth, (user) => {
    if (user) {
        window.location.href = "index.html";
    }
});
