const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const CATEGORIES = new Set([
  "model",
  "product",
  "infrastructure",
  "security",
  "policy",
  "research",
  "business",
]);
const SOURCE_TYPES = new Set(["primary", "independent", "analysis"]);
const LEVELS = new Set(["high", "medium", "low"]);
const STATUSES = new Set([
  "confirmed",
  "partially-confirmed",
  "announced",
  "reported",
  "watch",
]);

function validateSnapshot(snapshot, options = {}) {
  const errors = [];
  const requireSourceFallback = options.requireSourceFallback === true;

  if (!isObject(snapshot)) {
    return ["snapshot must be an object"];
  }

  requireString(errors, snapshot.contractVersion, "contractVersion");
  if (snapshot.contractVersion !== "1.0.0") {
    errors.push("contractVersion must be 1.0.0");
  }

  requireString(errors, snapshot.date, "date");
  if (typeof snapshot.date === "string" && !ISO_DATE_PATTERN.test(snapshot.date)) {
    errors.push("date must use YYYY-MM-DD");
  }

  requireString(errors, snapshot.generatedAt, "generatedAt");
  if (typeof snapshot.generatedAt === "string" && Number.isNaN(Date.parse(snapshot.generatedAt))) {
    errors.push("generatedAt must be an ISO date-time");
  }

  requireString(errors, snapshot.query, "query");

  if (!Array.isArray(snapshot.selectionCriteria) || snapshot.selectionCriteria.length === 0) {
    errors.push("selectionCriteria must contain at least one item");
  } else {
    snapshot.selectionCriteria.forEach((criterion, index) => {
      requireString(errors, criterion, `selectionCriteria[${index}]`);
    });
  }

  if (requireSourceFallback || Object.hasOwn(snapshot, "sourceFallback")) {
    validateSourceFallback(errors, snapshot.sourceFallback);
  }

  if (!Array.isArray(snapshot.signals) || snapshot.signals.length === 0) {
    errors.push("signals must contain at least one item");
  } else {
    validateSignals(errors, snapshot.signals);
  }

  return errors;
}

function validateSourceFallback(errors, sourceFallback) {
  if (!isObject(sourceFallback)) {
    errors.push("sourceFallback must be an object");
    return;
  }

  if (typeof sourceFallback.used !== "boolean") {
    errors.push("sourceFallback.used must be a boolean");
  }

  if (sourceFallback.used === true) {
    requireString(errors, sourceFallback.reason, "sourceFallback.reason");
  }

  if (
    sourceFallback.cacheGeneratedAt !== undefined &&
    (typeof sourceFallback.cacheGeneratedAt !== "string" ||
      Number.isNaN(Date.parse(sourceFallback.cacheGeneratedAt)))
  ) {
    errors.push("sourceFallback.cacheGeneratedAt must be an ISO date-time");
  }
}

function validateSignals(errors, signals) {
  const signalIds = new Set();

  signals.forEach((signal, index) => {
    const path = `signals[${index}]`;
    if (!isObject(signal)) {
      errors.push(`${path} must be an object`);
      return;
    }

    requireString(errors, signal.id, `${path}.id`);
    if (typeof signal.id === "string") {
      if (!SLUG_PATTERN.test(signal.id)) {
        errors.push(`${path}.id must be a stable slug`);
      }
      if (signalIds.has(signal.id)) {
        errors.push(`signal_duplicate: ${signal.id}`);
      }
      signalIds.add(signal.id);
    }

    requireString(errors, signal.title, `${path}.title`);
    requireEnum(errors, signal.category, CATEGORIES, `${path}.category`);
    requireEnum(errors, signal.status, STATUSES, `${path}.status`);
    requireString(errors, signal.action, `${path}.action`);

    validateEvidence(errors, signal.evidence, `${path}.evidence`);
    validateImpact(errors, signal.impact, `${path}.impact`);
    validateSources(errors, signal.sources, `${path}.sources`);
  });
}

function validateEvidence(errors, evidence, path) {
  if (!isObject(evidence)) {
    errors.push(`${path} must be an object`);
    return;
  }

  requireString(errors, evidence.summary, `${path}.summary`);
  requireEnum(errors, evidence.strength, LEVELS, `${path}.strength`);

  if (!Array.isArray(evidence.limitations)) {
    errors.push(`${path}.limitations must be an array`);
    return;
  }

  evidence.limitations.forEach((limitation, index) => {
    requireString(errors, limitation, `${path}.limitations[${index}]`);
  });
}

function validateImpact(errors, impact, path) {
  if (!isObject(impact)) {
    errors.push(`${path} must be an object`);
    return;
  }

  requireEnum(errors, impact.level, LEVELS, `${path}.level`);
  requireString(errors, impact.summary, `${path}.summary`);
}

function validateSources(errors, sources, path) {
  if (!Array.isArray(sources) || sources.length === 0) {
    errors.push(`${path} must contain at least one source`);
    return;
  }

  const sourceUrls = new Set();
  sources.forEach((source, index) => {
    const sourcePath = `${path}[${index}]`;
    if (!isObject(source)) {
      errors.push(`${sourcePath} must be an object`);
      return;
    }

    requireString(errors, source.name, `${sourcePath}.name`);
    requireString(errors, source.url, `${sourcePath}.url`);
    if (typeof source.url === "string") {
      try {
        new URL(source.url);
      } catch {
        errors.push(`${sourcePath}.url must be a valid URL`);
      }

      if (sourceUrls.has(source.url)) {
        errors.push(`source_duplicate: ${source.url}`);
      }
      sourceUrls.add(source.url);
    }
    requireEnum(errors, source.sourceType, SOURCE_TYPES, `${sourcePath}.sourceType`);
  });
}

function requireString(errors, value, path) {
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${path} must be a non-empty string`);
  }
}

function requireEnum(errors, value, allowed, path) {
  if (!allowed.has(value)) {
    errors.push(`${path} has unsupported value`);
  }
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

module.exports = {
  validateSnapshot,
};
