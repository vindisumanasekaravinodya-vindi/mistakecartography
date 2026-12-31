const STORAGE_KEY = "studysprout_netrix_v1";
const API_ENDPOINT = "/api/notebook/from-pdf"; // Point to your Node/Python/serverless AI gateway

const fileInput = document.getElementById("pdf-file");
const statusEl = document.getElementById("pdf-status");
const previewEl = document.getElementById("pdf-notebook-preview");

async function extractPdfPages(file, startPage, endPage) {
  // Swap in pdfjs-dist getDocument() in production so page numbers stay accurate.
  // Guard against scanned PDFs that return near-empty text.
  const buffer = await file.arrayBuffer();
  return {
    fileName: file.name,
    byteSize: buffer.byteLength,
    pageRange: [startPage, endPage],
    chunks: [
      { pageStart: startPage, pageEnd: Math.min(endPage, startPage + 9), text: "" }
    ]
  };
}

function saveNotebookToSharedState(notebook) {
  const raw = localStorage.getItem(STORAGE_KEY);
  const state = raw ? JSON.parse(raw) : { notebooks: [] };
  state.notebooks = [notebook, ...(state.notebooks || [])];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

document.getElementById("run-pdf-btn").addEventListener("click", async () => {
  const file = fileInput.files?.[0];
  const startPage = Math.max(1, Number(document.getElementById("page-start").value) || 1);
  const endPage = Math.max(startPage, Number(document.getElementById("page-end").value) || startPage);

  if (!file) {
    statusEl.textContent = "Pick a PDF file first.";
    return;
  }

  statusEl.textContent = `Reading ${file.name} (pages ${startPage}–${endPage})...`;
  const payload = await extractPdfPages(file, startPage, endPage);

  statusEl.textContent = "Sending chunks to AI server...";
  const res = await fetch(API_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    statusEl.textContent = `Server error (${res.status}). Check your AI gateway endpoint.`;
    return;
  }

  const notebook = await res.json();
  saveNotebookToSharedState(notebook);
  statusEl.textContent = `Saved "${notebook.title}" to your workspace.`;
  previewEl.innerHTML = `
    <h3>${notebook.title}</h3>
    <p>${notebook.summary}</p>
    <ul>${(notebook.sections || []).map((s) => `<li>p.${s.page}: ${s.topic}</li>`).join("")}</ul>
  `;
});
