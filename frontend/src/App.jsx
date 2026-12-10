import React, { useState, useEffect } from 'react';
import './App.css';
import Navbar from './components/Navbar';
import AuthPortal from './components/AuthPortal';
import CandidateDashboard from './components/CandidateDashboard';
import RecruiterDashboard from './components/RecruiterDashboard';
import JobDetailModal from './components/modals/JobDetailModal';
import CandidateDossierModal from './components/modals/CandidateDossierModal';
import PostJobModal from './components/modals/PostJobModal';
import AddCandidateModal from './components/modals/AddCandidateModal';
import ApplyJobModal from './components/modals/ApplyJobModal';
import ApplicationDetailModal from './components/modals/ApplicationDetailModal';
import ApiKeysPage from './components/ApiKeysPage';

export default function App() {
  // Auth State
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [currentUser, setCurrentUser] = useState(null);

  // Auth Portal Form State
  const [selectedAuthRole, setSelectedAuthRole] = useState('candidate');
  const [authMode, setAuthMode] = useState('login');
  const [authFormData, setAuthFormData] = useState({ name: '', email: '', password: '', company: '' });
  const [authError, setAuthError] = useState('');

  // Candidate Dashboard State
  const [candidateViewTab, setCandidateViewTab] = useState('jobs');
  const [myApplications, setMyApplications] = useState([]);
  const [appliedJobIds, setAppliedJobIds] = useState(new Set());

  // Recruiter Dashboard State
  const [recruiterViewTab, setRecruiterViewTab] = useState('search');
  const [recentApplications, setRecentApplications] = useState([]);

  // Job Search State
  const [jobs, setJobs] = useState([]);
  const [jobQuery, setJobQuery] = useState('');
  const [jobLocation, setJobLocation] = useState('');
  const [jobWorkType, setJobWorkType] = useState('');
  const [selectedJob, setSelectedJob] = useState(null);
  const [applyingJob, setApplyingJob] = useState(null);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [isPostJobOpen, setIsPostJobOpen] = useState(false);

  // Candidate Search State
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [minExp, setMinExp] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [candidateMetrics, setCandidateMetrics] = useState({ latency: null, totalMatches: 0, tokens: [] });
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false);

  // Index & Loading State
  const [loading, setLoading] = useState(false);
  const [indexVersion, setIndexVersion] = useState(null);
  const [isRebuildingIndex, setIsRebuildingIndex] = useState(false);
  const [showApiKeysPage, setShowApiKeysPage] = useState(false);

  useEffect(() => {
    fetchIndexStatus();
    fetchJobs('', '', '');
    fetchCandidates('', '', '');
    if (token) {
      fetchCurrentUser(token);
    }
  }, []);

  const fetchCurrentUser = async (authToken) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.success) {
        setCurrentUser(data.user);
        if (data.user.role === 'candidate') {
          fetchMyApplications(authToken);
        } else {
          fetchRecentApplications(authToken);
        }
      } else {
        handleLogout();
      }
    } catch (err) {
      console.error('Failed to verify user token:', err);
    }
  };

  const fetchIndexStatus = async () => {
    try {
      const res = await fetch('/api/index/status');
      const data = await res.json();
      if (data.success && data.activeVersion) {
        setIndexVersion(data.activeVersion);
      }
    } catch (err) {
      console.error('Failed to load index status:', err);
    }
  };

  const handleRebuildIndex = async () => {
    setIsRebuildingIndex(true);
    try {
      const res = await fetch('/api/index/rebuild', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shards: 4 })
      });
      const data = await res.json();
      if (data.success) {
        setIndexVersion(data.version);
        alert(
          `⚡ Parallel Indexing Complete!\n` +
          `• 4 Persistent Workers: ${data.workersWallMs}ms\n` +
          `• K-Way Merge: ${data.mergeElapsedMs}ms\n` +
          `• DB Version Publish: ${data.dbPublishMs}ms\n` +
          `• Total Time: ${data.totalDurationMs}ms\n` +
          `• Published Version #${data.version.version_number}`
        );
        fetchCandidates(query, location, minExp);
      }
    } catch (err) {
      alert('Index rebuild error: ' + err.message);
    } finally {
      setIsRebuildingIndex(false);
    }
  };

  const onAuthSuccess = (data) => {
    localStorage.setItem('token', data.token);
    setToken(data.token);
    setCurrentUser(data.user);
    setAuthFormData({ name: '', email: '', password: '', company: '' });
    if (data.user.role === 'candidate') {
      fetchMyApplications(data.token);
    } else {
      fetchRecentApplications(data.token);
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...authFormData, role: selectedAuthRole })
      });
      const data = await res.json();
      if (data.success) {
        onAuthSuccess(data);
      } else {
        setAuthError(data.message || 'Authentication error.');
      }
    } catch (err) {
      setAuthError('Network error connecting to backend.');
    }
  };

  const handleQuickDemoLogin = async (email, password) => {
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.success) {
        onAuthSuccess(data);
      } else {
        setAuthError(data.message);
      }
    } catch (err) {
      setAuthError('Failed to login.');
    }
  };

  const handleLogout = () => {
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      }).catch(() => {});
    }
    localStorage.removeItem('token');
    setToken('');
    setCurrentUser(null);
    setMyApplications([]);
    setAppliedJobIds(new Set());
  };

  const fetchMyApplications = async (authToken) => {
    try {
      const res = await fetch('/api/applications/my', {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.success) {
        setMyApplications(data.data);
        setAppliedJobIds(new Set(data.data.map(a => a.job_id)));
      }
    } catch (err) {
      console.error('Error fetching my applications:', err);
    }
  };

  const handleOpenApplyModal = (job) => {
    if (!token) {
      alert('Please sign in as a candidate to apply.');
      return;
    }
    setApplyingJob(job);
  };

  const handleApplicationSuccess = (message) => {
    alert(message);
    fetchMyApplications(token);
    fetchJobs(jobQuery, jobLocation, jobWorkType);
  };

  const fetchRecentApplications = async (authToken) => {
    try {
      const res = await fetch('/api/applications/recent', {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.success) {
        setRecentApplications(data.data);
      }
    } catch (err) {
      console.error('Error fetching recent applications:', err);
    }
  };

  const fetchJobs = async (jq, jloc, jwt) => {
    try {
      const params = new URLSearchParams();
      if (jq) params.append('q', jq);
      if (jloc) params.append('location', jloc);
      if (jwt) params.append('work_type', jwt);

      const res = await fetch(`/api/jobs?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setJobs(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch jobs:', err);
    }
  };

  const fetchCandidates = async (searchQ, loc, exp) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQ) params.append('q', searchQ);
      if (loc) params.append('location', loc);
      if (exp) params.append('min_exp', exp);

      const endpoint = searchQ || loc || exp
        ? `/api/search?${params.toString()}`
        : '/api/candidates';

      const res = await fetch(endpoint);
      const data = await res.json();

      if (data.success) {
        if (data.results) {
          setCandidates(data.results);
          setCandidateMetrics({
            latency: data.execution_time_ms,
            totalMatches: data.total_matches,
            tokens: data.normalized_tokens || [],
            algorithm: data.algorithm || 'Okapi BM25 + Min-Heap'
          });
        } else if (data.data) {
          setCandidates(data.data);
          setCandidateMetrics({
            latency: 1.2,
            totalMatches: data.count,
            tokens: [],
            algorithm: 'Direct DB Scan'
          });
        }
      }
    } catch (err) {
      console.error('Search candidates error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-wrapper">
      <Navbar
        currentUser={currentUser}
        showApiKeysPage={showApiKeysPage}
        onToggleApiKeysPage={setShowApiKeysPage}
        onLogout={handleLogout}
        onSelectAuthRole={(role) => {
          setShowApiKeysPage(false);
          setSelectedAuthRole(role);
          setAuthMode('login');
        }}
      />

      {showApiKeysPage ? (
        <ApiKeysPage
          currentUser={currentUser}
          token={token}
          onBack={() => setShowApiKeysPage(false)}
        />
      ) : (
        <>
          {!currentUser && (
            <AuthPortal
              selectedAuthRole={selectedAuthRole}
              setSelectedAuthRole={setSelectedAuthRole}
              authMode={authMode}
              setAuthMode={setAuthMode}
              authFormData={authFormData}
              setAuthFormData={setAuthFormData}
              authError={authError}
              setAuthError={setAuthError}
              onSubmit={handleAuthSubmit}
              onQuickDemoLogin={handleQuickDemoLogin}
            />
          )}

          {currentUser && currentUser.role === 'candidate' && (
            <CandidateDashboard
              currentUser={currentUser}
              token={token}
              candidateViewTab={candidateViewTab}
              setCandidateViewTab={setCandidateViewTab}
              jobs={jobs}
              jobQuery={jobQuery}
              setJobQuery={setJobQuery}
              jobLocation={jobLocation}
              setJobLocation={setJobLocation}
              jobWorkType={jobWorkType}
              setJobWorkType={setJobWorkType}
              myApplications={myApplications}
              appliedJobIds={appliedJobIds}
              onSearchJobs={fetchJobs}
              onSelectJob={setSelectedJob}
              onApplyToJob={handleOpenApplyModal}
            />
          )}

          {currentUser && (currentUser.role === 'recruiter' || currentUser.role === 'system_administrator') && (
            <RecruiterDashboard
              currentUser={currentUser}
              token={token}
              recruiterViewTab={recruiterViewTab}
              setRecruiterViewTab={setRecruiterViewTab}
              query={query}
              setQuery={setQuery}
              location={location}
              setLocation={setLocation}
              minExp={minExp}
              setMinExp={setMinExp}
              candidates={candidates}
              candidateMetrics={candidateMetrics}
              loading={loading}
              jobs={jobs}
              recentApplications={recentApplications}
              indexVersion={indexVersion}
              isRebuildingIndex={isRebuildingIndex}
              onSearchCandidates={fetchCandidates}
              onRebuildIndex={handleRebuildIndex}
              onSelectCandidate={setSelectedCandidate}
              onSelectApplication={setSelectedApplication}
              onOpenPostJob={() => setIsPostJobOpen(true)}
              onOpenAddCandidate={() => setIsAddCandidateOpen(true)}
            />
          )}
        </>
      )}

      <JobDetailModal
        job={selectedJob}
        currentUserRole={currentUser?.role}
        isAlreadyApplied={selectedJob ? appliedJobIds.has(selectedJob.id) : false}
        onClose={() => setSelectedJob(null)}
        onApply={handleOpenApplyModal}
      />

      <ApplyJobModal
        job={applyingJob}
        currentUser={currentUser}
        token={token}
        onClose={() => setApplyingJob(null)}
        onSuccess={handleApplicationSuccess}
        onUnauthorized={handleLogout}
      />

      <ApplicationDetailModal
        application={selectedApplication}
        token={token}
        onClose={() => setSelectedApplication(null)}
      />

      <CandidateDossierModal
        candidate={selectedCandidate}
        onClose={() => setSelectedCandidate(null)}
      />

      <PostJobModal
        isOpen={isPostJobOpen}
        defaultCompany={currentUser?.company}
        token={token}
        onClose={() => setIsPostJobOpen(false)}
        onSuccess={() => fetchJobs('', '', '')}
      />

      <AddCandidateModal
        isOpen={isAddCandidateOpen}
        onClose={() => setIsAddCandidateOpen(false)}
        onSuccess={() => fetchCandidates('', '', '')}
      />

      <footer className="footer">
        TalentPulse • Career & Hiring Portal • {jobs.length || 262} Live Engineering Opportunities
      </footer>
    </div>
  );
}
