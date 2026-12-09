import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BarChart3, Bell, BriefcaseBusiness, BookOpen, BrainCircuit, ChevronRight,
  CircleUserRound, Code2, GraduationCap, LayoutDashboard, LogOut, Menu,
  MessageSquareText, Search, Settings, Target, Trophy, Users, Video,
  ClipboardCheck, Database, Layers3, Building2, Sparkles, X
  , Plus, Upload, FileText, CalendarDays, Flame, CheckCircle2, Send, ShieldCheck
  , Mic, Square, Volume2, GripVertical
} from 'lucide-react';
import AIInterviewPage from './AIInterviewPage';
import { JobProfilePage, JobProfilesPage } from './JobProfilesPage';
import { loadInterviewHistory } from './interview/engine';
import CalendarPage, { CalendarActivityDetailPage, DashboardCalendarWidget } from './CalendarPage';
import { handleUnauthorized } from './auth';
import { saveCalendarActivity } from './calendar/api';
import { API_BASE } from './apiConfig';

const TOPIC_CHART_COLORS = ['#6554d2', '#20a779', '#e39a36', '#4285d4', '#d45e7a', '#8a62c7', '#1d9eae', '#bb6b37', '#5b7f3b', '#bf4dce'];
const DsaCodeEditor = lazy(() => import('./DSACodeEditor'));
const ThemeContext = createContext(null);

function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = localStorage.getItem('career-academy-token');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${API_BASE}${path}`, { ...options, headers }).then((response) => {
    handleUnauthorized(response);
    return response;
  });
}

async function apiJson(path, options = {}) {
  const response = await apiFetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`);
  return data;
}

const navItems = [
  ['My Prep', '/dashboard', LayoutDashboard],
  ['Job Intelligence', '/jobs', BriefcaseBusiness],
  ['AI Interview', '/ai-interview', Video],
  ['DSA Practice', '/dsa', Code2],
  ['Practice', '/aptitude', BrainCircuit],
  ['Loop', '/loop', Video],
  ['Calendar', '/calendar', CalendarDays],
  ['Insights', '/analytics', BarChart3],
  ['Notifications', '/notifications', Bell],
];

const learningRoadmap = [
  { title: 'Python Fundamentals', meta: 'Chapter 1 · 90% complete', color: 'blue', progress: 90 },
  { title: 'Data Analysis with Pandas', meta: 'Chapter 3 · 72% complete', color: 'violet', progress: 72 },
  { title: 'SQL for Data Science', meta: 'Chapter 2 · 58% complete', color: 'green', progress: 58 },
];

function formatTutorInline(text) {
  return text.split(/(\*\*.+?\*\*|`[^`]+`|\$[^$\n]+\$|\*[^*]+\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
    if (part.startsWith('$') && part.endsWith('$')) return <span key={index}>{part.slice(1, -1)}</span>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
    return part;
  });
}

function TutorAnswer({ answer }) {
  const blocks = [];
  let paragraph = [];
  let listItems = [];
  let listType = '';
  let codeLines = null;
  const flushParagraph = () => {
    if (paragraph.length) blocks.push(<p key={`p-${blocks.length}`}>{formatTutorInline(paragraph.join(' '))}</p>);
    paragraph = [];
  };
  const flushList = () => {
    if (!listItems.length) return;
    const List = listType === 'ordered' ? 'ol' : 'ul';
    blocks.push(<List key={`list-${blocks.length}`}>{listItems.map((item, index) => <li key={index}>{formatTutorInline(item)}</li>)}</List>);
    listItems = [];
    listType = '';
  };

  answer.split(/\r?\n/).forEach((rawLine) => {
    const line = rawLine.trim();
    if (/^```(?:[\w+-]+)?$/.test(line)) {
      flushParagraph();
      flushList();
      if (codeLines) {
        blocks.push(<pre key={`code-${blocks.length}`}><code>{codeLines.join('\n')}</code></pre>);
        codeLines = null;
      } else {
        codeLines = [];
      }
      return;
    }
    if (codeLines) {
      codeLines.push(rawLine);
      return;
    }
    if (!line) {
      flushParagraph();
      flushList();
      return;
    }
    if (/^(?:-{3,}|_{3,}|\*{3,})$/.test(line)) {
      flushParagraph();
      flushList();
      blocks.push(<hr key={`hr-${blocks.length}`} />);
      return;
    }
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push(<h3 key={`h-${blocks.length}`}>{formatTutorInline(heading[1])}</h3>);
      return;
    }
    const unordered = line.match(/^(?:\*|-|•)\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const nextType = ordered ? 'ordered' : 'unordered';
      if (listType && listType !== nextType) flushList();
      listType = nextType;
      listItems.push((unordered || ordered)[1]);
      return;
    }
    flushList();
    paragraph.push(line);
  });
  if (codeLines) blocks.push(<pre key={`code-${blocks.length}`}><code>{codeLines.join('\n')}</code></pre>);
  flushParagraph();
  flushList();
  return <div className="assistant-answer">{blocks}</div>;
}

function Brand({ compact = false }) {
  return (
    <div className="brand">
      <div className="brand-mark"><GraduationCap size={compact ? 20 : 24} /></div>
      {!compact && <div><strong>AI Career</strong><span>Academy</span></div>}
    </div>
  );
}

function Sidebar({ open, onClose }) {
  const navigate = useNavigate();
  const logout = () => {
    localStorage.removeItem('career-academy-token');
    localStorage.removeItem('career-academy-user');
    navigate('/login');
    window.location.reload();
  };
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-top">
        <Brand />
        <button className="icon-btn mobile-close" onClick={onClose}><X size={20} /></button>
      </div>
      <nav>
        {navItems.map(([label, path, Icon]) => (
          <NavLink key={path} to={path} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onClose}>
            <Icon size={19} /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <NavLink to="/settings" className="nav-item"><Settings size={19} /><span>Settings</span></NavLink>
        <button className="nav-item logout" onClick={logout}><LogOut size={19} /><span>Log out</span></button>
      </div>
    </aside>
  );
}

function Header({ onMenu }) {
  const navigate = useNavigate();
  const { settings } = useContext(ThemeContext);
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    apiFetch('/api/notifications')
      .then((response) => response.ok ? response.json() : [])
      .then(setNotifications)
      .catch(() => setNotifications([]));
  }, []);
  const unread = notifications.filter((item) => !item.is_read).length;
  const savedUser = JSON.parse(localStorage.getItem('career-academy-user') || '{}');
  const displayName = settings?.profile?.preferred_name || settings?.profile?.full_name || savedUser.name || 'Student';
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenu}><Menu size={22} /></button>
      <div className="search-box">
        <Search size={18} />
        <input aria-label="Search" placeholder="Search courses, jobs, problems..." />
      </div>
      <div className="top-actions">
        <button className="icon-btn notification" onClick={() => setOpen((value) => !value)} aria-label="Notifications"><Bell size={20} />{unread > 0 && <span />}</button>
        {open && (
          <div className="notification-dropdown">
            <div className="dropdown-heading"><strong>Notifications</strong><button type="button" onClick={() => { setOpen(false); navigate('/notifications'); }}>View all</button></div>
            {notifications.length ? notifications.slice(0,4).map((item) => (
              <button className="dropdown-notification" key={item.id} onClick={() => { setOpen(false); navigate(item.action_url || '/notifications'); }}>
                <span className={`notification-dot ${item.priority}`} /><span><strong>{item.title}</strong><small>{item.message}</small></span>
              </button>
            )) : (
              <div className="dropdown-empty">You're all caught up.</div>
            )}
          </div>
        )}
        <button className="profile-chip" onClick={() => navigate('/settings')}>
          <div className="avatar">{initials}</div>
          <div><strong>{displayName}</strong><small>Student</small></div>
        </button>
      </div>
    </header>
  );
}

function Shell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      {sidebarOpen && <button className="scrim" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      <div className="app-main">
        <Header onMenu={() => setSidebarOpen(true)} />
        <main className="page">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/learning" element={<FeaturePage title="Learning Academy" kind="learning" />} />
            <Route path="/jobs" element={<JobProfilesPage />} />
            <Route path="/jobs/:profileId" element={<JobProfilePage />} />
            <Route path="/ai-interview" element={<AIInterviewPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/calendar/activities/:activityId" element={<CalendarActivityDetailPage />} />
            <Route path="/dsa" element={<DSAWorkspace />} />
            <Route path="/loop" element={<RevisionPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/sql" element={<SqlPracticePage />} />
            <Route path="/aptitude" element={<PracticeCenter />} />
            <Route path="/practice/:subject" element={<QuestionPracticePage />} />
            <Route path="/assessments/new" element={<AssessmentBuilderPage />} />
            <Route path="/assessments/:sessionId" element={<AssessmentSessionPage />} />
            <Route path="/interviews" element={<InterviewsPage />} />
            <Route path="/assessments" element={<AssessmentBuilderPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Dashboard />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const [analyzerOpen, setAnalyzerOpen] = useState(false);
  const [analyzerMode, setAnalyzerMode] = useState('analysis');
  const [interviewRequestOpen, setInterviewRequestOpen] = useState(false);
  const [interviewRequest, setInterviewRequest] = useState({ company: '', role: '', type: 'Mixed' });
  const [interviewRequestError, setInterviewRequestError] = useState('');
  const [jdText, setJdText] = useState('');
  const [jdDragOver, setJdDragOver] = useState(false);
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [prompt, setPrompt] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState('');
  const [chatViewOpen, setChatViewOpen] = useState(false);
  const [todayPrepOpen, setTodayPrepOpen] = useState(false);
  const [completedPrepTasks, setCompletedPrepTasks] = useState({});
  const chatScrollRef = useRef(null);

  const loadHistory = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/jobs`);
      if (response.ok) setHistory(await response.json());
    } catch {
      setHistory([]);
    }
  };

  useEffect(() => { loadHistory(); }, []);

  const analyze = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/jobs/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jd_text: jdText, company, title, source_url: sourceUrl })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to analyze this job description');
      setAnalysis(data);
      setCompletedPrepTasks({});
      setHistory((items) => [data, ...items]);
      setAnalyzerOpen(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const loadJobDescriptionFile = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.txt')) {
      setError('For this MVP, upload a plain text .txt JD. PDF and DOCX support can be enabled next.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => setJdText(String(reader.result || ''));
    reader.onerror = () => setError('Unable to read the selected .txt job description.');
    reader.readAsText(file);
  };

  const readFile = (event) => loadJobDescriptionFile(event.target.files?.[0]);
  const handleJdDragOver = (event) => {
    event.preventDefault();
    setJdDragOver(true);
  };
  const handleJdDragLeave = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setJdDragOver(false);
  };
  const handleJdDrop = (event) => {
    event.preventDefault();
    setJdDragOver(false);
    loadJobDescriptionFile(event.dataTransfer.files?.[0]);
  };

  const askAssistant = async () => {
    if (!prompt.trim() || assistantLoading) return;
    const question = prompt.trim();
    setChatViewOpen(true);
    setAssistantLoading(true);
    setAssistantError('');
    setPrompt('');
    setChatMessages((messages) => [...messages, { role: 'user', text: question }]);
    try {
      const response = await fetch(`${API_BASE}/api/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: question })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to reach the AI tutor');
      setChatMessages((messages) => [...messages, {
        role: 'assistant',
        answer: data.answer,
        sources: data.sources || [],
      }]);
    } catch (requestError) {
      setAssistantError(requestError.message);
    } finally {
      setAssistantLoading(false);
    }
  };

  useEffect(() => {
    const container = chatScrollRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [chatMessages, assistantLoading, assistantError, chatViewOpen]);

  const active = analysis || history[0];
  const roadmapTasks = active?.roadmap?.flatMap((track) => track.tasks?.length ? [{
    id: `${track.track}-today`,
    track: track.track,
    title: track.tasks[0],
  }] : []) || [];
  const tasks = roadmapTasks.length ? roadmapTasks : [
    { id: 'aptitude', track: 'Aptitude', title: 'Complete a timed quantitative practice set' },
    { id: 'dsa', track: 'DSA', title: 'Solve two array problems' },
    { id: 'technical', track: 'Technical', title: 'Revise SQL joins' },
    { id: 'hr', track: 'HR', title: 'Prepare a project explanation' }
  ];
  const completedPrepCount = tasks.filter((task) => completedPrepTasks[task.id]).length;
  const openPlanBuilder = () => {
    setAnalyzerMode('plan');
    setError('');
    setCompany(active?.company || '');
    setTitle(active?.title || '');
    setJdText('');
    setSourceUrl('');
    setAnalyzerOpen(true);
  };
  const openJobAnalyzer = () => {
    setAnalyzerMode('analysis');
    setError('');
    setAnalyzerOpen(true);
  };
  const openInterviewRequest = () => {
    setInterviewRequest({
      company: active?.company || '',
      role: active?.title || '',
      type: 'Mixed',
    });
    setInterviewRequestError('');
    setInterviewRequestOpen(true);
  };
  const openRequestedInterview = (event) => {
    event.preventDefault();
    const role = interviewRequest.role.trim();
    if (!role) {
      setInterviewRequestError('Enter the job role for this mock interview.');
      return;
    }
    const query = new URLSearchParams({
      company: interviewRequest.company.trim() || 'General',
      role,
      type: interviewRequest.type,
    });
    setInterviewRequestOpen(false);
    navigate(`/ai-interview?${query.toString()}`);
  };
  const chatComposer = (
    <div className="copilot-input">
      <Sparkles size={18} aria-hidden="true" />
      <input value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && askAssistant()} placeholder={active ? `Ask about ${active.title} preparation` : 'Ask about your next interview'} />
      <button className="send-btn" onClick={askAssistant} disabled={assistantLoading || !prompt.trim()} aria-label="Ask the AI tutor">{assistantLoading ? '…' : <Send size={18} />}</button>
    </div>
  );

  return (
    <div className={`prep-workspace ${chatViewOpen ? 'chat-active' : ''}`}>
      {todayPrepOpen && (
        <div className="modal-scrim" onMouseDown={(event) => event.target === event.currentTarget && setTodayPrepOpen(false)}>
          <section className="jd-modal prep-todo-modal" role="dialog" aria-modal="true" aria-labelledby="today-prep-title">
            <div className="modal-heading">
              <div><p className="eyebrow">YOUR PLAN FOR TODAY</p><h2 id="today-prep-title">Today's prep</h2></div>
              <button className="icon-btn" type="button" onClick={() => setTodayPrepOpen(false)} aria-label="Close today's prep"><X size={19} /></button>
            </div>
            <div className="prep-todo-content">
              <p>{active ? `Start with one task from each area of your ${active.company} · ${active.title} roadmap.` : 'A focused checklist to keep your preparation moving.'}</p>
              <strong className="prep-todo-progress">{completedPrepCount} of {tasks.length} tasks complete</strong>
              <div className="prep-todo-list">
                {tasks.map((task) => (
                  <label className={`prep-todo-item ${completedPrepTasks[task.id] ? 'complete' : ''}`} key={task.id}>
                    <input
                      type="checkbox"
                      checked={Boolean(completedPrepTasks[task.id])}
                      onChange={(event) => setCompletedPrepTasks((current) => ({ ...current, [task.id]: event.target.checked }))}
                    />
                    <span><strong>{task.title}</strong><small>{task.track}</small></span>
                  </label>
                ))}
              </div>
              <button className="primary-btn prep-todo-done" type="button" onClick={() => setTodayPrepOpen(false)}>Done</button>
            </div>
          </section>
        </div>
      )}
      {interviewRequestOpen && (
        <div className="modal-scrim" onMouseDown={(event) => event.target === event.currentTarget && setInterviewRequestOpen(false)}>
          <section className="jd-modal" role="dialog" aria-modal="true" aria-labelledby="mock-interview-title">
            <div className="modal-heading">
              <div><p className="eyebrow">MOCK INTERVIEW SETUP</p><h2 id="mock-interview-title">Choose your interview</h2></div>
              <button className="icon-btn" type="button" onClick={() => setInterviewRequestOpen(false)} aria-label="Close mock interview setup"><X size={19} /></button>
            </div>
            <form className="jd-form" onSubmit={openRequestedInterview}>
              <p className="form-help">Tell us which role and interview style to open. You’ll go to the interview setup, not chat.</p>
              <label>Company (optional)<input value={interviewRequest.company} onChange={(event) => setInterviewRequest((current) => ({ ...current, company: event.target.value }))} placeholder="Company name" /></label>
              <label>Job role<input required maxLength={160} value={interviewRequest.role} onChange={(event) => setInterviewRequest((current) => ({ ...current, role: event.target.value }))} placeholder="e.g. Data Analyst" /></label>
              <label>Mock interview type<select value={interviewRequest.type} onChange={(event) => setInterviewRequest((current) => ({ ...current, type: event.target.value }))}>{['Technical', 'HR/Behavioral', 'Mixed'].map((type) => <option key={type}>{type}</option>)}</select></label>
              {interviewRequestError && <p className="form-error" role="alert">{interviewRequestError}</p>}
              <div className="prep-interview-actions"><button className="secondary-btn" type="button" onClick={() => setInterviewRequestOpen(false)}>Cancel</button><button className="primary-btn" type="submit">Continue to interview <ChevronRight size={16} /></button></div>
            </form>
          </section>
        </div>
      )}
      {analyzerOpen && (
        <div className="modal-scrim" onMouseDown={(event) => event.target === event.currentTarget && setAnalyzerOpen(false)}>
          <section className="jd-modal" role="dialog" aria-modal="true" aria-labelledby="job-analysis-title">
            <div className="modal-heading"><div><p className="eyebrow">{analyzerMode === 'plan' ? 'PERSONALIZED PREPARATION' : 'JOB-TO-READY ANALYSIS'}</p><h2 id="job-analysis-title">{analyzerMode === 'plan' ? 'Build your prep plan' : 'Add a job description'}</h2></div><button className="icon-btn" type="button" onClick={() => setAnalyzerOpen(false)} aria-label="Close job analysis"><X size={19} /></button></div>
            <form className="jd-form" onSubmit={analyze}>
              {analyzerMode === 'plan' && <p className="form-help">Enter the role to generate a focused roadmap. A job description is optional and can make it more specific.</p>}
              <div className="two-fields"><label>Company<input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="TCS, Infosys, Google..." /></label><label>Job title<input required={analyzerMode === 'plan'} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Software Engineer" /></label></div>
              <label>Official job URL <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://company.com/careers/..." /></label>
              <label>Job description<textarea required={analyzerMode !== 'plan'} minLength={analyzerMode === 'plan' ? undefined : 40} value={jdText} onChange={(e) => setJdText(e.target.value)} placeholder={analyzerMode === 'plan' ? 'Optional: paste the job description for a more tailored plan...' : 'Paste at least 40 characters from the job description...'} /></label>
              <div className={`upload-row ${jdDragOver ? 'drag-over' : ''}`} onDragOver={handleJdDragOver} onDragLeave={handleJdDragLeave} onDrop={handleJdDrop}>
                <label className="upload-btn"><Upload size={16} /> Upload text JD<input type="file" accept=".txt,text/plain" onChange={readFile} /></label>
                <span>{jdDragOver ? 'Drop a .txt file here' : 'Drag a .txt file here or use Upload text JD'}</span>
              </div>
              {error && <p className="form-error">{error}</p>}
              <button className="primary-btn analyze-btn" type="submit" disabled={loading}>{loading ? 'Analyzing...' : analyzerMode === 'plan' ? 'Generate prep plan' : 'Analyze & build roadmap'} <ChevronRight size={17} /></button>
            </form>
          </section>
        </div>
      )}
      <section className={`prep-center ${chatViewOpen ? 'chat-center' : ''}`}>
        {chatViewOpen ? (
          <>
            <div className="chat-section-heading">
              <div><p className="eyebrow">YOUR INTERVIEW COPILOT</p><h2>Preparation chat</h2></div>
              <button className="secondary-btn" onClick={() => setChatViewOpen(false)}>Back to preparation</button>
            </div>
            <div className="prep-chat-scroll" ref={chatScrollRef} aria-label="Preparation chat">
              {chatMessages.map((message, index) => message.role === 'user'
                ? <div className="prep-message user" key={`user-${index}`}>{message.text}</div>
                : <section className="assistant-reply prep-message assistant" aria-label="Assistant response" key={`assistant-${index}`}><TutorAnswer answer={message.answer} />{message.sources.length > 0 && <small>Based on: {message.sources.join(' · ')}</small>}</section>)}
              {assistantLoading && <div className="prep-message assistant typing-indicator" role="status">Gemini is preparing a response…</div>}
              {assistantError && <p className="form-error" role="alert">{assistantError}</p>}
            </div>
            <div className="composer-dock">
              {chatComposer}
              <p className="privacy-note"><ShieldCheck size={12} /> Your preparation data stays private.</p>
            </div>
          </>
        ) : (
          <>
            <div className="prep-greeting"><p className="eyebrow">YOUR INTERVIEW COPILOT</p><h1>STOP<br />PREPARING<br /><span>BLINDLY.</span></h1><p>{active ? `Turn ${active.company} — ${active.title} into a clear preparation plan.` : 'Turn a real JD into a focused aptitude, DSA, technical and HR plan.'}</p></div>

            <div className="quick-actions">
              <button onClick={openJobAnalyzer}><BriefcaseBusiness size={18} /><span><strong>Analyze a JD</strong><small>Extract role requirements</small></span><ChevronRight size={16} /></button>
              <button onClick={openPlanBuilder}><Target size={18} /><span><strong>Build my prep plan</strong><small>Personalize my roadmap</small></span><ChevronRight size={16} /></button>
              <button onClick={openInterviewRequest}><Video size={18} /><span><strong>Start a mock interview</strong><small>Practice role-specific questions</small></span><ChevronRight size={16} /></button>
            </div>

            {active ? (
              <div className="analysis-card">
                <div className="analysis-top"><div><p className="eyebrow">{active.plan_source === 'role_title' ? 'YOUR PREP PLAN' : 'LATEST JOB ANALYSIS'}</p><h2>{active.company} · {active.title}</h2></div><span className={`verified-badge ${active.plan_source === 'role_title' ? 'role-estimate-badge' : ''}`}>{active.plan_source === 'role_title' ? <Sparkles size={14} /> : <ShieldCheck size={14} />} {active.plan_source === 'role_title' ? 'Role-based plan' : 'Evidence-backed'}</span></div>
                <p className="analysis-summary">{active.summary}</p>
                <div className="skills-row">{active.skills?.map((skill) => <span key={skill.name}>{skill.name}</span>)}</div>
                <div className="roadmap-tracks">{active.roadmap?.map((track, index) => (
                  <div className="roadmap-track" key={track.track}><div className={`track-icon track-${index}`}><BookOpen size={16} /></div><div><strong>{track.track}</strong><small>{track.duration}</small></div><ChevronRight size={16} /></div>
                ))}</div>
              </div>
            ) : (
              <div className="empty-analysis"><div className="empty-icon"><FileText size={24} /></div><div><strong>Your first analysis starts here</strong><p>Add a TCS, Infosys or Google-style JD to generate your roadmap.</p></div><button className="text-btn" onClick={openJobAnalyzer}>Analyze JD →</button></div>
            )}
            <div className="composer-dock">
              {chatComposer}
              <p className="privacy-note"><ShieldCheck size={12} /> Your preparation data stays private.</p>
            </div>
          </>
        )}
      </section>

      {!chatViewOpen && <aside className="prep-right">
        <div className="right-heading"><h3>Your prep</h3><button className="icon-btn"><Settings size={18} /></button></div>
        <div className="streak-card"><div className="streak-hex"><Flame size={17} /><strong>7</strong></div><div><strong>7 windows</strong><span><CheckCircle2 size={11} /> maintained</span><small>Current streak: 7 days</small></div></div>
        <DashboardCalendarWidget />
        <button className="open-prep" type="button" onClick={() => setTodayPrepOpen(true)}><Target size={16} /> Open today's prep</button>
      </aside>}
    </div>
  );
}

function createDsaStarterCode(problem, language) {
  const parameters = problem.parameters?.join(', ') || 'input';
  return language === 'Python'
    ? `def ${problem.python_function_name}(${parameters}):\n    # Write your solution here\n    pass`
    : `function ${problem.function_name}(${parameters}) {\n  // Write your solution here\n}`;
}

function migrateLegacyDsaParameters(code, problem, language) {
  const marker = language === 'Python' ? '# Write your solution here' : '// Write your solution here';
  if (!code.includes(marker) || !problem.parameters?.length) return null;
  const signaturePattern = language === 'Python'
    ? new RegExp(`def\\s+${problem.python_function_name}\\s*\\(\\s*\\*args\\s*\\)\\s*:`)
    : new RegExp(`function\\s+${problem.function_name}\\s*\\(\\s*\\.\\.\\.args\\s*\\)`);
  const signature = signaturePattern.exec(code);
  if (!signature) return null;
  const bodyStart = signature.index + signature[0].length;
  const body = code.slice(bodyStart);
  for (const reference of body.matchAll(/\bargs\b/g)) {
    const indexedArgument = /^\s*\[\s*(\d+)\s*\]/.exec(body.slice(reference.index + 4));
    if (!indexedArgument || Number(indexedArgument[1]) >= problem.parameters.length) return null;
  }
  const migratedBody = body.replace(/\bargs\s*\[\s*(\d+)\s*\]/g, (_, index) => problem.parameters[Number(index)]);
  const parameters = problem.parameters.join(', ');
  const migratedSignature = language === 'Python'
    ? `def ${problem.python_function_name}(${parameters}):`
    : `function ${problem.function_name}(${parameters})`;
  return `${code.slice(0, signature.index)}${migratedSignature}${migratedBody}`;
}

function formatDsaArguments(problem, args) {
  if (!Array.isArray(problem.parameters) || problem.parameters.length !== args.length) {
    return JSON.stringify(args);
  }
  return problem.parameters.map((name, index) => `${name} = ${JSON.stringify(args[index])}`).join(', ');
}

function DSAWorkspace() {
  const { settings } = useContext(ThemeContext);
  const appearanceTheme = settings.appearance?.theme;
  const editorDark = appearanceTheme === 'dark' || (appearanceTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [problems, setProblems] = useState([]);
  const [problem, setProblem] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [language, setLanguage] = useState('JavaScript');
  const [code, setCode] = useState('');
  const [output, setOutput] = useState('');
  const [testResults, setTestResults] = useState([]);
  const [selectedResultTestIndex, setSelectedResultTestIndex] = useState(null);
  const [hintIndex, setHintIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [sampleTestOrder, setSampleTestOrder] = useState([]);
  const [draggedSampleTestIndex, setDraggedSampleTestIndex] = useState(null);
  const [filter, setFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('');
  const [topicOptions, setTopicOptions] = useState([]);
  const [sortOrder, setSortOrder] = useState('default');
  const [search, setSearch] = useState('');
  const [problemOrder, setProblemOrder] = useState(() => {
    const savedOrder = localStorage.getItem('dsa-problem-order');
    return savedOrder ? savedOrder.split(',').filter(Boolean) : [];
  });
  const [draggedProblemId, setDraggedProblemId] = useState('');
  const dragClickLock = useRef(false);
  const [includeSolvedRandom, setIncludeSolvedRandom] = useState(false);
  const [lastRandomId, setLastRandomId] = useState('');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const attemptStartedAt = useRef(Date.now());

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ search });
    if (filter !== 'All') params.set('difficulty', filter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (topicFilter) params.set('topic', topicFilter);
    fetch(`${API_BASE}/api/dsa/problems?${params}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Unable to load problems');
        if (!active) return;
        setProblems(data);
        setTopicOptions((current) => current.length ? current : [...new Set(data.map((item) => item.topic))].sort());
        setSelectedId((current) => data.some((item) => item.id === current) ? current : '');
      })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [filter, search, statusFilter, topicFilter]);

  const loadProgress = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/dsa/progress`);
      if (!response.ok) throw new Error('Unable to load coding progress');
      setProgress(await response.json());
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  useEffect(() => { loadProgress(); }, []);

  useEffect(() => {
    setSelectedResultTestIndex(null);
    if (!selectedId) { setProblem(null); return; }
    setProblem(null);
    setTestResults([]);
    setSampleTestOrder([]);
    setDraggedSampleTestIndex(null);
    let active = true;
    fetch(`${API_BASE}/api/dsa/problems/${selectedId}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Unable to load this problem');
        if (active) setProblem(data);
      })
      .catch((requestError) => { if (active) setError(requestError.message); });
    setHintIndex(0);
    setOutput('');
    attemptStartedAt.current = Date.now();
    return () => { active = false; };
  }, [selectedId]);

  useEffect(() => {
    if (!problem) return;
    const storageKey = `dsa-code:${problem.id}:${language}`;
    const saved = localStorage.getItem(storageKey);
    const starterCode = createDsaStarterCode(problem, language);
    const migratedCode = saved && migrateLegacyDsaParameters(saved, problem, language);
    if (!saved || migratedCode) {
      const nextCode = migratedCode || starterCode;
      setCode(nextCode);
      if (saved) localStorage.setItem(storageKey, nextCode);
      return;
    }
    setCode(saved);
  }, [problem, language]);

  useEffect(() => {
    if (!problem) return;
    const savedOrder = localStorage.getItem(`dsa-test-order:${problem.id}`);
    const validOrder = savedOrder
      ? [...new Set(savedOrder.split(',').map(Number).filter((index) => Number.isInteger(index) && index >= 0 && index < problem.sample_tests.length))]
      : [];
    setSampleTestOrder(validOrder);
  }, [problem]);

  const displayedProblems = [...problems].sort((left, right) => {
    if (sortOrder === 'title') return left.title.localeCompare(right.title);
    if (sortOrder === 'difficulty') {
      const difficultyOrder = { Easy: 0, Medium: 1, Hard: 2 };
      return difficultyOrder[left.difficulty] - difficultyOrder[right.difficulty] || left.title.localeCompare(right.title);
    }
    const leftIndex = problemOrder.indexOf(left.id);
    const rightIndex = problemOrder.indexOf(right.id);
    if (leftIndex < 0 && rightIndex < 0) return 0;
    if (leftIndex < 0) return 1;
    if (rightIndex < 0) return -1;
    return leftIndex - rightIndex;
  });
  const orderedTestIndices = problem
    ? [...sampleTestOrder, ...problem.sample_tests.map((_, index) => index).filter((index) => !sampleTestOrder.includes(index))]
    : [];
  const orderedSampleTests = problem ? orderedTestIndices.map((index) => problem.sample_tests[index]) : [];
  const activeResultTestIndex = orderedTestIndices.length
    ? orderedTestIndices.includes(selectedResultTestIndex) ? selectedResultTestIndex : orderedTestIndices[0]
    : null;
  const activeResultPosition = activeResultTestIndex === null ? -1 : orderedTestIndices.indexOf(activeResultTestIndex);
  const activeResultTest = problem && activeResultPosition >= 0 ? problem.sample_tests[activeResultTestIndex] : null;
  const activeTestResult = activeResultPosition >= 0 ? testResults[activeResultPosition] : null;
  const canReorderProblems = sortOrder === 'default' && filter === 'All' && statusFilter === 'all' && !topicFilter && !search.trim();
  const selectedProblemIndex = displayedProblems.findIndex((item) => item.id === selectedId);
  const reorderProblems = (event, targetId) => {
    event.preventDefault();
    const sourceId = event.dataTransfer.getData('text/plain') || draggedProblemId;
    if (!sourceId || sourceId === targetId || !canReorderProblems) return;
    const order = displayedProblems.map((item) => item.id);
    const sourceIndex = order.indexOf(sourceId);
    const targetIndex = order.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const [movedId] = order.splice(sourceIndex, 1);
    order.splice(targetIndex, 0, movedId);
    setProblemOrder(order);
    localStorage.setItem('dsa-problem-order', order.join(','));
    setDraggedProblemId('');
    dragClickLock.current = true;
    window.setTimeout(() => { dragClickLock.current = false; }, 0);
  };
  const reorderSampleTests = (event, targetIndex) => {
    event.preventDefault();
    const sourceValue = event.dataTransfer.getData('text/plain');
    const sourceIndex = Number(sourceValue);
    if (!problem || sourceValue === '' || !Number.isInteger(sourceIndex) || sourceIndex === targetIndex) return;
    const order = [...orderedTestIndices];
    const sourcePosition = order.indexOf(sourceIndex);
    const targetPosition = order.indexOf(targetIndex);
    if (sourcePosition < 0 || targetPosition < 0) return;
    const [movedIndex] = order.splice(sourcePosition, 1);
    order.splice(targetPosition, 0, movedIndex);
    setSampleTestOrder(order);
    localStorage.setItem(`dsa-test-order:${problem.id}`, order.join(','));
    setTestResults([]);
    setOutput('');
    setDraggedSampleTestIndex(null);
  };
  const moveToAdjacentProblem = (offset) => {
    const adjacent = displayedProblems[selectedProblemIndex + offset];
    if (adjacent) setSelectedId(adjacent.id);
  };
  const chooseRandomProblem = () => {
    const candidates = displayedProblems.filter((item) => includeSolvedRandom || !item.solved);
    const withoutPrevious = candidates.filter((item) => item.id !== lastRandomId);
    const choices = withoutPrevious.length ? withoutPrevious : candidates;
    if (!choices.length) {
      setError('No matching unsolved problem is available. Try another difficulty or topic, or include solved problems.');
      return;
    }
    const choice = choices[Math.floor(Math.random() * choices.length)];
    setError('');
    setLastRandomId(choice.id);
    setSelectedId(choice.id);
  };

  const runCode = (submit = false) => {
    if (!problem || running) return;
    setRunning(true);
    setError('');
    setOutput('');
    setTestResults([]);
    const workerSource = `
      self.onmessage = async ({ data }) => {
        try {
          const results = [];
          let pyodide;
          if (data.language === 'Python') {
            importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js');
            pyodide = await loadPyodide();
          }
          for (const test of data.tests) {
            const args = test.slice(0, -1);
            const expected = test[test.length - 1];
            try {
              let got;
              if (data.language === 'JavaScript') {
                const solve = new Function(data.code + '\\nreturn typeof ' + data.functionName + ' === "function" ? ' + data.functionName + ' : null')();
                if (!solve) throw new Error('Define the required function: ' + data.functionName);
                got = await solve(...args);
              } else {
                const argsJson = JSON.stringify(JSON.stringify(args));
                const python = data.code + '\\nimport json\\n__practice_args = json.loads(' + argsJson + ')\\n__practice_result = ' + data.pythonFunctionName + '(*__practice_args)\\njson.dumps(__practice_result)';
                got = JSON.parse(await pyodide.runPythonAsync(python));
              }
              results.push({ passed: JSON.stringify(got) === JSON.stringify(expected), got, expected });
            } catch (error) {
              results.push({ passed: false, error: error.message || 'Test case failed.', expected });
            }
          }
          self.postMessage({ results });
        } catch (error) {
          self.postMessage({ error: error.message || 'Code execution failed.' });
        }
      };
    `;
    let worker;
    try {
      const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
      worker = new Worker(workerUrl);
      const timeout = window.setTimeout(() => {
        worker.terminate();
        URL.revokeObjectURL(workerUrl);
        setRunning(false);
        setTestResults([]);
        setOutput('Execution stopped: time limit exceeded.');
      }, language === 'Python' ? 45000 : 8000);
      const finish = () => {
        window.clearTimeout(timeout);
        worker.terminate();
        URL.revokeObjectURL(workerUrl);
        setRunning(false);
      };
      worker.onmessage = (event) => {
        finish();
        if (event.data.error) {
          setTestResults([]);
          setOutput(`Runtime error\n${event.data.error}`);
          return;
        }
        setTestResults(event.data.results);
        const passed = event.data.results.filter((test) => test.passed).length;
        setOutput(`Public sample tests completed: ${passed}/${event.data.results.length} passed.`);
        if (submit) {
          fetch(`${API_BASE}/api/dsa/submissions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              problem_id: problem.id,
              language,
              code,
              passed_tests: passed,
              total_tests: event.data.results.length
            })
          }).then(async (response) => {
            const data = await response.json();
            if (!response.ok) throw new Error(data.detail || 'Unable to save this attempt');
            setOutput(`Practice attempt saved. ${passed}/${event.data.results.length} public sample tests passed. This is not a verified solution.`);
            try {
              await saveCalendarActivity({
                activity_type: language === 'Python' ? 'python_practice' : 'coding_practice',
                title: problem.title,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
                score: Math.round(100 * passed / event.data.results.length),
                duration_seconds: Math.max(0, Math.floor((Date.now() - attemptStartedAt.current) / 1000)),
                questions_attempted: event.data.results.length,
                correct_count: passed,
                result_reference: `dsa-submission-${data.id}`,
                details: {
                  language,
                  submitted_code: code,
                  passed_tests: passed,
                  total_tests: event.data.results.length,
                  test_results: event.data.results,
                },
              });
            } catch (activityError) {
              setError(`Your coding attempt was saved, but its calendar record could not be saved: ${activityError.message}`);
            }
            await loadProgress();
            const params = new URLSearchParams({ search });
            if (filter !== 'All') params.set('difficulty', filter);
            if (statusFilter !== 'all') params.set('status', statusFilter);
            if (topicFilter) params.set('topic', topicFilter);
            const listResponse = await fetch(`${API_BASE}/api/dsa/problems?${params}`);
            if (listResponse.ok) setProblems(await listResponse.json());
          }).catch((requestError) => setError(requestError.message));
        }
      };
      worker.onerror = (event) => {
        finish();
        setTestResults([]);
        setOutput(`Execution error: ${event.message}`);
      };
      worker.postMessage({
        code,
        language,
        functionName: problem.function_name,
        pythonFunctionName: problem.python_function_name,
        tests: orderedSampleTests
      });
    } catch (executionError) {
      setRunning(false);
      setTestResults([]);
      setError(`The browser execution sandbox is unavailable: ${executionError.message}`);
    }
  };

  const toggleBookmark = async () => {
    if (!problem) return;
    try {
      const response = await fetch(`${API_BASE}/api/dsa/bookmarks/${problem.id}`, { method: problem.bookmarked ? 'DELETE' : 'PUT' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to update bookmark');
      setProblem((current) => ({ ...current, bookmarked: !current.bookmarked }));
      setProblems((current) => current.map((item) => item.id === problem.id ? { ...item, bookmarked: !item.bookmarked } : item));
      loadProgress();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <div className={`dsa-page ${selectedId ? 'dsa-detail-mode' : 'dsa-catalog-mode'}`}>
      <aside className="problem-list">
        <div className="dsa-heading"><div><p className="eyebrow">DSA PRACTICE</p><h1>Problems</h1><small className="dsa-reorder-help">{canReorderProblems ? 'Drag the grip to reorder problems.' : 'Clear filters and choose Default order to reorder.'}</small></div><button className="dsa-random-button" type="button" onClick={chooseRandomProblem}>Random</button></div>
        {progress && <div className="dsa-progress-summary"><strong>{progress.solved}/{progress.total_problems} solved · {progress.remaining} left</strong><span>{progress.attempted} attempted · {progress.streak} day streak</span><button onClick={() => setSelectedId(progress.daily_challenge.id)}>Daily challenge: {progress.daily_challenge.title}</button></div>}
        <label className="dsa-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, topic or ID" /></label>
        <div className="problem-filters">{['All','Easy','Medium','Hard'].map((item) => <button className={filter === item ? 'active' : ''} key={item} onClick={() => setFilter(item)}>{item}</button>)}</div>
        <label className="dsa-status-filter">Progress<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All problems</option><option value="unsolved">Unsolved</option><option value="solved">Solved</option><option value="attempted">Attempted</option><option value="needs_revision">Needs revision</option><option value="bookmarked">Bookmarked</option></select></label>
        <label className="dsa-status-filter">Topic<select value={topicFilter} onChange={(event) => setTopicFilter(event.target.value)}><option value="">All topics</option>{topicOptions.map((topic) => <option key={topic}>{topic}</option>)}</select></label>
        <label className="dsa-status-filter">Sort<select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option value="default">Default order</option><option value="title">Title</option><option value="difficulty">Difficulty</option></select></label>
        <label className="dsa-random-option"><input type="checkbox" checked={includeSolvedRandom} onChange={(event) => setIncludeSolvedRandom(event.target.checked)} /> Include solved in random</label>
        <div className="problem-items">
          {displayedProblems.map((item) => (
            <button className={`problem-item ${selectedId === item.id ? 'active' : ''} ${draggedProblemId === item.id ? 'dragging' : ''}`} key={item.id} draggable={canReorderProblems} title={canReorderProblems ? 'Drag to reorder' : 'Clear filters and choose Default order to reorder'} onDragStart={(event) => { setDraggedProblemId(item.id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item.id); }} onDragOver={(event) => { if (canReorderProblems) event.preventDefault(); }} onDrop={(event) => reorderProblems(event, item.id)} onDragEnd={() => setDraggedProblemId('')} onClick={() => { if (dragClickLock.current) return; setSelectedId(item.id); }}>
              <span className="problem-drag-handle" aria-hidden="true"><GripVertical size={16} /></span><span className="problem-status">{item.solved ? '✓' : item.bookmarked ? '★' : '○'}</span><span className="problem-item-copy"><strong>{item.title}</strong><small>{item.topic}</small></span><em className={item.difficulty.toLowerCase()}>{item.difficulty}</em>
            </button>
          ))}
          {!problems.length && <p className="dsa-empty">No problems match this search.</p>}
        </div>
        {progress?.recent?.length > 0 && <div className="dsa-recent"><strong>Recent submissions</strong>{progress.recent.slice(0, 3).map((item, index) => <div key={`${item.created_at}-${index}`}><span>{item.title}<small>{item.passed_tests}/{item.total_tests} tests · {item.language}</small></span><i>{new Date(item.created_at).toLocaleDateString()}</i></div>)}</div>}
      </aside>
      {selectedId && (problem ? <section className="problem-workspace">
        <div className="problem-header"><div><p className="eyebrow">{problem.topic}</p><h2>{problem.title}</h2></div><div className="problem-header-actions"><button className="secondary-btn dsa-back-button" type="button" onClick={() => setSelectedId('')}>All problems</button><span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span><button className="secondary-btn dsa-nav-button" type="button" onClick={() => moveToAdjacentProblem(-1)} disabled={selectedProblemIndex <= 0}>Previous</button><button className="secondary-btn dsa-nav-button" type="button" onClick={() => moveToAdjacentProblem(1)} disabled={selectedProblemIndex < 0 || selectedProblemIndex >= displayedProblems.length - 1}>Next</button><button className="secondary-btn" onClick={toggleBookmark}>{problem.bookmarked ? 'Bookmarked' : 'Bookmark'}</button></div></div>
        <div className="problem-columns">
          <div className="problem-description">
            <h3>Problem</h3><p>{problem.statement}</p><h3>Example</h3>{problem.examples.map((example) => <pre key={example.input}>Input: {example.input}{'\n'}Output: {example.output}</pre>)}
            <h3>Sample test cases ({problem.sample_tests.length})</h3><p className="sample-case-hint">Drag the grip to reorder their run order.</p>
            <div className="sample-test-list">{orderedTestIndices.map((testIndex, index) => {
              const test = problem.sample_tests[testIndex];
              const args = test.slice(0, -1);
              return <article className={`sample-test-case ${draggedSampleTestIndex === testIndex ? 'dragging' : ''}`} key={testIndex} draggable={orderedTestIndices.length > 1} title="Drag to reorder this sample test case" onDragStart={(event) => { setDraggedSampleTestIndex(testIndex); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(testIndex)); }} onDragOver={(event) => { if (orderedTestIndices.length > 1) event.preventDefault(); }} onDrop={(event) => reorderSampleTests(event, testIndex)} onDragEnd={() => setDraggedSampleTestIndex(null)}><div className="sample-test-heading"><GripVertical size={14} aria-hidden="true" /><strong>Case {index + 1}</strong></div><small>Input: {formatDsaArguments(problem, args)}</small><small>Expected output: {JSON.stringify(test[test.length - 1])}</small></article>;
            })}</div>
            <h3>Constraints</h3><ul>{problem.constraints.map((item) => <li key={item}>{item}</li>)}</ul>
            {problem.hints?.slice(0, hintIndex).map((text, index) => <div className="hint-box" key={text}><strong>Hint {index + 1}</strong><p>{text}</p></div>)}
            <button className="hint-button" onClick={() => setHintIndex((current) => Math.min(current + 1, problem.hints.length))} disabled={hintIndex >= problem.hints.length}><Sparkles size={14} /> {hintIndex >= problem.hints.length ? 'All hints shown' : 'Show next hint'}</button>
          </div>
          <div className="editor-panel">
            <div className="editor-toolbar"><div className="editor-toolbar-controls"><select value={language} onChange={(event) => setLanguage(event.target.value)}><option>JavaScript</option><option>Python</option></select><button type="button" onClick={() => { const starterCode = createDsaStarterCode(problem, language); setCode(starterCode); localStorage.setItem(`dsa-code:${problem.id}:${language}`, starterCode); setTestResults([]); setOutput(''); }}>Reset starter</button></div><span>Saved in this browser</span></div>
            <Suspense fallback={<div className="dsa-code-loading">Loading editor…</div>}><DsaCodeEditor value={code} language={language} dark={editorDark} onChange={(value) => { setCode(value); localStorage.setItem(`dsa-code:${problem.id}:${language}`, value); }} /></Suspense>
            <div className="editor-actions"><button className="secondary-btn" onClick={() => runCode(false)} disabled={running}>{running ? 'Running…' : 'Run sample cases'}</button><button className="primary-btn" onClick={() => runCode(true)} disabled={running}>{running ? 'Running…' : 'Save attempt'} <ChevronRight size={15} /></button></div>
            <div className="code-output">
              <div className="test-results-heading"><strong>Test case results</strong><span>{output || `${problem.sample_tests.length} public cases ready`}</span></div>
              <div className="test-case-tabs" role="group" aria-label="Select a test case">
                {orderedTestIndices.map((testIndex, index) => {
                  const result = testResults[index];
                  const status = !result ? 'not-run' : result.passed ? 'passed' : 'failed';
                  return <button type="button" className={`test-case-tab ${status} ${activeResultTestIndex === testIndex ? 'active' : ''}`} key={testIndex} aria-pressed={activeResultTestIndex === testIndex} onClick={() => setSelectedResultTestIndex(testIndex)}><strong>Case {index + 1}</strong><small>{result ? result.passed ? 'Passed' : 'Failed' : 'Not run'}</small></button>;
                })}
              </div>
              <div className="test-case-results">
                {activeResultTest && (() => {
                  const args = activeResultTest.slice(0, -1);
                  const expected = activeResultTest[activeResultTest.length - 1];
                  const actualOutput = activeTestResult?.error ? `Error: ${activeTestResult.error}` : JSON.stringify(activeTestResult?.got) || String(activeTestResult?.got);
                  const status = !activeTestResult ? 'not-run' : activeTestResult.passed ? 'passed' : 'failed';
                  return <article className={`test-case-result ${status}`} role="status"><div><strong>Case {activeResultPosition + 1}</strong><span>{activeTestResult ? activeTestResult.passed ? 'Passed' : 'Failed' : 'Not run'}</span></div><small>Input: {formatDsaArguments(problem, args)}</small><small>Expected output: {JSON.stringify(expected)}</small>{activeTestResult && !activeTestResult.passed && <small>Your output: {actualOutput}</small>}</article>;
                })()}
              </div>
            </div>
            {error && <p className="form-error">{error}</p>}
            <p className="editor-note">Runs every listed public sample case in your browser. This does not check hidden tests. Python uses Pyodide and downloads its runtime on first use.</p>
          </div>
        </div>
      </section> : <section className="problem-workspace dsa-loading">{error || 'Loading problem…'}</section>)}
    </div>
  );
}

function RevisionPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [showAnswer, setShowAnswer] = useState({});
  const [reviewStarted, setReviewStarted] = useState({});
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ topic: '', category: 'General', question: '', answer: '' });

  const load = async () => {
    const response = await fetch(`${API_BASE}/api/learning/revisions`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || 'Unable to load revision schedule');
    setData(result);
  };

  useEffect(() => { load().catch((requestError) => setError(requestError.message)); }, []);

  const addRevision = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/learning/revisions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Unable to add revision');
      setForm({ topic: '', category: 'General', question: '', answer: '' });
      setAdding(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const rateRevision = async (item, rating) => {
    const response = await fetch(`${API_BASE}/api/learning/revisions/${item.id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, duration_seconds: Math.max(0, Math.round((Date.now() - (reviewStarted[item.id] || Date.now())) / 1000)) })
    });
    const result = await response.json();
    if (!response.ok) { setError(result.detail || 'Unable to save review'); return; }
    setShowAnswer((current) => ({ ...current, [item.id]: false }));
    setReviewStarted((current) => ({ ...current, [item.id]: Date.now() }));
    load().catch((requestError) => setError(requestError.message));
  };

  if (!data) return <div className="practice-page">{error || 'Loading revision schedule…'}</div>;
  return (
    <div className="practice-page">
      <div className="feature-heading"><div><p className="eyebrow">LOOP · SPACED REVISION</p><h1>Remember what you learn</h1></div><button className="primary-btn" onClick={() => setAdding((current) => !current)}>{adding ? 'Cancel' : 'Add topic'} <Plus size={16} /></button></div>
      {error && <p className="form-error">{error}</p>}
      <div className="analytics-metrics">
        {[['Due today', data.due.length], ['Overdue', data.overdue.length], ['Reviews completed', data.completed], ['Current streak', `${data.streak} days`]].map(([label, value]) => <div className="card analytics-metric" key={label}><small>{label}</small><strong>{value}</strong></div>)}
      </div>
      {adding && <form className="card settings-form revision-form" onSubmit={addRevision}>
        <h2>Add a revision card</h2>
        <label>Topic<input required maxLength={120} value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} /></label>
        <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{['General','DSA','SQL','Aptitude','Interview','Programming'].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Question or prompt<textarea required maxLength={2000} value={form.question} onChange={(event) => setForm({ ...form, question: event.target.value })} /></label>
        <label>Answer or concept summary<textarea required maxLength={5000} value={form.answer} onChange={(event) => setForm({ ...form, answer: event.target.value })} /></label>
        <button className="primary-btn" type="submit">Save revision card</button>
      </form>}
      {data.recommendations.length > 0 && <section className="card analytics-card"><p className="eyebrow">BASED ON SAVED MISTAKES</p><h2>Consider revising</h2>
        {data.recommendations.map((item, index) => <div className="history-row" key={`${item.topic}-${index}`}><span><strong>{item.topic}</strong><small>{item.reason}</small></span><a className="text-btn" href={item.action}>Practice</a></div>)}
      </section>}
      {data.due.length > 0 && <section className="card revision-list"><div className="card-heading"><div><p className="eyebrow">DUE NOW</p><h2>Today's revision queue</h2></div></div>
        {data.due.map((item) => <article className="revision-card" key={item.id}>
          <div className="revision-card-heading"><span className="eyebrow">{item.category}</span><strong>{item.topic}</strong></div>
          <p>{item.question}</p>
          {showAnswer[item.id] ? <div className="revision-answer">{item.answer}</div> : <button className="secondary-btn" onClick={() => { setShowAnswer({ ...showAnswer, [item.id]: true }); setReviewStarted({ ...reviewStarted, [item.id]: Date.now() }); }}>Reveal answer</button>}
          {showAnswer[item.id] && <div className="rating-actions">{[['Again','Again'],['Difficult','Difficult'],['Good','Good'],['Easy','Easy']].map(([value,label]) => <button key={value} className="secondary-btn" onClick={() => rateRevision(item, value)}>{label}</button>)}</div>}
        </article>)}
      </section>}
      <section className="card revision-schedule-card"><div className="card-heading"><div><p className="eyebrow">REVIEW SCHEDULE</p><h2>Upcoming reviews</h2></div></div>
        {data.upcoming.length ? data.upcoming.map((item) => <div className="history-row" key={item.id}><span><strong>{item.topic}</strong><small>{item.category}</small></span><b>{new Date(item.due_at).toLocaleDateString()}</b></div>) : <p className="empty-copy">No future reviews scheduled.</p>}
        {data.history.length > 0 && <details className="revision-history-details">
          <summary>Recent reviews ({data.history.length})</summary>
          {data.history.map((item, index) => <div className="history-row" key={`${item.reviewed_at}-${index}`}><span><strong>{item.topic} · {item.rating}</strong><small>{new Date(item.reviewed_at).toLocaleDateString()} · next in {item.interval_days} day(s)</small></span><b>{new Date(item.due_at).toLocaleDateString()}</b></div>)}
        </details>}
      </section>
    </div>
  );
}

const PRACTICE_CATEGORIES = [
  { title: 'DSA coding', detail: 'Problems, editor, test runner and saved submissions', href: '/dsa' },
  { title: 'SQL practice', detail: 'Write queries against a safe sample database', href: '/sql' },
  { title: 'Aptitude', detail: 'Original placement maths and quantitative questions', subject: 'Aptitude' },
  { title: 'Logical reasoning', detail: 'Sequences and reasoning exercises', subject: 'Logical reasoning' },
  { title: 'Verbal ability', detail: 'Vocabulary and communication practice', subject: 'Verbal ability' },
  { title: 'Data interpretation', detail: 'Ratios and data-reading questions', subject: 'Data interpretation' },
  { title: 'Technical MCQ', detail: 'Programming and software fundamentals', subject: 'Technical MCQ' },
  { title: 'Programming fundamentals', detail: 'Core language concepts and loops', subject: 'Programming fundamentals' },
  { title: 'Company preparation', detail: 'Practice grounded in the current job posting, not claimed company policy', subject: 'Company preparation' },
  { title: 'Job-specific practice', detail: 'Practice connecting skills to job requirements', subject: 'Job-specific practice' },
  { title: 'Mock interviews', detail: 'Saved interview sessions and Gemini coaching', href: '/interviews' },
];

function PracticeCenter() {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  useEffect(() => {
    fetch(`${API_BASE}/api/analytics`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Practice progress is unavailable')))
      .then(setAnalytics)
      .catch(() => setAnalytics(null));
  }, []);
  return <div className="practice-page">
    <div className="feature-heading"><div><p className="eyebrow">PRACTICE CENTRE</p><h1>Choose what to practice</h1></div><a className="primary-btn assessment-launch" href="/assessments/new">Build AI assessment <ChevronRight size={16} /></a></div>
    <div className="analytics-metrics">{[['Saved attempts', analytics?.practice?.attempts ?? '—'], ['Practice accuracy', analytics?.practice?.accuracy == null ? '—' : `${analytics.practice.accuracy}%`], ['Coding problems solved', analytics?.dsa?.solved ?? '—'], ['Completed interviews', analytics?.interviews?.completed ?? '—']].map(([label, value]) => <div className="card analytics-metric" key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
    <div className="practice-category-grid">{PRACTICE_CATEGORIES.map((item) => <button className="card practice-category" key={item.title} onClick={() => navigate(item.href || `/practice/${encodeURIComponent(item.subject)}`)}><span className="subject-icon violet"><Target size={19} /></span><strong>{item.title}</strong><small>{item.detail}</small><span className="text-btn">Open practice →</span></button>)}</div>
  </div>;
}

function QuestionPracticePage() {
  const { subject } = useParams();
  const decodedSubject = decodeURIComponent(subject || '');
  const navigate = useNavigate();
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [timeLimit, setTimeLimit] = useState(20);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/api/ai/status`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Unable to check question generation service');
        setAiConfigured(Boolean(data.configured));
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoadingStatus(false));
  }, [decodedSubject]);

  const begin = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/practice/assessments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: decodedSubject,
          topic: 'General',
          difficulty,
          question_count: count,
          question_format: 'multiple-choice',
          time_limit_minutes: timeLimit,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to generate practice questions');
      navigate(`/assessments/${data.id}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return <div className="practice-page">
    <div className="feature-heading"><div><p className="eyebrow">INTERACTIVE PRACTICE</p><h1>{decodedSubject}</h1></div><a className="secondary-btn" href="/aptitude">All practice</a></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <form className="card interview-setup" onSubmit={begin}>
      <div><h2>Choose your practice session</h2><p>Choose how many original questions to generate. Your answers, progress, and results are saved in assessment history.</p></div>
      <label>Number of questions (1–50)<input type="number" min="1" max="50" value={count} onChange={(event) => setCount(Number(event.target.value))} required /></label>
      <label>Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>{['Beginner','Easy','Intermediate','Advanced','Expert'].map((level) => <option key={level}>{level}</option>)}</select></label>
      <label>Time limit<select value={timeLimit} onChange={(event) => setTimeLimit(Number(event.target.value))}>{[10,20,30,45,60,90,120].map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}</select></label>
      {!loadingStatus && !aiConfigured && <p className="editor-note">Question generation requires a valid GEMINI_API_KEY in the backend environment.</p>}
      <button className="primary-btn" type="submit" disabled={busy || loadingStatus || !aiConfigured || count < 1 || count > 50}>{busy ? `Generating ${count} questions…` : 'Generate questions'} <ChevronRight size={17} /></button>
    </form>
  </div>;
}

function AssessmentBuilderPage() {
  const navigate = useNavigate();
  const subjects = [...new Set(PRACTICE_CATEGORIES.filter((item) => item.subject).map((item) => item.subject))];
  const [form, setForm] = useState({
    subject: subjects[0] || 'Aptitude',
    topic: '',
    subtopic: '',
    difficulty: 'Intermediate',
    question_count: 5,
    question_format: 'multiple-choice',
    time_limit_minutes: 20,
    company: '',
    target_role: '',
    job_description: '',
  });
  const [customCount, setCustomCount] = useState(5);
  const [countMode, setCountMode] = useState('5');
  const [history, setHistory] = useState([]);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadHistory = async () => {
    const response = await fetch(`${API_BASE}/api/practice/assessments`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || 'Unable to load assessment history');
    setHistory(data);
  };

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE}/api/ai/status`),
      loadHistory(),
    ]).then(async ([statusResponse]) => {
      if (!statusResponse.ok) throw new Error('Unable to check Gemini configuration');
      const status = await statusResponse.json();
      setAiConfigured(status.configured);
    }).catch((requestError) => setError(requestError.message));
  }, []);

  const generate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const questionCount = countMode === 'custom' ? Number(customCount) : Number(countMode);
    try {
      const response = await fetch(`${API_BASE}/api/practice/assessments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, question_count: questionCount }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to generate assessment');
      navigate(`/assessments/${data.id}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return <div className="practice-page assessment-page">
    <div className="feature-heading">
      <div><p className="eyebrow">PERSONALIZED PRACTICE</p><h1>Build an AI assessment</h1><p className="empty-copy">Generate a complete question set, save progress, and get evidence-based results.</p></div>
      <span className={`ai-status ${aiConfigured ? 'ready' : ''}`}>{aiConfigured ? 'Gemini ready' : 'Gemini unavailable'}</span>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <form className="card assessment-builder" onSubmit={generate}>
      <div className="assessment-config-grid">
        <label>Subject<select value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })}>{subjects.map((subject) => <option key={subject}>{subject}</option>)}</select></label>
        <label>Topic<input value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} placeholder="e.g. Percentages, SQL joins" maxLength={100} /></label>
        <label>Subtopic<input value={form.subtopic} onChange={(event) => setForm({ ...form, subtopic: event.target.value })} placeholder="Optional" maxLength={100} /></label>
        <label>Difficulty<select value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value })}>{['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'].map((level) => <option key={level}>{level}</option>)}</select></label>
        <label>Question format<select value={form.question_format} onChange={(event) => setForm({ ...form, question_format: event.target.value })}><option value="multiple-choice">Multiple choice</option></select></label>
        <label>Question count<select value={countMode} onChange={(event) => setCountMode(event.target.value)}>{[5, 10, 15, 20, 30, 40, 50].map((value) => <option key={value} value={value}>{value} questions</option>)}<option value="custom">Custom (1–50)</option></select></label>
        {countMode === 'custom' && <label>Custom count<input type="number" min="1" max="50" value={customCount} onChange={(event) => setCustomCount(event.target.value)} required /></label>}
        <label>Time limit<select value={form.time_limit_minutes} onChange={(event) => setForm({ ...form, time_limit_minutes: Number(event.target.value) })}>{[10, 20, 30, 45, 60].map((value) => <option key={value} value={value}>{value} minutes</option>)}</select></label>
        <label>Target company<input value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} placeholder="Optional" maxLength={120} /></label>
        <label>Target job role<input value={form.target_role} onChange={(event) => setForm({ ...form, target_role: event.target.value })} placeholder="Optional" maxLength={120} /></label>
      </div>
      <details className="assessment-context"><summary>Personalize with a job description</summary><textarea value={form.job_description} onChange={(event) => setForm({ ...form, job_description: event.target.value })} maxLength={10000} placeholder="Paste relevant job requirements (up to 10,000 characters)." /></details>
      <div className="assessment-submit-row"><p className="empty-copy">Questions use your saved profile and recent incorrect practice attempts when available. Answers stay hidden until submission.</p><button className="primary-btn" disabled={busy || !aiConfigured}>{busy ? 'Generating question set…' : 'Generate assessment'} <ChevronRight size={17} /></button></div>
    </form>
    <section className="card assessment-history">
      <div className="card-heading"><div><p className="eyebrow">YOUR SAVED WORK</p><h2>Assessment history</h2></div></div>
      {history.length ? history.map((item) => <button className="assessment-history-row" key={item.id} onClick={() => navigate(`/assessments/${item.id}`)}>
        <span><strong>{item.config.subject}{item.config.topic && item.config.topic !== 'General' ? ` · ${item.config.topic}` : ''}</strong><small>{item.config.question_count} questions · {item.config.difficulty} · {new Date(item.started_at).toLocaleString()}</small></span>
        <span className={`assessment-state ${item.status}`}>{item.status === 'completed' ? `${item.score}% · Review` : 'Resume'}</span>
      </button>) : <p className="empty-copy">Completed and in-progress assessments will appear here.</p>}
    </section>
  </div>;
}

function AssessmentSessionPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [markedForReview, setMarkedForReview] = useState([]);
  const [index, setIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activitySaveMessage, setActivitySaveMessage] = useState('');
  const [report, setReport] = useState(null);
  const answersRef = useRef(answers);
  const markedRef = useRef(markedForReview);
  const submitRef = useRef(null);
  const completedHereRef = useRef(false);
  const questionOpenedAt = useRef(Date.now());
  answersRef.current = answers;
  markedRef.current = markedForReview;

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/practice/assessments/${sessionId}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Unable to load this assessment');
        if (!active) return;
        setSession(data);
        setAnswers(data.answers || {});
        setMarkedForReview(data.marked_for_review || []);
        setReport(data.result || null);
        setTimeLeft(Math.max(0, data.config.time_limit_minutes * 60 - Math.floor((Date.now() - new Date(data.started_at).getTime()) / 1000)));
        const firstUnanswered = data.questions.findIndex((question) => !data.answers?.[question.id]?.answer);
        setIndex(firstUnanswered < 0 ? 0 : firstUnanswered);
        questionOpenedAt.current = Date.now();
      })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [sessionId]);

  const saveProgress = async (answersToSave = answersRef.current, markedToSave = markedRef.current) => {
    const response = await fetch(`${API_BASE}/api/practice/assessments/${sessionId}/progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: answersToSave, marked_for_review: markedToSave }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || 'Unable to save progress');
    return data;
  };

  const submitAssessment = async (answersToSave = answersRef.current, markedToSave = markedRef.current) => {
    if (!session || session.status === 'completed' || busy) return;
    setBusy(true);
    setError('');
    try {
      await saveProgress(answersToSave, markedToSave);
      const response = await fetch(`${API_BASE}/api/practice/assessments/${sessionId}/submit`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to submit assessment');
      completedHereRef.current = true;
      setReport(data);
      setSession((current) => ({ ...current, status: 'completed', result: data }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  submitRef.current = () => submitAssessment(answersRef.current, markedRef.current);

  useEffect(() => {
    if (!session || session.status !== 'in_progress') return undefined;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, session.config.time_limit_minutes * 60 - Math.floor((Date.now() - new Date(session.started_at).getTime()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) {
        window.clearInterval(timer);
        submitRef.current?.();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  useEffect(() => {
    if (!completedHereRef.current || !session || session.status !== 'completed' || !report) return;
    completedHereRef.current = false;
    const subject = String(session.config.subject || '').toLowerCase();
    const activityType = subject.includes('sql') ? 'sql_practice'
      : subject.includes('python') ? 'python_practice'
        : subject.includes('aptitude') ? 'aptitude_practice'
          : subject.includes('reason') ? 'reasoning_practice'
            : 'mock_test';
    saveCalendarActivity({
      activity_type: activityType,
      title: `${session.config.subject}${session.config.topic !== 'General' ? ` · ${session.config.topic}` : ''}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      score: report.score,
      duration_seconds: report.duration_seconds || 0,
      questions_attempted: report.answered || 0,
      correct_count: report.correct,
      result_reference: `assessment-${sessionId}`,
      details: report,
    }).then(() => setActivitySaveMessage('This completed assessment was added to your calendar activity history.'))
      .catch((activityError) => setActivitySaveMessage(`Assessment completed, but calendar history could not be saved: ${activityError.message}`));
  }, [session, report, sessionId]);

  const current = session?.questions[index];
  const answeredCount = Object.values(answers).filter((item) => item?.answer).length;
  const changeAnswer = (value) => {
    if (!current) return;
    const duration = Math.max(0, Math.floor((Date.now() - questionOpenedAt.current) / 1000));
    setAnswers((previous) => ({ ...previous, [current.id]: { answer: value, duration_seconds: duration } }));
  };
  const moveTo = (nextIndex) => {
    if (!session || nextIndex < 0 || nextIndex >= session.questions.length) return;
    setIndex(nextIndex);
    questionOpenedAt.current = Date.now();
  };
  const toggleReview = () => {
    if (!current) return;
    setMarkedForReview((previous) => previous.includes(current.id)
      ? previous.filter((id) => id !== current.id)
      : [...previous, current.id]);
  };
  const clearAnswer = () => {
    if (!current) return;
    setAnswers((previous) => {
      const next = { ...previous };
      delete next[current.id];
      return next;
    });
  };

  if (error && !session) return <div className="practice-page"><p className="form-error">{error}</p><button className="secondary-btn" onClick={() => navigate('/assessments')}>Back to assessments</button></div>;
  if (!session) return <div className="practice-page"><p className="empty-copy">Loading assessment…</p></div>;

  if (report) return <div className="practice-page assessment-page">
    <div className="feature-heading"><div><p className="eyebrow">ASSESSMENT RESULTS</p><h1>{session.config.subject}{session.config.topic !== 'General' ? ` · ${session.config.topic}` : ''}</h1></div><button className="secondary-btn" onClick={() => navigate('/assessments')}>Assessment history</button></div>
    {activitySaveMessage && <p className={activitySaveMessage.startsWith('Assessment completed,') ? 'form-error' : 'editor-note'} role="status">{activitySaveMessage}</p>}
    <section className="card assessment-result">
      <div className="assessment-score"><strong>{report.score}%</strong><span>{report.correct} correct of {report.total} · {report.answered} answered · {report.unanswered} unanswered</span></div>
      <p>{report.recommendation}</p>
      <div className="assessment-topic-results">{Object.entries(report.topic_breakdown).map(([topic, result]) => <div key={topic}><span>{topic}</span><strong>{result.correct}/{result.total}{result.accuracy == null ? ' · not answered' : ` · ${result.accuracy}%`}</strong></div>)}</div>
    </section>
    <section className="assessment-review-list"><h2>Review answers and explanations</h2>{report.questions.map((question, questionIndex) => <article className={`card assessment-review ${question.correct ? 'correct' : 'incorrect'}`} key={question.question_id}>
      <p className="eyebrow">QUESTION {questionIndex + 1} · {question.topic}</p><h3>{question.statement}</h3>
      <p>Your answer: <strong>{question.student_answer || 'Not answered'}</strong></p><p>Correct answer: <strong>{question.correct_answer}</strong></p>
      <p>{question.explanation}</p><small>Concept: {question.concept}</small>
    </article>)}</section>
  </div>;

  return <div className="practice-page assessment-page">
    <div className="feature-heading"><div><p className="eyebrow">{session.config.subject} · {session.config.difficulty}</p><h1>{session.config.topic === 'General' ? 'AI practice assessment' : session.config.topic}</h1></div><span className="ai-status">{Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')} remaining</span></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="assessment-workspace">
      <aside className="card assessment-navigation"><strong>Questions</strong><div className="assessment-nav-grid">{session.questions.map((question, questionIndex) => {
        const isAnswered = Boolean(answers[question.id]?.answer);
        const isMarked = markedForReview.includes(question.id);
        return <button key={question.id} className={`${index === questionIndex ? 'active ' : ''}${isAnswered ? 'answered ' : 'unanswered '}${isMarked ? 'marked' : ''}`} onClick={() => moveTo(questionIndex)} aria-label={`Question ${questionIndex + 1}${isAnswered ? ', answered' : ', unanswered'}${isMarked ? ', marked for review' : ''}`}>{questionIndex + 1}</button>;
      })}</div><small>{answeredCount}/{session.questions.length} answered · {markedForReview.length} marked for review</small><button className="secondary-btn assessment-save" onClick={async () => { setBusy(true); setError(''); try { await saveProgress(); } catch (saveError) { setError(saveError.message); } finally { setBusy(false); } }} disabled={busy}>{busy ? 'Saving…' : 'Save progress'}</button></aside>
      <section className="card assessment-question">
        {current && <><div className="card-heading"><div><p className="eyebrow">QUESTION {index + 1} OF {session.questions.length} · {current.subtopic || current.topic}</p><h2>{current.concept}</h2></div><span className="difficulty">{current.difficulty}</span></div>
          <p className="assessment-statement">{current.statement}</p>
          <div className="assessment-options">{current.options.map((option) => <label className={answers[current.id]?.answer === option ? 'selected' : ''} key={option}><input type="radio" name={`assessment-${current.id}`} checked={answers[current.id]?.answer === option} onChange={() => changeAnswer(option)} disabled={busy} />{option}</label>)}</div>
          <div className="assessment-question-actions"><button className="secondary-btn" onClick={toggleReview}>{markedForReview.includes(current.id) ? 'Unmark review' : 'Mark for review'}</button><button className="secondary-btn" onClick={clearAnswer} disabled={!answers[current.id]?.answer}>Clear response</button></div>
        </>}
        <div className="assessment-pager"><button className="secondary-btn" onClick={() => moveTo(index - 1)} disabled={index === 0}>Previous</button><button className="primary-btn" onClick={() => moveTo(index + 1)} disabled={index >= session.questions.length - 1}>Next question <ChevronRight size={16} /></button></div>
      </section>
    </div>
    <div className="assessment-final-actions"><p className="empty-copy">Save progress at any time. Your answer key and explanations are shown only after submission.</p><button className="primary-btn" onClick={() => {
      if (answeredCount < session.questions.length && !window.confirm(`You have ${session.questions.length - answeredCount} unanswered question(s). Submit anyway?`)) return;
      submitAssessment();
    }} disabled={busy}>{busy ? 'Submitting…' : 'Submit assessment'}</button></div>
  </div>;
}

function SqlPracticePage() {
  const [problems, setProblems] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const attemptStartedAt = useRef(Date.now());
  const selected = problems.find((item) => item.id === selectedId);
  const templates = {
    'sql-student-roster': 'SELECT name, college\nFROM students\nORDER BY name;',
    'sql-college-counts': 'SELECT college, COUNT(*) AS student_count\nFROM students\nGROUP BY college\nORDER BY college;',
    'sql-enrolled-students': 'SELECT s.name, c.title\nFROM enrollments e\nJOIN students s ON s.id = e.student_id\nJOIN courses c ON c.id = e.course_id\nORDER BY s.name;',
  };
  const loadHistory = async () => {
    const response = await fetch(`${API_BASE}/api/practice/sql/history`);
    if (response.ok) setHistory(await response.json());
  };
  useEffect(() => {
    Promise.all([fetch(`${API_BASE}/api/practice/sql/problems`), loadHistory()])
      .then(async ([response]) => { const data = await response.json(); if (!response.ok) throw new Error(data.detail || 'Unable to load SQL exercises'); setProblems(data); setSelectedId(data[0]?.id || ''); })
      .catch((requestError) => setError(requestError.message));
  }, []);
  useEffect(() => { if (selectedId) { setQuery(templates[selectedId] || 'SELECT *\\nFROM students;'); setResult(null); attemptStartedAt.current = Date.now(); } }, [selectedId]);
  const execute = async (submit = false) => {
    setBusy(true); setError('');
    try {
      const response = await fetch(`${API_BASE}/api/practice/sql/run`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, problem_id: selectedId, submit })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Query failed');
      setResult(data);
      if (submit) {
        if (!data.activity_id) throw new Error('SQL attempt saved without a result reference. Restart the API and submit again to record it.');
        await saveCalendarActivity({
          activity_type: 'sql_practice',
          title: selected?.title || 'SQL Practice',
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          score: data.correct ? 100 : 0,
          duration_seconds: Math.max(0, Math.floor((Date.now() - attemptStartedAt.current) / 1000)),
          questions_attempted: 1,
          correct_count: data.correct ? 1 : 0,
          result_reference: `sql-attempt-${data.activity_id}`,
          details: { topic: selected?.topic, query, result: data.result, correct: data.correct },
        });
        await loadHistory();
      }
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };
  return <div className="practice-page">
    <div className="feature-heading"><div><p className="eyebrow">SAFE IN-MEMORY DATABASE</p><h1>SQL Practice</h1></div></div>
    {error && <p className="form-error">{error}</p>}
    <div className="sql-workspace">
      <section className="card sql-problems"><h2>Exercises</h2>{problems.map((item) => <button className={selectedId === item.id ? 'active' : ''} key={item.id} onClick={() => setSelectedId(item.id)}><strong>{item.title}</strong><small>{item.topic} · {item.difficulty}</small></button>)}</section>
      <section className="card sql-editor">
        {selected && <><p className="eyebrow">{selected.topic} · {selected.difficulty}</p><h2>{selected.title}</h2><p>{selected.statement}</p><div className="sample-schema"><strong>Sample tables:</strong> students(id, name, college), courses(id, title), enrollments(student_id, course_id)</div>
          <textarea aria-label="SQL query" spellCheck="false" value={query} onChange={(event) => setQuery(event.target.value)} />
          <div className="interview-actions"><button className="secondary-btn" onClick={() => execute(false)} disabled={busy}>{busy ? 'Running…' : 'Run query'}</button><button className="primary-btn" onClick={() => execute(true)} disabled={busy}>{busy ? 'Checking…' : 'Submit answer'}</button></div>
        </>}
        {result && <div className={`practice-feedback ${result.correct == null ? '' : result.correct ? 'correct' : 'incorrect'}`}><strong>{result.correct == null ? 'Query ran successfully' : result.correct ? 'Expected output matched' : 'Query ran; output differs from expected'}</strong>
          {result.result.rows.length ? <div className="sql-result-scroll"><table><thead><tr>{result.result.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{result.result.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{String(cell)}</td>)}</tr>)}</tbody></table></div> : <p>Query returned no rows.</p>}
        </div>}
      </section>
    </div>
    <section className="card interview-history"><div className="card-heading"><div><p className="eyebrow">PERSISTED ATTEMPTS</p><h2>SQL submission history</h2></div></div>{history.length ? history.map((item, index) => <div className="history-row" key={`${item.created_at}-${index}`}><span><strong>{item.topic} · {item.is_correct ? 'Passed' : 'Review query'}</strong><small>{new Date(item.created_at).toLocaleString()} · {item.query}</small></span></div>) : <p className="empty-copy">Submit a SQL solution to see it here.</p>}</section>
  </div>;
}

function InterviewsPage() {
  const [mode, setMode] = useState('Technical Interview');
  const [role, setRole] = useState('Software Engineer');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [duration, setDuration] = useState(30);
  const [session, setSession] = useState(null);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('Idle');
  const [timeLeft, setTimeLeft] = useState(0);
  const [calendarActivityError, setCalendarActivityError] = useState('');
  const [calendarActivityPayload, setCalendarActivityPayload] = useState(null);
  const recognitionRef = useRef(null);
  const interviewTranscript = useRef([]);
  const interviewStartedAt = useRef(null);
  const voiceModeRef = useRef(voiceMode);
  const answerRef = useRef(answer);
  const submitAnswerRef = useRef(null);
  const voiceInputSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const voiceOutputSupported = Boolean(window.speechSynthesis);
  voiceModeRef.current = voiceMode;
  answerRef.current = answer;

  const loadHistory = async () => {
    const response = await fetch(`${API_BASE}/api/interviews`);
    if (!response.ok) throw new Error('Unable to load interview history');
    setHistory(await response.json());
  };

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE}/api/ai/status`),
      loadHistory()
    ]).then(async ([statusResponse]) => {
      if (!statusResponse.ok) throw new Error('Unable to check AI configuration');
      setAiConfigured((await statusResponse.json()).configured);
    }).catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    if (!session) return undefined;
    const timer = window.setInterval(() => setTimeLeft((value) => {
      if (value <= 1) {
        window.clearInterval(timer);
        return 0;
      }
      return value - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceStatus('Text input');
      setError('Voice input is not supported in this browser. You can continue by typing.');
      return;
    }
    if (recognitionRef.current) return;
    const recognition = new SpeechRecognition();
    let finalTranscript = '';
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onstart = () => {
      setError('');
      setVoiceStatus('Listening');
    };
    recognition.onresult = (event) => {
      const interim = [];
      finalTranscript = '';
      Array.from(event.results).forEach((result) => {
        const text = result[0].transcript;
        if (result.isFinal) finalTranscript += `${text} `;
        else interim.push(text);
      });
      setAnswer(`${finalTranscript}${interim.join(' ')}`.trim());
    };
    recognition.onerror = (event) => {
      setVoiceStatus('Idle');
      setError(event.error === 'not-allowed'
        ? 'Microphone access was denied. Allow microphone access or type your answer.'
        : 'Voice recognition failed. You can try the microphone again or type your answer.');
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      if (voiceModeRef.current && finalTranscript.trim()) {
        const spokenAnswer = finalTranscript.trim();
        answerRef.current = spokenAnswer;
        setAnswer(spokenAnswer);
        setVoiceStatus('Processing');
        submitAnswerRef.current?.(spokenAnswer);
      } else {
        setVoiceStatus('Idle');
      }
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (recognitionError) {
      recognitionRef.current = null;
      setVoiceStatus('Idle');
      setError(`Unable to start microphone: ${recognitionError.message}`);
    }
  };

  const speakQuestion = ({ listenAfter = voiceModeRef.current } = {}) => {
    if (!session?.question) return;
    if (!('speechSynthesis' in window)) {
      setError('Speech output is not supported in this browser. You can read the question and answer by text.');
      if (listenAfter) startListening();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(session.question);
    utterance.onstart = () => setVoiceStatus('Speaking');
    utterance.onerror = () => {
      setVoiceStatus('Idle');
      setError('Unable to play the spoken question. You can continue by text.');
    };
    utterance.onend = () => {
      if (listenAfter && voiceModeRef.current) startListening();
      else setVoiceStatus('Idle');
    };
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (!session?.question || !voiceMode) return undefined;
    speakQuestion({ listenAfter: true });
    return () => {
      window.speechSynthesis?.cancel();
      if (recognitionRef.current) {
        const recognition = recognitionRef.current;
        recognitionRef.current = null;
        recognition.abort();
      }
    };
  }, [session?.id, session?.question, voiceMode]);

  useEffect(() => () => {
    window.speechSynthesis?.cancel();
    recognitionRef.current?.abort();
  }, []);

  const toggleListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    startListening();
  };

  const startInterview = async () => {
    setBusy(true);
    setError('');
    setFeedback(null);
    setReport(null);
    try {
      const response = await fetch(`${API_BASE}/api/interviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, role, difficulty, duration_minutes: duration })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to start interview');
      interviewTranscript.current = [];
      interviewStartedAt.current = Date.now();
      setCalendarActivityError('');
      setCalendarActivityPayload(null);
      setSession(data);
      setTimeLeft(duration * 60);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const submitAnswer = async (spokenAnswer = answerRef.current) => {
    if (!session || !spokenAnswer.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/interviews/${session.id}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer: spokenAnswer.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to save your answer');
      interviewTranscript.current = [...interviewTranscript.current, {
        question: session.question,
        answer: spokenAnswer.trim(),
        feedback: data.feedback,
      }];
      setFeedback(data.feedback);
      setAnswer('');
      setSession((current) => ({ ...current, question: data.next_question }));
      setVoiceStatus(data.next_question && voiceModeRef.current ? 'Speaking' : 'Idle');
    } catch (requestError) {
      setError(requestError.message);
      setVoiceStatus('Idle');
    } finally {
      setBusy(false);
    }
  };
  submitAnswerRef.current = submitAnswer;

  const completeInterview = async () => {
    if (!session) return;
    voiceModeRef.current = false;
    setVoiceMode(false);
    setVoiceStatus('Idle');
    window.speechSynthesis?.cancel();
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/interviews/${session.id}/complete`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to complete interview');
      setReport(data.evaluation);
      setSession(null);
      setFeedback(null);
      const activityPayload = {
        activity_type: 'mock_interview',
        title: `${session.role} · ${session.mode}`,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        score: Number.isFinite(data.evaluation?.score) ? data.evaluation.score : null,
        duration_seconds: interviewStartedAt.current ? Math.max(0, Math.floor((Date.now() - interviewStartedAt.current) / 1000)) : 0,
        questions_attempted: interviewTranscript.current.length,
        result_reference: `interview-session-${session.id}`,
        details: { mode: session.mode, role: session.role, transcript: interviewTranscript.current, evaluation: data.evaluation },
      };
      setCalendarActivityPayload(activityPayload);
      try {
        await saveCalendarActivity(activityPayload);
        setCalendarActivityError('');
        setCalendarActivityPayload(null);
      } catch (activityError) {
        setCalendarActivityError(`Interview completed, but calendar history could not be saved: ${activityError.message}`);
      }
      await loadHistory();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const retryCalendarActivity = async () => {
    if (!calendarActivityPayload) return;
    try {
      await saveCalendarActivity(calendarActivityPayload);
      setCalendarActivityError('');
      setCalendarActivityPayload(null);
    } catch (activityError) {
      setCalendarActivityError(`Calendar history could not be saved: ${activityError.message}`);
    }
  };

  return (
    <div className="practice-page">
      <div className="feature-heading"><div><p className="eyebrow">REAL PRACTICE SESSIONS</p><h1>AI Mock Interviews</h1></div><span className={`ai-status ${aiConfigured ? 'ready' : ''}`}>{aiConfigured ? 'Gemini key configured' : 'Question bank mode'}</span></div>
      {error && <p className="form-error">{error}</p>}
      {!session ? <section className="card interview-setup">
        <div><p className="eyebrow">START A SESSION</p><h2>Practice out loud, one answer at a time.</h2><p>Questions and completed sessions are saved. Gemini feedback is enabled when the backend has a valid API key.</p></div>
        <label>Interview category<select value={mode} onChange={(event) => setMode(event.target.value)}>{['HR Interview','Technical Interview','SQL Interview','Python Interview','Full Stack Developer Interview','Coding Interview','Aptitude Interview'].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Target role<input value={role} onChange={(event) => setRole(event.target.value)} maxLength={120} /></label>
        <label>Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>{['Beginner','Intermediate','Advanced'].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Duration<select value={duration} onChange={(event) => setDuration(Number(event.target.value))}>{[15,30,45,60].map((value) => <option key={value} value={value}>{value} minutes</option>)}</select></label>
        <label className="voice-mode-toggle"><input type="checkbox" checked={voiceMode} disabled={!voiceInputSupported || !voiceOutputSupported} onChange={(event) => setVoiceMode(event.target.checked)} /> Voice mode: interviewer speaks and listens to your answer</label>
        {(!voiceInputSupported || !voiceOutputSupported) && <p className="editor-note">This browser does not support all Web Speech features. Continue in text mode or use a supported browser.</p>}
        <button className="primary-btn" onClick={startInterview} disabled={busy || !role.trim()}>{busy ? 'Starting…' : 'Start interview'} <ChevronRight size={17} /></button>
      </section> : <section className="card interview-room">
        <div className="card-heading"><div><p className="eyebrow">{session.mode} · {session.role}</p><h2>Interview in progress</h2></div><div className="interview-status-row"><span className="ai-status">{Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}</span><span className="ai-status">{session.ai_enabled ? 'Gemini interviewer' : 'Practice question'}</span></div></div>
        <div className="interview-question"><small>QUESTION</small><p>{session.question || 'You have answered the available questions. Complete this session for your report.'}</p></div>
        {session.question && <div className="interview-response-controls"><label className="voice-mode-toggle"><input type="checkbox" checked={voiceMode} disabled={!voiceInputSupported || !voiceOutputSupported} onChange={(event) => setVoiceMode(event.target.checked)} /> Voice mode</label><button type="button" className="secondary-btn" onClick={toggleListening} disabled={busy}><Mic size={17} />{voiceStatus === 'Listening' ? 'Stop listening' : 'Use microphone'}</button><button type="button" className="secondary-btn" onClick={() => speakQuestion({ listenAfter: voiceMode })}><Volume2 size={17} />Hear question</button><span className="voice-status" aria-live="polite">{voiceStatus}</span></div>}
        {session.question && <label className="interview-answer">Your answer<textarea value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Speak or type the answer you would give in the interview…" /></label>}
        {feedback && <div className="interview-feedback"><strong>Gemini feedback · {feedback.score}/100</strong><p>{feedback.feedback}</p><div className="feedback-columns"><div><b>What worked</b>{feedback.strengths?.map((item) => <span key={item}>{item}</span>)}</div><div><b>Try next</b>{feedback.improvements?.map((item) => <span key={item}>{item}</span>)}</div></div></div>}
        {!session.ai_enabled && <p className="editor-note">This session uses original local questions. Answers are saved, but model-generated coaching requires GEMINI_API_KEY.</p>}
        <div className="interview-actions">{session.question && <button className="secondary-btn" onClick={submitAnswer} disabled={busy || !answer.trim()}>{busy ? 'Saving…' : 'Submit answer'}</button>}<button className="primary-btn" onClick={completeInterview} disabled={busy}>{busy ? 'Finishing…' : 'Complete interview'}</button></div>
      </section>}
      {report && <section className="card interview-report">
        {calendarActivityError && <p className="form-error" role="alert">{calendarActivityError} {calendarActivityPayload && <button className="text-btn" onClick={retryCalendarActivity}>Retry</button>}</p>}
        <p className="eyebrow">SESSION REPORT</p><h2>{report.score == null ? 'Interview saved' : `Overall score · ${report.score}/100`}</h2><p>{report.summary}</p>
        {report.score != null && <div className="report-categories">{Object.entries(report.categories || {}).map(([category, score]) => <div key={category}><span>{category}</span><div className="report-track"><i style={{ width: `${score}%` }} /></div><strong>{score}%</strong></div>)}</div>}
        {report.strengths?.length > 0 && <p><strong>Strengths:</strong> {report.strengths.join(' · ')}</p>}
        {report.improvements?.length > 0 && <p><strong>Next steps:</strong> {report.improvements.join(' · ')}</p>}
      </section>}
      <section className="card interview-history"><div className="card-heading"><div><p className="eyebrow">SAVED RESULTS</p><h2>Interview history</h2></div></div>
        {history.length ? history.map((item) => <div className="history-row" key={item.id}><span><strong>{item.mode} · {item.role}</strong><small>{item.answer_count} answer{item.answer_count === 1 ? '' : 's'} · {new Date(item.created_at).toLocaleString()}</small></span><b>{item.evaluation?.score == null ? item.status : `${item.evaluation.score}/100`}</b></div>) : <p className="empty-copy">Completed sessions will appear here.</p>}
      </section>
    </div>
  );
}

function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('all');
  const [subject, setSubject] = useState('');
  const [aiInterviewHistory, setAIInterviewHistory] = useState([]);
  const [aiInterviewHistoryError, setAIInterviewHistoryError] = useState('');

  useEffect(() => {
    try {
      setAIInterviewHistory(loadInterviewHistory());
    } catch (historyError) {
      setAIInterviewHistoryError(historyError.message);
    }
  }, []);

  useEffect(() => {
    setData(null);
    setError('');
    const params = new URLSearchParams({ period });
    if (subject) params.set('subject', subject);
    fetch(`${API_BASE}/api/analytics?${params}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Unable to load analytics');
        setData(result);
      })
      .catch((requestError) => setError(requestError.message));
  }, [period, subject]);

  if (error) return <div className="practice-page"><p className="form-error">{error}</p></div>;
  if (!data) return <div className="practice-page">Loading your analytics…</div>;

  const { dsa, interviews, practice, overview, target_job } = data;
  const aiInterviewAverage = aiInterviewHistory.length
    ? Math.round(aiInterviewHistory.reduce((total, item) => total + item.score, 0) / aiInterviewHistory.length)
    : null;
  const weakestTopic = Object.entries(practice.topics).sort((a, b) => {
    const aAccuracy = a[1].correct / a[1].attempted;
    const bAccuracy = b[1].correct / b[1].attempted;
    return aAccuracy - bAccuracy;
  })[0];
  const topicSubjects = {
    Percentages: 'Aptitude', 'Time and Work': 'Aptitude', 'Number series': 'Logical reasoning',
    Vocabulary: 'Verbal ability', Ratios: 'Data interpretation', OOP: 'Technical MCQ', Loops: 'Programming fundamentals',
    'SELECT and ORDER BY': 'SQL', 'GROUP BY': 'SQL', JOIN: 'SQL',
  };
    const topicStats = [
      ...Object.entries(dsa.topics).map(([name, counts]) => ({
        name, group: 'DSA', successful: counts.solved, total: counts.total,
      })),
      ...Object.entries(practice.topics).map(([name, counts]) => ({
        name, group: 'Practice', successful: counts.correct, total: counts.attempted,
      })),
    ];
    const topicSuccessTotal = topicStats.reduce((total, topic) => total + topic.successful, 0);
    const topicChartCircumference = 2 * Math.PI * 44;
    let topicChartOffset = 0;
    const topicChartSegments = topicStats.map((topic, index) => {
      const segmentLength = topicSuccessTotal ? topicChartCircumference * topic.successful / topicSuccessTotal : 0;
      const segmentOffset = topicChartOffset;
      topicChartOffset += segmentLength;
      return { ...topic, index, segmentLength, segmentOffset };
    });
  return (
    <div className="practice-page analytics-page">
      <div className="feature-heading"><div><p className="eyebrow">MEASURED FROM SAVED ACTIVITY</p><h1>Insights</h1></div><div className="analytics-toolbar"><label>Period<select value={period} onChange={(event) => setPeriod(event.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option></select></label><label>Subject<select value={subject} onChange={(event) => setSubject(event.target.value)}><option value="">All subjects</option>{['SQL','Aptitude','Logical reasoning','Verbal ability','Data interpretation','Technical MCQ','Programming fundamentals','Company preparation','Job-specific practice'].map((value) => <option key={value}>{value}</option>)}</select></label></div></div>
      <div className="analytics-metrics">
        {[['Learning hours tracked', overview.learning_hours], ['Lessons tracked', overview.lessons_completed], ['Practice attempts', overview.practice_sessions], ['DSA problems solved', dsa.solved], ['Completed interviews', interviews.completed], ['Average interview score', interviews.average_score == null ? '—' : `${interviews.average_score}%`], ['AI speech interview score', aiInterviewAverage == null ? '—' : `${aiInterviewAverage}%`], ['Practice accuracy', practice.accuracy == null ? '—' : `${practice.accuracy}%`], ['Revision sessions', overview.revision_sessions]].map(([label, value]) => <div className="card analytics-metric" key={label}><small>{label}</small><strong>{value}</strong></div>)}
      </div>
      <section className="card analytics-card ai-interview-analytics">
        <p className="eyebrow">AI SPEECH MOCK INTERVIEW</p><h2>Profile-based interview progress</h2>
        {aiInterviewHistoryError && <p className="form-error" role="alert">{aiInterviewHistoryError}</p>}
        {aiInterviewHistory.length
          ? <div className="ai-analytics-history">{aiInterviewHistory.slice(0, 5).map((item, index) => <div className="history-row" key={`${item.timestamp}-${index}`}><span><strong>{item.profile.company} · {item.profile.role}</strong><small>{item.type} · {new Date(item.timestamp).toLocaleDateString()}</small></span><b>{item.score}/100</b></div>)}</div>
          : <p className="empty-copy">Complete a profile-based mock interview to add a score to your progress.</p>}
        <Link className="primary-btn recommendation-link" to="/ai-interview">Start AI Interview</Link>
      </section>
      <div className="analytics-grid">
        <section className="card analytics-card"><p className="eyebrow">DSA PROGRESS</p><h2>Completion by difficulty</h2>
          {Object.entries(dsa.difficulty).map(([name, counts]) => <div className="analytics-bar" key={name}><span>{name}</span><div className="report-track"><i style={{ width: `${counts.total ? counts.solved / counts.total * 100 : 0}%` }} /></div><strong>{counts.solved}/{counts.total}</strong></div>)}
          <p className="empty-copy">{dsa.solved} of {dsa.total_problems} original problems have passing saved runs. Submission success rate: {dsa.submission_success_rate == null ? 'no submissions yet' : `${dsa.submission_success_rate}%`} ({dsa.accepted_submissions}/{dsa.total_submissions}).</p>
        </section>
        <section className="card analytics-card"><p className="eyebrow">INTERVIEW SCORES</p><h2>Recent completed sessions</h2>
          {interviews.recent_scores.length ? <div className="score-chart" role="img" aria-label="Recent interview scores, based on completed Gemini evaluations">{interviews.recent_scores.slice().reverse().map((item) => <div className="score-column" key={`${item.created_at}-${item.mode}`}><strong>{item.score}</strong><i style={{ height: `${Math.max(4, item.score)}%` }} /><small>{item.mode}</small></div>)}</div> : <p className="empty-copy">No scored interview sessions yet. Complete a Gemini-enabled interview to see the score graph.</p>}
          {interviews.score_change != null && <p className="empty-copy">Score change from the previous completed interview: {interviews.score_change > 0 ? '+' : ''}{interviews.score_change} points.</p>}
          {Object.entries(interviews.category_scores).map(([name, value]) => <div className="analytics-bar" key={name}><span>{name}</span><div className="report-track"><i style={{ width: `${value}%` }} /></div><strong>{value}%</strong></div>)}
        </section>
      </div>
      <section className="card analytics-card topic-breakdown"><p className="eyebrow">TOPIC BREAKDOWN</p><h2>Practice by topic</h2>
        {topicStats.length ? <div className="topic-breakdown-layout">
          <div className="topic-donut" role="img" aria-label={`${topicSuccessTotal} successful questions across ${topicStats.length} topics`}>
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle className="topic-donut-track" cx="60" cy="60" r="44" />
              {topicChartSegments.map((topic) => {
                if (!topic.segmentLength) return null;
                return <circle
                  key={`${topic.group}-${topic.name}`}
                  className="topic-donut-segment"
                  cx="60"
                  cy="60"
                  r="44"
                  stroke={TOPIC_CHART_COLORS[topic.index % TOPIC_CHART_COLORS.length]}
                  strokeDasharray={`${topic.segmentLength} ${topicChartCircumference - topic.segmentLength}`}
                  strokeDashoffset={-topic.segmentOffset}
                  transform="rotate(-90 60 60)"
                />;
              })}
            </svg>
            <div className="topic-donut-label"><strong>{topicSuccessTotal}</strong><span>successful<br />questions</span></div>
          </div>
          <ul className="topic-breakdown-legend">
            {topicStats.map((topic, index) => <li key={`${topic.group}-${topic.name}`}>
              <span className="topic-legend-dot" style={{ backgroundColor: TOPIC_CHART_COLORS[index % TOPIC_CHART_COLORS.length] }} />
              <span className="topic-legend-name"><strong>{topic.name}</strong><small>{topic.group} · {topic.successful}/{topic.total}</small></span>
              <b>{topic.total ? Math.round(topic.successful / topic.total * 100) : 0}%</b>
            </li>)}
          </ul>
        </div> : <p className="empty-copy">No practice attempts in this period yet.</p>}
      </section>
      {target_job && <section className="card analytics-card"><p className="eyebrow">LATEST JOB ANALYSIS · {target_job.company}</p><h2>Skill evidence for {target_job.title}</h2>{target_job.requirements.map((item) => <div className="history-row" key={item.skill}><span><strong>{item.skill}</strong><small>{item.evidence}</small></span><b>{item.status}</b></div>)}</section>}
      {weakestTopic && <section className="card analytics-card"><p className="eyebrow">NEXT STEP FROM YOUR RECENT RESULTS</p><h2>Practice {weakestTopic[0]}</h2><p className="empty-copy">{weakestTopic[1].correct} correct out of {weakestTopic[1].attempted} saved attempts in this topic.</p><a className="primary-btn recommendation-link" href={topicSubjects[weakestTopic[0]] === 'SQL' ? '/sql' : `/practice/${encodeURIComponent(topicSubjects[weakestTopic[0]] || weakestTopic[0])}`}>Review this topic</a></section>}
    </div>
  );
}

function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [filter, setFilter] = useState('All');
  const [prefs, setPrefs] = useState(null);
  const [newReminder, setNewReminder] = useState('');
  const [newDate, setNewDate] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const [nextNotifications, nextReminders, nextPrefs] = await Promise.all([
      apiJson('/api/notifications'),
      apiJson('/api/reminders'),
      apiJson('/api/notification-preferences')
    ]);
    setNotifications(nextNotifications);
    setReminders(nextReminders);
    setPrefs(nextPrefs);
  };
  const runAction = async (action) => {
    setError('');
    try {
      await action();
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  useEffect(() => { load().catch((requestError) => setError(requestError.message)); }, []);

  const markRead = (id) => runAction(() => apiJson(`/api/notifications/${id}/read`, { method: 'PATCH' }));
  const markAll = () => runAction(() => apiJson('/api/notifications/read-all', { method: 'PATCH' }));
  const removeNotification = (id) => runAction(() => apiJson(`/api/notifications/${id}`, { method: 'DELETE' }));
  const saveReminder = async () => {
    if (!newReminder || !newDate) return;
    await runAction(() => apiJson('/api/reminders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newReminder, reminder_type: 'learning', due_at: newDate, action_url: '/dsa' })
    }));
    setNewReminder(''); setNewDate('');
  };
  const togglePreference = async (key) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    await runAction(async () => {
      const result = await apiJson('/api/notification-preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      setPrefs(result.preferences);
    });
  };
  const filtered = notifications.filter((item) => filter === 'All' || (filter === 'Unread' ? !item.is_read : item.category === filter.toLowerCase()));

  return (
    <div className="notifications-page">
      <div className="notifications-heading"><div><p className="eyebrow">STUDENT NOTIFICATION CENTER</p><h1>Notifications</h1></div><button className="secondary-btn" onClick={markAll}>Mark all as read</button></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="notifications-layout">
        <section className="notifications-main">
          <div className="notification-filters">{['All','Unread','Learning','Test','Interview','Job'].map((item) => <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}</button>)}</div>
          {filtered.length ? filtered.map((item) => (
            <div className={`notification-row ${item.is_read ? 'read' : 'unread'}`} key={item.id}>
              <span className={`notification-category ${item.category}`}>{item.category?.[0]?.toUpperCase()}</span>
              <button className="notification-content" onClick={() => markRead(item.id)}><strong>{item.title}</strong><p>{item.message}</p><small>{new Date(item.created_at).toLocaleString()}</small></button>
              <button className="icon-btn" onClick={() => removeNotification(item.id)}><X size={16} /></button>
            </div>
          )) : <div className="notifications-empty"><Bell size={24} /><strong>No notifications here</strong><p>Your study and recruitment updates will appear here.</p></div>}
        </section>
        <aside className="notification-settings">
          <div className="settings-title"><strong>Reminder settings</strong></div>
          {prefs && [
            ['in_app_enabled','In-app notifications'],
            ['email_enabled','Email notifications'],
            ['daily_reminders_enabled','Daily learning reminders'],
            ['test_results_enabled','Test results'],
            ['interview_results_enabled','Mock interview reports'],
            ['job_alerts_enabled','Job deadline alerts'],
            ['coding_reminders_enabled','Coding practice reminders']
          ].map(([key,label]) => <label className="toggle-row" key={key}><span>{label}</span><input type="checkbox" checked={Boolean(prefs[key])} onChange={() => togglePreference(key)} /></label>)}
          <div className="settings-title reminder-title"><strong>Add reminder</strong></div>
          <input className="reminder-input" value={newReminder} onChange={(e) => setNewReminder(e.target.value)} placeholder="Revise arrays" />
          <input className="reminder-input" type="datetime-local" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          <button className="primary-btn" onClick={saveReminder}>Save reminder</button>
          <div className="saved-reminders">{reminders.slice(0,5).map((reminder) => <div key={reminder.id}><span>{reminder.title}</span><small>{new Date(reminder.due_at).toLocaleString()}</small></div>)}</div>
        </aside>
      </div>
    </div>
  );
}

function Metric({ icon: Icon, label, value, trend, color }) {
  return (
    <div className="metric-card">
      <div className={`metric-icon ${color}`}><Icon size={21} /></div>
      <div><small>{label}</small><strong>{value}</strong></div>
      <em className={color}>{trend}</em>
    </div>
  );
}

function SettingsPage() {
  const { settings, setSettings } = useContext(ThemeContext);
  const [searchParams] = useSearchParams();
  const [section, setSection] = useState(() => searchParams.get('section') === 'email' ? 'Account and email' : 'Profile');
  const [profile, setProfile] = useState(null);
  const [account, setAccount] = useState(null);
  const [learning, setLearning] = useState(null);
  const [privacy, setPrivacy] = useState({ profile_visibility: 'private' });
  const [notificationPrefs, setNotificationPrefs] = useState(null);
  const [mailSettings, setMailSettings] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      apiJson('/api/settings/profile'),
      apiJson('/api/settings/preferences'),
      apiJson('/api/notification-preferences'),
      apiJson('/api/calendar/settings'),
    ]).then(([profileData, preferences, notificationData, emailSettings]) => {
      setProfile(profileData.profile);
      setAccount(profileData.user);
      setLearning(preferences.learning);
      setPrivacy(preferences.privacy);
      setNotificationPrefs(notificationData);
      setMailSettings(emailSettings);
    }).catch((requestError) => setError(requestError.message));
  }, []);

  const saveProfile = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const data = await apiJson('/api/settings/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });
      setProfile(data.profile);
      setAccount(data.user);
      setSettings((current) => ({ ...current, profile: data.profile }));
      setMessage('Profile saved.');
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  const savePreferences = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const data = await apiJson('/api/settings/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appearance: settings.appearance, learning, privacy }),
      });
      setLearning(data.learning);
      setPrivacy(data.privacy);
      setSettings((current) => ({ ...current, appearance: data.appearance, learning: data.learning, privacy: data.privacy }));
      setMessage('Preferences saved.');
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  const saveNotifications = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const data = await apiJson('/api/notification-preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notificationPrefs),
      });
      setNotificationPrefs(data.preferences);
      setMessage('Notification preferences saved.');
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  const sendTestEmail = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await apiJson('/api/settings/test-email', { method: 'POST' });
      setMessage(`Test email sent to ${result.registered_email}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const exportData = async () => {
    setError(''); setMessage('');
    try {
      const response = await fetch(`${API_BASE}/api/privacy/export`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to export data');
      const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url; link.download = 'ai-career-academy-data.json'; link.click();
      URL.revokeObjectURL(url);
      setMessage('Your data export was downloaded.');
    } catch (requestError) { setError(requestError.message); }
  };

  const requestDeletion = async () => {
    if (!window.confirm('Submit an account deletion request? This demo will record a request but cannot securely delete an authenticated account.')) return;
    setError(''); setMessage('');
    try {
      const response = await fetch(`${API_BASE}/api/privacy/requests`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request_type: 'account_deletion' })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to submit request');
      setMessage(`Deletion request ${data.id} recorded as pending; it has not deleted your account.`);
    } catch (requestError) { setError(requestError.message); }
  };

  const sections = ['Profile', 'Account and email', 'Password and security', 'Appearance', 'Notifications', 'Privacy', 'Learning preferences'];
  return <div className="settings-page">
    <div className="feature-heading"><div><p className="eyebrow">YOUR ACCOUNT</p><h1>Settings</h1></div></div>
    <div className="settings-layout">
      <nav className="card settings-nav" aria-label="Settings sections">{sections.map((item) => <button key={item} className={section === item ? 'active' : ''} onClick={() => { setSection(item); setError(''); setMessage(''); }}>{item}</button>)}</nav>
      <section className="card settings-content">
        {error && <p className="form-error">{error}</p>}
        {message && <p className="settings-success">{message}</p>}
        {section === 'Profile' && <form className="settings-form" onSubmit={saveProfile}>
          <div><p className="eyebrow">PERSONAL PROFILE</p><h2>About you</h2><p>Your profile is connected to the signed-in account.</p></div>
          {!profile ? <p>Loading profile…</p> : <>
            <div className="settings-fields">
              {[
                ['full_name','Full name'],['preferred_name','Preferred name'],['phone','Phone'],['location','Location'],
                ['college','College'],['degree','Degree'],['department','Department'],['graduation_year','Graduation year'],
                ['career_interests','Career interests'],['bio','Short biography']
              ].map(([key,label]) => <label key={key}>{label}{key === 'bio' || key === 'career_interests' ? <textarea maxLength={1000} value={profile[key] || ''} onChange={(event) => setProfile({ ...profile, [key]: event.target.value })} /> : <input required={key === 'full_name'} maxLength={160} value={profile[key] || ''} onChange={(event) => setProfile({ ...profile, [key]: event.target.value })} />}</label>)}
              <label>Target job roles<input value={(profile.target_roles || []).join(', ')} onChange={(event) => setProfile({ ...profile, target_roles: event.target.value.split(',').map((item) => item.trim()).filter(Boolean) })} placeholder="Software Engineer, Data Analyst" /></label>
              <label>Technical skills<input value={(profile.technical_skills || []).join(', ')} onChange={(event) => setProfile({ ...profile, technical_skills: event.target.value.split(',').map((item) => item.trim()).filter(Boolean) })} placeholder="Python, SQL" /></label>
            </div>
            <p className="empty-copy">Profile photo upload is not available in the current app.</p>
            <div className="settings-actions"><button type="button" className="secondary-btn" onClick={() => apiJson('/api/settings/profile').then((data) => { setProfile(data.profile); setAccount(data.user); }).catch((requestError) => setError(requestError.message))}>Cancel</button><button className="primary-btn" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
          </>}
        </form>}
        {section === 'Appearance' && <form className="settings-form" onSubmit={savePreferences}>
          <div><p className="eyebrow">APPEARANCE</p><h2>Make the app yours</h2><p>Theme updates immediately; save to keep it on your account.</p></div>
          <label>Theme<select value={settings.appearance.theme} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, theme: event.target.value } }))}><option value="light">Light</option><option value="dark">Dark</option><option value="system">System default</option></select></label>
          <label>Accent color<select value={settings.appearance.accent} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, accent: event.target.value } }))}><option value="violet">Violet</option><option value="blue">Blue</option><option value="green">Green</option><option value="orange">Orange</option></select></label>
          <label>Layout density<select value={settings.appearance.density} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, density: event.target.value } }))}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label>
          <div className="settings-actions"><button className="primary-btn" disabled={busy}>{busy ? 'Saving…' : 'Save appearance'}</button></div>
        </form>}
        {section === 'Learning preferences' && <form className="settings-form" onSubmit={savePreferences}>
          <div><p className="eyebrow">LEARNING PLAN</p><h2>Preparation preferences</h2></div>
          {!learning ? <p>Loading preferences…</p> : <div className="settings-fields">
            <label>Target job role<input value={learning.target_role || ''} onChange={(event) => setLearning({ ...learning, target_role: event.target.value })} /></label>
            <label>Preferred programming languages<input value={(learning.programming_languages || []).join(', ')} onChange={(event) => setLearning({ ...learning, programming_languages: event.target.value.split(',').map((value) => value.trim()).filter(Boolean) })} /></label>
            <label>Current difficulty<select value={learning.difficulty} onChange={(event) => setLearning({ ...learning, difficulty: event.target.value })}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
            <label>Daily study target (minutes)<input type="number" min="10" max="720" value={learning.daily_study_minutes} onChange={(event) => setLearning({ ...learning, daily_study_minutes: Number(event.target.value) })} /></label>
            <label>Weekly study target (hours)<input type="number" min="1" max="168" value={learning.weekly_study_hours} onChange={(event) => setLearning({ ...learning, weekly_study_hours: Number(event.target.value) })} /></label>
            <label>Preferred schedule<select value={learning.preferred_schedule || 'evening'} onChange={(event) => setLearning({ ...learning, preferred_schedule: event.target.value })}><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option><option value="flexible">Flexible</option></select></label>
            <label>Resource types<input value={(learning.resource_types || []).join(', ')} onChange={(event) => setLearning({ ...learning, resource_types: event.target.value.split(',').map((value) => value.trim()).filter(Boolean) })} /></label>
          </div>}
          <div className="settings-actions"><button className="primary-btn" disabled={busy || !learning}>{busy ? 'Saving…' : 'Save learning preferences'}</button></div>
        </form>}
        {section === 'Notifications' && <form className="settings-form" onSubmit={saveNotifications}>
          <div><p className="eyebrow">REMINDERS</p><h2>Notification preferences</h2><p>These controls are stored with the existing notification settings.</p></div>
          {!notificationPrefs ? <p>Loading notification settings…</p> : <>
            <div className="settings-toggles">{[
              ['email_enabled','Email notifications'],['in_app_enabled','In-app notifications'],['browser_enabled','Browser notifications'],
              ['daily_reminders_enabled','Daily learning reminders'],['weekly_reports_enabled','Weekly progress emails'],
              ['test_results_enabled','Test results'],['interview_results_enabled','Mock interview results'],
              ['job_alerts_enabled','Job deadlines'],['coding_reminders_enabled','Coding reminders'],['recruitment_alerts_enabled','Recruitment alerts']
            ].map(([key,label]) => <label className="toggle-row" key={key}><span>{label}</span><input type="checkbox" checked={Boolean(notificationPrefs[key])} onChange={(event) => setNotificationPrefs({ ...notificationPrefs, [key]: event.target.checked })} /></label>)}</div>
            <div className="settings-fields"><label>Preferred reminder time<input type="time" value={notificationPrefs.preferred_time || '20:00'} onChange={(event) => setNotificationPrefs({ ...notificationPrefs, preferred_time: event.target.value })} /></label><label>Timezone<input value={notificationPrefs.timezone || 'UTC'} onChange={(event) => setNotificationPrefs({ ...notificationPrefs, timezone: event.target.value })} /></label><label>Quiet hours start<input type="time" value={notificationPrefs.quiet_hours_start || ''} onChange={(event) => setNotificationPrefs({ ...notificationPrefs, quiet_hours_start: event.target.value || null })} /></label><label>Quiet hours end<input type="time" value={notificationPrefs.quiet_hours_end || ''} onChange={(event) => setNotificationPrefs({ ...notificationPrefs, quiet_hours_end: event.target.value || null })} /></label></div>
            <div className="settings-actions"><button className="primary-btn" disabled={busy}>{busy ? 'Saving…' : 'Save notification settings'}</button></div>
          </>}
        </form>}
        {section === 'Privacy' && <form className="settings-form" onSubmit={savePreferences}>
          <div><p className="eyebrow">PRIVACY & DATA</p><h2>Control your data</h2><p>Export returns the stored profile and practice history. Deletion creates a pending request; it does not erase this demo account.</p></div>
          <label>Profile visibility<select value={privacy.profile_visibility || 'private'} onChange={(event) => setPrivacy({ ...privacy, profile_visibility: event.target.value })}><option value="private">Private</option><option value="public">Public</option></select></label>
          <div className="settings-actions"><button className="primary-btn" disabled={busy}>{busy ? 'Saving…' : 'Save privacy setting'}</button><button type="button" className="secondary-btn" onClick={exportData}>Export my data</button><button type="button" className="danger-btn" onClick={requestDeletion}>Request account deletion</button></div>
        </form>}
        {section === 'Account and email' && <div className="settings-form">
          <p className="eyebrow">ACCOUNT</p><h2>Account and email</h2>
          {!account ? <p>Loading account details…</p> : <>
            <div className="account-notice"><strong>{account.name}</strong><span>Signed-in account · {account.email}</span></div>
            <p>Notifications use this registered email address. To protect your account, changing it requires a separate email-verification flow.</p>
            <div className="account-notice">
              <strong>Email delivery {mailSettings?.email_delivery_ready ? 'is configured' : 'is not configured'}</strong>
              <span>{mailSettings?.registered_email ? `Calendar reminders are addressed to ${mailSettings.registered_email}.` : 'No registered notification email is available for this account.'}</span>
            </div>
            {!mailSettings?.email_delivery_ready && <p className="editor-note">Configure SMTP on the backend with EMAIL_PROVIDER=smtp, SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, SMTP_USERNAME (your Gmail address), and SMTP_PASSWORD (a Google App Password). Render Free blocks outbound SMTP, so use a backend host that allows SMTP. Restart the API after changing these settings.</p>}
            <div className="settings-actions">
              <button type="button" className="primary-btn" onClick={sendTestEmail} disabled={busy || !mailSettings?.email_delivery_ready || !mailSettings?.email_notifications_enabled}>{busy ? 'Sending…' : 'Send test email'}</button>
            </div>
          </>}
        </div>}
        {section === 'Password and security' && <div className="settings-form"><p className="eyebrow">SECURITY</p><h2>Password and sessions</h2><p>Password changes and reset links are disabled until real authentication, per-user sessions, and verified email are implemented. The current login screen only navigates to the demo app; it does not authenticate a user.</p><div className="account-notice"><strong>Secure password management is unavailable in demo mode.</strong><span>Do not use sensitive credentials with this demo authentication flow.</span></div></div>}
      </section>
    </div>
  </div>;
}

function FeaturePage({ title, kind }) {
  const navigate = useNavigate();
  const [toast, setToast] = useState('');
  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  };

  const content = {
    learning: ['Featured courses', ['Python for Data Science', 'Java Programming', 'Data Structures'], '88%', 'Continue course'],
    jobs: ['Job analysis', ['Google — Data Analyst', 'Microsoft — Software Engineer', 'Amazon — SDE I'], '92%', 'Analyze job'],
    dsa: ['Problem set', ['Two Sum', 'Valid Parentheses', 'Maximum Subarray'], '64%', 'Open problem'],
    sql: ['SQL exercises', ['Employee sales report', 'Customer retention', 'Department ranking'], '58%', 'Run query'],
    aptitude: ['Practice sections', ['Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability'], '76%', 'Start practice'],
    interviews: ['Interview sessions', ['Technical — Data Structures', 'Behavioral — STAR Method', 'Role-specific — Analyst'], '82%', 'Start interview'],
    assessments: ['Upcoming tests', ['DSA Foundation Test', 'SQL Assessment', 'Placement Mock 1'], '12', 'Open assessment'],
    analytics: ['Readiness areas', ['Technical skills', 'Coding ability', 'Communication'], '72%', 'View report'],
    settings: ['Account settings', ['Personal profile', 'Education details', 'Career preferences'], 'Profile', 'Save changes']
  };
  const [heading, items, score, action] = content[kind];

  return (
    <>
      {toast && <div className="toast"><Sparkles size={17} /> {toast}</div>}
      <div className="feature-heading">
        <div><p className="eyebrow">AI CAREER ACADEMY</p><h1>{title}</h1></div>
        <button className="primary-btn" onClick={() => notify(`${action} opened successfully`)}>{action} <ChevronRight size={17} /></button>
      </div>
      <section className="feature-grid">
        <div className="card feature-main">
          <div className="card-heading"><div><p className="eyebrow">{heading}</p><h2>Continue your preparation</h2></div><Search size={18} /></div>
          <div className="feature-list">
            {items.map((item, i) => (
              <button className="feature-row" key={item} onClick={() => notify(`${item} selected`)}>
                <span className={`subject-icon ${['blue','violet','green'][i]}`}><Layers3 size={18} /></span>
                <span><strong>{item}</strong><small>{i === 0 ? 'In progress' : i === 1 ? 'Recommended next' : 'Available now'}</small></span>
                <div className="mini-progress"><span style={{ width: `${92 - i * 17}%` }} /></div>
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        </div>
        <div className="card readiness-card">
          <p className="eyebrow">READINESS SCORE</p>
          <div className="ring" style={{ '--score': `${parseInt(score)}%` }}><strong>{score}</strong><small>Overall</small></div>
          <div className="readiness-list">
            <span><i className="green-dot" />Technical <strong>85%</strong></span>
            <span><i className="blue-dot" />Coding <strong>68%</strong></span>
            <span><i className="orange-dot" />Communication <strong>74%</strong></span>
          </div>
          <button className="secondary-btn" onClick={() => navigate('/analytics')}>View detailed report</button>
        </div>
      </section>
    </>
  );
}

function LandingPage() {
  const navigate = useNavigate();
  return (
    <div className="landing">
      <nav className="landing-nav">
        <Brand />
        <div className="landing-links"><a href="#features">Features</a><a href="#roadmap">Learning paths</a><a href="#about">About</a></div>
        <div><button className="text-btn" onClick={() => navigate('/login')}>Log in</button><button className="primary-btn" onClick={() => navigate('/register')}>Get started</button></div>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <p className="hero-pill"><Sparkles size={14} /> AI-powered career preparation</p>
          <h1>Turn your career goals into a <span>clear, personalized path.</span></h1>
          <p>Learn, practice and prepare with one connected platform built for modern placements.</p>
          <div className="hero-actions"><button className="primary-btn" onClick={() => navigate('/register')}>Start learning free <ChevronRight size={17} /></button><button className="secondary-btn" onClick={() => navigate('/dashboard')}>View demo dashboard</button></div>
          <div className="hero-proof"><span>✓ Structured roadmaps</span><span>✓ Original practice</span><span>✓ AI mock interviews</span></div>
        </div>
        <div className="hero-visual">
          <div className="hero-orb" />
          <div className="preview-window">
            <div className="preview-sidebar"><Brand compact /><span /><span /><span /><span /></div>
            <div className="preview-content">
              <small>GOOD MORNING</small><strong>Keep learning, Rahul!</strong>
              <div className="preview-cards"><i /><i /><i /><i /></div>
              <div className="preview-chart"><span /><span /><span /><span /><span /><span /></div>
            </div>
          </div>
        </div>
      </section>
      <section className="feature-strip" id="features">
        {[
          [BriefcaseBusiness, 'Job intelligence', 'Create a roadmap from any role'],
          [BookOpen, 'Learning academy', 'Structured courses and AI teaching'],
          [Code2, 'Coding practice', 'DSA, SQL and aptitude exercises'],
          [Video, 'Mock interviews', 'Role-specific feedback and practice']
        ].map(([Icon,title,description]) => (
          <div key={title}><Icon size={21} /><strong>{title}</strong><span>{description}</span></div>
        ))}
      </section>
    </div>
  );
}

function AuthPage({ mode }) {
  const navigate = useNavigate();
  const isLogin = mode === 'login';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/auth/${isLogin ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isLogin ? { email, password } : { name, email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Unable to authenticate');
      localStorage.setItem('career-academy-token', data.access_token);
      localStorage.setItem('career-academy-user', JSON.stringify(data.user));
      navigate('/dashboard');
      window.location.reload();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-page">
      <div className="auth-brand"><Brand /></div>
      <div className="auth-card">
        <div className="auth-symbol"><GraduationCap size={25} /></div>
        <p className="eyebrow">AI CAREER ACADEMY</p>
        <h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1>
        <p>{isLogin ? 'Continue your personalized preparation journey.' : 'Start building a focused career preparation plan.'}</p>
        {error && <p className="form-error">{error}</p>}
        <form onSubmit={submit}>
          {!isLogin && <label>Full name<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Rahul Sharma" /></label>}
          <label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label>Password<input type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimum 8 characters" /></label>
          {isLogin && <div className="auth-options"><label><input type="checkbox" /> Remember me</label><button type="button">Forgot password?</button></div>}
          <button className="primary-btn" type="submit" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'} <ChevronRight size={17} /></button>
        </form>
        <small>{isLogin ? 'New to AI Career Academy?' : 'Already have an account?'} <button onClick={() => navigate(isLogin ? '/register' : '/login')}>{isLogin ? 'Create account' : 'Log in'}</button></small>
      </div>
    </div>
  );
}

export default function App() {
  const authenticated = Boolean(localStorage.getItem('career-academy-token'));
  const [settings, setSettings] = useState({
    appearance: { theme: 'system', accent: 'violet', density: 'comfortable' },
    learning: {},
    privacy: { profile_visibility: 'private' },
    profile: null,
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      apiJson('/api/settings/preferences'),
      apiJson('/api/settings/profile'),
    ]).then(([preferences, profile]) => {
      if (active) setSettings({ appearance: preferences.appearance, learning: preferences.learning, privacy: preferences.privacy, profile: profile.profile });
    }).catch(() => {
        const appearance = localStorage.getItem('career-academy-appearance');
        if (active && appearance) {
          try { setSettings((current) => ({ ...current, appearance: JSON.parse(appearance) })); } catch {}
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const appearance = settings.appearance;
    const applyTheme = () => {
      const dark = appearance.theme === 'dark' || (
        appearance.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches
      );
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.documentElement.dataset.accent = appearance.accent || 'violet';
      document.documentElement.dataset.density = appearance.density || 'comfortable';
      localStorage.setItem('career-academy-appearance', JSON.stringify(appearance));
    };
    applyTheme();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.appearance]);

  return (
    <ThemeContext.Provider value={{ settings, setSettings }}>
      <Routes>
        <Route path="/welcome" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/*" element={authenticated ? <Shell /> : <Navigate to="/login" replace />} />
      </Routes>
    </ThemeContext.Provider>
  );
}
