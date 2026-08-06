import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';

export interface JobPosting {
  id?: string;
  title: string;
  department: string;
  location: string;
  type: string; // e.g. Full-time, Part-time, Contract, Remote
  experience: string; // e.g. Entry-level, Mid-level, Senior (5+ yrs)
  salary?: string;
  overview: string;
  responsibilities: string[];
  requirements: string[];
  status: 'open' | 'closed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobApplication {
  id?: string;
  jobId: string;
  jobTitle: string;
  fullName: string;
  email: string;
  phone: string;
  portfolioUrl?: string;
  coverLetter?: string;
  resumeDataUrl: string; // Base64 PDF Data URL
  resumeFileName: string;
  resumeFileSize: number; // in bytes
  status: 'new' | 'reviewed' | 'shortlisted' | 'rejected';
  submittedAt?: unknown;
}

const JOBS_COLLECTION = 'jobs';
const APPLICATIONS_COLLECTION = 'job_applications';

// ---------------- JOB POSTINGS ----------------

export const getJobs = async (onlyOpen = false): Promise<JobPosting[]> => {
  try {
    let q = query(collection(db, JOBS_COLLECTION));
    if (onlyOpen) {
      q = query(q, where('status', '==', 'open'));
    }
    const snapshot = await getDocs(q);
    const jobs = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as JobPosting[];
    return jobs;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, JOBS_COLLECTION);
    return [];
  }
};

export const getJobById = async (id: string): Promise<JobPosting | null> => {
  try {
    const docRef = doc(db, JOBS_COLLECTION, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { ...snapshot.data(), id: snapshot.id } as JobPosting;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${JOBS_COLLECTION}/${id}`);
    return null;
  }
};

export const createJob = async (jobData: Omit<JobPosting, 'id' | 'createdAt' | 'updatedAt'>) => {
  try {
    const docRef = doc(collection(db, JOBS_COLLECTION));
    await setDoc(docRef, {
      ...jobData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, JOBS_COLLECTION);
  }
};

export const updateJob = async (id: string, jobData: Partial<JobPosting>) => {
  try {
    const docRef = doc(db, JOBS_COLLECTION, id);
    await updateDoc(docRef, {
      ...jobData,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${JOBS_COLLECTION}/${id}`);
  }
};

export const deleteJob = async (id: string) => {
  try {
    const docRef = doc(db, JOBS_COLLECTION, id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${JOBS_COLLECTION}/${id}`);
  }
};

export const batchDeleteJobs = async (ids: string[]) => {
  try {
    const batch = writeBatch(db);
    ids.forEach(id => {
      const docRef = doc(db, JOBS_COLLECTION, id);
      batch.delete(docRef);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, JOBS_COLLECTION);
  }
};

export const batchCreateJobs = async (jobs: Omit<JobPosting, 'id' | 'createdAt' | 'updatedAt'>[]) => {
  try {
    const batch = writeBatch(db);
    jobs.forEach(job => {
      const docRef = doc(collection(db, JOBS_COLLECTION));
      batch.set(docRef, {
        ...job,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, JOBS_COLLECTION);
  }
};

// ---------------- JOB APPLICATIONS ----------------

export const submitJobApplication = async (
  appData: Omit<JobApplication, 'id' | 'status' | 'submittedAt'>
) => {
  try {
    const docRef = doc(collection(db, APPLICATIONS_COLLECTION));
    const newApp: JobApplication = {
      ...appData,
      status: 'new',
      submittedAt: new Date().toISOString()
    };
    await setDoc(docRef, newApp);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, APPLICATIONS_COLLECTION);
  }
};

export const getJobApplications = async (jobId?: string): Promise<JobApplication[]> => {
  try {
    let q = query(collection(db, APPLICATIONS_COLLECTION));
    if (jobId) {
      q = query(q, where('jobId', '==', jobId));
    }
    const snapshot = await getDocs(q);
    const applications = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as JobApplication[];
    return applications;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, APPLICATIONS_COLLECTION);
    return [];
  }
};

export const updateApplicationStatus = async (
  id: string, 
  status: JobApplication['status']
) => {
  try {
    const docRef = doc(db, APPLICATIONS_COLLECTION, id);
    await updateDoc(docRef, { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${APPLICATIONS_COLLECTION}/${id}`);
  }
};

export const deleteJobApplication = async (id: string) => {
  try {
    const docRef = doc(db, APPLICATIONS_COLLECTION, id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${APPLICATIONS_COLLECTION}/${id}`);
  }
};

export const batchDeleteApplications = async (ids: string[]) => {
  try {
    const batch = writeBatch(db);
    ids.forEach(id => {
      const docRef = doc(db, APPLICATIONS_COLLECTION, id);
      batch.delete(docRef);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, APPLICATIONS_COLLECTION);
  }
};

// SAMPLE DEFAULT JOBS SEED DATA
export const SAMPLE_JOBS: Omit<JobPosting, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Senior Full Stack Software Engineer',
    department: 'Engineering',
    location: 'Remote',
    type: 'Full-time',
    experience: 'Senior (4+ years)',
    salary: '$90,000 - $130,000 / year',
    overview: 'We are looking for an exceptional Senior Full Stack Engineer to architect high-performance web applications, cloud infrastructure, and AI-driven client solutions.',
    responsibilities: [
      'Design and deploy resilient full-stack applications using React, TypeScript, and Node.js',
      'Optimize API endpoints and microservices for low latency and high concurrency',
      'Collaborate with product designers and cloud engineers to build intuitive web software',
      'Integrate AI services (Gemini API, LLMs) into modern web application workflows'
    ],
    requirements: [
      '4+ years of professional experience in TypeScript, React, and Node.js',
      'Solid experience with cloud platforms (Firebase, GCP, AWS) and CI/CD pipelines',
      'Deep understanding of database design (SQL/NoSQL) and REST/GraphQL APIs',
      'Strong problem-solving skills and clean architecture design principles'
    ],
    status: 'open'
  },
  {
    title: 'AI & Machine Learning Solutions Specialist',
    department: 'AI & Innovations',
    location: 'Remote / Hybrid',
    type: 'Full-time',
    experience: 'Mid-Senior (3+ years)',
    salary: '$100,000 - $140,000 / year',
    overview: 'Join our vanguard AI team building custom agentic workflows, LLM orchestration layers, and custom automated tools for enterprise clients.',
    responsibilities: [
      'Develop specialized AI agents using Gemini models, LangChain, and vector indices',
      'Implement prompt engineering, function calling, and multi-turn agent integrations',
      'Build API middleware and custom AI tools for web and mobile interfaces',
      'Conduct performance benchmarking and security reviews for AI endpoints'
    ],
    requirements: [
      '3+ years of experience integrating AI APIs, LLMs, or machine learning pipelines',
      'Proficiency in Python or TypeScript with backend framework experience',
      'Familiarity with embeddings, semantic search, and prompt optimization',
      'Bachelor’s or Master’s in Computer Science, Data Science, or related field'
    ],
    status: 'open'
  },
  {
    title: 'UI/UX & Product Visual Designer',
    department: 'Design',
    location: 'Remote',
    type: 'Full-time',
    experience: 'Mid-Level (2+ years)',
    salary: '$70,000 - $95,000 / year',
    overview: 'Craft ultra-sleek, futuristic UI/UX layouts for enterprise software, web portals, and visual brand assets that define tomorrow’s design trends.',
    responsibilities: [
      'Create high-fidelity wireframes, interactive prototypes, and design systems in Figma',
      'Collaborate closely with frontend developers to ensure pixel-perfect CSS execution',
      'Conduct user research and usability testing to streamline user journeys',
      'Design brand assets, icons, and vector graphics for digital marketing campaigns'
    ],
    requirements: [
      '2+ years of experience designing web and mobile user interfaces',
      'Exceptional portfolio showcasing typography, layout math, and dark/light UI concepts',
      'Mastery of Figma, Adobe Creative Cloud, and responsive design systems',
      'Familiarity with Tailwind CSS and modern web layout constraints'
    ],
    status: 'open'
  }
];
