# Khanyi_AI Career Analyzer

A complete AI CV and cover letter analyzer web app built with HTML, CSS, JavaScript, Node.js, Express, and the OpenAI API.

The app lets users upload a CV/resume, upload a cover letter, paste a job description, and receive a polished recruiter-style dashboard with scores, missing skills, ATS feedback, keyword analysis, improved writing, and downloadable TXT outputs.

## Features

- CV/resume upload support for PDF, DOCX, and TXT
- Cover letter upload support for PDF, DOCX, and TXT
- Job description comparison
- AI analysis from the perspective of a recruiter, ATS expert, and career coach
- CV strength score
- Cover letter strength score
- Job match percentage
- Missing skills and missing keywords
- Grammar and professionalism feedback
- ATS friendliness review
- Keyword match score
- Improvement suggestions
- Improved CV summary
- Improved cover letter
- Recruiter feedback
- Final score out of 100
- Download improved cover letter as TXT
- Download full analysis report as TXT
- Responsive blue glassmorphism UI
- Loading animation and clear error handling

## Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express
- AI: OpenAI SDK
- Uploads: multer
- PDF parsing: pdf-parse
- DOCX parsing: mammoth
- Environment variables: dotenv

## Project Structure

```text
khanyi-ai-career-analyzer/
├── package.json
├── server.js
├── .env.example
├── README.md
├── uploads/
│   └── .gitkeep
└── public/
    ├── index.html
    ├── style.css
    └── script.js
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file from the example:

```bash
cp .env.example .env
```

On Windows PowerShell, you can use:

```powershell
Copy-Item .env.example .env
```

3. Add your OpenAI API key to `.env`:

```env
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-5.2
PORT=3000
```

4. Start the app:

```bash
npm start
```

5. Open the app in your browser:

```text
http://localhost:3000
```

## Security Notes

- The OpenAI API key is used only on the backend.
- The frontend never receives or exposes the API key.
- File uploads are limited to 5MB per file.
- Only PDF, DOCX, and TXT files are accepted.
- Uploaded files are deleted after analysis.
- The backend validates missing files and missing job descriptions.

## API

### POST `/analyze`

Request type: `multipart/form-data`

Fields:

- `cv`: CV/resume file, required
- `coverLetter`: cover letter file, required
- `jobDescription`: job description text, required

Response:

```json
{
  "appName": "Khanyi_AI Career Analyzer",
  "analyzedAt": "2026-05-25T00:00:00.000Z",
  "analysis": {
    "scores": {
      "cvStrength": 85,
      "coverLetterStrength": 80,
      "jobMatchPercentage": 78,
      "grammarProfessionalism": 90,
      "atsFriendliness": 82,
      "keywordMatch": 76,
      "finalScore": 82
    }
  }
}
```

## Troubleshooting

- If analysis fails, confirm that `OPENAI_API_KEY` is set in `.env`.
- If a PDF fails, try a text-based PDF instead of a scanned image PDF.
- If the app says the job description is too short, paste the full job advert.
- If your model is unavailable, change `OPENAI_MODEL` in `.env` to a model your OpenAI account can access.
