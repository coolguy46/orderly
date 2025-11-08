1.1 Initialize Tech Stack
 Create a new Next.js + TypeScript app (npx create-next-app@latest)

 Setup TailwindCSS for styling

 Install necessary packages:
@supabase/supabase-js, next-auth (or custom), axios, react-hook-form, etc.


Description of Orderly :

Orderly is a web application that helps students manage their daily tasks, assignments and study plans. It uses Supabase for authentication and data storage, and Canvas for assignment integration. The application is built with Next.js and TypeScript, and styled with TailwindCSS. It is a full-stack web application that allows users to create and manage their assignments, and generate study plans based on those assignments, as well as manage their tasks in general. The application also allows users to connect their Canvas account to Orderly, and import their assignments from Canvas.

✅ 1.2 Supabase Integration
 Set up Supabase project

 Configure:

Users table (if not using Supabase Auth)

Assignments table

Canvas tokens table

Study plans table

 Enable Supabase Auth with Google provider

 Secure ENV keys: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY

🧪 PHASE 2 – Authentication System
✅ 2.1 Login Page
 Design vertically centered login panel with:

Username/password fields

“Remember me” checkbox

“Log in with Google” button

“Sign up” link

 Google login with Supabase

 Redirect to /home on success

✅ 2.2 Sign-Up Page
 Design matching UI to login page

 Fields: username, password

 Buttons: "Signup with Google", "Create"

 Link to login for existing users

 On success, redirect to /setup

🛠️ PHASE 3 – Setup Page (Canvas Integration)
✅ 3.1 Setup Page (First-Time Setup)
 Prompt for:

Canvas Access Token

Canvas Domain

 POST data to Supabase

 Use access token to fetch assignments from Canvas API

 Save user selected assignments to Supabase

 Redirect to /home

✅ 3.2 Canvas Import Page (Re-import Later)
 Create /import page for existing users to re-import selected assignments

 Reuse form and Canvas fetch logic

 Show success message and update assignments

📅 PHASE 4 – Homepage (Dashboard)
✅ 4.1 Design Dashboard
 Light gray background

 Left side:

Profile icon

"Settings" label

Square calendar (date picker)

“Create” button for calendar events

 Right side:

“Daily Tasks” header

“Create Task” button

List of tasks for selected date

✅ 4.2 Tasks & Events Logic
 Tasks CRUD using Supabase

 Filter tasks by selected date

 Highlight current day

⚙️ PHASE 5 – Settings Page
✅ 5.1 Settings UI
 Left menu:

Profile Icon

Home link

Appearance

Connect

Logout

 Right panel:

Dynamically update content

Placeholder for settings

 Help Icon (purple graduation cap)

✅ 5.2 Settings Functionality
 Add logout via Supabase

 Add appearance settings (optional for future)

 Add Canvas re-connection option under “connect”

📘 PHASE 6 – Assignments & Study Plans
✅ 6.1 Assignments Page
 Route: /assignments/[id]

 Display:

Title

Due date

Description

Button to “Generate Study Plan”

Gemini 2.5 Flash Api Creates a designated schedule for your assignments based on the due dates and the amount of time you have to complete them.

✅ 6.2 Study Plan Generation Page
 Route: /assignments/[id]/study-plan

 Connect to Gemini 2.5 Flash API

Prompt with assignment info

Generate study plan

Display plan neatly (bullets, dates, sections)

🧪 PHASE 7 – Testing & Polish
✅ 7.1 UX/UI Polish
 Ensure all buttons, hover states match #7C2DEA

 Dark mode optional with black text (#000000)

 Mobile responsiveness

 Icons: Settings, Language, Delete, Arrow

✅ 7.2 Testing
 Unit test components with Jest/RTL

 Manual E2E flow testing:

Login

Signup

Canvas Import

Task Creation

Study Plan Generation

🚀 PHASE 8 – Deployment
✅ 8.1 Deploy Frontend
 Deploy to Vercel

 Configure environment variables

✅ 8.2 Supabase Policies
 Secure tables with RLS (Row-Level Security)

 Ensure users only access their data

