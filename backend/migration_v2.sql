-- =============================================================
--  CAREER MATCHER  |  migration_v2.sql
--  New tables for frontend-managed state persistence
--  Run: psql -U postgres -d career_matcher -f migration_v2.sql
-- =============================================================

-- Ensure a default user exists (user_id = 1) for the demo
INSERT INTO AppUser (user_id, email, display_name)
VALUES (1, 'jenifer@demo.com', 'Jenifer Nguyen')
ON CONFLICT (user_id) DO NOTHING;

-- Restart sequence past 1 so new registrations don't collide
SELECT setval('appuser_user_id_seq', GREATEST((SELECT MAX(user_id) FROM AppUser), 1));

-- ─────────────────────────────────────────────
--  Extended user profile (1-1 with AppUser)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS UserProfileExt (
    user_id    INT PRIMARY KEY REFERENCES AppUser(user_id) ON DELETE CASCADE,
    name       VARCHAR(150),
    domain     VARCHAR(100),
    avatar     VARCHAR(10),
    bio        TEXT,
    school     VARCHAR(200),
    grad_year  VARCHAR(10),
    linkedin   VARCHAR(500),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────
--  Daily tasks list per user
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS DailyTask (
    user_id  INT  NOT NULL REFERENCES AppUser(user_id) ON DELETE CASCADE,
    task_id  INT  NOT NULL,
    icon     VARCHAR(10),
    task     VARCHAR(200),
    done     BOOLEAN DEFAULT FALSE,
    PRIMARY KEY (user_id, task_id)
);

-- ─────────────────────────────────────────────
--  Activity log: one row per user per day
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS TaskLog (
    user_id  INT         NOT NULL REFERENCES AppUser(user_id) ON DELETE CASCADE,
    log_date VARCHAR(50) NOT NULL,   -- JS toDateString() e.g. "Thu Apr 10 2025"
    entries  JSONB       NOT NULL DEFAULT '[]',
    PRIMARY KEY (user_id, log_date)
);

-- ─────────────────────────────────────────────
--  Networking contacts per user
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS UserContact (
    contact_id SERIAL PRIMARY KEY,
    user_id    INT          NOT NULL REFERENCES AppUser(user_id) ON DELETE CASCADE,
    name       VARCHAR(150) NOT NULL,
    position   VARCHAR(200),
    linkedin   VARCHAR(500),
    notes      TEXT,
    outcome    VARCHAR(30)  NOT NULL DEFAULT 'Not Contacted',
    reached    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────
--  Courses tracked per user
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS UserCourse (
    course_id  SERIAL PRIMARY KEY,
    user_id    INT          NOT NULL REFERENCES AppUser(user_id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    provider   VARCHAR(200),
    url        VARCHAR(500),
    status     VARCHAR(20)  NOT NULL DEFAULT 'Not Started',
    skills     TEXT[]       NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────
--  Job descriptions saved per user
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS UserJob (
    job_id      SERIAL PRIMARY KEY,
    user_id     INT          NOT NULL REFERENCES AppUser(user_id) ON DELETE CASCADE,
    company     VARCHAR(200) NOT NULL,
    role        VARCHAR(200) NOT NULL,
    location    VARCHAR(200),
    deadline    DATE,
    link        VARCHAR(500),
    description TEXT,
    app_status  VARCHAR(20)  NOT NULL DEFAULT 'Saved',
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────
--  Resume analysis history per user
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ResumeAnalysis (
    analysis_id SERIAL PRIMARY KEY,
    user_id     INT          NOT NULL REFERENCES AppUser(user_id) ON DELETE CASCADE,
    analyzed_at TIMESTAMPTZ  DEFAULT NOW(),
    match_pct   NUMERIC(5,2),
    label       VARCHAR(50)  -- display label e.g. "Apr 10"
);
