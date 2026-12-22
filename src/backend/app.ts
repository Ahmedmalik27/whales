import express from "express";
import cors from "cors";
import { GoogleGenAI, Type } from "@google/genai";
import fs from "fs";
import path from "path";

export const app = express();

// Enable CORS for all origins - critical for global functionality
app.use(cors({
  origin: true, // Reflect request origin
  credentials: true
}));

app.use(express.json({ limit: "5mb" }));

const getApiKey = () => {
  return process.env.GEMINI_API_KEY || 
         process.env.GOOGLE_API_KEY || 
         process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
         process.env.WHALE_API_KEY || 
         process.env.WHALES_API_KEY;
};

const getGeminiClient = (apiKey: string) => {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
  });
};

const generateBlogWithGemini = async (apiKey: string, count: number) => {
  const ai = getGeminiClient(apiKey);
  
  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite",
    contents: `Generate ${count} professional blog post objects for an enterprise software solution company called "Whales". 
    The company specializes in digital transformation, high-scale cloud architecture, and AI-driven business intelligence.
    
    CRITICAL: For the "coverImage" field, use high-quality, professional architectural or high-tech imagery from Unsplash. 
    Construct the URL using this pattern: https://images.unsplash.com/[IMAGE_ID]?auto=format&fit=crop&w=1200&q=80
    
    Ensure each post has a compelling title, slug, content (markdown, >300 words), excerpt, tags, SEO meta, and status "published".`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT, // Changed to OBJECT to match the schema wrapper if needed, or stick to ARRAY
        properties: {
          posts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                slug: { type: Type.STRING },
                content: { type: Type.STRING },
                excerpt: { type: Type.STRING },
                status: { type: Type.STRING },
                metaTitle: { type: Type.STRING },
                metaDescription: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                coverImage: { type: Type.STRING }
              },
              required: ["title", "slug", "content", "excerpt", "status", "metaTitle", "metaDescription", "tags", "coverImage"]
            }
          }
        },
        required: ["posts"]
      }
    }
  });

  const text = response.text || "";
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : (parsed.posts || []);
  } catch {
    console.error("Failed to parse Gemini JSON output:", text);
    return [];
  }
};

const chatWithGemini = async (apiKey: string, messages: Array<{ role: string, content?: string, text?: string }>) => {
  const ai = getGeminiClient(apiKey);

  const history = messages.slice(0, -1).map((m) => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: (m.content || m.text || "") as string }],
  }));

  const chat = ai.chats.create({
    model: "gemini-3.1-flash-lite",
    config: {
      systemInstruction: "You are a human representative from Whales Solution. Behavior: Be extremely precise and conversational. Constraint: Keep responses short. Provide elaborate details ONLY when explicitly asked. Style: Talk like a busy, expert professional—not a chatbot. Objective: Help the user and eventually shift the conversation to WhatsApp (+44 7438 373644) for project finalization."
    },
    history
  });

  const lastMessage = messages[messages.length - 1];
  const content = (lastMessage.content || lastMessage.text || "") as string;
  const result = await chat.sendMessage({ message: content });
  return result.text || "";
};

interface ATSCandidateInput {
  fullName?: string;
  email?: string;
  phone?: string;
  portfolioUrl?: string;
  coverLetter?: string;
  resumeFileName?: string;
  resumeDataUrl?: string;
}

interface ATSJobInput {
  title?: string;
  department?: string;
  overview?: string;
  responsibilities?: string[];
  requirements?: string[];
}

const scanATSWithGemini = async (apiKey: string, candidate: ATSCandidateInput, job: ATSJobInput) => {
  const ai = getGeminiClient(apiKey);

  const contents: Array<{ inlineData?: { mimeType: string; data: string }; text?: string } | string> = [];

  if (candidate.resumeDataUrl && typeof candidate.resumeDataUrl === "string") {
    const match = candidate.resumeDataUrl.match(/^data:(.+?);base64,(.+)$/);
    if (match) {
      const mimeType = match[1];
      const base64Data = match[2];
      contents.push({
        inlineData: {
          mimeType,
          data: base64Data
        }
      });
    }
  }

  const promptText = `
You are an expert HR AI ATS (Applicant Tracking System) Scanner for Whales Solution, an enterprise cloud & software solutions agency.
Evaluate this job application and candidate resume against the target Job Posting.

TARGET JOB POSTING:
- Title: ${job.title || "Not specified"}
- Department: ${job.department || "Engineering / Tech"}
- Overview: ${job.overview || "General position"}
- Responsibilities: ${Array.isArray(job.responsibilities) ? job.responsibilities.join("; ") : "Not specified"}
- Requirements: ${Array.isArray(job.requirements) ? job.requirements.join("; ") : "Not specified"}

CANDIDATE DETAILS:
- Full Name: ${candidate.fullName || "Candidate"}
- Email: ${candidate.email || "N/A"}
- Phone: ${candidate.phone || "N/A"}
- Portfolio / LinkedIn: ${candidate.portfolioUrl || "None provided"}
- Cover Note / Pitch: ${candidate.coverLetter || "None provided"}
- Attached CV Filename: ${candidate.resumeFileName || "Resume.pdf"}

INSTRUCTIONS:
1. Thoroughly analyze the attached CV document and candidate details against the Job Requirements.
2. Calculate a precise ATS Match Score from 0 to 100 based on keyword overlap, relevant work experience, skills alignment, and overall fit.
3. Determine Match Rating: "Top Match" (85-100), "Strong Match" (70-84), "Potential Match" (50-69), or "Low Match" (below 50).
4. Provide an executive 2-sentence summary of candidate suitability.
5. Identify matched skills found in CV/profile matching the job requirements.
6. Identify missing or weak required skills/keywords.
7. Provide 2-4 key candidate strengths/highlights.
8. Rate CV Formatting & Structure Score (0 to 100).
9. Recommendation: "Shortlist for Interview", "Hold for Review", or "Reject".
`;

  contents.push(promptText);

  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite",
    contents,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          atsScore: { type: Type.INTEGER },
          matchRating: { type: Type.STRING },
          summary: { type: Type.STRING },
          matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          formattingScore: { type: Type.INTEGER },
          recommendation: { type: Type.STRING }
        },
        required: [
          "atsScore",
          "matchRating",
          "summary",
          "matchedSkills",
          "missingSkills",
          "strengths",
          "formattingScore",
          "recommendation"
        ]
      }
    }
  });

  const text = response.text || "";
  return JSON.parse(text);
};

const generateJobWithGemini = async (apiKey: string, title: string) => {
  const ai = getGeminiClient(apiKey);

  const promptText = `
You are an expert Talent Acquisition Executive for Whales Solution, an enterprise cloud, AI, and digital transformation agency.
Generate a comprehensive, realistic, and highly professional Job Posting based on the position title: "${title}".

INSTRUCTIONS:
1. Title: Refine or keep the title clean ("${title}").
2. Department: Choose the most fitting department (e.g. "Engineering / AI", "Cloud & Infrastructure", "Product & Design", "Solutions & Consulting", "Cybersecurity").
3. Location: Realistic format e.g. "Remote (Global)", "London, UK (Hybrid)", "New York, NY (Remote)".
4. Type: "Full-time", "Contract", or "Part-time".
5. Experience Level: "Junior", "Mid-level", "Senior", or "Lead / Principal".
6. Salary: Realistic competitive compensation range e.g. "$120,000 - $160,000 / yr" or "£85,000 - £110,000 / yr".
7. Overview: 2-3 engaging sentences introducing the role and its technical impact at Whales Solution.
8. Responsibilities: 4-6 specific bullet points detailing key daily expectations.
9. Requirements: 4-6 specific technical and soft skill bullet points required for the position.
`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite",
    contents: promptText,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          department: { type: Type.STRING },
          location: { type: Type.STRING },
          type: { type: Type.STRING },
          experience: { type: Type.STRING },
          salary: { type: Type.STRING },
          overview: { type: Type.STRING },
          responsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
          requirements: { type: Type.ARRAY, items: { type: Type.STRING } },
          status: { type: Type.STRING }
        },
        required: [
          "title",
          "department",
          "location",
          "type",
          "experience",
          "salary",
          "overview",
          "responsibilities",
          "requirements",
          "status"
        ]
      }
    }
  });

  const text = response.text || "";
  const parsed = JSON.parse(text);
  parsed.status = "open";
  return parsed;
};

// Diagnostic endpoint
app.get("/api/ai/config-check", async (req, res) => {
  const apiKey = getApiKey();
  const diagInfo = { hasKey: !!apiKey, timestamp: new Date().toISOString() };

  if (req.query.test === 'true' && apiKey) {
    try {
      const text = await chatWithGemini(apiKey, [{ role: "user", content: "Diagnostic: Respond with 'Whale AI Online'" }]);
      return res.json({ ...diagInfo, testResult: text.trim() });
    } catch (err: unknown) {
      return res.status(500).json({ ...diagInfo, testError: err instanceof Error ? err.message : String(err) });
    }
  }
  res.json(diagInfo);
});

// Health Check
app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    version: "1.0.3", // Version bump
    mode: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString()
  });
});

// Dynamic XML Sitemap for Search Engines
app.get(["/sitemap.xml", "/api/sitemap.xml"], async (req, res) => {
  const primaryPages = [
    { path: "", priority: "1.0", changefreq: "weekly" },
    { path: "projects", priority: "0.8", changefreq: "weekly" },
    { path: "blog", priority: "0.8", changefreq: "daily" },
    { path: "seo", priority: "0.9", changefreq: "monthly" },
    { path: "digital-marketing", priority: "0.9", changefreq: "monthly" },
    { path: "web-development", priority: "0.9", changefreq: "monthly" },
    { path: "graphic-design", priority: "0.9", changefreq: "monthly" },
    { path: "google-ads", priority: "0.9", changefreq: "monthly" },
    { path: "ai-agents", priority: "0.9", changefreq: "monthly" },
    { path: "ebay-api-integration", priority: "0.9", changefreq: "monthly" },
    { path: "case-studies", priority: "0.8", changefreq: "monthly" },
    { path: "careers", priority: "0.6", changefreq: "monthly" }
  ];

  const blogUrls: string[] = [];
  const projectUrls: string[] = [];

  // Configuration values with defaults
  let projectId = "ai-studio-applet-webapp-154f4";
  let databaseId = "ai-studio-a446ed7f-70ac-4b33-acf2-6caf25f3a985";
  let apiKey = "AIzaSyBJirCMmeTQFTJsWo3XOJtVghS1WwAuh6o";

  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
      if (config.projectId) projectId = config.projectId;
      if (config.firestoreDatabaseId) databaseId = config.firestoreDatabaseId;
      if (config.apiKey) apiKey = config.apiKey;
    }
  } catch (err) {
    console.error("Error loading sitemap firebase config:", err);
  }

  // 1. Fetch Blogs using StructuredQuery (to bypass security rules list limitation)
  try {
    const blogUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:runQuery?key=${apiKey}`;
    const blogQueryBody = {
      structuredQuery: {
        from: [{ collectionId: "blogs" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "status" },
            op: "EQUAL",
            value: { stringValue: "published" }
          }
        }
      }
    };

    console.log(`[Sitemap] Executing structured query for published blogs...`);
    const response = await fetch(blogUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(blogQueryBody)
    });

    if (response.ok) {
      const results = await response.json();
      if (Array.isArray(results)) {
        for (const resItem of results) {
          const doc = resItem.document;
          if (doc && doc.fields) {
            const slug = doc.fields.slug?.stringValue || "";
            if (slug) {
              blogUrls.push(slug);
            }
          }
        }
        console.log(`[Sitemap] Successfully extracted ${blogUrls.length} published blog slugs.`);
      }
    } else {
      const errText = await response.text();
      console.warn(`[Sitemap] Blogs structured query returned status ${response.status}:`, errText);
    }
  } catch (error) {
    console.error("[Sitemap] Error fetching blogs via structured query:", error);
  }

  // Fallback for blogs (standard GET list)
  if (blogUrls.length === 0) {
    try {
      console.log(`[Sitemap] Trying standard blogs collection GET fallback...`);
      const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/blogs?key=${apiKey}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        if (data && Array.isArray(data.documents)) {
          for (const doc of data.documents) {
            const fields = doc.fields || {};
            const status = fields.status?.stringValue || "";
            const slug = fields.slug?.stringValue || "";
            if (status === "published" && slug) {
              blogUrls.push(slug);
            }
          }
        }
      }
    } catch (fallbackError) {
      console.error("[Sitemap] Blogs fallback GET failed:", fallbackError);
    }
  }

  // 2. Fetch Projects from Firestore
  try {
    console.log(`[Sitemap] Fetching projects from Firestore...`);
    const projectsUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/projects?key=${apiKey}`;
    const response = await fetch(projectsUrl);
    if (response.ok) {
      const data = await response.json();
      if (data && Array.isArray(data.documents)) {
        for (const doc of data.documents) {
          const docName = doc.name || "";
          const id = docName.split("/").pop() || "";
          if (id) {
            projectUrls.push(id);
          }
        }
        console.log(`[Sitemap] Successfully extracted ${projectUrls.length} projects from Firestore.`);
      }
    } else {
      const errText = await response.text();
      console.warn(`[Sitemap] Projects fetch returned status ${response.status}:`, errText);
    }
  } catch (error) {
    console.error("[Sitemap] Error fetching projects:", error);
  }

  // Combine Firestore projects with default/mock projects to ensure the sitemap is rich and complete
  const mockProjectSlugs = [
    "ichiban-group",
    "airware-solutions",
    "airware-cloud-utility",
    "sundhed-himalayan-salt",
    "global-choice-products",
    "the-north-49-strategic",
    "royal-driven-london",
    "pkbazaar-marketplace"
  ];

  const uniqueProjectUrls = new Set<string>(mockProjectSlugs);
  for (const url of projectUrls) {
    uniqueProjectUrls.add(url);
  }

  const today = new Date().toISOString().split('T')[0];
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  // Add primary & service pages
  for (const page of primaryPages) {
    xml += `  <url>\n`;
    xml += `    <loc>https://www.whalessolution.com/${page.path}</loc>\n`;
    xml += `    <lastmod>${today}</lastmod>\n`;
    xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
    xml += `    <priority>${page.priority}</priority>\n`;
    xml += `  </url>\n`;
  }

  // Add dynamic blog pages
  for (const slug of blogUrls) {
    xml += `  <url>\n`;
    xml += `    <loc>https://www.whalessolution.com/blog/${slug}</loc>\n`;
    xml += `    <lastmod>${today}</lastmod>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.8</priority>\n`;
    xml += `  </url>\n`;
  }

  // Add projects (anchored links so search engines catalog project sections)
  for (const projId of uniqueProjectUrls) {
    xml += `  <url>\n`;
    xml += `    <loc>https://www.whalessolution.com/projects#${projId}</loc>\n`;
    xml += `    <lastmod>${today}</lastmod>\n`;
    xml += `    <changefreq>monthly</changefreq>\n`;
    xml += `    <priority>0.7</priority>\n`;
    xml += `  </url>\n`;
  }

  xml += '</urlset>';

  res.header('Content-Type', 'application/xml');
  res.send(xml);
});

// API Routes
app.post("/api/contact", async (req, res) => {
  try {
    const data = req.body;
    if (!data || !data.Email) {
      return res.status(400).json({ success: "false", message: "Invalid payload" });
    }

    console.log(`[Contact Proxy] Submitting to Web3Forms with key: ${process.env.WEB3FORMS_ACCESS_KEY ? 'User Key Detected' : 'Using Fallback'}`);

    const response = await fetch(`https://api.web3forms.com/submit`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        access_key: process.env.WEB3FORMS_ACCESS_KEY || "b2971b41-c5b6-4480-b327-1c765d944659",
        ...data,
        from_name: "Whales Solution Contact Form",
        subject: `New Inquiry from ${data.Name || 'Client'}`
      })
    });

    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const result = await response.json();
      if (!response.ok) {
        console.error("[Contact Proxy] Web3Forms Error:", result);
        return res.status(response.status).json({
          success: "false",
          message: result.message || "Priority transmission failed at provider",
          details: result
        });
      }
      return res.status(200).json(result);
    } else {
      const text = await response.text();
      console.warn("[Contact Proxy] Non-JSON response from provider:", text.substring(0, 200));
      return res.status(response.status).json({ 
        success: "false", 
        message: response.status === 403 ? "Forbidden: Please check domain authorization in Web3Forms" : "Provider returned non-JSON response",
        status: response.status
      });
    }
  } catch (error: unknown) {
    console.error("[Contact Proxy] Error:", error);
    res.status(500).json({ success: "false", message: "Network transmission error" });
  }
});

app.post("/api/ai/generate-job", async (req, res) => {
  const { title } = req.body;
  const apiKey = getApiKey();

  try {
    if (!apiKey) {
      return res.status(500).json({ error: "No AI API keys configured." });
    }
    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "Job title is required." });
    }
    const jobData = await generateJobWithGemini(apiKey, title.trim());
    return res.json(jobData);
  } catch (error: unknown) {
    console.error("Job Generation Proxy Error:", error);
    const err = error as { status?: number; code?: number; message?: string; details?: unknown };
    const errorMessage = err.message || "Failed to generate job posting";
    const status = (err.status === 429 || err.code === 429 || errorMessage.includes("429")) ? 429 : 
                   (err.status === 503 || err.code === 503 || errorMessage.toLowerCase().includes("overloaded") || errorMessage.toLowerCase().includes("unavailable")) ? 503 : 500;

    res.status(status).json({ 
      error: errorMessage, 
      code: status,
      advice: status === 429 ? "AI Quota exhausted." : "",
      details: status === 503 ? "Model is currently overloaded or experiencing high demand. Please retry in a few seconds." : "Operation failed"
    });
  }
});

app.post("/api/ai/generate-blog", async (req, res) => {
  const { count = 5 } = req.body;
  const apiKey = getApiKey();

  try {
    if (!apiKey) {
      return res.status(500).json({ error: "No AI API keys configured." });
    }
    const posts = await generateBlogWithGemini(apiKey, count);
    return res.json(posts);
  } catch (error: unknown) {
    console.error("Blog Generation Proxy Error:", error);
    const err = error as { status?: number; code?: number; message?: string; details?: unknown };
    const errorMessage = err.message || "Failed to generate blog content";
    const status = (err.status === 429 || err.code === 429 || errorMessage.includes("429")) ? 429 : 
                   (err.status === 503 || err.code === 503 || errorMessage.toLowerCase().includes("overloaded") || errorMessage.toLowerCase().includes("unavailable")) ? 503 : 500;

    res.status(status).json({ 
      error: errorMessage, 
      code: status,
      advice: status === 429 ? "AI Quota exhausted. You can upgrade to a higher tier in the Settings > Secrets panel (Paid Model Flow)." : "",
      details: status === 503 ? "Model is currently overloaded or experiencing high demand. Please retry in a few seconds." : "Operation failed"
    });
  }
});

app.post("/api/ai/scan-ats", async (req, res) => {
  const { candidate, job } = req.body;
  const apiKey = getApiKey();

  try {
    if (!apiKey) {
      return res.status(500).json({ error: "No AI API keys configured." });
    }
    if (!candidate) {
      return res.status(400).json({ error: "Candidate details are required." });
    }
    const result = await scanATSWithGemini(apiKey, candidate, job || {});
    return res.json(result);
  } catch (error: unknown) {
    console.error("ATS AI Scan Error:", error);
    const err = error as { status?: number; code?: number; message?: string; details?: unknown };
    const errorMessage = err.message || "Failed to scan CV with ATS";
    const status = (err.status === 429 || err.code === 429 || errorMessage.includes("429")) ? 429 : 
                   (err.status === 503 || err.code === 503 || errorMessage.toLowerCase().includes("overloaded") || errorMessage.toLowerCase().includes("unavailable")) ? 503 : 500;

    res.status(status).json({ 
      error: errorMessage, 
      code: status,
      advice: status === 429 ? "AI Quota exhausted." : "",
      details: status === 503 ? "Model is currently overloaded." : "Operation failed"
    });
  }
});

app.post("/api/ai/chat", async (req, res) => {
  const { messages } = req.body;
  const apiKey = getApiKey();

  try {
    if (!apiKey) {
      return res.status(500).json({ error: "No AI API keys configured." });
    }
    const text = await chatWithGemini(apiKey, messages);
    return res.json({ text });
  } catch (error: unknown) {
    console.error("Whale AI Proxy Error:", error);
    const err = error as { status?: number; code?: number; message?: string; details?: unknown };
    const errorMessage = err.message || "Failed to get AI response";
    const status = (err.status === 429 || err.code === 429 || errorMessage.includes("429")) ? 429 : 
                   (err.status === 503 || err.code === 503 || errorMessage.toLowerCase().includes("overloaded") || errorMessage.toLowerCase().includes("unavailable")) ? 503 : 500;

    res.status(status).json({ 
      error: errorMessage, 
      code: status,
      advice: status === 429 ? "AI Quota exhausted. You can upgrade to a higher tier in the Settings > Secrets panel (Paid Model Flow)." : "",
      details: status === 503 ? "Model is currently overloaded or experiencing high demand. Please retry in a few seconds." : "Operation failed"
    });
  }
});

export default app;
