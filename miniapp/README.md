# Telegram Mini App - Task & Campaign Manager

A full-stack Next.js SPA built for Telegram Mini App with PostgreSQL backend, session-based PIN + biometric authentication, and Telegram file storage integration.

## Features

### Authentication
- **Telegram Mini App Integration**: Seamless authentication via Telegram
- **PIN Security**: 4-digit PIN setup on first login
- **Biometric Verification**: PIN + biometric authentication required each session
- **Session Management**: JWT tokens with 7-day expiration stored in localStorage

### Pages
1. **Home** (`/home`) - Welcome screen with 3 action cards and quick stats
2. **Tasks** (`/tasks`) - Task list with status toggling, priority badges, and completion tracking
3. **Campaigns** (`/campaigns`) - Search functionality + campaign list with region counts
4. **Campaign Details** (`/campaigns/[id]`) - Regional breakdown (Юг, Север, Восток, Запад)
5. **Profile** (`/profile`) - User info display with PIN change and logout

### Technical Stack
- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS v4
- **Backend**: Next.js API routes (serverless functions)
- **Database**: PostgreSQL (Neon) with 5 tables
- **Authentication**: JWT + bcrypt PIN hashing
- **UI Components**: shadcn/ui components
- **Icons**: Lucide React

## Database Schema

### Tables
- `users` - Telegram user data, PIN hash, session tokens
- `tasks` - User tasks with status, priority, due dates
- `campaigns` - Campaign metadata and status
- `campaign_regions` - Regional data per campaign (JSONB)
- `files` - File metadata with Telegram file_id references

## API Routes

### Authentication
- `POST /api/auth/telegram` - Telegram authentication
- `POST /api/auth/pin/setup` - Set up new PIN
- `POST /api/auth/pin/verify` - Verify PIN for session
- `POST /api/auth/token` - Verify JWT token
- `GET /api/session` - Get current session
- `DELETE /api/session` - Logout

### Tasks
- `GET /api/tasks` - List all user tasks
- `POST /api/tasks` - Create new task
- `PATCH /api/tasks/[id]` - Update task
- `DELETE /api/tasks/[id]` - Delete task

### Campaigns
- `GET /api/campaigns` - List campaigns (with search)
- `GET /api/campaigns/[id]` - Get campaign with regions

### Profile
- `GET /api/profile` - Get user profile
- `PATCH /api/profile` - Update profile (name, birth_date, PIN)

## Environment Variables

Required:
- `JWT_SECRET` - Secret key for JWT token signing
- `DATABASE_URL` - PostgreSQL connection string (auto-configured)

Auto-configured by platform:
- `NEXT_PUBLIC_CREATE_APP_URL`
- `NEXT_PUBLIC_CREATE_ENV`

## Authentication Flow

1. **First Login**:
   - User opens app via Telegram Mini App
   - Telegram authentication via `/api/auth/telegram`
   - User sets up 4-digit PIN
   - Session token stored in localStorage

2. **Returning User**:
   - Biometric authentication prompt
   - PIN verification required
   - Session token validated
   - Access granted to app

3. **Session Management**:
   - JWT tokens expire after 7 days
   - `session_verified` flag in localStorage tracks current session
   - Logout clears all tokens and redirects to auth

## File Storage

Files are stored in Telegram's cloud storage:
- Upload files via Telegram Bot API
- Store `telegram_file_id` in PostgreSQL `files` table
- Retrieve files using file_id for downloads
- Metadata tracked: filename, type, size, description

## SPA Navigation

All navigation uses Next.js Link and useRouter:
- Zero full-page reloads
- Client-side routing only
- Bottom navigation persists across pages
- Smooth transitions between views

## Design System

- **Font**: Inter (Latin + Cyrillic)
- **Colors**: Blue primary, semantic colors for status
- **Layout**: Mobile-first, max-width containers
- **Components**: Consistent border-radius, spacing, shadows
- **Language**: Russian (ru)

## Development

```bash
# Install dependencies
yarn install

# Run development server
yarn dev

# Build for production
yarn build
```

## Deployment

The app is designed to run as a Telegram Mini App:
1. Deploy to production
2. Configure Telegram Bot with Mini App URL
3. Users access via Telegram bot interface
4. Biometric features work in Telegram app context

## Security

- PIN hashed with bcrypt (10 rounds)
- JWT tokens signed with secret key
- Session tokens stored securely
- Authorization headers on all protected routes
- Input validation on all API endpoints
