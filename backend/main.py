"""
Career & Education Matcher  |  main.py
FastAPI + SQLAlchemy + JWT Auth + Full CRUD
Run: uvicorn main:app --reload
"""

from datetime import datetime, timedelta
from typing import Optional
from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
from pydantic import BaseModel
from jose import JWTError, jwt
from passlib.context import CryptContext
from dotenv import load_dotenv
import os

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

# ─── Config ───────────────────────────────────────────────────
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://user:password@localhost/career_matcher")
SECRET_KEY   = os.getenv("SECRET_KEY", "change-me-in-production-use-a-long-random-string")
ALGORITHM    = "HS256"
TOKEN_EXPIRE_MINUTES = 60 * 8  # 8 hours

engine   = create_engine(DATABASE_URL)
pwd_ctx  = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2   = OAuth2PasswordBearer(tokenUrl="/auth/login")

def get_db():
    with Session(engine) as session:
        yield session

app = FastAPI(title="Career & Education Matcher", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ══════════════════════════════════════════════════════════════
#  AUTH HELPERS
# ══════════════════════════════════════════════════════════════

def hash_password(plain: str) -> str:
    return pwd_ctx.hash(plain)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_ctx.verify(plain, hashed)

def create_token(data: dict) -> str:
    payload = data.copy()
    payload["exp"] = datetime.utcnow() + timedelta(minutes=TOKEN_EXPIRE_MINUTES)
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

def get_current_user(token: str = Depends(oauth2), db: Session = Depends(get_db)):
    """Decode JWT and return the AppUser row. Raises 401 if invalid."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: int = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    row = db.execute(
        text("SELECT user_id, email, display_name FROM AppUser WHERE user_id = :uid"),
        {"uid": user_id}
    ).fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="User not found")
    return dict(row._mapping)


# ══════════════════════════════════════════════════════════════
#  SECTION 0 — AUTHENTICATION  (register / login)
# ══════════════════════════════════════════════════════════════

class RegisterBody(BaseModel):
    email: str
    display_name: str
    password: str

@app.post("/auth/register", status_code=201)
def register(body: RegisterBody, db: Session = Depends(get_db)):
    existing = db.execute(
        text("SELECT 1 FROM AppUser WHERE email = :e"), {"e": body.email}
    ).fetchone()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    result = db.execute(text("""
        INSERT INTO AppUser (email, display_name, hashed_password)
        VALUES (:e, :n, :p) RETURNING user_id
    """), {"e": body.email, "n": body.display_name, "p": hash_password(body.password)})
    db.commit()
    user_id = result.fetchone().user_id

    # Auto-create a default profile for new users
    db.execute(text("""
        INSERT INTO Profile (user_id, label, domain, bio)
        VALUES (:uid, :label, 'CS', 'New profile')
    """), {"uid": user_id, "label": f"{body.display_name}'s Profile"})
    db.commit()

    token = create_token({"sub": user_id})
    return {"access_token": token, "token_type": "bearer",
            "user_id": user_id, "display_name": body.display_name}


# OAuth2PasswordRequestForm expects form fields (username + password)
@app.post("/auth/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    row = db.execute(
        text("SELECT user_id, display_name, hashed_password FROM AppUser WHERE email = :e"),
        {"e": form.username}
    ).fetchone()
    if not row or not verify_password(form.password, row.hashed_password or ""):
        raise HTTPException(status_code=401, detail="Incorrect email or password")

    token = create_token({"sub": row.user_id})
    return {"access_token": token, "token_type": "bearer",
            "user_id": row.user_id, "display_name": row.display_name}


@app.get("/auth/me")
def me(current_user: dict = Depends(get_current_user)):
    return current_user


# ══════════════════════════════════════════════════════════════
#  SECTION 1 — MATCH ALGORITHM
#
#  match_pct(t) = 100 * [0.8 * |R∩P(t)|/|R| + 0.2 * |B∩P(t)|/|B|]
# ══════════════════════════════════════════════════════════════

def compute_match(profile_id: int, opp_id: int,
                  as_of: datetime, db: Session) -> dict:
    profile_skills = db.execute(text("""
        SELECT skill_id FROM ProfileSkill
        WHERE profile_id = :pid AND acquired_at <= :asof
    """), {"pid": profile_id, "asof": as_of}).fetchall()
    profile_skill_ids = {row.skill_id for row in profile_skills}

    opp_skills = db.execute(text("""
        SELECT skill_id, is_required FROM OppSkill WHERE opp_id = :oid
    """), {"oid": opp_id}).fetchall()

    required = {r.skill_id for r in opp_skills if r.is_required}
    bonus    = {r.skill_id for r in opp_skills if not r.is_required}

    if not required:
        return {"match_pct": 0.0, "message": "Opportunity has no required skills defined."}

    req_matched = required & profile_skill_ids
    bon_matched = bonus    & profile_skill_ids
    req_ratio   = len(req_matched) / len(required)
    bon_ratio   = (len(bon_matched) / len(bonus)) if bonus else 0.0
    weight_req  = 0.8 if bonus else 1.0
    weight_bon  = 0.2 if bonus else 0.0
    match_pct   = round(100 * (weight_req * req_ratio + weight_bon * bon_ratio), 2)

    gap_ids = required - profile_skill_ids
    gap_names = []
    if gap_ids:
        rows = db.execute(text(
            "SELECT skill_name FROM Skill WHERE skill_id = ANY(:ids)"
        ), {"ids": list(gap_ids)}).fetchall()
        gap_names = [r.skill_name for r in rows]

    return {
        "profile_id": profile_id,
        "opp_id": opp_id,
        "as_of": as_of.isoformat(),
        "match_pct": match_pct,
        "required_matched": len(req_matched),
        "required_total": len(required),
        "skill_gaps": gap_names,
    }


# ══════════════════════════════════════════════════════════════
#  SECTION 2 — MATCH ENDPOINTS
# ══════════════════════════════════════════════════════════════

@app.get("/match/{profile_id}/{opp_id}")
def get_match(profile_id: int, opp_id: int,
              as_of: Optional[str] = None, db: Session = Depends(get_db)):
    dt = datetime.fromisoformat(as_of) if as_of else datetime.utcnow()
    return compute_match(profile_id, opp_id, dt, db)


@app.get("/match/{profile_id}/top")
def get_top_matches(profile_id: int, limit: int = 5,
                    as_of: Optional[str] = None, db: Session = Depends(get_db)):
    dt = datetime.fromisoformat(as_of) if as_of else datetime.utcnow()
    opps = db.execute(text("SELECT opp_id FROM Opportunity")).fetchall()
    results = [compute_match(profile_id, row.opp_id, dt, db) for row in opps]
    results.sort(key=lambda x: x.get("match_pct", 0), reverse=True)
    return results[:limit]


@app.get("/match/{profile_id}/{opp_id}/timeline")
def get_match_timeline(profile_id: int, opp_id: int, db: Session = Depends(get_db)):
    milestones = db.execute(text("""
        SELECT DISTINCT acquired_at FROM ProfileSkill
        WHERE profile_id = :pid ORDER BY acquired_at
    """), {"pid": profile_id}).fetchall()
    return [
        {"date": m.acquired_at.date().isoformat(),
         "match_pct": compute_match(profile_id, opp_id, m.acquired_at, db)["match_pct"]}
        for m in milestones
    ]


# ══════════════════════════════════════════════════════════════
#  SECTION 3 — RESOURCE RECOMMENDATION
# ══════════════════════════════════════════════════════════════

@app.get("/recommend/resources/{profile_id}/{opp_id}")
def recommend_resources(profile_id: int, opp_id: int, db: Session = Depends(get_db)):
    match_data = compute_match(profile_id, opp_id, datetime.utcnow(), db)
    gaps = match_data.get("skill_gaps", [])
    if not gaps:
        return {"message": "No skill gaps!", "resources": []}
    resources = db.execute(text("""
        SELECT DISTINCT r.resource_id, r.title, r.provider, r.resource_type,
               r.url, r.difficulty, s.skill_name
        FROM Resource r
        JOIN ResourceSkill rs ON r.resource_id = rs.resource_id
        JOIN Skill s ON rs.skill_id = s.skill_id
        WHERE s.skill_name = ANY(:gaps) ORDER BY r.difficulty
    """), {"gaps": gaps}).fetchall()
    return {"skill_gaps": gaps, "resources": [dict(r._mapping) for r in resources]}


@app.get("/recommend/leetcode/{profile_id}/{opp_id}")
def recommend_leetcode(profile_id: int, opp_id: int, db: Session = Depends(get_db)):
    match_data = compute_match(profile_id, opp_id, datetime.utcnow(), db)
    gaps = match_data.get("skill_gaps", [])
    problems = db.execute(text("""
        SELECT DISTINCT lp.lc_number, lp.title, lp.difficulty, lp.url, lp.topic_tags,
               s.skill_name
        FROM LeetcodeProblem lp
        JOIN LeetcodeSkill ls ON lp.lc_id = ls.lc_id
        JOIN Skill s ON ls.skill_id = s.skill_id
        WHERE s.skill_name = ANY(:gaps) ORDER BY lp.difficulty
    """), {"gaps": gaps}).fetchall()
    return {"skill_gaps": gaps, "problems": [dict(r._mapping) for r in problems]}


# ══════════════════════════════════════════════════════════════
#  SECTION 4 — GAMIFICATION (Rejection / Networking Challenge)
# ══════════════════════════════════════════════════════════════

class AttemptCreate(BaseModel):
    contact_name: str
    platform: str = "LinkedIn"
    message_draft: Optional[str] = None
    opp_id: Optional[int] = None

@app.post("/networking/{profile_id}/attempt", status_code=201)
def log_attempt(profile_id: int, body: AttemptCreate,
                current_user: dict = Depends(get_current_user),
                db: Session = Depends(get_db)):
    result = db.execute(text("""
        INSERT INTO NetworkingAttempt (profile_id, contact_name, platform, message_draft, opp_id)
        VALUES (:pid, :cn, :pl, :md, :oid) RETURNING attempt_id
    """), {"pid": profile_id, "cn": body.contact_name,
           "pl": body.platform, "md": body.message_draft, "oid": body.opp_id})
    db.commit()
    attempt_id = result.fetchone().attempt_id

    total = db.execute(text(
        "SELECT COUNT(*) AS cnt FROM NetworkingAttempt WHERE profile_id = :pid"
    ), {"pid": profile_id}).scalar()

    new_badges = _award_badges(profile_id, total, None, db)
    return {"attempt_id": attempt_id, "total_attempts": total, "badges_earned": new_badges}


class OutcomeUpdate(BaseModel):
    outcome: str  # 'Replied' | 'Rejected' | 'Ghosted' | 'Pending'

@app.patch("/networking/{attempt_id}/outcome")
def update_outcome(attempt_id: int, body: OutcomeUpdate,
                   current_user: dict = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    row = db.execute(text("""
        UPDATE NetworkingAttempt SET outcome = :outcome
        WHERE attempt_id = :aid RETURNING profile_id
    """), {"outcome": body.outcome, "aid": attempt_id}).fetchone()
    db.commit()
    if not row:
        raise HTTPException(status_code=404, detail="Attempt not found")
    new_badges = []
    if body.outcome == "Rejected":
        rejections = db.execute(text("""
            SELECT COUNT(*) FROM NetworkingAttempt
            WHERE profile_id = :pid AND outcome = 'Rejected'
        """), {"pid": row.profile_id}).scalar()
        new_badges = _award_badges(row.profile_id, None, rejections, db)
    return {"message": "Outcome updated", "badges_earned": new_badges}


@app.delete("/networking/{attempt_id}", status_code=204)
def delete_attempt(attempt_id: int,
                   current_user: dict = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    result = db.execute(text(
        "DELETE FROM NetworkingAttempt WHERE attempt_id = :aid RETURNING attempt_id"
    ), {"aid": attempt_id})
    db.commit()
    if not result.fetchone():
        raise HTTPException(status_code=404, detail="Attempt not found")


def _award_badges(profile_id, attempts, rejections, db):
    earned = []
    badges = db.execute(text("SELECT badge_id, name, threshold FROM Badge")).fetchall()
    for b in badges:
        already = db.execute(text("""
            SELECT 1 FROM ProfileBadge WHERE profile_id=:pid AND badge_id=:bid
        """), {"pid": profile_id, "bid": b.badge_id}).fetchone()
        if already:
            continue
        grant = False
        if attempts is not None and "Rejection" not in b.name and "Skin" not in b.name:
            grant = attempts >= b.threshold
        if rejections is not None and ("Rejection" in b.name or "Skin" in b.name):
            grant = rejections >= b.threshold
        if grant:
            db.execute(text("""
                INSERT INTO ProfileBadge (profile_id, badge_id)
                VALUES (:pid, :bid) ON CONFLICT DO NOTHING
            """), {"pid": profile_id, "bid": b.badge_id})
            db.commit()
            earned.append(b.name)
    return earned


@app.get("/networking/{profile_id}/recent")
def networking_recent(profile_id: int, limit: int = 10, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT na.attempt_id, na.contact_name, na.platform, na.outcome,
               na.message_draft, na.sent_at, o.title AS opp
        FROM NetworkingAttempt na
        LEFT JOIN Opportunity o ON na.opp_id = o.opp_id
        WHERE na.profile_id = :pid
        ORDER BY na.sent_at DESC LIMIT :lim
    """), {"pid": profile_id, "lim": limit}).fetchall()
    return [dict(r._mapping) for r in rows]


@app.get("/networking/{profile_id}/stats")
def networking_stats(profile_id: int, db: Session = Depends(get_db)):
    stats = db.execute(text("""
        SELECT
          COUNT(*)                                              AS total_attempts,
          SUM(CASE WHEN outcome='Replied'  THEN 1 ELSE 0 END)  AS replies,
          SUM(CASE WHEN outcome='Rejected' THEN 1 ELSE 0 END)  AS rejections,
          SUM(CASE WHEN outcome='Ghosted'  THEN 1 ELSE 0 END)  AS ghosted,
          SUM(CASE WHEN outcome='Pending'  THEN 1 ELSE 0 END)  AS pending
        FROM NetworkingAttempt WHERE profile_id = :pid
    """), {"pid": profile_id}).fetchone()
    badges = db.execute(text("""
        SELECT b.name, b.icon, pb.earned_at
        FROM ProfileBadge pb JOIN Badge b ON pb.badge_id = b.badge_id
        WHERE pb.profile_id = :pid
    """), {"pid": profile_id}).fetchall()
    return {"stats": dict(stats._mapping), "badges": [dict(r._mapping) for r in badges]}


# ══════════════════════════════════════════════════════════════
#  SECTION 5 — PROFILES CRUD
# ══════════════════════════════════════════════════════════════

@app.get("/profiles/{user_id}")
def get_profiles(user_id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT p.*, COUNT(ps.skill_id) AS skill_count
        FROM Profile p
        LEFT JOIN ProfileSkill ps ON p.profile_id = ps.profile_id
        WHERE p.user_id = :uid
        GROUP BY p.profile_id
    """), {"uid": user_id}).fetchall()
    return [dict(r._mapping) for r in rows]


class ProfileUpdate(BaseModel):
    bio: Optional[str] = None
    label: Optional[str] = None

@app.patch("/profiles/{profile_id}")
def update_profile(profile_id: int, body: ProfileUpdate,
                   current_user: dict = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    sets, params = [], {"pid": profile_id}
    if body.bio is not None:
        sets.append("bio = :bio"); params["bio"] = body.bio
    if body.label is not None:
        sets.append("label = :label"); params["label"] = body.label
    if not sets:
        raise HTTPException(status_code=400, detail="Nothing to update")
    db.execute(text(f"UPDATE Profile SET {', '.join(sets)} WHERE profile_id = :pid"), params)
    db.commit()
    return {"message": "Profile updated"}


# ══════════════════════════════════════════════════════════════
#  SECTION 6 — PROFILE SKILLS CRUD
# ══════════════════════════════════════════════════════════════

@app.get("/profiles/{profile_id}/skills")
def get_profile_skills(profile_id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT s.skill_id, s.skill_name, s.domain, ps.proficiency, ps.acquired_at
        FROM ProfileSkill ps JOIN Skill s ON ps.skill_id = s.skill_id
        WHERE ps.profile_id = :pid ORDER BY ps.acquired_at DESC
    """), {"pid": profile_id}).fetchall()
    return [dict(r._mapping) for r in rows]


class SkillAdd(BaseModel):
    skill_id: int
    proficiency: str = "Beginner"

@app.post("/profiles/{profile_id}/skills", status_code=201)
def add_profile_skill(profile_id: int, body: SkillAdd,
                      current_user: dict = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    existing = db.execute(text("""
        SELECT 1 FROM ProfileSkill WHERE profile_id=:pid AND skill_id=:sid
    """), {"pid": profile_id, "sid": body.skill_id}).fetchone()
    if existing:
        raise HTTPException(status_code=409, detail="Skill already on profile")
    db.execute(text("""
        INSERT INTO ProfileSkill (profile_id, skill_id, proficiency)
        VALUES (:pid, :sid, :prof)
    """), {"pid": profile_id, "sid": body.skill_id, "prof": body.proficiency})
    db.commit()
    return {"message": "Skill added"}


@app.delete("/profiles/{profile_id}/skills/{skill_id}", status_code=204)
def remove_profile_skill(profile_id: int, skill_id: int,
                         current_user: dict = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    result = db.execute(text("""
        DELETE FROM ProfileSkill WHERE profile_id=:pid AND skill_id=:sid
        RETURNING skill_id
    """), {"pid": profile_id, "sid": skill_id})
    db.commit()
    if not result.fetchone():
        raise HTTPException(status_code=404, detail="Skill not found on profile")


# ══════════════════════════════════════════════════════════════
#  SECTION 7 — OPPORTUNITIES  (read + filter)
# ══════════════════════════════════════════════════════════════

@app.get("/opportunities")
def list_opportunities(opp_type: Optional[str] = None, db: Session = Depends(get_db)):
    query = """
        SELECT o.*, ARRAY_AGG(s.skill_name) FILTER (WHERE s.skill_name IS NOT NULL) AS required_skills
        FROM Opportunity o
        LEFT JOIN OppSkill os ON o.opp_id = os.opp_id AND os.is_required = TRUE
        LEFT JOIN Skill s ON os.skill_id = s.skill_id
    """
    params = {}
    if opp_type:
        query += " WHERE o.opp_type = :otype"; params["otype"] = opp_type
    query += " GROUP BY o.opp_id ORDER BY o.app_open_date DESC"
    rows = db.execute(text(query), params).fetchall()
    return [dict(r._mapping) for r in rows]


# ══════════════════════════════════════════════════════════════
#  SECTION 8 — SKILLS CATALOG (for dropdowns)
# ══════════════════════════════════════════════════════════════

@app.get("/skills")
def list_skills(domain: Optional[str] = None, db: Session = Depends(get_db)):
    if domain:
        rows = db.execute(text(
            "SELECT * FROM Skill WHERE domain = :d ORDER BY skill_name"
        ), {"d": domain}).fetchall()
    else:
        rows = db.execute(text("SELECT * FROM Skill ORDER BY domain, skill_name")).fetchall()
    return [dict(r._mapping) for r in rows]


# ══════════════════════════════════════════════════════════════
#  SECTION 9 — RESUME ANALYSIS  (keyword + cosine similarity)
# ══════════════════════════════════════════════════════════════

import base64, io, re, math
from collections import Counter

# Common tech/soft skills to look for
SKILL_KEYWORDS = [
    "python","java","javascript","typescript","c++","c#","go","rust","ruby","swift","kotlin","scala",
    "react","vue","angular","node","express","django","flask","fastapi","spring","rails",
    "sql","postgresql","mysql","sqlite","mongodb","redis","elasticsearch","dynamodb",
    "aws","azure","gcp","docker","kubernetes","terraform","ansible","ci/cd","github actions",
    "machine learning","deep learning","nlp","computer vision","pytorch","tensorflow","scikit-learn","pandas","numpy",
    "rest","graphql","grpc","microservices","api","websocket",
    "git","linux","bash","agile","scrum","jira","figma",
    "communication","leadership","teamwork","problem solving","critical thinking",
    "data analysis","statistics","data visualization","tableau","power bi",
    "html","css","tailwind","sass","webpack","vite",
    "testing","jest","pytest","selenium","cypress","tdd",
    "security","oauth","jwt","encryption","devops","sre",
]

def extract_pdf_text(pdf_base64: str) -> str:
    try:
        from pypdf import PdfReader
        data = base64.b64decode(pdf_base64)
        reader = PdfReader(io.BytesIO(data))
        return " ".join(page.extract_text() or "" for page in reader.pages)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read PDF: {e}")

def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z][a-z0-9+#.\-]*", text.lower())

def find_skills(text: str) -> list[str]:
    text_lower = text.lower()
    found = []
    for skill in SKILL_KEYWORDS:
        # match whole word / phrase
        pattern = r"\b" + re.escape(skill) + r"\b"
        if re.search(pattern, text_lower):
            found.append(skill)
    return found

def cosine_similarity(text_a: str, text_b: str) -> float:
    tokens_a = Counter(tokenize(text_a))
    tokens_b = Counter(tokenize(text_b))
    vocab = set(tokens_a) | set(tokens_b)
    dot = sum(tokens_a[w] * tokens_b[w] for w in vocab)
    mag_a = math.sqrt(sum(v*v for v in tokens_a.values()))
    mag_b = math.sqrt(sum(v*v for v in tokens_b.values()))
    if mag_a == 0 or mag_b == 0:
        return 0.0
    return dot / (mag_a * mag_b)

# Minimal course suggestions for gap skills
COURSE_SUGGESTIONS = {
    "docker":       {"title": "Docker Getting Started", "provider": "Docker Docs", "difficulty": "Beginner", "url": "https://docs.docker.com/get-started/"},
    "kubernetes":   {"title": "Kubernetes Basics", "provider": "kubernetes.io", "difficulty": "Intermediate", "url": "https://kubernetes.io/docs/tutorials/kubernetes-basics/"},
    "python":       {"title": "Python for Everybody", "provider": "Coursera", "difficulty": "Beginner", "url": "https://www.coursera.org/specializations/python"},
    "machine learning": {"title": "Machine Learning Specialization", "provider": "Coursera", "difficulty": "Intermediate", "url": "https://www.coursera.org/specializations/machine-learning-introduction"},
    "react":        {"title": "React – The Complete Guide", "provider": "Udemy", "difficulty": "Beginner", "url": "https://www.udemy.com/course/react-the-complete-guide-incl-redux/"},
    "aws":          {"title": "AWS Cloud Practitioner Essentials", "provider": "AWS", "difficulty": "Beginner", "url": "https://aws.amazon.com/training/learn-about/cloud-practitioner/"},
    "sql":          {"title": "SQL for Data Science", "provider": "Coursera", "difficulty": "Beginner", "url": "https://www.coursera.org/learn/sql-for-data-science"},
    "typescript":   {"title": "TypeScript Handbook", "provider": "typescriptlang.org", "difficulty": "Beginner", "url": "https://www.typescriptlang.org/docs/handbook/"},
    "git":          {"title": "Git & GitHub Crash Course", "provider": "freeCodeCamp", "difficulty": "Beginner", "url": "https://www.youtube.com/watch?v=RGOj5yH7evk"},
    "testing":      {"title": "JavaScript Testing Introduction", "provider": "Academind", "difficulty": "Beginner", "url": "https://www.youtube.com/watch?v=r9HdJ8P6GQI"},
    "ci/cd":        {"title": "GitHub Actions – The Complete Guide", "provider": "Udemy", "difficulty": "Intermediate", "url": "https://www.udemy.com/course/github-actions-the-complete-guide/"},
    "graphql":      {"title": "GraphQL Full Course", "provider": "freeCodeCamp", "difficulty": "Intermediate", "url": "https://www.youtube.com/watch?v=ed8SzALpx1Q"},
}


class AnalyzeBody(BaseModel):
    pdf_base64: str
    job_description: str

@app.post("/analyze")
def analyze_resume(body: AnalyzeBody):
    resume_text = extract_pdf_text(body.pdf_base64)
    jd_text = body.job_description

    resume_skills = find_skills(resume_text)
    jd_skills     = find_skills(jd_text)

    resume_set = set(resume_skills)
    jd_set     = set(jd_skills)

    matched = sorted(resume_set & jd_set)
    gaps    = sorted(jd_set - resume_set)

    # Blend keyword overlap ratio (70%) + cosine similarity (30%)
    keyword_ratio = len(matched) / len(jd_set) if jd_set else 0.0
    cosine        = cosine_similarity(resume_text, jd_text)
    match_pct     = round((0.7 * keyword_ratio + 0.3 * cosine) * 100, 1)

    courses = []
    for gap in gaps:
        suggestion = COURSE_SUGGESTIONS.get(gap)
        if suggestion:
            courses.append({"skill": gap, **suggestion})

    summary = (
        f"Your resume matches {len(matched)} of {len(jd_set)} detected job skills "
        f"({match_pct}% overall fit)."
    ) if jd_set else "No recognizable skills detected in the job description."

    strengths    = [f"Has '{s}'" for s in matched[:5]]
    suggestions  = [f"Add experience with '{g}'" for g in gaps[:5]]

    return {
        "resumeSkills": resume_skills,
        "jdSkills":     jd_skills,
        "matched":      matched,
        "gaps":         gaps,
        "matchPct":     match_pct,
        "summary":      summary,
        "courses":      courses,
        "strengths":    strengths,
        "suggestions":  suggestions,
    }


# ══════════════════════════════════════════════════════════════
#  SECTION 10 — USER STATE PERSISTENCE
#  Tables: UserProfileExt, DailyTask, TaskLog,
#          UserContact, UserCourse, UserJob, ResumeAnalysis
# ══════════════════════════════════════════════════════════════

import json as _json

# ── helpers ───────────────────────────────────────────────────

def _ensure_user(uid: int, db: Session):
    row = db.execute(text("SELECT 1 FROM AppUser WHERE user_id=:uid"), {"uid": uid}).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail=f"User {uid} not found")


# ── Profile ext ───────────────────────────────────────────────

class ProfileExtBody(BaseModel):
    name:      Optional[str] = None
    domain:    Optional[str] = None
    avatar:    Optional[str] = None
    bio:       Optional[str] = None
    school:    Optional[str] = None
    grad_year: Optional[str] = None
    linkedin:  Optional[str] = None

@app.get("/user/{uid}/profile-ext")
def get_profile_ext(uid: int, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    row = db.execute(text("SELECT * FROM UserProfileExt WHERE user_id=:uid"), {"uid": uid}).fetchone()
    return dict(row._mapping) if row else {}

@app.put("/user/{uid}/profile-ext")
def upsert_profile_ext(uid: int, body: ProfileExtBody, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    db.execute(text("""
        INSERT INTO UserProfileExt (user_id, name, domain, avatar, bio, school, grad_year, linkedin, updated_at)
        VALUES (:uid, :name, :domain, :avatar, :bio, :school, :grad_year, :linkedin, NOW())
        ON CONFLICT (user_id) DO UPDATE SET
            name=EXCLUDED.name, domain=EXCLUDED.domain, avatar=EXCLUDED.avatar,
            bio=EXCLUDED.bio, school=EXCLUDED.school, grad_year=EXCLUDED.grad_year,
            linkedin=EXCLUDED.linkedin, updated_at=NOW()
    """), {"uid": uid, **body.model_dump()})
    db.commit()
    return {"ok": True}


# ── Daily tasks ───────────────────────────────────────────────

class TaskItem(BaseModel):
    id:   int
    icon: str
    task: str
    done: bool

@app.get("/user/{uid}/tasks")
def get_tasks(uid: int, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    rows = db.execute(text(
        "SELECT task_id AS id, icon, task, done FROM DailyTask WHERE user_id=:uid ORDER BY task_id"
    ), {"uid": uid}).fetchall()
    return [dict(r._mapping) for r in rows]

@app.put("/user/{uid}/tasks")
def upsert_tasks(uid: int, tasks: list[TaskItem], db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    for t in tasks:
        db.execute(text("""
            INSERT INTO DailyTask (user_id, task_id, icon, task, done)
            VALUES (:uid, :tid, :icon, :task, :done)
            ON CONFLICT (user_id, task_id) DO UPDATE SET icon=EXCLUDED.icon, task=EXCLUDED.task, done=EXCLUDED.done
        """), {"uid": uid, "tid": t.id, "icon": t.icon, "task": t.task, "done": t.done})
    db.commit()
    return {"ok": True}


# ── Task log ─────────────────────────────────────────────────

class TaskLogEntry(BaseModel):
    entries: list  # list of {id, icon, task}

@app.get("/user/{uid}/tasklog")
def get_tasklog(uid: int, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    rows = db.execute(text(
        "SELECT log_date, entries FROM TaskLog WHERE user_id=:uid"
    ), {"uid": uid}).fetchall()
    return {r.log_date: r.entries for r in rows}

@app.put("/user/{uid}/tasklog/{log_date}")
def upsert_tasklog(uid: int, log_date: str, body: TaskLogEntry, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    db.execute(text("""
        INSERT INTO TaskLog (user_id, log_date, entries)
        VALUES (:uid, :date, :entries::jsonb)
        ON CONFLICT (user_id, log_date) DO UPDATE SET entries=EXCLUDED.entries
    """), {"uid": uid, "date": log_date, "entries": _json.dumps(body.entries)})
    db.commit()
    return {"ok": True}


# ── Contacts ─────────────────────────────────────────────────

class ContactBody(BaseModel):
    name:     str
    position: Optional[str] = ""
    linkedin: Optional[str] = ""
    notes:    Optional[str] = ""
    outcome:  Optional[str] = "Not Contacted"
    reached:  Optional[bool] = False

class ContactUpdate(BaseModel):
    name:     Optional[str] = None
    position: Optional[str] = None
    linkedin: Optional[str] = None
    notes:    Optional[str] = None
    outcome:  Optional[str] = None
    reached:  Optional[bool] = None

@app.get("/user/{uid}/contacts")
def get_contacts(uid: int, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    rows = db.execute(text(
        "SELECT contact_id AS id, name, position, linkedin, notes, outcome, reached FROM UserContact WHERE user_id=:uid ORDER BY created_at"
    ), {"uid": uid}).fetchall()
    return [dict(r._mapping) for r in rows]

@app.post("/user/{uid}/contacts", status_code=201)
def add_contact(uid: int, body: ContactBody, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    row = db.execute(text("""
        INSERT INTO UserContact (user_id, name, position, linkedin, notes, outcome, reached)
        VALUES (:uid, :name, :position, :linkedin, :notes, :outcome, :reached)
        RETURNING contact_id AS id, name, position, linkedin, notes, outcome, reached
    """), {"uid": uid, **body.model_dump()}).fetchone()
    db.commit()
    return dict(row._mapping)

@app.put("/user/{uid}/contacts/{cid}")
def update_contact(uid: int, cid: int, body: ContactUpdate, db: Session = Depends(get_db)):
    sets, params = [], {"uid": uid, "cid": cid}
    for field, val in body.model_dump(exclude_none=True).items():
        sets.append(f"{field}=:{field}"); params[field] = val
    if not sets:
        raise HTTPException(400, "Nothing to update")
    db.execute(text(f"UPDATE UserContact SET {', '.join(sets)} WHERE contact_id=:cid AND user_id=:uid"), params)
    db.commit()
    return {"ok": True}

@app.delete("/user/{uid}/contacts/{cid}", status_code=204)
def delete_contact(uid: int, cid: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM UserContact WHERE contact_id=:cid AND user_id=:uid"), {"cid": cid, "uid": uid})
    db.commit()


# ── Courses ───────────────────────────────────────────────────

class CourseBody(BaseModel):
    title:    str
    provider: Optional[str] = ""
    url:      Optional[str] = ""
    status:   Optional[str] = "Not Started"
    skills:   Optional[list[str]] = []

class CourseUpdate(BaseModel):
    title:    Optional[str] = None
    provider: Optional[str] = None
    url:      Optional[str] = None
    status:   Optional[str] = None
    skills:   Optional[list[str]] = None

@app.get("/user/{uid}/courses")
def get_courses(uid: int, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    rows = db.execute(text(
        "SELECT course_id AS id, title, provider, url, status, skills FROM UserCourse WHERE user_id=:uid ORDER BY created_at"
    ), {"uid": uid}).fetchall()
    return [dict(r._mapping) for r in rows]

@app.post("/user/{uid}/courses", status_code=201)
def add_course(uid: int, body: CourseBody, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    row = db.execute(text("""
        INSERT INTO UserCourse (user_id, title, provider, url, status, skills)
        VALUES (:uid, :title, :provider, :url, :status, :skills)
        RETURNING course_id AS id, title, provider, url, status, skills
    """), {"uid": uid, **body.model_dump()}).fetchone()
    db.commit()
    return dict(row._mapping)

@app.put("/user/{uid}/courses/{cid}")
def update_course(uid: int, cid: int, body: CourseUpdate, db: Session = Depends(get_db)):
    sets, params = [], {"uid": uid, "cid": cid}
    for field, val in body.model_dump(exclude_none=True).items():
        sets.append(f"{field}=:{field}"); params[field] = val
    if not sets:
        raise HTTPException(400, "Nothing to update")
    db.execute(text(f"UPDATE UserCourse SET {', '.join(sets)} WHERE course_id=:cid AND user_id=:uid"), params)
    db.commit()
    return {"ok": True}

@app.delete("/user/{uid}/courses/{cid}", status_code=204)
def delete_course(uid: int, cid: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM UserCourse WHERE course_id=:cid AND user_id=:uid"), {"cid": cid, "uid": uid})
    db.commit()


# ── Jobs ──────────────────────────────────────────────────────

class JobBody(BaseModel):
    company:     str
    role:        str
    location:    Optional[str] = ""
    deadline:    Optional[str] = None  # ISO date string or None
    link:        Optional[str] = ""
    description: Optional[str] = ""
    app_status:  Optional[str] = "Saved"

class JobUpdate(BaseModel):
    company:     Optional[str] = None
    role:        Optional[str] = None
    location:    Optional[str] = None
    deadline:    Optional[str] = None
    link:        Optional[str] = None
    description: Optional[str] = None
    app_status:  Optional[str] = None

@app.get("/user/{uid}/jobs")
def get_jobs(uid: int, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    rows = db.execute(text("""
        SELECT job_id AS id, company, role, location,
               deadline::text AS deadline, link, description, app_status AS "appStatus"
        FROM UserJob WHERE user_id=:uid ORDER BY created_at
    """), {"uid": uid}).fetchall()
    return [dict(r._mapping) for r in rows]

@app.post("/user/{uid}/jobs", status_code=201)
def add_job(uid: int, body: JobBody, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    d = body.model_dump()
    deadline = d.pop("deadline") or None
    app_status = d.pop("app_status")
    row = db.execute(text("""
        INSERT INTO UserJob (user_id, company, role, location, deadline, link, description, app_status)
        VALUES (:uid, :company, :role, :location, :deadline, :link, :description, :app_status)
        RETURNING job_id AS id, company, role, location, deadline::text, link, description, app_status
    """), {"uid": uid, "deadline": deadline, "app_status": app_status, **d}).fetchone()
    db.commit()
    row_dict = dict(row._mapping)
    row_dict["appStatus"] = row_dict.pop("app_status", row_dict.get("appStatus"))
    return row_dict

@app.put("/user/{uid}/jobs/{jid}")
def update_job(uid: int, jid: int, body: JobUpdate, db: Session = Depends(get_db)):
    sets, params = [], {"uid": uid, "jid": jid}
    for field, val in body.model_dump(exclude_none=True).items():
        col = "app_status" if field == "app_status" else field
        sets.append(f"{col}=:{field}"); params[field] = val if val != "" else None
    if not sets:
        raise HTTPException(400, "Nothing to update")
    db.execute(text(f"UPDATE UserJob SET {', '.join(sets)} WHERE job_id=:jid AND user_id=:uid"), params)
    db.commit()
    return {"ok": True}

@app.delete("/user/{uid}/jobs/{jid}", status_code=204)
def delete_job(uid: int, jid: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM UserJob WHERE job_id=:jid AND user_id=:uid"), {"jid": jid, "uid": uid})
    db.commit()


# ── Resume analysis history ───────────────────────────────────

class AnalysisEntry(BaseModel):
    match_pct: float
    label:     str

@app.get("/user/{uid}/analysis-history")
def get_analysis_history(uid: int, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    rows = db.execute(text(
        "SELECT label AS date, match_pct FROM ResumeAnalysis WHERE user_id=:uid ORDER BY analyzed_at"
    ), {"uid": uid}).fetchall()
    return [dict(r._mapping) for r in rows]

@app.post("/user/{uid}/analysis-history", status_code=201)
def add_analysis(uid: int, body: AnalysisEntry, db: Session = Depends(get_db)):
    _ensure_user(uid, db)
    db.execute(text("""
        INSERT INTO ResumeAnalysis (user_id, match_pct, label) VALUES (:uid, :pct, :label)
    """), {"uid": uid, "pct": body.match_pct, "label": body.label})
    db.commit()
    return {"ok": True}
