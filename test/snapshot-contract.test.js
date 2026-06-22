const assert = require("node:assert/strict");
const test = require("node:test");
const { validateSnapshot } = require("../src/snapshot-contract");

test("validates a complete snapshot for persistence", () => {
  assert.deepEqual(validateSnapshot(buildSnapshot(), { requireSourceFallback: true }), []);
});

test("requires sourceFallback for new persistence", () => {
  const snapshot = buildSnapshot();
  delete snapshot.sourceFallback;

  assert.match(
    validateSnapshot(snapshot, { requireSourceFallback: true }).join("\n"),
    /sourceFallback must be an object/,
  );
});

test("reports duplicate signal and source urls", () => {
  const snapshot = buildSnapshot();
  snapshot.signals.push({ ...snapshot.signals[0] });
  snapshot.signals[0].sources.push({ ...snapshot.signals[0].sources[0] });

  const errors = validateSnapshot(snapshot, { requireSourceFallback: true }).join("\n");

  assert.match(errors, /signal_duplicate: test-signal/);
  assert.match(errors, /source_duplicate: https:\/\/example.com\/news/);
});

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
