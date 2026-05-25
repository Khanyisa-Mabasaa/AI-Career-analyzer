import "dotenv/config";
import express from "express";
import multer from "multer";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import mammoth from "mammoth";
import pdfParse from "pdf-parse";
import OpenAI from "openai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".pdf", ".docx", ".txt"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "application/octet-stream"
]);

app.use(express.static(path.join(__dirname, "public")));

const storage = multer.diskStorage({
  destination: path.join(__dirname, "uploads"),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE, files: 2 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeAllowed = ALLOWED_MIME_TYPES.has(file.mimetype);
    if (!ALLOWED_EXTENSIONS.has(ext) || !mimeAllowed) {
      return cb(new Error("Only PDF, DOCX, and TXT files are allowed."));
    }
    cb(null, true);
  }
});

function normalizeWhitespace(text) {
  return text.replace(/\s+/g, " ").trim();
}

function trimForModel(text, maxChars = 18000) {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n\n[Text trimmed to fit analysis limits.]`;
}

async function extractTextFromFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (ext === ".txt") {
    return normalizeWhitespace(await fs.readFile(file.path, "utf8"));
  }

  if (ext === ".docx") {
    const result = await mammoth.extractRawText({ path: file.path });
    return normalizeWhitespace(result.value || "");
  }

  if (ext === ".pdf") {
    const buffer = await fs.readFile(file.path);
    const result = await pdfParse(buffer);
    return normalizeWhitespace(result.text || "");
  }

  throw new Error("Unsupported file type.");
}

async function cleanupFiles(files = []) {
  await Promise.all(
    files.map((file) =>
      fs.unlink(file.path).catch(() => {
        // Upload cleanup should not hide the real analysis response.
      })
    )
  );
}

function buildRecruiterPrompt({ cvText, coverLetterText, jobDescription }) {
  return `
You are a professional recruiter, ATS expert, and career coach.

Analyze the candidate's CV/resume and cover letter against the job description.
Give practical, detailed, easy-to-understand feedback that a job seeker can apply immediately.

Return only valid JSON that matches the requested schema.

Scoring guidance:
- Use scores from 0 to 100.
- Be honest but constructive.
- The final score should reflect job match, document quality, ATS readiness, relevance, keywords, and professionalism.
- Job match percentage should reflect how closely the candidate appears to fit the role.

CV/Resume:
${trimForModel(cvText)}

Cover Letter:
${trimForModel(coverLetterText)}

Job Description:
${trimForModel(jobDescription, 12000)}
`;
}

const analysisSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    scores: {
      type: "object",
      additionalProperties: false,
      properties: {
        cvStrength: { type: "integer" },
        coverLetterStrength: { type: "integer" },
        jobMatchPercentage: { type: "integer" },
        grammarProfessionalism: { type: "integer" },
        atsFriendliness: { type: "integer" },
        keywordMatch: { type: "integer" },
        finalScore: { type: "integer" }
      },
      required: [
        "cvStrength",
        "coverLetterStrength",
        "jobMatchPercentage",
        "grammarProfessionalism",
        "atsFriendliness",
        "keywordMatch",
        "finalScore"
      ]
    },
    executiveSummary: { type: "string" },
    missingSkills: { type: "array", items: { type: "string" } },
    matchedKeywords: { type: "array", items: { type: "string" } },
    missingKeywords: { type: "array", items: { type: "string" } },
    cvFeedback: { type: "array", items: { type: "string" } },
    coverLetterFeedback: { type: "array", items: { type: "string" } },
    atsFeedback: { type: "array", items: { type: "string" } },
    grammarProfessionalismFeedback: { type: "array", items: { type: "string" } },
    improvementSuggestions: { type: "array", items: { type: "string" } },
    improvedCvSummary: { type: "string" },
    improvedCoverLetter: { type: "string" },
    recruiterFeedback: { type: "string" },
    actionPlan: { type: "array", items: { type: "string" } }
  },
  required: [
    "scores",
    "executiveSummary",
    "missingSkills",
    "matchedKeywords",
    "missingKeywords",
    "cvFeedback",
    "coverLetterFeedback",
    "atsFeedback",
    "grammarProfessionalismFeedback",
    "improvementSuggestions",
    "improvedCvSummary",
    "improvedCoverLetter",
    "recruiterFeedback",
    "actionPlan"
  ]
};

async function analyzeWithOpenAI({ cvText, coverLetterText, jobDescription }) {
  if (!process.env.OPENAI_API_KEY) {
    const error = new Error("OpenAI API key is not configured. Add OPENAI_API_KEY to your .env file.");
    error.statusCode = 500;
    throw error;
  }

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });

  const response = await openai.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-5.2",
    input: [
      {
        role: "system",
        content:
          "You are a senior recruiter, ATS optimization specialist, grammar editor, and career coach. Return accurate JSON only."
      },
      {
        role: "user",
        content: buildRecruiterPrompt({ cvText, coverLetterText, jobDescription })
      }
    ],
    text: {
      format: {
        type: "json_schema",
        name: "career_analysis",
        strict: true,
        schema: analysisSchema
      }
    }
  });

  const jsonText = response.output_text;
  if (!jsonText) {
    throw new Error("The AI response was empty. Please try again.");
  }

  return JSON.parse(jsonText);
}

app.post(
  "/analyze",
  upload.fields([
    { name: "cv", maxCount: 1 },
    { name: "coverLetter", maxCount: 1 }
  ]),
  async (req, res) => {
    const uploadedFiles = [
      ...(req.files?.cv || []),
      ...(req.files?.coverLetter || [])
    ];

    try {
      const cvFile = req.files?.cv?.[0];
      const coverLetterFile = req.files?.coverLetter?.[0];
      const jobDescription = normalizeWhitespace(req.body.jobDescription || "");

      if (!cvFile || !coverLetterFile || !jobDescription) {
        return res.status(400).json({
          error: "Please upload a CV, upload a cover letter, and paste the job description."
        });
      }

      if (jobDescription.length < 80) {
        return res.status(400).json({
          error: "Please paste a fuller job description so the analysis can compare the role accurately."
        });
      }

      const [cvText, coverLetterText] = await Promise.all([
        extractTextFromFile(cvFile),
        extractTextFromFile(coverLetterFile)
      ]);

      if (!cvText || cvText.length < 80) {
        return res.status(400).json({
          error: "The CV text could not be read clearly. Please upload a text-based PDF, DOCX, or TXT file."
        });
      }

      if (!coverLetterText || coverLetterText.length < 40) {
        return res.status(400).json({
          error: "The cover letter text could not be read clearly. Please upload a text-based PDF, DOCX, or TXT file."
        });
      }

      const analysis = await analyzeWithOpenAI({
        cvText,
        coverLetterText,
        jobDescription
      });

      res.json({
        appName: "Khanyi_AI Career Analyzer",
        analyzedAt: new Date().toISOString(),
        analysis
      });
    } catch (error) {
      const status = error.statusCode || (error.message.includes("Only PDF") ? 400 : 500);
      res.status(status).json({
        error:
          status === 500
            ? "Analysis failed. Please check your API key, model access, and file contents, then try again."
            : error.message
      });
    } finally {
      await cleanupFiles(uploadedFiles);
    }
  }
);

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "Each file must be 5MB or smaller." });
  }

  res.status(400).json({ error: error.message || "Upload failed. Please try again." });
});

app.listen(PORT, () => {
  console.log(`Khanyi_AI Career Analyzer is running at http://localhost:${PORT}`);
});
