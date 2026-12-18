/* ════════════════════════════════════════════════════════════════════════
   GREENTECH MAZINGIRA CBO: CONNECTING EVERYTHING (firebase-config.js)

   This ONE file connects the home page, members page, gallery and admin page.
   Do the steps below once, paste your values in the box further down, and upload
   this file to GitHub. Every page picks it up. Nothing else needs editing.

   Until the values are filled in, the pages run in TEST MODE. The members page then
   says "Test mode: not linked to the admin yet" and keeps reports on the phone.
   They are NOT lost. They send by themselves the first time the page opens after this
   file is filled in.

   ────────────────────────────────────────────────
   PART A: FIREBASE (free "Spark" plan, no card needed)
   ────────────────────────────────────────────────
   1. Go to https://console.firebase.google.com and sign in with a Google account.
      Choose "Create a project". Name it greentech-mazingira. You can turn Google Analytics off.
   2. Left menu: Build > Firestore Database > Create database.
      Pick a location close to Kenya (for example europe-west1 or eu-west) and choose
      "Start in production mode". Click Create.
   3. Firestore > Rules tab. Delete what is there, paste the whole file firestore.rules
      (it comes with this file), change ADMIN@EMAIL to the admin's real email, click Publish.
   4. Left menu: Build > Authentication > Get started > Sign-in method > Email/Password > Enable > Save.
      Then the Users tab > Add user. Type the admin's email (the SAME one as in step 3) and
      a strong password. That is the admin page login. There is only one admin.
   5. Click the gear icon beside "Project Overview" > Project settings > scroll to "Your apps" >
      click the web icon  </>  > nickname: website > Register app. Do not tick "Firebase Hosting".
      You will see a block called firebaseConfig. Copy apiKey, authDomain, projectId and appId
      into the box below.
   6. Authentication > Settings > Authorized domains > Add domain. Add your Vercel address
      without https, for example  greentechmazingira.vercel.app  (and your own domain later,
      if you buy one). Without this, the admin login will not work on the live site.
   7. Upload this file (and the rest of the site) to GitHub. Vercel updates by itself.

   ────────────────────────────────────────────────
   PART B: GOOGLE CLOUD KEY FOR THE DRIVE PHOTOS (only for the gallery bubbles)
   ────────────────────────────────────────────────
   Your Firebase project is also a Google Cloud project, so you use the same one.
   1. Go to https://console.cloud.google.com and pick the project "greentech-mazingira" at the top.
   2. Menu > APIs and Services > Library > search "Google Drive API" > Enable.
   3. APIs and Services > Credentials > Create credentials > API key. Copy it.
   4. Click the new key > "Application restrictions" > Websites > add
        https://greentechmazingira.vercel.app/*
      Under "API restrictions" choose "Restrict key" and tick only Google Drive API. Save.
   5. Paste the key into photos.js (apiKey in GALLERY_DRIVE).
   6. In Google Drive, right-click your photo folder > Share > General access >
      "Anyone with the link" > Viewer. Paste that folder link in the admin page, Photos screen,
      or in photos.js (folderLink).
   You can skip Part B. The gallery then shows sample pictures and your GitHub photos.

   ────────────────────────────────────────────────
   AFTER CONNECTING: first things to do on the admin page
   ────────────────────────────────────────────────
   1. Open admin.html, log in with the email and password from step 4.
   2. Settings: write the group name, officials and the members' password
      (until you do, the members page uses the built-in password CBOMEMBER).
   3. Events: add the next event. The home page butterfly and pop-up show it.
   4. Adverts: add sponsors and set the pop-up card.
   5. Questionnaire: check the questions and dropdown lists.
   6. Do a test: fill in one report on the members page and see it arrive under Reports.

   SAFETY NOTES
   - The values in the box below are NOT secret. They only say which project to talk to.
     The rules (firestore.rules) are what protect your data. Keep the rules published.
   - The members' password is only a "knock first" door (it can be read in the page code).
     Reports can be sent by anyone who finds the page, but only the admin can read them.
   - Do not share the admin password. Anyone with it can read and change everything.
   ════════════════════════════════════════════════════════════════════════ */

/* ▼▼▼  PASTE YOUR VALUES HERE (step 5). Keep the quote marks.  ▼▼▼ */
window.GT_FIREBASE_CONFIG = {
  apiKey: 'PASTE-API-KEY',                           /* looks like AIzaSy...  */
  authDomain: 'PASTE-PROJECT-ID.firebaseapp.com',    /* project id + .firebaseapp.com */
  projectId: 'PASTE-PROJECT-ID',                     /* for example greentech-mazingira-1a2b3 */
  appId: 'PASTE-APP-ID'                              /* looks like 1:1234567890:web:abc123... */
};
/* ▲▲▲  END OF THE BOX  ▲▲▲ */

/* names of the Firestore places the pages use. Do not change these. */
window.GT_COLLECTIONS = {
  submissions: 'submissions',   /* every filled-in activity form lands here */
  config: 'config',             /* collection that holds the form settings */
  formDoc: 'form',              /* document config/form: the questions and the dropdown lists */
  settingsDoc: 'settings',      /* document config/settings: group details, members' password, photo links */
  popupDoc: 'popup',            /* document config/popup: the pop-up card on the home page and gallery */
  events: 'events',             /* upcoming events (home page butterfly, pop-up, members dropdown) */
  sponsors: 'sponsors',         /* sponsors and adverts shown on the home page */
  members: 'members',           /* the member list (admin only) */
  clicks: 'clicks'              /* one small record each time a sponsor, pop-up or butterfly is tapped */
};

/* A friendly check: if you forgot to paste a value, the browser console (F12) says which one. */
(function () {
  var c = window.GT_FIREBASE_CONFIG, missing = ['apiKey', 'authDomain', 'projectId', 'appId'].filter(function (k) { return !c[k] || /PASTE/.test(c[k]); });
  window.GT_FIREBASE_READY = missing.length === 0;
  if (!window.GT_FIREBASE_READY && window.console) console.info('[GreenTech] Test mode. Still to paste in firebase-config.js: ' + missing.join(', '));
})();