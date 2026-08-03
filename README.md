# Moni

## Personal Story
The journey of developing the Moni app started out of personal necessity. It all began with a simple Telegram bot that helped me manage my daily tasks. As I grew more accustomed to its functionalities, I envisioned turning it into a full-fledged application that could better serve users looking for seamless task management. This transformation sparked my passion for app development, ultimately leading to the creation of Moni.

## App Presentation
Moni is a powerful task management application designed to streamline your daily activities, enhance productivity, and make managing tasks intuitive. Whether you’re a student, a professional, or someone who just wants to stay organized, Moni adapts to your needs and helps you achieve your goals.

## Detailed Features
- **User-Friendly Interface:** An intuitive design that makes navigation easy.
- **Task Management:** Create, edit, and delete tasks with ease.
- **Reminders & Notifications:** Never miss a deadline again with our notification system.
- **Collaboration Tools:** Work on shared tasks with team members seamlessly.
- **Data Analytics:** Insightful analytics to track your productivity and progress.
- **Customization:** Personalize your experience with various themes and settings.

## Tech Stack
- **Frontend:** React <img src="https://cdn.simpleicons.org/react/61DAFB" alt="React" width="16" />
- **Backend:** Supabase (BaaS) <img src="https://cdn.simpleicons.org/supabase/3ECF8E" alt="Supabase" width="16" />
- **Database:** PostgreSQL (via Supabase) <img src="https://cdn.simpleicons.org/postgresql/4169E1" alt="PostgreSQL" width="16" />
- **CSS Framework:** Tailwind CSS <img src="https://cdn.simpleicons.org/tailwindcss/06B6D4" alt="Tailwind CSS" width="16" />
- **Mobile:** Capacitor <img src="https://cdn.simpleicons.org/capacitor/119EFF" alt="Capacitor" width="16" />

## Backend Migration (Kotlin + Python)
Se agrego una base de migracion para backend propio en paralelo a Supabase:

- `backend/kotlin`: API principal (Ktor) para flujos sincronos y endpoints de negocio.
- `backend/python`: Worker API (FastAPI) para tareas asincronas (notificaciones, analytics, replay de colas).
- `docs/backend-migration-plan.md`: inventario de contrato actual (auth/tablas/RPC) y endpoints objetivo.

### Ejecutar API Kotlin (scaffold)
```bash
cd backend/kotlin
./gradlew run
```

### Ejecutar Worker Python (scaffold)
```bash
cd backend/python
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8090
```

## FCM (Android + Web)
Moni soporta registro de token para Firebase Cloud Messaging en Android nativo y web.

### 1) Variables de entorno (web)
Completa las variables Firebase en `.env` (ver `.env.example`):
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_VAPID_KEY`

### 2) Android (FCM)
- En Firebase, agrega app Android con el `applicationId` de Capacitor.
- Descarga `google-services.json` y colocalo en `android/app/google-services.json`.
- Sincroniza Android: `npm run build:android`.

### 3) Web Push
- Genera tu Web Push certificate key pair (VAPID) en Firebase Cloud Messaging.
- Usa la clave publica en `VITE_FIREBASE_VAPID_KEY`.
- El service worker de mensajeria es `public/firebase-messaging-sw.js`.

### 4) Tokens para enviar notificaciones
- Al iniciar sesion con onboarding completo, la app intenta registrar token automaticamente.
- Los tokens se guardan en `profiles.financial_profile.app_preferences.push_tokens`.
- Desde backend/edge function puedes leer esos tokens y enviar por FCM Admin SDK.

## Version History
- **v0.1:** Initial release of the Telegram bot. Provided basic task reminders.  
  *Problems:* Limited functionalities and no user interface.  
  *Solutions:* Gathered user feedback to define next steps.

- **v0.2:** Launch of the mobile application with task creation and editing features.  
  *Problems:* Sync issues between the app and Telegram bot.  
  *Solutions:* Implemented better API management to handle data flow.

- **v0.3:** Added collaboration tools and notifications.  
  *Problems:* Performance delays during peak usage.  
  *Solutions:* Optimized database queries and improved server response time.

- **v0.4:** Enhanced analytics for tracking productivity.  
  *Problems:* User confusion about feature usage.  
  *Solutions:* Created more detailed user onboarding and FAQs.

- **v0.4.1:** Offline mode optimization & currency selection at signup.
  *Problems:* Users had to perform manual currency conversions, offline functionality was limited.
  *Solutions:* Removed currency conversion feature and implemented native currency selection during account creation, allowing users to set their preferred currency once without requiring conversions.

- **v0.4.1.1:** APK build pipeline updated for GitHub Actions runtime compatibility.
  *Problems:* The Android build workflow used action versions tied to deprecated Node.js 20 runtime warnings on GitHub Actions runners, app updates could fail due to APK signing mismatch, and the admin panel lacked controls to block users or disable specific modules.
  *Solutions:* Updated the APK workflow action versions to releases compatible with Node.js 24, added stable debug keystore restoration in CI to prevent update-signature conflicts, and removed the temporary runtime-forcing workaround. In the app, the logo was switched to a typographic M, long-press text selection was disabled, the visible version badge was updated, the back button now navigates back inside the WebView instead of exiting the app, and notification permission is requested for both new and returning users. Admin capabilities now include block/unblock user actions and feature-lock controls (global or per-user) that visibly disable blocked modules in navigation and routes. Offline mode behavior was also validated to keep dashboard cards available locally.

## License
MIT License. © 2026 nazts
