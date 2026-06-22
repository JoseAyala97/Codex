function getSupabaseConfig(env = process.env) {
  return {
    url: trimTrailingSlash(env.SUPABASE_URL || ""),
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY || "",
  };
}

function hasSupabaseCredentials(config) {
  return Boolean(config.url && config.serviceRoleKey);
}

async function listSnapshotDates(config) {
  const rows = await supabaseRequest(config, "/rest/v1/airadar_snapshots?select=snapshot_date&order=snapshot_date.desc");
  return rows.map((row) => row.snapshot_date);
}

async function fetchSnapshotByDate(config, date) {
  const rows = await supabaseRequest(
    config,
    `/rest/v1/airadar_snapshots?snapshot_date=eq.${encodeURIComponent(date)}&select=raw_snapshot&limit=1`,
  );
  return rows.length > 0 ? rows[0].raw_snapshot : null;
}

async function persistSnapshot(config, snapshot) {
  const createdSnapshots = await supabaseRequest(config, "/rest/v1/airadar_snapshots?select=id", {
    method: "POST",
    headers: {
      prefer: "return=representation",
    },
    body: JSON.stringify({
      snapshot_date: snapshot.date,
      contract_version: snapshot.contractVersion,
      generated_at: snapshot.generatedAt,
      query: snapshot.query,
      selection_criteria: snapshot.selectionCriteria,
      source_fallback: snapshot.sourceFallback,
      raw_snapshot: snapshot,
    }),
  });

  const snapshotId = createdSnapshots[0]?.id;
  if (!snapshotId) {
    throw new Error("supabase_error: snapshot insert did not return an id");
  }

  const signalRows = snapshot.signals.map((signal) => ({
    snapshot_id: snapshotId,
    signal_slug: signal.id,
    title: signal.title,
    category: signal.category,
    status: signal.status,
    evidence_strength: signal.evidence.strength,
    impact_level: signal.impact.level,
    action: signal.action,
    evidence: signal.evidence,
    impact: signal.impact,
    raw_signal: signal,
  }));

  const createdSignals = await supabaseRequest(config, "/rest/v1/airadar_signals?select=id,signal_slug", {
    method: "POST",
    headers: {
      prefer: "return=representation",
    },
    body: JSON.stringify(signalRows),
  });

  const signalIdsBySlug = new Map(
    createdSignals.map((signal) => [signal.signal_slug, signal.id]),
  );
  const sourceRows = snapshot.signals.flatMap((signal) => {
    const signalId = signalIdsBySlug.get(signal.id);
    return signal.sources.map((source) => ({
      signal_id: signalId,
      name: source.name,
      url: source.url,
      source_type: source.sourceType,
    }));
  });

  if (sourceRows.length > 0) {
    await supabaseRequest(config, "/rest/v1/airadar_signal_sources", {
      method: "POST",
      body: JSON.stringify(sourceRows),
    });
  }

  return {
    snapshotId,
    signalCount: signalRows.length,
    sourceCount: sourceRows.length,
  };
}

async function supabaseRequest(config, path, options = {}) {
  const response = await fetch(`${config.url}${path}`, {
    method: options.method || "GET",
    headers: {
      apikey: config.serviceRoleKey,
      authorization: `Bearer ${config.serviceRoleKey}`,
      "content-type": "application/json",
      ...(options.headers || {}),
    },
    body: options.body,
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = new Error(payload?.message || `Supabase responded with HTTP ${response.status}`);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload || [];
}

function trimTrailingSlash(value) {
  return value.replace(/\/+$/, "");
}

module.exports = {
  fetchSnapshotByDate,
  getSupabaseConfig,
  hasSupabaseCredentials,
  listSnapshotDates,
  persistSnapshot,
};
