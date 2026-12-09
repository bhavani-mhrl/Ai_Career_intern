# AI Career Academy

A responsive career-preparation platform for students, instructors and administrators.

## Run the frontend

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

## Run the API

```powershell
cd backend
python -m pip install -e .
python -m uvicorn app.main:app --reload
```

Open `http://127.0.0.1:8000/docs`.

## Deploy on Render

The root `render.yaml` defines the static frontend and a Free-plan FastAPI backend. Push this repository to GitHub, then in Render choose **New → Blueprint**, connect the repository, and apply the blueprint. Render builds the frontend and API separately using their default Render domains. If you rename either service or add a custom domain, update `VITE_API_URL` and `FRONTEND_URL` in the Blueprint. This zero-cost setup stores SQLite in temporary storage: records can be lost when the free backend spins down, restarts, or redeploys. Render free web services can also take about a minute to wake after inactivity. For durable user data, use a paid persistent disk or move the app to a managed database.

After deployment, optionally set `GEMINI_API_KEY` on the API service to enable Gemini features. Add email-provider settings there if email reminders are needed. Do not set provider secrets on the frontend or in `VITE_*` variables. Account/session authorization is still demo-grade; review the production limitations below before using real user accounts.

## Configure Gemini

If you do not already have a project-root `.env`, copy `.env.example` to create one; otherwise, add your key to the existing `GEMINI_API_KEY` entry without replacing the file. Create your own key in Google AI Studio. The backend loads this file; the key is never used in or sent from the browser. The default model is `gemini-3.5-flash-lite`; set `GEMINI_MODEL` in `.env` to select another model enabled for your key. Restart the API after changing configuration. The DSA practice runner and AI Speech Mock Interview work without Gemini; the interview's optional adaptive follow-ups use the backend coach endpoint when a server-side key is configured.

The DSA runner executes JavaScript in a disposable browser worker and Python through Pyodide on first use (internet access is required for its runtime download). Saved practice outcomes are local practice records, not server-verified coding contest results.

## Current release

The DSA practice library, browser code runner, saved attempts/bookmarks, mock interviews, retrieval-backed tutor, spaced revision queue, AI-generated multiple-choice assessments, SQL playground, aptitude practice, Insights, and profile/theme/learning/notification preferences use API and SQLite records. AI assessments generate validated batches of 1–50 questions, save/resume progress, and persist scored reports. Practice-category sessions let students choose a question count from 1 to 50. Multiple-choice is the currently supported generated assessment format; subjective evaluation, true/false, coding, and SQL-writing assessment formats are not yet implemented. The SQL playground uses a separate in-memory sample database and permits read-only queries.

Account verification, password reset, and account deletion are not production-ready. The app has a basic bearer-session login; calendar APIs validate that session and scope calendar records to its user. Other legacy learning and analytics endpoints still use demo-wide data and are not a production-ready authorization system. Deletion controls record a pending request rather than deleting data. Do not rely on this app for sensitive accounts.

The current data model is a single local demo student; it is not multi-user authorization. Do not commit `.env` or put provider secrets in `VITE_*` variables. Only non-secret frontend configuration belongs in Vite environment variables.

## AI Speech Mock Interview

Open **AI Interview** in the navigation or choose **AI Interview** from a job profile. Select the profile and Technical, HR/Behavioral, or Mixed mode. Sessions use the seeded TCS Software Development Engineer, Google Data Analyst, and Microsoft Software Engineer question banks, plus saved job analyses. Saved job descriptions are sent only to the backend when the optional Gemini coach is configured; without a server-side key, follow-ups and scoring use local rules. Completed scores, feedback, and transcripts are saved in this browser's `localStorage`.

Microphone and camera access require HTTPS or `localhost`. Voice input uses the browser SpeechRecognition API, which is supported in Chrome and Edge; Firefox, Safari, denied permissions, or host policy restrictions leave typed answers available. Text-to-speech selects a preferred English voice when the browser provides one. The webcam preview is mirrored and remains in the browser; end the call or leave the page to stop media tracks. Browser speech-recognition services may process audio according to the browser provider's policies.

## Smart Calendar

Open **Calendar** in the navigation or use the dashboard calendar to select a date. Events, important dates, reminders, notification delivery history, and newly completed activity results are stored in the backend SQLite database. Calendar endpoints require the signed-in bearer session and only return records owned by that account. Existing practice/interview tables contain legacy demo-wide rows without reliable user ownership; those rows are deliberately not imported into personal calendar history. Activity history is recorded when the relevant practice, assessment, coding, or interview flow completes.

The API starts a reminder worker automatically and checks due reminders every 30 seconds; reminders continue while the frontend is closed as long as the backend service remains running. Email reminders use the authenticated user's registered email from the database, and can be enabled in Calendar settings and per event.

The Render Blueprint defaults the backend to Gmail SMTP: it sets `SMTP_HOST=smtp.gmail.com` and `SMTP_PORT=587`, and prompts for `SMTP_USERNAME` and `SMTP_PASSWORD`. Use your Gmail address and a Google App Password (not your regular Gmail password); `SMTP_FROM` is optional and defaults to `SMTP_USERNAME`. This does not require a custom domain. However, Render Free blocks outbound SMTP ports `25`, `465`, and `587`, so email will not send from that plan. To use SMTP, run the backend locally or on a host that permits outbound SMTP and set `EMAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, optional `SMTP_FROM`, and `SMTP_USE_TLS`. Gmail App Password formatting spaces are ignored. Alternatively, on Render Free use an email provider's HTTPS API, which may require a verified sending domain for delivery to arbitrary recipients. Values in `.env.example` are placeholders and will not send email. Restart the API after changing settings, then use **Settings → Account and email → Send test email** to verify delivery. Never put email-provider secrets in `VITE_*` settings. In-app notifications work without email. Temporary email failures are retried up to five times with backoff and appear in calendar notification history.

Calendar event and activity tables are created automatically when the API initializes its SQLite database. The backend installs the small `tzdata` package with its other dependencies to support IANA timezones on Windows and other systems without an operating-system timezone database.
