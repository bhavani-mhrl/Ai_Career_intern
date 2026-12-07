import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Camera, CheckCircle2, CircleAlert, LoaderCircle, Mic, MicOff,
  PhoneOff, Play, RotateCcw, Send, Sparkles, Trophy, Volume2, VolumeX,
} from 'lucide-react';
import {
  evaluate,
  loadInterviewHistory,
  nextQuestion,
  practicePath,
  saveInterviewResult,
  startInterview,
  weakTopicsFromAnalytics,
} from './interview/engine';
import { SAMPLE_PROFILES, loadJobProfiles } from './interview/profiles';
import { saveCalendarActivity } from './calendar/api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const INTERVIEW_TYPES = ['Technical', 'HR/Behavioral', 'Mixed'];
const VOICE_PREFERENCES = ['samantha', 'google uk english female', 'zira', 'aria', 'jenny', 'karen', 'tessa', 'victoria'];

function isSecureOrigin() {
  return window.isSecureContext || ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

function featureAllowed(feature) {
  const policy = document.featurePolicy || document.permissionsPolicy;
  return !policy || typeof policy.allowsFeature !== 'function' || policy.allowsFeature(feature);
}

function recognitionConstructor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function getVoiceAvailability() {
  if (!isSecureOrigin()) return 'Microphone and camera require HTTPS or localhost.';
  if (!featureAllowed('microphone')) return 'Microphone access is blocked by this page host policy. Typing remains available.';
  return recognitionConstructor()
    ? 'Voice input is available in supported Chrome or Edge browsers.'
    : 'Voice input is not supported in this browser. You can type your answers.';
}

function userFacingMediaError(error, device) {
  if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
    return `${device} permission was denied. ${device === 'Camera' ? 'Initials will be shown instead.' : 'You can continue by typing.'}`;
  }
  if (error?.name === 'NotFoundError') return `No ${device.toLowerCase()} device was found.`;
  if (error?.name === 'NotReadableError') return `${device} is already in use by another application.`;
  return `Unable to access the ${device.toLowerCase()}. Check browser permissions and try again.`;
}

function stopRecognition(recognition) {
  if (!recognition) return;
  try {
    recognition.stop();
  } catch (error) {
    if (error.name !== 'InvalidStateError') console.error('Unable to stop speech recognition.', error);
  }
}

function dashboardInterviewProfile(company, role) {
  const cleanRole = role.trim();
  return {
    id: 'dashboard-custom-profile',
    company: company.trim() || 'General',
    role: cleanRole,
    round: 'Role-specific mock interview',
    requiredSkills: [`${cleanRole} fundamentals`, 'Problem solving'],
    topics: [`${cleanRole} fundamentals`, 'Problem solving', 'Communication'],
    primaryLanguage: 'JavaScript',
    jdText: '',
    source: 'Dashboard request',
  };
}

export default function AIInterviewPage() {
  const [profiles, setProfiles] = useState(SAMPLE_PROFILES);
  const [profilesError, setProfilesError] = useState('');
  const [selectedProfileId, setSelectedProfileId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('profile') || (params.get('role')?.trim() ? 'dashboard-custom-profile' : SAMPLE_PROFILES[0].id);
  });
  const [interviewType, setInterviewType] = useState(() => {
    const requestedType = new URLSearchParams(window.location.search).get('type');
    return INTERVIEW_TYPES.includes(requestedType) ? requestedType : 'Mixed';
  });
  const [weakTopics, setWeakTopics] = useState([]);
  const [history, setHistory] = useState([]);
  const [phase, setPhase] = useState('setup');
  const [session, setSession] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [transcript, setTranscript] = useState([]);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [cameraStatus, setCameraStatus] = useState('');
  const [cameraStream, setCameraStream] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [voices, setVoices] = useState([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [analyticsNotice, setAnalyticsNotice] = useState('');
  const [activitySaveMessage, setActivitySaveMessage] = useState('');
  const interviewStartedAt = useRef(null);
  const [displayName] = useState(() => {
    try {
      const savedUser = localStorage.getItem('career-academy-user');
      const user = savedUser ? JSON.parse(savedUser) : {};
      return user.preferred_name || user.name || user.full_name || 'Student';
    } catch (nameError) {
      console.error('Unable to read the saved student name.', nameError);
      return 'Student';
    }
  });
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const recognitionRef = useRef(null);
  const micOnRef = useRef(false);
  const mountedRef = useRef(false);
  const callActiveRef = useRef(false);
  const answerRef = useRef(answer);
  const speechPrefixRef = useRef('');
  const speechFinalRef = useRef('');

  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) || (profileLoading ? null : profiles[0]);
  const recognitionSupported = typeof window !== 'undefined' && Boolean(recognitionConstructor());
  const synthesisSupported = typeof window !== 'undefined' && Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);
  const secureOrigin = typeof window !== 'undefined' && isSecureOrigin();
  const voiceAvailability = useMemo(() => getVoiceAvailability(), [recognitionSupported, secureOrigin]);
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'S';

  useEffect(() => {
    let active = true;
    loadJobProfiles(API_BASE)
      .then((items) => {
        if (!active) return;
        const params = new URLSearchParams(window.location.search);
        const requestedRole = params.get('role')?.trim() || '';
        const customProfile = requestedRole
          ? dashboardInterviewProfile(params.get('company') || '', requestedRole)
          : null;
        setProfiles(customProfile ? [...items, customProfile] : items);
        const requestedProfile = params.get('profile');
        if (customProfile) setSelectedProfileId(customProfile.id);
        else if (requestedProfile && items.some((profile) => profile.id === requestedProfile)) setSelectedProfileId(requestedProfile);
        const requestedType = params.get('type');
        if (INTERVIEW_TYPES.includes(requestedType)) setInterviewType(requestedType);
      })
      .catch((requestError) => {
        if (!active) return;
        const params = new URLSearchParams(window.location.search);
        const requestedRole = params.get('role')?.trim() || '';
        const customProfile = requestedRole ? dashboardInterviewProfile(params.get('company') || '', requestedRole) : null;
        if (customProfile) {
          setProfiles([...SAMPLE_PROFILES, customProfile]);
          setSelectedProfileId(customProfile.id);
        }
        setProfilesError(`${requestError.message} Sample profiles are still available.`);
      })
      .finally(() => { if (active) setProfileLoading(false); });
    fetch(`${API_BASE}/api/analytics?period=all`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Unable to load practice performance.');
        if (active) setWeakTopics(weakTopicsFromAnalytics(data));
      })
      .catch((requestError) => { if (active) setAnalyticsNotice(`Weak-topic prioritization is unavailable: ${requestError.message}`); });
    try {
      setHistory(loadInterviewHistory());
    } catch (storageError) {
      setHistoryError(storageError.message);
    }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    answerRef.current = answer;
  }, [answer]);

  useEffect(() => {
    const synthesis = window.speechSynthesis;
    if (!synthesis) return undefined;
    const updateVoices = () => setVoices(synthesis.getVoices());
    updateVoices();
    synthesis.addEventListener?.('voiceschanged', updateVoices);
    synthesis.onvoiceschanged = updateVoices;
    return () => {
      synthesis.removeEventListener?.('voiceschanged', updateVoices);
      if (synthesis.onvoiceschanged === updateVoices) synthesis.onvoiceschanged = null;
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch((playError) => {
        if (cameraStreamRef.current === cameraStream && callActiveRef.current) {
          setCameraStatus(`Camera preview could not start: ${playError.message}`);
        }
      });
    }
  }, [cameraStream]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      callActiveRef.current = false;
      micOnRef.current = false;
      stopRecognition(recognitionRef.current);
      window.speechSynthesis?.cancel();
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function speak(text) {
    if (!synthesisSupported || voiceMuted || !text) return;
    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    const availableVoices = voices.length ? voices : synthesis.getVoices();
    const preferred = availableVoices.find((voice) => VOICE_PREFERENCES.some((name) => voice.name.toLowerCase().includes(name)));
    utterance.voice = preferred || availableVoices.find((voice) => voice.lang.toLowerCase().startsWith('en')) || null;
    utterance.lang = utterance.voice?.lang || 'en-US';
    utterance.rate = 0.96;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = (speechEvent) => {
      setIsSpeaking(false);
      if (speechEvent.error !== 'canceled' && speechEvent.error !== 'interrupted') {
        setVoiceError('The selected speech voice could not read this question. You can continue by typing.');
      }
    };
    synthesis.speak(utterance);
  }

  function stopCamera() {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraStream(null);
    setCameraStatus('');
  }

  function stopVoice() {
    micOnRef.current = false;
    stopRecognition(recognitionRef.current);
    recognitionRef.current = null;
    setIsListening(false);
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  }

  async function startCamera() {
    setCameraStatus('Requesting camera permission…');
    if (!secureOrigin) {
      setCameraStatus('Camera requires HTTPS or localhost. Initials are shown instead.');
      return;
    }
    if (!featureAllowed('camera')) {
      setCameraStatus('Camera access is blocked by this page host policy. Initials are shown instead.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('Camera access is unavailable in this browser. Initials are shown instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (!mountedRef.current || !callActiveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStreamRef.current = stream;
      setCameraStream(stream);
      setCameraStatus('Camera connected.');
    } catch (cameraError) {
      setCameraStatus(userFacingMediaError(cameraError, 'Camera'));
    }
  }

  async function startListening() {
    if (!recognitionSupported) return;
    if (!secureOrigin) {
      setVoiceError('Microphone access requires HTTPS or localhost. You can continue by typing.');
      return;
    }
    if (!featureAllowed('microphone')) {
      setVoiceError('Microphone access is blocked by this page host policy. You can continue by typing.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone permission cannot be checked in this browser. You can continue by typing.');
      return;
    }
    try {
      const permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      permissionStream.getTracks().forEach((track) => track.stop());
    } catch (permissionError) {
      setVoiceError(userFacingMediaError(permissionError, 'Microphone'));
      return;
    }
    if (!callActiveRef.current) return;

    const Recognition = recognitionConstructor();
    if (!Recognition) return;
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    micOnRef.current = true;
    speechPrefixRef.current = answerRef.current.trim();
    speechFinalRef.current = '';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.onstart = () => {
      setIsListening(true);
      setVoiceError('');
    };
    recognition.onresult = (event) => {
      let interim = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const recognized = event.results[index][0].transcript.trim();
        if (event.results[index].isFinal) speechFinalRef.current = `${speechFinalRef.current} ${recognized}`.trim();
        else interim = `${interim} ${recognized}`.trim();
      }
      setAnswer([speechPrefixRef.current, speechFinalRef.current, interim].filter(Boolean).join(' '));
    };
    recognition.onerror = (recognitionEvent) => {
      if (recognitionEvent.error === 'no-speech' || recognitionEvent.error === 'aborted') return;
      micOnRef.current = false;
      setIsListening(false);
      if (recognitionEvent.error === 'not-allowed' || recognitionEvent.error === 'service-not-allowed') {
        setVoiceError('Voice input permission was denied or blocked by the browser. You can continue by typing.');
      } else if (recognitionEvent.error === 'network') {
        setVoiceError('The browser speech service is unavailable because of a network issue. You can continue by typing.');
      } else {
        setVoiceError(`Voice input stopped (${recognitionEvent.error}). You can continue by typing.`);
      }
    };
    recognition.onend = () => {
      setIsListening(false);
      if (micOnRef.current && recognitionRef.current === recognition) {
        window.setTimeout(() => {
          if (!micOnRef.current || recognitionRef.current !== recognition) return;
          try {
            recognition.start();
          } catch (startError) {
            micOnRef.current = false;
            setVoiceError(`Voice input could not restart: ${startError.message}. You can continue by typing.`);
          }
        }, 250);
      }
    };
    setVoiceError('');
    try {
      recognition.start();
    } catch (startError) {
      micOnRef.current = false;
      setVoiceError(`Voice input could not start: ${startError.message}. You can continue by typing.`);
    }
  }

  function startCall() {
    if (!selectedProfile) {
      setError('Choose a job profile before starting the interview.');
      return;
    }
    setError('');
    setNotice('');
    setVoiceError('');
    const profile = { ...selectedProfile, weakTopics };
    let started;
    try {
      started = startInterview(profile, interviewType);
    } catch (startError) {
      setError(startError.message);
      return;
    }
    setSession(started);
    setCurrentQuestion(started.questions[0]);
    setQuestionIndex(0);
    setTranscript([]);
    setAnswer('');
    setResult(null);
    setActivitySaveMessage('');
    interviewStartedAt.current = Date.now();
    setPhase('call');
    callActiveRef.current = true;
    startCamera();
    speak(started.questions[0].question);
  }

  async function requestCoachFollowUp(stage, currentAnswer, localFollowUp) {
    if ((stage.followUpCount || 0) >= 2) return null;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(`${API_BASE}/api/ai-interview/coach`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'follow_up',
          company: session.profile.company,
          role: session.profile.role,
          round: session.profile.round,
          interview_type: interviewType,
          topic: (stage.originalQuestion || stage).topic,
          jd_text: (session.profile.jdText || '').slice(0, 10000),
          question: stage.question,
          answer: currentAnswer,
          previous_follow_ups: transcript.filter((turn) => turn.questionId === stage.questionId && turn.isFollowUp).map((turn) => turn.question),
          follow_up_count: stage.followUpCount || 0,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'The optional AI coach request failed.');
      if (!data.ai_enabled) return localFollowUp;
      if (data.question === null) return null;
      if (typeof data.question !== 'string' || data.question.length < 10 || data.question.length > 500) {
        throw new Error('The optional AI coach returned an invalid follow-up question.');
      }
      return {
        ...(localFollowUp || stage),
        id: `${stage.questionId}-ai-follow-up-${(stage.followUpCount || 0) + 1}`,
        questionId: stage.questionId,
        question: data.question,
        originalQuestion: stage.originalQuestion || stage,
        followUpOf: stage.questionId,
        isFollowUp: true,
        followUpCount: (stage.followUpCount || 0) + 1,
        askedFollowUps: stage.askedFollowUps || [],
      };
    } catch (requestError) {
      setNotice(`Optional AI coaching is unavailable: ${requestError.message} The local interviewer will continue.`);
      return localFollowUp;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  async function recordAnswer(turns) {
    callActiveRef.current = false;
    const assessed = evaluate(turns, session.profile);
    assessed.type = session.type;
    setResult(assessed);
    setPhase('result');
    stopVoice();
    stopCamera();
    try {
      setHistory(saveInterviewResult(assessed));
      setHistoryError('');
    } catch (storageError) {
      setHistoryError(storageError.message);
    }
    setActivitySaveMessage('Saving this result to calendar history…');
    try {
      await saveCalendarActivity({
        activity_type: 'ai_mock_interview',
        title: `${assessed.profile.company} · ${assessed.profile.role} interview`,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        score: assessed.score,
        duration_seconds: interviewStartedAt.current ? Math.max(0, Math.floor((Date.now() - interviewStartedAt.current) / 1000)) : 0,
        questions_attempted: assessed.perQuestion.length,
        result_reference: `ai-interview-${assessed.timestamp}`,
        details: assessed,
      });
      setActivitySaveMessage('Interview result saved to calendar activity history.');
    } catch (activityError) {
      setActivitySaveMessage(`Interview completed, but calendar history could not be saved: ${activityError.message}`);
    }
  }

  async function submitAnswer() {
    const currentAnswer = answer.trim();
    if (!currentAnswer || !currentQuestion || isAdvancing) return;
    stopVoice();
    stopCamera();
    setError('');
    setIsAdvancing(true);
    const originalQuestion = currentQuestion.originalQuestion || currentQuestion;
    const turn = {
      questionId: currentQuestion.questionId,
      stageId: currentQuestion.id,
      question: currentQuestion.question,
      questionData: originalQuestion,
      answer: currentAnswer,
      topic: originalQuestion.topic,
      type: originalQuestion.type,
      interviewType: session.type,
      isFollowUp: Boolean(currentQuestion.isFollowUp),
    };
    const updatedTranscript = [...transcript, turn];
    setTranscript(updatedTranscript);
    setAnswer('');
    try {
      const local = nextQuestion(currentQuestion, currentAnswer, transcript).followUp;
      const followUp = await requestCoachFollowUp(currentQuestion, currentAnswer, local);
      if (followUp) {
        setCurrentQuestion(followUp);
        speak(followUp.question);
      } else if (questionIndex + 1 < session.questions.length) {
        const nextIndex = questionIndex + 1;
        const next = session.questions[nextIndex];
        setQuestionIndex(nextIndex);
        setCurrentQuestion(next);
        speak(next.question);
      } else {
        await recordAnswer(updatedTranscript);
      }
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsAdvancing(false);
    }
  }

  async function endCall() {
    callActiveRef.current = false;
    stopVoice();
    stopCamera();
    if (!transcript.length) {
      setPhase('setup');
      setSession(null);
      setCurrentQuestion(null);
      setAnswer('');
      setNotice('The interview ended before an answer was recorded.');
      return;
    }
    await recordAnswer(transcript);
    setNotice(answer.trim() ? 'The unsent draft was not included in the evaluation.' : '');
  }

  function toggleVoiceMute() {
    setVoiceMuted((muted) => {
      if (!muted) {
        window.speechSynthesis?.cancel();
        setIsSpeaking(false);
      }
      return !muted;
    });
  }

  function beginAnother() {
    callActiveRef.current = false;
    stopVoice();
    stopCamera();
    setPhase('setup');
    setSession(null);
    setCurrentQuestion(null);
    setTranscript([]);
    setAnswer('');
    setResult(null);
    setError('');
  }

  const latestScores = history.slice(0, 6).reverse();
  const scoreTrend = latestScores.map((item) => item.score);
  const currentQuestionNumber = Math.min(questionIndex + 1, session?.questions.length || 1);
  const greetingName = displayName.split(/\s+/)[0];

  return (
    <div className={`practice-page ai-interview-page ${phase === 'call' ? 'in-call' : ''}`}>
      {phase !== 'call' && (
        <div className="feature-heading ai-interview-heading">
          <div><p className="eyebrow">PROFILE-DRIVEN VOICE PRACTICE</p><h1>AI Speech Mock Interview</h1></div>
          {phase === 'result' && <span className="ai-status ready"><CheckCircle2 size={14} /> Interview complete</span>}
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="editor-note" role="status">{notice}</p>}
      {profilesError && <p className="editor-note" role="status">{profilesError}</p>}
      {analyticsNotice && phase === 'setup' && <p className="editor-note" role="status">{analyticsNotice}</p>}

      {phase === 'setup' && (
        <section className="card interview-setup ai-interview-setup">
          <div className="ai-interview-setup-copy">
            <p className="eyebrow">YOUR NEXT PRACTICE CALL</p>
            <h2>Choose a role and interview style</h2>
            <p>Questions are based on the selected role and its required topics. The interviewer follows up on short or incomplete answers. Rule-based practice works without an API key.</p>
          </div>
          <label>Job profile
            <select value={selectedProfile?.id || ''} onChange={(event) => setSelectedProfileId(event.target.value)} disabled={profileLoading && profiles.length === 0}>
              {profiles.map((profile) => <option value={profile.id} key={profile.id}>{profile.company} · {profile.role} · {profile.round}</option>)}
            </select>
          </label>
          <label>Interview type
            <select value={interviewType} onChange={(event) => setInterviewType(event.target.value)}>
              {INTERVIEW_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          {selectedProfile && selectedProfile.source !== 'Dashboard request' && <Link className="profile-context-link" to={`/jobs/${encodeURIComponent(selectedProfile.id)}`}>Review {selectedProfile.company} {selectedProfile.role} profile</Link>}
          <div className="voice-availability" role="status">
            <span className={recognitionSupported && secureOrigin && featureAllowed('microphone') ? 'availability-dot available' : 'availability-dot'} />
            <span><strong>Before the call</strong><small>{voiceAvailability} {synthesisSupported ? 'Asis voice output is available.' : 'Speech output is not available in this browser.'}</small></span>
          </div>
          {!secureOrigin && <p className="editor-note">Camera and microphone access need HTTPS or localhost. Typing is always available.</p>}
          {!featureAllowed('camera') && <p className="editor-note">The page host policy blocks camera access; the interview will show initials instead.</p>}
          {cameraStatus && <p className="editor-note">{cameraStatus}</p>}
          <button className="primary-btn" onClick={startCall} disabled={!selectedProfile}><Play size={16} /> Start interview</button>
        </section>
      )}

      {phase === 'call' && session && currentQuestion && (
        <section className="ai-call-room">
          <header className="ai-call-header">
            <button className="text-btn" onClick={endCall} disabled={isAdvancing}><ArrowLeft size={16} /> Exit call</button>
            <div><strong>{session.profile.company} · {session.profile.role}</strong><small>{session.profile.round} · {session.type} · Question {currentQuestionNumber} of {session.questions.length}</small></div>
            <span className="call-live-indicator"><i /> Live</span>
          </header>
          <div className="ai-video-tiles">
            <div className={`ai-video-tile interviewer-tile ${isSpeaking ? 'speaking' : ''}`}>
              <div className="asis-avatar"><span>A</span><i /><i /><i /></div>
              <div className="video-tile-caption"><strong>Asis</strong><small>{isSpeaking ? 'Speaking' : 'AI interviewer'}</small></div>
            </div>
            <div className="ai-video-tile student-tile">
              {cameraStream
                ? <video ref={videoRef} autoPlay muted playsInline aria-label="Mirrored webcam preview" />
                : <div className="student-initials">{initials}</div>}
              <div className="video-tile-caption"><strong>{greetingName}</strong><small>{cameraStatus || 'Camera preview'}</small></div>
            </div>
          </div>
          <div className="ai-call-transcript" aria-live="polite">
            {transcript.length === 0
              ? <p className="empty-copy">Your conversation will appear here as you answer.</p>
              : transcript.map((turn, index) => (
                <article className="transcript-turn" key={`${turn.stageId}-${index}`}>
                  <p><strong>Asis</strong>{turn.question}</p>
                  <p><strong>{greetingName}</strong>{turn.answer}</p>
                </article>
              ))}
            <div className="current-question"><span>ASIS · {currentQuestion.topic}</span><p>{currentQuestion.question}</p></div>
          </div>
          <label className="ai-answer-label" htmlFor="ai-interview-answer">Your answer</label>
          <textarea
            id="ai-interview-answer"
            className="ai-answer-input"
            value={answer}
            maxLength={6000}
            onChange={(event) => setAnswer(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submitAnswer();
              }
            }}
            disabled={isAdvancing}
          />
          <p className="answer-helper">Press Enter to send. Use Shift+Enter for a new line.</p>
          {voiceError && <p className="voice-error" role="status">{voiceError}</p>}
          {notice && <p className="editor-note" role="status">{notice}</p>}
          <div className="ai-call-controls">
            {recognitionSupported && <button className={`secondary-btn ${isListening ? 'listening' : ''}`} onClick={isListening ? stopVoice : startListening} disabled={isAdvancing} aria-label={isListening ? 'Stop voice input' : 'Speak your answer'}>{isListening ? <MicOff size={16} /> : <Mic size={16} />}{isListening ? 'Stop' : 'Speak'}</button>}
            <button className="secondary-btn" onClick={toggleVoiceMute} disabled={!synthesisSupported} aria-label={voiceMuted ? 'Unmute Asis voice' : 'Mute Asis voice'}>{voiceMuted ? <VolumeX size={16} /> : <Volume2 size={16} />} Voice {voiceMuted ? 'muted' : 'on'}</button>
            <button className="secondary-btn" onClick={() => speak(currentQuestion.question)} disabled={!synthesisSupported || voiceMuted}><RotateCcw size={16} /> Repeat question</button>
            <button className="primary-btn ai-send-answer" onClick={submitAnswer} disabled={!answer.trim() || isAdvancing}>{isAdvancing ? <LoaderCircle className="spin" size={16} /> : <Send size={16} />}{isAdvancing ? 'Preparing next question' : 'Send'}</button>
            <button className="end-call-btn" onClick={endCall} disabled={isAdvancing} aria-label="End call"><PhoneOff size={17} /> End call</button>
          </div>
          <p className="call-security-note"><Camera size={13} /> Media stays in this browser. Mic and camera tracks stop after Send, End call, or leaving the page.</p>
        </section>
      )}

      {phase === 'result' && result && (
        <section className="card ai-interview-result">
          {activitySaveMessage && <p className={activitySaveMessage.startsWith('Interview completed,') ? 'form-error' : 'editor-note'} role="status">{activitySaveMessage}</p>}
          <div className="ai-result-score">
            <div><Trophy size={21} /><span><small>FINAL SCORE</small><strong>{result.score}<small>/100</small></strong></span></div>
            <p>{result.profile.company} · {result.profile.role} · {result.type}</p>
          </div>
          <div className="ai-result-summary">
            <div><h2>Strengths</h2>{result.strengths.length ? result.strengths.map((item) => <p key={item}><CheckCircle2 size={15} />{item}</p>) : <p>Keep practicing structured, specific answers.</p>}</div>
            <div><h2>Areas to improve</h2>{result.areasToImprove.length ? result.areasToImprove.map((item) => <p key={item}><CircleAlert size={15} />{item}</p>) : <p>No major scoring gaps in this session.</p>}</div>
          </div>
          {Object.entries(result.perTopic).some(([, topicScore]) => topicScore < 70) && (
            <div className="ai-weak-topics">
              <h2>Practice lower-scoring topics</h2>
              <div>{Object.entries(result.perTopic).filter(([, topicScore]) => topicScore < 70).map(([topic, topicScore]) => <Link className="secondary-btn" to={practicePath(topic)} key={topic}>{topic} · {topicScore}/100</Link>)}</div>
            </div>
          )}
          <div className="ai-dimension-scores">
            {result.dimensions.map((item) => <div key={item.name}><span>{item.name}</span><div className="report-track"><i style={{ width: `${item.score}%` }} /></div><strong>{item.score}</strong></div>)}
          </div>
          <h2 className="ai-feedback-heading">Per-question feedback</h2>
          <div className="ai-question-feedback">
            {result.perQuestion.map((item, index) => (
              <article className="card" key={`${item.topic}-${index}`}>
                <div><p className="eyebrow">{item.topic} · {item.score}/100</p><h3>{item.question}</h3><p>{item.feedback}</p></div>
                <div className="ai-key-points"><strong>Key points to cover</strong><ul>{item.keyPoints.map((point) => <li key={point}>{point}</li>)}</ul></div>
                <Link className="practice-topic-link" to={practicePath(item.topic)}>Practice {item.topic} <ArrowLeft size={14} /></Link>
              </article>
            ))}
          </div>
          <div className="ai-result-actions">
            <button className="secondary-btn" onClick={beginAnother}>Choose another profile</button>
            <Link className="primary-btn" to="/analytics">View Insights</Link>
          </div>
        </section>
      )}

      {phase !== 'call' && (
        <section className="card ai-interview-history">
          <div className="ai-history-heading"><div><p className="eyebrow">SAVED ON THIS DEVICE</p><h2>Interview history</h2></div><span className="ai-status">{history.length} saved</span></div>
          {historyError && <p className="form-error" role="alert">{historyError}</p>}
          {history.length > 1 && <div className="ai-history-trend" role="img" aria-label={`Recent AI interview scores: ${scoreTrend.join(', ')}`}>
            {latestScores.map((item, index) => <div key={`${item.timestamp}-${index}`}><strong>{item.score}</strong><i style={{ height: `${Math.max(4, item.score)}%` }} /><small>{new Date(item.timestamp).toLocaleDateString()}</small></div>)}
          </div>}
          {history.length
            ? history.slice(0, 8).map((item, index) => (
              <article className="ai-history-row" key={`${item.timestamp}-${index}`}>
                <span className="ai-history-score">{item.score}</span>
                <span><strong>{item.profile.company} · {item.profile.role}</strong><small>{item.type} · {new Date(item.timestamp).toLocaleString()}</small></span>
                <Link to={`/jobs/${encodeURIComponent(profiles.find((profile) => profile.company === item.profile.company && profile.role === item.profile.role)?.id || profiles[0].id)}`}>Profile</Link>
              </article>
            ))
            : <p className="empty-copy">Completed interviews will be saved here with scores and a topic breakdown.</p>}
        </section>
      )}
      {phase !== 'call' && !synthesisSupported && <p className="editor-note"><Sparkles size={14} /> Speech synthesis is not available in this browser. The interview works with typed answers.</p>}
    </div>
  );
}
