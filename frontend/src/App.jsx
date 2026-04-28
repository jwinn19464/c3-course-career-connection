import { useState, useRef, useEffect, useCallback } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

const API_BASE = "http://localhost:8000";
const USER_ID  = 1; // demo user

async function apiFetch(path, opts = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
  if (res.status === 204) return null;
  return res.json();
}

function useApi(url) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch(url)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [url]);
  return { data, loading };
}

// ── Synthetic data ────────────────────────────────────────────
const DEFAULT_PROFILE = { name: "Jenifer Nguyen", domain: "CS → Data Science", avatar: "🎓", bio: "", school: "", gradYear: "", linkedin: "" };

const CALENDAR_DATA = (() => {
  const days = [];
  const start = new Date("2026-01-05");
  for (let i = 0; i < 84; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const roll = Math.random();
    const status = i < 10 ? (roll < 0.3 ? "positive" : "neutral") :
      i < 30 ? (roll < 0.55 ? "positive" : roll < 0.8 ? "neutral" : "negative") :
      (roll < 0.65 ? "positive" : roll < 0.88 ? "neutral" : "negative");
    days.push({ date: d, status });
  }
  return days;
})();

const GOALS = [
  { id:1, icon:"💻", label:"Do 1 LeetCode problem",       completed:0,  total:14 },
  { id:2, icon:"📨", label:"Send 1 networking message",   completed:0,  total:14 },
  { id:3, icon:"📄", label:"Apply to 1 opportunity",      completed:0,  total:14 },
  { id:4, icon:"📚", label:"Watch 1 course video",        completed:0,  total:14 },
  { id:5, icon:"🧘", label:"Review skill gaps",           completed:0,  total:14 },
  { id:6, icon:"✍️", label:"Write a reflection",          completed:0,  total:14 },
  { id:7, icon:"🏆", label:"Complete 1 hard LC",          completed:0,  total:8  },
];




const SAMPLE_JD = `We are looking for a Software Engineer Intern to join our team.

Requirements:
- Proficiency in Python and SQL
- Experience with REST APIs and FastAPI or Flask
- Familiarity with Docker and containerization
- Knowledge of Machine Learning concepts (scikit-learn, TensorFlow)
- Experience with Git and version control
- Strong understanding of Data Structures and Algorithms
- Bonus: experience with React, TypeScript, or cloud platforms (AWS/GCP)`;

// ── Helpers ────────────────────────────────────────────────────
const outcomeColor = { Replied:"#4ade80", Rejected:"#f87171", Ghosted:"#94a3b8", Pending:"#fbbf24", "Not Contacted":"#cbd5e1" };
const statusColor  = { positive:"#4ade80", neutral:"#d1d5db", negative:"#f472b6" };
const pct = (c, t) => t === 0 ? 0 : Math.round((c / t) * 100);

const COURSE_DB = [
  { skill:"Docker",        title:"Docker for Developers",           provider:"DockerDocs",    url:"https://docs.docker.com/get-started",          difficulty:"Intermediate" },
  { skill:"Machine Learning", title:"Intro to ML",                  provider:"fast.ai",       url:"https://course.fast.ai",                       difficulty:"Intermediate" },
  { skill:"TensorFlow",    title:"TensorFlow Developer Certificate", provider:"Google",        url:"https://tensorflow.org/certificate",           difficulty:"Intermediate" },
  { skill:"React",         title:"React – The Complete Guide",      provider:"Udemy",         url:"https://udemy.com/react-complete",              difficulty:"Beginner" },
  { skill:"TypeScript",    title:"TypeScript Handbook",             provider:"Microsoft",     url:"https://typescriptlang.org/docs",              difficulty:"Intermediate" },
  { skill:"AWS",           title:"AWS Cloud Practitioner",          provider:"AWS",           url:"https://aws.amazon.com/training",              difficulty:"Beginner" },
  { skill:"GCP",           title:"Google Cloud Fundamentals",       provider:"Google Cloud",  url:"https://cloud.google.com/training",            difficulty:"Beginner" },
  { skill:"FastAPI",       title:"FastAPI Full Course",             provider:"YouTube",       url:"https://youtu.be/0sOvCWFmrtA",                 difficulty:"Intermediate" },
  { skill:"scikit-learn",  title:"ML with Python & scikit-learn",   provider:"Coursera",      url:"https://coursera.org/learn/machine-learning",  difficulty:"Intermediate" },
  { skill:"SQL",           title:"SQL for Data Science",            provider:"Coursera",      url:"https://coursera.org/learn/sql-for-data-science", difficulty:"Beginner" },
  { skill:"Python",        title:"Python for Everybody",            provider:"Coursera",      url:"https://coursera.org/specializations/python",  difficulty:"Beginner" },
  { skill:"Kubernetes",    title:"Kubernetes for Beginners",        provider:"KodeKloud",     url:"https://kodekloud.com/kubernetes",             difficulty:"Intermediate" },
  { skill:"Data Structures", title:"Algorithms & DS Masterclass",  provider:"Udemy",         url:"https://udemy.com/js-algorithms",              difficulty:"Intermediate" },
];

// ── Sub-components ────────────────────────────────────────────
function TabBar({ tabs, active, onChange }) {
  return (
    <div style={{ display:"flex", gap:4, background:"#f1f5f9", borderRadius:16, padding:4, marginBottom:20 }}>
      {tabs.map(t => (
        <button key={t} onClick={() => onChange(t)} style={{
          flex:1, padding:"8px 0", border:"none", borderRadius:12, cursor:"pointer",
          fontWeight:600, fontSize:12, transition:"all .2s",
          background: active===t ? "#fff" : "transparent",
          color: active===t ? "#16a34a" : "#64748b",
          boxShadow: active===t ? "0 1px 4px #0001" : "none"
        }}>{t}</button>
      ))}
    </div>
  );
}

const CALENDAR_VIEWS = {
  "Overall":      { color:"#4ade80", label:"Active",     icon:"🗓️", hex:"#4ade80" },
  "LeetCode":     { color:"#f59e0b", label:"Solved",     icon:"💻", hex:"#f59e0b" },
  "Networking":   { color:"#60a5fa", label:"Reached out",icon:"📨", hex:"#60a5fa" },
  "Applications": { color:"#a78bfa", label:"Applied",    icon:"📄", hex:"#a78bfa" },
  "Courses":      { color:"#34d399", label:"Studied",    icon:"📚", hex:"#34d399" },
  "Reflections":  { color:"#f472b6", label:"Reflected",  icon:"✍️", hex:"#f472b6" },
};

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// Map calendar view name → task icons that count toward it
const VIEW_ICONS = {
  "Overall":      ["💻","📨","📄","📚","✍️","🧘","🏆","🔬","🎯","💡","📝","🤝","🗂️","⚡","🌱"],
  "LeetCode":     ["💻","🏆"],
  "Networking":   ["📨","🤝"],
  "Applications": ["📄"],
  "Courses":      ["📚","🔬"],
  "Reflections":  ["✍️","📝"],
};

function buildCalData(taskLog) {
  const result = {};
  const today    = new Date(); today.setHours(0,0,0,0);
  const calEnd   = new Date(today);
  const calStart = new Date(today); calStart.setDate(calStart.getDate() - 26*7);
  calStart.setDate(calStart.getDate() - ((calStart.getDay()+6)%7));

  Object.keys(CALENDAR_VIEWS).forEach(view => {
    const icons = VIEW_ICONS[view];
    const days = [];
    const d = new Date(calStart);
    while (d <= calEnd) {
      const key = d.toDateString();
      const entries = (taskLog[key] || []).filter(e => icons.includes(e.icon));
      const active = entries.length > 0;
      const intensity = active ? Math.min(1, entries.length / 3) : 0;
      days.push({
        date: new Date(d),
        active,
        intensity: active ? Math.max(0.4, intensity) : 0,
        note: active ? entries[0].task : null,
        entries,
        count: entries.length,
      });
      d.setDate(d.getDate()+1);
    }
    result[view] = days;
  });
  return result;
}

const CUSTOM_ICONS = ["💻","📨","📄","📚","✍️","🧘","🏆","🔬","🎯","💡","📝","🤝","🗂️","⚡","🌱"];
let _customId = 9000;

function AddCustomEntry({ onAdd }) {
  const [open, setOpen]   = useState(false);
  const [text, setText]   = useState("");
  const [icon, setIcon]   = useState("🎯");
  const submit = () => {
    if (!text.trim()) return;
    onAdd({ id: _customId++, icon, task: text.trim() });
    setText(""); setIcon("🎯"); setOpen(false);
  };
  if (!open) return (
    <button onClick={() => setOpen(true)} style={{ width:"100%", marginTop:12, padding:"8px 0",
      borderRadius:10, border:"1.5px dashed #cbd5e1", background:"transparent",
      color:"#94a3b8", fontWeight:600, fontSize:13, cursor:"pointer" }}>
      + Add custom goal
    </button>
  );
  return (
    <div style={{ marginTop:12, background:"#f8fafc", borderRadius:14, padding:12 }}>
      <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginBottom:8 }}>
        {CUSTOM_ICONS.map(ic => (
          <button key={ic} onClick={() => setIcon(ic)} style={{
            fontSize:16, width:32, height:32, borderRadius:8, cursor:"pointer",
            background: icon===ic ? "#d1fae5" : "#fff",
            border: icon===ic ? "2px solid #4ade80" : "1.5px solid #e2e8f0"
          }}>{ic}</button>
        ))}
      </div>
      <input value={text} onChange={e => setText(e.target.value)} placeholder="Goal description"
        style={{ width:"100%", padding:"8px 10px", borderRadius:10, border:"1.5px solid #e2e8f0",
          fontSize:13, outline:"none", boxSizing:"border-box", marginBottom:8 }} />
      <div style={{ display:"flex", gap:8 }}>
        <button onClick={submit} style={{ flex:1, padding:"7px 0", borderRadius:10, background:"#16a34a", color:"#fff", border:"none", fontWeight:700, fontSize:13, cursor:"pointer" }}>Add</button>
        <button onClick={() => { setOpen(false); setText(""); }} style={{ flex:1, padding:"7px 0", borderRadius:10, background:"#f1f5f9", color:"#64748b", border:"none", fontWeight:700, fontSize:13, cursor:"pointer" }}>Cancel</button>
      </div>
    </div>
  );
}

function ActivityCalendar({ taskLog, setTaskLog, tasks }) {
  const [view, setView]         = useState("Overall");
  const [open, setOpen]         = useState(false);
  const [selected, setSelected] = useState(null);
  const [dayDrawer, setDayDrawer] = useState(null); // date key for drawer
  const scrollRef = useRef(null);
  const cfg     = CALENDAR_VIEWS[view];
  const calData = buildCalData(taskLog);
  const data    = calData[view];

  // Build week columns
  const weeks = [];
  for (let i = 0; i < data.length; i += 7) weeks.push(data.slice(i, i+7));

  // Month label positions: find first week that starts in each new month
  const monthLabels = [];
  weeks.forEach((week, wi) => {
    const firstDay = week.find(d => d.date);
    if (!firstDay) return;
    const m = firstDay.date.getMonth();
    const y = firstDay.date.getFullYear();
    if (wi === 0 || weeks[wi-1][0].date.getMonth() !== m) {
      monthLabels.push({ wi, label: MONTH_NAMES[m] + ` '${String(y).slice(2)}` });
    }
  });

  const activeDays = data.filter(d => d.active).length;
  const streak = (() => {
    let s = 0;
    for (let i = data.length-1; i >= 0; i--) { if (data[i].active) s++; else break; }
    return s;
  })();

  const hexToRgba = (hex, alpha) => {
    const r = parseInt(hex.slice(1,3),16);
    const g = parseInt(hex.slice(3,5),16);
    const b = parseInt(hex.slice(5,7),16);
    return `rgba(${r},${g},${b},${alpha})`;
  };

  const cellBg = (day) => {
    if (!day.active) return "#f1f5f9";
    return hexToRgba(cfg.hex, day.intensity);
  };

  const DAY_LABELS = ["M","T","W","T","F","S","S"];

  // Scroll to end (most recent) on mount / view change
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
  }, [view]);

  return (
    <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a", position:"relative" }}>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <span style={{ fontWeight:700, fontSize:16 }}>Activity Calendar</span>
        <div style={{ position:"relative" }}>
          <button onClick={() => setOpen(o=>!o)} style={{
            display:"flex", alignItems:"center", gap:6, fontSize:12, color:"#374151",
            background:"#f1f5f9", border:"none", padding:"6px 12px", borderRadius:20, cursor:"pointer", fontWeight:600
          }}>
            <span>{cfg.icon}</span> {view} <span style={{ fontSize:10 }}>▾</span>
          </button>
          {open && (
            <div style={{ position:"absolute", right:0, top:"calc(100% + 6px)", background:"#fff",
              borderRadius:14, boxShadow:"0 8px 28px #0003", zIndex:99, overflow:"hidden", minWidth:175 }}>
              {Object.entries(CALENDAR_VIEWS).map(([k,v]) => (
                <button key={k} onClick={() => { setView(k); setOpen(false); setSelected(null); }} style={{
                  display:"flex", alignItems:"center", gap:10, width:"100%", padding:"10px 14px",
                  border:"none", background:view===k?"#f0fdf4":"#fff", cursor:"pointer",
                  textAlign:"left", fontSize:13, fontWeight:view===k?700:500,
                  color:view===k?"#16a34a":"#374151",
                  borderLeft:view===k?"3px solid #16a34a":"3px solid transparent"
                }}>
                  <span style={{ fontSize:16 }}>{v.icon}</span><span>{k}</span>
                  {view===k && <span style={{ marginLeft:"auto" }}>✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mini stats */}
      <div style={{ display:"flex", gap:8, marginBottom:14 }}>
        {[[`${activeDays}`,"days active"],[`${streak}d`,"streak"],[`${Math.round(activeDays/(data.length)*100)}%`,"rate"]].map(([v,l])=>(
          <div key={l} style={{ flex:1, background:"#f8fafc", borderRadius:12, padding:"8px 6px", textAlign:"center" }}>
            <div style={{ fontWeight:800, fontSize:16, color:cfg.hex }}>{v}</div>
            <div style={{ fontSize:10, color:"#94a3b8", marginTop:1 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Scrollable grid */}
      <div style={{ display:"flex", gap:6 }}>
        {/* Day-of-week labels */}
        <div style={{ display:"flex", flexDirection:"column", gap:3, paddingTop:20, flexShrink:0 }}>
          {DAY_LABELS.map((d,i) => (
            <div key={i} style={{ height:14, fontSize:9, color:"#94a3b8", fontWeight:600, lineHeight:"14px", width:10 }}>{i%2===0?d:""}</div>
          ))}
        </div>

        {/* Weeks + month labels */}
        <div ref={scrollRef} style={{ overflowX:"auto", flex:1, paddingBottom:4 }}>
          {/* Month labels row */}
          <div style={{ display:"flex", gap:3, marginBottom:4, minWidth: weeks.length*17 }}>
            {weeks.map((_, wi) => {
              const lbl = monthLabels.find(m => m.wi === wi);
              return (
                <div key={wi} style={{ width:14, flexShrink:0, fontSize:9, color:"#94a3b8", fontWeight:700, whiteSpace:"nowrap", overflow:"visible" }}>
                  {lbl ? lbl.label : ""}
                </div>
              );
            })}
          </div>

          {/* Cell grid */}
          <div style={{ display:"flex", gap:3, minWidth: weeks.length*17 }}>
            {weeks.map((week, wi) => (
              <div key={wi} style={{ display:"flex", flexDirection:"column", gap:3, flexShrink:0 }}>
                {week.map((day, di) => {
                  const isSelected = selected && selected.date.toDateString()===day.date.toDateString();
                  const isToday    = day.date.toDateString()===new Date().toDateString();
                  return (
                    <div key={di}
                      onClick={() => setSelected(isSelected ? null : day)}
                      title={`${day.date.toDateString()}`}
                      style={{
                        width:14, height:14, borderRadius:3, cursor:"pointer", flexShrink:0,
                        background: cellBg(day),
                        outline: isToday ? `2px solid ${cfg.hex}` : isSelected ? `2px solid #1e293b` : "none",
                        outlineOffset:1,
                        transition:"transform .1s",
                        transform: isSelected ? "scale(1.25)" : "scale(1)",
                      }} />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected day detail */}
      {selected && (
        <div style={{ marginTop:14, background: hexToRgba(cfg.hex,0.08), border:`1.5px solid ${hexToRgba(cfg.hex,0.3)}`,
          borderRadius:14, padding:"12px 14px", animation:"popIn .2s ease" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div style={{ fontWeight:700, fontSize:13, color:"#1e293b" }}>
              {cfg.icon} {selected.date.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"})}
            </div>
            <button onClick={() => setSelected(null)} style={{ background:"none", border:"none", cursor:"pointer", color:"#94a3b8", fontSize:16 }}>×</button>
          </div>
          {selected.active ? (
            <>
              <div onClick={() => setDayDrawer(selected.date.toDateString())}
                style={{ fontSize:13, color:"#374151", marginTop:6, cursor:"pointer", textDecoration:"underline dotted #94a3b8" }}>
                📝 {selected.note}{selected.count > 1 ? ` +${selected.count - 1} more` : ""}
              </div>
              <div style={{ fontSize:12, color:"#94a3b8", marginTop:4 }}>
                {cfg.label} · {selected.count} {selected.count===1?"entry":"entries"}
              </div>
            </>
          ) : (
            <div style={{ fontSize:13, color:"#94a3b8", marginTop:6 }}>No activity recorded.</div>
          )}
          <button onClick={() => setDayDrawer(selected.date.toDateString())}
            style={{ marginTop:10, width:"100%", padding:"6px 0", borderRadius:10, border:`1px dashed ${hexToRgba(cfg.hex,0.5)}`,
              background:"transparent", color:cfg.hex, fontWeight:600, fontSize:12, cursor:"pointer" }}>
            {selected.active ? "Edit activity" : "+ Add activity"}
          </button>
        </div>
      )}

      {/* Legend */}
      <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:12 }}>
        <span style={{ fontSize:10, color:"#94a3b8" }}>Less</span>
        {[0.2,0.45,0.7,1].map(a => (
          <div key={a} style={{ width:12, height:12, borderRadius:2, background:hexToRgba(cfg.hex,a) }} />
        ))}
        <span style={{ fontSize:10, color:"#94a3b8" }}>More</span>
      </div>

      {/* Day detail drawer */}
      {dayDrawer && tasks && (() => {
        const key = dayDrawer;
        const logged = taskLog[key] || [];
        const isLogged = (id) => logged.some(e => e.id === id);
        const toggle = (t) => setTaskLog(log => {
          const cur = log[key] || [];
          const has = cur.some(e => e.id === t.id);
          const updated = has ? cur.filter(e => e.id !== t.id) : [...cur, { id:t.id, icon:t.icon, task:t.task }];
          return { ...log, [key]: updated };
        });
        const deleteCustom = (id) => setTaskLog(log => ({
          ...log, [key]: (log[key] || []).filter(e => e.id !== id)
        }));
        // custom entries not in the standard tasks list
        const standardIds = new Set(tasks.map(t => t.id));
        const customEntries = logged.filter(e => !standardIds.has(e.id));

        return (
          <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-end" }}
            onClick={() => setDayDrawer(null)}>
            <div onClick={e => e.stopPropagation()} style={{
              width:"100%", maxWidth:480, margin:"0 auto", background:"#fff",
              borderRadius:"24px 24px 0 0", padding:24, boxShadow:"0 -8px 40px #0002", maxHeight:"75vh", overflowY:"auto"
            }}>
              <div style={{ width:36, height:4, background:"#e2e8f0", borderRadius:99, margin:"0 auto 20px" }} />
              <div style={{ fontWeight:700, fontSize:16, marginBottom:4 }}>
                {new Date(key).toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"})}
              </div>
              <div style={{ fontSize:13, color:"#94a3b8", marginBottom:16 }}>
                {logged.length} task{logged.length!==1?"s":""} logged
              </div>

              {/* Standard tasks */}
              {tasks.map(t => (
                <div key={t.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 0", borderBottom:"1px solid #f1f5f9" }}>
                  <button onClick={() => toggle(t)} style={{
                    width:24, height:24, borderRadius:"50%", border:"2px solid",
                    borderColor: isLogged(t.id) ? "#16a34a" : "#cbd5e1",
                    background: isLogged(t.id) ? "#16a34a" : "transparent",
                    cursor:"pointer", flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", padding:0
                  }}>
                    {isLogged(t.id) && <span style={{ color:"#fff", fontSize:11, fontWeight:900 }}>✓</span>}
                  </button>
                  <span style={{ fontSize:18 }}>{t.icon}</span>
                  <span style={{ fontSize:14, flex:1, color: isLogged(t.id) ? "#94a3b8" : "#1e293b", textDecoration: isLogged(t.id) ? "line-through" : "none" }}>{t.task}</span>
                </div>
              ))}

              {/* Custom entries */}
              {customEntries.map(e => (
                <div key={e.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 0", borderBottom:"1px solid #f1f5f9" }}>
                  <button onClick={() => deleteCustom(e.id)} style={{
                    width:24, height:24, borderRadius:"50%", border:"2px solid #f87171",
                    background:"#f87171", cursor:"pointer", flexShrink:0,
                    display:"flex", alignItems:"center", justifyContent:"center", padding:0
                  }}>
                    <span style={{ color:"#fff", fontSize:13, fontWeight:900 }}>×</span>
                  </button>
                  <span style={{ fontSize:18 }}>{e.icon}</span>
                  <span style={{ fontSize:14, flex:1, color:"#94a3b8", textDecoration:"line-through" }}>{e.task}</span>
                </div>
              ))}

              {/* Add custom entry */}
              <AddCustomEntry onAdd={(entry) => setTaskLog(log => ({
                ...log, [key]: [...(log[key]||[]), entry]
              }))} />

              <button onClick={() => setDayDrawer(null)} style={{ marginTop:16, width:"100%",
                padding:"10px 0", borderRadius:12, background:"#f1f5f9", border:"none",
                color:"#64748b", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Done
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function GoalsCard() {
  const sorted = [...GOALS].sort((a,b) => pct(b.completed,b.total) - pct(a.completed,a.total));
  const GoalRow = ({ g }) => {
    const p = pct(g.completed, g.total);
    return (
      <div style={{ marginBottom:12 }}>
        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
          <span style={{ fontSize:20 }}>{g.icon}</span>
          <div style={{ flex:1 }}>
            <div style={{ fontWeight:600, fontSize:14 }}>{g.label}</div>
            <div style={{ fontSize:12, color:"#94a3b8" }}>Completed {p}% · {g.completed}/{g.total}</div>
          </div>
          <span style={{ fontWeight:700, fontSize:14, color:p===100?"#16a34a":p===0?"#f87171":"#f59e0b" }}>{p}%</span>
        </div>
        <div style={{ height:6, background:"#f1f5f9", borderRadius:99 }}>
          <div style={{ height:6, borderRadius:99, width:`${p}%`, background:p===100?"#4ade80":p<30?"#f87171":"#fbbf24", transition:"width .4s" }} />
        </div>
      </div>
    );
  };
  return (
    <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
        <span style={{ fontWeight:700, fontSize:16 }}>Goals</span>
        <span style={{ fontSize:12, color:"#64748b", background:"#f1f5f9", padding:"4px 10px", borderRadius:20 }}>2 Weeks ▾</span>
      </div>
      <div style={{ fontSize:13, color:"#4ade80", fontWeight:600, marginBottom:16 }}>{GOALS.reduce((s,g)=>s+g.completed,0)} completed</div>
      <div style={{ fontSize:12, color:"#94a3b8", fontWeight:700, marginBottom:8, textTransform:"uppercase", letterSpacing:1 }}>Most Completed</div>
      {sorted.slice(0,3).map(g => <GoalRow key={g.id} g={g} />)}
      <div style={{ fontSize:12, color:"#94a3b8", fontWeight:700, margin:"16px 0 8px", textTransform:"uppercase", letterSpacing:1 }}>Most Missed</div>
      {sorted.slice(-3).reverse().map(g => <GoalRow key={g.id} g={g} />)}
    </div>
  );
}

function MatchTimeline({ history = [] }) {
  const timeline = history;

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <div style={{ background:"#fff", border:"1px solid #e2e8f0", borderRadius:12, padding:"10px 14px", fontSize:12 }}>
        <div style={{ fontWeight:700, color:"#16a34a", fontSize:16 }}>{d.match_pct}%</div>
        <div style={{ color:"#64748b" }}>{d.date}</div>
      </div>
    );
  };

  return (
    <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
      <div style={{ fontWeight:700, fontSize:16, marginBottom:4 }}>Match % Growth</div>
      <div style={{ fontSize:13, color:"#94a3b8", marginBottom:16 }}>Track how your match score improves over time</div>
      {timeline.length === 0 ? (
        <div style={{ height:140, display:"flex", alignItems:"center", justifyContent:"center", color:"#cbd5e1", fontSize:13, background:"#f8fafc", borderRadius:14 }}>
          No data yet — start completing goals to build your timeline
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={timeline} margin={{ left:-20, right:8 }}>
            <XAxis dataKey="date" tick={{ fontSize:10, fill:"#94a3b8" }} tickLine={false} axisLine={false} />
            <YAxis domain={[0,100]} tick={{ fontSize:10, fill:"#94a3b8" }} tickLine={false} axisLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={80} stroke="#4ade80" strokeDasharray="4 4" label={{ value:"Target", fill:"#4ade80", fontSize:10 }} />
            <Line type="monotone" dataKey="match_pct" stroke="#16a34a" strokeWidth={3} dot={{ r:4, fill:"#16a34a", strokeWidth:0 }} activeDot={{ r:6 }} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

function NetworkingCard({ contacts, setContacts }) {
  const [adding, setAdding]     = useState(false);
  const [detail, setDetail]     = useState(null);
  const [form, setForm]         = useState({ name:"", position:"", linkedin:"", notes:"" });

  const outcomes = ["Not Contacted","Pending","Replied","Rejected","Ghosted"];
  const outcomeCol = outcomeColor;

  const counts = outcomes.reduce((acc, o) => {
    acc[o] = contacts.filter(c => c.outcome === o).length;
    return acc;
  }, {});
  const total = contacts.length;

  const addContact = async () => {
    if (!form.name.trim()) return;
    try {
      const created = await apiFetch(`/user/${USER_ID}/contacts`, {
        method: "POST", body: JSON.stringify({ ...form, outcome:"Not Contacted", reached:false })
      });
      setContacts(cs => [...cs, created]);
    } catch {}
    setForm({ name:"", position:"", linkedin:"", notes:"" });
    setAdding(false);
  };

  const toggleReached = async (id, e) => {
    e.stopPropagation();
    const c = contacts.find(x => x.id === id);
    if (!c) return;
    const reached = !c.reached;
    try { await apiFetch(`/user/${USER_ID}/contacts/${id}`, { method:"PUT", body: JSON.stringify({ reached }) }); } catch {}
    setContacts(cs => cs.map(x => x.id === id ? { ...x, reached } : x));
  };

  const setOutcome = async (id, outcome) => {
    try { await apiFetch(`/user/${USER_ID}/contacts/${id}`, { method:"PUT", body: JSON.stringify({ outcome }) }); } catch {}
    setContacts(cs => cs.map(c => c.id === id ? { ...c, outcome } : c));
    setDetail(d => d?.id === id ? { ...d, outcome } : d);
  };

  const segments = outcomes.map(o => ({ label:o, val:counts[o], color:outcomeCol[o] }));

  return (
    <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a", position:"relative" }}>
      <div style={{ fontWeight:700, fontSize:16, marginBottom:4 }}>Rejection Challenge</div>
      <div style={{ fontSize:13, color:"#94a3b8", marginBottom:16 }}>Keep reaching out. Every no gets you closer. 💪</div>

      {/* Progress bar */}
      {total > 0 && (
        <>
          <div style={{ display:"flex", height:10, borderRadius:99, overflow:"hidden", marginBottom:10, gap:2 }}>
            {segments.map(s => s.val > 0 && (
              <div key={s.label} style={{ flex:s.val, background:s.color }} />
            ))}
          </div>
          <div style={{ display:"flex", gap:12, marginBottom:16, flexWrap:"wrap" }}>
            {segments.map(s => (
              <div key={s.label} style={{ display:"flex", alignItems:"center", gap:5 }}>
                <div style={{ width:8, height:8, borderRadius:"50%", background:s.color }} />
                <span style={{ fontSize:12, color:"#64748b" }}>{s.val} {s.label}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Contact list */}
      <div style={{ fontSize:12, color:"#94a3b8", fontWeight:700, marginBottom:8, textTransform:"uppercase", letterSpacing:1 }}>Contacts</div>
      {contacts.length === 0 && !adding && (
        <div style={{ fontSize:13, color:"#cbd5e1", textAlign:"center", padding:"16px 0" }}>No contacts yet — add one below</div>
      )}
      {contacts.map(c => (
        <div key={c.id} onClick={() => setDetail(c)}
          style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8, padding:"10px 12px",
            background:"#f8fafc", borderRadius:12, cursor:"pointer", transition:"background .15s" }}
          onMouseEnter={e => e.currentTarget.style.background="#f0fdf4"}
          onMouseLeave={e => e.currentTarget.style.background="#f8fafc"}>
          <button onClick={e => toggleReached(c.id, e)} style={{
            width:22, height:22, borderRadius:"50%", border:"2px solid",
            borderColor: c.reached ? "#16a34a" : "#cbd5e1",
            background: c.reached ? "#16a34a" : "transparent",
            cursor:"pointer", flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", padding:0
          }}>
            {c.reached && <span style={{ color:"#fff", fontSize:11, fontWeight:900 }}>✓</span>}
          </button>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontWeight:600, fontSize:13 }}>{c.name}</div>
            {c.position && <div style={{ fontSize:11, color:"#94a3b8" }}>{c.position}</div>}
          </div>
          <span style={{ fontSize:11, fontWeight:700, color:outcomeCol[c.outcome],
            background:outcomeCol[c.outcome]+"22", padding:"3px 8px", borderRadius:20, flexShrink:0 }}>
            {c.outcome}
          </span>
        </div>
      ))}

      {/* Add form */}
      {adding ? (
        <div style={{ background:"#f8fafc", borderRadius:14, padding:14, marginTop:8 }}>
          {[["name","Name *"],["position","Position / Role"],["linkedin","LinkedIn URL"],["notes","Notes"]].map(([k,ph]) => (
            <input key={k} placeholder={ph}
              value={form[k]} onChange={e => setForm(f => ({...f, [k]:e.target.value}))}
              style={{ width:"100%", marginBottom:8, padding:"8px 10px", borderRadius:10,
                border:"1.5px solid #e2e8f0", fontSize:13, outline:"none", boxSizing:"border-box" }} />
          ))}
          <div style={{ display:"flex", gap:8 }}>
            <button onClick={addContact} style={{ flex:1, padding:"8px 0", borderRadius:10,
              background:"#16a34a", color:"#fff", border:"none", fontWeight:700, fontSize:13, cursor:"pointer" }}>
              Add
            </button>
            <button onClick={() => { setAdding(false); setForm({ name:"", position:"", linkedin:"", notes:"" }); }}
              style={{ flex:1, padding:"8px 0", borderRadius:10, background:"#f1f5f9",
                color:"#64748b", border:"none", fontWeight:700, fontSize:13, cursor:"pointer" }}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} style={{ width:"100%", marginTop:4, padding:"9px 0",
          borderRadius:12, border:"1.5px dashed #cbd5e1", background:"transparent",
          color:"#94a3b8", fontWeight:600, fontSize:13, cursor:"pointer" }}>
          + Add Contact
        </button>
      )}

      {/* Detail drawer */}
      {detail && (
        <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-end" }}
          onClick={() => setDetail(null)}>
          <div onClick={e => e.stopPropagation()} style={{
            width:"100%", maxWidth:480, margin:"0 auto", background:"#fff",
            borderRadius:"24px 24px 0 0", padding:24, boxShadow:"0 -8px 40px #0002"
          }}>
            <div style={{ width:36, height:4, background:"#e2e8f0", borderRadius:99, margin:"0 auto 20px" }} />
            <div style={{ fontWeight:800, fontSize:18, marginBottom:4 }}>{detail.name}</div>
            {detail.position && <div style={{ fontSize:14, color:"#64748b", marginBottom:12 }}>{detail.position}</div>}

            {/* Outcome picker */}
            <div style={{ display:"flex", gap:6, marginBottom:16, flexWrap:"wrap" }}>
              {outcomes.map(o => (
                <button key={o} onClick={() => setOutcome(detail.id, o)} style={{
                  padding:"5px 12px", borderRadius:20, border:"none", cursor:"pointer", fontSize:12, fontWeight:700,
                  background: detail.outcome===o ? outcomeCol[o]+"33" : "#f1f5f9",
                  color: detail.outcome===o ? outcomeCol[o] : "#94a3b8",
                  outline: detail.outcome===o ? `1.5px solid ${outcomeCol[o]}` : "none"
                }}>{o}</button>
              ))}
            </div>

            {detail.linkedin && (
              <a href={detail.linkedin} target="_blank" rel="noreferrer" style={{
                display:"block", marginBottom:12, fontSize:13, color:"#2563eb", wordBreak:"break-all"
              }}>🔗 {detail.linkedin}</a>
            )}
            {detail.notes && (
              <div style={{ fontSize:13, color:"#475569", background:"#f8fafc",
                borderRadius:12, padding:12, lineHeight:1.6 }}>
                {detail.notes}
              </div>
            )}
            <button onClick={() => setDetail(null)} style={{ marginTop:20, width:"100%",
              padding:"10px 0", borderRadius:12, background:"#f1f5f9", border:"none",
              color:"#64748b", fontWeight:700, fontSize:14, cursor:"pointer" }}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


const TASK_ICONS = ["💻","📨","📄","📚","✍️","🧘","🏆","🔬","🎯","💡","📝","🤝","🗂️","⚡","🌱"];

function TodayCard({ tasks, setTasks, onToggle }) {
  const [adding, setAdding]       = useState(false);
  const [newTask, setNewTask]     = useState("");
  const [newIcon, setNewIcon]     = useState("🎯");
  const [reflection, setReflection] = useState(null); // task id being reflected on
  const [reflNotes, setReflNotes]   = useState({});   // id → text
  const nextId = useRef(6);

  const completedCount = tasks.filter(t => t.done).length;
  const allDone = tasks.length > 0 && completedCount === tasks.length;

  const prevAllDone = useRef(false);
  if (allDone && !prevAllDone.current) prevAllDone.current = true;
  if (!allDone && prevAllDone.current) prevAllDone.current = false;

  const toggle = (id) => {
    const task = tasks.find(t => t.id === id);
    if (task) onToggle(task, !task.done);
    setTasks(ts => ts.map(t => t.id===id ? {...t, done:!t.done} : t));
  };
  const remove = (id) => setTasks(ts => ts.filter(t => t.id!==id));
  const addTask = () => {
    if (!newTask.trim()) return;
    setTasks(ts => [...ts, { id:nextId.current++, icon:newIcon, task:newTask.trim(), done:false }]);
    setNewTask(""); setNewIcon("🎯"); setAdding(false);
  };

  return (
    <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4 }}>
        <span style={{ fontWeight:700, fontSize:16 }}>Today · {new Date().toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <span style={{ fontWeight:700, color:"#16a34a" }}>{completedCount}/{tasks.length}</span>
          <button onClick={() => setAdding(a => !a)} style={{
            width:28, height:28, borderRadius:"50%", border:"none", cursor:"pointer",
            background: adding ? "#f1f5f9" : "#16a34a", color: adding ? "#94a3b8" : "#fff",
            fontSize:18, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700
          }}>{adding ? "×" : "+"}</button>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ height:6, background:"#f1f5f9", borderRadius:99, marginBottom:16 }}>
        <div style={{ height:6, borderRadius:99, background: allDone ? "#16a34a" : "#4ade80",
          width:`${tasks.length ? (completedCount/tasks.length)*100 : 0}%`, transition:"width .4s" }} />
      </div>

      {/* All-done celebration */}
      {allDone && (
        <div style={{ background:"linear-gradient(135deg,#16a34a,#4ade80)", borderRadius:16,
          padding:"20px", textAlign:"center", marginBottom:16, animation:"popIn .4s ease" }}>
          <div style={{ fontSize:44, marginBottom:6 }}>🎉</div>
          <div style={{ color:"#fff", fontWeight:800, fontSize:18 }}>All done for today!</div>
          <div style={{ color:"#d1fae5", fontSize:13, marginTop:4 }}>You're crushing it. Keep the streak alive! 🔥</div>
        </div>
      )}

      {/* Add task form */}
      {adding && (
        <div style={{ background:"#f8fafc", borderRadius:14, padding:14, marginBottom:14, border:"1.5px solid #e2e8f0" }}>
          <div style={{ fontSize:12, fontWeight:700, color:"#94a3b8", marginBottom:8, textTransform:"uppercase", letterSpacing:.8 }}>New Goal</div>
          {/* Icon picker */}
          <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:10 }}>
            {TASK_ICONS.map(ic => (
              <button key={ic} onClick={() => setNewIcon(ic)} style={{
                fontSize:18, background: newIcon===ic ? "#d1fae5" : "#fff",
                border: newIcon===ic ? "2px solid #4ade80" : "1.5px solid #e2e8f0",
                borderRadius:8, width:34, height:34, cursor:"pointer"
              }}>{ic}</button>
            ))}
          </div>
          <input value={newTask} onChange={e => setNewTask(e.target.value)}
            onKeyDown={e => e.key==="Enter" && addTask()}
            placeholder="e.g. Review skill gaps for 15 min"
            style={{ width:"100%", border:"1.5px solid #e2e8f0", borderRadius:10, padding:"10px 12px",
              fontSize:14, outline:"none", boxSizing:"border-box", fontFamily:"inherit", marginBottom:10 }} />
          <button onClick={addTask} disabled={!newTask.trim()} style={{
            width:"100%", padding:"10px", border:"none", borderRadius:10, fontWeight:700,
            fontSize:14, cursor: newTask.trim() ? "pointer" : "not-allowed",
            background: newTask.trim() ? "#16a34a" : "#e2e8f0",
            color: newTask.trim() ? "#fff" : "#94a3b8"
          }}>Add Goal</button>
        </div>
      )}

      {/* Task list */}
      {tasks.length === 0 && (
        <div style={{ textAlign:"center", padding:"24px 0", color:"#94a3b8", fontSize:14 }}>
          No goals yet — tap <strong>+</strong> to add one!
        </div>
      )}
      {tasks.map((t, i) => {
        const isReflection = t.icon === "✍️" || t.task.toLowerCase().includes("reflect");
        const hasNote = reflNotes[t.id]?.trim();
        return (
          <div key={t.id} style={{ borderBottom: i<tasks.length-1 ? "1px solid #f1f5f9" : "none" }}>
            <div style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 0" }}>
              <div onClick={() => toggle(t.id)} style={{ width:26, height:26, borderRadius:"50%", border:"2px solid",
                borderColor:t.done?"#4ade80":"#e2e8f0", background:t.done?"#4ade80":"transparent",
                display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, flexShrink:0, cursor:"pointer" }}>
                {t.done && "✓"}
              </div>
              <span style={{ fontSize:22 }}>{t.icon}</span>
              <span onClick={() => isReflection ? setReflection(t.id) : toggle(t.id)}
                style={{ flex:1, fontSize:14, fontWeight:500, cursor:"pointer",
                  textDecoration:t.done?"line-through":"none", color:t.done?"#94a3b8":"#1e293b" }}>
                {t.task}
                {isReflection && <span style={{ fontSize:11, color:"#94a3b8", marginLeft:6 }}>{hasNote ? "· ✏️ note saved" : "· tap to write"}</span>}
              </span>
              <button onClick={() => remove(t.id)} style={{ background:"none", border:"none", cursor:"pointer",
                color:"#e2e8f0", fontSize:18, padding:"0 4px", lineHeight:1, transition:"color .15s" }}
                onMouseEnter={e => e.target.style.color="#f87171"}
                onMouseLeave={e => e.target.style.color="#e2e8f0"}>×</button>
            </div>
          </div>
        );
      })}

      {/* Reflection drawer */}
      {reflection !== null && (() => {
        const t = tasks.find(x => x.id === reflection);
        if (!t) return null;
        return (
          <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-end" }}
            onClick={() => setReflection(null)}>
            <div onClick={e => e.stopPropagation()} style={{
              width:"100%", maxWidth:480, margin:"0 auto", background:"#fff",
              borderRadius:"24px 24px 0 0", padding:24, boxShadow:"0 -8px 40px #0002"
            }}>
              <div style={{ width:36, height:4, background:"#e2e8f0", borderRadius:99, margin:"0 auto 20px" }} />
              <div style={{ fontWeight:700, fontSize:16, marginBottom:4 }}>✍️ {t.task}</div>
              <div style={{ fontSize:13, color:"#94a3b8", marginBottom:14 }}>
                {new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}
              </div>
              <textarea
                autoFocus
                value={reflNotes[t.id] || ""}
                onChange={e => setReflNotes(n => ({ ...n, [t.id]: e.target.value }))}
                placeholder="What's on your mind? Wins, struggles, thoughts…"
                style={{ width:"100%", minHeight:140, padding:"12px 14px", borderRadius:14,
                  border:"1.5px solid #e2e8f0", fontSize:14, lineHeight:1.7, resize:"vertical",
                  outline:"none", fontFamily:"inherit", boxSizing:"border-box", color:"#1e293b" }}
              />
              <div style={{ display:"flex", gap:8, marginTop:12 }}>
                <button onClick={() => { if (!t.done) toggle(t.id); setReflection(null); }}
                  style={{ flex:1, padding:"10px 0", borderRadius:12, background:"#16a34a",
                    color:"#fff", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                  Save & check off
                </button>
                <button onClick={() => setReflection(null)}
                  style={{ flex:1, padding:"10px 0", borderRadius:12, background:"#f1f5f9",
                    color:"#64748b", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                  Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <style>{`@keyframes popIn { from{transform:scale(.8);opacity:0} to{transform:scale(1);opacity:1} }`}</style>
    </div>
  );
}

// ── COURSES TAB ───────────────────────────────────────────────
const STATUS_META = {
  "Not Started": { color:"#94a3b8", bg:"#f1f5f9", next:"In Progress" },
  "In Progress":  { color:"#f59e0b", bg:"#fffbeb", next:"Completed"  },
  "Completed":    { color:"#16a34a", bg:"#f0fdf4", next:"Not Started" },
};

const SKILL_SUGGESTIONS = ["Python","SQL","JavaScript","TypeScript","React","FastAPI","Docker","Machine Learning",
  "TensorFlow","scikit-learn","AWS","GCP","Kubernetes","Git","Data Structures","Algorithms","REST APIs","Node.js"];

const PRESET_COURSES = [
  { id:1,  title:"Python for Everybody",                    provider:"Coursera (U of Michigan)",  url:"https://www.coursera.org/specializations/python",                          status:"Not Started", skills:["Python"] },
  { id:2,  title:"SQL for Data Science",                    provider:"Coursera (UC Davis)",        url:"https://www.coursera.org/learn/sql-for-data-science",                      status:"Not Started", skills:["SQL"] },
  { id:3,  title:"Machine Learning Specialization",         provider:"Coursera (Andrew Ng)",       url:"https://www.coursera.org/specializations/machine-learning-introduction",    status:"Not Started", skills:["Machine Learning","scikit-learn","Python"] },
  { id:4,  title:"Deep Learning Specialization",            provider:"Coursera (DeepLearning.AI)", url:"https://www.coursera.org/specializations/deep-learning",                    status:"Not Started", skills:["TensorFlow","Machine Learning","Python"] },
  { id:5,  title:"FastAPI – Full Course",                   provider:"YouTube (Sanjeev Thiyagarajan)", url:"https://www.youtube.com/watch?v=0sOvCWFmrtA",                          status:"Not Started", skills:["FastAPI","REST APIs","Python"] },
  { id:6,  title:"Docker for Developers",                   provider:"Docker Docs",                url:"https://docs.docker.com/get-started/",                                     status:"Not Started", skills:["Docker"] },
  { id:7,  title:"React – The Complete Guide",              provider:"Udemy (Maximilian)",         url:"https://www.udemy.com/course/react-the-complete-guide-incl-redux/",         status:"Not Started", skills:["React","JavaScript"] },
  { id:8,  title:"TypeScript Handbook",                     provider:"Microsoft Docs",             url:"https://www.typescriptlang.org/docs/handbook/intro.html",                  status:"Not Started", skills:["TypeScript"] },
  { id:9,  title:"AWS Cloud Practitioner Essentials",       provider:"AWS Training",               url:"https://aws.amazon.com/training/learn-about/cloud-practitioner/",           status:"Not Started", skills:["AWS"] },
  { id:10, title:"Google Cloud Fundamentals",               provider:"Google Cloud Skills Boost",  url:"https://www.cloudskillsboost.google/courses/1",                            status:"Not Started", skills:["GCP"] },
  { id:11, title:"Algorithms & Data Structures Masterclass",provider:"Udemy (Colt Steele)",        url:"https://www.udemy.com/course/js-algorithms-and-data-structures-masterclass/",status:"Not Started", skills:["Data Structures","Algorithms"] },
  { id:12, title:"Kubernetes for Beginners",                provider:"KodeKloud",                  url:"https://kodekloud.com/courses/kubernetes-for-beginners/",                  status:"Not Started", skills:["Kubernetes","Docker"] },
  { id:13, title:"ML with Python & scikit-learn",           provider:"Coursera (IBM)",             url:"https://www.coursera.org/learn/machine-learning-with-python",              status:"Not Started", skills:["scikit-learn","Python","Machine Learning"] },
  { id:14, title:"Git & GitHub Crash Course",               provider:"freeCodeCamp (YouTube)",     url:"https://www.youtube.com/watch?v=RGOj5yH7evk",                             status:"Not Started", skills:["Git"] },
  { id:15, title:"Full Stack Open",                         provider:"University of Helsinki",     url:"https://fullstackopen.com/en/",                                            status:"Not Started", skills:["React","Node.js","JavaScript","REST APIs"] },
];
let _courseId = PRESET_COURSES.length + 1;

function CoursesTab() {
  const [courses, setCourses] = useState([]);
  const [loaded, setLoaded]   = useState(false);
  const [form, setForm]       = useState(null);
  const [skillInput, setSkillInput] = useState("");

  useEffect(() => {
    apiFetch(`/user/${USER_ID}/courses`).then(d => {
      if (d && d.length > 0) { setCourses(d); setLoaded(true); }
      else {
        // Seed preset courses into DB on first load
        Promise.all(PRESET_COURSES.map(c =>
          apiFetch(`/user/${USER_ID}/courses`, { method:"POST",
            body: JSON.stringify({ title:c.title, provider:c.provider, url:c.url, status:c.status, skills:c.skills }) })
        )).then(created => { setCourses(created); setLoaded(true); }).catch(() => setLoaded(true));
      }
    }).catch(() => { setCourses(PRESET_COURSES); setLoaded(true); });
  }, []);

  const openAdd  = () => setForm({ title:"", provider:"", url:"", status:"Not Started", skills:[] });
  const openEdit = (c) => { setForm({ ...c }); setSkillInput(""); };
  const closeForm = () => { setForm(null); setSkillInput(""); };

  const save = async () => {
    if (!form.title.trim()) return;
    if (form.id) {
      try { await apiFetch(`/user/${USER_ID}/courses/${form.id}`, { method:"PUT",
        body: JSON.stringify({ title:form.title, provider:form.provider, url:form.url, status:form.status, skills:form.skills }) }); } catch {}
      setCourses(cs => cs.map(c => c.id === form.id ? { ...form } : c));
    } else {
      try {
        const created = await apiFetch(`/user/${USER_ID}/courses`, { method:"POST",
          body: JSON.stringify({ title:form.title, provider:form.provider, url:form.url, status:form.status, skills:form.skills }) });
        setCourses(cs => [...cs, created]);
      } catch {}
    }
    closeForm();
  };

  const del = async (id) => {
    try { await apiFetch(`/user/${USER_ID}/courses/${id}`, { method:"DELETE" }); } catch {}
    setCourses(cs => cs.filter(c => c.id !== id));
  };

  const cycleStatus = async (id) => {
    const c = courses.find(x => x.id === id);
    if (!c) return;
    const next = STATUS_META[c.status].next;
    try { await apiFetch(`/user/${USER_ID}/courses/${id}`, { method:"PUT", body: JSON.stringify({ status: next }) }); } catch {}
    setCourses(cs => cs.map(x => x.id === id ? { ...x, status: next } : x));
  };

  const addSkill = (skill) => {
    const s = skill.trim();
    if (!s || form.skills.includes(s)) return;
    setForm(f => ({ ...f, skills: [...f.skills, s] }));
    setSkillInput("");
  };

  const removeSkill = (s) => setForm(f => ({ ...f, skills: f.skills.filter(x => x !== s) }));

  const byStatus = (st) => courses.filter(c => c.status === st);

  return (
    <div>
      {/* Add button */}
      <button onClick={openAdd} style={{ width:"100%", marginBottom:16, padding:"10px 0",
        borderRadius:14, background:"#16a34a", color:"#fff", border:"none",
        fontWeight:700, fontSize:14, cursor:"pointer" }}>
        + Add Course
      </button>

      {courses.length === 0 && !form && (
        <div style={{ textAlign:"center", color:"#cbd5e1", fontSize:14, padding:"32px 0" }}>
          No courses yet — add one to start tracking
        </div>
      )}

      {/* Grouped by status */}
      {Object.keys(STATUS_META).map(st => byStatus(st).length > 0 && (
        <div key={st} style={{ marginBottom:20 }}>
          <div style={{ fontSize:11, fontWeight:700, color:STATUS_META[st].color,
            textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>{st}</div>
          {byStatus(st).map(c => (
            <div key={c.id} onClick={() => openEdit(c)} style={{ background:"#fff", borderRadius:16, padding:"14px 16px",
              marginBottom:10, boxShadow:"0 2px 10px #0000000a", borderLeft:`3px solid ${STATUS_META[c.status].color}`,
              cursor:"pointer" }}>
              <div style={{ display:"flex", alignItems:"flex-start", gap:10 }}>
                <div style={{ flex:1 }}>
                  <a href={c.url || undefined} target="_blank" rel="noreferrer"
                    onClick={e => e.stopPropagation()}
                    style={{ fontWeight:700, fontSize:14, color:"#2563eb", textDecoration:"none",
                      display:"inline", lineHeight:1.4 }}
                    onMouseEnter={e => e.target.style.textDecoration="underline"}
                    onMouseLeave={e => e.target.style.textDecoration="none"}>
                    {c.title}
                  </a>
                  {c.provider && <div style={{ fontSize:12, color:"#94a3b8", marginTop:2 }}>{c.provider}</div>}
                  {c.skills.length > 0 && (
                    <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginTop:8 }}>
                      {c.skills.map(s => (
                        <span key={s} style={{ fontSize:11, padding:"2px 8px", borderRadius:20,
                          background:"#f0fdf4", color:"#16a34a", border:"1px solid #bbf7d0", fontWeight:600 }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div onClick={e => e.stopPropagation()} style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:6, flexShrink:0 }}>
                  <button onClick={() => cycleStatus(c.id)} style={{
                    fontSize:11, fontWeight:700, padding:"3px 10px", borderRadius:20, border:"none",
                    cursor:"pointer", background:STATUS_META[c.status].bg, color:STATUS_META[c.status].color }}>
                    {c.status}
                  </button>
                  <div style={{ display:"flex", gap:6 }}>
                    <button onClick={() => openEdit(c)} style={{ fontSize:11, color:"#94a3b8",
                      background:"none", border:"none", cursor:"pointer", padding:0 }}>Edit</button>
                    <button onClick={() => del(c.id)} style={{ fontSize:11, color:"#f87171",
                      background:"none", border:"none", cursor:"pointer", padding:0 }}>Delete</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}

      {/* Add/Edit drawer */}
      {form && (
        <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-end" }}
          onClick={closeForm}>
          <div onClick={e => e.stopPropagation()} style={{
            width:"100%", maxWidth:480, margin:"0 auto", background:"#fff",
            borderRadius:"24px 24px 0 0", padding:24, boxShadow:"0 -8px 40px #0002", maxHeight:"85vh", overflowY:"auto"
          }}>
            <div style={{ width:36, height:4, background:"#e2e8f0", borderRadius:99, margin:"0 auto 20px" }} />
            <div style={{ fontWeight:700, fontSize:16, marginBottom:16 }}>{form.id ? "Edit Course" : "Add Course"}</div>

            {[["title","Course Title *"],["provider","Provider (e.g. Coursera)"],["url","URL"]].map(([k,ph]) => (
              <input key={k} value={form[k]||""} onChange={e => setForm(f=>({...f,[k]:e.target.value}))}
                placeholder={ph} style={{ width:"100%", marginBottom:10, padding:"9px 12px",
                  borderRadius:10, border:"1.5px solid #e2e8f0", fontSize:13, outline:"none", boxSizing:"border-box" }} />
            ))}

            {/* Status picker */}
            <div style={{ fontSize:12, fontWeight:700, color:"#94a3b8", marginBottom:6, textTransform:"uppercase", letterSpacing:.8 }}>Status</div>
            <div style={{ display:"flex", gap:8, marginBottom:14 }}>
              {Object.keys(STATUS_META).map(st => (
                <button key={st} onClick={() => setForm(f=>({...f,status:st}))} style={{
                  flex:1, padding:"7px 0", borderRadius:10, border:"none", cursor:"pointer",
                  fontWeight:700, fontSize:12,
                  background: form.status===st ? STATUS_META[st].bg : "#f8fafc",
                  color: form.status===st ? STATUS_META[st].color : "#94a3b8",
                  outline: form.status===st ? `1.5px solid ${STATUS_META[st].color}` : "none"
                }}>{st}</button>
              ))}
            </div>

            {/* Skills */}
            <div style={{ fontSize:12, fontWeight:700, color:"#94a3b8", marginBottom:6, textTransform:"uppercase", letterSpacing:.8 }}>Skills</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginBottom:8 }}>
              {form.skills.map(s => (
                <span key={s} style={{ fontSize:12, padding:"3px 10px", borderRadius:20,
                  background:"#f0fdf4", color:"#16a34a", border:"1px solid #bbf7d0",
                  display:"flex", alignItems:"center", gap:4 }}>
                  {s}
                  <button onClick={() => removeSkill(s)} style={{ background:"none", border:"none",
                    cursor:"pointer", color:"#86efac", fontSize:14, padding:0, lineHeight:1 }}>×</button>
                </span>
              ))}
            </div>
            <div style={{ display:"flex", gap:8, marginBottom:8 }}>
              <input value={skillInput} onChange={e => setSkillInput(e.target.value)}
                onKeyDown={e => e.key==="Enter" && addSkill(skillInput)}
                placeholder="Type a skill and press Enter"
                style={{ flex:1, padding:"8px 10px", borderRadius:10, border:"1.5px solid #e2e8f0",
                  fontSize:13, outline:"none" }} />
              <button onClick={() => addSkill(skillInput)} style={{ padding:"8px 14px", borderRadius:10,
                background:"#16a34a", color:"#fff", border:"none", fontWeight:700, fontSize:13, cursor:"pointer" }}>+</button>
            </div>
            {/* Suggestions */}
            <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginBottom:16 }}>
              {SKILL_SUGGESTIONS.filter(s => !form.skills.includes(s) &&
                (skillInput === "" || s.toLowerCase().includes(skillInput.toLowerCase()))).slice(0,8).map(s => (
                <button key={s} onClick={() => addSkill(s)} style={{ fontSize:11, padding:"3px 10px",
                  borderRadius:20, border:"1px dashed #cbd5e1", background:"transparent",
                  color:"#64748b", cursor:"pointer" }}>{s}</button>
              ))}
            </div>

            <div style={{ display:"flex", gap:8 }}>
              <button onClick={save} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#16a34a", color:"#fff", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                {form.id ? "Save Changes" : "Add Course"}
              </button>
              <button onClick={closeForm} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#f1f5f9", color:"#64748b", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── JOBS TAB ─────────────────────────────────────────────────
const PRESET_JOBS = [
  {
    id:1, company:"Spotify", role:"Data Science Intern", location:"New York, NY (Hybrid)",
    deadline:"2025-02-15", link:"https://jobs.lever.co/spotify",
    description:`About the role:
Spotify's Data Science team is looking for a Data Science Intern to join us for Summer 2025. You'll work with petabytes of data to understand listener behavior and help shape the future of audio experiences.

Responsibilities:
• Design and analyze A/B experiments to evaluate product changes
• Build predictive models to understand user engagement and churn
• Collaborate with product managers and engineers to translate data insights into product decisions
• Create dashboards and visualizations to communicate findings

Requirements:
• Pursuing a BS/MS/PhD in Statistics, Computer Science, Data Science, or related field
• Strong foundation in statistics and probability
• Proficiency in Python (pandas, scikit-learn, statsmodels) and SQL
• Experience with A/B testing and causal inference
• Familiarity with Spark or other big-data tools is a plus`
  },
  {
    id:2, company:"Airbnb", role:"Data Science Intern – Trust & Safety", location:"San Francisco, CA (On-site)",
    deadline:"2025-03-01", link:"https://careers.airbnb.com",
    description:`About the role:
Join Airbnb's Trust & Safety Data Science team to help build a safer platform for hosts and guests worldwide.

Responsibilities:
• Develop fraud detection models using machine learning
• Analyze patterns in bad-actor behavior and surface actionable insights
• Partner with engineering to deploy models into production pipelines
• Measure the impact of policy and product changes on safety metrics

Requirements:
• Currently enrolled in a BS/MS/PhD program in Statistics, ML, Computer Science, or related
• Proficiency in Python and SQL
• Experience with classification models (logistic regression, gradient boosting, neural nets)
• Comfort working with large, imbalanced datasets
• Strong communication skills — ability to explain findings to non-technical stakeholders`
  },
  {
    id:3, company:"Walmart Global Tech", role:"Data Science Internship", location:"Sunnyvale, CA / Bentonville, AR (Hybrid)",
    deadline:"2025-03-15", link:"https://careers.walmart.com",
    description:`About the role:
Walmart Global Tech's Data Science team applies ML and analytics at massive scale — billions of transactions, 200M+ customers — to optimize pricing, supply chain, and personalization.

Responsibilities:
• Build and evaluate ML models for demand forecasting and inventory optimization
• Conduct exploratory data analysis on large retail datasets
• Collaborate cross-functionally with product, engineering, and business teams
• Present findings to senior leadership

Requirements:
• Pursuing MS or PhD in Data Science, Statistics, Operations Research, or related
• Strong Python skills (numpy, pandas, scikit-learn, PyTorch or TensorFlow)
• Solid SQL and data pipeline experience
• Knowledge of time-series forecasting methods a strong plus
• Experience with cloud platforms (AWS, GCP, or Azure) preferred`
  },
  {
    id:4, company:"Two Sigma", role:"Quantitative Research Internship", location:"New York, NY (On-site)",
    deadline:"2025-01-31", link:"https://www.twosigma.com/careers/",
    description:`About the role:
Two Sigma applies data science and technology to find value in the world's data. As a Quantitative Research Intern, you'll work alongside full-time researchers on real investment problems.

Responsibilities:
• Research and develop systematic trading strategies using statistical and ML methods
• Analyze large financial datasets to uncover signals
• Implement and backtest predictive models
• Collaborate with engineers to operationalize research

Requirements:
• Pursuing a PhD (or exceptional MS) in Statistics, Mathematics, Physics, CS, or related
• Deep fluency in Python or R; C++ is a plus
• Strong background in probability, linear algebra, and statistical inference
• Experience with time-series data and financial markets preferred
• Exceptional problem-solving ability`
  },
  {
    id:5, company:"CDC / PHIC", role:"Data Science Fellow (Public Health)", location:"Atlanta, GA (Hybrid)",
    deadline:"2025-04-01", link:"https://www.cdc.gov/fellowships",
    description:`About the role:
The CDC's Public Health Informatics and Technology Program Office is seeking Data Science Fellows to support data-driven public health decision making.

Responsibilities:
• Analyze epidemiological and surveillance data to identify trends and anomalies
• Build dashboards and visualizations for public health stakeholders
• Apply NLP techniques to extract insights from clinical notes and reports
• Support model development for disease forecasting

Requirements:
• Pursuing or recently completed MS/PhD in Biostatistics, Data Science, Epidemiology, or related
• Proficiency in Python or R and SQL
• Experience with data visualization (Tableau, Power BI, or matplotlib/seaborn)
• Familiarity with public health data sources (CDC, state registries) a plus
• US citizenship or permanent residency required`
  },
  {
    id:6, company:"Netflix", role:"Analytics Engineer Intern", location:"Los Gatos, CA (On-site)",
    deadline:"2025-02-28", link:"https://jobs.netflix.com",
    description:`About the role:
Netflix's Data & Insights team builds the data infrastructure and analytics that power decisions across the company — from content investment to member experience.

Responsibilities:
• Design and build scalable data pipelines using Spark and dbt
• Partner with data scientists and product analysts to model business-critical datasets
• Write efficient SQL for large-scale data transformations
• Document data models and contribute to data quality initiatives

Requirements:
• Pursuing BS/MS in Computer Science, Data Engineering, or related
• Strong SQL and Python skills
• Familiarity with data warehouse concepts (dimensional modeling, slowly changing dimensions)
• Experience with dbt, Spark, or Airflow a plus
• Detail-oriented with a strong sense of data quality`
  },
];
let _jobId = PRESET_JOBS.length + 1;

const APP_STATUS_META = {
  "Saved":     { color:"#94a3b8", bg:"#f1f5f9", next:"Applied"   },
  "Applied":   { color:"#2563eb", bg:"#eff6ff", next:"Interviewing" },
  "Interviewing": { color:"#f59e0b", bg:"#fffbeb", next:"Offer"   },
  "Offer":     { color:"#16a34a", bg:"#f0fdf4", next:"Saved"     },
};

function JobsTab() {
  const [jobs, setJobs]     = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm]     = useState(null);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    apiFetch(`/user/${USER_ID}/jobs`).then(d => {
      if (d && d.length > 0) { setJobs(d); setLoaded(true); }
      else {
        Promise.all(PRESET_JOBS.map(j =>
          apiFetch(`/user/${USER_ID}/jobs`, { method:"POST", body: JSON.stringify({
            company:j.company, role:j.role, location:j.location,
            deadline:j.deadline, link:j.link, description:j.description, app_status:"Saved"
          }) })
        )).then(created => { setJobs(created); setLoaded(true); }).catch(() => setLoaded(true));
      }
    }).catch(() => { setJobs(PRESET_JOBS.map(j => ({ ...j, appStatus:"Saved" }))); setLoaded(true); });
  }, []);

  const blank = { company:"", role:"", location:"", deadline:"", link:"", description:"", appStatus:"Saved" };
  const openAdd  = () => { setForm({ ...blank }); setDetail(null); };
  const openEdit = (j) => { setForm({ ...j }); setDetail(null); };
  const closeForm = () => setForm(null);

  const save = async () => {
    if (!form.company.trim() || !form.role.trim()) return;
    if (form.id) {
      try { await apiFetch(`/user/${USER_ID}/jobs/${form.id}`, { method:"PUT", body: JSON.stringify({
        company:form.company, role:form.role, location:form.location,
        deadline:form.deadline || null, link:form.link, description:form.description, app_status:form.appStatus
      }) }); } catch {}
      setJobs(js => js.map(j => j.id === form.id ? { ...form } : j));
      setDetail(form.id);
    } else {
      try {
        const created = await apiFetch(`/user/${USER_ID}/jobs`, { method:"POST", body: JSON.stringify({
          company:form.company, role:form.role, location:form.location,
          deadline:form.deadline || null, link:form.link, description:form.description, app_status:form.appStatus
        }) });
        setJobs(js => [...js, { ...created, appStatus: created.appStatus || created.app_status || "Saved" }]);
      } catch {}
    }
    closeForm();
  };

  const del = async (id) => {
    try { await apiFetch(`/user/${USER_ID}/jobs/${id}`, { method:"DELETE" }); } catch {}
    setJobs(js => js.filter(j => j.id !== id)); setDetail(null);
  };

  const cycleStatus = async (id, e) => {
    e.stopPropagation();
    const j = jobs.find(x => x.id === id);
    if (!j) return;
    const next = APP_STATUS_META[j.appStatus].next;
    try { await apiFetch(`/user/${USER_ID}/jobs/${id}`, { method:"PUT", body: JSON.stringify({ app_status: next }) }); } catch {}
    setJobs(js => js.map(x => x.id === id ? { ...x, appStatus: next } : x));
  };

  const detailJob = detail ? jobs.find(j => j.id === detail) : null;

  const byStatus = (st) => jobs.filter(j => j.appStatus === st);

  return (
    <div>
      <button onClick={openAdd} style={{ width:"100%", marginBottom:16, padding:"10px 0",
        borderRadius:14, background:"#16a34a", color:"#fff", border:"none",
        fontWeight:700, fontSize:14, cursor:"pointer" }}>
        + Add Job
      </button>

      {jobs.length === 0 && !form && (
        <div style={{ textAlign:"center", color:"#cbd5e1", fontSize:14, padding:"32px 0" }}>
          No jobs saved yet — add one to start tracking
        </div>
      )}

      {Object.keys(APP_STATUS_META).map(st => byStatus(st).length > 0 && (
        <div key={st} style={{ marginBottom:20 }}>
          <div style={{ fontSize:11, fontWeight:700, color:APP_STATUS_META[st].color,
            textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>{st}</div>
          {byStatus(st).map(j => (
            <div key={j.id} onClick={() => setDetail(j.id)} style={{
              background:"#fff", borderRadius:16, padding:"14px 16px", marginBottom:10,
              boxShadow:"0 2px 10px #0000000a", borderLeft:`3px solid ${APP_STATUS_META[j.appStatus].color}`,
              cursor:"pointer" }}>
              <div style={{ display:"flex", alignItems:"flex-start", gap:10 }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:700, fontSize:14, color:"#1e293b" }}>{j.role}</div>
                  <div style={{ fontSize:13, color:"#475569", marginTop:1 }}>{j.company}</div>
                  <div style={{ display:"flex", gap:10, marginTop:4, flexWrap:"wrap" }}>
                    {j.location && <span style={{ fontSize:11, color:"#94a3b8" }}>📍 {j.location}</span>}
                    {j.deadline && <span style={{ fontSize:11, color:"#f59e0b", fontWeight:600 }}>⏰ {new Date(j.deadline + "T00:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}</span>}
                  </div>
                </div>
                <div onClick={e => e.stopPropagation()} style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:6, flexShrink:0 }}>
                  <button onClick={(e) => cycleStatus(j.id, e)} style={{
                    fontSize:11, fontWeight:700, padding:"3px 10px", borderRadius:20, border:"none",
                    cursor:"pointer", background:APP_STATUS_META[j.appStatus].bg, color:APP_STATUS_META[j.appStatus].color }}>
                    {j.appStatus}
                  </button>
                  <div style={{ display:"flex", gap:6 }}>
                    <button onClick={() => openEdit(j)} style={{ fontSize:11, color:"#94a3b8",
                      background:"none", border:"none", cursor:"pointer", padding:0 }}>Edit</button>
                    <button onClick={() => del(j.id)} style={{ fontSize:11, color:"#f87171",
                      background:"none", border:"none", cursor:"pointer", padding:0 }}>Delete</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}

      {/* Detail drawer */}
      {detailJob && (
        <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-end" }}
          onClick={() => setDetail(null)}>
          <div onClick={e => e.stopPropagation()} style={{
            width:"100%", maxWidth:480, margin:"0 auto", background:"#fff",
            borderRadius:"24px 24px 0 0", padding:24, boxShadow:"0 -8px 40px #0002",
            maxHeight:"80vh", overflowY:"auto" }}>
            <div style={{ width:36, height:4, background:"#e2e8f0", borderRadius:99, margin:"0 auto 20px" }} />
            <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:4 }}>
              <div>
                <div style={{ fontWeight:800, fontSize:17, color:"#1e293b" }}>{detailJob.role}</div>
                <div style={{ fontSize:14, color:"#475569", marginTop:2 }}>{detailJob.company}</div>
              </div>
              <button onClick={(e) => cycleStatus(detailJob.id, e)} style={{
                fontSize:12, fontWeight:700, padding:"4px 12px", borderRadius:20, border:"none", flexShrink:0,
                cursor:"pointer", background:APP_STATUS_META[detailJob.appStatus].bg, color:APP_STATUS_META[detailJob.appStatus].color }}>
                {detailJob.appStatus}
              </button>
            </div>
            <div style={{ display:"flex", gap:12, marginBottom:16, flexWrap:"wrap" }}>
              {detailJob.location && <span style={{ fontSize:12, color:"#64748b" }}>📍 {detailJob.location}</span>}
              {detailJob.deadline && <span style={{ fontSize:12, color:"#f59e0b", fontWeight:600 }}>⏰ Deadline: {new Date(detailJob.deadline + "T00:00:00").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"})}</span>}
              {detailJob.link && <a href={detailJob.link} target="_blank" rel="noreferrer"
                style={{ fontSize:12, color:"#2563eb", textDecoration:"none" }}>🔗 View Posting</a>}
            </div>
            {detailJob.description && (
              <div style={{ fontSize:13, color:"#475569", lineHeight:1.7, whiteSpace:"pre-wrap",
                background:"#f8fafc", borderRadius:12, padding:"12px 14px", marginBottom:16 }}>
                {detailJob.description}
              </div>
            )}
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={() => openEdit(detailJob)} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#16a34a", color:"#fff", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Edit
              </button>
              <button onClick={() => del(detailJob.id)} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#fee2e2", color:"#f87171", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Delete
              </button>
              <button onClick={() => setDetail(null)} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#f1f5f9", color:"#64748b", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit form drawer */}
      {form && (
        <div style={{ position:"fixed", inset:0, zIndex:300, display:"flex", alignItems:"flex-end" }}
          onClick={closeForm}>
          <div onClick={e => e.stopPropagation()} style={{
            width:"100%", maxWidth:480, margin:"0 auto", background:"#fff",
            borderRadius:"24px 24px 0 0", padding:24, boxShadow:"0 -8px 40px #0002",
            maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ width:36, height:4, background:"#e2e8f0", borderRadius:99, margin:"0 auto 20px" }} />
            <div style={{ fontWeight:700, fontSize:16, marginBottom:16 }}>{form.id ? "Edit Job" : "Add Job"}</div>

            {[
              ["Company *", "company", "e.g. Google"],
              ["Role / Title *", "role", "e.g. Data Science Intern"],
              ["Location", "location", "e.g. New York, NY (Remote)"],
              ["Application Deadline", "deadline", ""],
              ["Link to Posting", "link", "https://..."],
            ].map(([label, key, placeholder]) => (
              <div key={key} style={{ marginBottom:12 }}>
                <div style={{ fontSize:12, fontWeight:600, color:"#64748b", marginBottom:4 }}>{label}</div>
                <input
                  type={key === "deadline" ? "date" : "text"}
                  value={form[key]}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                  placeholder={placeholder}
                  style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1.5px solid #e2e8f0",
                    fontSize:13, outline:"none", boxSizing:"border-box", fontFamily:"inherit" }}
                />
              </div>
            ))}

            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:12, fontWeight:600, color:"#64748b", marginBottom:4 }}>Job Description</div>
              <textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Paste the job description here..."
                rows={6}
                style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1.5px solid #e2e8f0",
                  fontSize:13, outline:"none", boxSizing:"border-box", fontFamily:"inherit",
                  resize:"vertical", lineHeight:1.6 }}
              />
            </div>

            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:12, fontWeight:600, color:"#64748b", marginBottom:6 }}>Application Status</div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                {Object.keys(APP_STATUS_META).map(st => (
                  <button key={st} onClick={() => setForm(f => ({ ...f, appStatus: st }))} style={{
                    padding:"4px 12px", borderRadius:20, border:"2px solid",
                    borderColor: form.appStatus === st ? APP_STATUS_META[st].color : "#e2e8f0",
                    background: form.appStatus === st ? APP_STATUS_META[st].bg : "#fff",
                    color: form.appStatus === st ? APP_STATUS_META[st].color : "#94a3b8",
                    fontSize:12, fontWeight:700, cursor:"pointer" }}>
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display:"flex", gap:8 }}>
              <button onClick={save} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#16a34a", color:"#fff", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                {form.id ? "Save Changes" : "Add Job"}
              </button>
              <button onClick={closeForm} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#f1f5f9", color:"#64748b", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── RESUME TAB ────────────────────────────────────────────────
function ResumeTab({ onAnalyzed }) {
  const [stage, setStage]         = useState("upload"); // upload | analyzing | results
  const [jd, setJd]               = useState(SAMPLE_JD);
  const [fileName, setFileName]   = useState(null);
  const [pdfBase64, setPdfBase64] = useState(null);
  const [results, setResults]     = useState(null);
  const [error, setError]         = useState(null);
  const [activeSection, setActiveSection] = useState("match");
  const fileRef = useRef();

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setPdfBase64(reader.result.split(",")[1]);
    reader.readAsDataURL(file);
  };

  const analyze = async () => {
    if (!pdfBase64 || !jd.trim()) return;
    setStage("analyzing");
    setError(null);
    try {

      const res = await fetch(`${API_BASE}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pdf_base64: pdfBase64, job_description: jd })
      });

      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try { const err = await res.json(); detail = err.detail || detail; } catch {}
        throw new Error(detail);
      }

      const parsed = await res.json();

      // Merge course DB recommendations for any gaps not already covered
      const covered = new Set(parsed.courses.map(c => c.skill.toLowerCase()));
      parsed.gaps.forEach(gap => {
        if (!covered.has(gap.toLowerCase())) {
          const match = COURSE_DB.find(c => c.skill.toLowerCase() === gap.toLowerCase() ||
            gap.toLowerCase().includes(c.skill.toLowerCase()));
          if (match) parsed.courses.push(match);
        }
      });

      setResults(parsed);
      setStage("results");
      onAnalyzed?.({ date: new Date().toLocaleDateString("en-US",{month:"short",day:"numeric"}), match_pct: parsed.matchPct });
    } catch (err) {
      setError(err.message || "Analysis failed. Please try again.");
      setStage("upload");
    }
  };

  const reset = () => { setStage("upload"); setResults(null); setFileName(null); setPdfBase64(null); };

  // ── Upload screen ──
  if (stage === "upload") return (
    <div>
      {/* Resume upload box */}
      <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
        <div style={{ fontWeight:700, fontSize:16, marginBottom:4 }}>📄 Resume Upload</div>
        <div style={{ fontSize:13, color:"#94a3b8", marginBottom:16 }}>Upload your resume PDF to extract your skills automatically.</div>

        <div onClick={() => fileRef.current.click()} style={{
          border: `2px dashed ${fileName ? "#4ade80" : "#e2e8f0"}`,
          borderRadius:16, padding:"28px 20px", textAlign:"center", cursor:"pointer",
          background: fileName ? "#f0fdf4" : "#fafafa", transition:"all .2s"
        }}>
          <div style={{ fontSize:36, marginBottom:8 }}>{fileName ? "✅" : "📂"}</div>
          <div style={{ fontWeight:600, color: fileName ? "#16a34a" : "#64748b", fontSize:14 }}>
            {fileName || "Tap to upload resume (PDF)"}
          </div>
          {fileName && <div style={{ fontSize:12, color:"#94a3b8", marginTop:4 }}>{fileName}</div>}
        </div>
        <input ref={fileRef} type="file" accept=".pdf" onChange={handleFile} style={{ display:"none" }} />
      </div>

      {/* JD box */}
      <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
        <div style={{ fontWeight:700, fontSize:16, marginBottom:4 }}>🗂️ Job Description</div>
        <div style={{ fontSize:13, color:"#94a3b8", marginBottom:12 }}>Paste a job description to match against your resume.</div>
        <textarea value={jd} onChange={e => setJd(e.target.value)} rows={10} style={{
          width:"100%", border:"1.5px solid #e2e8f0", borderRadius:12, padding:12,
          fontSize:13, color:"#1e293b", resize:"vertical", fontFamily:"inherit",
          outline:"none", boxSizing:"border-box", lineHeight:1.6
        }} placeholder="Paste job description here..." />
      </div>

      {error && <div style={{ color:"#f87171", fontSize:13, marginBottom:12, textAlign:"center" }}>{error}</div>}

      <button onClick={analyze} disabled={!pdfBase64 || !jd.trim()} style={{
        width:"100%", padding:"16px", border:"none", borderRadius:16, fontWeight:700,
        fontSize:15, cursor: pdfBase64 && jd.trim() ? "pointer" : "not-allowed",
        background: pdfBase64 && jd.trim() ? "#16a34a" : "#e2e8f0",
        color: pdfBase64 && jd.trim() ? "#fff" : "#94a3b8", transition:"all .2s"
      }}>
        ✨ Analyze My Resume
      </button>
    </div>
  );

  // ── Loading screen ──
  if (stage === "analyzing") return (
    <div style={{ textAlign:"center", padding:"60px 20px" }}>
      <div style={{ fontSize:56, marginBottom:16, animation:"spin 1.5s linear infinite" }}>🔍</div>
      <div style={{ fontWeight:700, fontSize:18, marginBottom:8 }}>Analyzing your resume...</div>
      <div style={{ fontSize:13, color:"#94a3b8" }}>Extracting skills and matching to job description</div>
      <style>{`@keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
    </div>
  );

  // ── Results screen ──
  const { resumeSkills, jdSkills, matched, gaps, matchPct, summary, courses, strengths, suggestions } = results;
  const matchColor = matchPct >= 70 ? "#16a34a" : matchPct >= 40 ? "#f59e0b" : "#f87171";

  return (
    <div>
      {/* Score hero */}
      <div style={{ background: `linear-gradient(135deg, ${matchColor}, ${matchColor}cc)`, borderRadius:20, padding:24, marginBottom:16, textAlign:"center", color:"#fff" }}>
        <div style={{ fontSize:13, opacity:.85, marginBottom:4 }}>Resume × Job Description</div>
        <div style={{ fontSize:64, fontWeight:800, lineHeight:1 }}>{matchPct}%</div>
        <div style={{ fontSize:14, opacity:.9, marginTop:4 }}>Match Score</div>
        <div style={{ fontSize:13, marginTop:12, background:"#fff2", borderRadius:10, padding:"8px 14px" }}>{summary}</div>
        <button onClick={reset} style={{ marginTop:14, background:"#fff3", border:"none", color:"#fff", borderRadius:10, padding:"6px 16px", cursor:"pointer", fontSize:12, fontWeight:600 }}>
          ↩ Analyze another
        </button>
      </div>

      {/* Section tabs */}
      <div style={{ display:"flex", gap:4, background:"#f1f5f9", borderRadius:14, padding:4, marginBottom:16 }}>
        {[["match","🎯 Match"],["gaps","⚠️ Gaps"],["courses","📚 Courses"]].map(([k,l]) => (
          <button key={k} onClick={() => setActiveSection(k)} style={{
            flex:1, padding:"8px 4px", border:"none", borderRadius:10, cursor:"pointer",
            fontWeight:600, fontSize:12, background:activeSection===k?"#fff":"transparent",
            color:activeSection===k?"#16a34a":"#64748b", boxShadow:activeSection===k?"0 1px 4px #0001":"none"
          }}>{l}</button>
        ))}
      </div>

      {/* Match section */}
      {activeSection === "match" && (
        <div>
          <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
            <div style={{ fontWeight:700, fontSize:15, marginBottom:12 }}>✅ Matched Skills ({matched.length}/{jdSkills.length})</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
              {matched.map(s => (
                <span key={s} style={{ background:"#f0fdf4", color:"#16a34a", border:"1px solid #bbf7d0", borderRadius:20, padding:"5px 12px", fontSize:12, fontWeight:600 }}>✓ {s}</span>
              ))}
            </div>
          </div>

          <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
            <div style={{ fontWeight:700, fontSize:15, marginBottom:12 }}>💪 Your Strengths</div>
            {strengths.map((s, i) => (
              <div key={i} style={{ display:"flex", gap:10, marginBottom:8, fontSize:13, color:"#374151" }}>
                <span style={{ color:"#16a34a", fontWeight:700 }}>→</span>{s}
              </div>
            ))}
          </div>

          <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
            <div style={{ fontWeight:700, fontSize:15, marginBottom:12 }}>📋 All Resume Skills ({resumeSkills.length})</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
              {resumeSkills.map(s => (
                <span key={s} style={{ background:"#f8fafc", color:"#64748b", border:"1px solid #e2e8f0", borderRadius:20, padding:"5px 12px", fontSize:12 }}>{s}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Gaps section */}
      {activeSection === "gaps" && (
        <div>
          <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
            <div style={{ fontWeight:700, fontSize:15, marginBottom:4 }}>⚠️ Skill Gaps ({gaps.length})</div>
            <div style={{ fontSize:13, color:"#94a3b8", marginBottom:16 }}>Skills in the job description not found on your resume.</div>
            {gaps.map((g, i) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 12px", background:"#fff7ed", borderRadius:12, marginBottom:8, border:"1px solid #fed7aa" }}>
                <span style={{ fontSize:20 }}>⚠️</span>
                <span style={{ fontWeight:600, fontSize:14, color:"#ea580c" }}>{g}</span>
              </div>
            ))}
          </div>

          <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
            <div style={{ fontWeight:700, fontSize:15, marginBottom:12 }}>💡 Suggestions to Close Gaps</div>
            {suggestions.map((s, i) => (
              <div key={i} style={{ display:"flex", gap:10, marginBottom:10, fontSize:13, color:"#374151", padding:"10px 12px", background:"#f8fafc", borderRadius:12 }}>
                <span style={{ color:"#f59e0b", fontWeight:700, fontSize:16 }}>💡</span>{s}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Courses section */}
      {activeSection === "courses" && (
        <div>
          <div style={{ background:"#fff", borderRadius:20, padding:20, marginBottom:16, boxShadow:"0 2px 12px #0000000a" }}>
            <div style={{ fontWeight:700, fontSize:15, marginBottom:4 }}>📚 Recommended Courses</div>
            <div style={{ fontSize:13, color:"#94a3b8", marginBottom:16 }}>Targeted to close your specific skill gaps.</div>
            {courses.map((c, i) => (
              <div key={i} style={{ padding:"14px", background:"#f8fafc", borderRadius:14, marginBottom:10, border:"1px solid #e2e8f0" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:6 }}>
                  <div style={{ fontWeight:700, fontSize:14, flex:1 }}>{c.title}</div>
                  <span style={{ fontSize:10, fontWeight:700, color:"#fff", background: c.difficulty==="Beginner"?"#4ade80":c.difficulty==="Advanced"?"#f87171":"#fbbf24", padding:"2px 8px", borderRadius:20, marginLeft:8, whiteSpace:"nowrap" }}>
                    {c.difficulty || "Intermediate"}
                  </span>
                </div>
                <div style={{ fontSize:12, color:"#64748b", marginBottom:8 }}>
                  🏫 {c.provider} · 🎯 Covers: <strong>{c.skill}</strong>
                </div>
                <a href={c.url} target="_blank" rel="noopener noreferrer" style={{
                  display:"inline-block", fontSize:12, fontWeight:600, color:"#16a34a",
                  background:"#f0fdf4", border:"1px solid #bbf7d0", padding:"5px 12px", borderRadius:8, textDecoration:"none"
                }}>View Course →</a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────
const DEFAULT_TASKS = [
  { id:1, icon:"💻", task:"Do 1 LeetCode problem",    done:false },
  { id:2, icon:"📨", task:"Send 1 networking message", done:false },
  { id:3, icon:"📄", task:"Apply to 1 opportunity",    done:false },
  { id:4, icon:"📚", task:"Watch 1 course video",      done:false },
  { id:5, icon:"✍️", task:"Write a reflection",        done:false },
];

const SHARED_BG = {
  minHeight: "100vh",
  background: "linear-gradient(135deg, #14532d 0%, #16a34a 60%, #4ade80 100%)",
  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
  fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", padding: "40px 24px", textAlign: "center"
};

function LandingPage({ onEnter }) {
  return (
    <div style={SHARED_BG}>
      <div style={{ fontSize: 64, marginBottom: 16 }}>🎓</div>
      <h1 style={{ color: "#fff", fontSize: 36, fontWeight: 800, margin: "0 0 8px", letterSpacing: -1 }}>C3</h1>
      <h2 style={{ color: "#bbf7d0", fontSize: 18, fontWeight: 500, margin: "0 0 32px" }}>
        Course-Career Connection
      </h2>
      <p style={{ color: "#dcfce7", fontSize: 15, maxWidth: 320, lineHeight: 1.6, marginBottom: 40 }}>
        Bridge the gap between your coursework and your career. Track skills, explore opportunities, and stay on top of your goals.
      </p>
      <button onClick={onEnter} style={{
        background: "#fff", color: "#16a34a", border: "none", borderRadius: 16,
        padding: "14px 40px", fontSize: 16, fontWeight: 700, cursor: "pointer",
        boxShadow: "0 4px 24px #0003"
      }}>
        Get Started →
      </button>
    </div>
  );
}

function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) { setError("Please enter a username and password."); return; }
    onLogin(username.trim());
  };

  const inputStyle = {
    width: "100%", padding: "12px 14px", borderRadius: 12, border: "none",
    fontSize: 15, outline: "none", boxSizing: "border-box", marginBottom: 12,
    background: "#fff", color: "#1a1a1a"
  };

  return (
    <div style={SHARED_BG}>
      <div style={{ fontSize: 48, marginBottom: 8 }}>🎓</div>
      <h1 style={{ color: "#fff", fontSize: 28, fontWeight: 800, margin: "0 0 4px" }}>C3</h1>
      <p style={{ color: "#bbf7d0", fontSize: 14, margin: "0 0 28px" }}>Course-Career Connection</p>
      <form onSubmit={handleSubmit} style={{ width: "100%", maxWidth: 320 }}>
        <input
          style={inputStyle}
          type="text"
          placeholder="Username"
          value={username}
          onChange={e => { setUsername(e.target.value); setError(""); }}
          autoFocus
        />
        <input
          style={inputStyle}
          type="password"
          placeholder="Password"
          value={password}
          onChange={e => { setPassword(e.target.value); setError(""); }}
        />
        {error && <p style={{ color: "#fca5a5", fontSize: 13, margin: "0 0 10px" }}>{error}</p>}
        <button type="submit" style={{
          width: "100%", background: "#fff", color: "#16a34a", border: "none", borderRadius: 14,
          padding: "13px 0", fontSize: 16, fontWeight: 700, cursor: "pointer",
          boxShadow: "0 4px 24px #0003", marginBottom: 12
        }}>
          Log In
        </button>
      </form>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState("landing"); // "landing" | "login" | "app"
  const [tab, setTab] = useState("Today");

  // ── DB-backed state ───────────────────────────────────────
  const [tasks,           setTasksRaw]     = useState(DEFAULT_TASKS);
  const [taskLog,         setTaskLogRaw]   = useState({});
  const [contacts,        setContactsRaw]  = useState([]);
  const [analysisHistory, setAnalysisRaw]  = useState([]);
  const [profile,         setProfileRaw]   = useState(DEFAULT_PROFILE);
  const [editingProfile,  setEditingProfile] = useState(false);
  const [profileDraft,    setProfileDraft]   = useState(null);

  // ── Load all state from DB on mount ──────────────────────
  useEffect(() => {
    apiFetch(`/user/${USER_ID}/tasks`).then(d => { if (d?.length) setTasksRaw(d); }).catch(() => {});
    apiFetch(`/user/${USER_ID}/tasklog`).then(d => { if (d) setTaskLogRaw(d); }).catch(() => {});
    apiFetch(`/user/${USER_ID}/contacts`).then(d => { if (d) setContactsRaw(d); }).catch(() => {});
    apiFetch(`/user/${USER_ID}/analysis-history`).then(d => { if (d) setAnalysisRaw(d.map(r => ({ date: r.date, match_pct: Number(r.match_pct) }))); }).catch(() => {});
    apiFetch(`/user/${USER_ID}/profile-ext`).then(d => { if (d && Object.keys(d).length) setProfileRaw(p => ({ ...p, ...d, gradYear: d.grad_year ?? p.gradYear })); }).catch(() => {});
  }, []);

  // ── Tasks: save full list on any change ──────────────────
  const setTasks = useCallback((updater) => {
    setTasksRaw(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      apiFetch(`/user/${USER_ID}/tasks`, { method:"PUT", body: JSON.stringify(next) }).catch(() => {});
      return next;
    });
  }, []);

  // ── TaskLog: save the specific day that changed ───────────
  const setTaskLog = useCallback((updater) => {
    setTaskLogRaw(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      // find which dates changed and persist each
      const allDates = new Set([...Object.keys(prev), ...Object.keys(next)]);
      allDates.forEach(date => {
        const prevEntries = JSON.stringify(prev[date] || []);
        const nextEntries = JSON.stringify(next[date] || []);
        if (prevEntries !== nextEntries) {
          apiFetch(`/user/${USER_ID}/tasklog/${encodeURIComponent(date)}`, {
            method: "PUT", body: JSON.stringify({ entries: next[date] || [] })
          }).catch(() => {});
        }
      });
      return next;
    });
  }, []);

  // ── Contacts: managed per-item in NetworkingCard ─────────
  const setContacts = setContactsRaw; // NetworkingCard calls DB directly

  // ── Analysis history ─────────────────────────────────────
  const setAnalysisHistory = useCallback((updater) => {
    setAnalysisRaw(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      return next;
    });
  }, []);

  const handleToggle = (task, nowDone) => {
    const key = new Date().toDateString();
    setTaskLog(log => {
      const existing = log[key] || [];
      if (nowDone) {
        return { ...log, [key]: [...existing.filter(e => e.id !== task.id), { id:task.id, icon:task.icon, task:task.task }] };
      } else {
        return { ...log, [key]: existing.filter(e => e.id !== task.id) };
      }
    });
  };

  // Streak: count consecutive active days ending today from taskLog
  const streak = (() => {
    let s = 0;
    const d = new Date();
    while (true) {
      const key = d.toDateString();
      if (taskLog[key] && taskLog[key].length > 0) { s++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return s;
  })();

  const contacted = contacts.filter(c => c.outcome !== "Not Contacted").length;

  const openProfileEdit = () => { setProfileDraft({ ...profile }); setEditingProfile(true); };
  const saveProfile = () => {
    setProfileRaw(profileDraft);
    apiFetch(`/user/${USER_ID}/profile-ext`, {
      method: "PUT",
      body: JSON.stringify({
        name: profileDraft.name, domain: profileDraft.domain, avatar: profileDraft.avatar,
        bio: profileDraft.bio, school: profileDraft.school,
        grad_year: profileDraft.gradYear, linkedin: profileDraft.linkedin,
      })
    }).catch(() => {});
    setEditingProfile(false);
  };

  if (page === "landing") return <LandingPage onEnter={() => setPage("login")} />;
  if (page === "login")   return <LoginPage   onLogin={() => setPage("app")} />;

  return (
    <div style={{ background:"#f8fafc", minHeight:"100vh", fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      <div style={{ background:"#16a34a", padding:"48px 20px 24px", borderRadius:"0 0 28px 28px" }}>
        <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:20 }}>
          <div onClick={openProfileEdit} style={{ width:48, height:48, borderRadius:"50%", background:"#fff3",
            display:"flex", alignItems:"center", justifyContent:"center", fontSize:24, cursor:"pointer", flexShrink:0 }}>
            {profile.avatar}
          </div>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ color:"#fff", fontWeight:700, fontSize:18 }}>{profile.name}</div>
            <div style={{ color:"#bbf7d0", fontSize:13 }}>{profile.domain}</div>
            {profile.school && <div style={{ color:"#bbf7d0", fontSize:12 }}>{profile.school}{profile.gradYear ? ` · ${profile.gradYear}` : ""}</div>}
          </div>
          <button onClick={openProfileEdit} style={{ background:"#fff3", border:"none", color:"#fff",
            borderRadius:10, padding:"6px 12px", fontSize:12, fontWeight:600, cursor:"pointer", flexShrink:0 }}>
            ✏️ Edit
          </button>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          {[["🔥",streak > 0 ? `${streak}d` : "—","Streak"],["📨",contacted,"Contacted"]].map(([e,v,l])=>(
            <div key={l} style={{ flex:1, background:"#fff2", borderRadius:14, padding:"8px 4px", textAlign:"center" }}>
              <div style={{ fontSize:16 }}>{e}</div>
              <div style={{ color:"#fff", fontWeight:700, fontSize:15 }}>{v}</div>
              <div style={{ color:"#bbf7d0", fontSize:10 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Profile edit drawer */}
      {editingProfile && profileDraft && (
        <div style={{ position:"fixed", inset:0, zIndex:300, display:"flex", alignItems:"flex-end" }}
          onClick={() => setEditingProfile(false)}>
          <div onClick={e => e.stopPropagation()} style={{
            width:"100%", maxWidth:480, margin:"0 auto", background:"#fff",
            borderRadius:"24px 24px 0 0", padding:24, boxShadow:"0 -8px 40px #0002",
            maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ width:36, height:4, background:"#e2e8f0", borderRadius:99, margin:"0 auto 20px" }} />
            <div style={{ fontWeight:700, fontSize:16, marginBottom:16 }}>Edit Profile</div>

            {/* Avatar picker */}
            <div style={{ marginBottom:14 }}>
              <div style={{ fontSize:12, fontWeight:600, color:"#64748b", marginBottom:6 }}>Avatar</div>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                {["🎓","👩‍💻","👨‍💻","🧑‍🔬","📊","🤖","🧠","💡"].map(em => (
                  <button key={em} onClick={() => setProfileDraft(d => ({ ...d, avatar: em }))} style={{
                    fontSize:24, width:44, height:44, borderRadius:12, border:"2px solid",
                    borderColor: profileDraft.avatar === em ? "#16a34a" : "#e2e8f0",
                    background: profileDraft.avatar === em ? "#f0fdf4" : "#fff",
                    cursor:"pointer" }}>
                    {em}
                  </button>
                ))}
              </div>
            </div>

            {[
              ["Full Name", "name", "text", "e.g. Jenifer Nguyen"],
              ["Focus Area", "domain", "text", "e.g. CS → Data Science"],
              ["School / University", "school", "text", "e.g. UC San Diego"],
              ["Graduation Year", "gradYear", "text", "e.g. 2026"],
              ["LinkedIn URL", "linkedin", "text", "https://linkedin.com/in/..."],
            ].map(([label, key, type, placeholder]) => (
              <div key={key} style={{ marginBottom:12 }}>
                <div style={{ fontSize:12, fontWeight:600, color:"#64748b", marginBottom:4 }}>{label}</div>
                <input type={type} value={profileDraft[key]} placeholder={placeholder}
                  onChange={e => setProfileDraft(d => ({ ...d, [key]: e.target.value }))}
                  style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1.5px solid #e2e8f0",
                    fontSize:13, outline:"none", boxSizing:"border-box", fontFamily:"inherit" }} />
              </div>
            ))}

            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:12, fontWeight:600, color:"#64748b", marginBottom:4 }}>Bio</div>
              <textarea value={profileDraft.bio} placeholder="A short bio about yourself..."
                onChange={e => setProfileDraft(d => ({ ...d, bio: e.target.value }))}
                rows={3} style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1.5px solid #e2e8f0",
                  fontSize:13, outline:"none", boxSizing:"border-box", fontFamily:"inherit", resize:"vertical", lineHeight:1.6 }} />
            </div>

            <div style={{ display:"flex", gap:8 }}>
              <button onClick={saveProfile} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#16a34a", color:"#fff", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Save
              </button>
              <button onClick={() => setEditingProfile(false)} style={{ flex:1, padding:"10px 0", borderRadius:12,
                background:"#f1f5f9", color:"#64748b", border:"none", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ padding:"20px 16px 32px" }}>
        <TabBar tabs={["Today","Insights","Network","Courses","Jobs","Resume"]} active={tab} onChange={setTab} />
        {tab === "Today"   && <><TodayCard tasks={tasks} setTasks={setTasks} onToggle={handleToggle} /><ActivityCalendar taskLog={taskLog} setTaskLog={setTaskLog} tasks={tasks} /></>}
        {tab === "Insights"&& <><ActivityCalendar taskLog={taskLog} setTaskLog={setTaskLog} tasks={tasks} /><MatchTimeline history={analysisHistory} /><GoalsCard /></>}
        {tab === "Network" && <NetworkingCard contacts={contacts} setContacts={setContacts} />}
        {tab === "Courses" && <CoursesTab />}
        {tab === "Jobs"    && <JobsTab />}
        {tab === "Resume"  && <ResumeTab onAnalyzed={entry => {
          setAnalysisHistory(h => [...h, entry]);
          apiFetch(`/user/${USER_ID}/analysis-history`, { method:"POST",
            body: JSON.stringify({ match_pct: entry.match_pct, label: entry.date }) }).catch(() => {});
        }} />}
      </div>
    </div>
  );
}