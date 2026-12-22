import { useState, useEffect, useCallback, useRef } from 'react';
import { createBlog, batchCreateBlogs, batchDeleteBlogs, updateBlog, getBlogs, uploadBlogImage, Blog as BlogType, isAdmin as checkAdminStatus } from '../services/blogService';
import { createProject, getProjects, updateProject, batchDeleteProjects, batchCreateProjects, uploadProjectImage, Project as ProjectType } from '../services/projectService';
import { 
  getJobs, createJob, updateJob, batchDeleteJobs, batchCreateJobs,
  getJobApplications, updateApplicationStatus, batchDeleteApplications, scanApplicationATS,
  JobPosting, JobApplication, SAMPLE_JOBS 
} from '../services/careerService';
import { generateBlogSeed, generateJobFromTitle } from '../services/aiService';
import { MOCK_PROJECTS } from '../constants';
import { auth, loginWithGoogle, loginWithEmail, logout } from '../lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  Send, Loader2, CheckCircle, AlertCircle, LogIn, LogOut, Search, Type, 
  Rocket, Trash2, CheckSquare, Square, Upload, Briefcase, LayoutGrid, Key, 
  Mail, Phone, Database, Globe, HardDrive, Cloud, FileText, Eye, Download, Users, 
  X, Sparkles, Filter, ArrowUpDown, RefreshCw, Star 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import SEO from '../components/SEO';

export default function Admin() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'blogs' | 'projects' | 'careers'>('blogs');
  const [careerSubTab, setCareerSubTab] = useState<'jobs' | 'applications'>('jobs');
  const [loginMethod, setLoginMethod] = useState<'google' | 'email'>('email');

  // Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const terminalId = useState(() => Math.random().toString(36).substring(7).toUpperCase())[0];

  // Blog Form State
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState<'publish' | 'draft'>('draft');
  const [coverImage, setCoverImage] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  
  // Project Form State
  const [pTitle, setPTitle] = useState('');
  const [pClient, setPClient] = useState('');
  const [pCategory, setPCategory] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pImage, setPImage] = useState('');
  const [pTags, setPTags] = useState('');

  // Job Posting Form State
  const [jTitle, setJTitle] = useState('');
  const [jDepartment, setJDepartment] = useState('');
  const [jLocation, setJLocation] = useState('Remote');
  const [jType, setJType] = useState('Full-time');
  const [jExperience, setJExperience] = useState('Mid-level');
  const [jSalary, setJSalary] = useState('');
  const [jOverview, setJOverview] = useState('');
  const [jResponsibilities, setJResponsibilities] = useState('');
  const [jRequirements, setJRequirements] = useState('');
  const [jStatus, setJStatus] = useState<'open' | 'closed'>('open');

  const [loading, setLoading] = useState(false);
  const [coverImageMode, setCoverImageMode] = useState<'url' | 'upload' | 'drive'>('url');
  const [pImageMode, setPImageMode] = useState<'url' | 'upload' | 'drive'>('url');

  const extractDriveId = (url: string) => {
    const regExp = /[-\w]{25,}/;
    const match = url.match(regExp);
    return match ? match[0] : null;
  };

  const convertDriveLink = (url: string) => {
    const id = extractDriveId(url);
    if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w1200`;
    return url;
  };

  const handleDriveLinkChange = (val: string, type: 'blog' | 'project') => {
    const converted = convertDriveLink(val);
    if (type === 'blog') setCoverImage(converted);
    else setPImage(converted);
  };

  const [editingId, setEditingId] = useState<string | null>(null);
  const [seedLoading, setSeedLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(false);
  const [blogs, setBlogs] = useState<BlogType[]>([]);
  const [projects, setProjects] = useState<ProjectType[]>([]);
  
  // Careers Data & ATS State
  const [jobs, setJobsList] = useState<JobPosting[]>([]);
  const [applications, setApplicationsList] = useState<JobApplication[]>([]);
  const [selectedApp, setSelectedApp] = useState<JobApplication | null>(null);
  const [atsFilterJob, setAtsFilterJob] = useState<string>('all');
  const [atsSortBy, setAtsSortBy] = useState<'atsScore' | 'date' | 'status'>('atsScore');
  const [atsScanLoading, setAtsScanLoading] = useState(false);
  const [scanningAppId, setScanningAppId] = useState<string | null>(null);
  const [aiSeedTitle, setAiSeedTitle] = useState('');
  const [aiSeedLoading, setAiSeedLoading] = useState(false);

  const handleScanSingleATS = async (app: JobApplication) => {
    if (!app.id) return;
    setScanningAppId(app.id);
    try {
      const matchingJob = jobs.find(j => j.id === app.jobId);
      const res = await scanApplicationATS(app, matchingJob);
      
      const updatedApps = await getJobApplications();
      setApplicationsList(updatedApps);
      
      if (selectedApp && selectedApp.id === app.id) {
        setSelectedApp({
          ...selectedApp,
          atsScore: res.atsScore,
          matchRating: res.matchRating,
          atsAnalysis: res.atsAnalysis
        });
      }
      setMessage({ type: 'success', text: `ATS evaluation completed for ${app.fullName}: Score ${res.atsScore}% (${res.matchRating})` });
    } catch (err) {
      console.error('Single ATS scan error:', err);
      setMessage({ type: 'error', text: 'ATS scan failed. Please verify AI API configuration.' });
    } finally {
      setScanningAppId(null);
    }
  };

  const handleBatchScanATS = async () => {
    if (applications.length === 0) return;
    setAtsScanLoading(true);
    setMessage(null);
    let scannedCount = 0;

    try {
      for (const app of applications) {
        if (!app.id) continue;
        setScanningAppId(app.id);
        const matchingJob = jobs.find(j => j.id === app.jobId);
        await scanApplicationATS(app, matchingJob);
        scannedCount++;
      }
      const updatedApps = await getJobApplications();
      setApplicationsList(updatedApps);
      setMessage({ type: 'success', text: `Successfully evaluated and ranked ${scannedCount} candidate application(s) with AI ATS!` });
    } catch (err) {
      console.error('Batch ATS scan error:', err);
      setMessage({ type: 'error', text: 'Batch ATS scanning encountered an error.' });
    } finally {
      setAtsScanLoading(false);
      setScanningAppId(null);
    }
  };

  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<{ ids: string[], type: 'blogs' | 'projects' | 'jobs' | 'applications' } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const isFetchingRef = useRef(false);

  const loadData = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    
    setFetchingData(true);
    setMessage(null);
    try {
      console.log(`[Admin] Synchronizing archives for node: ${activeTab.toUpperCase()}`);
      if (activeTab === 'blogs') {
        const data = await getBlogs(false);
        setBlogs(data);
      } else if (activeTab === 'projects') {
        const data = await getProjects();
        setProjects(data);
      } else if (activeTab === 'careers') {
        const jobsData = await getJobs(false);
        const appsData = await getJobApplications();
        setJobsList(jobsData);
        setApplicationsList(appsData);
      }
    } catch (err: unknown) {
      console.error('Failed to fetch data', err);
      setMessage({ type: 'error', text: 'Critical Error: Unable to synchronize with database.' });
    } finally {
      setFetchingData(false);
      isFetchingRef.current = false;
    }
  }, [activeTab]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        const adminStatus = await checkAdminStatus();
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadData();
    }
  }, [activeTab, isAdmin, loadData]);

  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    if (!slug) {
      setSlug(newTitle.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, ''));
    }
  };

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      if (loginMethod === 'google') {
        await loginWithGoogle();
      } else {
        if (!loginEmail || !loginPassword) {
          setMessage({ type: 'error', text: 'Please enter both email and password.' });
          setLoading(false);
          return;
        }
        await loginWithEmail(loginEmail, loginPassword);
      }
    } catch (err: unknown) {
      console.error('Login error:', err);
      let errorMessage = err instanceof Error ? err.message : 'Authentication failed.';
      
      // Provide helpful guidance for common configuration errors
      if (errorMessage.includes('auth/operation-not-allowed')) {
        errorMessage = 'Configuration Error: Please enable "Email/Password" and "Google" sign-in methods in your Firebase Console.';
      } else if (errorMessage.includes('auth/unauthorized-domain')) {
        errorMessage = 'Security Error: This domain is not authorized. Please add it to "Authorized domains" in your Firebase Auth settings.';
      }
      
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  const handleBlogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    
    setLoading(true);
    setMessage(null);

    try {
      const blogData = {
        title,
        slug,
        excerpt,
        content,
        status: status === 'publish' ? 'published' : 'draft',
        coverImage,
        metaTitle,
        metaDescription,
        tags: []
      };

      if (editingId) {
        await updateBlog(editingId, blogData);
        setMessage({ type: 'success', text: 'Intelligence architecture updated successfully.' });
      } else {
        await createBlog(blogData);
        setMessage({ type: 'success', text: `Intelligence ${status === 'publish' ? 'transmitted' : 'stored as draft'} successfully.` });
      }
      
      resetBlogForm();
      loadData();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Transmission failure.';
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const resetBlogForm = () => {
    setEditingId(null);
    setTitle(''); setSlug(''); setExcerpt(''); setContent(''); setCoverImage(''); setMetaTitle(''); setMetaDescription('');
  };

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    
    setLoading(true);
    setMessage(null);

    try {
      const projectData = {
        title: pTitle,
        client: pClient,
        category: pCategory,
        description: pDescription,
        image: pImage,
        tags: pTags.split(',').map(tag => tag.trim()).filter(tag => tag !== '')
      };

      if (editingId) {
        await updateProject(editingId, projectData);
        setMessage({ type: 'success', text: 'Strategic asset reconfigured successfully.' });
      } else {
        await createProject(projectData);
        setMessage({ type: 'success', text: 'Strategic asset deployed successfully.' });
      }
      
      resetProjectForm();
      loadData();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Deployment failure.';
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const resetProjectForm = () => {
    setEditingId(null);
    setPTitle(''); setPClient(''); setPCategory(''); setPDescription(''); setPImage(''); setPTags('');
  };

  const handleEdit = (item: BlogType | ProjectType) => {
    setEditingId(item.id || null);
    if (activeTab === 'blogs') {
      const blog = item as BlogType;
      setTitle(blog.title);
      setSlug(blog.slug);
      setExcerpt(blog.excerpt);
      setContent(blog.content);
      setStatus(blog.status === 'published' ? 'publish' : 'draft');
      setCoverImage(blog.coverImage || '');
      setMetaTitle(blog.metaTitle || '');
      setMetaDescription(blog.metaDescription || '');
    } else {
      const project = item as ProjectType;
      setPTitle(project.title);
      setPClient(project.client);
      setPCategory(project.category);
      setPDescription(project.description);
      setPImage(project.image);
      setPTags(project.tags.join(', '));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSeedSEO = async () => {
    if (!isAdmin || seedLoading) return;
    setSeedLoading(true);
    setMessage({ type: 'success', text: 'System: Initiating AI generation of SEO assets...' });
    try {
      const rawBlogs = await generateBlogSeed(5);
      const timestamp = Date.now().toString().slice(-4);
      const seededBlogs = (rawBlogs as Array<Partial<BlogType>>).map((blog) => ({
        ...blog,
        slug: `${blog.slug}-${timestamp}-${Math.floor(Math.random() * 1000)}`.toLowerCase().replace(/[^\w-]/g, '').slice(0, 100),
      })) as Omit<BlogType, 'id' | 'createdAt' | 'updatedAt' | 'authorId' | 'authorName'>[];
      await batchCreateBlogs(seededBlogs);
      setMessage({ type: 'success', text: `${seededBlogs.length} strategic assets successfully synchronized.` });
      await loadData();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Batch transmission failure.';
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setSeedLoading(false);
    }
  };

  const handleSeedPortfolio = async () => {
    if (!isAdmin || seedLoading) return;
    setSeedLoading(true);
    setMessage({ type: 'success', text: 'System: Synchronizing legacy portfolio architectures...' });
    try {
      await batchCreateProjects(MOCK_PROJECTS);
      setMessage({ type: 'success', text: `${MOCK_PROJECTS.length} strategic portfolio assets successfully synchronized.` });
      await loadData();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Portfolio synchronization failure.';
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setSeedLoading(false);
    }
  };

  const handleSeedCareers = async () => {
    if (!isAdmin || seedLoading) return;
    setSeedLoading(true);
    setMessage({ type: 'success', text: 'System: Deploying sample job postings...' });
    try {
      await batchCreateJobs(SAMPLE_JOBS);
      setMessage({ type: 'success', text: `${SAMPLE_JOBS.length} sample positions successfully created.` });
      await loadData();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Job seeding failure.';
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setSeedLoading(false);
    }
  };

  const handleSeedByTitle = async (directPublish = true, overrideTitle?: string) => {
    const targetTitle = overrideTitle || aiSeedTitle || jTitle;
    if (!targetTitle || !targetTitle.trim()) {
      setMessage({ type: 'error', text: 'Please type a job position title first (e.g. "Senior React Developer").' });
      return;
    }

    setAiSeedLoading(true);
    setMessage({ type: 'success', text: `AI: Generating detailed job specifications for "${targetTitle.trim()}"...` });

    try {
      const jobData = await generateJobFromTitle(targetTitle.trim());

      if (directPublish) {
        await createJob(jobData);
        setMessage({ type: 'success', text: `Job opening "${jobData.title}" generated & published via AI!` });
        setAiSeedTitle('');
        await loadData();
      } else {
        setEditingId(null);
        setJTitle(jobData.title);
        setJDepartment(jobData.department);
        setJLocation(jobData.location || 'Remote');
        setJType(jobData.type || 'Full-time');
        setJExperience(jobData.experience || 'Mid-level');
        setJSalary(jobData.salary || '');
        setJOverview(jobData.overview);
        setJResponsibilities(Array.isArray(jobData.responsibilities) ? jobData.responsibilities.join('\n') : '');
        setJRequirements(Array.isArray(jobData.requirements) ? jobData.requirements.join('\n') : '');
        setJStatus(jobData.status || 'open');
        setMessage({ type: 'success', text: `Form populated with AI specs for "${jobData.title}". Review and click Publish!` });
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'AI job generation failed.';
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setAiSeedLoading(false);
    }
  };

  const handleJobSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setLoading(true);
    setMessage(null);

    const responsibilitiesArray = jResponsibilities.split('\n').map(r => r.trim()).filter(Boolean);
    const requirementsArray = jRequirements.split('\n').map(r => r.trim()).filter(Boolean);

    const jobData = {
      title: jTitle,
      department: jDepartment,
      location: jLocation,
      type: jType,
      experience: jExperience,
      salary: jSalary,
      overview: jOverview,
      responsibilities: responsibilitiesArray,
      requirements: requirementsArray,
      status: jStatus
    };

    try {
      if (editingId) {
        await updateJob(editingId, jobData);
        setMessage({ type: 'success', text: 'Job posting successfully updated.' });
      } else {
        await createJob(jobData);
        setMessage({ type: 'success', text: 'Job posting successfully published.' });
      }

      // Reset job form
      setEditingId(null);
      setJTitle('');
      setJDepartment('');
      setJLocation('Remote');
      setJType('Full-time');
      setJExperience('Mid-level');
      setJSalary('');
      setJOverview('');
      setJResponsibilities('');
      setJRequirements('');
      setJStatus('open');

      await loadData();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to save job posting.';
      setMessage({ type: 'error', text: errorMsg });
    } finally {
      setLoading(false);
    }
  };

  const handleEditJob = (job: JobPosting) => {
    if (!job.id) return;
    setEditingId(job.id);
    setJTitle(job.title);
    setJDepartment(job.department);
    setJLocation(job.location);
    setJType(job.type);
    setJExperience(job.experience);
    setJSalary(job.salary || '');
    setJOverview(job.overview);
    setJResponsibilities(job.responsibilities ? job.responsibilities.join('\n') : '');
    setJRequirements(job.requirements ? job.requirements.join('\n') : '');
    setJStatus(job.status);
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  const handleUpdateAppStatus = async (appId: string, newStatus: JobApplication['status']) => {
    try {
      await updateApplicationStatus(appId, newStatus);
      if (selectedApp && selectedApp.id === appId) {
        setSelectedApp({ ...selectedApp, status: newStatus });
      }
      setMessage({ type: 'success', text: `Application status updated to ${newStatus.toUpperCase()}` });
      await loadData();
    } catch {
      setMessage({ type: 'error', text: 'Failed to update application status.' });
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'blog' | 'project') => {
    const file = e.target.files?.[0];
    if (!file || !isAdmin) return;
    try {
      const url = type === 'blog' ? await uploadBlogImage(file) : await uploadProjectImage(file);
      if (type === 'blog') setCoverImage(url);
      else setPImage(url);
      setMessage({ type: 'success', text: 'Asset synchronized successfully.' });
    } catch {
      setMessage({ type: 'error', text: 'Image synchronization failed.' });
    }
  };

  const toggleSelectItem = (id: string) => {
    setSelectedItems(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const toggleSelectAll = () => {
    let items: Array<{ id?: string }> = [];
    if (activeTab === 'blogs') items = blogs;
    else if (activeTab === 'projects') items = projects;
    else if (activeTab === 'careers') items = careerSubTab === 'jobs' ? jobs : applications;

    if (selectedItems.length === items.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(items.map(item => item.id as string).filter(Boolean));
    }
  };

  const handleDeleteRequest = (targetIds?: string[], overrideType?: 'blogs' | 'projects' | 'jobs' | 'applications') => {
    const idsToDelete = targetIds || [...selectedItems];
    if (idsToDelete.length === 0) return;
    const targetType = overrideType || (activeTab === 'careers' ? careerSubTab : activeTab);
    setConfirmDelete({ ids: idsToDelete, type: targetType });
  };

  const executeDelete = async () => {
    if (!confirmDelete || deleteLoading) return;
    setDeleteLoading(true);
    const { ids, type } = confirmDelete;
    try {
      if (type === 'blogs') await batchDeleteBlogs(ids);
      else if (type === 'projects') await batchDeleteProjects(ids);
      else if (type === 'jobs') await batchDeleteJobs(ids);
      else if (type === 'applications') await batchDeleteApplications(ids);

      setMessage({ type: 'success', text: `${ids.length} records successfully deleted.` });
      setSelectedItems([]);
      if (selectedApp && ids.includes(selectedApp.id || '')) {
        setSelectedApp(null);
      }
      await loadData();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Deletion failure.';
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setDeleteLoading(false);
      setConfirmDelete(null);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-base">
        <Loader2 className="animate-spin text-neon-blue" size={40} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="pt-32 pb-24 px-6 md:px-[8%] min-h-screen flex flex-col items-center justify-center text-center">
        <SEO 
          title="Secure Network Login | Admin Console"
          description="Access the secure Whales Solution admin console to transmit node intelligence, configure technical case studies, and sync live marketing databases."
          keywords="admin console, network login, database synchronization, Whales Solution"
        />
        <div className="hero-spotlight" />
        <div className="max-w-md w-full p-6 md:p-10 bg-bg-surface border border-white/10 rounded-[32px] md:rounded-[40px] shadow-2xl relative z-10">
          <div className="w-20 h-20 bg-neon-blue/10 rounded-full flex items-center justify-center mx-auto mb-8 animate-pulse">
             <LogIn className="text-neon-blue" size={32} />
          </div>
          <h1 className="text-3xl font-bold mb-2">Secure Network Access</h1>
          <p className="text-text-muted mb-8 text-sm uppercase tracking-widest font-space-grotesk">Administrative Node Authorization</p>

          <AnimatePresence mode="wait">
            {message && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs flex items-center gap-2">
                <AlertCircle size={14} /> {message.text}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-xl mb-8">
            <button onClick={() => setLoginMethod('email')} className={`flex-1 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all ${loginMethod === 'email' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}>Credentials</button>
            <button onClick={() => setLoginMethod('google')} className={`flex-1 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all ${loginMethod === 'google' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}>Google Auth</button>
          </div>

          {loginMethod === 'email' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
                <input 
                  type="email" 
                  placeholder="Network Identity" 
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl pl-12 pr-6 py-4 text-white outline-none focus:border-neon-blue/50 transition-all font-mono text-sm"
                />
              </div>
              <div className="relative">
                <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
                <input 
                  type="password" 
                  placeholder="Security Token" 
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl pl-12 pr-6 py-4 text-white outline-none focus:border-neon-blue/50 transition-all font-mono text-sm"
                />
              </div>
              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-4 bg-neon-blue text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-xl shadow-neon-blue/20 flex items-center justify-center gap-3"
              >
                {loading ? <Loader2 className="animate-spin" size={18} /> : <><LogIn size={18} /> Initialize Session</>}
              </button>
            </form>
          ) : (
            <button onClick={() => handleLogin()} disabled={loading} className="w-full py-4 bg-white text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-neon-blue transition-all flex items-center justify-center gap-3">
              {loading ? <Loader2 className="animate-spin" size={18} /> : <><LogIn size={18} /> Authenticate Google</>}
            </button>
          )}
          
          <p className="mt-8 text-[10px] text-text-muted uppercase tracking-tighter">Terminal ID: {terminalId}</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="pt-32 pb-24 px-6 md:px-[8%] min-h-screen flex flex-col items-center justify-center text-center">
        <SEO 
          title="Unauthorized Action | Admin Console"
          description="Unauthorized node access detected on the Whales Solution administration network dashboard. Re-authenticate to obtain verified clearance."
          keywords="admin, unauthorized, security, Whales Solution"
        />
        <div className="max-w-md w-full p-6 md:p-10 bg-bg-surface border border-red-500/20 rounded-[32px] md:rounded-[40px] shadow-2xl">
          <AlertCircle className="text-red-500 mx-auto mb-6" size={48} />
          <h1 className="text-3xl font-bold mb-4">Unauthorized Access</h1>
          <p className="text-text-muted mb-8 italic">{user.email} is not cleared.</p>
          <button onClick={handleLogout} className="w-full py-4 border border-white/10 text-white font-bold rounded-2xl hover:bg-white/5">Switch Account</button>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-24 px-6 md:px-[8%]">
      <SEO 
        title="Command Dashboard | Admin Network Console"
        description="Whales Solution admin administrative dashboard for real-time node publishing, custom technology project updates, and metadata orchestration."
        keywords="admin dashboard, content administration, Whales Solution"
      />
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
        <div>
          <span className="text-neon-blue uppercase tracking-widest text-xs font-space-grotesk mb-2 block">Authorized Session: {user.displayName}</span>
          <h1 className="text-4xl md:text-5xl font-bold">Network Console</h1>
        </div>
        <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-2xl">
          <button 
            onClick={() => { setActiveTab('blogs'); setSelectedItems([]); setEditingId(null); }}
            className={`px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'blogs' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}
          >
            <Type size={14} /> Blog Nodes
          </button>
          <button 
            onClick={() => { setActiveTab('projects'); setSelectedItems([]); setEditingId(null); }}
            className={`px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'projects' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}
          >
            <Briefcase size={14} /> Portfolio Assets
          </button>
          <button 
            onClick={() => { setActiveTab('careers'); setSelectedItems([]); setEditingId(null); }}
            className={`px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'careers' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}
          >
            <Users size={14} /> Careers ({applications.length})
          </button>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-2 px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest text-text-muted hover:text-white transition-all">
          <LogOut size={14} /> End Session
        </button>
      </div>

      <AnimatePresence>
        {confirmDelete && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-bg-base/80 backdrop-blur-md">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="max-w-md w-full bg-bg-surface border border-red-500/30 p-10 rounded-[40px] shadow-[0_0_100px_rgba(239,68,68,0.1)] text-center">
              <Trash2 className="text-red-500 mx-auto mb-8" size={48} />
              <h2 className="text-2xl font-bold mb-4 uppercase">Confirm Asset Liquidiation</h2>
              <p className="text-text-muted mb-10">Permanently delete {confirmDelete.ids.length} assets from core.</p>
              <div className="flex flex-col gap-4">
                <button onClick={executeDelete} className="w-full py-4 bg-red-500 text-white font-bold rounded-2xl hover:bg-red-600 transition-all">Execute Liquidiation</button>
                <button onClick={() => setConfirmDelete(null)} className="w-full py-4 bg-white/5 border border-white/10 text-white rounded-2xl">Abort Protocol</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {message && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className={`mb-10 p-6 rounded-[32px] border flex items-center gap-4 ${message.type === 'success' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-red-500/10 text-red-500 border-red-500/20 shadow-xl'}`}>
            {message.type === 'success' ? <CheckCircle size={24} /> : <AlertCircle size={24} />}
            <div className="flex-1 text-sm">{message.text}</div>
            <button onClick={() => setMessage(null)} className="opacity-50 hover:opacity-100">✕</button>
          </motion.div>
        )}
      </AnimatePresence>

      {activeTab === 'blogs' ? (
        <form onSubmit={handleBlogSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-6 md:space-y-8">
            <div className="bg-bg-surface p-6 md:p-10 rounded-2xl md:rounded-[32px] border border-white/5 shadow-2xl space-y-6 md:space-y-8">
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Intelligence Headline</label>
                <input type="text" value={title} onChange={(e) => handleTitleChange(e.target.value)} required className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-white outline-none focus:border-neon-blue/50 text-xl md:text-2xl font-bold" />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Slug Path</label>
                <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} required className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-neon-blue font-mono text-sm outline-none" />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Neural Content (Markdown)</label>
                <textarea value={content} onChange={(e) => setContent(e.target.value)} required rows={15} className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-white outline-none focus:border-neon-blue/50 resize-none font-mono text-sm" />
              </div>
            </div>
          </div>
          <div className="space-y-6 md:space-y-8">
            <div className="bg-bg-surface p-6 md:p-8 rounded-2xl md:rounded-[32px] border border-white/5 shadow-xl space-y-6">
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Excerpt</label>
                <textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={3} className="w-full bg-black/40 border border-white/10 rounded-xl px-4 text-sm text-text-muted outline-none" />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Visual Asset Discovery</label>
                <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-xl mb-3">
                  <button type="button" onClick={() => setCoverImageMode('url')} className={`flex-1 py-2 rounded-lg text-[9px] font-bold uppercase tracking-tighter flex items-center justify-center gap-1.5 transition-all ${coverImageMode === 'url' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}>
                    <Globe size={12} /> Neural Link
                  </button>
                  <button type="button" onClick={() => setCoverImageMode('upload')} className={`flex-1 py-2 rounded-lg text-[9px] font-bold uppercase tracking-tighter flex items-center justify-center gap-1.5 transition-all ${coverImageMode === 'upload' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}>
                    <HardDrive size={12} /> Local Archive
                  </button>
                  <button type="button" onClick={() => setCoverImageMode('drive')} className={`flex-1 py-2 rounded-lg text-[9px] font-bold uppercase tracking-tighter flex items-center justify-center gap-1.5 transition-all ${coverImageMode === 'drive' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}>
                    <Cloud size={12} /> Cloud Drive
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  {coverImageMode === 'url' && (
                    <motion.div key="url" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                      <input type="url" value={coverImage} onChange={(e) => setCoverImage(e.target.value)} placeholder="https://images.unsplash.com/..." className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs outline-none focus:border-neon-blue/40" />
                    </motion.div>
                  )}
                  {coverImageMode === 'upload' && (
                    <motion.div key="upload" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                      <label className="w-full h-12 flex items-center justify-center gap-2 bg-neon-blue/5 border border-dashed border-neon-blue/30 rounded-xl cursor-pointer hover:bg-neon-blue/10 transition-all">
                        <Upload size={14} className="text-neon-blue" />
                        <span className="text-[10px] font-bold uppercase tracking-widest text-neon-blue">Upload Local Asset</span>
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'blog')} />
                      </label>
                    </motion.div>
                  )}
                  {coverImageMode === 'drive' && (
                    <motion.div key="drive" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                      <input 
                        type="text" 
                        placeholder="Paste Google Drive Shared Link..." 
                        onChange={(e) => handleDriveLinkChange(e.target.value, 'blog')}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs outline-none focus:border-neon-blue/40" 
                      />
                      <p className="mt-2 text-[9px] text-text-muted italic px-1">Tip: Asset must be shared as "Anyone with link can view".</p>
                    </motion.div>
                  )}
                </AnimatePresence>
                {coverImage && <div className="mt-4 aspect-video rounded-xl overflow-hidden border border-white/10"><img src={coverImage} className="w-full h-full object-cover" /></div>}
              </div>
                <div className="pt-6 border-t border-white/5 flex flex-col gap-4">
                  <div className="flex gap-4">
                    <button type="button" onClick={() => setStatus('draft')} className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all ${status === 'draft' ? 'bg-white text-bg-base border-white' : 'bg-transparent text-text-muted border-white/10'}`}>Draft</button>
                    <button type="button" onClick={() => setStatus('publish')} className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all ${status === 'publish' ? 'bg-neon-blue text-bg-base border-neon-blue' : 'bg-transparent text-text-muted border-white/10'}`}>Publish</button>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button type="submit" disabled={loading} className="w-full py-5 bg-neon-blue text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-xl shadow-neon-blue/20 flex items-center justify-center gap-3">
                      {loading ? <Loader2 className="animate-spin" size={20} /> : <><Send size={18} /> {editingId ? 'Update Post' : 'Transmit Post'}</>}
                    </button>
                    {editingId && (
                      <button type="button" onClick={resetBlogForm} className="w-full py-3 bg-white/5 border border-white/10 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-white/10 transition-all">
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </div>
            </div>
            <div className="p-6 bg-neon-blue/5 border border-neon-blue/10 rounded-2xl">
               <button type="button" onClick={handleSeedSEO} disabled={seedLoading} className="w-full py-3 bg-neon-blue/10 border border-neon-blue/30 text-neon-blue text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-neon-blue hover:text-bg-base transition-all flex items-center justify-center gap-2">
                 {seedLoading ? <Loader2 className="animate-spin" size={12} /> : <><Rocket size={12} /> AI Asset Generation</>}
               </button>
            </div>
          </div>
        </form>
      ) : (
        <form onSubmit={handleProjectSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-6 md:space-y-8">
            <div className="bg-bg-surface p-6 md:p-10 rounded-2xl md:rounded-[32px] border border-white/5 shadow-2xl space-y-6 md:space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                <div className="space-y-3">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Asset Title</label>
                  <input type="text" value={pTitle} onChange={(e) => setPTitle(e.target.value)} required className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-white outline-none focus:border-neon-blue/50 font-bold" />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Strategic Category</label>
                  <input type="text" value={pCategory} onChange={(e) => setPCategory(e.target.value)} required placeholder="e.g. Cloud Infrastructure" className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-white outline-none" />
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Identifier (Client/Link)</label>
                <input type="text" value={pClient} onChange={(e) => setPClient(e.target.value)} required className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-neon-blue font-mono text-sm outline-none" />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Technical Description</label>
                <textarea value={pDescription} onChange={(e) => setPDescription(e.target.value)} required rows={10} className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-5 text-white outline-none focus:border-neon-blue/50 resize-none text-sm leading-relaxed" />
              </div>
            </div>
          </div>
          <div className="space-y-6 md:space-y-8">
            <div className="bg-bg-surface p-6 md:p-8 rounded-2xl md:rounded-[32px] border border-white/5 shadow-xl space-y-6">
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Strategic Tags (Comma Separated)</label>
                <input type="text" value={pTags} onChange={(e) => setPTags(e.target.value)} placeholder="AI, Cloud, Secure" className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-text-muted outline-none" />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Display Asset Acquisition</label>
                <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-xl mb-3">
                  <button type="button" onClick={() => setPImageMode('url')} className={`flex-1 py-2 rounded-lg text-[9px] font-bold uppercase tracking-tighter flex items-center justify-center gap-1.5 transition-all ${pImageMode === 'url' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}>
                    <Globe size={12} /> Neural Link
                  </button>
                  <button type="button" onClick={() => setPImageMode('upload')} className={`flex-1 py-2 rounded-lg text-[9px] font-bold uppercase tracking-tighter flex items-center justify-center gap-1.5 transition-all ${pImageMode === 'upload' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}>
                    <HardDrive size={12} /> Local Archive
                  </button>
                  <button type="button" onClick={() => setPImageMode('drive')} className={`flex-1 py-2 rounded-lg text-[9px] font-bold uppercase tracking-tighter flex items-center justify-center gap-1.5 transition-all ${pImageMode === 'drive' ? 'bg-white text-bg-base' : 'text-text-muted hover:text-white'}`}>
                    <Cloud size={12} /> Cloud Drive
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  {pImageMode === 'url' && (
                    <motion.div key="p-url" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                      <input type="url" value={pImage} onChange={(e) => setPImage(e.target.value)} placeholder="https://images.unsplash.com/..." className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs outline-none focus:border-neon-blue/40" />
                    </motion.div>
                  )}
                  {pImageMode === 'upload' && (
                    <motion.div key="p-upload" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                      <label className="w-full h-12 flex items-center justify-center gap-2 bg-neon-blue/5 border border-dashed border-neon-blue/30 rounded-xl cursor-pointer hover:bg-neon-blue/10 transition-all">
                        <Upload size={14} className="text-neon-blue" />
                        <span className="text-[10px] font-bold uppercase tracking-widest text-neon-blue">Upload Local Asset</span>
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'project')} />
                      </label>
                    </motion.div>
                  )}
                  {pImageMode === 'drive' && (
                    <motion.div key="p-drive" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                      <input 
                        type="text" 
                        placeholder="Paste Google Drive Shared Link..." 
                        onChange={(e) => handleDriveLinkChange(e.target.value, 'project')}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs outline-none focus:border-neon-blue/40" 
                      />
                      <p className="mt-2 text-[9px] text-text-muted italic px-1">Tip: Asset must be shared as "Anyone with link can view".</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              {pImage && <div className="aspect-video rounded-xl overflow-hidden border border-white/10 mt-4"><img src={pImage} className="w-full h-full object-cover" /></div>}
                <div className="flex flex-col gap-2">
                  <button type="submit" disabled={loading} className="w-full py-5 bg-neon-blue text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-xl shadow-neon-blue/20 flex items-center justify-center gap-3">
                    {loading ? <Loader2 className="animate-spin" size={20} /> : <><LayoutGrid size={18} /> {editingId ? 'Update Asset' : 'Deploy Asset'}</>}
                  </button>
                  {editingId && (
                    <button type="button" onClick={resetProjectForm} className="w-full py-3 bg-white/5 border border-white/10 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-white/10 transition-all">
                      Cancel Configuration
                    </button>
                  )}
                </div>
            </div>
            <div className="p-6 bg-neon-blue/5 border border-neon-blue/10 rounded-2xl">
               <button type="button" onClick={handleSeedPortfolio} disabled={seedLoading} className="w-full py-3 bg-neon-blue/10 border border-neon-blue/30 text-neon-blue text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-neon-blue hover:text-bg-base transition-all flex items-center justify-center gap-2">
                 {seedLoading ? <Loader2 className="animate-spin" size={12} /> : <><Database size={12} /> Sync Legacy Portfolio</>}
               </button>
            </div>
          </div>
        </form>
      )}

      {/* CAREERS SECTION */}
      {activeTab === 'careers' && (
        <div className="space-y-12">
          {/* Subtabs for Careers */}
          <div className="flex border-b border-white/10 gap-8">
            <button
              onClick={() => setCareerSubTab('jobs')}
              className={`pb-4 text-sm font-bold uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 ${
                careerSubTab === 'jobs' ? 'border-neon-blue text-neon-blue' : 'border-transparent text-text-muted hover:text-white'
              }`}
            >
              <Briefcase size={16} /> Job Postings ({jobs.length})
            </button>
            <button
              onClick={() => setCareerSubTab('applications')}
              className={`pb-4 text-sm font-bold uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 ${
                careerSubTab === 'applications' ? 'border-neon-blue text-neon-blue' : 'border-transparent text-text-muted hover:text-white'
              }`}
            >
              <FileText size={16} /> Job Applications ({applications.length})
            </button>
          </div>

          {/* SUBTAB 1: JOB POSTINGS FORM & LIST */}
          {careerSubTab === 'jobs' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              {/* Job Posting Form */}
              <form onSubmit={handleJobSubmit} className="lg:col-span-2 space-y-6 bg-bg-surface p-8 rounded-[32px] border border-white/10 shadow-2xl">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-xl font-bold font-space-grotesk">{editingId ? 'Edit Job Posting' : 'Post New Opportunity'}</h3>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setJTitle('');
                        setJDepartment('');
                        setJLocation('Remote');
                        setJType('Full-time');
                        setJExperience('Mid-level');
                        setJSalary('');
                        setJOverview('');
                        setJResponsibilities('');
                        setJRequirements('');
                        setJStatus('open');
                      }}
                      className="text-xs text-text-muted hover:text-white underline"
                    >
                      Clear / New Job
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Job Title *</label>
                      {jTitle.trim() && (
                        <button
                          type="button"
                          onClick={() => handleSeedByTitle(false, jTitle)}
                          disabled={aiSeedLoading}
                          className="text-[10px] text-neon-blue font-bold uppercase tracking-wider hover:underline flex items-center gap-1"
                        >
                          {aiSeedLoading ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />} Auto-Fill Details with AI
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Senior Frontend Engineer"
                      value={jTitle}
                      onChange={(e) => setJTitle(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Department *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Engineering, Design, AI"
                      value={jDepartment}
                      onChange={(e) => setJDepartment(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Location</label>
                    <input
                      type="text"
                      placeholder="e.g. Remote, Hybrid, On-site"
                      value={jLocation}
                      onChange={(e) => setJLocation(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Type</label>
                    <select
                      value={jType}
                      onChange={(e) => setJType(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Contract">Contract</option>
                      <option value="Internship">Internship</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Experience Level</label>
                    <input
                      type="text"
                      placeholder="e.g. Senior (4+ yrs)"
                      value={jExperience}
                      onChange={(e) => setJExperience(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Salary Range (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. $80,000 - $110,000 / yr"
                      value={jSalary}
                      onChange={(e) => setJSalary(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Status</label>
                    <select
                      value={jStatus}
                      onChange={(e) => setJStatus(e.target.value as 'open' | 'closed')}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 font-bold uppercase"
                    >
                      <option value="open">Open (Publicly Accepting Applications)</option>
                      <option value="closed">Closed (Archived)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Role Overview *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Brief description of the position and team mission..."
                    value={jOverview}
                    onChange={(e) => setJOverview(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Responsibilities (1 per line)</label>
                    <textarea
                      rows={4}
                      placeholder="Architect React features&#10;Design REST APIs&#10;Lead sprint planning"
                      value={jResponsibilities}
                      onChange={(e) => setJResponsibilities(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 resize-none font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-2">Requirements (1 per line)</label>
                    <textarea
                      rows={4}
                      placeholder="3+ years TypeScript experience&#10;Strong understanding of CSS/Tailwind&#10;B.S. in Computer Science"
                      value={jRequirements}
                      onChange={(e) => setJRequirements(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-3.5 text-white text-sm outline-none focus:border-neon-blue/50 resize-none font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="pt-4 flex gap-4">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-4 bg-neon-blue text-bg-base font-bold uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-xl shadow-neon-blue/20 flex items-center justify-center gap-2"
                  >
                    {loading ? <Loader2 className="animate-spin" size={18} /> : <><Briefcase size={18} /> {editingId ? 'Update Job Posting' : 'Publish Job Posting'}</>}
                  </button>
                </div>
              </form>

              {/* Sidebar with Seed & Job List Summary */}
              <div className="space-y-6">
                <div className="bg-bg-surface p-6 rounded-[32px] border border-white/10 space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="text-neon-blue" size={18} />
                    <h4 className="text-sm font-bold uppercase tracking-widest text-white">Seed Job by Title (AI)</h4>
                  </div>
                  <p className="text-xs text-text-muted leading-relaxed">
                    Type any job position title below to automatically generate and seed a complete job posting with overview, responsibilities, and salary details.
                  </p>

                  <div className="space-y-3">
                    <input
                      type="text"
                      placeholder="e.g. Senior AI Engineer..."
                      value={aiSeedTitle}
                      onChange={(e) => setAiSeedTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSeedByTitle(true);
                        }
                      }}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-neon-blue transition-all"
                    />

                    {/* QUICK TITLE CHIPS */}
                    <div className="flex flex-wrap gap-1.5">
                      {['AI Engineer', 'Full Stack Dev', 'Cloud Architect', 'UI/UX Designer'].map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => {
                            setAiSeedTitle(sug);
                            handleSeedByTitle(true, sug);
                          }}
                          className="px-2 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] text-text-muted hover:border-neon-blue hover:text-neon-blue transition-all"
                        >
                          + {sug}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSeedByTitle(true)}
                        disabled={aiSeedLoading || !aiSeedTitle.trim()}
                        className="py-2.5 px-3 bg-neon-blue text-bg-base rounded-xl text-[11px] font-bold uppercase tracking-wider hover:bg-white transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-neon-blue/20 disabled:opacity-50"
                      >
                        {aiSeedLoading ? <Loader2 className="animate-spin" size={14} /> : <><Sparkles size={14} /> Seed Directly</>}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSeedByTitle(false)}
                        disabled={aiSeedLoading || !aiSeedTitle.trim()}
                        className="py-2.5 px-3 bg-white/5 border border-white/10 text-white rounded-xl text-[11px] font-bold uppercase tracking-wider hover:border-neon-blue hover:text-neon-blue transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        Auto-Fill Form
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/5">
                    <button
                      type="button"
                      onClick={handleSeedCareers}
                      disabled={seedLoading}
                      className="w-full py-2.5 px-3 bg-white/5 border border-white/10 text-text-muted rounded-xl text-[10px] font-bold uppercase tracking-widest hover:border-white/20 hover:text-white transition-all flex items-center justify-center gap-2"
                    >
                      {seedLoading ? <Loader2 className="animate-spin" size={12} /> : <><Database size={12} /> Seed 4 Sample Positions</>}
                    </button>
                  </div>
                </div>

                {/* Existing Jobs List */}
                <div className="bg-bg-surface p-6 rounded-[32px] border border-white/10 space-y-4">
                  <h4 className="text-sm font-bold uppercase tracking-widest text-white">Active Positions ({jobs.length})</h4>
                  {jobs.length === 0 ? (
                    <p className="text-xs text-text-muted italic">No job postings available. Use form to create or click Seed.</p>
                  ) : (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                      {jobs.map((job) => {
                        const appCount = applications.filter(a => a.jobId === job.id).length;
                        return (
                          <div
                            key={job.id}
                            className={`p-4 rounded-2xl border transition-all ${
                              editingId === job.id ? 'bg-neon-blue/10 border-neon-blue' : 'bg-black/30 border-white/5 hover:border-white/10'
                            }`}
                          >
                            <div className="flex justify-between items-start gap-2 mb-2">
                              <div>
                                <h5 className="font-bold text-sm text-white line-clamp-1">{job.title}</h5>
                                <p className="text-[10px] text-text-muted">{job.department} • {job.location}</p>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                job.status === 'open' ? 'bg-green-500/10 text-green-400' : 'bg-white/10 text-text-muted'
                              }`}>
                                {job.status}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] text-text-muted pt-2 border-t border-white/5">
                              <span>{appCount} Application{appCount === 1 ? '' : 's'}</span>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleEditJob(job)}
                                  className="text-neon-blue hover:underline font-bold uppercase"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => job.id && handleDeleteRequest([job.id], 'jobs')}
                                  className="text-red-400 hover:underline font-bold uppercase"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SUBTAB 2: RECEIVED JOB APPLICATIONS & AI ATS SCANNER SUITE */}
          {careerSubTab === 'applications' && (
            <div className="space-y-8">
              {/* ATS LEADERBOARD TOOLBAR & CONTROLS */}
              <div className="bg-bg-surface p-6 rounded-[32px] border border-white/10 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  {/* POSITION FILTER */}
                  <div className="flex items-center gap-2">
                    <Filter size={14} className="text-neon-blue" />
                    <span className="text-xs font-bold uppercase tracking-wider text-text-muted">Position:</span>
                    <select
                      value={atsFilterJob}
                      onChange={(e) => setAtsFilterJob(e.target.value)}
                      className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-neon-blue transition-all"
                    >
                      <option value="all">All Openings ({applications.length})</option>
                      {jobs.map(j => (
                        <option key={j.id} value={j.id}>{j.title}</option>
                      ))}
                    </select>
                  </div>

                  {/* SORT BY */}
                  <div className="flex items-center gap-2">
                    <ArrowUpDown size={14} className="text-neon-blue" />
                    <span className="text-xs font-bold uppercase tracking-wider text-text-muted">Rank By:</span>
                    <select
                      value={atsSortBy}
                      onChange={(e) => setAtsSortBy(e.target.value as 'atsScore' | 'date' | 'status')}
                      className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-neon-blue transition-all"
                    >
                      <option value="atsScore">⚡ ATS Match Score (High → Low)</option>
                      <option value="date">Submission Date (Newest First)</option>
                      <option value="status">Application Status</option>
                    </select>
                  </div>
                </div>

                {/* BATCH SCAN BUTTON */}
                <button
                  onClick={handleBatchScanATS}
                  disabled={atsScanLoading || applications.length === 0}
                  className="px-6 py-3 bg-neon-blue text-bg-base font-bold text-xs uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-lg shadow-neon-blue/20 flex items-center justify-center gap-2"
                >
                  {atsScanLoading ? (
                    <><Loader2 className="animate-spin" size={16} /> Evaluating CVs with AI...</>
                  ) : (
                    <><Sparkles size={16} /> Auto-Rank All CVs with AI ATS</>
                  )}
                </button>
              </div>

              {/* CANDIDATE APPLICATIONS LIST / LEADERBOARD */}
              {applications.length === 0 ? (
                <div className="py-24 text-center bg-bg-surface rounded-[32px] border border-white/5 border-dashed">
                  <FileText size={48} className="text-text-muted/30 mx-auto mb-4" />
                  <h3 className="text-xl font-bold mb-2">No Applications Received Yet</h3>
                  <p className="text-text-muted text-sm max-w-md mx-auto">
                    When public candidates apply on the Careers page with their PDF CVs, their submissions will be archived and auto-scanned here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {applications
                    .filter(app => atsFilterJob === 'all' || app.jobId === atsFilterJob)
                    .sort((a, b) => {
                      if (atsSortBy === 'atsScore') return (b.atsScore ?? -1) - (a.atsScore ?? -1);
                      if (atsSortBy === 'status') return a.status.localeCompare(b.status);
                      return new Date(b.submittedAt as string || 0).getTime() - new Date(a.submittedAt as string || 0).getTime();
                    })
                    .map((app, index) => {
                      const isTopRanked = atsSortBy === 'atsScore' && index === 0 && (app.atsScore ?? 0) >= 80;
                      return (
                        <motion.div
                          key={app.id}
                          layout
                          onClick={() => setSelectedApp(app)}
                          className={`bg-bg-surface p-6 rounded-[32px] border transition-all cursor-pointer shadow-xl relative group ${
                            isTopRanked 
                              ? 'border-neon-blue/80 bg-gradient-to-b from-neon-blue/10 to-bg-surface shadow-2xl shadow-neon-blue/10' 
                              : 'border-white/10 hover:border-neon-blue/40'
                          }`}
                        >
                          {/* TOP RANK BADGE FOR #1 CANDIDATE */}
                          {isTopRanked && (
                            <div className="absolute -top-3 left-6 px-3 py-0.5 bg-neon-blue text-bg-base text-[9px] font-extrabold uppercase tracking-widest rounded-full flex items-center gap-1 shadow-lg">
                              <Star size={10} className="fill-bg-base" /> Top Candidate #1
                            </div>
                          )}

                          <div className="flex justify-between items-start gap-2 mb-3 pt-1">
                            {/* ATS SCORE BADGE */}
                            {app.atsScore !== undefined ? (
                              <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                                app.atsScore >= 85 ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                                app.atsScore >= 70 ? 'bg-neon-blue/20 text-neon-blue border border-neon-blue/30' :
                                app.atsScore >= 50 ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                                'bg-red-500/20 text-red-400 border border-red-500/30'
                              }`}>
                                <Sparkles size={12} /> {app.atsScore}% ATS • {app.matchRating || 'Match'}
                              </div>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleScanSingleATS(app);
                                }}
                                disabled={scanningAppId === app.id}
                                className="px-3 py-1 bg-white/5 border border-white/10 hover:border-neon-blue hover:text-neon-blue text-text-muted rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all"
                              >
                                {scanningAppId === app.id ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                                Scan ATS Score
                              </button>
                            )}

                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                app.status === 'new' ? 'bg-neon-blue/10 text-neon-blue' :
                                app.status === 'shortlisted' ? 'bg-green-500/10 text-green-400' :
                                app.status === 'reviewed' ? 'bg-yellow-500/10 text-yellow-400' : 'bg-red-500/10 text-red-400'
                              }`}>
                                {app.status}
                              </span>

                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (app.id) handleDeleteRequest([app.id], 'applications');
                                }}
                                className="p-1.5 text-text-muted hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          <h4 className="text-lg font-bold text-white mb-1">{app.fullName}</h4>
                          <p className="text-neon-blue text-xs font-bold mb-3 font-space-grotesk">{app.jobTitle}</p>

                          {/* ATS SCORE BAR */}
                          {app.atsScore !== undefined && (
                            <div className="mb-4">
                              <div className="h-1.5 w-full bg-black/50 rounded-full overflow-hidden border border-white/5">
                                <div 
                                  className={`h-full transition-all duration-500 ${
                                    app.atsScore >= 85 ? 'bg-gradient-to-r from-neon-blue to-green-400' :
                                    app.atsScore >= 70 ? 'bg-neon-blue' :
                                    app.atsScore >= 50 ? 'bg-yellow-400' : 'bg-red-400'
                                  }`}
                                  style={{ width: `${app.atsScore}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="space-y-1.5 text-xs text-text-muted font-mono mb-4">
                            <p className="flex items-center gap-1.5"><Mail size={12} /> {app.email}</p>
                            <p className="flex items-center gap-1.5"><Phone size={12} /> {app.phone}</p>
                          </div>

                          {/* ATS MATCHED SKILLS CHIPS PREVIEW */}
                          {app.atsAnalysis?.matchedSkills && app.atsAnalysis.matchedSkills.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-4">
                              {app.atsAnalysis.matchedSkills.slice(0, 3).map((sk, idx) => (
                                <span key={idx} className="px-2 py-0.5 bg-white/5 border border-white/10 rounded text-[9px] text-text-muted line-clamp-1">
                                  ✓ {sk}
                                </span>
                              ))}
                              {app.atsAnalysis.matchedSkills.length > 3 && (
                                <span className="text-[9px] text-neon-blue font-mono self-center">
                                  +{app.atsAnalysis.matchedSkills.length - 3} more
                                </span>
                              )}
                            </div>
                          )}

                          <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                            <span className="text-[10px] text-text-muted flex items-center gap-1">
                              <FileText size={12} className="text-neon-blue" /> PDF CV Attached
                            </span>
                            <span className="text-[10px] font-bold text-neon-blue uppercase tracking-widest group-hover:underline flex items-center gap-1">
                              Review Application <Eye size={12} />
                            </span>
                          </div>
                        </motion.div>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* APPLICATION DETAIL & PDF CV VIEWER MODAL */}
      <AnimatePresence>
        {selectedApp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 bg-bg-base/80 backdrop-blur-md overflow-y-auto"
            onClick={() => setSelectedApp(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-bg-surface border border-white/10 rounded-[32px] max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl relative p-6 md:p-10 my-auto"
            >
              <button
                onClick={() => setSelectedApp(null)}
                className="absolute top-6 right-6 p-2 bg-white/5 border border-white/10 rounded-full text-text-muted hover:text-white transition-all"
              >
                <X size={18} />
              </button>

              <div className="pr-12 mb-6">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-neon-blue">Candidate dossier</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    selectedApp.status === 'new' ? 'bg-neon-blue/20 text-neon-blue' :
                    selectedApp.status === 'shortlisted' ? 'bg-green-500/20 text-green-400' :
                    selectedApp.status === 'reviewed' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400'
                  }`}>
                    {selectedApp.status}
                  </span>
                </div>
                <h2 className="text-3xl font-bold font-space-grotesk">{selectedApp.fullName}</h2>
                <p className="text-text-muted text-sm mt-1">Applied for: <span className="text-white font-bold">{selectedApp.jobTitle}</span></p>
              </div>

              {/* Status Action Buttons */}
              <div className="flex flex-wrap gap-2 p-3 bg-black/40 border border-white/10 rounded-2xl mb-8">
                <span className="text-xs text-text-muted font-bold uppercase tracking-wider self-center mr-2">Set Status:</span>
                {(['new', 'reviewed', 'shortlisted', 'rejected'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => selectedApp.id && handleUpdateAppStatus(selectedApp.id, st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                      selectedApp.status === st 
                        ? 'bg-neon-blue text-bg-base' 
                        : 'bg-white/5 text-text-muted hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Candidate Contact Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 bg-black/30 p-5 rounded-2xl border border-white/5 text-xs">
                <div>
                  <span className="text-text-muted font-bold block mb-1">Email:</span>
                  <a href={`mailto:${selectedApp.email}`} className="text-neon-blue hover:underline">{selectedApp.email}</a>
                </div>
                <div>
                  <span className="text-text-muted font-bold block mb-1">Phone:</span>
                  <a href={`tel:${selectedApp.phone}`} className="text-white">{selectedApp.phone}</a>
                </div>
                <div>
                  <span className="text-text-muted font-bold block mb-1">Portfolio/LinkedIn:</span>
                  {selectedApp.portfolioUrl ? (
                    <a href={selectedApp.portfolioUrl} target="_blank" rel="noreferrer" className="text-neon-blue hover:underline line-clamp-1">
                      {selectedApp.portfolioUrl}
                    </a>
                  ) : (
                    <span className="text-text-muted italic">N/A</span>
                  )}
                </div>
              </div>

              {/* AI ATS EVALUATION BREAKDOWN HUB */}
              <div className="mb-8 bg-black/40 p-6 rounded-3xl border border-white/10 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="text-neon-blue" size={20} />
                    <h4 className="text-sm font-bold uppercase tracking-widest text-white">AI ATS Candidate Analysis</h4>
                  </div>

                  <button
                    onClick={() => handleScanSingleATS(selectedApp)}
                    disabled={scanningAppId === selectedApp.id}
                    className="px-4 py-2 bg-neon-blue/10 border border-neon-blue/30 text-neon-blue hover:bg-neon-blue hover:text-bg-base rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    {scanningAppId === selectedApp.id ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                    Re-Evaluate CV
                  </button>
                </div>

                {selectedApp.atsScore !== undefined ? (
                  <div className="space-y-6">
                    {/* SCORE CARDS */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white/5 p-4 rounded-2xl border border-white/5 text-center">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-1">ATS Match Score</span>
                        <p className={`text-3xl font-extrabold font-space-grotesk ${
                          selectedApp.atsScore >= 85 ? 'text-green-400' :
                          selectedApp.atsScore >= 70 ? 'text-neon-blue' :
                          selectedApp.atsScore >= 50 ? 'text-yellow-400' : 'text-red-400'
                        }`}>
                          {selectedApp.atsScore}%
                        </p>
                      </div>

                      <div className="bg-white/5 p-4 rounded-2xl border border-white/5 text-center">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-1">Match Rating</span>
                        <p className="text-lg font-bold text-white mt-1">
                          {selectedApp.matchRating || 'Strong Match'}
                        </p>
                      </div>

                      <div className="bg-white/5 p-4 rounded-2xl border border-white/5 text-center">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-1">Recommendation</span>
                        <span className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-bold uppercase ${
                          selectedApp.atsAnalysis?.recommendation === 'Shortlist for Interview' ? 'bg-green-500/20 text-green-400' :
                          selectedApp.atsAnalysis?.recommendation === 'Hold for Review' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          {selectedApp.atsAnalysis?.recommendation || 'Shortlist'}
                        </span>
                      </div>
                    </div>

                    {/* EXECUTIVE AI SUMMARY */}
                    {selectedApp.atsAnalysis?.summary && (
                      <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted block mb-1">AI Executive Summary</span>
                        <p className="text-xs text-text-muted leading-relaxed">
                          {selectedApp.atsAnalysis.summary}
                        </p>
                      </div>
                    )}

                    {/* SKILLS MATCHED & MISSING */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* MATCHED SKILLS */}
                      <div className="bg-green-500/5 p-4 rounded-2xl border border-green-500/10">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-green-400 block mb-2">Matched Key Skills:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedApp.atsAnalysis?.matchedSkills?.map((sk, idx) => (
                            <span key={idx} className="px-2.5 py-1 bg-green-500/10 border border-green-500/20 text-green-300 rounded-lg text-[10px]">
                              ✓ {sk}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* MISSING SKILLS / GAPS */}
                      <div className="bg-yellow-500/5 p-4 rounded-2xl border border-yellow-500/10">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-yellow-400 block mb-2">Skill Gaps / Missing Keywords:</span>
                        {selectedApp.atsAnalysis?.missingSkills && selectedApp.atsAnalysis.missingSkills.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {selectedApp.atsAnalysis.missingSkills.map((sk, idx) => (
                              <span key={idx} className="px-2.5 py-1 bg-yellow-500/10 border border-yellow-500/20 text-yellow-300 rounded-lg text-[10px]">
                                ⚠ {sk}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-text-muted italic">No major skill gaps identified against job description.</p>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-6 text-center">
                    <p className="text-xs text-text-muted mb-4">This candidate application has not been evaluated by the AI ATS Scanner yet.</p>
                    <button
                      onClick={() => handleScanSingleATS(selectedApp)}
                      disabled={scanningAppId === selectedApp.id}
                      className="px-6 py-3 bg-neon-blue text-bg-base font-bold text-xs uppercase tracking-widest rounded-2xl hover:bg-white transition-all shadow-lg flex items-center justify-center gap-2 mx-auto"
                    >
                      {scanningAppId === selectedApp.id ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                      Run Instant AI ATS Scan
                    </button>
                  </div>
                )}
              </div>

              {selectedApp.coverLetter && (
                <div className="mb-8 bg-black/30 p-5 rounded-2xl border border-white/5">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-text-muted mb-2">Cover Note / Pitch</h4>
                  <p className="text-sm text-text-muted leading-relaxed whitespace-pre-wrap">{selectedApp.coverLetter}</p>
                </div>
              )}

              {/* PDF CV PREVIEW & DOWNLOAD */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold uppercase tracking-widest text-white flex items-center gap-2">
                    <FileText size={16} className="text-neon-blue" /> Attached Resume / CV ({selectedApp.resumeFileName})
                  </h4>

                  <a
                    href={selectedApp.resumeDataUrl}
                    download={selectedApp.resumeFileName || 'Resume.pdf'}
                    className="px-4 py-2 bg-neon-blue text-bg-base font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-white transition-all flex items-center gap-2 shadow-lg shadow-neon-blue/20"
                  >
                    <Download size={14} /> Download PDF
                  </a>
                </div>

                {/* Inline PDF Preview */}
                <div className="bg-black/60 rounded-2xl overflow-hidden border border-white/10 p-2">
                  <iframe
                    src={selectedApp.resumeDataUrl}
                    title="Candidate PDF Resume"
                    className="w-full h-[450px] rounded-xl border-none"
                  />
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-white/5 flex justify-between items-center">
                <button
                  onClick={() => {
                    if (selectedApp.id) handleDeleteRequest([selectedApp.id], 'applications');
                  }}
                  className="px-4 py-2 bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-bold uppercase rounded-xl hover:bg-red-500/20 transition-all flex items-center gap-1.5"
                >
                  <Trash2 size={14} /> Delete Application
                </button>

                <button
                  onClick={() => setSelectedApp(null)}
                  className="px-6 py-2.5 bg-white/10 text-white font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-white/20 transition-all"
                >
                  Close Modal
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-20">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
          <div>
            <h2 className="text-3xl font-bold">Neural Archive Management</h2>
            <p className="text-text-muted text-sm mt-1">Status: Node Active | Protocol: {activeTab.toUpperCase()}</p>
          </div>
          <div className="flex items-center gap-4">
            {selectedItems.length > 0 && <button onClick={() => handleDeleteRequest()} disabled={deleteLoading} className="flex items-center gap-2 px-6 py-3 bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl text-xs font-bold uppercase"><Trash2 size={14} /> Liquidate {selectedItems.length}</button>}
            <button onClick={toggleSelectAll} className="flex items-center gap-2 px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase text-text-muted hover:text-white transition-all">
              {selectedItems.length === (activeTab === 'blogs' ? blogs.length : projects.length) && (activeTab === 'blogs' ? blogs.length : projects.length) > 0 ? "Deselect All" : "Select All"}
            </button>
          </div>
        </div>

        {fetchingData ? (
          <div className="py-20 flex flex-col items-center justify-center bg-bg-surface rounded-[32px] border border-white/5 border-dashed">
            <Loader2 className="animate-spin text-neon-blue mb-4" size={32} />
            <p className="text-[10px] uppercase tracking-widest text-text-muted font-bold">Synchronizing Archives...</p>
          </div>
        ) : (activeTab === 'blogs' ? blogs.length : projects.length) === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center bg-bg-surface rounded-[32px] border border-white/5 border-dashed text-text-muted">
            <Search size={40} className="mb-4 opacity-10" />
            <p className="text-sm font-medium">No active assets found in this node.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(activeTab === 'blogs' ? blogs : projects).map((item) => (
              <motion.div 
                key={item.id}
                layout
                className={`relative group p-6 rounded-[32px] border transition-all cursor-pointer ${selectedItems.includes(item.id as string) ? 'bg-neon-blue/10 border-neon-blue/30' : 'bg-bg-surface border-white/5 hover:border-white/10'}`}
                onClick={() => toggleSelectItem(item.id as string)}
              >
                <div className="flex justify-between items-start mb-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${selectedItems.includes(item.id as string) ? 'bg-neon-blue text-bg-base' : 'bg-white/5 text-text-muted'}`}>
                    {selectedItems.includes(item.id as string) ? <CheckSquare size={20} /> : <Square size={20} />}
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleEdit(item); }} 
                      className="p-2 bg-neon-blue/10 text-neon-blue rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Type size={14} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); if (item.id) handleDeleteRequest([item.id]); }} 
                      className="p-2 bg-red-500/10 text-red-500 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <h4 className="font-bold text-lg mb-2 line-clamp-2">{item.title}</h4>
                <p className="text-neon-blue text-xs italic mb-4">/{'slug' in item ? item.slug : item.client}</p>
                <div className="flex items-center gap-2 text-[9px] text-text-muted font-mono uppercase">
                  {activeTab === 'blogs' ? `Status: ${(item as BlogType).status}` : `Category: ${(item as ProjectType).category}`}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
