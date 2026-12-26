# بلادي+ (Bledi+) — Citizen Reporting & Municipal Governance

> **"تصويرة منّك، وبلادنا تزيان بينا"**  
> *Taswira mennek, w bledna tizyen bina* — "Une photo de vous, et notre pays s'embellit grâce à nous"

A production-grade mobile application for civic issue reporting and municipal intervention tracking in Tunisia, built with **React Native (Expo SDK 58, Expo Router)**, **TypeScript**, and **Firebase (Auth, Cloud Firestore)** with role-based access control.

---

## 🛡️ Zero-Trust Security Architecture

### 1. Role-Based Access Control
The role is stored in the Firestore document `/users/{uid}`. `firestore.rules` lets only an admin change `role`, `assignedRegion` or `isActive`, so users cannot promote themselves:
- **`civil` (citizen)**: Public registration allowed (`app/(auth)/register.tsx` locks signup to `civil`). Reads all reports & comments, creates reports defaulted strictly to `status: 'pending'`, edits only their own safe profile fields (`displayName`, `photoURL`), and toggles their own UID in `upvotedBy` (`+1` / `-1`).
- **`employee` (Municipal Worker)**: Pre-provisioned out-of-band only. Can transition incidents `pending -> in_progress -> resolved` and upload resolution photos strictly to `reports/{reportId}/resolution_proof/`. Marking a ticket `resolved` **requires** attaching `photoAfterUrl`.
- **`admin`**: Pre-provisioned out-of-band only. Full administrative access to triage priorities, assign/reassign crews, delete spam reports, and manage user records.

### 2. Admin & Employee Accounts
- **First admin**: created once in the Firebase Console (see "Firebase setup").
- **Employees**: created by the admin inside the app (`app/admin/manage-staff.tsx`).

### 3. Hardware-Backed Auth Persistence (`expo-secure-store`)
`src/services/secureStorage.ts` implements a UTF-8 byte-safe chunked persistence adapter over iOS Keychain / Android Keystore (`expo-secure-store`), replacing plaintext `AsyncStorage` for Firebase Auth JWT persistence.

### 4. Protected Expo Router Routes
- `/(tabs)/*` & `/report/*`: Protected by `<ProtectedRoute>` requiring authenticated sessions.
- `/employee/*`: Protected by `<ProtectedRoute allowedRoles={['employee', 'admin']} />`.
- `/admin/*`: Strictly protected by `<ProtectedRoute allowedRoles={['admin']} />`.

---

## 📂 Project Directory Structure

```text
projet mobile/
├── app/
│   ├── _layout.tsx                     # Root stack & AuthProvider
│   ├── (auth)/                         # Citizen-only registration & secure login
│   ├── (tabs)/                         # Protected Citizen Feed, Live Map, New Report, Profile
│   ├── employee/                       # RBAC-guarded Municipal Employee dispatch & resolve screens
│   ├── admin/                          # Strict Admin-only triage, assignment & moderation console
│   └── report/                         # Authenticated report detail, Before/After proof & comments
├── scripts/
│   ├── package.json                    # Server-only firebase-admin setup
│   ├── set-custom-claims.mjs           # CLI utility to mint custom claims & revoke refresh tokens
│   └── README.md
├── src/
│   ├── components/
│   │   ├── ProtectedRoute.tsx          # Expo Router RBAC redirect wrapper
│   │   ├── ResolutionModalContent.tsx  # Mandatory After-photo resolution form
│   │   └── ...                         # ReportCard, MediaUploadBox, UpvoteButton, Badges
│   ├── context/AuthContext.tsx         # Session and live role from /users/{uid}
│   ├── services/
│   │   ├── firebase.ts                 # Modular Firebase SDK using encrypted SecureStore persistence
│   │   ├── secureStorage.ts            # Chunked iOS Keychain / Android Keystore adapter
│   │   └── reports.ts                  # Validated Storage/Firestore mutations & upvote transactions
│   └── utils/errors.ts                 # Security-safe Firebase error sanitizer
├── firestore.rules                     # Role-based access, schema & differential-update rules
└── storage.rules                       # 5 MB ceiling, JPEG/PNG MIME check & resolution_proof/ lock
```

---

## ⚡ Firebase setup

1. In the [Firebase Console](https://console.firebase.google.com), create a project (the free Spark plan is enough).
2. **Authentication > Sign-in method**: enable **Email/Password**.
3. **Firestore Database**: create a database in **production mode**.
4. **Project settings > General > Your apps**: add a **Web app** and copy its config values into `.env` (template: `.env.example`).
5. **Firestore Database > Rules**: paste the content of `firestore.rules` and publish.
6. Create the first admin:
   - **Authentication > Users > Add user**, then copy the **User UID**.
   - **Firestore > Data**: collection `users`, document ID = that UID, with these fields:

   | Field | Type | Value |
   |---|---|---|
   | `uid` | string | the UID |
   | `email` | string | the admin's email |
   | `displayName` | string | the admin's name |
   | `role` | string | `admin` |
   | `assignedRegion` | string | `ALL` |
   | `isActive` | boolean | `true` |

7. Start the app: `npx expo start -c`

Optional demo data (8 reports): add `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` to `.env`, then run `npm run seed`.

### Free plan limits
- **Photos** are resized and saved inside Firestore. To use Firebase Storage instead (Blaze plan), deploy `storage.rules` and set `EXPO_PUBLIC_PHOTO_STORAGE=storage`.
- **Staff notifications** for new citizen reports need the Cloud Function in `functions/` (Blaze plan). Without it, new reports still appear live on the staff dashboards.

Without a `.env` config, the app runs in demo mode: nothing is saved and any password works.
