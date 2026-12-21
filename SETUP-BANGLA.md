# PARTHO PORTFOLIO ADMIN — সেটআপ গাইড

## আগে যা জানা জরুরি
এটি Firebase-ভিত্তিক Admin Panel starter project। Firebase project/configuration এবং admin account তৈরি না করা পর্যন্ত login, database ও image upload কাজ করবে না। `YOUR_ADMIN_EMAIL` এবং Firebase config-এর placeholder অবশ্যই নিজের তথ্য দিয়ে বদলাতে হবে।

## 1) Folder খুলুন
ZIP Extract করুন। VS Code → File → Open Folder → `PARTHO-PORTFOLIO-ADMIN` নির্বাচন করুন।

## 2) Firebase project তৈরি করুন
1. https://console.firebase.google.com/ খুলে Google account দিয়ে sign in করুন।
2. Add project → project name দিন (যেমন `partho-portfolio`) → তৈরি করুন।
3. Project Overview-এর Web icon `</>` চাপুন, app nickname দিন, Register app করুন।
4. দেখানো Firebase config কপি করুন।
5. `js/firebase-config.js` খুলে `firebaseConfig`-এর placeholder-গুলো নিজের config দিয়ে বদলান।
6. `ADMIN_EMAIL`-এ আপনার admin email লিখুন।

## 3) Authentication চালু করুন
1. Firebase Console → Build → Authentication → Get started।
2. Sign-in method → Email/Password → Enable → Save।
3. Authentication → Users → Add user দিয়ে নিজের admin email ও শক্তিশালী password তৈরি করুন।
4. এই email-টিই `ADMIN_EMAIL`-এ লিখেছেন কিনা মিলিয়ে নিন।

## 4) Firestore Database চালু করুন
1. Build → Firestore Database → Create database।
2. Production mode নির্বাচন করুন।
3. Database তৈরি হলে Rules tab খুলুন।
4. এই project-এর `firebase-rules/firestore.rules` ফাইলের rules কপি করুন।
5. Rules-এর `YOUR_ADMIN_EMAIL` নিজের admin email দিয়ে বদলে Publish করুন।

## 5) Storage চালু করুন
1. Build → Storage → Get started।
2. Bucket তৈরি করুন।
3. Rules tab-এ `firebase-rules/storage.rules`-এর rules কপি করুন।
4. `YOUR_ADMIN_EMAIL` নিজের admin email দিয়ে বদলে Publish করুন।

Firebase project-এ billing/plan বা region availability অনুযায়ী Storage চালু করার শর্ত থাকতে পারে। Console-এ যা দেখায় তা অনুসরণ করুন।

## 6) Local server দিয়ে চালান
HTML file-এ সরাসরি double-click না করে VS Code-এ Live Server extension ব্যবহার করুন:
1. Extensions-এ `Live Server` খুঁজে install করুন।
2. `index.html` খুলে নিচে Go Live চাপুন।
3. Admin email/password দিয়ে login করুন।

অথবা terminal-এ Python থাকলে project folder-এ `py -m http.server 5500` চালিয়ে `http://localhost:5500` খুলুন।

## 7) Existing Portfolio-এর সঙ্গে সংযোগ
Admin Panel-এর project data Firestore-এর `projects` collection-এ থাকে। Existing Portfolio-তে project card এখন যদি HTML-এ hard-coded থাকে, সেটি Firestore থেকে data নিয়ে render করার জন্য JavaScript পরিবর্তন করতে হবে। এই starter package তোমার আগের website-এর source না দেখে সেটি নিজে থেকে বদলায় না।

Existing Portfolio-তে Firebase SDK যুক্ত করে `projects` collection থেকে শুধু `published == true` project পড়বে। Profile data: `siteContent/profile` document। Contact form থেকে message পাঠালে `messages` collection-এ `name`, `email`, `message`, `createdAt` fields লিখতে হবে।

## নিরাপত্তা
- Admin password কখনো HTML/JS file-এ লিখবেন না।
- Firebase service-account private key browser code-এ দেবেন না।
- Rules publish করার আগে email placeholder বদলান।
- Admin email account-এ শক্তিশালী unique password ব্যবহার করুন।
- Public portfolio-তে visitor data বা admin-only information প্রকাশ করবেন না।
- Deploy করার আগে Firestore/Storage rules পরীক্ষা করুন।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- এটি Admin Panel-এর functional starter; production deployment-এর আগে নিজের Firebase configuration ও rules বসাতে হবে।
- Message form-এর frontend integration এখনো তোমার existing contact form-এর সঙ্গে করতে হবে।
- Visitor count এই starter-এ live analytics থেকে আসে না; demo card বাদে শুধু project ও message count দেখানো হয়।
- Existing website-এর exact file structure/source না দেখে automatic integration করা সম্ভব নয়।
