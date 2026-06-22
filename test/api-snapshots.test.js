const assert = require("node:assert/strict");
const test = require("node:test");
const snapshotsHandler = require("../api/snapshots");

test("POST /api/snapshots defaults to dry-run without Supabase credentials", async () => {
  const previousDryRun = process.env.AIRADAR_DRY_RUN;
  delete process.env.AIRADAR_DRY_RUN;

  const response = createResponse();
  await snapshotsHandler(
    {
      method: "POST",
      body: buildSnapshot(),
    },
    response,
  );

  restoreEnv("AIRADAR_DRY_RUN", previousDryRun);

  assert.equal(response.statusCode, 200);
  assert.equal(response.payload.ok, true);
  assert.equal(response.payload.dryRun, true);
  assert.equal(response.payload.signalCount, 1);
  assert.equal(response.payload.sourceCount, 1);
});

test("POST /api/snapshots rejects invalid contracts", async () => {
  const response = createResponse();
  await snapshotsHandler(
    {
      method: "POST",
      body: {
        contractVersion: "0.0.0",
      },
    },
    response,
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.payload.error, "contract_invalid");
});

test("GET /api/snapshots reports missing credentials", async () => {
  const oldUrl = process.env.SUPABASE_URL;
  const oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  const response = createResponse();
  await snapshotsHandler({ method: "GET" }, response);

  restoreEnv("SUPABASE_URL", oldUrl);
  restoreEnv("SUPABASE_SERVICE_ROLE_KEY", oldKey);

  assert.equal(response.statusCode, 503);
  assert.equal(response.payload.error, "credentials_missing");
});

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    payload: null,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    end(value) {
      this.payload = JSON.parse(value);
    },
  };
}

function restoreEnv(name, value) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

function buildSnapshot() {
  return {
    contractVersion: "1.0.0",
    date: "2026-06-22",
    generatedAt: "2026-06-22T12:00:00Z",
    query: "Noticias recientes de IA",
    selectionCriteria: ["impacto", "evidencia"],
    sourceFallback: {
      used: false,
    },
    signals: [
      {
        id: "test-signal",
        title: "Test signal",
        category: "product",
        sources: [
          {
            name: "Example",
            url: "https://example.com/news",
            sourceType: "primary",
          },
        ],
        evidence: {
          summary: "Evidence summary",
          strength: "medium",
          limitations: [],
        },
        impact: {
          level: "high",
          summary: "Impact summary",
        },
        action: "Review the source",
        status: "reported",
      },
    ],
  };
}
