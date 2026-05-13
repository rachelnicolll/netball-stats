import { useState, useEffect, useRef } from "react";

const POSITIONS = ["GS", "GA", "WA", "C", "WD", "GD", "GK"];
const POSITION_LABELS = {
GS: "Goal Shooter", GA: "Goal Attack", WA: "Wing Attack",
C: "Centre", WD: "Wing Defence", GD: "Goal Defence", GK: "Goal Keeper",
};
const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
const QUARTER_DURATION = 15 * 60; // 15 minutes in seconds
const SHOOTING_POSITIONS = ["GS", "GA"];
const CP_RECEIVE_POSITIONS = ["GA", "WA", "WD", "GD"];

const ACTIONS = [
{ id: "goal",        label: "GOAL",      icon: "🥅", color: "#2d7a3a", category: "positive",  shootingOnly: true },
{ id: "goalAttempt", label: "ATTEMPT",   icon: "🎯", color: "#1a6b8a", category: "shooting",  shootingOnly: true },
{ id: "cpReceive",   label: "CP RECEIVE", icon: "⭕", color: "#1a5276", category: "positive" },
{ id: "assist",      label: "ASSIST",    icon: "🤝", color: "#2d7a3a", category: "positive" },
{ id: "feed",        label: "FEED",      icon: "🏃", color: "#2d7a3a", category: "positive" },
{ id: "intercept",   label: "INTERCEPT", icon: "🙌", color: "#6b3fa0", category: "defensive" },
{ id: "deflect",     label: "DEFLECT",   icon: "🤾", color: "#6b3fa0", category: "defensive" },
{ id: "gain",        label: "GAIN",      icon: "💪", color: "#6b3fa0", category: "defensive" },
{ id: "rebound",     label: "REBOUND",   icon: "↩️", color: "#1a6b8a", category: "defensive" },
{ id: "turnover",    label: "TURNOVER",  icon: "🔄", color: "#c0392b", category: "negative" },
{ id: "badPass",     label: "BAD PASS",  icon: "❌", color: "#c0392b", category: "negative" },
{ id: "miss",        label: "MISS",      icon: "🚫", color: "#c0392b", category: "negative" },
{ id: "penalty",     label: "PENALTY",   icon: "🟥", color: "#7a1a1a", category: "negative" },
];

const initialPlayers = [
{ id: 1, name: "SOPHIE" },  { id: 2, name: "JESS" },     { id: 3, name: "MIA" },
{ id: 4, name: "EMILY" },   { id: 5, name: "CHARLOTTE" },{ id: 6, name: "RUBY" },
{ id: 7, name: "OLIVIA" },  { id: 8, name: "AMY" },      { id: 9, name: "GEORGIA" },
{ id: 10, name: "TAYLA" },  { id: 11, name: "ZOE" },     { id: 12, name: "LILY" },
];

const emptyStats = () => Object.fromEntries(ACTIONS.map(a => [a.id, 0]));
const isShootingPos = (pos) => SHOOTING_POSITIONS.includes(pos);
const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2,"0")}:${String(s % 60).padStart(2,"0")}`;

export default function NetballStats() {
const [tab, setTab]                   = useState("gamepad");
const [quarter, setQuarter]           = useState("Q1");
const [selectedPosition, setSelectedPosition] = useState(null);
const [positionMap, setPositionMap]   = useState({});
const [substituteMode, setSubstituteMode] = useState(null);
const [log, setLog]                   = useState([]);
const [editingName, setEditingName]   = useState(null);
const [players, setPlayers]           = useState(initialPlayers);
const [teamName, setTeamName]         = useState("US");
const [oppName, setOppName]           = useState("THEM");
const [editingTeam, setEditingTeam]   = useState(null);
const [ourScore, setOurScore]         = useState(0);
const [theirScore, setTheirScore]     = useState(0);
const [flash, setFlash]               = useState(null);

// Timer state
const [timeLeft, setTimeLeft]         = useState(QUARTER_DURATION);
const [timerRunning, setTimerRunning] = useState(false);
const [timeouts, setTimeouts]         = useState(0); // number of timeouts taken
const timerRef                        = useRef(null);

// Centre pass state
// cpHolder: null = coin toss not set, "us", "them"
const [cpHolder, setCpHolder]         = useState(null);
const [ourCPs, setOurCPs]             = useState(0);
const [theirCPs, setTheirCPs]         = useState(0);
// cpDirectGoals: centre passes that immediately resulted in a goal (no lost possession in between)
const [cpDirectGoals, setCpDirectGoals] = useState(0);
// cpActive: true = CP possession is still live (no lost possession yet this possession)
const [cpActive, setCpActive]         = useState(false);
// cpJustStarted: true = the very first action after a CP hasn’t happened yet
// This lets us know if a goal came directly from the CP
const [cpJustStarted, setCpJustStarted] = useState(false);

// Track who has the ball: "us" | "them" | "unknown"
const [ballPossession, setBallPossession] = useState("unknown");
const [showQuarterCPModal, setShowQuarterCPModal] = useState(false);
// lostPossessions count (for stats)
const [lostPossessions, setLostPossessions] = useState(0);

// Track if the last action was a missed attempt (goalAttempt) — so a rebound after our own miss
// doesn’t incorrectly count as a new won-possession event
const [lastActionWasMiss, setLastActionWasMiss] = useState(false);
// wonPossActive: set true immediately after intercept/gain/GK+GD rebound — cleared by goal, turnover, bad pass, lost poss
const [wonPossActive, setWonPossActive]   = useState(false);
const [wonPossCount, setWonPossCount]     = useState(0); // total intercepts + gains + def rebounds
const [wonPossGoals, setWonPossGoals]     = useState(0); // goals scored directly after won possession

const showFlash = (msg, color) => {
setFlash({ msg, color });
setTimeout(() => setFlash(null), 2200);
};

// Timer tick
useEffect(() => {
if (timerRunning) {
timerRef.current = setInterval(() => {
setTimeLeft(t => {
if (t <= 1) {
clearInterval(timerRef.current);
setTimerRunning(false);
return 0;
}
return t - 1;
});
}, 1000);
} else {
clearInterval(timerRef.current);
}
return () => clearInterval(timerRef.current);
}, [timerRunning]);

const handleStartStop = () => setTimerRunning(r => !r);

const handleTimeout = () => {
setTimerRunning(false);
setTimeouts(t => t + 1);
showFlash("⏸ TIME OUT — Timer stopped", "#1a5276");
};

const handleNextQuarter = () => {
setTimerRunning(false);
setTimeLeft(QUARTER_DURATION);
setTimeouts(0);
const idx = QUARTERS.indexOf(quarter);
if (idx < QUARTERS.length - 1) {
setQuarter(QUARTERS[idx + 1]);
}
setShowQuarterCPModal(true);
};

const handleQuarterCPSelect = (winner) => {
setCpHolder(winner);
if (winner === "us") setOurCPs(c => c + 1);
else setTheirCPs(c => c + 1);
setCpActive(true);
setCpJustStarted(true);
setBallPossession(winner);
setShowQuarterCPModal(false);
showFlash(winner === "us" ? `${teamName} takes the centre pass` : `${oppName} takes the centre pass`, winner === "us" ? "#e8c840" : "#556");
};

const getPlayerForPos = (pos) => {
const pid = positionMap[pos];
return players.find(p => p.id === pid) || null;
};

const assignPlayer = (pos, playerId) => {
setPositionMap(prev => {
const next = { ...prev };
Object.keys(next).forEach(k => { if (next[k] === playerId) delete next[k]; });
if (playerId === null) delete next[pos]; else next[pos] = playerId;
return next;
});
setSubstituteMode(null);
};

const handleCoinToss = (winner) => {
setCpHolder(winner);
if (winner === "us") setOurCPs(c => c + 1);
else setTheirCPs(c => c + 1);
setCpActive(true);
setCpJustStarted(true);
setBallPossession(winner);
showFlash(winner === "us" ? `${teamName} won the toss!` : `${oppName} won the toss.`, winner === "us" ? "#e8c840" : "#556");
};

// CP alternates after every goal regardless of scorer
const advanceCP = () => {
const next = cpHolder === "us" ? "them" : cpHolder === "them" ? "us" : null;
setCpHolder(next);
if (next === "us") setOurCPs(c => c + 1);
else if (next === "them") setTheirCPs(c => c + 1);
setCpActive(true);
setCpJustStarted(true);
return next;
};

const handleOurGoal = () => {
if (!selectedPosition) return;
const player = getPlayerForPos(selectedPosition);
setLog(prev => [{ quarter, position: selectedPosition, playerId: player?.id, playerName: player?.name, action: "goal", ts: Date.now() }, ...prev]);
setOurScore(s => s + 1);
// Direct CP conversion: our CP, possession still live, not yet interrupted
if (cpHolder === "us" && cpActive && cpJustStarted) {
setCpDirectGoals(g => g + 1);
}
// Won possession conversion: intercept/gain/def rebound led directly to this goal
if (wonPossActive) {
setWonPossGoals(g => g + 1);
}
// Reset both possession flags
setWonPossActive(false);
setLastActionWasMiss(false);
setBallPossession("unknown"); // possession resets — waiting for next centre pass
const next = advanceCP();
const nextLabel = next === "us" ? `${teamName} gets next CP` : next === "them" ? `${oppName} gets next CP` : "";
showFlash(`GOAL! ✅  ${nextLabel}`, "#2d7a3a");
};

const handleTheirGoal = () => {
setTheirScore(s => s + 1);
setLog(prev => [{ quarter, position: "OPP", playerId: null, playerName: oppName, action: "oppGoal", ts: Date.now() }, ...prev]);
setWonPossActive(false);
setBallPossession("unknown"); // waiting for next CP
const next = advanceCP();
const nextLabel = next === "us" ? `${teamName} gets next CP` : next === "them" ? `${oppName} gets next CP` : "";
showFlash(`They scored. ➡️  ${nextLabel}`, "#c0392b");
};

// Lost possession — no player required, closes off the CP possession
const handleLostPossession = () => {
setLostPossessions(lp => lp + 1);
setCpActive(false);
setCpJustStarted(false);
setWonPossActive(false);
setLastActionWasMiss(false);
setBallPossession("them");
setLog(prev => [{ quarter, position: "—", playerId: null, playerName: null, action: "lostPoss", ts: Date.now() }, ...prev]);
showFlash("Lost possession recorded", "#c0392b");
};

const DEFENSIVE_POSITIONS = ["GK", "GD"];

const handleAction = (actionId) => {
if (actionId === "goal") { handleOurGoal(); return; }
// gain and turnover can be logged without a position
const noPositionRequired = actionId === "gain" || actionId === "turnover";
if (!selectedPosition && !noPositionRequired) return;
const action = ACTIONS.find(a => a.id === actionId);
if (action?.shootingOnly && !isShootingPos(selectedPosition)) return;
// CP receive only allowed for GA, WA, WD, GD
if (actionId === "cpReceive" && !CP_RECEIVE_POSITIONS.includes(selectedPosition)) return;
const player = selectedPosition ? getPlayerForPos(selectedPosition) : null;
const position = selectedPosition || "—";
setLog(prev => [{ quarter, position, playerId: player?.id, playerName: player?.name, action: actionId, ts: Date.now() }, ...prev]);


// Turnover or bad pass ends CP and won-possession streaks
if (actionId === "turnover" || actionId === "badPass") {
  setCpActive(false);
  setCpJustStarted(false);
  setWonPossActive(false);
  setLastActionWasMiss(false);
  setBallPossession("them");
}

// Missed attempt — possession stays live, CP still active, but flag it so rebound is treated correctly
if (actionId === "goalAttempt") {
  setLastActionWasMiss(true);
  // cpJustStarted intentionally NOT cleared — a rebound+goal still counts as CP conversion
} else {
  // Any other action clears the miss flag
  if (actionId !== "turnover" && actionId !== "badPass") setLastActionWasMiss(false);
}

// Intercept or gain: we won the ball
if (actionId === "intercept" || actionId === "gain") {
  setWonPossActive(true);
  setWonPossCount(c => c + 1);
  setBallPossession("us");
}

// CP receive: we have the ball
if (actionId === "cpReceive") {
  setBallPossession("us");
}

// Feed, assist: we still have it
if (actionId === "feed" || actionId === "assist") {
  setBallPossession("us");
}

// Rebound
if (actionId === "rebound" && DEFENSIVE_POSITIONS.includes(selectedPosition)) {
  if (!lastActionWasMiss) {
    // Genuine defensive rebound — opponent missed, we grabbed it
    setWonPossActive(true);
    setWonPossCount(c => c + 1);
  }
  setBallPossession("us");
}
// Non-defensive rebound (GS/GA/mid): offensive rebound after our own miss — still our ball
if (actionId === "rebound" && !DEFENSIVE_POSITIONS.includes(selectedPosition)) {
  setBallPossession("us");
}


};

// Derived stats
const teamTotals = emptyStats();
log.forEach(e => { if (teamTotals[e.action] !== undefined) teamTotals[e.action]++; });

const totalAttempts  = ourScore + (teamTotals.goalAttempt || 0);
const shootingPct    = totalAttempts > 0 ? Math.round((ourScore / totalAttempts) * 100) : 0;
const cpConversion   = ourCPs > 0 ? Math.round((cpDirectGoals / ourCPs) * 100) : 0;
const toConversion   = wonPossCount > 0 ? Math.round((wonPossGoals / wonPossCount) * 100) : 0;

const playerStats = players.map(player => {
const entries = log.filter(l => l.playerId === player.id);
const stats = emptyStats();
entries.forEach(e => { if (stats[e.action] !== undefined) stats[e.action]++; });
return { ...player, stats };
});

const assignedIds  = Object.values(positionMap);
const benchPlayers = players.filter(p => !assignedIds.includes(p.id));
const cpStatusColor = cpHolder === "us" ? "#e8c840" : cpHolder === "them" ? "#e06c60" : "#556";

// Timer colour
const timerColor = timeLeft <= 60 ? "#e06c60" : timeLeft <= 180 ? "#e8c840" : "#4caf70";

const downloadSpreadsheet = () => {
const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const row = (...cols) => cols.map(esc).join(",");
const sections = [];


// ── MATCH SUMMARY ──
sections.push("MATCH SUMMARY");
sections.push(row("Team", teamName, "Opponent", oppName));
sections.push(row("Score", ourScore, "Opp Score", theirScore));
sections.push(row("Quarter completed", quarter));
sections.push("");

// ── CONVERSION METRICS ──
sections.push("CONVERSION METRICS");
sections.push(row("Metric", "Value", "Numerator", "Denominator"));
sections.push(row("Shooting %", `${shootingPct}%`, ourScore, totalAttempts));
sections.push(row("CP to Goal (direct)", `${cpConversion}%`, cpDirectGoals, ourCPs));
sections.push(row("Won Possession to Goal", `${toConversion}%`, wonPossGoals, wonPossCount));
sections.push("");

// ── POSSESSION BREAKDOWN ──
sections.push("POSSESSION BREAKDOWN");
sections.push(row("Our CPs", ourCPs, "Their CPs", theirCPs));
sections.push(row("Direct CP Goals", cpDirectGoals, "Lost Possessions", lostPossessions));
sections.push(row("Won Possessions", wonPossCount, "Won Poss Goals", wonPossGoals));
sections.push("");

// ── TEAM TOTALS ──
sections.push("TEAM TOTALS");
sections.push(row(...ACTIONS.map(a => a.label)));
sections.push(row(...ACTIONS.map(a => a.id === "goal" ? ourScore : (teamTotals[a.id] || 0))));
sections.push("");

// ── PLAYER STATS ──
sections.push("PLAYER STATS");
sections.push(row("Player", "Position", "Shooting %", ...ACTIONS.map(a => a.label)));
playerStats.forEach(player => {
  const pos = Object.entries(positionMap).find(([,id]) => id === player.id)?.[0] || "";
  const pGoals = player.stats.goal || 0;
  const pAttempts = pGoals + (player.stats.goalAttempt || 0);
  const pShoot = pAttempts > 0 ? `${Math.round((pGoals / pAttempts) * 100)}%` : "—";
  sections.push(row(player.name, pos, pShoot, ...ACTIONS.map(a => a.id === "goal" ? pGoals : (player.stats[a.id] || 0))));
});
sections.push("");

// ── ACTION LOG ──
sections.push("ACTION LOG");
sections.push(row("No.", "Quarter", "Position", "Player", "Action"));
log.forEach((entry, i) => {
  const label = entry.action === "lostPoss" ? "LOST POSSESSION"
    : entry.action === "oppGoal" ? "THEY SCORED"
    : ACTIONS.find(a => a.id === entry.action)?.label || entry.action;
  sections.push(row(i + 1, entry.quarter, entry.position, entry.playerName || "—", label));
});

const csv = sections.join("\n");
const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
const url = URL.createObjectURL(blob);
const link = document.createElement("a");
const date = new Date().toISOString().slice(0, 10);
link.href = url;
link.download = `netball-stats-${teamName}-vs-${oppName}-${date}.csv`;
link.click();
URL.revokeObjectURL(url);
showFlash("📥 Spreadsheet downloaded!", "#2d7a3a");


};

return (
<div style={{ fontFamily:"‘Barlow Condensed’,‘Arial Narrow’,sans-serif", background:"#0d1b2a", minHeight:"100vh", color:"#fff", maxWidth:480, margin:"0 auto", paddingBottom:80 }}>
<style>{`@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800&display=swap'); * { box-sizing: border-box; } .tab-active { background:#1a3a5c !important; border-bottom:3px solid #e8c840 !important; color:#e8c840 !important; } .pos-btn,.abtn { transition:all 0.12s; } .pos-btn:hover { filter:brightness(1.15); transform:scale(1.02); } .abtn:active { transform:scale(0.93); filter:brightness(1.3); } @keyframes fi { 0%{opacity:0;transform:translateX(-50%) translateY(-10px)} 15%{opacity:1;transform:translateX(-50%) translateY(0)} 80%{opacity:1} 100%{opacity:0} } .flash { animation:fi 2.2s ease forwards; } @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} } .pulse { animation:pulse 1s infinite; }`}</style>


  {/* Flash */}
  {flash && (
    <div className="flash" style={{ position:"fixed", top:72, left:"50%", transform:"translateX(-50%)", background:flash.color, color:"#fff", padding:"10px 22px", borderRadius:10, fontWeight:800, fontSize:13, zIndex:300, whiteSpace:"nowrap", boxShadow:"0 4px 24px rgba(0,0,0,0.5)" }}>
      {flash.msg}
    </div>
  )}

  {/* Quarter CP selector modal */}
  {showQuarterCPModal && (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.85)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:200 }}>
      <div style={{ background:"#0a2540", borderRadius:16, padding:24, width:300, border:"2px solid #e8c840", textAlign:"center" }}>
        <div style={{ fontSize:22, fontWeight:800, color:"#e8c840", marginBottom:4 }}>NEW QUARTER ⭕</div>
        <div style={{ fontSize:13, color:"#7fb3e0", marginBottom:20 }}>Who takes the opening centre pass?</div>
        <div style={{ display:"flex", gap:12 }}>
          <button onClick={() => handleQuarterCPSelect("us")} className="abtn"
            style={{ flex:1, background:"#2d7a3a", border:"none", borderRadius:10, padding:"16px 8px", cursor:"pointer", color:"#fff", fontFamily:"'Barlow Condensed'", fontWeight:800, fontSize:18 }}>
            {teamName}
          </button>
          <button onClick={() => handleQuarterCPSelect("them")} className="abtn"
            style={{ flex:1, background:"#3a0d0d", border:"2px solid #c0392b", borderRadius:10, padding:"16px 8px", cursor:"pointer", color:"#e06c60", fontFamily:"'Barlow Condensed'", fontWeight:800, fontSize:18 }}>
            {oppName}
          </button>
        </div>
      </div>
    </div>
  )}

  {/* ── HEADER ── */}
  <div style={{ background:"#0a2540", padding:"10px 14px 0", borderBottom:"2px solid #e8c840" }}>

    {/* Title row */}
    <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
      <div style={{ width:32, height:32, borderRadius:"50%", background:"#e8c840", display:"flex", alignItems:"center", justifyContent:"center", fontSize:17 }}>🏐</div>
      <div>
        <div style={{ fontWeight:800, fontSize:17, letterSpacing:1 }}>NETBALL STATS</div>
        <div style={{ fontSize:8, color:"#7fb3e0", letterSpacing:2, fontWeight:600 }}>GAME PAD</div>
      </div>
      {/* Quarter selector */}
      <select value={quarter} onChange={e => setQuarter(e.target.value)}
        style={{ marginLeft:"auto", background:"#1a3a5c", color:"#e8c840", border:"2px solid #e8c840", borderRadius:6, padding:"4px 8px", fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:14, cursor:"pointer" }}>
        {QUARTERS.map(q => <option key={q}>{q}</option>)}
      </select>
    </div>

    {/* ── TIMER BAR ── */}
    <div style={{ background:"#0d1b2a", borderRadius:10, padding:"8px 12px", marginBottom:8, border:"1px solid #1a3a5c", display:"flex", alignItems:"center", gap:10 }}>
      {/* Time display */}
      <div style={{ fontWeight:800, fontSize:32, color:timerColor, fontVariantNumeric:"tabular-nums", minWidth:80 }} className={timerRunning && timeLeft <= 60 ? "pulse" : ""}>
        {fmtTime(timeLeft)}
      </div>
      {/* Controls */}
      <div style={{ display:"flex", gap:6, flex:1 }}>
        <button onClick={handleStartStop} className="abtn"
          style={{ flex:1, background:timerRunning ? "#6b3fa0" : "#2d7a3a", border:"none", borderRadius:8, padding:"8px 4px", color:"#fff", fontFamily:"'Barlow Condensed'", fontWeight:800, fontSize:13, cursor:"pointer" }}>
          {timerRunning ? "⏸ STOP" : timeLeft === QUARTER_DURATION ? "▶️ START" : "▶️ RESUME"}
        </button>
        <button onClick={handleTimeout} className="abtn"
          style={{ flex:1, background:"#1a3a5c", border:"1px solid #2a5a8c", borderRadius:8, padding:"8px 4px", color:"#7fb3e0", fontFamily:"'Barlow Condensed'", fontWeight:800, fontSize:13, cursor:"pointer" }}>
          ⏸ T/O
        </button>
        <button onClick={handleNextQuarter} className="abtn"
          style={{ flex:1, background:"#1a2a10", border:"1px solid #2d7a3a", borderRadius:8, padding:"8px 4px", color:"#4caf70", fontFamily:"'Barlow Condensed'", fontWeight:800, fontSize:11, cursor:"pointer" }}>
          NEXT QTR ▶️
        </button>
      </div>
      <div style={{ fontSize:9, color:"#556", textAlign:"right", minWidth:36 }}>
        {timeouts > 0 && <div style={{ color:"#7fb3e0" }}>{timeouts} T/O</div>}
        <div>{quarter}</div>
      </div>
    </div>

    {/* ── SCOREBOARD ── */}
    <div style={{ display:"flex", gap:0, marginBottom:8, borderRadius:10, overflow:"hidden", border:"1px solid #1a3a5c" }}>
      {/* Our score */}
      <div style={{ flex:1, background:"#0d2d1a", padding:"8px 8px", textAlign:"center" }}>
        <div style={{ fontSize:8, color:"#4caf70", fontWeight:700, letterSpacing:1, marginBottom:2 }}>
          {editingTeam === "us"
            ? <input autoFocus defaultValue={teamName} onBlur={e => { setTeamName(e.target.value.toUpperCase()); setEditingTeam(null); }}
                style={{ background:"transparent", border:"none", borderBottom:"1px solid #4caf70", color:"#4caf70", fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:9, width:60, outline:"none", textAlign:"center" }} />
            : <span onClick={() => setEditingTeam("us")} style={{ cursor:"pointer" }}>{teamName} ✏️</span>}
        </div>
        <div style={{ fontSize:40, fontWeight:800, color:"#4caf70", lineHeight:1 }}>{ourScore}</div>
      </div>
      {/* CP indicator */}
      <div style={{ background:"#0a1e30", padding:"6px 8px", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minWidth:86, borderLeft:"1px solid #1a3a5c", borderRight:"1px solid #1a3a5c" }}>
        <div style={{ fontSize:7, color:"#556", letterSpacing:1, marginBottom:2, fontWeight:700 }}>NEXT CP</div>
        {cpHolder === null ? (
          <>
            <div style={{ fontSize:9, color:"#556", marginBottom:5 }}>COIN TOSS</div>
            <div style={{ display:"flex", gap:3 }}>
              <button onClick={() => handleCoinToss("us")} className="abtn"
                style={{ background:"#e8c840", color:"#0a2540", border:"none", borderRadius:4, padding:"3px 7px", fontSize:9, fontWeight:800, cursor:"pointer" }}>US</button>
              <button onClick={() => handleCoinToss("them")} className="abtn"
                style={{ background:"#334", color:"#aaa", border:"none", borderRadius:4, padding:"3px 7px", fontSize:9, fontWeight:800, cursor:"pointer" }}>THEM</button>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize:13, fontWeight:800, color:cpStatusColor, textAlign:"center", lineHeight:1.1 }}>
              {cpHolder === "us" ? `◀️ ${teamName}` : `${oppName} ▶️`}
            </div>
            <div style={{ fontSize:7, color:cpActive ? "#4caf70" : "#c0392b", marginTop:3, fontWeight:700 }}>
              {cpActive ? "● LIVE" : "● LOST"}
            </div>
            <button onClick={() => { setCpHolder(null); setCpActive(false); setCpJustStarted(false); }}
              style={{ marginTop:3, background:"none", border:"none", color:"#334", fontSize:7, cursor:"pointer" }}>reset</button>
          </>
        )}
      </div>
      {/* Their score */}
      <div style={{ flex:1, background:"#1a0d0d", padding:"8px 8px", textAlign:"center" }}>
        <div style={{ fontSize:8, color:"#e06c60", fontWeight:700, letterSpacing:1, marginBottom:2 }}>
          {editingTeam === "them"
            ? <input autoFocus defaultValue={oppName} onBlur={e => { setOppName(e.target.value.toUpperCase()); setEditingTeam(null); }}
                style={{ background:"transparent", border:"none", borderBottom:"1px solid #e06c60", color:"#e06c60", fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:9, width:60, outline:"none", textAlign:"center" }} />
            : <span onClick={() => setEditingTeam("them")} style={{ cursor:"pointer" }}>{oppName} ✏️</span>}
        </div>
        <div style={{ fontSize:40, fontWeight:800, color:"#e06c60", lineHeight:1 }}>{theirScore}</div>
      </div>
    </div>

    {/* Ball possession indicator */}
    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8, background:"#0d1b2a", borderRadius:8, padding:"6px 10px", border:`1px solid ${ballPossession === "us" ? "#4caf70" : ballPossession === "them" ? "#c0392b" : "#334"}` }}>
      <div style={{ fontSize:14 }}>🏐</div>
      <div style={{ fontSize:9, color:"#556", fontWeight:700, letterSpacing:1 }}>BALL IN PLAY</div>
      <div style={{ flex:1, display:"flex", gap:4 }}>
        {/* Us side */}
        <div style={{ flex:1, background: ballPossession === "us" ? "#4caf70" : "#1a1a2e", borderRadius:4, padding:"4px 6px", textAlign:"center", transition:"background 0.2s" }}>
          <div style={{ fontSize:10, fontWeight:800, color: ballPossession === "us" ? "#0a2540" : "#334" }}>{teamName}</div>
        </div>
        {/* Unknown / centre */}
        <div style={{ width:28, background: ballPossession === "unknown" ? "#e8c840" : "#1a1a2e", borderRadius:4, display:"flex", alignItems:"center", justifyContent:"center", transition:"background 0.2s" }}>
          <div style={{ fontSize:9, fontWeight:800, color: ballPossession === "unknown" ? "#0a2540" : "#334" }}>?</div>
        </div>
        {/* Them side */}
        <div style={{ flex:1, background: ballPossession === "them" ? "#c0392b" : "#1a1a2e", borderRadius:4, padding:"4px 6px", textAlign:"center", transition:"background 0.2s" }}>
          <div style={{ fontSize:10, fontWeight:800, color: ballPossession === "them" ? "#fff" : "#334" }}>{oppName}</div>
        </div>
      </div>
      <div style={{ fontSize:8, color: ballPossession === "us" ? "#4caf70" : ballPossession === "them" ? "#e06c60" : "#556", fontWeight:700, minWidth:36, textAlign:"right" }}>
        {ballPossession === "us" ? "● OURS" : ballPossession === "them" ? "● THEIRS" : "● ?"}
      </div>
    </div>

    {/* Tabs */}
    <div style={{ display:"flex" }}>
      {[["gamepad","GAME PAD"],["lineup","LINE-UP"],["stats","STATS"]].map(([id, label]) => (
        <button key={id} onClick={() => setTab(id)} className={tab === id ? "tab-active" : ""}
          style={{ flex:1, background:"transparent", color:"#556", border:"none", borderBottom:"3px solid transparent", padding:"7px 0", fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:12, letterSpacing:1, cursor:"pointer" }}>
          {label}
        </button>
      ))}
    </div>
  </div>

  {/* ═══════════ GAME PAD ═══════════ */}
  {tab === "gamepad" && (
    <div style={{ padding:12 }}>

      {/* CP status banner */}
      <div style={{ background: cpHolder === "us" ? "#1a3010" : cpHolder === "them" ? "#2a1010" : "#111827", border:`1px solid ${cpStatusColor}40`, borderRadius:8, padding:"7px 12px", marginBottom:10, display:"flex", alignItems:"center", gap:8 }}>
        <span style={{ fontSize:18 }}>⭕</span>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:10, fontWeight:800, color:cpStatusColor, letterSpacing:0.5 }}>
            {cpHolder === "us" ? `${teamName.toUpperCase()} CENTRE PASS` : cpHolder === "them" ? `${oppName.toUpperCase()} CENTRE PASS` : "SET OPENING CENTRE PASS"}
            {cpHolder !== null && <span style={{ fontSize:8, fontWeight:400, color: cpActive ? "#4caf70" : "#c0392b", marginLeft:8 }}>{cpActive ? "● possession live" : "● possession lost"}</span>}
          </div>
          <div style={{ fontSize:8, color:"#556", marginTop:1 }}>
            {cpHolder === "us" ? `Goals scored from this CP count toward conversion · any goal → ${oppName} gets next CP` :
             cpHolder === "them" ? `Goal scored → ${teamName} gets next CP` :
             "Tap coin toss buttons above"}
          </div>
        </div>
      </div>

      {/* Position selector */}
      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:5 }}>SELECT POSITION</div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:5, marginBottom:10 }}>
        {POSITIONS.map(pos => {
          const player = getPlayerForPos(pos);
          const isSelected = selectedPosition === pos;
          return (
            <button key={pos} onClick={() => setSelectedPosition(isSelected ? null : pos)} className="pos-btn abtn"
              style={{ background:isSelected ? "#e8c840" : "#1a3a5c", color:isSelected ? "#0a2540" : "#fff", border:`2px solid ${isSelected ? "#e8c840" : "#2a5a8c"}`, borderRadius:8, padding:"7px 4px", cursor:"pointer", textAlign:"center" }}>
              <div style={{ fontWeight:800, fontSize:15 }}>{pos}</div>
              <div style={{ fontSize:8, color:isSelected ? "#0a2540" : "#7fb3e0", fontWeight:600 }}>{player ? player.name.substring(0,6) : "—"}</div>
            </button>
          );
        })}
        <button onClick={() => setSelectedPosition(null)} className="abtn"
          style={{ background:"#0d1b2a", border:"2px dashed #223", borderRadius:8, padding:"7px 4px", cursor:"pointer", color:"#334", fontSize:9, fontWeight:700 }}>
          CLEAR
        </button>
      </div>

      {selectedPosition && (
        <div style={{ background:"#1a3a5c", borderRadius:7, padding:"5px 10px", marginBottom:8, fontSize:11, fontWeight:700 }}>
          {selectedPosition} — {POSITION_LABELS[selectedPosition]}
          {getPlayerForPos(selectedPosition) && <span style={{ color:"#7fb3e0", fontWeight:400 }}> · {getPlayerForPos(selectedPosition).name}</span>}
        </div>
      )}

      {/* SHOOTING — GS/GA only */}
      <div style={{ marginBottom:8 }}>
        <div style={{ fontSize:8, color:"#334", letterSpacing:2, marginBottom:4, display:"flex", alignItems:"center", gap:6 }}>
          SHOOTING
          <span style={{ background:isShootingPos(selectedPosition) ? "#1a6b8a" : "#1a1a2e", color:isShootingPos(selectedPosition) ? "#7fd4f0" : "#334", borderRadius:4, padding:"1px 6px", fontSize:7, fontWeight:700 }}>GS / GA ONLY</span>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7 }}>
          <button onClick={() => handleAction("goal")} className="abtn"
            disabled={!selectedPosition || !isShootingPos(selectedPosition)}
            style={{ background:(selectedPosition && isShootingPos(selectedPosition)) ? "#2d7a3a" : "#1a1a2e", color:"#fff", border:"none", borderRadius:10, padding:"11px 8px", cursor:(selectedPosition && isShootingPos(selectedPosition)) ? "pointer" : "not-allowed", opacity:(!selectedPosition || !isShootingPos(selectedPosition)) ? 0.35 : 1, fontFamily:"'Barlow Condensed'", textAlign:"center" }}>
            <div style={{ fontSize:24, marginBottom:2 }}>🥅</div>
            <div style={{ fontWeight:800, fontSize:14 }}>GOAL SCORED</div>
            <div style={{ fontSize:8, color:"#aaffaa", marginTop:1 }}>
              {selectedPosition && isShootingPos(selectedPosition)
                ? (cpHolder === "us" && cpActive && cpJustStarted ? "✓ counts as direct CP goal" : "+1 score")
                : "Select GS or GA"}
            </div>
          </button>
          <button onClick={() => handleAction("goalAttempt")} className="abtn"
            disabled={!selectedPosition || !isShootingPos(selectedPosition)}
            style={{ background:(selectedPosition && isShootingPos(selectedPosition)) ? "#1a6b8a" : "#1a1a2e", color:"#fff", border:"none", borderRadius:10, padding:"11px 8px", cursor:(selectedPosition && isShootingPos(selectedPosition)) ? "pointer" : "not-allowed", opacity:(!selectedPosition || !isShootingPos(selectedPosition)) ? 0.35 : 1, fontFamily:"'Barlow Condensed'", textAlign:"center" }}>
            <div style={{ fontSize:24, marginBottom:2 }}>🎯</div>
            <div style={{ fontWeight:800, fontSize:14 }}>GOAL ATTEMPT</div>
            <div style={{ fontSize:8, color:"#aaddff", marginTop:1 }}>
              {selectedPosition && isShootingPos(selectedPosition) ? "Missed / no goal" : "Select GS or GA"}
            </div>
          </button>
        </div>
      </div>

      {/* THEY SCORED + LOST POSSESSION row */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7, marginBottom:8 }}>
        <button onClick={handleTheirGoal} className="abtn"
          style={{ background:"#3a0d0d", color:"#fff", border:"2px solid #c0392b", borderRadius:10, padding:"11px 8px", cursor:"pointer", fontFamily:"'Barlow Condensed'", textAlign:"center" }}>
          <div style={{ fontSize:22, marginBottom:2 }}>🚨</div>
          <div style={{ fontWeight:800, fontSize:13, color:"#e06c60" }}>THEY SCORED</div>
          <div style={{ fontSize:8, color:"#e06c60", opacity:0.7, marginTop:1 }}>+1 {oppName} · CP alternates</div>
        </button>
        <button onClick={handleLostPossession} className="abtn"
          style={{ background:"#2a1a00", color:"#fff", border:"2px solid #e8a020", borderRadius:10, padding:"11px 8px", cursor:"pointer", fontFamily:"'Barlow Condensed'", textAlign:"center" }}>
          <div style={{ fontSize:22, marginBottom:2 }}>💨</div>
          <div style={{ fontWeight:800, fontSize:13, color:"#e8a020" }}>LOST POSSESSION</div>
          <div style={{ fontSize:8, color:"#e8a020", opacity:0.7, marginTop:1 }}>No player · closes CP</div>
        </button>
      </div>

      {/* CP RECEIVE — GA, WA, WD, GD only */}
      <div style={{ marginBottom:7 }}>
        <div style={{ fontSize:7, color:"#334", letterSpacing:2, marginBottom:3, display:"flex", alignItems:"center", gap:5 }}>
          CP RECEIVE
          <span style={{ background: CP_RECEIVE_POSITIONS.includes(selectedPosition) ? "#1a5276" : "#1a1a2e", color: CP_RECEIVE_POSITIONS.includes(selectedPosition) ? "#7fb3e0" : "#334", borderRadius:4, padding:"1px 5px", fontSize:7, fontWeight:700 }}>
            GA · WA · WD · GD
          </span>
        </div>
        <button onClick={() => handleAction("cpReceive")} className="abtn"
          disabled={!CP_RECEIVE_POSITIONS.includes(selectedPosition)}
          style={{ width:"100%", background: CP_RECEIVE_POSITIONS.includes(selectedPosition) ? "#1a5276" : "#1a1a2e", color:"#fff", border:"none", borderRadius:8, padding:"10px 8px", cursor: CP_RECEIVE_POSITIONS.includes(selectedPosition) ? "pointer" : "not-allowed", opacity: !CP_RECEIVE_POSITIONS.includes(selectedPosition) ? 0.3 : 1, fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:13, display:"flex", alignItems:"center", gap:10 }}>
          <span style={{ fontSize:20 }}>⭕</span>
          <div style={{ textAlign:"left" }}>
            <div>CP RECEIVE</div>
            <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:400 }}>
              {CP_RECEIVE_POSITIONS.includes(selectedPosition) ? `${selectedPosition} received the centre pass` : "Select GA, WA, WD or GD first"}
            </div>
          </div>
        </button>
      </div>

      {/* POSITIVE, DEFENSIVE, NEGATIVE actions */}
      {[
        { label:"POSITIVE", items: ACTIONS.filter(a => a.category === "positive" && a.id !== "goal" && a.id !== "cpReceive") },
        { label:"DEFENSIVE", items: ACTIONS.filter(a => a.category === "defensive") },
        { label:"NEGATIVE",  items: ACTIONS.filter(a => a.category === "negative" && a.id !== "penalty") },
      ].map(({ label, items }) => (
        <div key={label} style={{ marginBottom:7 }}>
          <div style={{ fontSize:7, color:"#334", letterSpacing:2, marginBottom:3 }}>{label}</div>
          <div style={{ display:"grid", gridTemplateColumns:`repeat(${items.length}, 1fr)`, gap:5 }}>
            {items.map(action => {
              const noPositionRequired = action.id === "gain" || action.id === "turnover";
              const isEnabled = selectedPosition || noPositionRequired;
              return (
                <button key={action.id} onClick={() => handleAction(action.id)} className="abtn"
                  disabled={!isEnabled}
                  style={{ background: isEnabled ? action.color : "#1a1a2e", color:"#fff", border: noPositionRequired && !selectedPosition ? "2px dashed #e8a020" : "none", borderRadius:8, padding:"10px 5px", cursor: isEnabled ? "pointer" : "not-allowed", opacity: !isEnabled ? 0.3 : 1, fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:11, textAlign:"center" }}>
                  <div style={{ fontSize:18, marginBottom:2 }}>{action.icon}</div>
                  {action.label}
                  {noPositionRequired && !selectedPosition && <div style={{ fontSize:6, color:"#e8a020", marginTop:2 }}>no pos needed</div>}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {/* PENALTY — any position, but requires player selected */}
      <div style={{ marginBottom:7 }}>
        <div style={{ fontSize:7, color:"#334", letterSpacing:2, marginBottom:3 }}>INFRINGEMENT</div>
        <button onClick={() => handleAction("penalty")} className="abtn"
          disabled={!selectedPosition}
          style={{ width:"100%", background: selectedPosition ? "#7a1a1a" : "#1a1a2e", color:"#fff", border:"2px solid #c0392b", borderRadius:8, padding:"10px 8px", cursor:selectedPosition ? "pointer" : "not-allowed", opacity:!selectedPosition ? 0.3 : 1, fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:13, display:"flex", alignItems:"center", gap:10 }}>
          <span style={{ fontSize:20 }}>🟥</span>
          <div style={{ textAlign:"left" }}>
            <div>PENALTY</div>
            <div style={{ fontSize:8, color:"#e06c60", fontWeight:400 }}>
              {selectedPosition ? `${selectedPosition} must stand out of play` : "Select a position first"}
            </div>
          </div>
        </button>
      </div>

      {/* Live conversion strip */}
      <div style={{ marginTop:8, background:"#0a2540", borderRadius:10, padding:10, border:"1px solid #1a3a5c" }}>
        <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:7 }}>LIVE CONVERSION</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(5, 1fr)", gap:5, textAlign:"center" }}>
          {[
            { label:"GOALS",    value: ourScore,          color:"#e8c840" },
            { label:"ATTEMPTS", value: teamTotals.goalAttempt || 0, color:"#7fb3e0" },
            { label:"SHOOT %",  value:`${shootingPct}%`,  color: shootingPct >= 80 ? "#4caf70" : shootingPct >= 60 ? "#e8c840" : "#e06c60" },
            { label:"CP→GOAL",  value:`${cpConversion}%`, color: cpConversion >= 50 ? "#4caf70" : "#e06c60" },
            { label:"WON→GOAL", value:`${toConversion}%`, color: toConversion >= 50 ? "#4caf70" : "#e06c60" },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ background:"#1a3a5c", borderRadius:7, padding:"6px 2px" }}>
              <div style={{ fontSize:16, fontWeight:800, color }}>{value}</div>
              <div style={{ fontSize:6, color:"#556", fontWeight:700 }}>{label}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize:7, color:"#334", marginTop:5 }}>
          CP→Goal = direct goals from our own centre passes ({cpDirectGoals}/{ourCPs}) · Won→Goal = goals directly after intercept/gain/GK+GD rebound ({wonPossGoals}/{wonPossCount})
        </div>
      </div>
    </div>
  )}

  {/* ═══════════ LINE-UP ═══════════ */}
  {tab === "lineup" && (
    <div style={{ padding:12 }}>
      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:10 }}>COURT POSITIONS</div>
      <div style={{ background:"#0a2540", borderRadius:12, padding:12, marginBottom:14, border:"1px solid #1a3a5c" }}>
        <div style={{ textAlign:"center", fontSize:7, color:"#334", letterSpacing:2, marginBottom:6 }}>ATTACK END</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:8 }}>
          {["GS","GA"].map(pos => <PositionCard key={pos} pos={pos} player={getPlayerForPos(pos)} onSub={() => setSubstituteMode(pos)} />)}
        </div>
        <div style={{ borderTop:"1px dashed #1a3a5c", marginBottom:8 }} />
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, marginBottom:8 }}>
          {["WA","C","WD"].map(pos => <PositionCard key={pos} pos={pos} player={getPlayerForPos(pos)} onSub={() => setSubstituteMode(pos)} />)}
        </div>
        <div style={{ borderTop:"1px dashed #1a3a5c", marginBottom:8 }} />
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
          {["GD","GK"].map(pos => <PositionCard key={pos} pos={pos} player={getPlayerForPos(pos)} onSub={() => setSubstituteMode(pos)} />)}
        </div>
        <div style={{ textAlign:"center", fontSize:7, color:"#334", letterSpacing:2, marginTop:8 }}>DEFENCE END</div>
      </div>

      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:8 }}>BENCH ({benchPlayers.length})</div>
      <div style={{ display:"flex", flexWrap:"wrap", gap:7, marginBottom:16 }}>
        {benchPlayers.map(p => (
          <div key={p.id} style={{ background:"#1a3a5c", borderRadius:8, padding:"5px 11px", fontSize:11, fontWeight:700, color:"#aaa" }}>{p.name}</div>
        ))}
        {!benchPlayers.length && <div style={{ color:"#334", fontSize:10 }}>All players on court</div>}
      </div>

      {substituteMode && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.8)", display:"flex", alignItems:"flex-end", zIndex:100 }}>
          <div style={{ background:"#0a2540", width:"100%", maxWidth:480, margin:"0 auto", borderRadius:"16px 16px 0 0", padding:18, border:"2px solid #1a3a5c" }}>
            <div style={{ fontWeight:800, fontSize:17, marginBottom:2, color:"#e8c840" }}>SUB INTO {substituteMode}</div>
            <div style={{ fontSize:10, color:"#7fb3e0", marginBottom:12 }}>{POSITION_LABELS[substituteMode]}</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, maxHeight:"38vh", overflowY:"auto" }}>
              {players.map(p => {
                const currentPos = Object.entries(positionMap).find(([,id]) => id === p.id)?.[0];
                return (
                  <button key={p.id} onClick={() => assignPlayer(substituteMode, p.id)}
                    style={{ background:"#1a3a5c", border:currentPos ? "2px solid #e8c840" : "2px solid #2a5a8c", borderRadius:8, padding:"9px 11px", cursor:"pointer", textAlign:"left", color:"#fff" }}>
                    <div style={{ fontWeight:800, fontSize:13 }}>{p.name}</div>
                    <div style={{ fontSize:8, color:currentPos ? "#e8c840" : "#556" }}>{currentPos ? `On: ${currentPos}` : "Bench"}</div>
                  </button>
                );
              })}
            </div>
            <div style={{ display:"flex", gap:8, marginTop:12 }}>
              <button onClick={() => assignPlayer(substituteMode, null)} style={{ flex:1, background:"#c0392b", color:"#fff", border:"none", borderRadius:8, padding:9, fontWeight:700, cursor:"pointer" }}>CLEAR</button>
              <button onClick={() => setSubstituteMode(null)} style={{ flex:1, background:"#1a3a5c", color:"#fff", border:"none", borderRadius:8, padding:9, fontWeight:700, cursor:"pointer" }}>CANCEL</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:8 }}>EDIT PLAYER NAMES</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7 }}>
        {players.map(p => (
          <div key={p.id} style={{ display:"flex", alignItems:"center", gap:5, background:"#1a3a5c", borderRadius:8, padding:"5px 9px" }}>
            <span style={{ fontSize:8, color:"#334", minWidth:14 }}>#{p.id}</span>
            {editingName === p.id
              ? <input autoFocus defaultValue={p.name} onBlur={e => { setPlayers(prev => prev.map(pl => pl.id === p.id ? { ...pl, name: e.target.value.toUpperCase() } : pl)); setEditingName(null); }}
                  style={{ background:"transparent", border:"none", borderBottom:"1px solid #e8c840", color:"#fff", fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:11, width:"100%", outline:"none" }} />
              : <span onClick={() => setEditingName(p.id)} style={{ fontSize:11, fontWeight:700, cursor:"pointer", flex:1 }}>{p.name}</span>}
            <span onClick={() => setEditingName(p.id)} style={{ fontSize:10, color:"#334", cursor:"pointer" }}>✏️</span>
          </div>
        ))}
      </div>
    </div>
  )}

  {/* ═══════════ STATS ═══════════ */}
  {tab === "stats" && (
    <div style={{ padding:12 }}>

      {/* Download button */}
      <button onClick={downloadSpreadsheet} className="abtn"
        style={{ width:"100%", background:"#1a3a10", border:"2px solid #4caf70", borderRadius:10, padding:"12px 16px", marginBottom:14, cursor:"pointer", display:"flex", alignItems:"center", gap:12, fontFamily:"'Barlow Condensed'" }}>
        <span style={{ fontSize:24 }}>📥</span>
        <div style={{ textAlign:"left" }}>
          <div style={{ fontWeight:800, fontSize:16, color:"#4caf70", letterSpacing:0.5 }}>DOWNLOAD SPREADSHEET</div>
          <div style={{ fontSize:9, color:"#4caf70", opacity:0.7, marginTop:1 }}>
            Saves as .csv — opens in Excel, Google Sheets, Numbers
          </div>
        </div>
      </button>

      {/* Scoreboard */}
      <div style={{ display:"flex", gap:10, marginBottom:12 }}>
        <div style={{ flex:1, background:"#0d2d1a", borderRadius:12, padding:12, textAlign:"center", border:"1px solid #2d7a3a" }}>
          <div style={{ fontSize:8, color:"#4caf70", letterSpacing:1 }}>{teamName}</div>
          <div style={{ fontSize:44, fontWeight:800, color:"#4caf70", lineHeight:1 }}>{ourScore}</div>
        </div>
        <div style={{ display:"flex", alignItems:"center", color:"#334", fontWeight:800, fontSize:16 }}>VS</div>
        <div style={{ flex:1, background:"#1a0d0d", borderRadius:12, padding:12, textAlign:"center", border:"1px solid #c0392b" }}>
          <div style={{ fontSize:8, color:"#e06c60", letterSpacing:1 }}>{oppName}</div>
          <div style={{ fontSize:44, fontWeight:800, color:"#e06c60", lineHeight:1 }}>{theirScore}</div>
        </div>
      </div>

      {/* Conversion cards */}
      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:7 }}>CONVERSION METRICS</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:7, marginBottom:12 }}>
        {[
          { label:"SHOOTING %", value:shootingPct, suffix:"%", sub:`${ourScore}/${totalAttempts} att`, note:"GS + GA", good: v => v >= 80, ok: v => v >= 60 },
          { label:"CP → GOAL",  value:cpConversion, suffix:"%", sub:`${cpDirectGoals}/${ourCPs} CPs`, note:"Direct only", good: v => v >= 50, ok: () => false },
          { label:"WON → GOAL", value:toConversion, suffix:"%", sub:`${wonPossGoals}/${wonPossCount} won`, note:"Int/Gain/Def Reb", good: v => v >= 50, ok: () => false },
        ].map(({ label, value, suffix, sub, note, good, ok }) => {
          const color = good(value) ? "#4caf70" : ok(value) ? "#e8c840" : "#e06c60";
          return (
            <div key={label} style={{ background:"linear-gradient(135deg,#1a3a5c,#0a2540)", borderRadius:12, padding:11, border:"1px solid #2a5a8c" }}>
              <div style={{ fontSize:7, color:"#7fb3e0", letterSpacing:0.5, marginBottom:3 }}>{label}</div>
              <div style={{ fontSize:32, fontWeight:800, color, lineHeight:1 }}>{value}<span style={{ fontSize:13 }}>{suffix}</span></div>
              <div style={{ fontSize:7, color:"#556", marginTop:3 }}>{sub}</div>
              <div style={{ marginTop:6, height:4, background:"#0a2540", borderRadius:3 }}>
                <div style={{ height:"100%", width:`${Math.min(value,100)}%`, background:color, borderRadius:3, transition:"width 0.4s" }} />
              </div>
              <div style={{ fontSize:6, color:"#334", marginTop:4 }}>{note}</div>
            </div>
          );
        })}
      </div>

      {/* CP + possession breakdown */}
      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:7 }}>POSSESSION BREAKDOWN</div>
      <div style={{ background:"#0a2540", borderRadius:10, padding:11, marginBottom:12, border:"1px solid #1a3a5c" }}>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8, textAlign:"center" }}>
          {[
            { label:"OUR CPs",    value:ourCPs,          color:"#7fb3e0" },
            { label:"THEIR CPs",  value:theirCPs,        color:"#556" },
            { label:"DIRECT ⚽",  value:cpDirectGoals,   color:"#4caf70" },
            { label:"LOST POSS",  value:lostPossessions, color:"#e06c60" },
          ].map(({ label, value, color }) => (
            <div key={label}>
              <div style={{ fontSize:22, fontWeight:800, color }}>{value}</div>
              <div style={{ fontSize:7, color:"#556", fontWeight:700 }}>{label}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop:10, borderTop:"1px solid #1a3a5c", paddingTop:8, display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8, textAlign:"center" }}>
          {[
            { label:"WON POSS",   value:wonPossCount,  color:"#a57fd0" },
            { label:"→ GOALS",    value:wonPossGoals,  color:"#4caf70" },
            { label:"CONV %",     value:`${toConversion}%`, color: toConversion >= 50 ? "#4caf70" : "#e06c60" },
          ].map(({ label, value, color }) => (
            <div key={label}>
              <div style={{ fontSize:22, fontWeight:800, color }}>{value}</div>
              <div style={{ fontSize:7, color:"#556", fontWeight:700 }}>{label}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop:6, fontSize:7, color:"#334" }}>Won possession = intercept, gain, or GK/GD rebound that directly led to a goal</div>
      </div>

      {/* Team totals */}
      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:7 }}>TEAM TOTALS</div>
      <div style={{ background:"#0a2540", borderRadius:10, padding:11, marginBottom:12, border:"1px solid #1a3a5c" }}>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:7 }}>
          {ACTIONS.map(action => (
            <div key={action.id} style={{ textAlign:"center" }}>
              <div style={{ fontSize:19, fontWeight:800, color: action.category === "positive" || action.category === "shooting" ? "#4caf70" : action.category === "defensive" ? "#a57fd0" : "#e06c60" }}>
                {action.id === "goal" ? ourScore : (teamTotals[action.id] || 0)}
              </div>
              <div style={{ fontSize:7, color:"#556", fontWeight:700 }}>{action.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Player stats */}
      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:7 }}>PLAYER STATS</div>
      {playerStats.filter(p => Object.values(p.stats).some(v => v > 0)).map(player => {
        const currentPos = Object.entries(positionMap).find(([,id]) => id === player.id)?.[0];
        const isShooting = isShootingPos(currentPos);
        const pGoals = player.stats.goal || 0;
        const pAttempts = pGoals + (player.stats.goalAttempt || 0);
        const pShootPct = pAttempts > 0 ? Math.round((pGoals / pAttempts) * 100) : null;
        return (
          <div key={player.id} style={{ background:"#0a2540", borderRadius:10, padding:10, marginBottom:8, border:"1px solid #1a3a5c" }}>
            <div style={{ display:"flex", alignItems:"center", gap:7, marginBottom:7 }}>
              <div style={{ fontWeight:800, fontSize:13 }}>{player.name}</div>
              {currentPos && <div style={{ background:"#1a3a5c", borderRadius:4, padding:"2px 7px", fontSize:9, color:"#e8c840", fontWeight:700 }}>{currentPos}</div>}
              {isShooting && pShootPct !== null && (
                <div style={{ marginLeft:"auto", background: pShootPct >= 80 ? "#0d3a1a" : pShootPct >= 60 ? "#3a2e00" : "#2a0d0d", borderRadius:6, padding:"2px 7px", fontSize:10, fontWeight:800, color: pShootPct >= 80 ? "#4caf70" : pShootPct >= 60 ? "#e8c840" : "#e06c60" }}>
                  🎯 {pShootPct}%
                </div>
              )}
            </div>
            {isShooting && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:5, marginBottom:7, background:"#0d2540", borderRadius:7, padding:7 }}>
                {[
                  { label:"GOALS",    value:pGoals,                       color:"#4caf70" },
                  { label:"ATTEMPTS", value:player.stats.goalAttempt || 0, color:"#7fb3e0" },
                  { label:"SHOOT %",  value: pShootPct !== null ? `${pShootPct}%` : "—", color: pShootPct >= 80 ? "#4caf70" : pShootPct >= 60 ? "#e8c840" : "#e06c60" },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ textAlign:"center" }}>
                    <div style={{ fontSize:16, fontWeight:800, color }}>{value}</div>
                    <div style={{ fontSize:6, color:"#556", fontWeight:700 }}>{label}</div>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:3 }}>
              {ACTIONS.filter(a => !a.shootingOnly).map(action => (
                <div key={action.id} style={{ textAlign:"center" }}>
                  <div style={{ fontSize:15, fontWeight:800 }}>{player.stats[action.id] || 0}</div>
                  <div style={{ fontSize:6, color:"#556" }}>{action.label}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {playerStats.every(p => Object.values(p.stats).every(v => v === 0)) && (
        <div style={{ color:"#334", textAlign:"center", padding:18, fontSize:10 }}>No stats logged yet.</div>
      )}

      {/* Recent log */}
      <div style={{ fontSize:8, color:"#7fb3e0", fontWeight:700, letterSpacing:2, marginBottom:7, marginTop:8 }}>RECENT LOG</div>
      {log.slice(0, 20).map((entry, i) => (
        <div key={entry.ts} style={{ display:"flex", gap:7, alignItems:"center", padding:"5px 0", borderBottom:"1px solid #1a2a3a", fontSize:9 }}>
          <span style={{ color:"#334", minWidth:16 }}>{i+1}.</span>
          <span style={{ background:"#1a3a5c", borderRadius:3, padding:"1px 5px", fontWeight:700, fontSize:8, color:"#e8c840" }}>{entry.quarter}</span>
          <span style={{ color:"#7fb3e0", fontWeight:700 }}>{entry.position}</span>
          <span style={{ color:"#aaa" }}>{entry.playerName || "—"}</span>
          <span style={{ marginLeft:"auto", fontWeight:700 }}>
            {entry.action === "lostPoss" ? "LOST POSS" : entry.action === "oppGoal" ? "THEY SCORED" : ACTIONS.find(a => a.id === entry.action)?.label || entry.action}
          </span>
        </div>
      ))}
      {!log.length && <div style={{ color:"#334", fontSize:10 }}>No actions logged yet.</div>}
    </div>
  )}

  {/* Bottom nav */}
  <div style={{ position:"fixed", bottom:0, left:"50%", transform:"translateX(-50%)", width:"100%", maxWidth:480, background:"#0a2540", borderTop:"1px solid #1a3a5c", display:"flex", padding:"7px 0" }}>
    {[["gamepad","🏐","GAME PAD"],["lineup","📋","LINE-UP"],["stats","📊","STATS"]].map(([id, icon, label]) => (
      <button key={id} onClick={() => setTab(id)} style={{ flex:1, background:"none", border:"none", cursor:"pointer", color: tab === id ? "#e8c840" : "#334", padding:"3px 0" }}>
        <div style={{ fontSize:19 }}>{icon}</div>
        <div style={{ fontSize:7, fontWeight:700, letterSpacing:1 }}>{label}</div>
      </button>
    ))}
  </div>
</div>


);
}

function PositionCard({ pos, player, onSub }) {
const PL = { GS:"Goal Shooter", GA:"Goal Attack", WA:"Wing Attack", C:"Centre", WD:"Wing Defence", GD:"Goal Defence", GK:"Goal Keeper" };
return (
<div style={{ background: player ? "#1a3a5c" : "#0d1b2a", border:`2px solid ${player ? "#2a5a8c" : "#1a2a3a"}`, borderRadius:10, padding:"8px 10px" }}>
<div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
<div>
<div style={{ fontWeight:800, fontSize:16, color:"#e8c840" }}>{pos}</div>
<div style={{ fontSize:7, color:"#556" }}>{PL[pos]}</div>
</div>
<button onClick={onSub} style={{ background:"#0a2540", border:"1px solid #2a5a8c", borderRadius:5, color:"#7fb3e0", fontSize:8, fontWeight:700, padding:"2px 6px", cursor:"pointer" }}>SUB</button>
</div>
<div style={{ marginTop:3, fontWeight:700, fontSize:11, color: player ? "#fff" : "#223" }}>
{player ? player.name : "— empty —"}
</div>
</div>
);
}