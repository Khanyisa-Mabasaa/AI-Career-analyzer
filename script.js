const form = document.querySelector("#analyzeForm");
const cvFile = document.querySelector("#cvFile");
const coverLetterFile = document.querySelector("#coverLetterFile");
const jobDescription = document.querySelector("#jobDescription");
const formMessage = document.querySelector("#formMessage");
const loadingPanel = document.querySelector("#loadingPanel");
const resultsSection = document.querySelector("#results");
const scoreGrid = document.querySelector("#scoreGrid");
const downloadCoverLetter = document.querySelector("#downloadCoverLetter");
const downloadReport = document.querySelector("#downloadReport");

let latestAnalysis = null;

const scoreLabels = {
  cvStrength: "CV strength",
  coverLetterStrength: "Cover letter",
  jobMatchPercentage: "Job match",
  grammarProfessionalism: "Grammar and tone",
  atsFriendliness: "ATS friendliness",
  keywordMatch: "Keyword match"
};

function setFileMeta(input, metaId) {
  const meta = document.querySelector(metaId);
  const box = input.closest(".upload-box");
  const file = input.files?.[0];

  if (!file) {
    box.classList.remove("has-file");
    return;
  }

  box.classList.add("has-file");
  meta.textContent = `${file.name} • ${(file.size / 1024 / 1024).toFixed(2)}MB`;
}

function showMessage(message, isError = true) {
  formMessage.textContent = message;
  formMessage.style.color = isError ? "#bd2353" : "#1268ad";
}

function validateForm() {
  const allowed = [".pdf", ".docx", ".txt"];
  const maxSize = 5 * 1024 * 1024;
  const cv = cvFile.files?.[0];
  const cover = coverLetterFile.files?.[0];
  const description = jobDescription.value.trim();

  if (!cv || !cover) {
    return "Please upload both your CV and cover letter.";
  }

  for (const file of [cv, cover]) {
    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!allowed.includes(extension)) {
      return "Only PDF, DOCX, and TXT files are accepted.";
    }
    if (file.size > maxSize) {
      return "Each file must be 5MB or smaller.";
    }
  }

  if (description.length < 80) {
    return "Please paste a fuller job description before analyzing.";
  }

  return "";
}

function setLoading(isLoading) {
  const button = form.querySelector("button[type='submit']");
  button.disabled = isLoading;
  button.querySelector("span").textContent = isLoading ? "Analyzing..." : "Analyze application";
  loadingPanel.classList.toggle("hidden", !isLoading);
}

function listItems(elementId, items) {
  const element = document.querySelector(elementId);
  element.innerHTML = "";
  (items?.length ? items : ["No items returned."]).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    element.appendChild(li);
  });
}

function tagItems(elementId, items) {
  const element = document.querySelector(elementId);
  element.innerHTML = "";
  (items?.length ? items : ["None identified"]).forEach((item) => {
    const tag = document.createElement("span");
    tag.textContent = item;
    element.appendChild(tag);
  });
}

function renderScores(scores) {
  scoreGrid.innerHTML = "";

  Object.entries(scoreLabels).forEach(([key, label]) => {
    const value = Number(scores[key] || 0);
    const card = document.createElement("article");
    card.className = "score-card";
    card.innerHTML = `
      <strong>${value}%</strong>
      <span>${label}</span>
      <div class="score-bar" aria-hidden="true"><i style="--width: ${value}%"></i></div>
    `;
    scoreGrid.appendChild(card);
  });
}

function renderResults(payload) {
  const analysis = payload.analysis;
  latestAnalysis = analysis;

  document.querySelector("#finalScore").textContent = analysis.scores.finalScore;
  document.querySelector("#finalScoreRing").style.setProperty("--score", analysis.scores.finalScore);
  document.querySelector("#executiveSummary").textContent = analysis.executiveSummary;

  renderScores(analysis.scores);
  listItems("#missingSkills", analysis.missingSkills);
  tagItems("#matchedKeywords", analysis.matchedKeywords);
  tagItems("#missingKeywords", analysis.missingKeywords);
  listItems("#cvFeedback", analysis.cvFeedback);
  listItems("#coverLetterFeedback", analysis.coverLetterFeedback);
  listItems("#atsGrammarFeedback", [
    ...(analysis.atsFeedback || []),
    ...(analysis.grammarProfessionalismFeedback || [])
  ]);
  listItems("#improvementSuggestions", analysis.improvementSuggestions);
  listItems("#actionPlan", analysis.actionPlan);

  document.querySelector("#improvedCvSummary").textContent = analysis.improvedCvSummary;
  document.querySelector("#improvedCoverLetter").textContent = analysis.improvedCoverLetter;
  document.querySelector("#recruiterFeedback").textContent = analysis.recruiterFeedback;

  resultsSection.classList.remove("hidden");
  resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function buildReportText() {
  const a = latestAnalysis;
  if (!a) return "";

  return `Khanyi_AI Career Analyzer Report

Final Score: ${a.scores.finalScore}/100
CV Strength: ${a.scores.cvStrength}/100
Cover Letter Strength: ${a.scores.coverLetterStrength}/100
Job Match: ${a.scores.jobMatchPercentage}%
Grammar and Professionalism: ${a.scores.grammarProfessionalism}/100
ATS Friendliness: ${a.scores.atsFriendliness}/100
Keyword Match: ${a.scores.keywordMatch}/100

Executive Summary
${a.executiveSummary}

Missing Skills
${a.missingSkills.map((item) => `- ${item}`).join("\n")}

Matched Keywords
${a.matchedKeywords.join(", ")}

Missing Keywords
${a.missingKeywords.join(", ")}

CV Feedback
${a.cvFeedback.map((item) => `- ${item}`).join("\n")}

Cover Letter Feedback
${a.coverLetterFeedback.map((item) => `- ${item}`).join("\n")}

ATS Feedback
${a.atsFeedback.map((item) => `- ${item}`).join("\n")}

Grammar and Professionalism
${a.grammarProfessionalismFeedback.map((item) => `- ${item}`).join("\n")}

Improvement Suggestions
${a.improvementSuggestions.map((item) => `- ${item}`).join("\n")}

Improved CV Summary
${a.improvedCvSummary}

Recruiter Feedback
${a.recruiterFeedback}

Action Plan
${a.actionPlan.map((item, index) => `${index + 1}. ${item}`).join("\n")}
`;
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

cvFile.addEventListener("change", () => setFileMeta(cvFile, "#cvMeta"));
coverLetterFile.addEventListener("change", () => setFileMeta(coverLetterFile, "#coverMeta"));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const validationError = validateForm();

  if (validationError) {
    showMessage(validationError);
    return;
  }

  showMessage("", false);
  setLoading(true);
  resultsSection.classList.add("hidden");

  const data = new FormData(form);

  try {
    const response = await fetch("/analyze", {
      method: "POST",
      body: data
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Analysis failed. Please try again.");
    }

    renderResults(payload);
    showMessage("Analysis complete.", false);
  } catch (error) {
    showMessage(error.message);
  } finally {
    setLoading(false);
  }
});

downloadCoverLetter.addEventListener("click", () => {
  if (!latestAnalysis) return;
  downloadText("khanyi-improved-cover-letter.txt", latestAnalysis.improvedCoverLetter);
});

downloadReport.addEventListener("click", () => {
  if (!latestAnalysis) return;
  downloadText("khanyi-analysis-report.txt", buildReportText());
});
