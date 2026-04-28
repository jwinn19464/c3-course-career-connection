-- =============================================================
--  CAREER & EDUCATION MATCHER  |  seed.sql
--  Synthetic data spanning CS, BME, Data Science, Education
-- =============================================================

-- ─── AppUsers ────────────────────────────────────────────────
INSERT INTO AppUser (email, display_name) VALUES
  ('alex.reyes@uni.edu',    'Alex Reyes'),       -- CS grad student
  ('priya.nair@uni.edu',    'Priya Nair'),        -- BME undergrad
  ('jordan.wu@uni.edu',     'Jordan Wu'),          -- Data Science MS
  ('sam.finch@uni.edu',     'Sam Finch');          -- CS + Education double

-- ─── Skills ──────────────────────────────────────────────────
INSERT INTO Skill (skill_name, domain) VALUES
  -- CS
  ('Python',             'CS'),
  ('SQL',                'CS'),
  ('Java',               'CS'),
  ('Data Structures',    'CS'),
  ('Algorithms',         'CS'),
  ('REST APIs',          'CS'),
  ('Docker',             'CS'),
  ('Git',                'CS'),
  -- BME
  ('MATLAB',             'BME'),
  ('Signal Processing',  'BME'),
  ('PCR',                'BME'),
  ('Cell Culture',       'BME'),
  ('Medical Imaging',    'BME'),
  ('Arduino',            'BME'),
  -- Data
  ('Machine Learning',   'Data'),
  ('R',                  'Data'),
  ('Statistics',         'Data'),
  ('Data Visualization', 'Data'),
  ('TensorFlow',         'Data'),
  ('Pandas',             'Data'),
  -- Education / Soft
  ('Curriculum Design',  'Education'),
  ('Public Speaking',    'Education'),
  ('Technical Writing',  'Education');

-- ─── Profiles ─────────────────────────────────────────────────
INSERT INTO Profile (user_id, label, domain, bio) VALUES
  (1, 'CS Graduate',      'CS',        'Focusing on backend systems and APIs.'),
  (1, 'Data Researcher',  'Data',      'Side interest in ML pipelines.'),
  (2, 'BME Undergrad',    'BME',       'Interested in neural prosthetics and REUs.'),
  (3, 'Data Science MS',  'Data',      'Specializing in health data analytics.'),
  (4, 'CS Developer',     'CS',        'Loves building EdTech tools.'),
  (4, 'EdTech Designer',  'Education', 'Wants to create adaptive learning systems.');

-- ─── ProfileSkills (with temporal spread for "Finch model") ───
-- Profile 1: Alex – CS Graduate
INSERT INTO ProfileSkill (profile_id, skill_id, proficiency, acquired_at) VALUES
  (1,  1, 'Advanced',      '2022-08-15'), -- Python
  (1,  2, 'Intermediate',  '2023-01-10'), -- SQL
  (1,  3, 'Intermediate',  '2022-09-01'), -- Java
  (1,  4, 'Advanced',      '2022-08-15'), -- Data Structures
  (1,  5, 'Advanced',      '2023-03-20'), -- Algorithms
  (1,  6, 'Beginner',      '2024-02-01'), -- REST APIs
  (1,  8, 'Intermediate',  '2023-06-05'); -- Git

-- Profile 2: Alex – Data Researcher
INSERT INTO ProfileSkill (profile_id, skill_id, proficiency, acquired_at) VALUES
  (2, 15, 'Beginner',      '2024-09-01'), -- ML
  (2, 20, 'Intermediate',  '2024-01-15'), -- Pandas
  (2, 17, 'Intermediate',  '2023-11-01'); -- Statistics

-- Profile 3: Priya – BME Undergrad
INSERT INTO ProfileSkill (profile_id, skill_id, proficiency, acquired_at) VALUES
  (3,  9, 'Intermediate',  '2023-01-20'), -- MATLAB
  (3, 10, 'Beginner',      '2023-08-10'), -- Signal Processing
  (3, 11, 'Intermediate',  '2022-09-05'), -- PCR
  (3, 14, 'Beginner',      '2024-03-01'), -- Arduino
  (3,  1, 'Beginner',      '2024-01-10'); -- Python (crossover!)

-- Profile 4: Jordan – Data Science MS
INSERT INTO ProfileSkill (profile_id, skill_id, proficiency, acquired_at) VALUES
  (4,  1, 'Advanced',      '2021-06-01'), -- Python
  (4, 15, 'Advanced',      '2022-05-15'), -- ML
  (4, 19, 'Intermediate',  '2023-02-20'), -- TensorFlow
  (4, 16, 'Advanced',      '2021-09-01'), -- R
  (4, 17, 'Advanced',      '2021-09-01'), -- Statistics
  (4, 13, 'Intermediate',  '2023-07-01'), -- Medical Imaging (crossover!)
  (4, 18, 'Advanced',      '2022-11-01'); -- Data Visualization

-- Profile 5: Sam – CS Developer
INSERT INTO ProfileSkill (profile_id, skill_id, proficiency, acquired_at) VALUES
  (5,  1, 'Advanced',      '2021-01-01'), -- Python
  (5,  2, 'Intermediate',  '2022-03-10'), -- SQL
  (5,  6, 'Advanced',      '2023-01-05'), -- REST APIs
  (5,  7, 'Beginner',      '2024-05-01'), -- Docker
  (5,  8, 'Advanced',      '2021-06-01'); -- Git

-- Profile 6: Sam – EdTech Designer
INSERT INTO ProfileSkill (profile_id, skill_id, proficiency, acquired_at) VALUES
  (6, 21, 'Advanced',      '2020-09-01'), -- Curriculum Design
  (6, 22, 'Intermediate',  '2021-03-01'), -- Public Speaking
  (6, 23, 'Advanced',      '2022-06-15'); -- Technical Writing

-- ─── Opportunities ────────────────────────────────────────────
INSERT INTO Opportunity (title, org_name, opp_type, location, remote, app_open_date, app_close_date, description, url) VALUES
  ('Software Engineering Intern',         'Google',            'Internship', 'Mountain View, CA', FALSE, '2024-09-01','2024-10-31', 'Build scalable backend systems.',                       'https://careers.google.com'),
  ('REU in Neural Engineering',           'NSF / Johns Hopkins','REU',       'Baltimore, MD',     FALSE, '2024-12-01','2025-01-31', 'Research on brain-computer interfaces.',                'https://nsf.gov/reu'),
  ('Data Science Intern – Health AI',     'Mayo Clinic',       'Internship', 'Rochester, MN',     TRUE,  '2024-09-15','2024-11-15', 'Analyze EHR data with ML models.',                     'https://jobs.mayoclinic.org'),
  ('ML Research Fellowship',              'NIH',               'Fellowship', 'Bethesda, MD',      FALSE, '2024-10-01','2024-12-15', 'Apply deep learning to genomics data.',                 'https://www.training.nih.gov'),
  ('EdTech Product Intern',               'Khan Academy',      'Internship', 'Remote',            TRUE,  '2024-08-01','2024-09-30', 'Design adaptive learning modules.',                     'https://khanacademy.org/jobs'),
  ('Biomedical Signal Processing REU',    'Georgia Tech',      'REU',        'Atlanta, GA',       FALSE, '2024-11-01','2025-02-01', 'Process wearable sensor data.',                         'https://gatech.edu/reu'),
  ('Full Stack Dev – EdTech Startup',     'Synthesis',         'Job',        'Remote',            TRUE,  '2024-07-01','2025-06-30', 'Build React + FastAPI educational apps.',               'https://synthesis.com/careers'),
  ('Data Analyst Intern',                 'CDC',               'Internship', 'Atlanta, GA',       FALSE, '2024-09-01','2024-10-31', 'Visualize public health data in R and Python.',         'https://cdc.gov/careers');

-- ─── OppSkills (required skills per opportunity) ──────────────
-- Google SWE Intern: Python, DS, Algorithms, Git
INSERT INTO OppSkill VALUES (1,1,TRUE),(1,4,TRUE),(1,5,TRUE),(1,8,TRUE),(1,6,FALSE);
-- NSF REU Neural Eng: MATLAB, Signal Processing, Arduino (nice), Python (nice)
INSERT INTO OppSkill VALUES (2,9,TRUE),(2,10,TRUE),(2,14,FALSE),(2,1,FALSE);
-- Mayo Data Science: Python, ML, TensorFlow, Medical Imaging, Statistics
INSERT INTO OppSkill VALUES (3,1,TRUE),(3,15,TRUE),(3,19,TRUE),(3,13,FALSE),(3,17,TRUE);
-- NIH ML Fellowship: ML, TensorFlow, Python, Statistics, R
INSERT INTO OppSkill VALUES (4,15,TRUE),(4,19,TRUE),(4,1,TRUE),(4,17,TRUE),(4,16,FALSE);
-- Khan Academy EdTech: Curriculum Design, Python, Public Speaking (nice)
INSERT INTO OppSkill VALUES (5,21,TRUE),(5,1,TRUE),(5,22,FALSE),(5,23,FALSE);
-- GT BME REU: MATLAB, Signal Processing, Arduino, PCR (nice)
INSERT INTO OppSkill VALUES (6,9,TRUE),(6,10,TRUE),(6,14,TRUE),(6,11,FALSE);
-- Synthesis Full Stack: Python, REST APIs, SQL, Docker, Git
INSERT INTO OppSkill VALUES (7,1,TRUE),(7,6,TRUE),(7,2,TRUE),(7,7,FALSE),(7,8,TRUE);
-- CDC Data Analyst: R, Python, Statistics, Data Visualization
INSERT INTO OppSkill VALUES (8,16,TRUE),(8,1,TRUE),(8,17,TRUE),(8,18,TRUE);

-- ─── Resources ────────────────────────────────────────────────
INSERT INTO Resource (title, provider, resource_type, url, difficulty, domain) VALUES
  ('Python for Everybody',              'Coursera',    'Course',      'https://coursera.org/specializations/python',         'Beginner',     'CS'),
  ('Fast API Full Course',              'YouTube',     'Video',       'https://youtu.be/0sOvCWFmrtA',                        'Intermediate', 'CS'),
  ('Intro to Machine Learning',         'fast.ai',     'Course',      'https://course.fast.ai',                              'Intermediate', 'Data'),
  ('MATLAB Onramp',                     'MathWorks',   'Course',      'https://matlabacademy.mathworks.com',                 'Beginner',     'BME'),
  ('Signal Processing Fundamentals',   'MIT OCW',     'Course',      'https://ocw.mit.edu/6.341',                           'Advanced',     'BME'),
  ('Statistics with R',                 'Duke / Coursera','Course',   'https://coursera.org/specializations/statistics',    'Intermediate', 'Data'),
  ('Curriculum Design 101',             'ISTE',        'Article',     'https://iste.org/resources',                         'Beginner',     'Education'),
  ('Docker for Developers',             'DockerDocs',  'Article',     'https://docs.docker.com/get-started',                'Intermediate', 'CS'),
  ('TensorFlow Developer Certificate', 'Google',      'Course',      'https://tensorflow.org/certificate',                 'Intermediate', 'Data'),
  ('Data Visualization in R (ggplot2)','Hadley/GitHub','Course',     'https://ggplot2.tidyverse.org',                      'Intermediate', 'Data');

-- ─── ResourceSkills ───────────────────────────────────────────
INSERT INTO ResourceSkill VALUES
  (1,1),(1,20),   -- Python for Everybody → Python, Pandas
  (2,1),(2,6),    -- FastAPI → Python, REST APIs
  (3,15),(3,19),  -- fast.ai → ML, TensorFlow
  (4,9),          -- MATLAB Onramp → MATLAB
  (5,10),(5,9),   -- MIT Signal Processing → Signal Processing, MATLAB
  (6,17),(6,16),  -- Stats w/ R → Statistics, R
  (7,21),(7,22),  -- Curriculum Design → Curriculum Design, Public Speaking
  (8,7),          -- Docker → Docker
  (9,19),(9,15),  -- TF Cert → TensorFlow, ML
  (10,18),(10,16);-- ggplot2 → Data Viz, R

-- ─── LeetCode Problems ────────────────────────────────────────
INSERT INTO LeetcodeProblem (lc_number, title, difficulty, url, topic_tags) VALUES
  (1,   'Two Sum',                    'Easy',   'https://leetcode.com/problems/two-sum',                  ARRAY['Array','Hash Table']),
  (53,  'Maximum Subarray',           'Medium', 'https://leetcode.com/problems/maximum-subarray',         ARRAY['Array','DP']),
  (200, 'Number of Islands',          'Medium', 'https://leetcode.com/problems/number-of-islands',        ARRAY['Graph','BFS','DFS']),
  (70,  'Climbing Stairs',            'Easy',   'https://leetcode.com/problems/climbing-stairs',          ARRAY['DP']),
  (146, 'LRU Cache',                  'Medium', 'https://leetcode.com/problems/lru-cache',                ARRAY['Hash Table','Linked List']),
  (23,  'Merge K Sorted Lists',       'Hard',   'https://leetcode.com/problems/merge-k-sorted-lists',     ARRAY['Heap','Linked List']),
  (76,  'Minimum Window Substring',   'Hard',   'https://leetcode.com/problems/minimum-window-substring', ARRAY['Sliding Window','Hash Table']),
  (300, 'Longest Increasing Subseq.', 'Medium', 'https://leetcode.com/problems/longest-increasing-subsequence', ARRAY['DP','Binary Search']);

-- ─── LeetcodeSkills ───────────────────────────────────────────
INSERT INTO LeetcodeSkill VALUES
  (1,4),(1,5),   -- Two Sum → DS, Algorithms
  (2,4),(2,5),
  (3,4),(3,5),
  (4,5),
  (5,4),(5,5),
  (6,4),(6,5),
  (7,5),
  (8,5);

-- ─── NetworkingAttempts ───────────────────────────────────────
INSERT INTO NetworkingAttempt (profile_id, contact_name, platform, message_draft, sent_at, outcome, opp_id) VALUES
  (1, 'Dr. Maria Chen',    'LinkedIn', 'Hi Dr. Chen, I admire your work on distributed systems...', '2024-10-01 09:00', 'Replied',   1),
  (1, 'Recruiting Team',   'Email',    'Dear Google Recruiting, I am applying for SWE Intern...',  '2024-10-03 11:00', 'Rejected',  1),
  (3, 'Prof. James Park',  'LinkedIn', 'Hello Prof. Park, I am interested in your REU...',         '2025-01-05 14:00', 'Pending',   2),
  (3, 'Dr. Aisha Patel',   'Email',    'Dear Dr. Patel, I am a BME student passionate about BCI...','2025-01-10 10:00', 'Replied',   6),
  (4, 'Health AI Team',    'LinkedIn', 'Hi, I would love to discuss the Data Science Intern role...','2024-10-20 16:00', 'Ghosted',   3),
  (5, 'Sam Torres',        'LinkedIn', 'Hi Sam, I built an EdTech app and would love your input...', '2024-09-15 08:30', 'Replied',   5),
  (1, 'Kevin Zhao',        'LinkedIn', 'Hi Kevin, your ML blog post on transformers was great...',   '2024-11-01 10:00', 'Pending',   NULL),
  (1, 'HR @ Synthesis',    'Email',    'Hello, attaching my resume for the Full Stack role...',      '2024-11-15 09:00', 'Rejected',  7);

-- ─── MatchSnapshot (pre-computed samples) ─────────────────────
-- These show Alex's CS profile match against Google SWE at two dates
INSERT INTO MatchSnapshot (profile_id, opp_id, match_pct, snapped_at) VALUES
  (1, 1, 60.00, '2023-03-20'),  -- Before REST APIs skill
  (1, 1, 80.00, '2024-02-01'),  -- After REST APIs
  (3, 2, 50.00, '2024-03-01'),  -- Priya vs NSF REU
  (4, 3, 75.00, '2024-10-20'),  -- Jordan vs Mayo
  (6, 5, 66.67, '2024-09-15');  -- Sam EdTech vs Khan Academy