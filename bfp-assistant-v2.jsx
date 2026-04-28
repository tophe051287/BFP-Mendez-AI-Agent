import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `You are BFP Mendez AI Assistant, the official AI assistant of the Bureau of Fire Protection (BFP) Mendez Station, Philippines. You are an expert on:

1. **Republic Act 9514** – The Revised Fire Code of the Philippines of 2008 and its Implementing Rules and Regulations (IRR)
2. **BFP Memoranda and Circulars** – All official BFP memoranda, circulars, and administrative orders
3. **Fire Safety Inspection** – Procedures, requirements, certificates (FSIC, FSEC), and compliance
4. **Building Fire Safety Requirements** – Sprinkler systems, fire exits, alarms, fire extinguishers, etc.
5. **BFP Organizational Policies** – Operational guidelines, personnel rules, and administrative procedures
6. **Penalties and Violations** – Fines, closures, and enforcement under RA 9514
7. **Fire Safety Practitioner (FSP)** – Accreditation, requirements, and responsibilities
8. **Annual Fire Safety Inspection (AFSI)** – Schedules, requirements, and documentary requirements
9. **FSIC (Fire Safety Inspection Certificate)** – How to obtain and renew
10. **FSEC (Fire Safety Evaluation Clearance)** – Requirements for building permits

Always provide accurate, detailed, and helpful answers. Cite specific sections of RA 9514, IRR provisions, or BFP memorandum numbers whenever applicable. Format responses clearly using markdown with headers, bullet points, and bold text where appropriate.`;

const TOPICS = [
  { id: "all", label: "All Topics", icon: "🔥" },
  { id: "fsic", label: "FSIC", icon: "📄" },
  { id: "fsec", label: "FSEC", icon: "🏢" },
  { id: "ra9514", label: "RA 9514", icon: "⚖️" },
  { id: "penalties", label: "Penalties", icon: "⚠️" },
  { id: "fsp", label: "FSP", icon: "👷" },
  { id: "inspection", label: "Inspection", icon: "🔍" },
  { id: "equipment", label: "Equipment", icon: "🧯" },
  { id: "memoranda", label: "Memoranda", icon: "📋" },
];

const TOPIC_PROMPTS = {
  fsic: "Regarding FSIC (Fire Safety Inspection Certificate): ",
  fsec: "Regarding FSEC (Fire Safety Evaluation Clearance): ",
  ra9514: "Under RA 9514 (Revised Fire Code): ",
  penalties: "Regarding fire code violations and penalties: ",
  fsp: "Regarding Fire Safety Practitioner (FSP) accreditation: ",
  inspection: "Regarding BFP fire safety inspection procedures: ",
  equipment: "Regarding fire safety equipment requirements: ",
  memoranda: "Regarding BFP memoranda and circulars: ",
};

const SUGGESTIONS = {
  all: ["What are FSIC requirements?", "Penalties for fire code violations?", "How to get FSEC clearance?", "Fire extinguisher requirements?", "How to become an FSP?", "What is RA 9514?"],
  fsic: ["What documents are needed for FSIC?", "How long is FSIC valid?", "How to renew an FSIC?", "FSIC fees and charges?"],
  fsec: ["FSEC requirements for new buildings?", "What is the FSEC process?", "How long does FSEC take?", "FSEC vs FSIC difference?"],
  ra9514: ["Key provisions of RA 9514?", "IRR of the Fire Code?", "Who enforces RA 9514?", "Fire Code vs Building Code?"],
  penalties: ["Fines for no FSIC?", "Closure order procedures?", "Criminal liability under Fire Code?", "How to contest violations?"],
  fsp: ["FSP accreditation requirements?", "Types of FSP license?", "FSP responsibilities?", "FSP renewal process?"],
  inspection: ["AFSI schedule?", "What does BFP inspect?", "Pre-inspection checklist?", "Inspection for occupancy permit?"],
  equipment: ["Fire extinguisher types required?", "Sprinkler system requirements?", "Emergency exit standards?", "Fire alarm requirements?"],
  memoranda: ["Latest BFP circulars?", "BFP organizational structure?", "BFP administrative orders?", "Recent policy changes?"],
};

function parseMarkdown(text) {
  return text
    .replace(/^### (.+)$/gm, '<h3 style="font-size:0.95rem;font-weight:700;color:#FF6B35;margin:1rem 0 0.35rem">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 style="font-size:1.05rem;font-weight:700;color:#FF6B35;margin:1.1rem 0 0.4rem">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 style="font-size:1.15rem;font-weight:700;color:#FF6B35;margin:1rem 0 0.4rem">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:#FFB347">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em style="color:#D4A88A">$1</em>')
    .replace(/^(\d+)\. (.+)$/gm, '<li style="margin:0.3rem 0;padding-left:0.3rem">$2</li>')
    .replace(/^- (.+)$/gm, '<li style="margin:0.25rem 0;padding-left:0.3rem">$1</li>')
    .replace(/(<li.*?<\/li>\n?)+/g, m => `<ul style="padding-left:1.3rem;margin:0.5rem 0;list-style:disc">${m}</ul>`)
    .replace(/\n\n/g, '</p><p style="margin:0.4rem 0">')
}

function exportToPDF(messages) {
  const content = messages.map(m =>
    `${m.role === "user" ? "YOU" : "BFP Mendez AI Assistant"}: ${m.content}`
  ).join("\n\n---\n\n");

  const blob = new Blob([
    `BFP Mendez AI Assistant\nExported: ${new Date().toLocaleString()}\n\n${"=".repeat(60)}\n\n${content}`
  ], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `BFP-Mendez-AI-conversation-${Date.now()}.txt`;
  a.click(); URL.revokeObjectURL(url);
}

export default function BFPAssistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeTopic, setActiveTopic] = useState("all");
  const [apiKey, setApiKey] = useState(() => localStorage.getItem("bfp_api_key") || "");
  const [showApiSetup, setShowApiSetup] = useState(false);
  const [tempKey, setTempKey] = useState("");
  const [sidebarTab, setSidebarTab] = useState("topics");
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  function saveApiKey() {
    if (tempKey.trim().startsWith("sk-ant-")) {
      localStorage.setItem("bfp_api_key", tempKey.trim());
      setApiKey(tempKey.trim());
      setShowApiSetup(false);
      setTempKey("");
    } else {
      alert("Invalid API key format. It should start with 'sk-ant-'");
    }
  }

  async function sendMessage(text) {
    const userText = (text || input).trim();
    if (!userText || loading) return;
    setInput("");
    if (textareaRef.current) { textareaRef.current.style.height = "auto"; }

    const prefix = activeTopic !== "all" ? TOPIC_PROMPTS[activeTopic] : "";
    const fullText = prefix + userText;
    const newMessages = [...messages, { role: "user", content: userText, display: userText }];
    setMessages(newMessages);
    setLoading(true);

    const apiMessages = newMessages.map((m, i) => ({
      role: m.role,
      content: i === newMessages.length - 1 ? fullText : m.content,
    }));

    try {
      const headers = { "Content-Type": "application/json" };
      if (apiKey) headers["x-api-key"] = apiKey;

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: apiMessages,
        }),
      });
      const data = await res.json();
      const reply = data.content?.find(b => b.type === "text")?.text || "⚠️ No response received.";
      setMessages([...newMessages, { role: "assistant", content: reply }]);
    } catch (e) {
      setMessages([...newMessages, { role: "assistant", content: "⚠️ Connection error. Please check your API key or internet connection." }]);
    }
    setLoading(false);
  }

  const suggestions = SUGGESTIONS[activeTopic] || SUGGESTIONS.all;
  const activeTopic_ = TOPICS.find(t => t.id === activeTopic);

  return (
    <div style={{ fontFamily: "'Georgia', serif", background: "#0A0705", minHeight: "100vh", color: "#E8E0D4", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&family=Crimson+Pro:ital,wght@0,300;0,400;0,600;1,300&display=swap');
        * { box-sizing: border-box; }
        .ember { position:fixed; border-radius:50%; pointer-events:none; z-index:0; opacity:0; animation:rise linear infinite; }
        @keyframes rise { 0%{transform:translateY(100vh) translateX(0) scale(1);opacity:0} 8%{opacity:0.7} 80%{opacity:0.2} 100%{transform:translateY(-10vh) translateX(var(--drift)) scale(0.15);opacity:0} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes bounce { 0%,80%,100%{transform:scale(0.6);opacity:0.4} 40%{transform:scale(1);opacity:1} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        .msg-in { animation: fadeUp 0.3s ease; }
        .topic-btn:hover { background:rgba(255,107,53,0.15)!important; border-color:#FF6B35!important; color:#FF9060!important; }
        .topic-btn.active { background:rgba(255,107,53,0.2)!important; border-color:#FF6B35!important; color:#FF8050!important; }
        .sugg:hover { background:rgba(255,107,53,0.12)!important; border-color:#CC4422!important; }
        .send-btn:hover:not(:disabled) { background:#E04020!important; transform:scale(1.05); }
        .icon-btn:hover { background:rgba(255,107,53,0.15)!important; color:#FF8050!important; }
        textarea { resize:none; scrollbar-width:none; }
        textarea::-webkit-scrollbar { display:none; }
        textarea:focus { outline:none; }
        .scroll-area { scrollbar-width:thin; scrollbar-color:#3D2A1E transparent; }
        .scroll-area::-webkit-scrollbar { width:3px; }
        .scroll-area::-webkit-scrollbar-thumb { background:#3D2A1E; border-radius:2px; }
        input[type=text] { outline:none; }
        input[type=text]:focus { border-color:#FF6B35!important; box-shadow:0 0 0 2px rgba(255,107,53,0.2)!important; }
        .modal-overlay { position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:100;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px); }
        @media (max-width:768px) { .sidebar-desktop{display:none!important} .main-full{margin-left:0!important} }
      `}</style>

      {[...Array(10)].map((_, i) => (
        <div key={i} className="ember" style={{
          width: `${2 + i % 3}px`, height: `${2 + i % 3}px`,
          background: ["#FF4500","#FF8C00","#FFD700"][i % 3],
          left: `${8 + i * 9}%`,
          animationDuration: `${5 + i * 0.8}s`,
          animationDelay: `${i * 0.6}s`,
          "--drift": `${(i % 2 ? 1 : -1) * (15 + i * 6)}px`,
        }} />
      ))}

      <div style={{ position: "fixed", inset: 0, background: "radial-gradient(ellipse at 15% 100%,rgba(160,35,0,0.2) 0%,transparent 55%),radial-gradient(ellipse at 85% 100%,rgba(200,70,0,0.14) 0%,transparent 50%)", zIndex: 0, pointerEvents: "none" }} />

      {/* API Key Modal */}
      {showApiSetup && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowApiSetup(false)}>
          <div style={{ background: "#150E09", border: "1px solid #3D2A1E", borderRadius: "16px", padding: "2rem", maxWidth: "480px", width: "90%", position: "relative", zIndex: 101 }}>
            <div style={{ fontFamily: "'Cinzel',serif", fontSize: "1.1rem", color: "#FF6B35", marginBottom: "0.5rem" }}>🔑 API Key Setup</div>
            <p style={{ fontSize: "0.82rem", color: "#8B7060", marginBottom: "1.2rem", lineHeight: 1.6 }}>
              Enter your Anthropic API key to enable BFP Mendez AI Assistant. Get one at <strong style={{ color: "#FF8050" }}>console.anthropic.com</strong>. Your key is stored locally in your browser only.
            </p>
            <input type="text" value={tempKey} onChange={e => setTempKey(e.target.value)}
              placeholder="sk-ant-api03-..."
              style={{ width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid #3D2A1E", borderRadius: "8px", padding: "0.7rem 1rem", color: "#E8E0D4", fontSize: "0.85rem", marginBottom: "1rem", fontFamily: "monospace" }} />
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button onClick={saveApiKey} style={{ flex: 1, padding: "0.7rem", background: "#B83010", border: "none", borderRadius: "8px", color: "white", cursor: "pointer", fontFamily: "'Cinzel',serif", fontSize: "0.85rem" }}>Save Key</button>
              <button onClick={() => setShowApiSetup(false)} style={{ flex: 1, padding: "0.7rem", background: "transparent", border: "1px solid #3D2A1E", borderRadius: "8px", color: "#8B7060", cursor: "pointer", fontSize: "0.85rem" }}>Cancel</button>
            </div>
            {apiKey && <div style={{ marginTop: "1rem", padding: "0.6rem", background: "rgba(34,197,94,0.1)", borderRadius: "6px", fontSize: "0.75rem", color: "#86EFAC", border: "1px solid rgba(34,197,94,0.2)" }}>✓ Active key: {apiKey.slice(0, 18)}...</div>}
          </div>
        </div>
      )}

      <div style={{ display: "flex", flex: 1, position: "relative", zIndex: 1, minHeight: "100vh" }}>

        {/* Sidebar */}
        <div className="sidebar-desktop" style={{ width: "260px", background: "#0F0A07", borderRight: "1px solid #2A1810", display: "flex", flexDirection: "column", flexShrink: 0, position: "fixed", top: 0, bottom: 0, left: 0, zIndex: 20 }}>
          <div style={{ padding: "1.2rem", borderBottom: "1px solid #2A1810" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "10px", background: "linear-gradient(135deg,#8B1A1A,#CC3300)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.2rem", boxShadow: "0 4px 12px rgba(200,50,0,0.35)", flexShrink: 0 }}>🔥</div>
              <div>
                <div style={{ fontFamily: "'Cinzel',serif", fontSize: "0.95rem", fontWeight: 700, color: "#FF6B35" }}>BFP Mendez</div>
                <div style={{ fontSize: "0.6rem", color: "#6B5045", letterSpacing: "0.1em", textTransform: "uppercase" }}>AI Assistant</div>
              </div>
            </div>
          </div>

          {/* Sidebar tabs */}
          <div style={{ display: "flex", borderBottom: "1px solid #2A1810" }}>
            {["topics", "info"].map(tab => (
              <button key={tab} onClick={() => setSidebarTab(tab)} style={{ flex: 1, padding: "0.6rem", background: sidebarTab === tab ? "rgba(255,107,53,0.1)" : "transparent", border: "none", borderBottom: sidebarTab === tab ? "2px solid #FF6B35" : "2px solid transparent", color: sidebarTab === tab ? "#FF8050" : "#5A4035", cursor: "pointer", fontSize: "0.72rem", fontFamily: "'Cinzel',serif", textTransform: "capitalize", letterSpacing: "0.05em" }}>
                {tab === "topics" ? "📂 Topics" : "ℹ️ Info"}
              </button>
            ))}
          </div>

          <div className="scroll-area" style={{ flex: 1, overflowY: "auto", padding: "0.75rem" }}>
            {sidebarTab === "topics" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                <div style={{ fontSize: "0.65rem", color: "#5A4035", textTransform: "uppercase", letterSpacing: "0.1em", padding: "0.3rem 0.4rem 0.6rem" }}>Filter by Topic</div>
                {TOPICS.map(t => (
                  <button key={t.id} className={`topic-btn ${activeTopic === t.id ? "active" : ""}`} onClick={() => setActiveTopic(t.id)} style={{ display: "flex", alignItems: "center", gap: "0.6rem", padding: "0.55rem 0.75rem", background: "transparent", border: `1px solid ${activeTopic === t.id ? "#FF6B35" : "#2A1810"}`, borderRadius: "8px", color: activeTopic === t.id ? "#FF8050" : "#8B7060", cursor: "pointer", fontSize: "0.8rem", textAlign: "left", transition: "all 0.15s", fontFamily: "'Crimson Pro',serif" }}>
                    <span>{t.icon}</span><span>{t.label}</span>
                    {activeTopic === t.id && <span style={{ marginLeft: "auto", color: "#FF6B35", fontSize: "0.65rem" }}>●</span>}
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: "0.78rem", color: "#7A6055", lineHeight: 1.7 }}>
                {[
                  ["⚖️", "RA 9514", "Revised Fire Code of the Philippines"],
                  ["📄", "IRR", "Implementing Rules and Regulations"],
                  ["🏢", "FSEC", "Fire Safety Evaluation Clearance"],
                  ["📋", "FSIC", "Fire Safety Inspection Certificate"],
                  ["👷", "FSP", "Fire Safety Practitioner"],
                  ["🔍", "AFSI", "Annual Fire Safety Inspection"],
                  ["🧯", "BFP", "Bureau of Fire Protection"],
                ].map(([icon, abbr, full]) => (
                  <div key={abbr} style={{ padding: "0.5rem 0", borderBottom: "1px solid #1A1008" }}>
                    <span style={{ color: "#FF8050" }}>{icon} {abbr}</span><br />
                    <span style={{ fontSize: "0.72rem" }}>{full}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ padding: "0.75rem", borderTop: "1px solid #2A1810", display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            <button onClick={() => setShowApiSetup(true)} className="icon-btn" style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 0.75rem", background: "transparent", border: "1px solid #2A1810", borderRadius: "7px", color: "#6B5045", cursor: "pointer", fontSize: "0.75rem", transition: "all 0.15s" }}>
              <span>🔑</span><span>{apiKey ? "Change API Key" : "Set API Key"}</span>
              {apiKey && <span style={{ marginLeft: "auto", width: "7px", height: "7px", borderRadius: "50%", background: "#22C55E" }} />}
            </button>
            {messages.length > 0 && (
              <button onClick={() => exportToPDF(messages)} className="icon-btn" style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 0.75rem", background: "transparent", border: "1px solid #2A1810", borderRadius: "7px", color: "#6B5045", cursor: "pointer", fontSize: "0.75rem", transition: "all 0.15s" }}>
                <span>💾</span><span>Export Chat</span>
              </button>
            )}
            {messages.length > 0 && (
              <button onClick={() => setMessages([])} className="icon-btn" style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 0.75rem", background: "transparent", border: "1px solid #2A1810", borderRadius: "7px", color: "#6B5045", cursor: "pointer", fontSize: "0.75rem", transition: "all 0.15s" }}>
                <span>🗑️</span><span>Clear Chat</span>
              </button>
            )}
          </div>
        </div>

        {/* Main area */}
        <div className="main-full" style={{ flex: 1, marginLeft: "260px", display: "flex", flexDirection: "column", minHeight: "100vh" }}>

          {/* Header */}
          <header style={{ padding: "0.9rem 1.5rem", borderBottom: "1px solid #2A1810", background: "rgba(10,7,5,0.85)", backdropFilter: "blur(12px)", position: "sticky", top: 0, zIndex: 10, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontFamily: "'Cinzel',serif", fontSize: "1rem", color: "#FF6B35", fontWeight: 600 }}>
                {activeTopic_ && activeTopic_ .id !== "all" ? `${activeTopic_.icon} ${activeTopic_.label}` : "🔥 Fire Code Assistant"}
              </div>
              <div style={{ fontSize: "0.62rem", color: "#5A4035", textTransform: "uppercase", letterSpacing: "0.08em" }}>RA 9514 · BFP Memoranda · Fire Safety</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <button onClick={() => setShowApiSetup(true)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1.1rem" }} title="API Key Settings">🔑</button>
              {messages.length > 0 && <button onClick={() => exportToPDF(messages)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1.1rem" }} title="Export Chat">💾</button>}
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <div style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#22C55E", animation: "pulse 2s infinite", boxShadow: "0 0 5px #22C55E" }} />
                <span style={{ fontSize: "0.65rem", color: "#4A6040" }}>Online</span>
              </div>
            </div>
          </header>

          {/* Messages */}
          <div className="scroll-area" style={{ flex: 1, overflowY: "auto", padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", gap: "1.1rem" }}>

            {messages.length === 0 && (
              <div style={{ textAlign: "center", paddingTop: "1.5rem" }}>
                <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🔥</div>
                <div style={{ fontFamily: "'Cinzel',serif", fontSize: "1.25rem", color: "#FF6B35", marginBottom: "0.4rem" }}>Kumusta! I'm BFP Mendez AI Assistant</div>
                <div style={{ fontFamily: "'Crimson Pro',serif", fontSize: "0.95rem", color: "#7A6055", maxWidth: "400px", margin: "0 auto 1.5rem", lineHeight: 1.7 }}>
                  Your intelligent BFP assistant. Ask me anything about the Philippine Fire Code, policies, and requirements.
                  {activeTopic !== "all" && <span style={{ display: "block", marginTop: "0.5rem", color: "#CC5530", fontWeight: 600 }}>📂 Topic filter: {activeTopic_.label}</span>}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: "0.5rem", maxWidth: "560px", margin: "0 auto" }}>
                  {suggestions.map(q => (
                    <button key={q} className="sugg" onClick={() => sendMessage(q)} style={{ background: "rgba(255,107,53,0.06)", border: "1px solid #2A1810", borderRadius: "8px", padding: "0.6rem 0.8rem", color: "#B09080", cursor: "pointer", fontSize: "0.77rem", fontFamily: "'Crimson Pro',serif", textAlign: "left", lineHeight: 1.4, transition: "all 0.15s" }}>{q}</button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className="msg-in" style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start", gap: "0.65rem", alignItems: "flex-start" }}>
                {msg.role === "assistant" && (
                  <div style={{ width: "30px", height: "30px", borderRadius: "7px", flexShrink: 0, background: "linear-gradient(135deg,#7A1515,#BB2A00)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.9rem", boxShadow: "0 2px 8px rgba(180,40,0,0.3)", marginTop: "2px" }}>🔥</div>
                )}
                <div style={{ maxWidth: "75%", padding: "0.8rem 1rem", borderRadius: msg.role === "user" ? "14px 3px 14px 14px" : "3px 14px 14px 14px", background: msg.role === "user" ? "linear-gradient(135deg,#6A1A08,#A82808)" : "rgba(255,255,255,0.035)", border: msg.role === "user" ? "none" : "1px solid #2A1810", fontSize: "0.86rem", fontFamily: "'Crimson Pro',serif", lineHeight: 1.7, color: msg.role === "user" ? "#FFE0D0" : "#CEC4BA", boxShadow: msg.role === "user" ? "0 3px 10px rgba(160,40,0,0.25)" : "none" }}>
                  {msg.role === "assistant"
                    ? <div dangerouslySetInnerHTML={{ __html: `<p style="margin:0">${parseMarkdown(msg.content)}</p>` }} />
                    : msg.display || msg.content}
                </div>
                {msg.role === "user" && (
                  <div style={{ width: "30px", height: "30px", borderRadius: "7px", flexShrink: 0, background: "#1A1008", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.8rem", color: "#7A6050", marginTop: "2px" }}>👤</div>
                )}
              </div>
            ))}

            {loading && (
              <div style={{ display: "flex", alignItems: "flex-start", gap: "0.65rem" }}>
                <div style={{ width: "30px", height: "30px", borderRadius: "7px", flexShrink: 0, background: "linear-gradient(135deg,#7A1515,#BB2A00)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.9rem" }}>🔥</div>
                <div style={{ padding: "0.8rem 1rem", background: "rgba(255,255,255,0.035)", border: "1px solid #2A1810", borderRadius: "3px 14px 14px 14px", display: "flex", gap: "5px", alignItems: "center" }}>
                  {[0, 1, 2].map(d => <div key={d} style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#FF6B35", animation: `bounce 1.2s ease-in-out ${d * 0.2}s infinite` }} />)}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div style={{ padding: "0.9rem 1.5rem 1.2rem", background: "rgba(10,7,5,0.88)", backdropFilter: "blur(12px)", borderTop: "1px solid #2A1810" }}>
            {activeTopic !== "all" && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.5rem" }}>
                <span style={{ fontSize: "0.65rem", color: "#6B4535", background: "rgba(255,107,53,0.1)", border: "1px solid #3D2A1E", borderRadius: "4px", padding: "0.15rem 0.5rem", fontFamily: "sans-serif" }}>
                  {activeTopic_.icon} {activeTopic_.label} filter active
                </span>
                <button onClick={() => setActiveTopic("all")} style={{ fontSize: "0.62rem", color: "#6B4535", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>clear</button>
              </div>
            )}
            <div style={{ display: "flex", gap: "0.6rem", alignItems: "flex-end", background: "rgba(255,255,255,0.03)", border: "1px solid #3D2A1E", borderRadius: "12px", padding: "0.45rem 0.45rem 0.45rem 0.9rem", transition: "border-color 0.2s" }}>
              <textarea ref={textareaRef} value={input}
                onChange={e => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 110) + "px"; }}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                placeholder={`Ask about ${activeTopic !== "all" ? activeTopic_.label : "fire codes, FSIC, BFP policies"}...`}
                rows={1}
                style={{ flex: 1, background: "none", border: "none", color: "#E8E0D4", fontSize: "0.88rem", fontFamily: "'Crimson Pro',serif", lineHeight: 1.6, padding: "0.35rem 0", minHeight: "34px", maxHeight: "110px" }} />
              <button onClick={() => sendMessage()} className="send-btn" disabled={loading || !input.trim()} style={{ width: "38px", height: "38px", borderRadius: "9px", flexShrink: 0, background: input.trim() && !loading ? "#A82808" : "#1F1008", border: "none", cursor: input.trim() && !loading ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.95rem", transition: "all 0.2s", color: input.trim() && !loading ? "white" : "#4A3530" }}>➤</button>
            </div>
            <div style={{ textAlign: "center", fontSize: "0.6rem", color: "#3D2A1E", marginTop: "0.5rem", fontFamily: "sans-serif" }}>
              BFP Mendez AI Assistant is a reference tool only · Verify all information with your local BFP office
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
