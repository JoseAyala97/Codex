const { jsonResponse, methodNotAllowed, readJsonBody } = require("../src/http-api");
const { validateSnapshot } = require("../src/snapshot-contract");
const {
  getSupabaseConfig,
  hasSupabaseCredentials,
  listSnapshotDates,
  persistSnapshot,
} = require("../src/supabase-rest");

module.exports = async function snapshots(request, response) {
  if (request.method === "GET") {
    return handleListDates(response);
  }

  if (request.method === "POST") {
    return handlePersistSnapshot(request, response);
  }

  return methodNotAllowed(response, ["GET", "POST"]);
};

async function handleListDates(response) {
  const config = getSupabaseConfig();
  if (!hasSupabaseCredentials(config)) {
    return jsonResponse(response, 503, {
      error: "credentials_missing",
      message: "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required server-side.",
    });
  }

  try {
    const dates = await listSnapshotDates(config);
    return jsonResponse(response, 200, {
      dates,
      source: "supabase",
    });
  } catch (error) {
    return jsonResponse(response, 502, {
      error: "supabase_error",
      message: error.message,
    });
  }
}

async function handlePersistSnapshot(request, response) {
  let snapshot;
  try {
    snapshot = await readJsonBody(request);
  } catch {
    return jsonResponse(response, 400, {
      error: "contract_invalid",
      message: "Request body must be valid JSON.",
    });
  }

  const errors = validateSnapshot(snapshot, { requireSourceFallback: true });
  if (errors.length > 0) {
    return jsonResponse(response, 400, {
      error: "contract_invalid",
      errors,
    });
  }

  const dryRun = process.env.AIRADAR_DRY_RUN !== "false";
  if (dryRun) {
    return jsonResponse(response, 200, {
      ok: true,
      dryRun: true,
      date: snapshot.date,
      signalCount: snapshot.signals.length,
      sourceCount: snapshot.signals.reduce((count, signal) => count + signal.sources.length, 0),
    });
  }

  if (process.env.AIRADAR_PERSISTENCE_ENABLED !== "true") {
    return jsonResponse(response, 503, {
      error: "persistence_disabled",
      message: "Set AIRADAR_PERSISTENCE_ENABLED=true to write snapshots.",
    });
  }

  const config = getSupabaseConfig();
  if (!hasSupabaseCredentials(config)) {
    return jsonResponse(response, 503, {
      error: "credentials_missing",
      message: "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required server-side.",
    });
  }

  try {
    const result = await persistSnapshot(config, snapshot);
    return jsonResponse(response, 201, {
      ok: true,
      dryRun: false,
      date: snapshot.date,
      ...result,
    });
  } catch (error) {
    return jsonResponse(response, mapSupabaseStatus(error), {
      error: mapSupabaseError(error),
      message: error.message,
      details: error.payload?.details,
      hint: error.payload?.hint,
    });
  }
}

function mapSupabaseStatus(error) {
  if (error.status === 409) {
    return 409;
  }
  return 502;
}

function mapSupabaseError(error) {
  const message = `${error.message || ""} ${error.payload?.details || ""}`.toLowerCase();
  if (message.includes("duplicate") && message.includes("snapshot_date")) {
    return "snapshot_duplicate";
  }
  if (message.includes("duplicate") && message.includes("signal_slug")) {
    return "signal_duplicate";
  }
  if (message.includes("duplicate") && message.includes("url")) {
    return "source_duplicate";
  }
  return "supabase_error";
}
