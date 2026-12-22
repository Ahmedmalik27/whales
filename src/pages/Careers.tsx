import React, { useState, useEffect, useRef } from 'react';
import { getJobs, submitJobApplication, analyzeApplicationATS, JobPosting } from '../services/careerService';
import SEO from '../components/SEO';
import { 
  Briefcase, 
  MapPin, 
  Clock, 
  Search, 
  Upload, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  X, 
  ChevronRight, 
  User, 
  Mail, 
  Phone, 
  Globe, 
  Award,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Base64 adds ~33% overhead; keeping raw PDF <= 700 KB guarantees the full Firestore document stays under 1 MiB.
const MAX_PDF_BYTES = 700 * 1024;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getFriendlySubmitError = (err: unknown): string => {
  const raw = err instanceof Error ? err.message : String(err || '');
  let detail = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) detail = parsed.error;
  } catch {
    // Not a JSON-wrapped Firestore error
  }

  const lower = detail.toLowerCase();
  if (lower.includes('maximum allowed size') || lower.includes('too large') || lower.includes('exceeds')) {
    return 'Your PDF CV is too large to save. Please upload a PDF smaller than 700 KB and try again.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Unable to submit your application right now due to a server permission error. Please double-check your fields and PDF (max 700 KB) or try again shortly.';
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return 'Network connection error. Please check your internet connection and try again.';
  }
  if (lower.includes('quota')) {
    return 'Our application system is temporarily at daily capacity. Please try again tomorrow.';
  }
  return detail || 'Submission failed. Please try again.';
};

export default function Careers() {
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Job for Modal / Application
  const [activeJob, setActiveJob] = useState<JobPosting | null>(null);
  const [modalTab, setModalTab] = useState<'details' | 'apply'>('details');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [coverLetter, setCoverLetter] = useState('');

  // CV File State
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvBase64, setCvBase64] = useState<string | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState<'idle' | 'scanning' | 'saving'>('idle');
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [atsResult, setAtsResult] = useState<{
    score: number;
    rating: string;
    summary: string;
    matchedSkills: string[];
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    getJobs(true)
      .then(data => {
        if (mounted) {
          setJobs(data);
          setLoadError(null);
        }
      })
      .catch(err => {
        console.error('Error loading jobs:', err);
        if (mounted) setLoadError('Unable to load open positions right now. Please refresh the page.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  // Lock body scroll and support Escape key while the job modal is open
  useEffect(() => {
    if (!activeJob) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setActiveJob(null);
        setSubmitSuccess(false);
        setSubmitError(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeJob, submitting]);

  // Focus the first field when switching to the Apply tab
  useEffect(() => {
    if (activeJob && modalTab === 'apply' && !submitSuccess) {
      const timer = setTimeout(() => {
        nameInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [activeJob, modalTab, submitSuccess]);

  const handleCvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    processCvFile(file);
    // Reset input value so the same file can be re-selected after clearing or error
    e.target.value = '';
  };

  const handleCvDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    processCvFile(file);
  };

  const processCvFile = (file?: File) => {
    setCvError(null);
    setSubmitError(null);
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setCvError('Invalid format: Please upload a PDF file (.pdf).');
      return;
    }

    if (file.size === 0) {
      setCvError('The selected PDF file appears to be empty.');
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setCvError(`File is ${(file.size / 1024).toFixed(0)} KB. Please upload a PDF under 700 KB (you can compress it with any free PDF compressor).`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setCvError('Failed to read PDF file. Please try again.');
        return;
      }
      // Normalize data URL MIME type so previews and ATS scanning always treat it as a PDF
      const commaIdx = result.indexOf(',');
      const normalized = commaIdx !== -1
        ? `data:application/pdf;base64,${result.slice(commaIdx + 1)}`
        : result;
      if (normalized.length > 960000) {
        setCvError('Encoded PDF exceeds storage limit. Please upload a slightly smaller PDF under 700 KB.');
        return;
      }
      setCvBase64(normalized);
      setCvFile(file);
    };
    reader.onerror = () => {
      setCvError('Failed to read PDF file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const normalizePortfolioUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  };

  const handleApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!activeJob || !activeJob.id) {
      setSubmitError('Unable to identify this job posting. Please close and reopen the role.');
      return;
    }

    setSubmitError(null);
    setCvError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const normalizedPortfolio = normalizePortfolioUrl(portfolioUrl);
    const trimmedCover = coverLetter.trim();

    if (!trimmedName) {
      setSubmitError('Please enter your full name.');
      nameInputRef.current?.focus();
      return;
    }
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setSubmitError('Please enter a valid email address.');
      return;
    }
    if (!trimmedPhone || trimmedPhone.length < 6) {
      setSubmitError('Please enter a valid phone number.');
      return;
    }
    if (normalizedPortfolio) {
      try {
        new URL(normalizedPortfolio);
      } catch {
        setSubmitError('Please enter a valid portfolio or LinkedIn URL.');
        return;
      }
    }
    if (!cvBase64 || !cvFile) {
      setCvError('PDF CV upload is required to submit your application.');
      setSubmitError('Please attach your resume in PDF format before submitting.');
      return;
    }

    setSubmitting(true);
    setSubmitStage('scanning');
    setAtsResult(null);

    try {
      const baseAppData = {
        jobId: activeJob.id,
        jobTitle: activeJob.title,
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        portfolioUrl: normalizedPortfolio,
        coverLetter: trimmedCover,
        resumeDataUrl: cvBase64,
        resumeFileName: cvFile.name.slice(0, 240),
        resumeFileSize: cvFile.size
      };

      // Run ATS analysis BEFORE creating the Firestore doc so public applicants never call updateDoc.
      const scanRes = await analyzeApplicationATS(baseAppData, activeJob);

      setSubmitStage('saving');
      await submitJobApplication({
        ...baseAppData,
        ...(scanRes
          ? {
              atsScore: scanRes.atsScore,
              matchRating: scanRes.matchRating,
              atsAnalysis: scanRes.atsAnalysis
            }
          : {})
      });

      if (scanRes) {
        setAtsResult({
          score: scanRes.atsScore,
          rating: scanRes.matchRating,
          summary: scanRes.atsAnalysis.summary,
          matchedSkills: scanRes.atsAnalysis.matchedSkills
        });
      }

      setSubmitSuccess(true);
      resetForm();
    } catch (err: unknown) {
      console.error('Failed to submit application:', err);
      setSubmitError(getFriendlySubmitError(err));
    } finally {
      setSubmitting(false);
      setSubmitStage('idle');
    }
  };

  const resetForm = () => {
    setFullName('');
    setEmail('');
    setPhone('');
    setPortfolioUrl('');
    setCoverLetter('');
    setCvFile(null);
    setCvBase64(null);
    setCvError(null);
    setIsDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openJobModal = (job: JobPosting, tab: 'details' | 'apply' = 'details') => {
    setActiveJob(job);
    setModalTab(tab);
    setSubmitSuccess(false);
    setSubmitError(null);
    setAtsResult(null);
    setSubmitStage('idle');
    resetForm();
  };

  const closeJobModal = () => {
    if (submitting) return;
    setActiveJob(null);
    setSubmitSuccess(false);
    setSubmitError(null);
    setAtsResult(null);
    setSubmitStage('idle');
  };

  const filteredJobs = jobs.filter(job => {
    const queryLower = searchQuery.toLowerCase();
    return job.title.toLowerCase().includes(queryLower) ||
           job.department.toLowerCase().includes(queryLower) ||
           job.overview.toLowerCase().includes(queryLower);
  });

  return (
    <div className="pt-28 pb-24 px-6 md:px-[8%] min-h-screen relative overflow-hidden">
      <SEO 
        title="Careers & Open Positions | Whales Solution"
        description="Join Whales Solution to engineer enterprise software, modern web portals, and vanguard AI applications. Explore current job openings and apply with your PDF CV."
        keywords="careers, job openings, tech jobs, software engineer jobs, web developer careers, Whales Solution"
      />

      <div className="hero-spotlight" />

      {/* Header Section */}
      <div className="max-w-5xl mx-auto text-center mb-16 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-neon-blue/10 border border-neon-blue/20 text-neon-blue text-xs font-bold uppercase tracking-widest mb-6">
            <Sparkles size={14} /> Join Our Vanguard
          </span>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 font-space-grotesk tracking-tight">
            Build The Future of <span className="text-neon-blue">Digital Architecture</span>
          </h1>
          <p className="text-text-muted text-base md:text-xl max-w-3xl mx-auto leading-relaxed">
            We are engineering high-scale digital infrastructure, custom AI agents, and next-generation web ecosystems. Discover your next role and apply today.
          </p>
        </motion.div>
      </div>

      {/* Search Bar */}
      <div className="max-w-6xl mx-auto mb-12 relative z-10">
        <div className="bg-bg-surface p-4 md:p-6 rounded-2xl md:rounded-[32px] border border-white/10 shadow-2xl backdrop-blur-xl">
          <div className="relative w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
            <input 
              type="text" 
              placeholder="Search positions, keywords, or skills..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-xl md:rounded-2xl pl-12 pr-4 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 transition-all"
            />
          </div>
        </div>
      </div>

      {/* Job Listings Grid */}
      <div className="max-w-6xl mx-auto relative z-10">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center bg-bg-surface/50 rounded-[32px] border border-white/5 border-dashed">
            <Loader2 className="animate-spin text-neon-blue mb-4" size={36} />
            <p className="text-xs uppercase tracking-widest text-text-muted font-bold font-space-grotesk">Scanning Open Positions...</p>
          </div>
        ) : loadError ? (
          <div className="py-20 px-6 text-center bg-bg-surface/50 rounded-[32px] border border-red-500/20">
            <AlertCircle size={48} className="text-red-400/70 mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2">Could Not Load Positions</h3>
            <p className="text-text-muted text-sm max-w-md mx-auto">{loadError}</p>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="py-20 px-6 text-center bg-bg-surface/50 rounded-[32px] border border-white/5 border-dashed">
            <Briefcase size={48} className="text-text-muted/30 mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2">No Matching Positions Found</h3>
            <p className="text-text-muted text-sm max-w-md mx-auto mb-6">
              There are currently no open jobs matching your search. Try another keyword or check back soon.
            </p>
            {searchQuery && (
              <button 
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest text-neon-blue hover:bg-white/10 transition-all"
              >
                Clear Search
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
            {filteredJobs.map((job) => (
              <motion.div
                key={job.id}
                layout
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="group bg-bg-surface p-6 md:p-8 rounded-[32px] border border-white/10 hover:border-neon-blue/40 transition-all shadow-xl hover:shadow-[0_10px_40px_rgba(0,212,255,0.1)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-4">
                    <span className="px-3 py-1 bg-neon-blue/10 border border-neon-blue/20 rounded-full text-[10px] font-bold uppercase tracking-wider text-neon-blue">
                      {job.department}
                    </span>
                    <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
                      <MapPin size={10} /> {job.location}
                    </span>
                    <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
                      <Clock size={10} /> {job.type}
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold mb-3 group-hover:text-neon-blue transition-colors font-space-grotesk">
                    {job.title}
                  </h3>

                  <p className="text-text-muted text-sm line-clamp-3 mb-6 leading-relaxed">
                    {job.overview}
                  </p>

                  {job.experience && (
                    <div className="text-xs text-text-muted font-mono mb-6 flex items-center gap-2">
                      <Award size={14} className="text-neon-blue" />
                      <span>Level: {job.experience}</span>
                      {job.salary && <span className="text-white/60">• {job.salary}</span>}
                    </div>
                  )}
                </div>

                <div className="pt-6 border-t border-white/5 flex items-center justify-between gap-4 mt-auto">
                  <button
                    type="button"
                    onClick={() => openJobModal(job, 'details')}
                    className="text-xs font-bold uppercase tracking-widest text-text-muted hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    View Details <ChevronRight size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={() => openJobModal(job, 'apply')}
                    className="px-5 py-2.5 bg-neon-blue text-bg-base text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-white transition-all shadow-lg shadow-neon-blue/20 flex items-center gap-2 cursor-pointer"
                  >
                    Apply Now <ArrowRight size={14} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* JOB DETAILS & APPLICATION MODAL */}
      <AnimatePresence>
        {activeJob && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="career-modal-title"
            className="fixed inset-0 z-[100] flex items-start md:items-center justify-center p-4 md:p-6 bg-bg-base/85 backdrop-blur-md overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeJobModal();
            }}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0, y: 12 }}
              transition={{ duration: 0.2 }}
              className="bg-bg-surface border border-white/10 rounded-[32px] md:rounded-[40px] max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative z-[101] my-4 md:my-auto p-6 md:p-10 custom-scrollbar pointer-events-auto"
            >
              {/* Close Button */}
              <button
                type="button"
                aria-label="Close modal"
                onClick={closeJobModal}
                disabled={submitting}
                className="absolute top-6 right-6 p-2 bg-white/5 border border-white/10 rounded-full text-text-muted hover:text-white hover:bg-white/10 transition-all cursor-pointer disabled:opacity-40"
              >
                <X size={18} />
              </button>

              {/* Modal Header */}
              <div className="pr-12 mb-8">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="px-3 py-1 bg-neon-blue/10 border border-neon-blue/20 rounded-full text-[10px] font-bold uppercase tracking-wider text-neon-blue">
                    {activeJob.department}
                  </span>
                  <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    {activeJob.location} • {activeJob.type}
                  </span>
                </div>
                <h2 id="career-modal-title" className="text-2xl md:text-4xl font-bold font-space-grotesk">{activeJob.title}</h2>
                {activeJob.salary && <p className="text-neon-blue text-sm font-mono mt-1">{activeJob.salary}</p>}
              </div>

              {/* Tab Navigation */}
              <div className="flex border-b border-white/10 mb-8">
                <button
                  type="button"
                  onClick={() => setModalTab('details')}
                  className={`pb-4 px-6 text-xs font-bold uppercase tracking-widest border-b-2 transition-all cursor-pointer ${
                    modalTab === 'details'
                      ? 'border-neon-blue text-neon-blue'
                      : 'border-transparent text-text-muted hover:text-white'
                  }`}
                >
                  Position Overview
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('apply')}
                  className={`pb-4 px-6 text-xs font-bold uppercase tracking-widest border-b-2 transition-all cursor-pointer ${
                    modalTab === 'apply'
                      ? 'border-neon-blue text-neon-blue'
                      : 'border-transparent text-text-muted hover:text-white'
                  }`}
                >
                  Submit Application
                </button>
              </div>

              {/* TAB CONTENT: Details */}
              {modalTab === 'details' && (
                <div className="space-y-8 text-sm">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-widest text-text-muted mb-3">Role Summary</h4>
                    <p className="text-text-muted leading-relaxed text-base">{activeJob.overview}</p>
                  </div>

                  {activeJob.responsibilities && activeJob.responsibilities.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-widest text-text-muted mb-3">Key Responsibilities</h4>
                      <ul className="space-y-2.5">
                        {activeJob.responsibilities.map((resp, i) => (
                          <li key={i} className="flex items-start gap-3 text-text-muted">
                            <div className="w-1.5 h-1.5 rounded-full bg-neon-blue mt-2 shrink-0" />
                            <span>{resp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeJob.requirements && activeJob.requirements.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-widest text-text-muted mb-3">Requirements & Skills</h4>
                      <ul className="space-y-2.5">
                        {activeJob.requirements.map((req, i) => (
                          <li key={i} className="flex items-start gap-3 text-text-muted">
                            <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 mt-2 shrink-0" />
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-6 border-t border-white/5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setModalTab('apply')}
                      className="px-8 py-4 bg-neon-blue text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-xl shadow-neon-blue/20 flex items-center gap-3 cursor-pointer"
                    >
                      Apply For This Position <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB CONTENT: Apply Form */}
              {modalTab === 'apply' && (
                <div>
                  {submitSuccess ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="py-8 text-center space-y-6"
                    >
                      <div className="w-16 h-16 bg-green-500/10 border border-green-500/30 rounded-full flex items-center justify-center mx-auto text-green-400">
                        <CheckCircle size={36} />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold font-space-grotesk text-white">
                          {atsResult ? 'Application Received & Scanned!' : 'Application Submitted!'}
                        </h3>
                        <p className="text-text-muted text-xs mt-1">
                          Applied for <span className="text-white font-bold">{activeJob.title}</span>
                        </p>
                      </div>

                      {/* AI ATS MATCH SCORE FEEDBACK CARD */}
                      {atsResult && (
                        <div className="bg-black/40 border border-white/10 rounded-2xl p-6 text-left space-y-4 max-w-xl mx-auto shadow-2xl">
                          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
                            <div className="flex items-center gap-2">
                              <Sparkles size={18} className="text-neon-blue" />
                              <span className="text-xs font-bold uppercase tracking-widest text-white">AI ATS Match Rating</span>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                              atsResult.score >= 85 ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                              atsResult.score >= 70 ? 'bg-neon-blue/20 text-neon-blue border border-neon-blue/30' :
                              'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                            }`}>
                              {atsResult.rating} ({atsResult.score}%)
                            </span>
                          </div>

                          <p className="text-xs text-text-muted leading-relaxed">
                            {atsResult.summary}
                          </p>

                          {atsResult.matchedSkills.length > 0 && (
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Key Requirements Matched in CV:</span>
                              <div className="flex flex-wrap gap-1.5">
                                {atsResult.matchedSkills.map((sk, idx) => (
                                  <span key={idx} className="px-2.5 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] text-white">
                                    ✓ {sk}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <p className="text-text-muted text-xs max-w-md mx-auto leading-relaxed">
                        Your application and PDF resume have been received. Our hiring team will review your submission and reach out if there is a fit.
                      </p>
                      <button
                        type="button"
                        onClick={closeJobModal}
                        className="px-8 py-3 bg-white text-bg-base font-bold uppercase tracking-widest text-xs rounded-xl hover:bg-neon-blue transition-all cursor-pointer"
                      >
                        Done / Close Window
                      </button>
                    </motion.div>
                  ) : (
                    <form onSubmit={handleApplicationSubmit} noValidate className="space-y-6">
                      <AnimatePresence>
                        {submitError && (
                          <motion.div
                            role="alert"
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl text-red-300 text-xs flex items-start gap-2.5"
                          >
                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                            <span>{submitError}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label htmlFor="career-full-name" className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                            <User size={12} /> Full Name *
                          </label>
                          <input
                            ref={nameInputRef}
                            id="career-full-name"
                            name="fullName"
                            type="text"
                            autoComplete="name"
                            required
                            disabled={submitting}
                            placeholder="Jane Doe"
                            value={fullName}
                            onChange={(e) => {
                              setFullName(e.target.value);
                              if (submitError) setSubmitError(null);
                            }}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white placeholder:text-text-muted/60 text-sm outline-none focus:border-neon-blue/60 transition-all disabled:opacity-60"
                          />
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="career-email" className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                            <Mail size={12} /> Email Address *
                          </label>
                          <input
                            id="career-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            required
                            disabled={submitting}
                            placeholder="jane@example.com"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (submitError) setSubmitError(null);
                            }}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white placeholder:text-text-muted/60 text-sm outline-none focus:border-neon-blue/60 transition-all disabled:opacity-60"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label htmlFor="career-phone" className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                            <Phone size={12} /> Phone Number *
                          </label>
                          <input
                            id="career-phone"
                            name="phone"
                            type="tel"
                            autoComplete="tel"
                            required
                            disabled={submitting}
                            placeholder="+1 (555) 000-0000"
                            value={phone}
                            onChange={(e) => {
                              setPhone(e.target.value);
                              if (submitError) setSubmitError(null);
                            }}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white placeholder:text-text-muted/60 text-sm outline-none focus:border-neon-blue/60 transition-all disabled:opacity-60"
                          />
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="career-portfolio" className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                            <Globe size={12} /> Portfolio / LinkedIn URL
                          </label>
                          <input
                            id="career-portfolio"
                            name="portfolioUrl"
                            type="text"
                            inputMode="url"
                            disabled={submitting}
                            placeholder="https://linkedin.com/in/janedoe"
                            value={portfolioUrl}
                            onChange={(e) => {
                              setPortfolioUrl(e.target.value);
                              if (submitError) setSubmitError(null);
                            }}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white placeholder:text-text-muted/60 text-sm outline-none focus:border-neon-blue/60 transition-all disabled:opacity-60"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="career-cover-letter" className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                          Cover Note / Relevant Highlights
                        </label>
                        <textarea
                          id="career-cover-letter"
                          name="coverLetter"
                          rows={3}
                          disabled={submitting}
                          placeholder="Brief statement about your experience and fit for this role..."
                          value={coverLetter}
                          onChange={(e) => setCoverLetter(e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white placeholder:text-text-muted/60 text-sm outline-none focus:border-neon-blue/60 resize-none disabled:opacity-60"
                        />
                      </div>

                      {/* PDF CV UPLOAD FIELD */}
                      <div className="space-y-2">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center justify-between">
                          <span className="flex items-center gap-1.5"><FileText size={12} /> Upload Resume / CV (PDF Format) *</span>
                          <span className="text-[9px] text-neon-blue font-mono">Max 700 KB</span>
                        </div>

                        <input
                          ref={fileInputRef}
                          id="career-cv-upload"
                          type="file"
                          accept=".pdf,application/pdf"
                          disabled={submitting}
                          onChange={handleCvChange}
                          className="sr-only"
                        />

                        <label
                          htmlFor="career-cv-upload"
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (!submitting) setIsDragging(true);
                          }}
                          onDragLeave={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                          }}
                          onDrop={handleCvDrop}
                          className={`block border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
                            isDragging
                              ? 'bg-neon-blue/15 border-neon-blue scale-[1.01]'
                              : cvFile 
                              ? 'bg-neon-blue/10 border-neon-blue' 
                              : 'bg-black/30 border-white/10 hover:border-neon-blue/40'
                          } ${submitting ? 'opacity-60 pointer-events-none' : ''}`}
                        >
                          {cvFile ? (
                            <div className="flex items-center justify-center gap-3">
                              <FileText size={28} className="text-neon-blue shrink-0" />
                              <div className="text-left min-w-0">
                                <p className="text-sm font-bold text-white truncate">{cvFile.name}</p>
                                <p className="text-[10px] text-text-muted font-mono">
                                  {(cvFile.size / 1024).toFixed(0)} KB • PDF Ready
                                </p>
                              </div>
                              <button
                                type="button"
                                aria-label="Remove attached PDF"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setCvFile(null);
                                  setCvBase64(null);
                                  setCvError(null);
                                  if (fileInputRef.current) fileInputRef.current.value = '';
                                }}
                                className="ml-auto p-1.5 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/40 cursor-pointer shrink-0"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <Upload size={32} className="text-neon-blue mx-auto opacity-70" />
                              <p className="text-sm font-bold text-white">Drag & Drop your PDF CV here</p>
                              <p className="text-xs text-text-muted">or click to browse local PDF files (max 700 KB)</p>
                            </div>
                          )}
                        </label>

                        {cvError && (
                          <p role="alert" className="text-xs text-red-400 font-mono mt-1 flex items-center gap-1.5">
                            <AlertCircle size={12} className="shrink-0" /> <span>{cvError}</span>
                          </p>
                        )}
                      </div>

                      <div className="pt-4 border-t border-white/10">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full py-4 bg-neon-blue text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-xl shadow-neon-blue/20 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                          {submitting ? (
                            <>
                              <Loader2 className="animate-spin" size={18} />
                              {submitStage === 'scanning' ? 'Scanning CV with AI ATS...' : 'Saving Application...'}
                            </>
                          ) : (
                            <><Upload size={18} /> Submit PDF Application</>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
