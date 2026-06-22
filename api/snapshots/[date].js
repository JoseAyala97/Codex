const { jsonResponse, methodNotAllowed } = require("../../src/http-api");
const {
  fetchSnapshotByDate,
  getSupabaseConfig,
  hasSupabaseCredentials,
} = require("../../src/supabase-rest");

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

module.exports = async function snapshotByDate(request, response) {
  if (request.method !== "GET") {
    return methodNotAllowed(response, ["GET"]);
  }

  const date = request.query?.date;
  if (typeof date !== "string" || !ISO_DATE_PATTERN.test(date)) {
    return jsonResponse(response, 400, {
      error: "invalid_date",
      message: "Snapshot date must use YYYY-MM-DD.",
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
    const snapshot = await fetchSnapshotByDate(config, date);
    if (!snapshot) {
      return jsonResponse(response, 404, {
        error: "snapshot_not_found",
        date,
      });
    }
    return jsonResponse(response, 200, snapshot);
  } catch (error) {
    return jsonResponse(response, 502, {
      error: "supabase_error",
      message: error.message,
      details: error.payload?.details,
      hint: error.payload?.hint,
    });
  }
};
