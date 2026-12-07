import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BriefcaseBusiness, ChevronRight, Video } from 'lucide-react';
import { SAMPLE_PROFILES, loadJobProfiles } from './interview/profiles';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

function useJobProfiles() {
  const [profiles, setProfiles] = useState(SAMPLE_PROFILES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    loadJobProfiles(API_BASE)
      .then((items) => { if (active) setProfiles(items); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return { profiles, loading, error };
}

export function JobProfilesPage() {
  const { profiles, loading, error } = useJobProfiles();
  const navigate = useNavigate();

  return (
    <div className="practice-page job-profiles-page">
      <div className="feature-heading">
        <div><p className="eyebrow">ROLE-SPECIFIC PREPARATION</p><h1>Job profiles</h1></div>
        <span className="ai-status">{profiles.length} profiles available</span>
      </div>
      {error && <p className="editor-note" role="status">{error} Sample profiles remain available.</p>}
      <div className="job-profile-grid">
        {profiles.map((profile) => (
          <article className="card job-profile-card" key={profile.id}>
            <div className="job-profile-icon"><BriefcaseBusiness size={19} /></div>
            <p className="eyebrow">{profile.company} · {profile.round}</p>
            <h2>{profile.role}</h2>
            <p>{profile.summary || profile.jdText}</p>
            <div className="profile-skill-list">{profile.requiredSkills.slice(0, 5).map((skill) => <span key={skill}>{skill}</span>)}</div>
            <div className="job-profile-actions">
              <Link className="secondary-btn" to={`/jobs/${encodeURIComponent(profile.id)}`}>View profile</Link>
              <button className="primary-btn" onClick={() => navigate(`/ai-interview?profile=${encodeURIComponent(profile.id)}`)}><Video size={16} /> AI Interview</button>
            </div>
          </article>
        ))}
      </div>
      {loading && <p className="empty-copy">Loading saved job analyses…</p>}
      {!loading && profiles.length === 0 && <p className="empty-copy">No job profiles are available yet.</p>}
    </div>
  );
}

export function JobProfilePage() {
  const { profileId } = useParams();
  const navigate = useNavigate();
  const { profiles, loading, error } = useJobProfiles();
  const profile = profiles.find((item) => item.id === profileId);

  if (loading && !profile) return <div className="practice-page">Loading job profile…</div>;
  if (!profile) {
    return (
      <div className="practice-page">
        {error && <p className="form-error" role="alert">{error}</p>}
        <p className="empty-copy">This job profile is not available.</p>
        <Link className="secondary-btn" to="/jobs"><ArrowLeft size={16} /> Back to profiles</Link>
      </div>
    );
  }

  return (
    <div className="practice-page job-profile-detail">
      <button className="text-btn" onClick={() => navigate('/jobs')}><ArrowLeft size={16} /> All job profiles</button>
      <section className="card job-profile-overview">
        <p className="eyebrow">{profile.company} · {profile.round}</p>
        <h1>{profile.role}</h1>
        <p>{profile.summary || profile.jdText}</p>
        <h2>Required skills and topics</h2>
        <div className="profile-skill-list">{profile.requiredSkills.map((skill) => <span key={skill}>{skill}</span>)}</div>
      </section>
      <button className="card ai-interview-entry-card" onClick={() => navigate(`/ai-interview?profile=${encodeURIComponent(profile.id)}`)}>
        <span className="job-profile-icon"><Video size={20} /></span>
        <span><strong>AI Speech Mock Interview</strong><small>Practice for {profile.company} · {profile.role} · {profile.round}</small></span>
        <ChevronRight size={19} />
      </button>
    </div>
  );
}
