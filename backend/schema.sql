-- =============================================================
--  CAREER & EDUCATION MATCHER  |  schema.sql
--  Strong entities are standalone. Weak entities are marked (W).
-- =============================================================

-- ─────────────────────────────────────────────
--  STRONG ENTITIES
-- ─────────────────────────────────────────────

CREATE TABLE AppUser (
    user_id       SERIAL PRIMARY KEY,
    email         VARCHAR(255) UNIQUE NOT NULL,
    display_name  VARCHAR(100) NOT NULL,
    created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- A Skill is a canonical, global node (e.g., "Python", "MATLAB", "PCR")
CREATE TABLE Skill (
    skill_id    SERIAL PRIMARY KEY,
    skill_name  VARCHAR(100) UNIQUE NOT NULL,
    domain      VARCHAR(50)  -- 'CS','BME','Data','Education','General'
);

-- An Opportunity is a job, internship, REU, fellowship, etc.
CREATE TABLE Opportunity (
    opp_id          SERIAL PRIMARY KEY,
    title           VARCHAR(200) NOT NULL,
    org_name        VARCHAR(200) NOT NULL,
    opp_type        VARCHAR(50)  NOT NULL, -- 'Internship','REU','Fellowship','Job','Workshop'
    location        VARCHAR(150),
    remote          BOOLEAN DEFAULT FALSE,
    app_open_date   DATE,
    app_close_date  DATE,
    description     TEXT,
    url             VARCHAR(500),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- A Course / Resource that teaches skills
CREATE TABLE Resource (
    resource_id     SERIAL PRIMARY KEY,
    title           VARCHAR(200) NOT NULL,
    provider        VARCHAR(100),           -- 'Coursera','MIT OCW','LeetCode','YouTube'
    resource_type   VARCHAR(50),            -- 'Course','Article','Video','Problem Set'
    url             VARCHAR(500),
    difficulty      VARCHAR(20),            -- 'Beginner','Intermediate','Advanced'
    domain          VARCHAR(50),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- LeetCode problem catalog (syncs with LC concept; can be populated via LC public API)
CREATE TABLE LeetcodeProblem (
    lc_id           SERIAL PRIMARY KEY,
    lc_number       INT UNIQUE NOT NULL,
    title           VARCHAR(200) NOT NULL,
    difficulty      VARCHAR(20),            -- 'Easy','Medium','Hard'
    url             VARCHAR(500),
    topic_tags      TEXT[]                  -- e.g. ARRAY['DP','Graph','Hash Table']
);

-- ─────────────────────────────────────────────
--  MULTI-PROFILE (STRONG — child of AppUser)
--  A user owns multiple Profiles (CS, BME, etc.)
-- ─────────────────────────────────────────────

CREATE TABLE Profile (
    profile_id    SERIAL PRIMARY KEY,
    user_id       INT NOT NULL REFERENCES AppUser(user_id) ON DELETE CASCADE,
    label         VARCHAR(100) NOT NULL,   -- e.g. "CS Graduate", "BME Researcher"
    domain        VARCHAR(50)  NOT NULL,   -- 'CS','BME','Data','Education'
    bio           TEXT,
    created_at    TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, label)                -- one label per user
);

-- ─────────────────────────────────────────────
--  WEAK ENTITIES  (existence depends on parent)
-- ─────────────────────────────────────────────

-- (W) ProfileSkill — a skill OWNED by a specific profile, with acquisition timestamp
--     This enables temporal match % queries ("what was my match on 2024-01-01?")
CREATE TABLE ProfileSkill (
    profile_id      INT NOT NULL REFERENCES Profile(profile_id) ON DELETE CASCADE,
    skill_id        INT NOT NULL REFERENCES Skill(skill_id)     ON DELETE CASCADE,
    proficiency     VARCHAR(20) DEFAULT 'Beginner', -- 'Beginner','Intermediate','Advanced'
    acquired_at     TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (profile_id, skill_id)
);

-- (W) OppSkill — skills REQUIRED by an opportunity
CREATE TABLE OppSkill (
    opp_id      INT NOT NULL REFERENCES Opportunity(opp_id) ON DELETE CASCADE,
    skill_id    INT NOT NULL REFERENCES Skill(skill_id)     ON DELETE CASCADE,
    is_required BOOLEAN DEFAULT TRUE,   -- FALSE = "nice to have"
    PRIMARY KEY (opp_id, skill_id)
);

-- (W) ResourceSkill — skills TAUGHT by a resource
CREATE TABLE ResourceSkill (
    resource_id INT NOT NULL REFERENCES Resource(resource_id) ON DELETE CASCADE,
    skill_id    INT NOT NULL REFERENCES Skill(skill_id)       ON DELETE CASCADE,
    PRIMARY KEY (resource_id, skill_id)
);

-- (W) LeetcodeSkill — DS&A skills mapped to LeetCode problems
CREATE TABLE LeetcodeSkill (
    lc_id       INT NOT NULL REFERENCES LeetcodeProblem(lc_id) ON DELETE CASCADE,
    skill_id    INT NOT NULL REFERENCES Skill(skill_id)        ON DELETE CASCADE,
    PRIMARY KEY (lc_id, skill_id)
);

-- ─────────────────────────────────────────────
--  GAMIFICATION — "Rejection Challenge"
-- ─────────────────────────────────────────────

-- (W) NetworkingAttempt — each outreach message is weak on Profile
CREATE TABLE NetworkingAttempt (
    attempt_id      SERIAL PRIMARY KEY,
    profile_id      INT NOT NULL REFERENCES Profile(profile_id) ON DELETE CASCADE,
    contact_name    VARCHAR(150),
    platform        VARCHAR(50) DEFAULT 'LinkedIn',  -- 'LinkedIn','Email','Twitter'
    message_draft   TEXT,
    sent_at         TIMESTAMPTZ DEFAULT NOW(),
    outcome         VARCHAR(50) DEFAULT 'Pending',   -- 'Pending','Replied','Rejected','Ghosted'
    opp_id          INT REFERENCES Opportunity(opp_id) ON DELETE SET NULL  -- optional link
);

-- Badge definitions (strong — global catalog)
CREATE TABLE Badge (
    badge_id    SERIAL PRIMARY KEY,
    name        VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon        VARCHAR(50),      -- emoji or icon key
    threshold   INT NOT NULL      -- number of attempts / rejections needed
);

-- (W) ProfileBadge — badges EARNED by a profile
CREATE TABLE ProfileBadge (
    profile_id  INT NOT NULL REFERENCES Profile(profile_id) ON DELETE CASCADE,
    badge_id    INT NOT NULL REFERENCES Badge(badge_id)     ON DELETE CASCADE,
    earned_at   TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (profile_id, badge_id)
);

-- ─────────────────────────────────────────────
--  MATCH CACHE  (optional denorm for performance)
-- ─────────────────────────────────────────────

-- (W) Stores pre-computed match scores so dashboards don't recalculate every render
CREATE TABLE MatchSnapshot (
    snapshot_id     SERIAL PRIMARY KEY,
    profile_id      INT NOT NULL REFERENCES Profile(profile_id) ON DELETE CASCADE,
    opp_id          INT NOT NULL REFERENCES Opportunity(opp_id) ON DELETE CASCADE,
    match_pct       NUMERIC(5,2) NOT NULL,   -- 0.00 – 100.00
    snapped_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (profile_id, opp_id, snapped_at)
);