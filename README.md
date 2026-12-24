# DeptSync RU — Departmental Academic Management, Routine, Slide Hub, Attendance & Teacher–CR Platform

<p align="center">
  <img src="public/logo.png" alt="Department of Physical Education and Sports Science, University of Rajshahi" width="130" />
</p>

**DeptSync RU** is a production-ready, mobile-first Progressive Web App (PWA) tailored for public university departments in Bangladesh — specifically modeled on the academic workflows of the **Department of Physical Education and Sports Science (PESS), University of Rajshahi**.

---

## Core Modules & Capabilities

1. **Smart Daily Dashboard & Pre-Class Reminders**
   - Live chronological daily schedule (`Upcoming` / `Ongoing` / `Completed` / `Cancelled` / `Extra` / `Rescheduled`), real-time ticking countdown to the next class, departmental duties, classroom projector issue alerts, and 1-click quick actions.
   - Automated `/api/cron/reminders` endpoint secured with `CRON_SECRET` that dispatches Web Push reminders 15/20/30 minutes before class starts.
2. **Master Routine (Sun–Thu), Smart Free Room Finder & 1-Click Reschedule**
   - Weekly grid covering standard Rajshahi University working days (Sunday–Thursday), filterable by Teacher, Batch, or Room.
   - Conflict-free Room Finder cross-checking regular Master Routine slots, vacated cancellations, and ad-hoc Extra/Rescheduled bookings on any exact date.
   - 1-Click **Cancel**, **Reschedule**, or **Schedule Extra Class** with double-booking prevention, high-priority Web Push, and optional **"Also notify CR via Urgent Bulk SMS"**.
3. **Slide & Study Material Hub (Auto-PDF & 1-Click Previous Session Reuse)**
   - Upload `.pptx`, `.ppt`, `.docx`, `.doc`, or `.pdf`. Automatically converts Office files to downloadable `.pdf` handouts via LibreOffice headless CLI (with built-in pure-Node OOXML-to-PDF fallback when LibreOffice is absent) and notifies the Batch CR.
   - **1-Click Reuse Previous Session Slides** lets faculty copy prior-year lectures to a new batch without re-uploading.
4. **Fast Digital Attendance (<30s) & Rajshahi University Compliance Analytics**
   - Speed-first mobile tap grid: all students default to **Present (Green)**; tap **Absent** roll numbers in seconds.
   - Automatic RU Collegiate calculation: **Collegiate (&ge; 75%)**, **Non-Collegiate (60% – 74.99%)**, **Dis-Collegiate (&lt; 60%)**, and configurable slab attendance marks (out of 10 or 5).
   - 1-click official exports to **Print-Ready RU PDF** (with University of Rajshahi PESS crest & signature lines) and **Excel (`.xlsx`)**.
5. **Incourse / Tutorial Marks & Visual Course Syllabus Tracker**
   - Create Incourse, Tutorial, Assignment, and Presentation assessments, enter marks inline, export Combined Continuous Assessment sheets (PDF & `.xlsx`), and track chapter completion progress (`% Syllabus Completed`).
6. **Departmental Duties, Exam Committee & Thesis Supervision**
   - Track Exam Committee meetings, Invigilation (Hall Guard) slots, Script Evaluation submission deadlines, Academic Meetings, Viva Boards, and 4th Year / Master's Thesis students.
7. **Dedicated CR Portal & Official Teacher–CR Messaging**
   - Batch live routine, 1-click **"Confirmed & Informed Batch"** notice receipt, instant PDF downloads, course-wise two-way Teacher–CR chat, and quick classroom/projector issue reporting.

---

## 1. Environment Setup (`.env`)

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

### A. PostgreSQL `DATABASE_URL`
Point `DATABASE_URL` to any standard PostgreSQL instance (Neon, Supabase, Railway, or local PostgreSQL):
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/deptsync_ru?schema=public"
```
*(Tip: If you do not have PostgreSQL installed locally, run `npm run db:local` in a separate terminal — this starts Prisma 6's zero-config local PostgreSQL server on port `54321` matching `.env`!)*

### B. Generating Web Push VAPID Keys
Generate a fresh VAPID keypair anytime using:
```bash
npm run vapid:generate
# or: npx web-push generate-vapid-keys
```
Paste the generated keys into `.env`:
```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY="YOUR_GENERATED_PUBLIC_KEY"
VAPID_PRIVATE_KEY="YOUR_GENERATED_PRIVATE_KEY"
VAPID_SUBJECT="mailto:pess.office@ru.ac.bd"
```

### C. Plugging In Live Bangladeshi Bulk SMS API Credentials (BulkSMSBD)
`src/lib/sms.ts` and `/api/sms` come pre-integrated with **BulkSMSBD** (single SMS, Many-to-Many bulk SMS with 5-message parallel fallback, Bengali digit `০-৯` normalization, and balance checking), plus mapping documentation for GreenWeb, Alpha SMS, and SSL Wireless.

- For **free local development** (logs OTPs & urgent SMS cleanly to the terminal and displays a 1-click dev auto-fill badge in the UI without spending SMS balance):
  ```env
  SMS_PROVIDER_MODE="mock"
  ```
- For **live SMS delivery in production** via BulkSMSBD (ensure IP Whitelist is turned **OFF** in your BulkSMSBD dashboard to avoid error `1032`):
  ```env
  SMS_PROVIDER_MODE="live"
  SMS_PROVIDER="bulksmsbd"
  SMS_API_URL="http://bulksmsbd.net/api/smsapi"
  SMS_MANY_URL="http://bulksmsbd.net/api/smsapimany"
  SMS_BALANCE_URL="http://bulksmsbd.net/api/getBalanceApi"
  SMS_API_KEY="YOUR_BULKSMSBD_API_KEY"
  SMS_SENDER_ID="8809617645780"
  ```

---

## 2. Running Database Migrations & Seeding Rajshahi University Demo Data

Install dependencies, push/migrate the Prisma schema, and seed realistic Rajshahi University (Dept. of PESS) data:

```bash
npm install
npm run db:push
# (or `npm run db:migrate` for versioned SQL migration history)
npm run db:seed
```

Start the application:

```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

### Pre-Seeded Demo Login Credentials
Default password for all demo accounts: **`Password123!`**

| Role | Mobile Number | Name & Designation |
| :--- | :--- | :--- |
| **ADMIN** | `01700000000` | Prof. Dr. Md. Salauddin Ahmed (Chairman, Dept. of PESS) |
| **TEACHER 1** | `01711000001` | Prof. Dr. Md. Roknuzzaman (Professor — 1st & 3rd Year) |
| **TEACHER 2** | `01711000002` | Dr. Farzana Yasmin (Associate Professor — 1st Year & M.S.) |
| **TEACHER 3** | `01711000003` | Md. Tanvir Hasan (Assistant Professor — 3rd Year & M.S.) |
| **CR (1st Year)** | `01722000001` | Md. Rakibul Islam (Session 2024-25) |
| **CR (3rd Year)** | `01722000002` | Nusrat Jahan Mim (Session 2022-23) |
| **CR (Master's)** | `01722000003` | Md. Mahmudul Hasan (M.S. Session 2023-24) |

---

## 3. Installing LibreOffice for `.pptx` / `.docx` &rarr; `.pdf` Auto-Conversion in Production

When a teacher uploads a `.pptx`, `.ppt`, `.docx`, or `.doc` file in the Slide Hub:
1. DeptSync RU automatically invokes LibreOffice in headless mode (`soffice --headless --convert-to pdf`) for pixel-accurate visual slide conversion.
2. If LibreOffice is **not** installed on the host machine, DeptSync RU cleanly falls back to its built-in pure-Node OOXML-to-PDF handout generator (`src/lib/pdf-converter.ts`) so CRs and students still get an immediate downloadable `.pdf` alongside the original file.

To install LibreOffice on your production server:
- **Ubuntu / Debian Linux:**
  ```bash
  sudo apt-get update && sudo apt-get install -y libreoffice fonts-noto-bengali
  ```
- **Windows:**
  ```powershell
  winget install TheDocumentFoundation.LibreOffice
  ```
- **macOS:**
  ```bash
  brew install --cask libreoffice
  ```
*(Optional: Set `LIBREOFFICE_PATH` in `.env` if `soffice` is installed in a non-standard directory.)*

---

## 4. Installing the PWA (PC & Mobile) & Testing Push Notifications (Sound & Vibration)

1. **Install on Desktop (Windows / macOS — Chrome or Edge):**
   - Click the **"Install App"** button in the top header or top banner (triggers the native `beforeinstallprompt`), or click the install icon in the browser address bar.
2. **Install on Android (Chrome):**
   - Tap **"Install App"** / **"Install Now"** in the banner to add **DeptSync RU** as a standalone app with the official RU PESS emblem on your launcher.
3. **Install on iOS Safari (iPhone / iPad):**
   - Tap **"Install App"** to view the built-in 2-Step iOS Guide: tap Safari's **Share** button &rarr; **"Add to Home Screen"** (Note: iOS Web Push requires running from the installed Home Screen icon on iOS 16.4+).
4. **Testing Web Push, Sound Chime & Vibration:**
   - Sign in as any Teacher, CR, or Admin and open **Settings & Push** (`/dashboard/settings`).
   - Click **"Enable Background Web Push"** and grant browser notification permission.
   - Click **"Test Notification (Sound & Vibration)"** — this plays the harmonic notification chime (`/sounds/notify.mp3` + Web Audio API fallback), triggers the custom mobile vibration pattern (`[300, 100, 300, 100, 300]`), and dispatches a real VAPID Web Push alert with `requireInteraction: true`!
   - To automate 20-minute pre-class reminders in production, configure a cron job (e.g., every 5 minutes) calling:
     ```bash
     curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-domain.edu.bd/api/cron/reminders
     ```
