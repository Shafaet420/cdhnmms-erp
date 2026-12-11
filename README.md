# CDHNMS ERP - Education Management & Dynamic CMS Platform

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3-61dafb.svg)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-4.1-38bdf8.svg)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-6.2-646cff.svg)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-green.svg)](https://nodejs.org/)

An enterprise-grade, white-label, multi-tenant Education ERP and dynamic CMS platform engineered specifically for modern educational institutions, madrasas, schools, and colleges.

---

## 🌟 Key Features

### 1. 🏢 Multi-Tenant Architecture & Dynamic Theming
- Complete data isolation per institution (Madrasah, School, College, University).
- White-label custom branding: custom logos, primary/secondary colors, dynamic header/footer, institution types (Dakhil, Alim, Fazil, Kamil, General School/College).
- Super Admin portal with multi-campus oversight and instant tenant switching.

### 2. 🌐 Public Website & Dynamic CMS
- Comprehensive public portal with Hero banner, Notice board, Event updates, and Photo Gallery.
- Dynamic online admission application page with photo upload and automatic tracking code generation.
- Responsive design tailored for mobile, tablet, and desktop viewing.

### 3. 📝 Online Admission & Applicant Tracking
- Interactive admission application form with step-by-step verification.
- Kanban and list views for administrative review, document verification, interview scheduling, and enrollment.
- Instant admit card, interview slip, and student ID card generation.

### 4. 👨‍🏫 Teacher Management & Automated Proxy Substitution Engine
- Comprehensive teacher profiles, designations, subject specializations, and weekly routine allocation.
- **Smart Proxy Engine**: Automatically detects absent teachers, analyzes class routines, identifies free periods for available teachers, and auto-assigns proxy classes without scheduling conflicts.
- One-click SMS/WhatsApp substitution notification simulation.

### 5. 🤖 AI Question Paper Generator & Question Bank
- Interactive question paper generator supporting Multiple Choice Questions (MCQ), Creative/Descriptive questions, and Short Answer formats.
- Categorized question bank filtered by Class, Subject, Chapter, and Bloom's Taxonomy difficulty level.
- Multi-language support (Bengali & English) with instant clean printable PDF generation.

### 6. 📱 WhatsApp Bot & Automated Communication Simulator
- Interactive automated WhatsApp Bot for parents and students.
- Query instant attendance records, fee dues, exam results, and school notices via interactive bot dialogues.
- Simulated SMS and notification gateway with localized Bengali templates.

### 7. 💳 Bangla QR & Fee & Finance Management
- Bangladesh National Bangla QR integration for interoperable instant payments (bKash, Nagad, Rocket, Upay, CellFin, Bank Apps).
- Printable QR standee with custom institution branding.
- Automated fee invoice generation, waiver discounts, fine management, money receipt printing, and daily collection reports.

### 8. 📊 Academic, Examination & Report Cards
- Dynamic grading rules (GPA 5.0 scale, Marks-to-Grade mapping).
- Tabulation sheets, subject-wise marks entry, and single-click printable Student Progress Reports / Digital Marksheets.
- Academic class routines and syllabus milestone tracking.

### 9. 🕒 Biometric Attendance & Staff Leave Management
- Real-time attendance dashboard for students, teachers, and staff.
- Daily absence detection with instant parent notification triggers.
- Monthly attendance register and percentage summaries.

### 10. 🔒 Role-Based Access Control (RBAC) & Audit Trails
- 7 Built-in User Roles: Super Admin, Principal/Headmaster, Academic Admin, Accountant, Teacher, Student, and Guardian.
- Comprehensive security audit log recording user actions, IP simulation, timestamp, module, and tenant isolation.

---

## 🚀 Quick Start Guide

### Prerequisites
- [Node.js](https://nodejs.org/) (version 18 or higher recommended)
- `npm` or `yarn`

### Installation
```bash
# 1. Unzip the project archive
unzip cdhnms-erp-project.zip -d cdhnms-erp
cd cdhnms-erp

# 2. Install dependencies
npm install

# 3. Setup environment variables (optional for local dev)
cp .env.example .env
```

### Running Locally
```bash
# Start the full-stack development server
npm run dev
```
Open your browser and navigate to `http://localhost:3000`.

### Production Build & Deployment
```bash
# Build the optimized production bundle (client + server)
npm run build

# Start the production server
npm run start
```

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Tailwind CSS 4, Vite 6 |
| **Icons & UI** | Lucide React, Framer Motion |
| **Backend & Server** | Node.js, Express, tsx, esbuild |
| **PDF Generation** | jsPDF, jsPDF-AutoTable |
| **Charts & QR** | Recharts, QRCode (Bangla QR EMVCo standard) |
| **State Management** | React Context (Multi-Tenant ERPContext, AcademicContext, CMSContext) |

---

## 📁 Project Directory Structure

```text
├── index.html                  # Main HTML entry point
├── metadata.json               # Applet configuration & metadata
├── package.json                # Dependencies and scripts
├── server.ts                   # Express full-stack API server
├── tsconfig.json               # TypeScript compiler configuration
├── vite.config.ts              # Vite bundler configuration
├── public/                     # Static assets, icons, manifest
└── src/
    ├── App.tsx                 # Root application component & routing
    ├── main.tsx                # React DOM entry point
    ├── components/
    │   ├── common/             # Header, Footer, Sidebar, Modals, Print preview
    │   ├── modals/             # Bangla QR Standee, Fee collection, Student modals
    │   └── portals/            # Portals for Admission, Attendance, Accounting,
    │                           # AI Question Paper, Teacher Proxy Engine, WhatsApp Bot,
    │                           # Exams, Documents, CMS, Super Admin, etc.
    ├── context/                # Multi-tenant context providers
    ├── data/                   # Default datasets and institution configurations
    ├── mock/                   # Comprehensive initial mockup data
    ├── types/                  # TypeScript interfaces and type definitions
    └── utils/                  # Safe storage, print utilities, export helpers
```

---

## 📄 License
Enterprise Proprietary - Built for CDHNMS Educational Management Platform.
