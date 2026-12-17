const RESULT_STORAGE_KEY = "netguard-demo-results";
const PREVIEW_ROW_LIMIT = 5;
const PREVIEW_COLUMN_LIMIT = 8;

const demoResults = [
  { id: "DEMO-0001", prediction: "ATTACK", confidence: 97.4, status: "Simulated" },
  { id: "DEMO-0002", prediction: "NORMAL", confidence: 1.9, status: "Simulated" },
  { id: "DEMO-0003", prediction: "NORMAL", confidence: 4.8, status: "Simulated" },
  { id: "DEMO-0004", prediction: "ATTACK", confidence: 88.6, status: "Simulated" },
  { id: "DEMO-0005", prediction: "NORMAL", confidence: 0.9, status: "Simulated" },
  { id: "DEMO-0006", prediction: "ATTACK", confidence: 92.0, status: "Simulated" },
  { id: "DEMO-0007", prediction: "NORMAL", confidence: 3.6, status: "Simulated" },
  { id: "DEMO-0008", prediction: "NORMAL", confidence: 6.2, status: "Simulated" }
];

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  if (page === "login") {
    window.NidsAuth.initializeLoginPage();
    return;
  }
  if (page === "forgot-password") {
    window.NidsAuth.initializeForgotPasswordPage();
    return;
  }

  const currentUser = window.NidsAuth.prepareProtectedPage(page);
  if (!currentUser) return;

  if (typeof Chart !== "undefined") {
    Chart.defaults.font.family = 'Roboto, "Segoe UI", Arial, sans-serif';
  }

  setActiveNavigation();

  if (page === "dashboard") initializeDashboardCharts();
  if (page === "upload") initializeCsvDetection(currentUser);
  if (page === "results") initializeResultsPage(currentUser);
  if (page === "user-management") initializeUserManagement(currentUser);
  if (page === "network-management") initializeNetworkManagement(currentUser);
  if (page === "profile") initializeProfilePage(currentUser);
  if (page === "settings") initializeSettingsPage();
});

function setActiveNavigation() {
  const currentPage = document.body.dataset.page;
  const currentLink = document.querySelector(`[data-page-link="${currentPage}"]`);

  if (currentLink) {
    currentLink.classList.add("active");
    currentLink.setAttribute("aria-current", "page");
  }
}

function initializeDashboardCharts() {
  const normalCount = 227436;
  const attackCount = 55638;
  // The project brief reports these class proportions as approximate values.
  const normalShare = 80.34;
  const attackShare = 19.66;
  const colors = { normal: "#68bd93", attack: "#df777d" };
  const legendColor = "#b8c5d4";

  createChart("classCompositionChart", {
    type: "doughnut",
    data: {
      labels: ["NORMAL", "ATTACK"],
      datasets: [{
        data: [normalCount, attackCount],
        backgroundColor: [colors.normal, colors.attack],
        borderColor: "#131f2e",
        borderWidth: 3
      }]
    },
    options: {
      maintainAspectRatio: false,
      cutout: "66%",
      plugins: {
        legend: {
          position: "bottom",
          labels: { color: legendColor, padding: 18, usePointStyle: true, pointStyle: "circle" }
        },
        tooltip: {
          callbacks: {
            label: (context) => `${context.label}: ${context.raw.toLocaleString()} records`
          }
        }
      }
    }
  });

  createChart("classCountChart", {
    type: "bar",
    data: {
      labels: ["NORMAL", "ATTACK"],
      datasets: [{
        label: "Records",
        data: [normalCount, attackCount],
        backgroundColor: [colors.normal, colors.attack],
        borderRadius: 3,
        maxBarThickness: 54
      }]
    },
    options: {
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: legendColor }, grid: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { color: "#96a7ba", callback: (value) => Number(value).toLocaleString() },
          grid: { color: "#28374a" }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => `${context.raw.toLocaleString()} records`
          }
        }
      }
    }
  });

  createChart("classShareChart", {
    type: "bar",
    data: {
      labels: ["NORMAL", "ATTACK"],
      datasets: [{
        label: "Share of dataset",
        data: [normalShare, attackShare],
        backgroundColor: [colors.normal, colors.attack],
        borderRadius: 3,
        maxBarThickness: 34
      }]
    },
    options: {
      indexAxis: "y",
      maintainAspectRatio: false,
      scales: {
        x: {
          beginAtZero: true,
          max: 100,
          ticks: { color: "#96a7ba", callback: (value) => `${value}%` },
          grid: { color: "#28374a" }
        },
        y: { ticks: { color: legendColor }, grid: { display: false } }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => `Approximately ${context.raw.toFixed(2)}% of dataset`
          }
        }
      }
    }
  });
}

function createChart(canvasId, configuration) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  if (typeof Chart === "undefined") {
    const message = document.createElement("p");
    message.className = "chart-unavailable";
    message.textContent = "Chart.js could not be loaded. Check your internet connection and reload this page.";
    canvas.parentElement.appendChild(message);
    return null;
  }

  return new Chart(canvas, configuration);
}

function initializeCsvDetection(currentUser) {
  const fileInput = document.getElementById("csvFile");
  const dropZone = document.getElementById("dropZone");
  const uploadError = document.getElementById("uploadError");
  const detectButton = document.getElementById("detectButton");
  const fileName = document.getElementById("fileName");
  const fileSize = document.getElementById("fileSize");
  const recordCount = document.getElementById("recordCount");
  const previewHead = document.getElementById("csvPreviewHead");
  const previewBody = document.getElementById("csvPreviewBody");
  const previewSummary = document.getElementById("previewSummary");
  const predictionRows = document.getElementById("predictionRows");
  const predictionSummary = document.getElementById("predictionSummary");
  const detectionState = document.getElementById("detectionState");
  const detectionProgress = document.getElementById("detectionProgress");
  const progressBar = document.getElementById("progressBar");
  const progressTrack = detectionProgress.querySelector('[role="progressbar"]');
  const progressCaption = document.getElementById("progressCaption");
  let selectedFile = null;
  let csvHeader = [];
  let csvRecords = [];
  let readGeneration = 0;
  let progressTimer = null;

  function resetResultsPreview() {
    predictionRows.textContent = "";
    appendEmptyRow(predictionRows, 4, "No detection has been run yet.");
    predictionSummary.textContent = "Simulated predictions will appear here after the demonstration runs.";
    detectionProgress.hidden = true;
    progressBar.style.width = "0%";
    progressTrack.setAttribute("aria-valuenow", "0");
    detectButton.disabled = !csvRecords.length;
  }

  function clearSelection(errorMessage) {
    readGeneration += 1;
    if (progressTimer !== null) {
      window.clearInterval(progressTimer);
      progressTimer = null;
    }
    selectedFile = null;
    csvHeader = [];
    csvRecords = [];
    fileInput.value = "";
    fileName.textContent = "No file selected";
    fileSize.textContent = "—";
    recordCount.textContent = "—";
    previewHead.textContent = "";
    previewBody.textContent = "";
    appendEmptyRow(previewBody, 1, "No CSV file selected.");
    previewSummary.textContent = "The first rows of the selected file will appear here.";
    uploadError.textContent = errorMessage;
    detectionState.textContent = "Select a valid CSV file to begin.";
    resetResultsPreview();
  }

  function renderCsvPreview() {
    previewHead.textContent = "";
    previewBody.textContent = "";

    const headerRow = document.createElement("tr");
    const visibleHeaders = csvHeader.slice(0, PREVIEW_COLUMN_LIMIT);
    visibleHeaders.forEach((heading, index) => {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = heading || `Column ${index + 1}`;
      headerRow.appendChild(cell);
    });
    if (csvHeader.length > PREVIEW_COLUMN_LIMIT) {
      const moreColumns = document.createElement("th");
      moreColumns.scope = "col";
      moreColumns.textContent = `+${csvHeader.length - PREVIEW_COLUMN_LIMIT} more`;
      headerRow.appendChild(moreColumns);
    }
    previewHead.appendChild(headerRow);

    const previewRecords = csvRecords.slice(0, PREVIEW_ROW_LIMIT);
    previewRecords.forEach((record) => {
      const row = document.createElement("tr");
      visibleHeaders.forEach((heading, index) => {
        const cell = document.createElement("td");
        cell.textContent = record[index] || "";
        row.appendChild(cell);
      });
      if (csvHeader.length > PREVIEW_COLUMN_LIMIT) {
        const moreColumns = document.createElement("td");
        moreColumns.textContent = "…";
        row.appendChild(moreColumns);
      }
      previewBody.appendChild(row);
    });

    if (!previewRecords.length) appendEmptyRow(previewBody, visibleHeaders.length || 1, "The CSV has a header but no data records.");
    previewSummary.textContent = `Previewing ${previewRecords.length} of ${csvRecords.length.toLocaleString()} data records.`;
  }

  function readFile(file) {
    uploadError.textContent = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      clearSelection("Choose a file with a .csv extension.");
      return;
    }

    if (progressTimer !== null) {
      window.clearInterval(progressTimer);
      progressTimer = null;
    }
    readGeneration += 1;
    const generation = readGeneration;
    selectedFile = file;
    csvHeader = [];
    csvRecords = [];
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);
    recordCount.textContent = "Reading…";
    detectionState.textContent = "Reading the selected CSV locally…";
    detectButton.disabled = true;
    previewHead.textContent = "";
    previewBody.textContent = "";
    appendEmptyRow(previewBody, 1, "Reading file contents…");
    resetResultsPreview();

    const reader = new FileReader();
    reader.onload = () => {
      if (generation !== readGeneration) return;

      let parsedRows;
      try {
        parsedRows = parseCsv(String(reader.result || ""));
      } catch (error) {
        clearSelection(`Unable to parse this CSV: ${error.message}`);
        return;
      }

      if (!parsedRows.length) {
        clearSelection("The selected CSV is empty.");
        return;
      }

      csvHeader = parsedRows[0].map((heading, index) => heading.trim() || `Column ${index + 1}`);
      csvRecords = parsedRows.slice(1).filter((record) => record.some((value) => value.trim() !== ""));
      recordCount.textContent = csvRecords.length.toLocaleString();
      renderCsvPreview();

      if (!csvRecords.length) {
        uploadError.textContent = "The CSV contains a header but no data records.";
        detectionState.textContent = "Add at least one data row before running the demonstration.";
        detectButton.disabled = true;
      } else {
        detectionState.textContent = "File ready. Detection will use simulated demonstration logic.";
        detectButton.disabled = false;
      }
    };
    reader.onerror = () => {
      if (generation !== readGeneration) return;
      const reason = reader.error && reader.error.message ? reader.error.message : "unknown file reading error";
      clearSelection(`The selected file could not be read (${reason}).`);
    };
    reader.readAsText(file);
    fileInput.value = "";
  }

  fileInput.addEventListener("change", () => readFile(fileInput.files[0]));
  dropZone.addEventListener("click", (event) => {
    if (event.target.closest("label")) return;
    fileInput.click();
  });
  dropZone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileInput.click();
    }
  });
  ["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.add("drag-over");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.remove("drag-over");
    });
  });
  dropZone.addEventListener("drop", (event) => readFile(event.dataTransfer.files[0]));
  detectButton.addEventListener("click", runDemonstrationDetection);

  function runDemonstrationDetection() {
    if (!selectedFile || csvRecords.length === 0 || detectButton.disabled) return;

    detectButton.disabled = true;
    uploadError.textContent = "";
    detectionProgress.hidden = false;
    detectionState.textContent = "Running frontend demonstration logic; the trained model is not connected.";
    progressCaption.textContent = "Preparing simulated predictions…";
    progressBar.style.width = "0%";
    progressTrack.setAttribute("aria-valuenow", "0");

    let progress = 0;
    progressTimer = window.setInterval(() => {
      progress = Math.min(progress + 25, 100);
      progressBar.style.width = `${progress}%`;
      progressTrack.setAttribute("aria-valuenow", String(progress));
      progressCaption.textContent = progress < 100
        ? `Preparing simulated predictions… ${progress}%`
        : "Finishing demonstration…";

      if (progress === 100) {
        window.clearInterval(progressTimer);
        progressTimer = null;
        finishDemonstrationDetection();
      }
    }, 120);
  }

  function finishDemonstrationDetection() {
    const results = csvRecords.map((record, index) => {
      const isAttack = index % 5 === 0;
      const confidence = isAttack
        ? 75 + ((index * 37) % 2500) / 100
        : 1 + ((index * 13) % 1800) / 100;
      return {
        id: `CSV-${String(index + 1).padStart(6, "0")}`,
        prediction: isAttack ? "ATTACK" : "NORMAL",
        confidence: Number(confidence.toFixed(2)),
        status: "Simulated",
        organizationId: currentUser.organizationId
      };
    });

    renderPredictionPreview(results);
    predictionSummary.textContent = `${results.length.toLocaleString()} records · simulated frontend predictions only`;
    progressCaption.textContent = "Demonstration complete.";
    detectionState.textContent = "Complete. These sample predictions are not generated by XGBoost.";
    detectButton.disabled = false;

    try {
      sessionStorage.setItem(RESULT_STORAGE_KEY, JSON.stringify({
        organizationId: currentUser.organizationId,
        source: selectedFile.name,
        results
      }));
    } catch (error) {
      detectionState.textContent = `Complete on this page, but results could not be saved for the Results page: ${error.message}`;
    }
  }

  function renderPredictionPreview(results) {
    predictionRows.textContent = "";
    results.slice(0, 8).forEach((result) => {
      const row = document.createElement("tr");
      appendCell(row, result.id);
      appendClassificationCell(row, result.prediction);
      appendCell(row, `${result.confidence.toFixed(2)}%`);
      appendCell(row, "Simulated");
      predictionRows.appendChild(row);
    });
  }
}

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === '"') {
      if (insideQuotes && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (insideQuotes) {
        insideQuotes = false;
      } else if (field.length === 0) {
        insideQuotes = true;
      } else {
        field += character;
      }
      continue;
    }

    if (character === "," && !insideQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if ((character === "\n" || character === "\r") && !insideQuotes) {
      row.push(field);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      continue;
    }

    field += character;
  }

  if (insideQuotes) throw new Error("a quoted value was not closed");
  row.push(field);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  return rows;
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function appendEmptyRow(tbody, columnCount, message) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.className = "empty-state";
  cell.colSpan = columnCount;
  cell.textContent = message;
  row.appendChild(cell);
  tbody.appendChild(row);
}

function appendCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value;
  row.appendChild(cell);
  return cell;
}

function appendClassificationCell(row, prediction) {
  const cell = document.createElement("td");
  const pill = document.createElement("span");
  pill.className = `classification-pill ${prediction.toLowerCase()}`;
  pill.textContent = prediction;
  cell.appendChild(pill);
  row.appendChild(cell);
}

function initializeResultsPage(currentUser) {
  const resultsRows = document.getElementById("resultsRows");
  const searchInput = document.getElementById("resultSearch");
  const filterSelect = document.getElementById("resultFilter");
  const pageSizeSelect = document.getElementById("pageSize");
  const resultsSummary = document.getElementById("resultsSummary");
  const paginationSummary = document.getElementById("paginationSummary");
  const pageIndicator = document.getElementById("pageIndicator");
  const previousButton = document.getElementById("previousPage");
  const nextButton = document.getElementById("nextPage");
  const exportButton = document.getElementById("exportResults");
  const chartCanvasId = "resultsDistributionChart";
  let resultData = demoResults.map((result) => ({ ...result, organizationId: currentUser.organizationId }));
  let sourceLabel = "sample demonstration set";
  let storageWarning = "";
  let sortKey = "id";
  let sortDirection = 1;
  let currentPage = 1;
  let filteredResults = [];
  let chart = createChart(chartCanvasId, {
    type: "doughnut",
    data: {
      labels: ["NORMAL", "ATTACK"],
      datasets: [{
        data: [0, 0],
        backgroundColor: ["#68bd93", "#df777d"],
        borderColor: "#131f2e",
        borderWidth: 3
      }]
    },
    options: {
      maintainAspectRatio: false,
      cutout: "66%",
      plugins: {
        legend: {
          position: "bottom",
          labels: { color: "#b8c5d4", padding: 18, usePointStyle: true, pointStyle: "circle" }
        },
        tooltip: {
          callbacks: {
            label: (context) => `${context.label}: ${context.raw.toLocaleString()} records`
          }
        }
      }
    }
  });

  try {
    const storedResults = sessionStorage.getItem(RESULT_STORAGE_KEY);
    if (storedResults) {
      const savedRun = JSON.parse(storedResults);
      if (savedRun.organizationId === currentUser.organizationId
        && isStoredResults(savedRun.results, currentUser.organizationId)) {
        resultData = savedRun.results;
        sourceLabel = savedRun.source ? `uploaded file: ${savedRun.source}` : "uploaded CSV demonstration";
      } else {
        storageWarning = "Saved results are unavailable for this organization; showing sample demonstration results.";
      }
    }
  } catch (error) {
    storageWarning = `Could not read the previous CSV demonstration results (${error.message}); showing the sample set instead.`;
  }

  function render() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedPrediction = filterSelect.value;
    filteredResults = resultData.filter((result) => {
      const matchesPrediction = selectedPrediction === "ALL" || result.prediction === selectedPrediction;
      const searchableText = `${result.id} ${result.prediction} ${result.status} ${result.confidence}`.toLowerCase();
      return matchesPrediction && searchableText.includes(query);
    });

    filteredResults.sort((left, right) => compareResults(left, right, sortKey) * sortDirection);
    const pageSize = Number(pageSizeSelect.value);
    const pageCount = Math.max(1, Math.ceil(filteredResults.length / pageSize));
    currentPage = Math.min(currentPage, pageCount);
    const startIndex = (currentPage - 1) * pageSize;
    const pageResults = filteredResults.slice(startIndex, startIndex + pageSize);

    resultsRows.textContent = "";
    if (pageResults.length === 0) {
      appendEmptyRow(resultsRows, 4, "No records match the current search and filter.");
    } else {
      pageResults.forEach((result) => {
        const row = document.createElement("tr");
        appendCell(row, result.id);
        appendClassificationCell(row, result.prediction);
        appendCell(row, `${result.confidence.toFixed(2)}%`);
        appendCell(row, result.status);
        resultsRows.appendChild(row);
      });
    }

    const normalCount = filteredResults.filter((result) => result.prediction === "NORMAL").length;
    const attackCount = filteredResults.length - normalCount;
    const attackShare = filteredResults.length === 0 ? 0 : (attackCount / filteredResults.length) * 100;
    document.getElementById("totalResults").textContent = filteredResults.length.toLocaleString();
    document.getElementById("normalResults").textContent = normalCount.toLocaleString();
    document.getElementById("attackResults").textContent = attackCount.toLocaleString();
    document.getElementById("attackPercentage").textContent = `${attackShare.toFixed(2)}%`;
    resultsSummary.textContent = storageWarning
      ? `${storageWarning} Source: ${sourceLabel}.`
      : `Showing ${filteredResults.length.toLocaleString()} of ${resultData.length.toLocaleString()} records from the ${sourceLabel}.`;

    const firstVisible = filteredResults.length === 0 ? 0 : startIndex + 1;
    const lastVisible = Math.min(startIndex + pageSize, filteredResults.length);
    paginationSummary.textContent = `Showing ${firstVisible}–${lastVisible} of ${filteredResults.length.toLocaleString()} records`;
    pageIndicator.textContent = `Page ${currentPage} of ${pageCount}`;
    previousButton.disabled = currentPage <= 1;
    nextButton.disabled = currentPage >= pageCount;
    document.querySelectorAll(".sort-button").forEach((button) => {
      const heading = button.closest("th");
      const isCurrentSort = button.dataset.sort === sortKey;
      heading.setAttribute("aria-sort", isCurrentSort
        ? (sortDirection === 1 ? "ascending" : "descending")
        : "none");
      button.querySelector("span").textContent = isCurrentSort
        ? (sortDirection === 1 ? "↑" : "↓")
        : "↕";
    });

    if (chart) {
      chart.data.datasets[0].data = [normalCount, attackCount];
      chart.update();
    }
  }

  searchInput.addEventListener("input", () => {
    currentPage = 1;
    render();
  });
  filterSelect.addEventListener("change", () => {
    currentPage = 1;
    render();
  });
  pageSizeSelect.addEventListener("change", () => {
    currentPage = 1;
    render();
  });
  document.querySelectorAll(".sort-button").forEach((button) => {
    button.addEventListener("click", () => {
      if (sortKey === button.dataset.sort) {
        sortDirection *= -1;
      } else {
        sortKey = button.dataset.sort;
        sortDirection = 1;
      }
      render();
    });
  });
  previousButton.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      render();
    }
  });
  nextButton.addEventListener("click", () => {
    const pageCount = Math.max(1, Math.ceil(filteredResults.length / Number(pageSizeSelect.value)));
    if (currentPage < pageCount) {
      currentPage += 1;
      render();
    }
  });
  exportButton.addEventListener("click", exportFilteredResults);
  render();

  function exportFilteredResults() {
    const headings = ["Record ID", "Prediction", "Attack Confidence", "Classification Status"];
    const csvRows = [
      headings,
      ...filteredResults.map((result) => [
        result.id,
        result.prediction,
        `${result.confidence.toFixed(2)}%`,
        result.status
      ])
    ];
    const csvContent = csvRows.map((row) => row.map(escapeCsvValue).join(",")).join("\r\n");
    const downloadUrl = URL.createObjectURL(new Blob([csvContent], { type: "text/csv;charset=utf-8" }));
    const downloadLink = document.createElement("a");
    downloadLink.href = downloadUrl;
    downloadLink.download = "netguard-detection-results.csv";
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  }
}

function isStoredResults(value, organizationId) {
  return Array.isArray(value) && value.every((result) =>
    result
    && typeof result.id === "string"
    && (result.prediction === "NORMAL" || result.prediction === "ATTACK")
    && Number.isFinite(result.confidence)
    && typeof result.status === "string"
    && result.organizationId === organizationId
  );
}

function compareResults(left, right, key) {
  if (key === "confidence") return left.confidence - right.confidence;
  return String(left[key]).localeCompare(String(right[key]), undefined, { numeric: true, sensitivity: "base" });
}

function escapeCsvValue(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function initializeUserManagement(currentUser) {
  const form = document.getElementById("analystForm");
  const rows = document.getElementById("analystRows");
  const message = document.getElementById("analystMessage");
  const passwordInput = document.getElementById("analystPassword");
  const idInput = document.getElementById("analystId");
  const formTitle = document.getElementById("analystFormTitle");
  const saveButton = document.getElementById("saveAnalyst");
  const cancelButton = document.getElementById("cancelAnalystEdit");
  const count = document.getElementById("analystCount");

  function render() {
    rows.textContent = "";
    const analysts = window.NidsAuth.loadUsers().filter((user) =>
      user.organizationId === currentUser.organizationId
      && user.role === window.NidsAuth.analystRole
    );
    count.textContent = `${analysts.length} Security Analyst account${analysts.length === 1 ? "" : "s"} in your organization`;
    if (analysts.length === 0) {
      appendEmptyRow(rows, 5, "No analyst accounts yet. Use the form above to add one.");
      return;
    }

    analysts.forEach((analyst) => {
      const row = document.createElement("tr");
      appendCell(row, analyst.name);
      appendCell(row, analyst.email);
      appendCell(row, analyst.role);
      const status = document.createElement("td");
      const statusPill = document.createElement("span");
      statusPill.className = `status-pill ${analyst.active ? "status-active" : "status-inactive"}`;
      statusPill.textContent = analyst.active ? "Active" : "Inactive";
      status.appendChild(statusPill);
      row.appendChild(status);

      const actions = document.createElement("td");
      actions.className = "table-actions";
      actions.append(
        createActionButton("Edit", "edit-analyst", analyst.id),
        createActionButton(analyst.active ? "Deactivate" : "Activate", "toggle-analyst", analyst.id),
        createActionButton("Reset password", "reset-analyst-password", analyst.id)
      );
      row.appendChild(actions);
      rows.appendChild(row);
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    message.textContent = "";
    message.classList.remove("error-message");

    try {
      const users = window.NidsAuth.loadUsers();
      const id = idInput.value;
      const name = document.getElementById("analystName").value.trim();
      const email = document.getElementById("analystEmail").value.trim().toLowerCase();
      const password = passwordInput.value;
      if (!name || !email) throw new Error("Enter both a name and a valid email address.");
      const duplicateEmail = users.some((user) => user.email.toLowerCase() === email && user.id !== id);
      if (duplicateEmail) {
        throw new Error("That email address is already assigned to a demo account.");
      }

      if (id) {
        const analyst = users.find((user) =>
          user.id === id
          && user.organizationId === currentUser.organizationId
          && user.role === window.NidsAuth.analystRole
        );
        if (!analyst) throw new Error("The selected analyst account is no longer available.");
        analyst.name = name;
        analyst.email = email;
        if (password) analyst.password = password;
        window.NidsAuth.saveUsers(users);
        message.textContent = "Analyst account updated.";
      } else {
        if (password.length < 8) throw new Error("Use an initial password of at least 8 characters.");
        users.push({
          id: window.NidsAuth.createId("analyst"),
          name,
          email,
          password,
          role: window.NidsAuth.analystRole,
          organizationId: currentUser.organizationId,
          organizationName: currentUser.organizationName,
          active: true
        });
        window.NidsAuth.saveUsers(users);
        message.textContent = "Security Analyst account created.";
      }
      resetForm();
      render();
    } catch (error) {
      message.textContent = error.message;
      message.classList.add("error-message");
    }
  });

  rows.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const users = window.NidsAuth.loadUsers();
    const analyst = users.find((user) =>
      user.id === button.dataset.userId
      && user.organizationId === currentUser.organizationId
      && user.role === window.NidsAuth.analystRole
    );
    if (!analyst) {
      message.textContent = "The selected analyst account is no longer available.";
      message.classList.add("error-message");
      render();
      return;
    }

    if (button.dataset.action === "edit-analyst") {
      idInput.value = analyst.id;
      document.getElementById("analystName").value = analyst.name;
      document.getElementById("analystEmail").value = analyst.email;
      passwordInput.value = "";
      passwordInput.required = false;
      passwordInput.placeholder = "Leave blank to keep current password";
      formTitle.textContent = "Edit Security Analyst";
      saveButton.textContent = "Save changes";
      cancelButton.hidden = false;
      document.getElementById("analystName").focus();
    } else if (button.dataset.action === "toggle-analyst") {
      analyst.active = !analyst.active;
      window.NidsAuth.saveUsers(users);
      message.classList.remove("error-message");
      message.textContent = `Account ${analyst.active ? "activated" : "deactivated"}.`;
      render();
    } else if (button.dataset.action === "reset-analyst-password") {
      const newPassword = window.prompt(`Enter a new temporary password for ${analyst.name} (at least 8 characters):`);
      if (newPassword === null) return;
      if (newPassword.length < 8) {
        message.textContent = "Password was not changed. Use at least 8 characters.";
        message.classList.add("error-message");
        return;
      }
      analyst.password = newPassword;
      window.NidsAuth.saveUsers(users);
      message.classList.remove("error-message");
      message.textContent = `Password updated for ${analyst.name}. Share the new password securely.`;
    }
  });

  cancelButton.addEventListener("click", resetForm);

  function resetForm() {
    form.reset();
    idInput.value = "";
    passwordInput.required = true;
    passwordInput.placeholder = "";
    formTitle.textContent = "Add Security Analyst";
    saveButton.textContent = "Create analyst";
    cancelButton.hidden = true;
  }

  render();
}

function createActionButton(label, action, userId) {
  const button = document.createElement("button");
  button.className = "table-action-button";
  button.type = "button";
  button.dataset.action = action;
  button.dataset.userId = userId;
  button.textContent = label;
  return button;
}

function initializeNetworkManagement(currentUser) {
  const storageKey = "netguard-demo-networks";
  const form = document.getElementById("networkForm");
  const rows = document.getElementById("networkRows");
  const message = document.getElementById("networkMessage");
  const idInput = document.getElementById("networkId");
  const title = document.getElementById("networkFormTitle");
  const saveButton = document.getElementById("saveNetwork");
  const cancelButton = document.getElementById("cancelNetworkEdit");
  const count = document.getElementById("networkCount");

  function readAll() {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return [];
    const organizations = JSON.parse(saved);
    if (!Array.isArray(organizations)) throw new Error("Stored network demo data is invalid.");
    return organizations;
  }

  function getOrganizationAssets() {
    const organization = readAll().find((item) => item.organizationId === currentUser.organizationId);
    return organization && Array.isArray(organization.assets) ? organization.assets : [];
  }

  function saveOrganizationAssets(assets) {
    const organizations = readAll();
    const organizationIndex = organizations.findIndex((item) => item.organizationId === currentUser.organizationId);
    const organizationData = { organizationId: currentUser.organizationId, assets };
    if (organizationIndex === -1) organizations.push(organizationData);
    else organizations[organizationIndex] = organizationData;
    localStorage.setItem(storageKey, JSON.stringify(organizations));
  }

  function render() {
    rows.textContent = "";
    const assets = getOrganizationAssets();
    count.textContent = `${assets.length} registered asset${assets.length === 1 ? "" : "s"} in your organization`;
    if (assets.length === 0) {
      appendEmptyRow(rows, 5, "No registered assets. Add a network or server above.");
      return;
    }
    assets.forEach((asset) => {
      const row = document.createElement("tr");
      appendCell(row, asset.name);
      appendCell(row, asset.address);
      appendCell(row, asset.description || "—");
      const status = document.createElement("td");
      const statusPill = document.createElement("span");
      statusPill.className = `status-pill ${asset.active ? "status-active" : "status-inactive"}`;
      statusPill.textContent = asset.active ? "Active" : "Inactive";
      status.appendChild(statusPill);
      row.appendChild(status);
      const actions = document.createElement("td");
      actions.className = "table-actions";
      actions.append(
        createActionButton("Edit", "edit-network", asset.id),
        createActionButton(asset.active ? "Deactivate" : "Activate", "toggle-network", asset.id),
        createActionButton("Remove", "remove-network", asset.id)
      );
      row.appendChild(actions);
      rows.appendChild(row);
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    message.textContent = "";
    message.classList.remove("error-message");
    try {
      const assets = getOrganizationAssets();
      const id = idInput.value;
      const updatedAsset = {
        name: document.getElementById("networkName").value.trim(),
        address: document.getElementById("networkAddress").value.trim(),
        description: document.getElementById("networkDescription").value.trim()
      };
      if (!updatedAsset.name || !updatedAsset.address) {
        throw new Error("Enter an asset name and network address.");
      }
      if (id) {
        const asset = assets.find((item) => item.id === id);
        if (!asset) throw new Error("The selected asset is no longer available.");
        Object.assign(asset, updatedAsset);
        message.textContent = "Organization asset updated.";
      } else {
        assets.push({ id: window.NidsAuth.createId("asset"), ...updatedAsset, active: true });
        message.textContent = "Organization asset registered in this browser demo.";
      }
      saveOrganizationAssets(assets);
      resetForm();
      render();
    } catch (error) {
      message.textContent = error.message;
      message.classList.add("error-message");
    }
  });

  rows.addEventListener("click", (event) => {
    try {
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const assets = getOrganizationAssets();
      const assetIndex = assets.findIndex((item) => item.id === button.dataset.userId);
      if (assetIndex === -1) return;
      const asset = assets[assetIndex];
      if (button.dataset.action === "edit-network") {
        idInput.value = asset.id;
        document.getElementById("networkName").value = asset.name;
        document.getElementById("networkAddress").value = asset.address;
        document.getElementById("networkDescription").value = asset.description || "";
        title.textContent = "Edit registered asset";
        saveButton.textContent = "Save changes";
        cancelButton.hidden = false;
        document.getElementById("networkName").focus();
      } else if (button.dataset.action === "toggle-network") {
        asset.active = !asset.active;
        saveOrganizationAssets(assets);
        message.classList.remove("error-message");
        message.textContent = `Asset ${asset.active ? "activated" : "deactivated"}.`;
        render();
      } else if (button.dataset.action === "remove-network") {
        if (!window.confirm(`Remove "${asset.name}" from this demo inventory?`)) return;
        assets.splice(assetIndex, 1);
        saveOrganizationAssets(assets);
        message.classList.remove("error-message");
        message.textContent = "Asset removed from this demo inventory.";
        render();
      }
    } catch (error) {
      message.textContent = `Could not update organization assets: ${error.message}`;
      message.classList.add("error-message");
    }
  });

  cancelButton.addEventListener("click", resetForm);

  function resetForm() {
    form.reset();
    idInput.value = "";
    title.textContent = "Register a network or server";
    saveButton.textContent = "Register asset";
    cancelButton.hidden = true;
  }

  try {
    render();
  } catch (error) {
    message.textContent = `Could not load organization assets: ${error.message}`;
    message.classList.add("error-message");
  }
}

function initializeProfilePage(currentUser) {
  const profileForm = document.getElementById("profileForm");
  const profileMessage = document.getElementById("profileMessage");
  document.getElementById("profileName").value = currentUser.name;
  document.getElementById("profileEmail").value = currentUser.email;
  document.getElementById("profileOrganization").value = currentUser.organizationName;
  document.getElementById("profileRole").value = currentUser.role;

  profileForm.addEventListener("submit", (event) => {
    event.preventDefault();
    profileMessage.textContent = "";
    profileMessage.classList.remove("error-message");
    try {
      const users = window.NidsAuth.loadUsers();
      const user = users.find((item) =>
        item.id === currentUser.id && item.organizationId === currentUser.organizationId
      );
      if (!user) throw new Error("Your demo account could not be found.");
      const name = document.getElementById("profileName").value.trim();
      if (!name) throw new Error("User name cannot be empty.");
      user.name = name;
      window.NidsAuth.saveUsers(users);
      currentUser.name = user.name;
      updateAccountIdentity(user);
      profileMessage.textContent = "Profile name saved for this browser demo.";
    } catch (error) {
      profileMessage.textContent = error.message;
      profileMessage.classList.add("error-message");
    }
  });

  const passwordForm = document.getElementById("changePasswordForm");
  const passwordMessage = document.getElementById("passwordMessage");
  passwordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    passwordMessage.textContent = "";
    passwordMessage.classList.remove("error-message");
    try {
      const currentPassword = document.getElementById("currentPassword").value;
      const newPassword = document.getElementById("newPassword").value;
      const confirmPassword = document.getElementById("confirmPassword").value;
      if (currentPassword !== currentUser.password) throw new Error("Current password is incorrect.");
      if (newPassword.length < 8) throw new Error("New password must contain at least 8 characters.");
      if (newPassword !== confirmPassword) throw new Error("New password and confirmation do not match.");
      const users = window.NidsAuth.loadUsers();
      const user = users.find((item) =>
        item.id === currentUser.id && item.organizationId === currentUser.organizationId
      );
      if (!user) throw new Error("Your demo account could not be found.");
      user.password = newPassword;
      window.NidsAuth.saveUsers(users);
      currentUser.password = newPassword;
      passwordForm.reset();
      passwordMessage.textContent = "Password updated in this browser demo.";
    } catch (error) {
      passwordMessage.textContent = error.message;
      passwordMessage.classList.add("error-message");
    }
  });
}

function updateAccountIdentity(user) {
  const identity = document.querySelector(".account-identity strong");
  const avatar = document.querySelector(".account-avatar");
  const trigger = document.querySelector(".account-trigger");
  if (identity) identity.textContent = user.name;
  if (avatar) avatar.textContent = user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  if (trigger) trigger.setAttribute("aria-label", `Account menu for ${user.name}`);
}

function initializeSettingsPage() {
  const form = document.getElementById("settingsForm");
  const checkbox = document.getElementById("rememberPreference");
  const message = document.getElementById("settingsMessage");
  const key = "netguard-demo-remember";
  try {
    checkbox.checked = localStorage.getItem(key) === "true";
  } catch (error) {
    message.textContent = `Could not load this preference: ${error.message}`;
    message.classList.add("error-message");
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      localStorage.setItem(key, String(checkbox.checked));
      message.classList.remove("error-message");
      message.textContent = "Preference saved in this browser.";
    } catch (error) {
      message.textContent = `Could not save this preference: ${error.message}`;
      message.classList.add("error-message");
    }
  });
}
