# Orderly Setup Instructions

## Prerequisites
- Node.js 18+ installed
- A Supabase account
- Google Cloud Console account (for OAuth)

## 1. Supabase Setup

### 1.1 Create Supabase Project
1. Go to [supabase.com](https://supabase.com) and create a new project
2. Wait for the project to be fully initialized

### 1.2 Configure Authentication
1. In your Supabase dashboard, go to **Authentication > Providers**
2. Enable **Google** provider
3. Add your Google OAuth credentials:
   - Client ID from Google Cloud Console
   - Client Secret from Google Cloud Console
4. Set the redirect URL to: `http://localhost:3000/auth/callback` (for development)

### 1.3 Set up Database Schema
1. In your Supabase dashboard, go to **SQL Editor**
2. Copy and paste the contents of `supabase/schema.sql`
3. Run the SQL to create all necessary tables and policies

### 1.4 Get API Keys
1. Go to **Settings > API**
2. Copy the following values:
   - Project URL
   - Anon public key

## 2. Google OAuth Setup

### 2.1 Create Google Cloud Project
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing one
3. Enable the **Google+ API**

### 2.2 Configure OAuth Consent Screen
1. Go to **APIs & Services > OAuth consent screen**
2. Fill in required information
3. Add your domain to authorized domains

### 2.3 Create OAuth Credentials
1. Go to **APIs & Services > Credentials**
2. Click **Create Credentials > OAuth 2.0 Client IDs**
3. Set application type to **Web application**
4. Add authorized redirect URIs:
   - `https://[your-supabase-project].supabase.co/auth/v1/callback`
   - `http://localhost:3000/auth/callback` (for development)

## 3. Environment Configuration

Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## 4. Install Dependencies and Run

```bash
npm install
npm run dev
```

The application will be available at `http://localhost:3000`

## 5. Testing the Authentication Flow

1. Navigate to `http://localhost:3000`
2. You should be redirected to the login page
3. Test email/password signup and login
4. Test Google OAuth login
5. Verify redirects work properly:
   - Login → `/home`
   - Signup → `/setup`

## Database Tables Created

- **profiles**: User profile information
- **canvas_tokens**: Canvas API access tokens
- **assignments**: Assignment data from Canvas
- **study_plans**: AI-generated study plans
- **tasks**: Daily tasks and to-dos

All tables have Row Level Security (RLS) enabled to ensure users can only access their own data.

## Next Steps

After completing steps 1.2 - 2.2, you can proceed with:
- Phase 3: Canvas Integration Setup Page
- Phase 4: Dashboard Implementation
- Phase 5: Settings Page
- And so on according to the development plan
