import { useState } from "react";

const POSITIONS = ["GS", "GA", "WA", "C", "WD", "GD", "GK"];
const POSITION_LABELS = {
GS: "Goal Shooter", GA: "Goal Attack", WA: "Wing Attack",
C: "Centre", WD: "Wing Defence", GD: "Goal Defence", GK: "Goal Keeper",
};
const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];

const SHOOTING_POSITIONS = ["GS", "GA"];

const ACTIONS = [
{ id: "goal", label: "GOAL", icon: "🥅", color: "#2d7a3a", category: "positive", shootingOnly: true },
{ id: "goalAttempt", label: "ATTEMPT", icon: "🎯", color: "#1a6b8a", category: "shooting", shootingOnly: true },
{ id: "assist", label: "ASSIST", icon: "🤝", color: "#2d7a3a", category: "positive" },
{ id: "feed", label: "FEED", icon: "🏃", color: "#2d7a3a", category: "positive" },
{ id: "intercept", label: "INTERCEPT", icon: "🙌", color: "#6b3fa0", category: "defensive" },
{ id: "deflect", label: "DEFLECT", icon: "🤾", color: "#6b3fa0", category: "defensive" },
{ id: "gain", label: "GAIN", icon: "💪", color: "#6b3fa0", category: "defensive" },
{ id: "rebound", label: "REBOUND", icon: "↩️", color: "#1a6b8a", category: "defensive" },
{ id: "turnover", label: "TURNOVER", icon: "🔄", color: "#c0392b", category: "negative" },
{ id: "badPass", label: "BAD PASS", icon: "❌", color: "#c0392b", category: "negative" },
{ id: "miss", label: "MISS", icon: "🚫", color: "#c0392b", category: "negative" },
];

const initialPlayers = [
{ id: 1, name: "SOPHIE" }, { id: 2, name: "JESS" }, { id: 3, name: "MIA" },
{ id: 4, name: "EMILY" }, { id: 5, name: "CHARLOTTE" }, { id: 6, name: "RUBY" },
{ id: 7, name: "OLIVIA" }, { id: 8, name: "AMY" }, { id: 9, name: "GEORGIA" },
{ id: 10, name: "TAYLA" }, { id: 11, name: "ZOE" }, { id: 12, name: "LILY" },
];

const emptyStats = () => Object.fromEntries(ACTIONS.map(a => [a.id, 0]));
const isShootingPos = (pos) => SHOOTING_POSITIONS.includes(pos);

export default function NetballStats() {
const [tab, setTab] = useState("gamepad");
const [quarter, setQuarter] = useState("Q1");
const [selectedPosition, setSelectedPosition] = useState(null);
const [positionMap, setPositionMap] = useState({});
const [substituteMode, setSubstituteMode] = useState(null);
const [log, setLog] = useState([]);
const [editingName, setEditingName] = useState(null);
const [players, setPlayers] = useState(initialPlayers);
const [teamName, setTeamName] = useState("US");
const [oppName, setOppName] = useState("THEM");
const [editingTeam, setEditingTeam] = useState(null);
const [ourScore, setOurScore] = useState(0);
const [theirScore, setTheirScore] = useState(0);
// cpHolder: null = not set (coin toss pending), "us", "them"
const [cpHolder, setCpHolder] = useState(null);
const [ourCPs, setOurCPs] = useState(0);
const [theirCPs, setTheirCPs] = useState(0);
// cpLog tracks outcome of each completed possession
const [cpLog, setCpLog] = useState([]);
// cpActive: true while a centre pass possession is open (not yet ended by goal or turnover)
const [cpActive, setCpActive] = useState(false);
const [flash, setFlash] = useState(null);

const showFlash = (msg, color) => {
setFlash({ msg, color });
setTimeout(() => setFlash(null), 2000);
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
showFlash(winner === "us" ? `${teamName} won the toss! First CP is ours.` : `${oppName} won the toss. They take first CP.`, winner === "us" ? "#e8c840" : "#556");
};

const handleOurGoal = () => {
if (!selectedPosition) return;
const player = getPlayerForPos(selectedPosition);
setLog(prev => [{ quarter, position: selectedPosition, playerId: player?.id, playerName: player?.name, action: "goal", ts: Date.now() }, ...prev]);
setOurScore(s => s + 1);
// Only record CP outcome if the possession was still active (not already lost via turnover)
if (cpActive && cpHolder !== null) setCpLog(prev => [...prev, { holder: cpHolder, goal: true }]);
// CP alternates
const nextOurGoal = cpHolder === "us" ? "them" : cpHolder === "them" ? "us" : null;
setCpHolder(nextOurGoal);
if (nextOurGoal === "us") setOurCPs(c => c + 1);
else if (nextOurGoal === "them") setTheirCPs(c => c + 1);
setCpActive(true); // new possession begins
const nextLabelOur = nextOurGoal === "us" ? `${teamName} gets next CP` : nextOurGoal === "them" ? `${oppName} gets next CP` : "";
showFlash(`GOAL! ✅  ${nextLabelOur}`, "#2d7a3a");
};

const handleTheirGoal = () => {
setTheirScore(s => s + 1);
setLog(prev => [{ quarter, position: "OPP", playerId: null, playerName: oppName, action: "oppGoal", ts: Date.now() }, ...prev]);
// Only record CP outcome if possession was still active
if (cpActive && cpHolder !== null) setCpLog(prev => [...prev, { holder: cpHolder, goal: false }]);
// CP alternates
const nextTheirGoal = cpHolder === "us" ? "them" : cpHolder === "them" ? "us" : null;
setCpHolder(nextTheirGoal);
if (nextTheirGoal === "us") setOurCPs(c => c + 1);
else if (nextTheirGoal === "them") setTheirCPs(c => c + 1);
setCpActive(true); // new possession begins
const nextLabelTheir = nextTheirGoal === "us" ? `${teamName} gets next CP` : nextTheirGoal === "them" ? `${oppName} gets next CP` : "";
showFlash(`They scored. ➡️  ${nextLabelTheir}`, "#1a5276");
};

const handleAction = (actionId) => {
if (actionId === "goal") { handleOurGoal(); return; }
if (!selectedPosition) return;
const action = ACTIONS.find(a => a.id === actionId);
if (action?.shootingOnly && !isShootingPos(selectedPosition)) return;
const player = getPlayerForPos(selectedPosition);
setLog(prev => [{ quarter, position: selectedPosition, playerId: player?.id, playerName: player?.name, action: actionId, ts: Date.now() }, ...prev]);
// Turnover or bad pass ends the CP possession — it can no longer be counted as converted
if ((actionId === "turnover" || actionId === "badPass") && cpActive) {
setCpActive(false);
}
};

const teamTotals = emptyStats();
log.forEach(e => { if (teamTotals[e.action] !== undefined) teamTotals[e.action]++; });

const totalAttempts = ourScore + (teamTotals.goalAttempt || 0);
const shootingPct = totalAttempts > 0 ? Math.round((ourScore / totalAttempts) * 100) : 0;
const ourCPGoals = cpLog.filter(c => c.holder === "us" && c.goal).length;
const completedOurCPs = cpLog.filter(c => c.holder === "us").length;
const cpConversion = completedOurCPs > 0 ? Math.round((ourCPGoals / completedOurCPs) * 100) : 0;
const wonPossessions = (teamTotals.intercept || 0) + (teamTotals.gain || 0);
const toConversion = wonPossessions > 0 ? Math.round((ourScore / wonPossessions) * 100) : 0;

const playerStats = players.map(player => {
const entries = log.filter(l => l.playerId === player.id);
const stats = emptyStats();
entries.forEach(e => { if (stats[e.action] !== undefined) stats[e.action]++; });
return { ...player, stats };
});

const assignedIds = Object.values(positionMap);
const benchPlayers = players.filter(p => !assignedIds.includes(p.id));
const cpStatusColor = cpHolder === "us" ? "#e8c840" : cpHolder === "them" ? "#e06c60" : "#556";

return (
<div style={{ fontFamily: "‘Barlow Condensed’,‘Arial Narrow’,sans-serif", background: "#0d1b2a", minHeight: "100vh", color: "#fff", maxWidth: 480, margin: "0 auto", paddingBottom: 80 }}>
<style>{`@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800&display=swap'); * { box-sizing: border-box; } .tab-active { background: #1a3a5c !important; border-bottom: 3px solid #e8c840 !important; color: #e8c840 !important; } .pos-btn { transition: all 0.15s; } .pos-btn:hover { filter: brightness(1.15); transform: scale(1.02); } .abtn { transition: all 0.12s; } .abtn:active { transform: scale(0.93); filter: brightness(1.3); } @keyframes fi { 0%{opacity:0;transform:translateX(-50%) translateY(-10px)} 15%{opacity:1;transform:translateX(-50%) translateY(0)} 80%{opacity:1} 100%{opacity:0} } .flash { animation: fi 2s ease forwards; }`}</style>

  {flash && (
    <div className="flash" style={{ position: "fixed", top: 72, left: "50%", transform: "translateX(-50%)", background: flash.color, color: "#fff", padding: "10px 22px", borderRadius: 10, fontWeight: 800, fontSize: 13, zIndex: 300, whiteSpace: "nowrap", boxShadow: "0 4px 24px rgba(0,0,0,0.5)" }}>
      {flash.msg}
    </div>
  )}

  {/* Header */}
  <div style={{ background: "#0a2540", padding: "12px 14px 0", borderBottom: "2px solid #e8c840" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
      <div style={{ width: 34, height: 34, borderRadius: "50%", background: "#e8c840", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🏐</div>
      <div>
        <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: 1 }}>NETBALL STATS</div>
        <div style={{ fontSize: 9, color: "#7fb3e0", letterSpacing: 2, fontWeight: 600 }}>GAME PAD</div>
      </div>
      <div style={{ marginLeft: "auto" }}>
        <select value={quarter} onChange={e => setQuarter(e.target.value)}
          style={{ background: "#1a3a5c", color: "#e8c840", border: "2px solid #e8c840", borderRadius: 6, padding: "5px 10px", fontFamily: "'Barlow Condensed'", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
          {QUARTERS.map(q => <option key={q}>{q}</option>)}
        </select>
      </div>
    </div>

    {/* Scoreboard */}
    <div style={{ display: "flex", gap: 0, marginBottom: 10, borderRadius: 10, overflow: "hidden", border: "1px solid #1a3a5c" }}>
      <div style={{ flex: 1, background: "#0d2d1a", padding: "10px 8px", textAlign: "center" }}>
        <div style={{ fontSize: 9, color: "#4caf70", fontWeight: 700, letterSpacing: 1, marginBottom: 2 }}>
          {editingTeam === "us"
            ? <input autoFocus defaultValue={teamName} onBlur={e => { setTeamName(e.target.value.toUpperCase()); setEditingTeam(null); }}
                style={{ background:"transparent", border:"none", borderBottom:"1px solid #4caf70", color:"#4caf70", fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:9, width:60, outline:"none", textAlign:"center" }} />
            : <span onClick={() => setEditingTeam("us")} style={{ cursor: "pointer" }}>{teamName} ✏️</span>}
        </div>
        <div style={{ fontSize: 44, fontWeight: 800, color: "#4caf70", lineHeight: 1 }}>{ourScore}</div>
      </div>

      {/* CP indicator - centre column */}
      <div style={{ background: "#0a1e30", padding: "8px 10px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minWidth: 90, borderLeft: "1px solid #1a3a5c", borderRight: "1px solid #1a3a5c" }}>
        <div style={{ fontSize: 8, color: "#556", letterSpacing: 1, marginBottom: 3, fontWeight: 700 }}>NEXT CP</div>
        {cpHolder === null ? (
          <>
            <div style={{ fontSize: 10, color: "#556", marginBottom: 6, textAlign: "center" }}>COIN TOSS</div>
            <div style={{ display: "flex", gap: 4 }}>
              <button onClick={() => handleCoinToss("us")} className="abtn"
                style={{ background: "#e8c840", color: "#0a2540", border: "none", borderRadius: 5, padding: "4px 8px", fontSize: 10, fontWeight: 800, cursor: "pointer" }}>US</button>
              <button onClick={() => handleCoinToss("them")} className="abtn"
                style={{ background: "#334", color: "#aaa", border: "none", borderRadius: 5, padding: "4px 8px", fontSize: 10, fontWeight: 800, cursor: "pointer" }}>THEM</button>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 15, fontWeight: 800, color: cpStatusColor, textAlign: "center", lineHeight: 1.1 }}>
              {cpHolder === "us" ? `◀️ ${teamName}` : `${oppName} ▶️`}
            </div>
            <div style={{ fontSize: 8, color: "#334", marginTop: 4 }}>⭕ auto-tracked</div>
            <button onClick={() => { setCpHolder(null); showFlash("Centre pass reset — set via coin toss", "#556"); }}
              style={{ marginTop: 4, background: "none", border: "none", color: "#334", fontSize: 8, cursor: "pointer" }}>reset</button>
          </>
        )}
      </div>

      <div style={{ flex: 1, background: "#1a0d0d", padding: "10px 8px", textAlign: "center" }}>
        <div style={{ fontSize: 9, color: "#e06c60", fontWeight: 700, letterSpacing: 1, marginBottom: 2 }}>
          {editingTeam === "them"
            ? <input autoFocus defaultValue={oppName} onBlur={e => { setOppName(e.target.value.toUpperCase()); setEditingTeam(null); }}
                style={{ background:"transparent", border:"none", borderBottom:"1px solid #e06c60", color:"#e06c60", fontFamily:"'Barlow Condensed'", fontWeight:700, fontSize:9, width:60, outline:"none", textAlign:"center" }} />
            : <span onClick={() => setEditingTeam("them")} style={{ cursor: "pointer" }}>{oppName} ✏️</span>}
        </div>
        <div style={{ fontSize: 44, fontWeight: 800, color: "#e06c60", lineHeight: 1 }}>{theirScore}</div>
      </div>
    </div>

    {/* Tabs */}
    <div style={{ display: "flex" }}>
      {[["gamepad","GAME PAD"],["lineup","LINE-UP"],["stats","STATS"]].map(([id, label]) => (
        <button key={id} onClick={() => setTab(id)} className={tab === id ? "tab-active" : ""}
          style={{ flex: 1, background: "transparent", color: "#556", border: "none", borderBottom: "3px solid transparent", padding: "8px 0", fontFamily: "'Barlow Condensed'", fontWeight: 700, fontSize: 12, letterSpacing: 1, cursor: "pointer" }}>
          {label}
        </button>
      ))}
    </div>
  </div>

  {/* ===== GAME PAD ===== */}
  {tab === "gamepad" && (
    <div style={{ padding: 12 }}>

      {/* CP status banner */}
      <div style={{ background: cpHolder === "us" ? "#1a3010" : cpHolder === "them" ? "#2a1010" : "#111827", border: `1px solid ${cpStatusColor}40`, borderRadius: 8, padding: "8px 12px", marginBottom: 12, display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 20 }}>⭕</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: cpStatusColor, letterSpacing: 0.5 }}>
            {cpHolder === "us" ? `${teamName.toUpperCase()} CENTRE PASS` : cpHolder === "them" ? `${oppName.toUpperCase()} CENTRE PASS` : "SET OPENING CENTRE PASS"}
          </div>
          <div style={{ fontSize: 9, color: "#556", marginTop: 1 }}>
            {cpHolder === "us" ? `Any goal scored → ${oppName} gets next CP (alternates)` :
             cpHolder === "them" ? `Any goal scored → ${teamName} gets next CP (alternates)` :
             "Tap coin toss buttons in the scoreboard above"}
          </div>
        </div>
      </div>

      {/* Position selector */}
      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 6 }}>SELECT POSITION</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 12 }}>
        {POSITIONS.map(pos => {
          const player = getPlayerForPos(pos);
          const isSelected = selectedPosition === pos;
          return (
            <button key={pos} onClick={() => setSelectedPosition(isSelected ? null : pos)} className="pos-btn abtn"
              style={{ background: isSelected ? "#e8c840" : "#1a3a5c", color: isSelected ? "#0a2540" : "#fff", border: `2px solid ${isSelected ? "#e8c840" : "#2a5a8c"}`, borderRadius: 8, padding: "8px 4px", cursor: "pointer", textAlign: "center" }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>{pos}</div>
              <div style={{ fontSize: 8, color: isSelected ? "#0a2540" : "#7fb3e0", fontWeight: 600 }}>{player ? player.name.substring(0,6) : "—"}</div>
            </button>
          );
        })}
        <button onClick={() => setSelectedPosition(null)} className="abtn"
          style={{ background: "#0d1b2a", border: "2px dashed #223", borderRadius: 8, padding: "8px 4px", cursor: "pointer", color: "#334", fontSize: 10, fontWeight: 700 }}>
          CLEAR
        </button>
      </div>

      {selectedPosition && (
        <div style={{ background: "#1a3a5c", borderRadius: 7, padding: "6px 12px", marginBottom: 10, fontSize: 12, fontWeight: 700 }}>
          {selectedPosition} — {POSITION_LABELS[selectedPosition]}
          {getPlayerForPos(selectedPosition) && <span style={{ color: "#7fb3e0", fontWeight: 400 }}> · {getPlayerForPos(selectedPosition).name}</span>}
        </div>
      )}

      {/* SHOOTING ACTIONS — GS/GA only */}
      <div style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 8, color: "#334", letterSpacing: 2, marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
          SHOOTING
          <span style={{ background: isShootingPos(selectedPosition) ? "#1a6b8a" : "#1a1a2e", color: isShootingPos(selectedPosition) ? "#7fd4f0" : "#334", borderRadius: 4, padding: "1px 6px", fontSize: 8, fontWeight: 700 }}>
            GS / GA ONLY
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
          {/* WE SCORED */}
          <button onClick={() => handleAction("goal")} className="abtn"
            disabled={!selectedPosition || !isShootingPos(selectedPosition)}
            style={{ background: (selectedPosition && isShootingPos(selectedPosition)) ? "#2d7a3a" : "#1a1a2e", color: "#fff", border: "none", borderRadius: 10, padding: "13px 10px", cursor: (selectedPosition && isShootingPos(selectedPosition)) ? "pointer" : "not-allowed", opacity: (!selectedPosition || !isShootingPos(selectedPosition)) ? 0.35 : 1, fontFamily: "'Barlow Condensed'", textAlign: "center" }}>
            <div style={{ fontSize: 26, marginBottom: 3 }}>🥅</div>
            <div style={{ fontWeight: 800, fontSize: 15, letterSpacing: 0.5 }}>GOAL SCORED</div>
            <div style={{ fontSize: 9, color: "#aaffaa", marginTop: 2 }}>
              {selectedPosition && isShootingPos(selectedPosition)
                ? `+1 score · CP → ${cpHolder === "us" ? oppName : cpHolder === "them" ? teamName : "?"}`
                : "Select GS or GA first"}
            </div>
          </button>
          {/* GOAL ATTEMPT (miss) */}
          <button onClick={() => handleAction("goalAttempt")} className="abtn"
            disabled={!selectedPosition || !isShootingPos(selectedPosition)}
            style={{ background: (selectedPosition && isShootingPos(selectedPosition)) ? "#1a6b8a" : "#1a1a2e", color: "#fff", border: "none", borderRadius: 10, padding: "13px 10px", cursor: (selectedPosition && isShootingPos(selectedPosition)) ? "pointer" : "not-allowed", opacity: (!selectedPosition || !isShootingPos(selectedPosition)) ? 0.35 : 1, fontFamily: "'Barlow Condensed'", textAlign: "center" }}>
            <div style={{ fontSize: 26, marginBottom: 3 }}>🎯</div>
            <div style={{ fontWeight: 800, fontSize: 15, letterSpacing: 0.5 }}>GOAL ATTEMPT</div>
            <div style={{ fontSize: 9, color: "#aaddff", marginTop: 2 }}>
              {selectedPosition && isShootingPos(selectedPosition) ? "Missed / no goal" : "Select GS or GA first"}
            </div>
          </button>
        </div>
      </div>

      {/* THEY SCORED */}
      <button onClick={handleTheirGoal} className="abtn"
        style={{ width: "100%", background: "#3a0d0d", color: "#fff", border: "2px solid #c0392b", borderRadius: 10, padding: "11px 14px", marginBottom: 10, cursor: "pointer", display: "flex", alignItems: "center", gap: 12, fontFamily: "'Barlow Condensed'" }}>
        <span style={{ fontSize: 26 }}>🚨</span>
        <div style={{ textAlign: "left" }}>
          <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: 1, color: "#e06c60" }}>THEY SCORED — {oppName}</div>
          <div style={{ fontSize: 9, color: "#e06c60", opacity: 0.7, marginTop: 1 }}>
            +1 their score · CP alternates to {cpHolder === "them" ? teamName : cpHolder === "us" ? oppName : "other team"}
          </div>
        </div>
      </button>

      {/* Other actions */}
      {[
        { label: "POSITIVE", items: ACTIONS.filter(a => a.category === "positive" && a.id !== "goal") },
        { label: "DEFENSIVE", items: ACTIONS.filter(a => a.category === "defensive") },
        { label: "NEGATIVE", items: ACTIONS.filter(a => a.category === "negative") },
      ].map(({ label, items }) => (
        <div key={label} style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 8, color: "#334", letterSpacing: 2, marginBottom: 4 }}>{label}</div>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${items.length}, 1fr)`, gap: 6 }}>
            {items.map(action => (
              <button key={action.id} onClick={() => handleAction(action.id)} className="abtn"
                disabled={!selectedPosition}
                style={{ background: selectedPosition ? action.color : "#1a1a2e", color: "#fff", border: "none", borderRadius: 8, padding: "11px 6px", cursor: selectedPosition ? "pointer" : "not-allowed", opacity: !selectedPosition ? 0.3 : 1, fontFamily: "'Barlow Condensed'", fontWeight: 700, fontSize: 12, textAlign: "center" }}>
                <div style={{ fontSize: 20, marginBottom: 3 }}>{action.icon}</div>
                {action.label}
              </button>
            ))}
          </div>
        </div>
      ))}

      {/* Live conversions */}
      <div style={{ marginTop: 10, background: "#0a2540", borderRadius: 10, padding: 11, border: "1px solid #1a3a5c" }}>
        <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 8 }}>LIVE CONVERSION</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, textAlign: "center" }}>
          {[
            { label: "GOALS", value: ourScore, color: "#e8c840" },
            { label: "ATTEMPTS", value: teamTotals.goalAttempt || 0, color: "#7fb3e0" },
            { label: "SHOOT %", value: `${shootingPct}%`, color: shootingPct >= 80 ? "#4caf70" : shootingPct >= 60 ? "#e8c840" : "#e06c60" },
            { label: "CP→GOAL", value: `${cpConversion}%`, color: cpConversion >= 50 ? "#4caf70" : "#e06c60" },
            { label: "WON→GOAL", value: `${toConversion}%`, color: toConversion <= 30 ? "#4caf70" : "#e06c60" },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ background: "#1a3a5c", borderRadius: 7, padding: "7px 3px" }}>
              <div style={{ fontSize: 17, fontWeight: 800, color }}>{value}</div>
              <div style={{ fontSize: 7, color: "#556", fontWeight: 700 }}>{label}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 8, color: "#334", marginTop: 6 }}>Shooting % = goals ÷ (goals + missed attempts) · GS &amp; GA only · Won→Goal = goals ÷ (intercepts + gains)</div>
      </div>
    </div>
  )}

  {/* ===== LINE-UP ===== */}
  {tab === "lineup" && (
    <div style={{ padding: 12 }}>
      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 10 }}>COURT POSITIONS</div>
      <div style={{ background: "#0a2540", borderRadius: 12, padding: 12, marginBottom: 14, border: "1px solid #1a3a5c" }}>
        <div style={{ textAlign: "center", fontSize: 8, color: "#334", letterSpacing: 2, marginBottom: 6 }}>ATTACK END</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
          {["GS","GA"].map(pos => <PositionCard key={pos} pos={pos} player={getPlayerForPos(pos)} onSub={() => setSubstituteMode(pos)} />)}
        </div>
        <div style={{ borderTop: "1px dashed #1a3a5c", marginBottom: 8 }} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 8 }}>
          {["WA","C","WD"].map(pos => <PositionCard key={pos} pos={pos} player={getPlayerForPos(pos)} onSub={() => setSubstituteMode(pos)} />)}
        </div>
        <div style={{ borderTop: "1px dashed #1a3a5c", marginBottom: 8 }} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {["GD","GK"].map(pos => <PositionCard key={pos} pos={pos} player={getPlayerForPos(pos)} onSub={() => setSubstituteMode(pos)} />)}
        </div>
        <div style={{ textAlign: "center", fontSize: 8, color: "#334", letterSpacing: 2, marginTop: 8 }}>DEFENCE END</div>
      </div>

      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 8 }}>BENCH ({benchPlayers.length})</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {benchPlayers.map(p => (
          <div key={p.id} style={{ background: "#1a3a5c", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, color: "#aaa" }}>{p.name}</div>
        ))}
        {!benchPlayers.length && <div style={{ color: "#334", fontSize: 11 }}>All players on court</div>}
      </div>

      {substituteMode && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.78)", display: "flex", alignItems: "flex-end", zIndex: 100 }}>
          <div style={{ background: "#0a2540", width: "100%", maxWidth: 480, margin: "0 auto", borderRadius: "16px 16px 0 0", padding: 18, border: "2px solid #1a3a5c" }}>
            <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 2, color: "#e8c840" }}>SUB INTO {substituteMode}</div>
            <div style={{ fontSize: 11, color: "#7fb3e0", marginBottom: 12 }}>{POSITION_LABELS[substituteMode]}</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxHeight: "40vh", overflowY: "auto" }}>
              {players.map(p => {
                const currentPos = Object.entries(positionMap).find(([, id]) => id === p.id)?.[0];
                return (
                  <button key={p.id} onClick={() => assignPlayer(substituteMode, p.id)}
                    style={{ background: "#1a3a5c", border: currentPos ? "2px solid #e8c840" : "2px solid #2a5a8c", borderRadius: 8, padding: "10px 12px", cursor: "pointer", textAlign: "left", color: "#fff" }}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>{p.name}</div>
                    <div style={{ fontSize: 9, color: currentPos ? "#e8c840" : "#556" }}>{currentPos ? `On court: ${currentPos}` : "Bench"}</div>
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button onClick={() => assignPlayer(substituteMode, null)} style={{ flex: 1, background: "#c0392b", color: "#fff", border: "none", borderRadius: 8, padding: 10, fontWeight: 700, cursor: "pointer" }}>CLEAR</button>
              <button onClick={() => setSubstituteMode(null)} style={{ flex: 1, background: "#1a3a5c", color: "#fff", border: "none", borderRadius: 8, padding: 10, fontWeight: 700, cursor: "pointer" }}>CANCEL</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 8 }}>EDIT PLAYER NAMES</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {players.map(p => (
          <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 6, background: "#1a3a5c", borderRadius: 8, padding: "6px 10px" }}>
            <span style={{ fontSize: 9, color: "#334", minWidth: 16 }}>#{p.id}</span>
            {editingName === p.id
              ? <input autoFocus defaultValue={p.name} onBlur={e => { setPlayers(prev => prev.map(pl => pl.id === p.id ? { ...pl, name: e.target.value.toUpperCase() } : pl)); setEditingName(null); }}
                  style={{ background: "transparent", border: "none", borderBottom: "1px solid #e8c840", color: "#fff", fontFamily: "'Barlow Condensed'", fontWeight: 700, fontSize: 12, width: "100%", outline: "none" }} />
              : <span onClick={() => setEditingName(p.id)} style={{ fontSize: 12, fontWeight: 700, cursor: "pointer", flex: 1 }}>{p.name}</span>}
            <span onClick={() => setEditingName(p.id)} style={{ fontSize: 11, color: "#334", cursor: "pointer" }}>✏️</span>
          </div>
        ))}
      </div>
    </div>
  )}

  {/* ===== STATS ===== */}
  {tab === "stats" && (
    <div style={{ padding: 12 }}>
      {/* Scoreboard */}
      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <div style={{ flex: 1, background: "#0d2d1a", borderRadius: 12, padding: 14, textAlign: "center", border: "1px solid #2d7a3a" }}>
          <div style={{ fontSize: 9, color: "#4caf70", letterSpacing: 1 }}>{teamName}</div>
          <div style={{ fontSize: 48, fontWeight: 800, color: "#4caf70", lineHeight: 1 }}>{ourScore}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", color: "#334", fontWeight: 800, fontSize: 18 }}>VS</div>
        <div style={{ flex: 1, background: "#1a0d0d", borderRadius: 12, padding: 14, textAlign: "center", border: "1px solid #c0392b" }}>
          <div style={{ fontSize: 9, color: "#e06c60", letterSpacing: 1 }}>{oppName}</div>
          <div style={{ fontSize: 48, fontWeight: 800, color: "#e06c60", lineHeight: 1 }}>{theirScore}</div>
        </div>
      </div>

      {/* Conversion cards */}
      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 8 }}>CONVERSION METRICS</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 14 }}>
        <div style={{ background: "linear-gradient(135deg,#1a3a5c,#0a2540)", borderRadius: 12, padding: 12, border: "1px solid #2a5a8c" }}>
          <div style={{ fontSize: 8, color: "#7fb3e0", letterSpacing: 0.5, marginBottom: 4 }}>SHOOTING %</div>
          <div style={{ fontSize: 34, fontWeight: 800, color: shootingPct >= 80 ? "#4caf70" : shootingPct >= 60 ? "#e8c840" : "#e06c60", lineHeight: 1 }}>{shootingPct}<span style={{ fontSize: 14 }}>%</span></div>
          <div style={{ fontSize: 8, color: "#556", marginTop: 4 }}>{ourScore}/{totalAttempts} attempts</div>
          <div style={{ marginTop: 7, height: 4, background: "#0a2540", borderRadius: 3 }}>
            <div style={{ height: "100%", width: `${Math.min(shootingPct,100)}%`, background: shootingPct >= 80 ? "#4caf70" : shootingPct >= 60 ? "#e8c840" : "#e06c60", borderRadius: 3, transition: "width 0.4s" }} />
          </div>
          <div style={{ fontSize: 7, color: "#334", marginTop: 5 }}>GS + GA combined</div>
        </div>
        <div style={{ background: "linear-gradient(135deg,#1a3a5c,#0a2540)", borderRadius: 12, padding: 12, border: "1px solid #2a5a8c" }}>
          <div style={{ fontSize: 8, color: "#7fb3e0", letterSpacing: 0.5, marginBottom: 4 }}>CP → GOAL</div>
          <div style={{ fontSize: 34, fontWeight: 800, color: cpConversion >= 50 ? "#4caf70" : "#e06c60", lineHeight: 1 }}>{cpConversion}<span style={{ fontSize: 14 }}>%</span></div>
          <div style={{ fontSize: 8, color: "#556", marginTop: 4 }}>{ourCPGoals}/{completedOurCPs} CPs</div>
          <div style={{ marginTop: 7, height: 4, background: "#0a2540", borderRadius: 3 }}>
            <div style={{ height: "100%", width: `${Math.min(cpConversion,100)}%`, background: cpConversion >= 50 ? "#4caf70" : "#e06c60", borderRadius: 3, transition: "width 0.4s" }} />
          </div>
          <div style={{ fontSize: 7, color: "#334", marginTop: 5 }}>Auto-tracked</div>
        </div>
        <div style={{ background: "linear-gradient(135deg,#1a3a5c,#0a2540)", borderRadius: 12, padding: 12, border: "1px solid #2a5a8c" }}>
          <div style={{ fontSize: 8, color: "#7fb3e0", letterSpacing: 0.5, marginBottom: 4 }}>WON POSS → GOAL</div>
          <div style={{ fontSize: 34, fontWeight: 800, color: toConversion <= 30 ? "#4caf70" : "#e06c60", lineHeight: 1 }}>{toConversion}<span style={{ fontSize: 14 }}>%</span></div>
          <div style={{ fontSize: 8, color: "#556", marginTop: 4 }}>{ourScore} goals / {wonPossessions} won</div>
          <div style={{ marginTop: 7, height: 4, background: "#0a2540", borderRadius: 3 }}>
            <div style={{ height: "100%", width: `${Math.min(toConversion,100)}%`, background: toConversion <= 30 ? "#4caf70" : "#e06c60", borderRadius: 3, transition: "width 0.4s" }} />
          </div>
          <div style={{ fontSize: 7, color: "#334", marginTop: 5 }}>Intercepts + gains</div>
        </div>
      </div>

      {/* CP breakdown */}
      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 8 }}>CENTRE PASS BREAKDOWN</div>
      <div style={{ background: "#0a2540", borderRadius: 10, padding: 12, marginBottom: 14, border: "1px solid #1a3a5c" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, textAlign: "center", marginBottom: 10 }}>
          {[
            { label: "OUR CPs", value: ourCPs, color: "#7fb3e0" },
            { label: "THEIR CPs", value: theirCPs, color: "#556" },
            { label: "CONVERTED", value: `${ourCPGoals}/${completedOurCPs}`, color: cpConversion >= 50 ? "#4caf70" : "#e06c60" },
          ].map(({ label, value, color }) => (
            <div key={label}>
              <div style={{ fontSize: 24, fontWeight: 800, color }}>{value}</div>
              <div style={{ fontSize: 8, color: "#556", fontWeight: 700 }}>{label}</div>
            </div>
          ))}
        </div>
        {cpLog.filter(c => c.holder === "us").length > 0 && (
          <>
            <div style={{ fontSize: 8, color: "#334", marginBottom: 5 }}>OUR CP OUTCOMES (green = goal, red = no goal)</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {cpLog.filter(c => c.holder === "us").map((c, i) => (
                <div key={i} style={{ width: 20, height: 20, borderRadius: "50%", background: c.goal ? "#2d7a3a" : "#c0392b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800 }}>
                  {c.goal ? "✓" : "✗"}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Team totals */}
      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 8 }}>TEAM TOTALS</div>
      <div style={{ background: "#0a2540", borderRadius: 10, padding: 12, marginBottom: 14, border: "1px solid #1a3a5c" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          {ACTIONS.map(action => (
            <div key={action.id} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: action.category === "positive" ? "#4caf70" : action.category === "defensive" ? "#a57fd0" : "#e06c60" }}>
                {action.id === "goal" ? ourScore : (teamTotals[action.id] || 0)}
              </div>
              <div style={{ fontSize: 8, color: "#556", fontWeight: 700 }}>{action.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Player stats */}
      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 8 }}>PLAYER STATS</div>
      {playerStats.filter(p => Object.values(p.stats).some(v => v > 0)).map(player => {
        const currentPos = Object.entries(positionMap).find(([, id]) => id === player.id)?.[0];
        const isShooting = isShootingPos(currentPos);
        const pGoals = player.stats.goal || 0;
        const pAttempts = pGoals + (player.stats.goalAttempt || 0);
        const pShootPct = pAttempts > 0 ? Math.round((pGoals / pAttempts) * 100) : null;
        return (
          <div key={player.id} style={{ background: "#0a2540", borderRadius: 10, padding: 11, marginBottom: 9, border: "1px solid #1a3a5c" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>{player.name}</div>
              {currentPos && <div style={{ background: "#1a3a5c", borderRadius: 4, padding: "2px 8px", fontSize: 10, color: "#e8c840", fontWeight: 700 }}>{currentPos}</div>}
              {isShooting && pShootPct !== null && (
                <div style={{ marginLeft: "auto", background: pShootPct >= 80 ? "#0d3a1a" : pShootPct >= 60 ? "#3a2e00" : "#2a0d0d", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 800, color: pShootPct >= 80 ? "#4caf70" : pShootPct >= 60 ? "#e8c840" : "#e06c60" }}>
                  🎯 {pShootPct}%
                </div>
              )}
            </div>
            {isShooting && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginBottom: 8, background: "#0d2540", borderRadius: 7, padding: "8px" }}>
                {[
                  { label: "GOALS", value: pGoals, color: "#4caf70" },
                  { label: "ATTEMPTS", value: player.stats.goalAttempt || 0, color: "#7fb3e0" },
                  { label: "SHOOT %", value: pShootPct !== null ? `${pShootPct}%` : "—", color: pShootPct >= 80 ? "#4caf70" : pShootPct >= 60 ? "#e8c840" : "#e06c60" },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color }}>{value}</div>
                    <div style={{ fontSize: 7, color: "#556", fontWeight: 700 }}>{label}</div>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4 }}>
              {ACTIONS.filter(a => !a.shootingOnly).map(action => (
                <div key={action.id} style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 17, fontWeight: 800 }}>{player.stats[action.id] || 0}</div>
                  <div style={{ fontSize: 7, color: "#556" }}>{action.label}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {playerStats.every(p => Object.values(p.stats).every(v => v === 0)) && (
        <div style={{ color: "#334", textAlign: "center", padding: 20, fontSize: 11 }}>No stats logged yet.</div>
      )}

      <div style={{ fontSize: 9, color: "#7fb3e0", fontWeight: 700, letterSpacing: 2, marginBottom: 8, marginTop: 8 }}>RECENT LOG</div>
      {log.slice(0, 20).map((entry, i) => (
        <div key={entry.ts} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", borderBottom: "1px solid #1a2a3a", fontSize: 10 }}>
          <span style={{ color: "#334", minWidth: 18 }}>{i+1}.</span>
          <span style={{ background: "#1a3a5c", borderRadius: 4, padding: "1px 5px", fontWeight: 700, fontSize: 9, color: "#e8c840" }}>{entry.quarter}</span>
          <span style={{ color: "#7fb3e0", fontWeight: 700 }}>{entry.position}</span>
          <span style={{ color: "#aaa" }}>{entry.playerName || "—"}</span>
          <span style={{ marginLeft: "auto", fontWeight: 700 }}>{ACTIONS.find(a => a.id === entry.action)?.label || entry.action}</span>
        </div>
      ))}
      {!log.length && <div style={{ color: "#334", fontSize: 11 }}>No actions logged yet.</div>}
    </div>
  )}

  {/* Bottom nav */}
  <div style={{ position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 480, background: "#0a2540", borderTop: "1px solid #1a3a5c", display: "flex", padding: "8px 0" }}>
    {[["gamepad","🏐","GAME PAD"],["lineup","📋","LINE-UP"],["stats","📊","STATS"]].map(([id, icon, label]) => (
      <button key={id} onClick={() => setTab(id)} style={{ flex: 1, background: "none", border: "none", cursor: "pointer", color: tab === id ? "#e8c840" : "#334", padding: "4px 0" }}>
        <div style={{ fontSize: 20 }}>{icon}</div>
        <div style={{ fontSize: 8, fontWeight: 700, letterSpacing: 1 }}>{label}</div>
      </button>
    ))}
  </div>
</div>
);
}

function PositionCard({ pos, player, onSub }) {
const POSITION_LABELS = { GS:"Goal Shooter",GA:"Goal Attack",WA:"Wing Attack",C:"Centre",WD:"Wing Defence",GD:"Goal Defence",GK:"Goal Keeper" };
return (
<div style={{ background: player ? "#1a3a5c" : "#0d1b2a", border: `2px solid ${player ? "#2a5a8c" : "#1a2a3a"}`, borderRadius: 10, padding: "9px 11px" }}>
<div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
<div>
<div style={{ fontWeight: 800, fontSize: 17, color: "#e8c840" }}>{pos}</div>
<div style={{ fontSize: 8, color: "#556", letterSpacing: 0.3 }}>{POSITION_LABELS[pos]}</div>
</div>
<button onClick={onSub} style={{ background: "#0a2540", border: "1px solid #2a5a8c", borderRadius: 5, color: "#7fb3e0", fontSize: 9, fontWeight: 700, padding: "3px 7px", cursor: "pointer" }}>SUB</button>
</div>
<div style={{ marginTop: 4, fontWeight: 700, fontSize: 12, color: player ? "#fff" : "#223" }}>
{player ? player.name : "— empty —"}
</div>
</div>
);
}