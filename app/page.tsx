"use client";

import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";

type Agent = { id: string; name: string; role: string; emoji: string; description: string };
type ChatMessage = { id: string; role: "user" | "assistant"; content: string; agentNames?: string[]; time: string };
type UploadedFile = { name: string; size: number; type: string; extractedText: string; characters: number; truncated: boolean };
type Task = { id: string; title: string; agent: string; status: string; createdAt: string };
type LiveAgent = { id: string; name: string; title?: string; status: "waiting" | "working" | "done" | "error"; stage?: string; preview?: string };
type LiveRun = { id: string; task: string; provider: string; model: string; status: "running" | "completed" | "error"; agents: LiveAgent[]; events: { id: string; text: string; time: string; status: string }[]; startedAt: string; completedAt?: string; answer?: string; error?: string };

const AGENTS: Agent[] = [
  { id: "director", name: "AI Director", role: "Boshqaruvchi", emoji: "🧭", description: "Vazifani tushunadi, ishlarni mutaxassislarga taqsimlaydi va yakuniy natijani yig'adi." },
  { id: "analyst", name: "Analyst Agent", role: "Biznes tahlilchi", emoji: "📊", description: "Raqamlar, ma'lumotlar, ko'rsatkichlar va biznes qarorlarini tahlil qiladi." },
  { id: "file", name: "File Specialist", role: "Hujjatlar mutaxassisi", emoji: "📁", description: "PDF, Word, Excel va CSV fayllardan matn va jadval ma'lumotlarini ajratadi." },
  { id: "developer", name: "Developer Agent", role: "Dasturchi", emoji: "💻", description: "Kod, API, texnik arxitektura, integratsiya va xatolar bilan ishlaydi." },
  { id: "designer", name: "Designer Agent", role: "UI/UX dizayner", emoji: "🎨", description: "Interfeys, foydalanuvchi tajribasi va dizayn tizimlarini ishlab chiqadi." },
  { id: "research", name: "Research Agent", role: "Tadqiqotchi", emoji: "🔎", description: "Tadqiqot, dalillar, taqqoslash va manba asosidagi xulosalarni tayyorlaydi." },
  { id: "excel", name: "Excel Specialist", role: "Jadval mutaxassisi", emoji: "📈", description: "Excel formulalari, jadval tozalash, tekshiruv va hisobotlarni bajaradi." },
  { id: "marketing", name: "Marketing Agent", role: "Marketing", emoji: "📣", description: "Marketing strategiyasi, reklama matnlari va kampaniya g'oyalarini yaratadi." },
  { id: "qa", name: "QA & Security", role: "Sifat va xavfsizlik", emoji: "🛡️", description: "Test, audit, xavfsizlik xatarlari va ma'lumotlar yaxlitligini tekshiradi." },
  { id: "reporting", name: "Reporting Agent", role: "Hisobot mutaxassisi", emoji: "📝", description: "Agentlar ishini tartibli va tushunarli yakuniy hisobotga aylantiradi." },
];

const NAV = [
  { id: "control", label: "Live Control Center", icon: "◉", group: "WORKSPACE" },\n  { id: "chat", label: "AI bilan ishlash", icon: "✦", group: "WORKSPACE" },
  { id: "office", label: "2D Office", icon: "▦", group: "WORKSPACE" },
  { id: "agents", label: "Agentlar jamoasi", icon: "◉", group: "WORKSPACE" },
  { id: "tasks", label: "Vazifalar", icon: "☷", group: "WORKSPACE" },
  { id: "files", label: "Fayllar markazi", icon: "▤", group: "WORKSPACE" },
  { id: "flow", label: "Ish jarayonlari", icon: "⌘", group: "WORKSPACE" },
  { id: "history", label: "Faoliyat tarixi", icon: "◷", group: "SYSTEM" },
  { id: "settings", label: "Sozlamalar", icon: "⚙", group: "SYSTEM" },
];

const initialTasks: Task[] = [
  { id: "t1", title: "AI agentlar arxitekturasini ishlab chiqish", agent: "AI Director", status: "Jarayonda", createdAt: "Bugun" },
  { id: "t2", title: "Agentlar uchun maxsus yo'riqnomalar", agent: "Analyst Agent", status: "Jarayonda", createdAt: "Bugun" },
];

function makeId() { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random()); }
function formatSize(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`; }

export default function Home() {
  const [page, setPage] = useState("control");
  const [agentId, setAgentId] = useState("auto");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [officeMotionIndex, setOfficeMotionIndex] = useState(0);
  const [officeMotionEnabled, setOfficeMotionEnabled] = useState(true);\n  const [liveRun, setLiveRun] = useState<LiveRun | null>(null);\n  const [runHistory, setRunHistory] = useState<LiveRun[]>([]);

  useEffect(() => {
    try {
      const savedMessages = localStorage.getItem("aio-chat-history-v1");
      const savedTasks = localStorage.getItem("aio-tasks-v1");
      if (savedMessages) setMessages(JSON.parse(savedMessages));
      if (savedTasks) setTasks(JSON.parse(savedTasks));
    } catch { /* Ignore invalid browser cache and start clean. */ }
    setHistoryLoaded(true);
  }, []);

  useEffect(() => {
    if (!officeMotionEnabled) return;
    const timer = window.setInterval(() => {
      setOfficeMotionIndex(current => (current + 1) % AGENTS.length);
    }, 2100);
    return () => window.clearInterval(timer);
  }, [officeMotionEnabled]);

  useEffect(() => {
    if (historyLoaded) localStorage.setItem("aio-chat-history-v1", JSON.stringify(messages.slice(-80)));
  }, [messages, historyLoaded]);

  useEffect(() => {
    if (historyLoaded) localStorage.setItem("aio-tasks-v1", JSON.stringify(tasks));
  }, [tasks, historyLoaded]);

  const activeLabel = NAV.find(item => item.id === page)?.label || "Workspace";
  const completedTasks = tasks.filter(task => task.status === "Bajarildi").length;

  function notify(text: string) {
    setToast(text);
    window.setTimeout(() => setToast(""), 3200);
  }

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || loading) return;
    const attachedText = files.map(file => `FILE: ${file.name}\n${file.extractedText}`).join("\n\n").slice(0, 80_000);
    const userMessage: ChatMessage = { id: makeId(), role: "user", content: text, time: new Date().toISOString() };
    const previous = messages.slice(-8).map(message => ({ role: message.role, content: message.content }));
    setMessages(current => [...current, userMessage]);
    setDraft("");
    setLoading(true);
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, agentId, fileContext: attachedText, history: previous }),
      });
      if (!response.ok || !response.body) throw new Error("AI server javobi olinmadi.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalData: any = null;
      const consume = (event: any) => {
        const stamp = new Date().toISOString();
        if (event.type === "started") {
          setLiveRun({ id: makeId(), task: text, provider: event.provider, model: event.model, status: "running",
            agents: (event.agents || []).map((a: any) => ({ ...a, status: "waiting" })),
            events: [{ id: makeId(), text: "AI Director vazifani qabul qildi va mutaxassislarni tanladi", time: stamp, status: "done" }], startedAt: stamp });
        } else if (event.type === "agent_start") {
          setLiveRun(current => current ? { ...current, agents: current.agents.map(a => a.id === event.agent.id ? { ...a, status: "working", stage: event.stage } : a),
            events: [{ id: makeId(), text: event.agent.name + " ish boshladi · " + event.stage, time: stamp, status: "working" }, ...current.events] } : current);
        } else if (event.type === "agent_done") {
          setLiveRun(current => current ? { ...current, agents: current.agents.map(a => a.id === event.agent.id ? { ...a, status: "done", preview: event.preview } : a),
            events: [{ id: makeId(), text: event.agent.name + " tahlilni yakunladi", time: stamp, status: "done" }, ...current.events] } : current);
        } else if (event.type === "synthesis_start") {
          setLiveRun(current => current ? { ...current, events: [{ id: makeId(), text: event.stage, time: stamp, status: "working" }, ...current.events] } : current);
        } else if (event.type === "complete") {
          finalData = event;
          setLiveRun(current => current ? { ...current, status: "completed", completedAt: stamp, answer: event.answer,
            events: [{ id: makeId(), text: "Yakuniy javob tayyor", time: stamp, status: "done" }, ...current.events] } : current);
        } else if (event.type === "error") {
          finalData = event;
          setLiveRun(current => current ? { ...current, status: "error", error: event.error,
            events: [{ id: makeId(), text: event.error, time: stamp, status: "error" }, ...current.events] } : current);
        }
      };
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        const lines = buffer.split("\\n"); buffer = lines.pop() || "";
        for (const line of lines) if (line.trim()) consume(JSON.parse(line));
        if (done) break;
      }
      if (buffer.trim()) consume(JSON.parse(buffer));
      if (finalData?.type === "error") throw new Error(finalData.error);
      if (!finalData || finalData.type !== "complete") throw new Error("AI jarayoni kutilmaganda to'xtadi.");
      const data = finalData;
      setMessages(current => [...current, { id: makeId(), role: "assistant", content: data.answer || "Javob qaytmadi.",
        agentNames: (data.agentsUsed || []).map((agent: { name: string }) => agent.name), time: data.completedAt || new Date().toISOString() }]);
      if (data.agentsUsed?.length) setTasks(current => [{ id: makeId(), title: text.slice(0, 90),
        agent: data.agentsUsed.map((agent: { name: string }) => agent.name).join(" → "), status: "Bajarildi", createdAt: "Hozir" }, ...current].slice(0, 100));
      setFiles([]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tarmoq xatosi.";\n      setLiveRun(current => current && current.status === "running" ? { ...current, status: "error", error: message, events: [{ id: makeId(), text: message, time: new Date().toISOString(), status: "error" }, ...current.events] } : current);
      setMessages(current => [...current, {
        id: makeId(), role: "assistant", content: `Xatolik: ${message}`, time: new Date().toISOString()
      }]);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(list: FileList | null) {
    if (!list?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(list)) {
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/files/analyze", { method: "POST", body: form });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `${file.name}: fayl tahlil qilinmadi.`);
        setFiles(current => [...current.filter(item => item.name !== data.name), data]);
        notify(`${file.name} o'qildi va AI uchun tayyor.`);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Faylni o'qishda xato.");
    } finally {
      setUploading(false);
    }
  }

  function createTask() {
    const title = window.prompt("Yangi vazifa nomi:");
    if (!title?.trim()) return;
    const agent = AGENTS.find(item => item.id === agentId)?.name || "AI Director";
    setTasks(current => [{ id: makeId(), title: title.trim(), agent, status: "Kutilmoqda", createdAt: "Hozir" }, ...current]);
    notify("Vazifa yaratildi.");
    setPage("tasks");
  }

  function clearHistory() {
    if (!window.confirm("Brauzerda saqlangan chat tarixini tozalaysizmi?")) return;
    setMessages([]);
    notify("Chat tarixi tozalandi.");
  }

  const chatGreeting = useMemo(() => "Assalomu alaykum! Men AI Agent Office direktoriman. Vazifangizni yozing yoki fayl yuboring — kerakli mutaxassis agentlarni tanlab, natijani bitta javobga jamlayman. Hozircha ishlar shu brauzerda saqlanadi.", []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">✦</div>
          <div><div className="brand-name">AI AGENT OFFICE</div><div className="brand-sub">ULTIMATE WORKSPACE</div></div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="nav-list">
          {NAV.filter(item => item.group === "WORKSPACE").map(item => (
            <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => setPage(item.id)}>
              <span className="nav-icon">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="nav-label">SYSTEM</div>
        <nav className="nav-list">
          {NAV.filter(item => item.group === "SYSTEM").map(item => (
            <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => setPage(item.id)}>
              <span className="nav-icon">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="connection-box">
            <div className="connection-title"><span className="connection-dot" />AI Gateway holati</div>
            <div className="connection-sub">Vercel OIDC orqali ulanish kutilmoqda. Birinchi real so'rov bilan tekshiriladi.</div>
          </div>
          <div className="connection-sub" style={{ padding: "14px 5px 0" }}>AI Agent Office Ultimate · v1.0</div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="crumb">Workspace / <b>{activeLabel}</b></div>
          <div className="profile"><span className="profile-avatar">U</span><span className="profile-label">Administrator</span></div>
        </header>
        <div className="workspace">

          {page === "control" && <>
            <div className="page-head"><div><div className="eyebrow">REAL-TIME ORCHESTRATION · 01</div><h1 className="page-title">Live Control Center</h1><div className="page-desc">Barcha agentlar, vazifalar va ish bosqichlari bitta boshqaruv panelida.</div></div><span className={liveRun?.status === "running" ? "status status-running" : "status"}>{liveRun?.status === "running" ? "● LIVE · JARAYONDA" : liveRun?.status === "error" ? "XATOLIK" : "MONITORING TAYYOR"}</span></div>
            <div className="stats-grid">
              <div className="stat-card"><div className="stat-label">Agentlar jamoasi</div><div className="stat-value">10</div><div className="stat-foot">Mutaxassis profillari</div></div>
              <div className="stat-card"><div className="stat-label">Faol agentlar</div><div className="stat-value">{liveRun?.agents.filter(a => a.status === "working").length || 0}</div><div className="stat-foot">Hozir AI so'rov bajarayotgan</div></div>
              <div className="stat-card"><div className="stat-label">Yakunlangan agentlar</div><div className="stat-value">{liveRun?.agents.filter(a => a.status === "done").length || 0}</div><div className="stat-foot">Joriy vazifa doirasida</div></div>
              <div className="stat-card"><div className="stat-label">Bajarilgan vazifalar</div><div className="stat-value">{completedTasks}</div><div className="stat-foot">Brauzer tarixida</div></div>
            </div>
            <div className="control-grid">
              <section className="panel">
                <div className="panel-head"><div><div className="panel-title">Joriy vazifa</div><div className="row-sub">Agentlar ketma-ket bajarish zanjiri</div></div><span className="model-tag">{liveRun ? liveRun.provider.toUpperCase() + " · " + liveRun.model : "GEMINI READY"}</span></div>
                {liveRun ? <><div className="control-task">{liveRun.task}</div><div className="control-progress"><span style={{width: (liveRun.agents.length ? (liveRun.agents.filter(a=>a.status==="done").length / liveRun.agents.length)*100 : 0) + "%"}} /></div><div className="control-meta">{liveRun.status === "running" ? "AI jarayoni davom etmoqda..." : liveRun.status === "completed" ? "Vazifa muvaffaqiyatli yakunlandi" : "Jarayon xato bilan to'xtadi"}</div>{liveRun.error && <div className="control-error">{liveRun.error}</div>}</> : <div className="empty">Hozircha faol vazifa yo'q. AI Chat bo'limidan topshiriq yuboring — jarayon shu yerda jonli ko'rinadi.</div>}
                <div className="panel-head" style={{marginTop:20}}><div className="panel-title">Agentlar holati</div><button className="text-link" onClick={()=>setPage("agents")}>Jamoani ko'rish →</button></div>
                <div className="control-agents">{(liveRun?.agents.length ? liveRun.agents : AGENTS.map(a=>({...a,status:"waiting" as const}))).map((agent:any)=><div className="control-agent" key={agent.id}><span className="control-agent-icon">{AGENTS.find(a=>a.id===agent.id)?.emoji || "◉"}</span><div className="row-main"><div className="row-title">{agent.name}</div><div className="row-sub">{agent.title || AGENTS.find(a=>a.id===agent.id)?.role || "Mutaxassis"}</div>{agent.preview && <div className="control-preview">{agent.preview}</div>}</div><span className={"status " + (agent.status==="working"?"status-running":agent.status==="waiting"?"status-muted":"")}>{agent.status==="working"?"ISHLAYAPTI":agent.status==="done"?"TUGADI":agent.status==="error"?"XATO":"NAVBATDA"}</span></div>)}</div>
              </section>
              <section className="panel"><div className="panel-head"><div className="panel-title">Jonli jarayonlar jurnali</div><span className="row-sub">{liveRun?.events.length || 0} ta hodisa</span></div><div className="control-timeline">{liveRun?.events.map(event=><div className="control-event" key={event.id}><i className={event.status==="error"?"event-error":event.status==="working"?"event-working":"event-done"}></i><div><div className="row-title">{event.text}</div><div className="row-sub">{new Date(event.time).toLocaleTimeString("uz-UZ")}</div></div></div>) || <div className="empty">Jarayon boshlanganda hodisalar shu yerda paydo bo'ladi.</div>}</div><div className="panel-head" style={{marginTop:22}}><div className="panel-title">Oxirgi vazifalar</div><button className="text-link" onClick={()=>setPage("tasks")}>Barchasi</button></div>{tasks.slice(0,5).map(task=><div className="activity-line" key={task.id}><b>{task.title}</b><div className="row-sub">{task.agent} · {task.status}</div></div>)}</section>
            </div>
            <div className="control-footer"><span>Haqiqiy holat server oqimidan olinadi</span><button className="btn btn-small" onClick={()=>setPage("chat")}>＋ Yangi vazifa yuborish</button></div>
          </>}
\n          {page === "chat" && (
            <>
              <div className="page-head">
                <div><div className="eyebrow">MULTI-AGENT WORKSPACE</div><h1 className="page-title">AI Agent Office</h1><div className="page-desc">Vazifani bering. Kerakli agentlar birgalikda ishlaydi.</div></div>
                <button className="btn btn-light" onClick={clearHistory}>Chatni tozalash</button>
              </div>
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-top"><span className="stat-label">Agentlar jamoasi</span><span className="stat-icon">◉</span></div><div className="stat-value">10</div><div className="stat-foot">10 ta mutaxassis profili</div></div>
                <div className="stat-card"><div className="stat-top"><span className="stat-label">Vazifalar</span><span className="stat-icon">☷</span></div><div className="stat-value">{tasks.length}</div><div className="stat-foot">Brauzerda saqlangan topshiriqlar</div></div>
                <div className="stat-card"><div className="stat-top"><span className="stat-label">Bajarilgan</span><span className="stat-icon">✓</span></div><div className="stat-value">{completedTasks}</div><div className="stat-foot">Agent javobi qaytgan vazifalar</div></div>
                <div className="stat-card"><div className="stat-top"><span className="stat-label">Fayllar</span><span className="stat-icon">▤</span></div><div className="stat-value">{files.length}</div><div className="stat-foot">Joriy chat uchun yuklangan</div></div>
              </div>
              <div className="chat-layout">
                <section className="panel chat-panel">
                  <div className="chat-header">
                    <div className="chat-header-left"><div className="agent-avatar">🧭</div><div><div className="row-title">AI Director & Agent Team</div><div className="row-sub">Vazifani avtomatik taqsimlash</div></div></div>
                    <span className="model-tag">AI GATEWAY</span>
                  </div>
                  <div className="chat-messages">
                    {messages.length === 0 && <div className="message"><div className="message-badge">✦</div><div><div className="message-meta">AI DIRECTOR · HOZIR</div><div className="message-body">{chatGreeting}</div></div></div>}
                    {messages.map(message => (
                      <div key={message.id} className={`message ${message.role === "user" ? "user" : ""}`}>
                        <div className="message-badge">{message.role === "user" ? "U" : "✦"}</div>
                        <div><div className="message-meta">{message.role === "user" ? "SIZ" : message.agentNames?.join(" · ") || "AI OFFICE"} · {new Date(message.time).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}</div><div className="message-body">{message.content}</div></div>
                      </div>
                    ))}
                    {loading && <div className="message"><div className="message-badge">✦</div><div><div className="message-meta">AGENTLAR ISHLAMOQDA</div><div className="message-body">Vazifa mutaxassislarga topshirildi. Javob yig'ilmoqda…</div></div></div>}
                  </div>
                  <form className="chat-compose" onSubmit={sendMessage}>
                    {files.length > 0 && <div className="file-chips">{files.map(file => <span className="file-chip" key={file.name}>▤ {file.name} · {formatSize(file.size)}</span>)}</div>}
                    <div className="compose-box">
                      <textarea value={draft} onChange={event => setDraft(event.target.value)} placeholder="Agentlarga vazifangizni yozing..." onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} />
                      <div className="compose-actions">
                        <label className="icon-button" title="Fayl biriktirish">＋<input type="file" hidden multiple accept=".pdf,.docx,.xlsx,.csv,.txt,.md" onChange={event => { void handleUpload(event.target.files); event.currentTarget.value = ""; }} /></label>
                        <button className="send-button" disabled={loading || !draft.trim()} aria-label="Yuborish">➤</button>
                      </div>
                    </div>
                    <div className="small-note" style={{ padding: "8px 2px 0" }}>{uploading ? "Fayl matni ajratib olinmoqda..." : "Enter — yuborish · Shift + Enter — yangi qator · Fayl hajmi 8 MB gacha"}</div>
                  </form>
                </section>
                <aside className="side-info">
                  <div className="panel"><div className="panel-head"><div className="panel-title">Agent tanlash</div></div><select className="select-field" value={agentId} onChange={event => setAgentId(event.target.value)}><option value="auto">Avtomatik tanlash</option>{AGENTS.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select><p className="small-note">Avtomatik rejimda vazifa matniga qarab 1–3 mutaxassis tanlanadi. Direktor yakuniy javobni jamlaydi.</p></div>
                  <div className="panel"><div className="panel-head"><div className="panel-title">Jamoa</div><button className="text-link" onClick={() => setPage("agents")}>Barchasi</button></div>
                    {AGENTS.slice(0, 5).map(agent => <div className="agent-row" key={agent.id}><div className="agent-avatar">{agent.emoji}</div><div className="row-main"><div className="row-title">{agent.name}</div><div className="row-sub">{agent.role}</div></div></div>)}
                  </div>
                  <div className="panel"><div className="panel-title">Ulanishlar</div><div className="activity-line">Model: Gemini 3.1 Flash Lite</div><div className="activity-line">Gateway: Vercel AI Gateway</div><div className="activity-line">Ma'lumotlar: brauzer xotirasi</div><div className="activity-line">Supabase: ulanmagan</div></div>
                </aside>
              </div>
            </>
          )}

          {page === "office" && <>
            <div className="page-head">
              <div><div className="eyebrow">VIRTUAL TEAM SPACE · FLOOR 01</div><h1 className="page-title">2D Office</h1><div className="page-desc">Jamoangizning virtual ofisi. Har bir xona — bitta mutaxassis agentning ish joyi.</div></div>
              <div className="office-live"><span className={`office-live-dot ${loading ? "is-busy" : ""}`}></span>{loading ? "Vazifa bajarilmoqda" : "Ofis ochiq"}<span className="office-live-divider">·</span> 10 ta ish joyi</div>
            </div>
            <div className="office-toolbar">
              <div className="office-toolbar-brand"><span className="office-floor-icon">▦</span><div><div className="office-floor-title">AI AGENT OFFICE</div><div className="office-floor-sub">ASOSIY QAVAT / 2D PLAN</div></div></div>
              <div className="office-legend"><span><i className="legend-dot legend-ready"></i>Tayyor</span><span><i className="legend-dot legend-busy"></i>Jarayonda</span><span><i className="legend-dot legend-room"></i>Ish xonasi</span></div>
              <button type="button" className={`office-motion-toggle ${officeMotionEnabled ? "is-on" : ""}`} aria-pressed={officeMotionEnabled} onClick={() => setOfficeMotionEnabled(value => !value)}><span className="motion-toggle-dot"></span>{officeMotionEnabled ? "HARAKAT YOQILGAN" : "HARAKAT TO'XTATILGAN"}</button>
            </div>
            <div className="office-floor">
              <div className="office-floor-head"><span>01 — MUTAXASSISLAR HUDUDI</span><span>TOP VIEW · 2D</span></div>
              <div className="office-grid">
                {AGENTS.map((agent, index) => {
                  const isAgentWorking = loading && (agentId === agent.id || agentId === "auto" && index < 3);
                  const isAgentWalking = officeMotionEnabled && officeMotionIndex === index && !isAgentWorking;
                  return <button className={`office-room room-${index + 1}`} key={agent.id} onClick={() => { setAgentId(agent.id); setPage("chat"); }}>
                  <div className="office-room-label"><span>{String(index + 1).padStart(2, "0")} / {agent.role.toUpperCase()}</span><span className="room-status"><i className={`legend-dot ${isAgentWorking || isAgentWalking ? "legend-busy" : "legend-ready"}`}></i>{isAgentWorking ? "BAND" : isAgentWalking ? "YOLDA" : "TAYYOR"}</span></div>
                  <div className="office-station">
                    <div className="office-chair"></div>
                    <div className={`office-agent-avatar ${isAgentWalking ? "is-walking" : ""}`}>{agent.emoji}</div>
                    <div className="office-desk"><span className="desk-screen"></span><span className="desk-lamp">◉</span><span className="desk-keyboard"></span></div>
                    <span className="desk-cabinet"></span>
                  </div>
                  <div className="office-room-name">{agent.name}</div>
                  <div className="office-room-desc">{agent.description}</div>
                  <div className="office-room-action">Ish joyiga kirish <span>↗</span></div>
                </button>;
                })}
                <div className="office-corridor">
                  <div className="corridor-track">
                    <span className="corridor-label">UMUMIY YO'LAK</span>
                    <span className={`corridor-agent ${officeMotionEnabled ? "is-walking" : ""}`}>{AGENTS[officeMotionIndex].emoji}</span>
                    <span className="corridor-caption">{officeMotionEnabled ? `${AGENTS[officeMotionIndex].name} yo'lak bo'ylab harakatlanmoqda` : "Harakat pauzada"}</span>
                  </div>
                </div>
                <div className="office-meeting-room">
                  <div className="meeting-title">◌ TEAM MEETING ROOM</div>
                  <div className="meeting-table"><span>🧭</span><span>📊</span><span>💻</span><span>🎨</span><span>📝</span></div>
                  <div className="meeting-caption">Director boshqaruvida umumiy muhokama</div>
                </div>
              </div>
              <div className="office-floor-footer"><span>AI OFFICE / 10 SPECIALIST DESKS</span><span>WORKSPACE IS READY</span></div>
            </div>
            <div className="office-bottom-grid">
              <div className="panel"><div className="panel-head"><div className="panel-title">Ofis qoidalari</div><span className="status">AUTO ROUTING</span></div><div className="office-rule"><b>01</b><span>Vazifani yuboring — Director uni kerakli xonaga yo'naltiradi.</span></div><div className="office-rule"><b>02</b><span>Har bir agent o'z mutaxassisligi bo'yicha mustaqil ishlaydi.</span></div><div className="office-rule"><b>03</b><span>Natijalar umumiy uchrashuv xonasida jamlanadi.</span></div></div>
              <div className="panel office-director-card"><div className="office-director-icon">🧭</div><div className="panel-title">AI Director</div><p className="small-note">Ofis boshqaruvchisi va topshiriqlar koordinatori.</p><button className="btn btn-small" onClick={() => { setAgentId("director"); setPage("chat"); }}>Director bilan gaplashish →</button></div>
            </div>
          </>}

          {page === "agents" && <>
            <div className="page-head"><div><div className="eyebrow">SPECIALIST TEAM</div><h1 className="page-title">Agentlar jamoasi</h1><div className="page-desc">Har bir mutaxassis uchun mustaqil rol va ish yo'riqnomasi mavjud.</div></div><span className="model-tag">10 TA AGENT</span></div>
            <div className="page-grid">{AGENTS.map(agent => <div className="agent-card" key={agent.id}><div className="agent-card-top"><div className="agent-avatar">{agent.emoji}</div><div><div className="row-title">{agent.name}</div><div className="row-sub">{agent.role}</div></div></div><p>{agent.description}</p><div className="agent-card-footer"><span className="status">Rol sozlangan</span><button className="text-link" onClick={() => { setAgentId(agent.id); setPage("chat"); }}>Vazifa berish →</button></div></div>)}</div>
          </>}

          {page === "tasks" && <>
            <div className="page-head"><div><div className="eyebrow">TASK CONTROL</div><h1 className="page-title">Vazifalar</h1><div className="page-desc">Chat orqali bajarilgan va rejalashtirilgan topshiriqlar.</div></div><button className="btn" onClick={createTask}>＋ Yangi vazifa</button></div>
            <div className="panel table-wrap"><table className="data-table"><thead><tr><th>VAZIFA</th><th>AGENT</th><th>HOLAT</th><th>SANA</th></tr></thead><tbody>{tasks.map(task => <tr key={task.id}><td><b>{task.title}</b></td><td>{task.agent}</td><td><span className={`status ${task.status === "Jarayonda" ? "status-running" : task.status === "Kutilmoqda" ? "status-muted" : ""}`}>{task.status}</span></td><td>{task.createdAt}</td></tr>)}</tbody></table>{tasks.length === 0 && <div className="empty">Hozircha vazifalar yo'q.</div>}</div>
          </>}

          {page === "files" && <>
            <div className="page-head"><div><div className="eyebrow">DOCUMENT INTELLIGENCE</div><h1 className="page-title">Fayllar markazi</h1><div className="page-desc">Fayl matnini ajratib oling va uni agentlarga tahlil uchun yuboring.</div></div></div>
            <div className="panel"><label className="drop-zone" style={{ display: "block", cursor: "pointer" }}><div className="drop-icon">⇧</div><div className="row-title">Fayllarni tanlang yoki shu joyga olib keling</div><p className="small-note">PDF · Word DOCX · Excel XLSX · CSV · TXT · MD — har biri 8 MB gacha</p><button className="btn btn-light btn-small" type="button">Fayl tanlash</button><input type="file" hidden multiple accept=".pdf,.docx,.xlsx,.csv,.txt,.md" onChange={event => { void handleUpload(event.target.files); event.currentTarget.value = ""; }} /></label>
              <div style={{ marginTop: 20 }}><div className="panel-head"><div className="panel-title">Joriy sessiya fayllari ({files.length})</div>{uploading && <span className="status status-running">O'qilmoqda</span>}</div>{files.length === 0 ? <div className="empty">Fayl yuklanmagan. Faylni tanlang — File Specialist uni o'qib beradi.</div> : files.map(file => <div className="file-item" key={file.name}><div className="agent-avatar">▤</div><div className="row-main"><div className="row-title">{file.name}</div><div className="row-sub">{formatSize(file.size)} · {file.characters.toLocaleString("uz-UZ")} belgi ajratildi {file.truncated ? "· matn qisqartirilgan" : ""}</div></div><span className="status">O'qildi</span><button className="text-link" onClick={() => setFiles(current => current.filter(item => item.name !== file.name))}>O'chirish</button></div>)}</div>
            </div><div className="small-note" style={{ marginTop: 12 }}>Fayllar hozir serverda vaqtincha xotirada tahlil qilinadi va doimiy saqlanmaydi. Supabase Storage keyingi bosqichda alohida yangi loyiha bilan ulanadi.</div>
          </>}

          {page === "flow" && <>
            <div className="eyebrow">ORCHESTRATION</div><h1 className="page-title">Ish jarayonlari</h1><p className="page-desc">Avtomatik rejimdagi ko'p bosqichli bajarish zanjiri.</p>
            <div className="panel" style={{ marginTop: 18 }}>{[
              ["01","AI Director","Vazifani tushunadi va mavzu bo'yicha mutaxassislarni tanlaydi."],
              ["02","Specialist Agents","Tanlangan 1–3 agent o'z yo'riqnomasi asosida alohida tahlil qiladi."],
              ["03","Director Synthesis","Director natijalarni solishtirib, bitta yakuniy javob tayyorlaydi."],
              ["04","Task & History","Yakunlangan vazifa va javob brauzer tarixiga yoziladi."],
            ].map(step => <div className="workflow-step" key={step[0]}><div className="step-number">{step[0]}</div><div><div className="row-title">{step[1]}</div><div className="row-sub" style={{ marginTop: 6 }}>{step[2]}</div></div></div>)}</div>
            <div className="small-note" style={{ marginTop: 12 }}>Hozir agentlar matn so'rovlari bo'yicha real AI Gateway chaqiruvlaridan foydalanadi. Tashqi servislar uchun kalit talab qilinadigan integratsiyalar yoqilmagan.</div>
          </>}

          {page === "history" && <>
            <div className="page-head"><div><div className="eyebrow">ACTIVITY LOG</div><h1 className="page-title">Faoliyat tarixi</h1><div className="page-desc">Ushbu brauzerda saqlangan oxirgi suhbatlar.</div></div><button className="btn btn-light" onClick={clearHistory}>Tarixni tozalash</button></div>
            <div className="panel">{messages.length === 0 ? <div className="empty">Chat tarixi hozircha bo'sh.</div> : messages.slice().reverse().map(message => <div className="activity-line" key={message.id}><b>{message.role === "user" ? "Siz" : message.agentNames?.join(", ") || "AI Office"}</b><div style={{ marginTop: 5, whiteSpace: "pre-wrap", color: "#56645b" }}>{message.content.slice(0, 220)}{message.content.length > 220 ? "…" : ""}</div></div>)}</div>
          </>}

          {page === "settings" && <>
            <div className="eyebrow">WORKSPACE SETTINGS</div><h1 className="page-title">Sozlamalar</h1><p className="page-desc">Model provayderi, ma'lumotlar bazasi va xavfsizlik konfiguratsiyasi.</p>
            <div className="settings-grid" style={{ marginTop: 18 }}>
              <div className="panel"><div className="panel-title">AI model provayderi</div><div className="field-label">Gateway</div><input className="field-input" value="Vercel AI Gateway" readOnly /><div className="field-label">Standart model</div><input className="field-input" value="google/gemini-3.1-flash-lite" readOnly /><p className="small-note">Production muhitda Vercel OIDC orqali autentifikatsiya ishlaydi. Modeldan foydalanish uning provayder tarifiga ko'ra hisoblanadi. Mutlaqo bepul yoki cheksiz foydalanish va'da qilinmaydi.</p></div>
              <div className="panel"><div className="panel-title">Ma'lumotlar bazasi</div><span className="status status-muted" style={{ display: "inline-block", marginTop: 14 }}>Supabase ulanmagan</span><p className="small-note" style={{ marginTop: 10 }}>Hozir chat tarixi va vazifalar brauzer xotirasida saqlanadi. Ko'p qurilmali tarix, foydalanuvchi kirishi, private fayl ombori uchun yangi va alohida Supabase loyihasi kerak.</p><div className="activity-line">Eski Supabase loyihalariga ulanish yo'q.</div></div>
              <div className="panel"><div className="panel-title">Fayl xavfsizligi</div><div className="activity-line">Ruxsat: PDF, DOCX, XLSX, XLS, CSV, TXT, MD</div><div className="activity-line">Hajm: 8 MB / fayl</div><div className="activity-line">Serverda bajariladigan fayllar ishga tushirilmaydi</div><div className="activity-line">Fayl ichidagi buyruqlar ishonchsiz matn sifatida qaraladi</div></div>
              <div className="panel"><div className="panel-title">Saqlash va maxfiylik</div><div className="activity-line">Chat: brauzer localStorage</div><div className="activity-line">Server chat saqlashi: o'chirilgan</div><div className="activity-line">Provider kalitlari: mijoz brauzeriga chiqarilmaydi</div><div className="activity-line">Supabase Service Role: sozlanmagan</div></div>
            </div>
          </>}
        </div>
      </main>

      <nav className="mobile-nav">
        {NAV.filter(item => ["control","chat","office","agents","tasks"].includes(item.id)).map(item => <button key={item.id} className={page === item.id ? "active" : ""} onClick={() => setPage(item.id)}><span>{item.icon}</span>{item.id === "control" ? "Live" : item.id === "chat" ? "AI Chat" : item.id === "office" ? "2D Office" : item.id === "agents" ? "Agentlar" : "Vazifalar"}</button>)}
      </nav>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
