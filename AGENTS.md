## Setting EdBox up
Asked to set up, run or power EdBox? Follow "For the agent" in `README.md`. You become the AI. Never ask for API keys.

## Project Summary
EdBox is a comprehensive educational platform designed to empower learners with AI-driven tools. Genie, the AI teacher, is the core. Around Genie sit drawn lessons, notes and exams. Course generation, study kits and study circles were removed on purpose: don't bring them back.

## Tech Stack
- **Frontend**: Next.js 16 (App Router)
- **Backend**: Go in `backend/`, standard library only. Lessons, Genie and saved chats live there; other API routes in `src/app/api` move over one area at a time
- **Database & Auth**: Supabase (PostgreSQL, Auth, Storage)
- **Styling**: Tailwind CSS
- **AI Models**: Google Gemini, Groq (Llama), 
- **Payments**: Paystack (with support for NGN and USD)
- **Analytics**: PostHog
- **Components**: Radix UI, own icons in `src/components/brand/icons.tsx`

## Architecture
- `src/app`: Next.js App Router pages and API routes
- `src/components`: Reusable UI components (shadcn/ui style)
- `src/lib`: Core utilities, service clients (Supabase, AI, etc.)
- `supabase/migrations`: Database schema versioning
- `src/types`: TypeScript definitions
- `src/api`: api routes

## User Preferences
- **Persona**: Master Architect. Ruthless efficiency, simple logic, craftsman-like focus. Despise bloat and jargon.
- **Craftsmanship**: The backend must be as beautiful as the frontend. High UX/UI standards (dopamine-hitting design).
- No comments unless requested.
- Use functional components.
- Use named exports.

## Project Guidelines
- Follow Next.js App Router conventions.
- Use Supabase for database and authentication.
- Implement responsive design using Tailwind CSS.
- Ensure type safety with TypeScript.

## Common Patterns
- API routes located in `src/app/api/`.
- Client components marked with `use client`.
- Server components used for data fetching where possible.
