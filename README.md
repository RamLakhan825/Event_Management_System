# Event Management & Registration Platform

Organizations sign up, create events, build a public landing page with no code, design a registration form, set free ticket categories with limits, publish a public link, and manage participants from a dashboard. Visitors open the link, pick a ticket, fill the form and get a confirmation page and email.

- **Live app:** <frontend url>
- **API:** <backend url>/api/health
- **Demo video:** <link>

## Tech stack and why

| Layer | Choice | Why |
|---|---|---|
| Database | MongoDB (Mongoose) | An event naturally owns its page sections, form fields and ticket types, so they are stored as embedded arrays: one read loads a whole event, and every event can have a different form without schema changes. |
| API | Node.js + Express | Small, simple REST API. |
| Frontend | React (Vite) + React Router | Fast setup, component-based. Plain CSS keeps the UI code easy to follow. |
| Auth | JWT + bcrypt | Stateless login, hashed passwords. |
| Other | Multer (image uploads, local disk), Nodemailer (confirmation email) | |
| Tests | Jest + Supertest (API), Vitest + Testing Library (UI) | |

## Run locally

Requires Node 18+ and a MongoDB database (local, or a free MongoDB Atlas cluster).

**Backend**
```bash
cd backend
npm install
# create backend/.env from the example (macOS/Linux: cp .env.example .env, Windows: copy .env.example .env)
npm run dev          # http://localhost:5000  (health check: /api/health)
```
Fill in `MONGO_URI` and `JWT_SECRET` in `backend/.env`. Email is optional: leave `SMTP_HOST` empty and confirmation emails are skipped (a free Mailtrap sandbox works if you want to see them).

**Frontend** (second terminal)
```bash
cd frontend
npm install
# create frontend/.env from the example (VITE_API_URL=http://localhost:5000)
npm run dev          # http://localhost:5173
```

**Tests**
```bash
cd frontend && npm test      # component tests
cd backend && npm test       # API tests
```
Backend tests need `TEST_MONGO_URI` in `backend/.env`, pointing at a database whose name **ends in `_test`** (it can be on the same Atlas cluster as the app, for example `.../event_platform_test`). **The test run deletes all data in that database**, and the test setup refuses to run against any database whose name does not end in `_test`.

## Test credentials

Create these on the live site before submitting (use a throwaway password, not a real one).

| Role | Email | Password |
|---|---|---|
| Organization | <email> | <password> |

The account already has one published sample event: <public event link>

## Database schema

```mermaid
erDiagram
    ORGANIZATION ||--o{ EVENT : creates
    EVENT ||--o{ REGISTRATION : receives
    ORGANIZATION {
        string name
        string email UK
        string phone
        string password "bcrypt hash"
        string logo
        boolean isActive
    }
    EVENT {
        string name
        string slug UK
        date date
        string status "draft/published/unpublished/cancelled"
        boolean registrationsClosed
        number maxRegistrations
        object landingPage "template, theme, sections[]"
        array formFields "label, key, fieldType, required, options"
        array ticketCategories "name, quantity"
    }
    REGISTRATION {
        string registrationId UK
        objectId ticketCategory
        string name
        string email
        string phone
        object data "every submitted answer"
    }
```

- **Organization:** name, email (unique), phone, password (bcrypt hash), logo, description, isActive.
- **Event:** organization, name, slug (unique, used in the public URL), description, category, date, start/end time, venue, mode (online/offline), organizer and contact details, banner, logo, status, registrationsClosed, maxRegistrations, registrationStart/End, and three embedded parts:
  - `landingPage`: template, heading, subheading, highlights[], theme (colours, font), sections[] (`kind`, `title`, `content`, `visible`). **The array order is the page order**, so moving a section up or down just reorders the array.
  - `formFields[]`: label, key, fieldType (text, textarea, email, phone, number, dropdown, radio, checkbox, date), required, options[], min, max.
  - `ticketCategories[]`: name, quantity.
- **Registration:** event, registrationId