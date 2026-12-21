import { auth } from "./firebase.js";
import { signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { ADMIN_EMAIL } from "./firebase-config.js";

const form = document.querySelector("#loginForm");
const status = document.querySelector("#loginStatus");
onAuthStateChanged(auth, user => {
  if (user && user.email === ADMIN_EMAIL) location.replace("dashboard.html");
});
form.addEventListener("submit", async e => {
  e.preventDefault();
  status.textContent = "Signing in…";
  try {
    const credential = await signInWithEmailAndPassword(auth, document.querySelector("#email").value.trim(), document.querySelector("#password").value);
    if (credential.user.email !== ADMIN_EMAIL) {
      status.textContent = "এই account-টি admin হিসেবে অনুমোদিত নয়।";
      await auth.signOut();
      return;
    }
    location.href = "dashboard.html";
  } catch (error) {
    status.textContent = error.code === "auth/invalid-credential" ? "Email বা password সঠিক নয়।" : error.message;
  }
});
