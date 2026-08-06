import React, { useState, useEffect } from 'react';
import { getJobs, submitJobApplication, scanApplicationATS, JobPosting } from '../services/careerService';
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

export default function Careers() {
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Job for Modal / Application
  const [activeJob, setActiveJob] = useState<JobPosting | null>(null);
  const [modalTab, setModalTab] = useState<'details' | 'apply'>('details');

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

  // Submission State
  const [submitting, setSubmitting] = useState(false);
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
        if (mounted) setJobs(data);
      })
      .catch(err => console.error('Error loading jobs:', err))
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  const handleCvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    processCvFile(file);
  };

  const handleCvDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    processCvFile(file);
  };

  const processCvFile = (file?: File) => {
    setCvError(null);
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setCvError('Invalid format: Please upload a PDF file (.pdf)');
      return;
    }

    // Limit to 4.5MB for Firestore document payload limit
    if (file.size > 4.5 * 1024 * 1024) {
      setCvError('File size exceeds limit: Please upload a PDF under 4.5 MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCvBase64(reader.result as string);
      setCvFile(file);
    };
    reader.onerror = () => {
      setCvError('Failed to read PDF file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob || !activeJob.id) return;

    if (!cvBase64 || !cvFile) {
      setCvError('PDF CV upload is required to submit application.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const appData = {
        jobId: activeJob.id,
        jobTitle: activeJob.title,
        fullName,
        email,
        phone,
        portfolioUrl,
        coverLetter,
        resumeDataUrl: cvBase64,
        resumeFileName: cvFile.name,
        resumeFileSize: cvFile.size
      };

      const docId = await submitJobApplication(appData);

      if (docId) {
        // Automatically scan application with AI ATS scanner
        const scanRes = await scanApplicationATS({
          ...appData,
          id: docId,
          status: 'new'
        }, activeJob);

        setAtsResult({
          score: scanRes.atsScore,
          rating: scanRes.matchRating || 'Top Match',
          summary: scanRes.atsAnalysis.summary,
          matchedSkills: scanRes.atsAnalysis.matchedSkills
        });
      }

      setSubmitSuccess(true);
      resetForm();
    } catch (err: unknown) {
      console.error('Failed to submit application:', err);
      const msg = err instanceof Error ? err.message : 'Transmission failure. Please try again.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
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
  };

  const openJobModal = (job: JobPosting, tab: 'details' | 'apply' = 'details') => {
    setActiveJob(job);
    setModalTab(tab);
    setSubmitSuccess(false);
    setSubmitError(null);
    resetForm();
  };

  const closeJobModal = () => {
    setActiveJob(null);
    setSubmitSuccess(false);
    setSubmitError(null);
  };

  const filteredJobs = jobs.filter(job => {
    return job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
           job.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
           job.overview.toLowerCase().includes(searchQuery.toLowerCase());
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
        ) : filteredJobs.length === 0 ? (
          <div className="py-20 px-6 text-center bg-bg-surface/50 rounded-[32px] border border-white/5 border-dashed">
            <Briefcase size={48} className="text-text-muted/30 mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2">No Matching Positions Found</h3>
            <p className="text-text-muted text-sm max-w-md mx-auto mb-6">
              There are currently no open jobs matching your search parameters. Try adjusting filters or check back soon.
            </p>
            <button 
              onClick={() => { setSearchQuery(''); setSelectedDepartment('All'); setSelectedType('All'); }}
              className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest text-neon-blue hover:bg-white/10 transition-all"
            >
              Reset Filters
            </button>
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
                    onClick={() => openJobModal(job, 'details')}
                    className="text-xs font-bold uppercase tracking-widest text-text-muted hover:text-white transition-colors flex items-center gap-1"
                  >
                    View Details <ChevronRight size={14} />
                  </button>

                  <button
                    onClick={() => openJobModal(job, 'apply')}
                    className="px-5 py-2.5 bg-neon-blue text-bg-base text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-white transition-all shadow-lg shadow-neon-blue/20 flex items-center gap-2"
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
            className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 bg-bg-base/80 backdrop-blur-md overflow-y-auto"
            onClick={closeJobModal}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-bg-surface border border-white/10 rounded-[32px] md:rounded-[40px] max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative my-auto p-6 md:p-10"
            >
              {/* Close Button */}
              <button
                onClick={closeJobModal}
                className="absolute top-6 right-6 p-2 bg-white/5 border border-white/10 rounded-full text-text-muted hover:text-white hover:bg-white/10 transition-all"
              >
                <X size={18} />
              </button>

              {/* Modal Header */}
              <div className="pr-10 mb-8">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="px-3 py-1 bg-neon-blue/10 border border-neon-blue/20 rounded-full text-[10px] font-bold uppercase tracking-wider text-neon-blue">
                    {activeJob.department}
                  </span>
                  <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    {activeJob.location} • {activeJob.type}
                  </span>
                </div>
                <h2 className="text-2xl md:text-4xl font-bold font-space-grotesk">{activeJob.title}</h2>
                {activeJob.salary && <p className="text-neon-blue text-sm font-mono mt-1">{activeJob.salary}</p>}
              </div>

              {/* Tab Navigation */}
              <div className="flex border-b border-white/10 mb-8">
                <button
                  onClick={() => setModalTab('details')}
                  className={`pb-4 px-6 text-xs font-bold uppercase tracking-widest border-b-2 transition-all ${
                    modalTab === 'details'
                      ? 'border-neon-blue text-neon-blue'
                      : 'border-transparent text-text-muted hover:text-white'
                  }`}
                >
                  Position Overview
                </button>
                <button
                  onClick={() => setModalTab('apply')}
                  className={`pb-4 px-6 text-xs font-bold uppercase tracking-widest border-b-2 transition-all ${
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
                      onClick={() => setModalTab('apply')}
                      className="px-8 py-4 bg-neon-blue text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-xl shadow-neon-blue/20 flex items-center gap-3"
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
                        <h3 className="text-2xl font-bold font-space-grotesk text-white">Application Received & Scanned!</h3>
                        <p className="text-text-muted text-xs mt-1">
                          Applied for <span className="text-white font-bold">{activeJob.title}</span>
                        </p>
                      </div>

                      {/* AI ATS MATCH SCORE FEEDBACK CARD */}
                      {atsResult && (
                        <div className="bg-black/40 border border-white/10 rounded-2xl p-6 text-left space-y-4 max-w-xl mx-auto shadow-2xl">
                          <div className="flex items-center justify-between border-b border-white/10 pb-4">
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
                        Your resume has been indexed with priority status in our ATS database. Our engineering leads will review your application.
                      </p>
                      <button
                        onClick={closeJobModal}
                        className="px-8 py-3 bg-white text-bg-base font-bold uppercase tracking-widest text-xs rounded-xl hover:bg-neon-blue transition-all"
                      >
                        Done / Close Window
                      </button>
                    </motion.div>
                  ) : (
                    <form onSubmit={handleApplicationSubmit} className="space-y-6">
                      <AnimatePresence>
                        {submitError && (
                          <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-xs flex items-center gap-2"
                          >
                            <AlertCircle size={16} /> {submitError}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                            <User size={12} /> Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Jane Doe"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 transition-all"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                            <Mail size={12} /> Email Address *
                          </label>
                          <input
                            type="email"
                            required
                            placeholder="jane@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 transition-all"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                            <Phone size={12} /> Phone Number *
                          </label>
                          <input
                            type="tel"
                            required
                            placeholder="+1 (555) 000-0000"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 transition-all"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                            <Globe size={12} /> Portfolio / LinkedIn URL
                          </label>
                          <input
                            type="url"
                            placeholder="https://linkedin.com/in/janedoe"
                            value={portfolioUrl}
                            onChange={(e) => setPortfolioUrl(e.target.value)}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 transition-all"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">
                          Cover Note / Relevant Highlights
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Brief statement about your experience and fit for this role..."
                          value={coverLetter}
                          onChange={(e) => setCoverLetter(e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 resize-none"
                        />
                      </div>

                      {/* PDF CV UPLOAD FIELD */}
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center justify-between">
                          <span className="flex items-center gap-1.5"><FileText size={12} /> Upload Resume / CV (PDF Format) *</span>
                          <span className="text-[9px] text-neon-blue font-mono">Max 4.5 MB</span>
                        </label>

                        <div
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={handleCvDrop}
                          className={`relative border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
                            cvFile 
                              ? 'bg-neon-blue/10 border-neon-blue' 
                              : 'bg-black/30 border-white/10 hover:border-neon-blue/40'
                          }`}
                        >
                          <input
                            type="file"
                            accept=".pdf,application/pdf"
                            onChange={handleCvChange}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                          />

                          {cvFile ? (
                            <div className="flex items-center justify-center gap-3">
                              <FileText size={28} className="text-neon-blue" />
                              <div className="text-left">
                                <p className="text-sm font-bold text-white line-clamp-1">{cvFile.name}</p>
                                <p className="text-[10px] text-text-muted font-mono">
                                  {(cvFile.size / (1024 * 1024)).toFixed(2)} MB • PDF Verified
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCvFile(null);
                                  setCvBase64(null);
                                }}
                                className="ml-auto p-1.5 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/40 relative z-20"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <Upload size={32} className="text-neon-blue mx-auto opacity-70" />
                              <p className="text-sm font-bold text-white">Drag & Drop your PDF CV here</p>
                              <p className="text-xs text-text-muted">or click to browse local document files</p>
                            </div>
                          )}
                        </div>

                        {cvError && (
                          <p className="text-xs text-red-400 font-mono mt-1 flex items-center gap-1">
                            <AlertCircle size={12} /> {cvError}
                          </p>
                        )}
                      </div>

                      <div className="pt-4 border-t border-white/10">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full py-4 bg-neon-blue text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-xl shadow-neon-blue/20 flex items-center justify-center gap-3"
                        >
                          {submitting ? (
                            <><Loader2 className="animate-spin" size={18} /> Transmitting Application...</>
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
