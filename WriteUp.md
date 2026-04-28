# C3: Course-Career Connection
## A Database-Driven Web Application for Career Development

**Course Project Final Report**

---

## 1. Introduction

### What is C3?

C3 — Course-Career Connection — is a database-driven, web-based application that helps students, recent graduates, and career changers discover opportunities that align with their current skill profiles. Users build skill profiles, and the system computes a weighted match percentage against every opportunity in the database, displays their top matches, identifies skill gaps, and recommends targeted learning resources (e.g. online courses/MOOCS, YouTube videos, university courses) to close those gaps. However, opportunities do not come from out of no where. In order to maximize chances of landing work, students must network. Therefore, a networking tracker is implemented to encourage proactive outreach by letting users log attempts, track outcomes, and view aggregate statistics over time.

### Motivation

Students frequently apply to positions that they are under-qualified for — or miss positions they would actually succeed in being hired for — simply because they have no structured and convenient way to compare their skills against requirements. Sites like LinkedIn and Handshake show postings but provide no personalized match scoring. Glassdoor and Indeed offer salary data but no skill-gap analysis. Coursera recommends courses but doesn't tie recommendations to a specific target role. C3 differs in three ways:

1. **Skill-gap-driven recommendations** — every learning resource surfaced is directly tied to a skill the user lacks for a specific opportunity.
2. **Temporal match tracking** — because skills are stored with acquisition timestamps, the system can answer "What was my match score six months ago?" and plot a progress timeline.
3. **Hybrid resume analysis** — a PDF resume and job description are analyzed together using both keyword matching and cosine similarity to produce a more accurate match score than either method alone.

### Key Components

- **PostgreSQL** relational database with 15+ tables covering users, skills, opportunities, resources, and user state.
- **FastAPI** (Python) REST backend with 30+ endpoints and hybrid resume analysis.
- **React** single-page frontend with a landing page, login page, activity calendar, profile management, progress dashboards, and multi-tab navigation.

---

## 2. Database Details

### 2.1 Entity-Relationship Model

The ER model contains seven strong entities and eight weak/associative entities.

**Strong entities:**

| Entity | Description |
|---|---|
| `AppUser` | Application account with email, display name, and creation timestamp |
| `Skill` | Global skill catalog entry (e.g., Python, SQL, PCR) tagged with a domain |
| `Opportunity` | A job, internship, REU, fellowship, or workshop posting |
| `Resource` | A learning resource: course, video, article, or problem set |
| `LeetcodeProblem` | A LeetCode problem with difficulty and topic tags |
| `Profile` | A named skill profile owned by a user (e.g., "CS Graduate", "BME Researcher") |
| `AppUser` | Application account that anchors all user state |

`Profile` depends on `AppUser` via foreign key but is treated as a strong entity because it has its own independent primary key and is the central hub of the application's matching logic.

**Weak / associative entities:**

| Entity | Parent(s) | Purpose |
|---|---|---|
| `ProfileSkill` | Profile, Skill | Skill owned by a profile, with proficiency and acquisition timestamp |
| `OppSkill` | Opportunity, Skill | Skill required or recommended by an opportunity |
| `ResourceSkill` | Resource, Skill | Skill taught by a resource |
| `LeetcodeSkill` | LeetcodeProblem, Skill | Skill addressed by a LeetCode problem |
| `NetworkingAttempt` | Profile (optional: Opportunity) | A single outreach attempt with contact, platform, and outcome |
| `MatchSnapshot` | Profile, Opportunity | Pre-computed match score at a point in time |
| `UserProfileExt` | AppUser | Extended user metadata (avatar, bio, school, LinkedIn URL) |

The migration v2 schema adds `DailyTask`, `TaskLog`, `UserContact`, `UserCourse`, `UserJob`, and `ResumeAnalysis` as user-state tables tied to `AppUser`.

### 2.2 Relational Schema

```
AppUser(user_id PK, email UNIQUE NOT NULL, display_name, created_at)

Skill(skill_id PK, skill_name UNIQUE NOT NULL, domain)

Opportunity(opp_id PK, title, org_name, opp_type, location, remote,
            app_open_date, app_close_date, description, url, created_at)

Resource(resource_id PK, title, provider, resource_type, url, difficulty,
         domain, created_at)

LeetcodeProblem(lc_id PK, lc_number UNIQUE NOT NULL, title, difficulty,
                url, topic_tags[])

Profile(profile_id PK, user_id FK→AppUser, label, domain, bio, created_at,
        UNIQUE(user_id, label))

ProfileSkill(profile_id FK→Profile, skill_id FK→Skill,
             proficiency, acquired_at,
             PRIMARY KEY(profile_id, skill_id))

OppSkill(opp_id FK→Opportunity, skill_id FK→Skill, is_required,
         PRIMARY KEY(opp_id, skill_id))

ResourceSkill(resource_id FK→Resource, skill_id FK→Skill,
              PRIMARY KEY(resource_id, skill_id))

LeetcodeSkill(lc_id FK→LeetcodeProblem, skill_id FK→Skill,
              PRIMARY KEY(lc_id, skill_id))

NetworkingAttempt(attempt_id PK, profile_id FK→Profile, contact_name,
                  platform, message_draft, sent_at, outcome,
                  opp_id FK→Opportunity nullable)

MatchSnapshot(snapshot_id PK, profile_id FK→Profile, opp_id FK→Opportunity,
              match_pct, snapped_at,
              UNIQUE(profile_id, opp_id, snapped_at))

UserProfileExt(user_id PK FK→AppUser, avatar_url, bio, school,
               linkedin_url, updated_at)

DailyTask(task_id PK, user_id FK→AppUser, label, icon, target_per_week,
          created_at)

TaskLog(log_id PK, user_id FK→AppUser, log_date, entries JSONB,
        UNIQUE(user_id, log_date))

UserContact(contact_id PK, user_id FK→AppUser, name, role, company,
            platform, notes, outcome, created_at)

UserCourse(uc_id PK, user_id FK→AppUser, title, provider, url,
           status, started_at, completed_at)

UserJob(job_id PK, user_id FK→AppUser, title, company, url, status,
        deadline, notes, saved_at)

ResumeAnalysis(analysis_id PK, user_id FK→AppUser, jd_snippet,
               match_pct, matched_skills[], gap_skills[],
               recommendations JSONB, analyzed_at)
```

### 2.3 Normalization

All core tables are in **Boyce-Codd Normal Form (BCNF)** so that there would be no redundancies:

- **AppUser**: `user_id → {email, display_name, created_at}`. The only non-trivial FD has the primary key as its determinant.
- **Skill**: `skill_id → {skill_name, domain}` and `skill_name → skill_id` (enforced by UNIQUE). Both determinants are superkeys.
- **Profile**: `profile_id → {user_id, label, domain, bio}`. The composite UNIQUE(user_id, label) makes `{user_id, label}` a candidate key.
- **ProfileSkill**: Primary key is `(profile_id, skill_id)`. The only FD is the full key determining `{proficiency, acquired_at}`.
- **OppSkill**, **ResourceSkill**, **LeetcodeSkill**: all non-key attributes are determined by the composite primary key.
- **NetworkingAttempt**: `attempt_id → all attributes`. No partial or transitive dependencies.
- **MatchSnapshot**: Unique constraint on `(profile_id, opp_id, snapped_at)` makes this a candidate key.

### 2.4 Constraints

- **Primary keys** on all tables.
- **UNIQUE** constraints: `AppUser.email`, `Skill.skill_name`, `Profile(user_id, label)`, `LeetcodeProblem.lc_number`, `MatchSnapshot(profile_id, opp_id, snapped_at)`.
- **NOT NULL** on all identifier and name columns.
- **Foreign keys with CASCADE DELETE**: removing a user cascades to profiles, profile skills, networking attempts.
- **Validation**: `proficiency` and `difficulty` values are validated at the application layer via Pydantic enums before insertion.
- **DEFAULT values**: `remote DEFAULT FALSE`, `outcome DEFAULT 'Pending'`, timestamps `DEFAULT NOW()`.

---

## 3. Functionality Details

### 3.1 Basic Functions

#### Insert Records

Users are created via `POST /auth/register`, which simultaneously inserts an `AppUser` row and a default `Profile`. Skills are added to a profile via `POST /profiles/{profile_id}/skills`. Networking attempts are logged via `POST /networking/{profile_id}/attempt`. The frontend provides forms for all insert operations.

#### Search and List Results

- `GET /opportunities` — returns all opportunities with required and bonus skill arrays.
- `GET /skills?domain=CS` — filters the skill catalog by domain.
- `GET /profiles/{user_id}` — lists all profiles for a user.
- `GET /networking/{profile_id}/recent` — returns the 10 most recent networking attempts.
- `GET /user/{uid}/jobs` — returns all saved job applications for a user.

#### Multi-Table Join Query — Top Matches

`GET /match/{profile_id}/top` executes:

```sql
SELECT o.opp_id, o.title, o.org_name, o.opp_type,
       COUNT(CASE WHEN os.is_required AND ps.skill_id IS NOT NULL THEN 1 END) AS req_matched,
       COUNT(CASE WHEN os.is_required THEN 1 END)                             AS req_total,
       COUNT(CASE WHEN NOT os.is_required AND ps.skill_id IS NOT NULL THEN 1 END) AS bon_matched,
       COUNT(CASE WHEN NOT os.is_required THEN 1 END)                             AS bon_total
FROM Opportunity o
JOIN OppSkill os ON o.opp_id = os.opp_id
LEFT JOIN ProfileSkill ps
       ON os.skill_id = ps.skill_id AND ps.profile_id = :profile_id
GROUP BY o.opp_id, o.title, o.org_name, o.opp_type
ORDER BY (0.8 * req_matched / NULLIF(req_total, 0)
        + 0.2 * bon_matched / NULLIF(bon_total, 0)) DESC
LIMIT 5;
```

This joins `Opportunity`, `OppSkill`, and `ProfileSkill` and uses conditional aggregation to compute the weighted match score in a single pass.

#### Aggregate Query — Networking Statistics

`GET /networking/{profile_id}/stats` returns:

```sql
SELECT
    COUNT(*)                                         AS total_attempts,
    COUNT(*) FILTER (WHERE outcome = 'Replied')      AS replies,
    COUNT(*) FILTER (WHERE outcome = 'Rejected')     AS rejections,
    COUNT(*) FILTER (WHERE outcome = 'Ghosted')      AS ghosted,
    COUNT(*) FILTER (WHERE outcome = 'Pending')      AS pending,
    ROUND(100.0 * COUNT(*) FILTER (WHERE outcome = 'Replied')
          / NULLIF(COUNT(*), 0), 1)                  AS reply_rate_pct
FROM NetworkingAttempt
WHERE profile_id = :profile_id;
```

#### Update Records

- `PATCH /networking/{attempt_id}/outcome` — updates outcome on a networking attempt.
- `PUT /user/{uid}/profile-ext` — updates extended profile metadata (avatar, bio, school, LinkedIn).
- `PUT /user/{uid}/tasks` — replaces the daily task list.
- `PUT /user/{uid}/courses/{uc_id}` — updates course status (In Progress / Completed).

#### Delete Records

- `DELETE /profiles/{profile_id}/skills/{skill_id}` — removes a skill from a profile.
- `DELETE /user/{uid}/contacts/{contact_id}` — removes a networking contact.
- `DELETE /user/{uid}/jobs/{job_id}` — removes a saved job application.

### 3.2 Advanced Functions

#### Advanced Function 1: Temporal Match Timeline

**What it does:** Given a profile and an opportunity, the system reconstructs how the user's match percentage changed over time as they acquired skills.

**Endpoint:** `GET /match/{profile_id}/{opp_id}/timeline`

**Implementation:** For every distinct date on which the user acquired a skill relevant to the target opportunity, the system re-evaluates the match formula as of that date. The result is a chronological series of `(date, match_pct)` pairs rendered as a line chart.

```sql
WITH skill_dates AS (
    SELECT DISTINCT acquired_at::date AS snap_date
    FROM ProfileSkill WHERE profile_id = :profile_id
),
req AS (SELECT skill_id FROM OppSkill WHERE opp_id = :opp_id AND is_required),
bon AS (SELECT skill_id FROM OppSkill WHERE opp_id = :opp_id AND NOT is_required)
SELECT
    sd.snap_date,
    ROUND(100.0 * (
        0.8 * COUNT(ps.skill_id) FILTER (
            WHERE ps.skill_id IN (SELECT skill_id FROM req)
            AND ps.acquired_at::date <= sd.snap_date
        ) / NULLIF((SELECT COUNT(*) FROM req), 0)
      + 0.2 * COUNT(ps.skill_id) FILTER (
            WHERE ps.skill_id IN (SELECT skill_id FROM bon)
            AND ps.acquired_at::date <= sd.snap_date
        ) / NULLIF((SELECT COUNT(*) FROM bon), 0)
    ), 2) AS match_pct
FROM skill_dates sd
CROSS JOIN ProfileSkill ps
WHERE ps.profile_id = :profile_id
GROUP BY sd.snap_date
ORDER BY sd.snap_date;
```

**Why it is advanced:** No existing career platform tracks skill acquisition over time or visualizes skill progression toward a target role. The query involves a CROSS JOIN between date snapshots and profile skills, and conditional aggregation that filters by date — multiple concepts that required significant iteration to design and optimize. The result turns a static match score into a learning-progress narrative.

#### Advanced Function 2: Hybrid Resume Analysis Engine

**What it does:** The user uploads a PDF résumé and pastes a job description. The system extracts skills from both, computes a match score using a two-component hybrid formula, identifies gaps, and returns ranked course recommendations for each gap skill.

**Endpoint:** `POST /analyze` (multipart form: PDF file + JD text)

**Implementation:**

1. **PDF text extraction** — `pypdf` extracts raw text from all pages of the uploaded résumé.
2. **Skill extraction** — a 40+ term keyword dictionary (organized by domain: CS, BME, Data Science, soft skills) is scanned against both texts using case-insensitive matching.
3. **Cosine similarity** — résumé and JD text are converted to term-frequency vectors; cosine similarity is computed from the dot product divided by the product of norms.
4. **Hybrid score** — `match_pct = 0.70 × keyword_overlap_ratio + 0.30 × cosine_similarity × 100`
5. **Gap-driven recommendations** — for each gap skill, a query fetches resources from `Resource` joined through `ResourceSkill`.

**Why it is advanced:** Keyword-only matching is insufficient because résumés use synonyms and paraphrasing. The cosine similarity component captures semantic overlap beyond exact keyword hits. The 70/30 weighting was empirically tuned across the seed dataset. Integrating PDF parsing, vector math, and SQL recommendation joins in a single stateless request required multiple days of implementation and testing.

---

## 4. Implementation Details

### 4.1 Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| Database | PostgreSQL 15 | Full SQL support, native array types, `TIMESTAMPTZ` for temporal queries, ACID guarantees |
| Backend | Python 3.11, FastAPI | Async request handling, automatic OpenAPI docs, Pydantic validation |
| ORM / Query | SQLAlchemy Core with `text()` | Raw SQL for complex analytical queries; connection pooling and parameterized queries |
| PDF Processing | pypdf | Pure-Python, no system dependencies |
| Frontend | React 19, Create React App | Component model maps well to profile/opportunity/resource cards |
| Charts | Recharts | Declarative chart components that integrate with React state |

### 4.2 Front-End Architecture

The React frontend is a single-page application in `frontend/src/App.jsx`. The flow is:

1. **Landing page** — introduces C3 with title, tagline, and a "Get Started" call to action.
2. **Login page** — accepts username and password before granting dashboard access.
3. **Dashboard** — tab-based navigation with the following views:
   - **Today** — activity calendar (GitHub-style heatmap), weekly goals, and daily task tracking.
   - **Matches** — top-5 opportunity matches with percentage breakdown and skill gap list.
   - **Resources** — learning resources recommended for a selected opportunity's skill gaps.
   - **Resume Analyzer** — PDF upload + JD paste form with results panel.
   - **Networking** — log outreach attempts, update outcomes, view aggregate stats.
   - **Jobs / Courses / Contacts** — saved application tracking with status management.

State is managed with React hooks (`useState`, `useEffect`, `useCallback`). All API calls use the native `fetch` API.

### 4.3 Backend Architecture

The backend is a single FastAPI application (`backend/main.py`) with the following structure:

- **Startup:** `lifespan` context manager creates a `SessionLocal` connection pool.
- **Auth routes** (`/auth/*`): registration and login.
- **Match routes** (`/match/*`): single-match analysis, top-5 matches, match timeline.
- **Recommendation routes** (`/recommend/*`): resource and LeetCode recommendations per skill gap.
- **Opportunity / Skill routes**: read-only catalog endpoints.
- **Profile routes** (`/profiles/*`): profile CRUD and skill management.
- **Networking routes** (`/networking/*`): attempt logging, outcome updates, stats.
- **User state routes** (`/user/*`): extended profile, tasks, task logs, contacts, courses, jobs, resume analysis history.
- **Resume analysis route** (`/analyze`): multipart file + form field.

CORS is enabled for `http://localhost:3000`.

### 4.4 Data Sources

The database is seeded with realistic synthetic data (`backend/seed.sql` and `backend/migration_v2.sql`):

- **23 skills** across CS, BME, Data Science, and Education domains, drawn from real job descriptions.
- **8 opportunities** modeled after real postings (Google SWE intern, NIH ML fellowship, Coursera EdTech role, etc.) with accurate skill requirements.
- **10 learning resources** from Coursera, MIT OpenCourseWare, and YouTube.
- **8 LeetCode problems** with real problem numbers and topic tags.
- **4 demo users** with pre-built profiles and skill histories enabling timeline demos.

---

## 5. Experiences

### What We Learned

**Temporal SQL design** was the most intellectually demanding part of the project. Storing `acquired_at` timestamps on `ProfileSkill` seems simple, but reconstructing historical match scores requires careful reasoning about window semantics — a skill "existed" at a date if and only if `acquired_at::date <= snap_date`. Getting this right in a single SQL query (rather than iterating in Python) required several iterations and careful use of CROSS JOIN and conditional aggregation.

**Hybrid scoring for resume analysis** taught us that keyword overlap alone is noisy. Short job descriptions and résumés with dense bullet points produce unstable keyword counts. Adding a cosine similarity component over the full vocabulary stabilized scores and improved qualitative agreement with manual review.

**Schema evolution** mid-project was painful. The initial schema had no user-state tables (tasks, courses, job applications), which were added in `migration_v2.sql`. Running incremental migrations without losing seed data required careful `IF NOT EXISTS` guards and sequential `ALTER TABLE` statements.

**React state management at scale** — the frontend grew to nearly 2,000 lines in a single file. While workable for a course project, a production system would decompose this into feature-level components and introduce a state management library to eliminate prop-drilling.

### Hard Problems Solved

1. **PostgreSQL permissions on Windows:** The default PostgreSQL setup on Windows does not auto-create a role matching the OS user. Resolving `permission denied for schema public` errors required explicitly creating the `jenif` role, granting schema privileges, and setting default privileges for future tables.
2. **Character encoding errors in seed data:** Special Unicode characters (ellipsis `…`, emoji) in seed SQL caused `WIN1252 → UTF8` conversion failures. These were replaced with ASCII equivalents and the Badge table (which contained emoji-heavy data) was removed from the seed entirely.
3. **Cosine similarity without NumPy:** To keep the dependency footprint small, cosine similarity was implemented in pure Python using `collections.Counter` and standard math — no external ML library required.
4. **CORS in development:** React's dev server runs on port 3000 while FastAPI runs on port 8000. Configuring `CORSMiddleware` with the correct origins, methods, and headers required non-trivial debugging.

### Future Extensions

- **Real-time opportunity ingestion:** A scheduled scraper that pulls new REU and internship postings nightly and inserts them into `Opportunity`.
- **LLM-enhanced skill extraction:** Replace keyword matching in the resume analyzer with a fine-tuned NER model for higher recall on paraphrased skills.
- **Collaborative filtering:** Use `MatchSnapshot` history across users to build a "users like you also matched" recommendation.
- **PostgreSQL full-text search:** Index `Opportunity.description` with `tsvector` for free-text opportunity search.
- **Authentication hardening:** Replace the current front-end-only login with JWT-backed authentication wired to the backend `/auth` routes.

---