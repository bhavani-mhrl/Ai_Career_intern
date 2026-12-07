import { getQuestionsForProfile } from './profiles.js';

const wordCount = (value) => value.trim().split(/\s+/).filter(Boolean).length;
const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').trim();
const interviewTypes = ['Technical', 'HR/Behavioral', 'Mixed'];

function answerHas(answer, pattern) {
  return pattern.test(answer);
}

function priorityFor(question, weakTopics) {
  const topic = normalize(question.topic);
  const index = weakTopics.findIndex((weakTopic) => {
    const weak = normalize(weakTopic);
    if (!weak) return false;
    if (topic.includes(weak) || weak.includes(topic)) return true;
    const dataStructures = /\b(dsa|algorithm|data structures|array|hash|tree|graph|dynamic programming|binary search|stack|queue)\b/;
    const databases = /\b(sql|database|dbms|join|query|index)\b/;
    const dataAnalysis = /\b(statistics|data analysis|data interpretation|visualization|probability|ratios)\b/;
    return (dataStructures.test(topic) && dataStructures.test(weak))
      || (databases.test(topic) && databases.test(weak))
      || (dataAnalysis.test(topic) && dataAnalysis.test(weak));
  });
  return index < 0 ? weakTopics.length + 1 : index;
}

function prioritize(questions, weakTopics) {
  return questions
    .map((item, index) => ({ item, index, priority: priorityFor(item, weakTopics) }))
    .sort((left, right) => left.priority - right.priority || left.index - right.index)
    .map(({ item }) => item);
}

function selectMainQuestions(questions, type, weakTopics) {
  const technical = prioritize(questions.filter((item) => item.type === 'Technical'), weakTopics);
  const behavioral = prioritize(questions.filter((item) => item.type === 'HR/Behavioral'), weakTopics);
  if (type === 'Technical') return technical.slice(0, 4);
  if (type === 'HR/Behavioral') return behavioral.slice(0, 4);

  const selected = [];
  for (let index = 0; selected.length < 4 && (technical[index] || behavioral[index]); index += 1) {
    if (technical[index]) selected.push(technical[index]);
    if (behavioral[index] && selected.length < 4) selected.push(behavioral[index]);
  }
  return selected;
}

export function weakTopicsFromAnalytics(analytics) {
  const practiceTopics = Object.entries(analytics?.practice?.topics || {})
    .filter(([, counts]) => counts.attempted > 0)
    .map(([topic, counts]) => ({ topic, accuracy: counts.correct / counts.attempted }))
    .filter((item) => item.accuracy < 0.6);
  const dsaTopics = Object.entries(analytics?.dsa?.topics || {})
    .filter(([, counts]) => counts.total > 0)
    .map(([topic, counts]) => ({ topic, accuracy: counts.solved / counts.total }))
    .filter((item) => item.accuracy < 0.6);
  return [...practiceTopics, ...dsaTopics]
    .sort((left, right) => left.accuracy - right.accuracy)
    .map((item) => item.topic);
}

export function startInterview(profile, type) {
  if (!interviewTypes.includes(type)) throw new Error('Choose Technical, HR/Behavioral, or Mixed interview mode.');
  const bank = getQuestionsForProfile(profile);
  const intro = bank.find((item) => item.type === 'Introduction');
  if (!intro) throw new Error(`No introduction question is available for ${profile.role}.`);

  const mainQuestions = selectMainQuestions(
    bank,
    type,
    profile.weakTopics || [],
  );
  if (mainQuestions.length < 3) throw new Error(`Not enough ${type} questions are available for this profile.`);

  return {
    profile,
    type,
    questions: [intro, ...mainQuestions].map((item, index) => ({
      ...item,
      id: `question-${index + 1}`,
      questionId: `question-${index + 1}`,
      originalQuestion: item,
      followUpCount: 0,
      askedFollowUps: [],
    })),
    transcript: [],
  };
}

function nextFollowUp(question, answer, stage) {
  if (stage.followUpCount >= 2) return null;
  const text = answer.trim();
  const lower = text.toLowerCase();
  const used = stage.askedFollowUps || [];
  const shortOrVague = wordCount(text) < 14 || /^(i don.t know|not sure|maybe|yes|no|it depends)\b/i.test(lower);
  const isTechnical = question.type === 'Technical';
  const isBehavioral = question.type === 'HR/Behavioral';

  const conditions = [
    { key: 'clarity', match: shortOrVague, pattern: /walk|specific|example/i, fallback: 'Could you walk me through one specific example or step from your approach?' },
    { key: 'example', match: isBehavioral && !answerHas(text, /\b(example|situation|project|when i|result|outcome|team|customer)\b/i), pattern: /example|situation|result|outcome/i, fallback: 'Could you share a specific example and describe your action and its result?' },
    { key: 'complexity', match: isTechnical && !answerHas(text, /\b(big[\s-]?o|complexity|time|space|o\s*\()/i), pattern: /complexity|big|time|space|cost/i, fallback: 'What are the time and space costs of your approach?' },
    { key: 'edge-cases', match: isTechnical && !answerHas(text, /\b(edge case|boundary|empty|null|duplicate|invalid|overflow|limit)\b/i), pattern: /edge|case|boundary|empty|duplicate|test/i, fallback: 'Which edge cases would you test, and how would your solution handle them?' },
  ];
  const issue = conditions.find((condition) => condition.match && !used.includes(condition.key));
  if (!issue) return null;
  const prompt = question.followUps.find((followUp) => issue.pattern.test(followUp)) || issue.fallback;
  const askedFollowUps = [...used, issue.key];
  return {
    ...question,
    id: `${question.id}-follow-up-${askedFollowUps.length}`,
    questionId: stage.questionId,
    question: prompt,
    originalQuestion: question,
    followUpOf: stage.questionId,
    isFollowUp: true,
    followUpCount: stage.followUpCount + 1,
    askedFollowUps,
  };
}

export function nextQuestion(stage, answer, history = []) {
  if (!stage || !answer.trim()) throw new Error('A question and answer are required to continue.');
  const baseQuestion = stage.originalQuestion || stage;
  const previousFollowUps = history.filter((turn) => turn.questionId === stage.questionId && turn.isFollowUp).length;
  const followUp = nextFollowUp(baseQuestion, answer, {
    ...stage,
    followUpCount: Math.max(stage.followUpCount || 0, previousFollowUps),
  });
  return {
    followUp,
    shouldContinue: Boolean(followUp),
  };
}

function scoreQuestion(question, answer, questionTurns) {
  const normalizedAnswer = normalize(answer);
  const matchedKeywords = question.keywords.filter((keyword) => {
    const normalizedKeyword = normalize(keyword);
    return normalizedKeyword && normalizedAnswer.includes(normalizedKeyword);
  });
  const keywordCoverage = Math.round((matchedKeywords.length / Math.max(question.keywords.length, 1)) * 100);
  const words = wordCount(answer);
  const startsWithStructure = /^(my approach|i would|i'd|i will|first|the first step|i start|i begin|in my|during|when i|situation)\b/i.test(answer.trim());
  const hasSequence = answerHas(answer, /\b(first|next|then|after that|finally|action|result)\b/i);
  const structure = startsWithStructure && hasSequence ? 100 : startsWithStructure ? 75 : hasSequence ? 60 : words >= 35 ? 45 : 30;
  const technical = question.type === 'Technical';
  const complexityOrExample = technical
    ? answerHas(answer, /\b(big[\s-]?o|complexity|time|space|o\s*\(|linear|logarithmic)\b/i) ? 100 : 35
    : answerHas(answer, /\b(example|situation|project|when i|result|outcome|team)\b/i) ? 100 : 30;
  const edgeCases = technical
    ? answerHas(answer, /\b(edge case|boundary|empty|null|duplicate|invalid|overflow|limit|test)\b/i) ? 100 : 35
    : answerHas(answer, /\b(constraint|challenge|result|outcome|impact)\b/i) ? 85 : 45;
  const clarityDepth = Math.min(100, Math.round((words / 55) * 100));
  const followUps = questionTurns.filter((turn) => turn.isFollowUp);
  const recovery = followUps.length
    ? Math.min(100, 50 + followUps.filter((turn) => wordCount(turn.answer) >= 14).length * 25)
    : 75;
  const score = Math.round(
    keywordCoverage * 0.3
    + structure * 0.15
    + complexityOrExample * 0.15
    + edgeCases * 0.15
    + clarityDepth * 0.15
    + recovery * 0.1,
  );
  return {
    score,
    dimensions: { keywordCoverage, structure, complexityOrExample, edgeCases, clarityDepth, recovery },
    matchedKeywords,
    keyPoints: question.keywords,
    feedback: score >= 75
      ? 'Your response covered several relevant points. Keep connecting your approach to the result.'
      : 'Add a clearer sequence of steps and support your explanation with a specific detail.',
  };
}

export function evaluate(history, profile) {
  if (!Array.isArray(history) || history.length === 0) throw new Error('Complete at least one answer before evaluating.');
  const grouped = new Map();
  history.forEach((turn) => {
    const id = turn.questionId || turn.prompt;
    if (!grouped.has(id)) grouped.set(id, { question: turn.questionData, turns: [] });
    grouped.get(id).turns.push(turn);
  });

  const perQuestion = [...grouped.values()].map(({ question, turns }) => {
    const combinedAnswer = turns.map((turn) => turn.answer).join(' ');
    const result = scoreQuestion(question, combinedAnswer, turns);
    return {
      topic: question.topic,
      question: question.question,
      score: result.score,
      feedback: result.feedback,
      keyPoints: result.keyPoints,
      matchedKeywords: result.matchedKeywords,
      dimensions: result.dimensions,
    };
  });
  const dimensionNames = {
    keywordCoverage: 'Topic coverage',
    structure: 'Answer structure',
    complexityOrExample: 'Complexity or example',
    edgeCases: 'Edge cases and constraints',
    clarityDepth: 'Clarity and depth',
    recovery: 'Follow-up recovery',
  };
  const dimensions = Object.keys(dimensionNames).map((key) => ({
    name: dimensionNames[key],
    score: Math.round(perQuestion.reduce((sum, item) => sum + item.dimensions[key], 0) / perQuestion.length),
  }));
  const perTopic = Object.fromEntries([...new Set(perQuestion.map((item) => item.topic))].map((topic) => {
    const topicScores = perQuestion.filter((item) => item.topic === topic).map((item) => item.score);
    return [topic, Math.round(topicScores.reduce((sum, value) => sum + value, 0) / topicScores.length)];
  }));
  const score = Math.round(perQuestion.reduce((sum, item) => sum + item.score, 0) / perQuestion.length);
  const strengths = dimensions.filter((item) => item.score >= 75).map((item) => item.name);
  const areasToImprove = dimensions.filter((item) => item.score < 65).map((item) => item.name);
  return {
    profile: { company: profile.company, role: profile.role, round: profile.round },
    type: history[0]?.interviewType || 'Mixed',
    score,
    perTopic,
    dimensions,
    perQuestion,
    strengths,
    areasToImprove,
    transcript: history,
    timestamp: new Date().toISOString(),
  };
}

export const AI_INTERVIEW_HISTORY_KEY = 'ai-speech-mock-interview-history';

export function loadInterviewHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(AI_INTERVIEW_HISTORY_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    throw new Error(`Unable to read AI interview history: ${error.message}`);
  }
}

export function saveInterviewResult(result) {
  const history = loadInterviewHistory();
  const updated = [result, ...history].slice(0, 50);
  try {
    localStorage.setItem(AI_INTERVIEW_HISTORY_KEY, JSON.stringify(updated));
  } catch (error) {
    throw new Error(`Unable to save AI interview history: ${error.message}`);
  }
  return updated;
}

export function practicePath(topic) {
  const normalized = normalize(topic);
  if (/\b(sql|database|dbms)\b/.test(normalized)) return '/sql';
  if (/\b(dsa|algorithm|data structures|array|hash|tree|graph)\b/.test(normalized)) return '/dsa';
  if (/\b(aptitude|percentages|time and work|profit and loss|probability)\b/.test(normalized)) return '/practice/Aptitude';
  if (/\b(statistics|data analysis|data interpretation|visualization|ratios)\b/.test(normalized)) return '/practice/Data%20interpretation';
  if (/\b(company|motivation|why tcs|why google|why microsoft)\b/.test(normalized)) return '/practice/Company%20preparation';
  if (/\b(communication|behavioral|teamwork|hr|flexibility|growth|strength|conflict|stakeholder|learning)\b/.test(normalized)) return '/practice/Verbal%20ability';
  if (/\b(project|requirement|role)\b/.test(normalized)) return '/practice/Job-specific%20practice';
  if (/\b(oop|operating systems|javascript|python|java|c#|c\+\+|programming|software|system design)\b/.test(normalized)) return '/practice/Technical%20MCQ';
  return '/practice/Job-specific%20practice';
}
