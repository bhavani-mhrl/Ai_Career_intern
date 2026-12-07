const question = (company, role, round, type, topic, prompt, keywords, followUps) => ({
  company,
  role,
  round,
  type,
  topic,
  question: prompt,
  keywords,
  followUps,
});

export const SAMPLE_PROFILES = [
  {
    id: 'sample-tcs-sde',
    company: 'TCS',
    role: 'Software Development Engineer',
    round: 'Technical + HR',
    requiredSkills: ['Data Structures and Algorithms', 'OOP', 'DBMS', 'Operating Systems', 'JavaScript'],
    topics: ['DSA', 'OOP', 'DBMS', 'Operating Systems', 'JavaScript'],
    primaryLanguage: 'JavaScript',
    jdText: 'Sample Software Development Engineer profile emphasizing problem solving, data structures, object-oriented design, databases, operating systems, and JavaScript fundamentals.',
    source: 'Sample profile',
  },
  {
    id: 'sample-google-data-analyst',
    company: 'Google',
    role: 'Data Analyst',
    round: 'Technical + HR',
    requiredSkills: ['SQL', 'Python', 'Statistics', 'Data Visualization', 'Communication'],
    topics: ['SQL', 'Python', 'Statistics', 'Data Analysis', 'Communication'],
    primaryLanguage: 'Python',
    jdText: 'Sample Data Analyst profile emphasizing SQL, Python, statistical reasoning, measurement, data visualization, and communication of findings.',
    source: 'Sample profile',
  },
  {
    id: 'sample-microsoft-swe',
    company: 'Microsoft',
    role: 'Software Engineer',
    round: 'Technical + HR',
    requiredSkills: ['Data Structures and Algorithms', 'OOP', 'Operating Systems', 'C#', 'System Design'],
    topics: ['DSA', 'OOP', 'Operating Systems', 'C#', 'System Design'],
    primaryLanguage: 'C#',
    jdText: 'Sample Software Engineer profile emphasizing algorithms, object-oriented design, operating systems, C# fundamentals, and reliable services.',
    source: 'Sample profile',
  },
];

export const QUESTION_BANK = {
  'sample-tcs-sde': [
    question('TCS', 'Software Development Engineer', 'Opening', 'Introduction', 'Projects', 'Introduce yourself and highlight a software project that best shows how you build reliable solutions.', ['project', 'responsibility', 'technical contribution'], ['What part of that project did you personally own?', 'What result did your work produce?']),
    question('TCS', 'Software Development Engineer', 'Technical', 'Technical', 'DSA', 'Given a list of numbers and a target, describe an efficient way to find two positions whose values add to the target.', ['hash map', 'lookup', 'time complexity', 'duplicate'], ['What are the time and space costs of your approach?', 'How would your approach handle duplicate values?', 'Which edge cases would you test first?']),
    question('TCS', 'Software Development Engineer', 'Technical', 'Technical', 'OOP', 'Design a small notification service that can send email and SMS messages. How would you keep the design easy to extend?', ['interface', 'encapsulation', 'separation', 'extension'], ['How would you add a new notification channel without changing existing callers?', 'Which responsibilities belong in separate classes?']),
    question('TCS', 'Software Development Engineer', 'Technical', 'Technical', 'DBMS', 'A frequently queried table has become slow as it grows. How would you investigate and improve the query?', ['index', 'query plan', 'selectivity', 'trade-off'], ['What cost can an additional index introduce?', 'How would you confirm the query improved?']),
    question('TCS', 'Software Development Engineer', 'Technical', 'Technical', 'Operating Systems', 'Two workers update the same shared counter and occasionally produce the wrong total. How would you diagnose and prevent this?', ['race condition', 'synchronization', 'lock', 'atomic'], ['What trade-off would a lock introduce?', 'How would you test the concurrent behavior?']),
    question('TCS', 'Software Development Engineer', 'Technical', 'Technical', 'JavaScript', 'In JavaScript, explain how you would handle asynchronous work and failures when one request depends on another.', ['promise', 'async', 'await', 'error handling'], ['How would you keep an error from becoming an unhandled rejection?', 'What happens if the first request fails?']),
    question('TCS', 'HR / Behavioral', 'HR/Behavioral', 'HR/Behavioral', 'Teamwork', 'Tell me about a time you worked with a teammate who had a different approach from yours.', ['situation', 'action', 'collaboration', 'result'], ['What did you do first to understand their view?', 'What changed as a result of your discussion?']),
    question('TCS', 'HR / Behavioral', 'HR/Behavioral', 'HR/Behavioral', 'Why TCS', 'What interests you about starting your software engineering career at TCS?', ['company', 'role', 'learning', 'contribution'], ['Which part of the role matches your current strengths?', 'What would you hope to learn in your first year?']),
    question('TCS', 'HR / Behavioral', 'HR/Behavioral', 'HR/Behavioral', 'Strengths and growth', 'Which strength would help you contribute in this role, and what skill are you actively working to improve?', ['strength', 'improvement', 'specific action', 'progress'], ['Can you give an example of using that strength?', 'What steps are you taking to improve that skill?']),
    question('TCS', 'HR / Behavioral', 'HR/Behavioral', 'HR/Behavioral', 'Growth', 'Describe a skill you are actively improving and how you have practiced it recently.', ['skill', 'specific action', 'feedback', 'progress'], ['What evidence tells you that your practice is helping?', 'What is your next step?']),
    question('TCS', 'HR / Behavioral', 'HR/Behavioral', 'HR/Behavioral', 'Flexibility', 'Some project teams may coordinate across locations or shifts. How would you assess and communicate your flexibility for a role requirement?', ['requirement', 'constraints', 'communication', 'plan'], ['What information would you clarify before committing?', 'How would you raise a constraint early?']),
  ],
  'sample-google-data-analyst': [
    question('Google', 'Data Analyst', 'Opening', 'Introduction', 'Projects', 'Introduce yourself and describe an analysis where your work helped someone make a clearer decision.', ['project', 'data', 'finding', 'impact'], ['What question were you trying to answer?', 'How did you check that the finding was reliable?']),
    question('Google', 'Data Analyst', 'Technical', 'Technical', 'SQL', 'A product team asks for weekly active users by country. How would you define and query that metric?', ['definition', 'distinct', 'date range', 'group by'], ['How would you avoid counting one user more than once?', 'What data-quality checks would you run?']),
    question('Google', 'Data Analyst', 'Technical', 'Technical', 'Python', 'You receive a dataset with missing values and inconsistent category labels. How would you prepare it for analysis in Python?', ['inspect', 'missing values', 'normalize', 'validation'], ['How would you decide whether to impute or exclude missing values?', 'How would you make the cleaning steps reproducible?']),
    question('Google', 'Data Analyst', 'Technical', 'Technical', 'Statistics', 'An experiment shows a small improvement in a metric. What would you check before recommending a launch?', ['sample size', 'uncertainty', 'control', 'practical significance'], ['How would you explain uncertainty to a non-technical partner?', 'What could create a misleading result?']),
    question('Google', 'Data Analyst', 'Technical', 'Technical', 'Data Visualization', 'You need to explain a sharp drop in a weekly dashboard metric to a busy product team. How would you investigate and present it?', ['baseline', 'segment', 'trend', 'clear visual'], ['Which segments would you compare first?', 'How would you distinguish a tracking issue from a real change?']),
    question('Google', 'Data Analyst', 'HR / Behavioral', 'HR/Behavioral', 'Stakeholder communication', 'Tell me about a time you had to explain an analysis to someone who did not work with data every day.', ['audience', 'simplify', 'evidence', 'outcome'], ['How did you check that your explanation was understood?', 'What did the stakeholder do next?']),
    question('Google', 'Data Analyst', 'HR / Behavioral', 'HR/Behavioral', 'Teamwork', 'Describe a time you and a teammate disagreed about what a metric meant.', ['definition', 'evidence', 'discussion', 'resolution'], ['How did you resolve the disagreement?', 'What documentation would prevent the ambiguity next time?']),
    question('Google', 'Data Analyst', 'HR / Behavioral', 'HR/Behavioral', 'Why Google', 'What interests you about applying data analysis to products used by a broad range of people?', ['product', 'users', 'analysis', 'contribution'], ['What user question would you be curious to investigate?', 'How would you keep the analysis focused?']),
    question('Google', 'Data Analyst', 'HR / Behavioral', 'HR/Behavioral', 'Strengths and growth', 'Which strength helps you do careful analysis, and what part of your analytical work are you improving?', ['strength', 'improvement', 'specific action', 'progress'], ['Can you share an example that shows that strength?', 'How are you checking your progress?']),
    question('Google', 'Data Analyst', 'HR / Behavioral', 'HR/Behavioral', 'Learning', 'Tell me about a piece of feedback that changed how you approach analytical work.', ['feedback', 'action', 'change', 'result'], ['What did you change in your next project?', 'How did you know the change helped?']),
  ],
  'sample-microsoft-swe': [
    question('Microsoft', 'Software Engineer', 'Opening', 'Introduction', 'Projects', 'Introduce yourself and walk me through a software project where you had to balance correctness and maintainability.', ['project', 'decision', 'trade-off', 'result'], ['Which design decision had the greatest impact?', 'What would you improve if you revisited it?']),
    question('Microsoft', 'Software Engineer', 'Technical', 'Technical', 'DSA', 'How would you find the longest run of consecutive values in an unsorted collection?', ['set', 'linear', 'time complexity', 'space'], ['What are the time and space costs?', 'How would your method handle an empty input or duplicates?']),
    question('Microsoft', 'Software Engineer', 'Technical', 'Technical', 'OOP', 'Model a document editor that supports multiple export formats. How would you structure the design so new formats are easy to add?', ['interface', 'responsibility', 'composition', 'extension'], ['How would you keep format-specific logic separate?', 'What would you test when adding another format?']),
    question('Microsoft', 'Software Engineer', 'Technical', 'Technical', 'Operating Systems', 'A service creates more worker threads than expected under load. What would you inspect and how would you limit the impact?', ['thread pool', 'resource', 'queue', 'backpressure'], ['How would you observe the issue in production?', 'What happens when the queue is full?']),
    question('Microsoft', 'Software Engineer', 'Technical', 'Technical', 'C#', 'In C#, how do async and await affect a method that performs network I/O, and how should errors be handled?', ['async', 'await', 'task', 'exception'], ['What should a caller do with a failed task?', 'How would cancellation be passed through?']),
    question('Microsoft', 'Software Engineer', 'Technical', 'Technical', 'System Design', 'Design a simple service that stores user preferences and makes them available to several application instances.', ['API', 'storage', 'consistency', 'failure'], ['How would you handle an unavailable storage layer?', 'Which trade-off would you make between freshness and availability?']),
    question('Microsoft', 'Software Engineer', 'HR / Behavioral', 'HR/Behavioral', 'Teamwork', 'Tell me about a time you helped a team deliver a feature when the requirements changed partway through.', ['situation', 'action', 'communication', 'result'], ['How did you help the team decide what to change?', 'What was the outcome for the user?']),
    question('Microsoft', 'Software Engineer', 'HR / Behavioral', 'HR/Behavioral', 'Conflict', 'Describe a technical disagreement you resolved with a teammate.', ['evidence', 'listening', 'decision', 'result'], ['What evidence helped the team decide?', 'How did you keep the discussion constructive?']),
    question('Microsoft', 'Software Engineer', 'HR / Behavioral', 'HR/Behavioral', 'Why Microsoft', 'What kind of engineering problem would you be excited to work on at Microsoft, and why?', ['product', 'engineering', 'motivation', 'contribution'], ['Which experience prepares you to contribute?', 'What would you want to learn first?']),
    question('Microsoft', 'Software Engineer', 'HR / Behavioral', 'HR/Behavioral', 'Strengths and growth', 'Which strength helps you write dependable software, and what engineering skill are you working to improve?', ['strength', 'improvement', 'specific action', 'progress'], ['Can you share an example where that strength helped your team?', 'What practice is helping you improve?']),
    question('Microsoft', 'Software Engineer', 'HR / Behavioral', 'HR/Behavioral', 'Growth', 'Tell me about a time a technical task did not go as planned and how you adjusted.', ['challenge', 'action', 'learning', 'result'], ['What signal told you to change direction?', 'What would you do differently next time?']),
  ],
};

const genericHrQuestions = (profile) => [
  question(profile.company, profile.role, 'HR / Behavioral', 'HR/Behavioral', 'Teamwork', 'Tell me about a time you worked with someone to deliver a shared goal.', ['situation', 'action', 'collaboration', 'result'], ['What did you do personally?', 'What was the outcome?']),
  question(profile.company, profile.role, 'HR / Behavioral', 'HR/Behavioral', 'Motivation', `What interests you about the ${profile.role} role at ${profile.company}?`, ['company', 'role', 'contribution', 'learning'], ['Which part of the role connects to your experience?', 'What would you like to learn?']),
  question(profile.company, profile.role, 'HR / Behavioral', 'HR/Behavioral', 'Growth', 'Describe a skill you are working to improve and the steps you have taken.', ['skill', 'action', 'feedback', 'progress'], ['What changed after you practiced?', 'What is your next step?']),
  question(profile.company, profile.role, 'HR / Behavioral', 'HR/Behavioral', 'Strengths and growth', 'Which strength would help you contribute in this role, and what skill are you working to improve?', ['strength', 'improvement', 'specific action', 'progress'], ['Can you share an example of using that strength?', 'What steps are you taking to improve?']),
  question(profile.company, profile.role, 'HR / Behavioral', 'HR/Behavioral', 'Problem solving', 'Tell me about a challenge you faced and how you approached it.', ['situation', 'action', 'reasoning', 'result'], ['What options did you consider?', 'What did you learn from the result?']),
];

export function getQuestionsForProfile(profile) {
  const bank = QUESTION_BANK[profile.id];
  if (bank) {
    return bank.map((item) => item.topic === 'JavaScript' && profile.primaryLanguage
      ? { ...item, question: item.question.replace('JavaScript', profile.primaryLanguage), keywords: item.keywords.map((keyword) => keyword === 'JavaScript' ? profile.primaryLanguage : keyword) }
      : item);
  }

  const topics = [...new Set([...(profile.topics || []), ...(profile.requiredSkills || [])])].slice(0, 8);
  const technical = topics.map((topic) => question(
    profile.company,
    profile.role,
    'Technical',
    'Technical',
    topic,
    `How would you approach a practical ${topic} problem in the ${profile.role} role, and how would you check that your solution is reliable?`,
    [topic.toLowerCase(), 'approach', 'validation'],
    [`What trade-offs would you consider for ${topic}?`, 'What edge cases would you test?', 'How would you explain the time or resource cost?'],
  ));
  const introduction = question(
    profile.company,
    profile.role,
    'Opening',
    'Introduction',
    'Projects',
    `Introduce yourself and highlight an experience that relates to the ${profile.role} role at ${profile.company}.`,
    ['experience', 'role', 'contribution'],
    ['What part of that experience did you own?', 'What result did your contribution produce?'],
  );
  return [introduction, ...technical, ...genericHrQuestions(profile)];
}

export async function loadJobProfiles(apiBase) {
  const response = await fetch(`${apiBase}/api/jobs`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || 'Unable to load saved job profiles');
  if (!Array.isArray(data)) throw new Error('The saved job profile response was invalid');

  const savedProfiles = data.map((item) => {
    const requiredSkills = (item.skills || []).map((skill) => skill.name).filter(Boolean);
    const topics = [
      ...requiredSkills,
      ...(item.roadmap || []).flatMap((track) => [track.track, ...(track.tasks || [])]),
    ].filter(Boolean);
    const primaryLanguage = requiredSkills.find((skill) => ['JavaScript', 'Python', 'Java', 'C#', 'C++'].includes(skill)) || 'JavaScript';
    return {
      id: `saved-${item.id}`,
      company: item.company || 'Company not specified',
      role: item.title || 'Software Engineer',
      round: 'Technical + HR',
      requiredSkills,
      topics: [...new Set(topics)],
      primaryLanguage,
      jdText: item.jd_text || item.summary || '',
      summary: item.summary || '',
      source: 'Saved job analysis',
    };
  });
  return [...SAMPLE_PROFILES, ...savedProfiles];
}
