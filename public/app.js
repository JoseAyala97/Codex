const LOCAL_SNAPSHOT_DATES = ["2026-06-11", "2026-06-10"];
const API_SNAPSHOT_PATH = "/api/snapshots";
const LOCAL_SNAPSHOT_PATH = "../snapshots/daily";

const levelRank = {
  high: 3,
  medium: 2,
  low: 1,
};

const confidencePercent = {
  high: 82,
  medium: 64,
  low: 41,
};

const statusWeight = {
  confirmed: 14,
  "partially-confirmed": 10,
  announced: 8,
  reported: 5,
  watch: 2,
};

const categoryLabels = {
  model: "Model Release",
  product: "Product Launch",
  infrastructure: "Infrastructure",
  security: "Security",
  policy: "Policy",
  research: "Research",
  business: "Business",
};

const statusLabels = {
  confirmed: "Confirmed",
  "partially-confirmed": "Partial",
  announced: "Announced",
  reported: "Reported",
  watch: "Watch",
};

const elements = {
  globalSearch: document.querySelector("#global-search"),
  signalSearch: document.querySelector("#signal-search"),
  dateFilter: document.querySelector("#date-filter"),
  sourceFilter: document.querySelector("#source-filter"),
  impactFilter: document.querySelector("#impact-filter"),
  confidenceFilter: document.querySelector("#confidence-filter"),
  statusFilter: document.querySelector("#status-filter"),
  clearFilters: document.querySelector("#clear-filters"),
  filterCount: document.querySelector("#filter-count"),
  refreshButton: document.querySelector("#refresh-button"),
  retryButton: document.querySelector("#retry-button"),
  snapshotNote: document.querySelector("#snapshot-note"),
  loadingState: document.querySelector("#loading-state"),
  errorState: document.querySelector("#error-state"),
  errorMessage: document.querySelector("#error-message"),
  rankingCard: document.querySelector("#ranking-card"),
  signalsBody: document.querySelector("#signals-body"),
  emptyState: document.querySelector("#empty-state"),
  resultSummary: document.querySelector("#result-summary"),
};

const state = {
  dates: [...LOCAL_SNAPSHOT_DATES],
  dataSource: "local",
  lastLoadError: null,
  snapshot: null,
  signals: [],
  selectedDate: LOCAL_SNAPSHOT_DATES[0],
};

async function init() {
  attachEvents();
  state.dates = await loadSnapshotDates();
  state.selectedDate = state.dates[0] || LOCAL_SNAPSHOT_DATES[0];
  populateDates();
  loadSnapshot(state.selectedDate);
}

function populateDates() {
  elements.dateFilter.replaceChildren(
    ...state.dates.map((date) => {
      const option = document.createElement("option");
      option.value = date;
      option.textContent = `${formatDate(date)} - ${formatDate(date)}`;
      return option;
    }),
  );
}

async function loadSnapshotDates() {
  if (!canUseApi()) {
    return [...LOCAL_SNAPSHOT_DATES];
  }

  try {
    const response = await fetch(API_SNAPSHOT_PATH, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`API de snapshots respondio con HTTP ${response.status}`);
    }
    const payload = await response.json();
    if (!Array.isArray(payload.dates) || payload.dates.length === 0) {
      throw new Error("La API de snapshots no devolvio fechas disponibles");
    }
    state.dataSource = "api";
    return payload.dates;
  } catch (error) {
    state.dataSource = "local";
    state.lastLoadError = error;
    return [...LOCAL_SNAPSHOT_DATES];
  }
}

function attachEvents() {
  [
    elements.globalSearch,
    elements.signalSearch,
    elements.sourceFilter,
    elements.impactFilter,
    elements.confidenceFilter,
    elements.statusFilter,
  ].forEach((control) => {
    control.addEventListener("input", render);
    control.addEventListener("change", render);
  });

  elements.dateFilter.addEventListener("change", () => {
    loadSnapshot(elements.dateFilter.value);
  });

  elements.refreshButton.addEventListener("click", () => {
    loadSnapshot(state.selectedDate);
  });

  elements.retryButton.addEventListener("click", () => {
    loadSnapshot(state.selectedDate);
  });

  elements.clearFilters.addEventListener("click", () => {
    elements.globalSearch.value = "";
    elements.signalSearch.value = "";
    elements.sourceFilter.value = "all";
    elements.impactFilter.value = "all";
    elements.confidenceFilter.value = "all";
    elements.statusFilter.value = "all";
    render();
  });
}

async function loadSnapshot(date) {
  state.selectedDate = date;
  elements.dateFilter.value = date;
  showState("loading");

  try {
    const { snapshot, source, error } = await fetchSnapshot(date);
    validateSnapshot(snapshot);
    state.dataSource = source;
    state.lastLoadError = error;
    state.snapshot = snapshot;
    state.signals = snapshot.signals.map(deriveSignal).sort((a, b) => {
      return b.rankingScore - a.rankingScore || a.title.localeCompare(b.title);
    });

    populateSources(state.signals);
    showState("ready");
    render();
  } catch (error) {
    showState("error", error);
  }
}

async function fetchSnapshot(date) {
  if (canUseApi()) {
    try {
      const apiResponse = await fetch(`${API_SNAPSHOT_PATH}/${date}`, {
        cache: "no-store",
      });
      if (!apiResponse.ok) {
        throw new Error(`API de snapshot ${date} respondio con HTTP ${apiResponse.status}`);
      }
      return {
        snapshot: await apiResponse.json(),
        source: "api",
        error: null,
      };
    } catch (error) {
      const localResult = await fetchLocalSnapshot(date);
      return {
        ...localResult,
        error,
      };
    }
  }

  return fetchLocalSnapshot(date);
}

async function fetchLocalSnapshot(date) {
  const response = await fetch(`${LOCAL_SNAPSHOT_PATH}/${date}.json`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Snapshot local ${date} respondio con HTTP ${response.status}`);
  }

  return {
    snapshot: await response.json(),
    source: "local",
    error: null,
  };
}

function canUseApi() {
  return window.location.protocol === "http:" || window.location.protocol === "https:";
}

function validateSnapshot(snapshot) {
  if (!snapshot || snapshot.contractVersion !== "1.0.0") {
    throw new Error("El snapshot no cumple contractVersion 1.0.0");
  }

  if (!Array.isArray(snapshot.signals)) {
    throw new Error("El snapshot no contiene un arreglo signals");
  }
}

function deriveSignal(signal) {
  const impactLevel = signal.impact?.level || "low";
  const evidenceStrength = signal.evidence?.strength || "low";
  const sources = Array.isArray(signal.sources) ? signal.sources : [];
  const sourceBoost = Math.min(sources.length, 3) * 4;
  const impactScore = levelRank[impactLevel] * 20;
  const confidenceScore = levelRank[evidenceStrength] * 8;
  const rankingScore = Math.min(
    96,
    impactScore + confidenceScore + sourceBoost + (statusWeight[signal.status] || 0),
  );

  return {
    ...signal,
    sources,
    impactLevel,
    evidenceStrength,
    confidence: confidencePercent[evidenceStrength] || 38,
    rankingScore,
  };
}

function populateSources(signals) {
  const sourceNames = [...new Set(signals.flatMap((signal) => {
    return signal.sources.map((source) => source.name);
  }))].sort((a, b) => a.localeCompare(b));

  const options = [
    createOption("all", "All Sources"),
    ...sourceNames.map((name) => createOption(name, name)),
  ];

  elements.sourceFilter.replaceChildren(...options);
}

function createOption(value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  return option;
}

function render() {
  if (!state.snapshot) {
    return;
  }

  const filters = getFilters();
  const filteredSignals = state.signals.filter((signal) => matchesFilters(signal, filters));

  elements.filterCount.textContent = String(countActiveFilters(filters));
  elements.signalsBody.replaceChildren(...filteredSignals.map(renderSignalRow));
  elements.emptyState.classList.toggle("is-hidden", filteredSignals.length !== 0);
  elements.resultSummary.textContent = `${filteredSignals.length} de ${state.signals.length} senales`;
  elements.snapshotNote.textContent = buildSnapshotNote(state.snapshot);
}

function getFilters() {
  const search = [elements.globalSearch.value, elements.signalSearch.value]
    .join(" ")
    .trim()
    .toLowerCase();

  return {
    search,
    source: elements.sourceFilter.value,
    impact: elements.impactFilter.value,
    confidence: elements.confidenceFilter.value,
    status: elements.statusFilter.value,
  };
}

function countActiveFilters(filters) {
  return [
    filters.search.length > 0,
    filters.source !== "all",
    filters.impact !== "all",
    filters.confidence !== "all",
    filters.status !== "all",
  ].filter(Boolean).length;
}

function matchesFilters(signal, filters) {
  const searchable = [
    signal.title,
    signal.category,
    signal.action,
    signal.impact?.summary,
    signal.evidence?.summary,
    ...signal.sources.map((source) => source.name),
  ].join(" ").toLowerCase();

  return (
    (!filters.search || searchable.includes(filters.search)) &&
    (filters.source === "all" || signal.sources.some((source) => source.name === filters.source)) &&
    (filters.impact === "all" || signal.impactLevel === filters.impact) &&
    (filters.confidence === "all" || signal.evidenceStrength === filters.confidence) &&
    (filters.status === "all" || signal.status === filters.status)
  );
}

function renderSignalRow(signal, index) {
  const row = document.createElement("article");
  row.className = "ranking-row signal-row";
  row.setAttribute("role", "row");

  row.append(
    cell(rankMarkup(index + 1)),
    cell(scoreMarkup(signal)),
    cell(confidenceMarkup(signal)),
    cell(topicMarkup(signal)),
    cell(signalMarkup(signal)),
    cell(sourcesMarkup(signal.sources)),
    cell(evidenceMarkup(signal)),
    cell(statusMarkup(signal)),
    cell(detectedMarkup(state.snapshot.date)),
    cell(openMarkup(signal)),
  );

  return row;
}

function cell(content) {
  const element = document.createElement("div");
  element.setAttribute("role", "cell");
  element.append(content);
  return element;
}

function rankMarkup(rank) {
  const element = document.createElement("div");
  element.className = "rank";
  element.textContent = String(rank);
  return element;
}

function scoreMarkup(signal) {
  const wrapper = document.createElement("div");
  wrapper.className = "score-wrap";

  const ring = document.createElement("div");
  ring.className = "score-ring";
  ring.style.setProperty("--value", String(signal.rankingScore));
  ring.style.setProperty("--score-color", scoreColor(signal.rankingScore));
  ring.textContent = String(signal.rankingScore);
  ring.setAttribute("aria-label", `Puntaje de impacto ${signal.rankingScore}`);

  wrapper.append(ring);
  return wrapper;
}

function confidenceMarkup(signal) {
  const wrapper = document.createElement("div");
  wrapper.className = "confidence";

  const pill = document.createElement("span");
  pill.className = `pill ${signal.evidenceStrength}`;
  pill.textContent = capitalize(signal.evidenceStrength);

  const percent = document.createElement("span");
  percent.textContent = `${signal.confidence}%`;

  wrapper.append(pill, percent);
  return wrapper;
}

function topicMarkup(signal) {
  const wrapper = document.createElement("div");
  wrapper.className = "topic";

  const title = document.createElement("strong");
  title.textContent = categoryLabels[signal.category] || capitalize(signal.category);

  const category = document.createElement("span");
  category.textContent = signal.category;

  wrapper.append(title, category);
  return wrapper;
}

function signalMarkup(signal) {
  const wrapper = document.createElement("div");

  const title = document.createElement("strong");
  title.className = "signal-title";
  title.textContent = signal.title;

  const summary = document.createElement("div");
  summary.className = "signal-summary";
  summary.textContent = signal.impact?.summary || signal.action;

  wrapper.append(title, summary);
  return wrapper;
}

function sourcesMarkup(sources) {
  const list = document.createElement("div");
  list.className = "source-list";

  sources.slice(0, 2).forEach((source) => {
    const chip = document.createElement("a");
    chip.className = "source-chip";
    chip.href = source.url;
    chip.target = "_blank";
    chip.rel = "noreferrer";

    const type = document.createElement("span");
    type.className = `source-type ${source.sourceType}`;
    type.textContent = source.sourceType.slice(0, 1).toUpperCase();
    type.setAttribute("aria-hidden", "true");

    const name = document.createElement("span");
    name.textContent = source.name;

    chip.append(type, name);
    list.append(chip);
  });

  if (sources.length > 2) {
    const more = document.createElement("span");
    more.className = "source-chip";
    more.textContent = `+${sources.length - 2}`;
    list.append(more);
  }

  return list;
}

function evidenceMarkup(signal) {
  const wrapper = document.createElement("div");
  const count = document.createElement("span");
  count.className = "evidence-count";
  const limitationCount = signal.evidence?.limitations?.length || 0;
  count.textContent = `${Math.max(1, signal.sources.length + limitationCount)} pieces`;
  wrapper.append(count);
  return wrapper;
}

function statusMarkup(signal) {
  const pill = document.createElement("span");
  pill.className = `pill ${signal.status}`;
  pill.textContent = statusLabels[signal.status] || signal.status;
  return pill;
}

function detectedMarkup(date) {
  const wrapper = document.createElement("div");

  const strong = document.createElement("div");
  strong.className = "detected-strong";
  strong.textContent = formatRelativeFromRankDate(date);

  const detail = document.createElement("div");
  detail.className = "detected-detail";
  detail.textContent = formatDate(date);

  wrapper.append(strong, detail);
  return wrapper;
}

function openMarkup(signal) {
  const link = document.createElement("a");
  link.className = "open-button";
  link.href = signal.sources[0]?.url || "#";
  link.target = "_blank";
  link.rel = "noreferrer";
  link.setAttribute("aria-label", `Abrir fuente principal de ${signal.title}`);
  link.textContent = "›";
  return link;
}

function showState(status, error = null) {
  elements.loadingState.classList.toggle("is-hidden", status !== "loading");
  elements.errorState.classList.toggle("is-hidden", status !== "error");
  elements.rankingCard.classList.toggle("is-hidden", status !== "ready");

  if (status === "error") {
    elements.errorMessage.textContent = error?.message || "Error desconocido al cargar el snapshot.";
  }
}

function buildSnapshotNote(snapshot) {
  const origin = state.dataSource === "api"
    ? "API Supabase"
    : "snapshot local";
  const fallback = snapshot.sourceFallback?.used
    ? `Fixture con fallback de fuentes: ${snapshot.sourceFallback.reason}`
    : "Fixture con fuentes principales disponibles.";
  const apiFallback = state.dataSource === "local" && state.lastLoadError
    ? ` | API no disponible: ${state.lastLoadError.message}`
    : "";

  return `Datos: ${origin} ${snapshot.date} | Contrato ${snapshot.contractVersion} | ${fallback}${apiFallback}`;
}

function scoreColor(score) {
  if (score >= 82) {
    return "var(--red)";
  }

  if (score >= 62) {
    return "#f97316";
  }

  return "#eab308";
}

function formatDate(date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function formatRelativeFromRankDate() {
  return "Snapshot";
}

function capitalize(value) {
  if (!value) {
    return "";
  }

  return `${value.slice(0, 1).toUpperCase()}${value.slice(1)}`;
}

init();
