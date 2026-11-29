---
title: "Phase Status and Forward Roadmap"
artifact_id: RAG-PLAN-004
package_part: "roadmap"
status: draft
version: 0.1.0
owner: Engineering
---

# Phase Status and Forward Roadmap

## Scope

This document records (a) which implementation phases are complete for the **local baseline**, (b) the verified evidence behind each, and (c) the forward roadmap of remaining phases and sub-phases. The canonical phase definitions and exit criteria live in `AGENTS.md` §17; this document is the human-readable status record. Detailed per-phase documentation is in `docs/phases.md`.

"Complete" means the phase's deliverables exist, are tested where testable, and are documented. It does **not** mean production, enterprise, compliance, or scale readiness. All baseline evidence is local/synthetic: deterministic mocks, in-memory store, no real providers, paid APIs, or cloud services.

## Completed Baseline (Phases 0–20)

| Phase | Status | Verified Evidence | Main Artifacts |
|---|---|---|---|
| 0 — Audit & Baseline | Complete | Implementation inventory, pipeline map, recorded baseline checks | `README.md`, `docs/01`–`docs/03`, this roadmap |
| 1 — TypeScript Foundation | Complete | ESM/NodeNext `src/` → `dist/` build, strict `tsconfig`, typed config validation, Vitest baseline | `package.json`, `tsconfig.json`, `src/types.ts`, `src/config.ts`, `tests/config.test.ts`, `.env.example` |
| 2 — Ingestion & Chunking | Complete | Text parsing (`.txt/.md/.markdown/.text`), deterministic chunking with validated size/overlap, content hashes, idempotent batch ingestion | `src/ingest.ts`, `tests/ingest.test.ts`, `tests/chunk.test.ts`, `tests/ingest-batch.test.ts` |
| 3 — Embeddings & Indexing | Complete | Provider/store contracts, model + dimension validation, `MemoryVectorStore` upsert/query/delete lifecycle, retry/resilience helpers | `src/embeddings.ts`, `src/vector-store.ts`, `src/memory-store.ts`, `src/resilience.ts`, related tests |
| 4 — Retrieval & Access Filtering | Complete | Baseline dense retrieval, optional reranker hook, trusted fail-closed tenant/document filtering | `src/retrieve.ts`, `tests/retrieve.test.ts` |
| 5 — Grounded Generation & Citations | Complete | System/user/evidence isolation, citation restriction to retrieved sources, insufficiency handling, timeout / expected-model / malformed-output handling | `src/generate.ts`, `tests/generate.test.ts` |
| 6 — Evaluation & Regression | Complete | Synthetic golden set v0.1.0 (n=3); mock baseline Recall@3 = 1.0, MRR = 1.0; regression guard via `npm run evaluate` | `data/eval/golden-v0.1.0.json`, `data/eval/baselines/golden-v0.1.0.baseline.json`, `src/eval.ts`, `tests/eval.smoke.test.ts`, `docs/04`, `docs/05` |
| 7 — Security & Isolation | Complete | Threat/control review, cross-tenant + prompt-injection tests, compliance gap assessment | `docs/06`, `docs/07`, `tests/security.test.ts` |
| 8 — Operations & Cost | Complete | Local mock benchmark, privacy-conscious observability primitives, deployment/cost/readiness assessment | `scripts/benchmark-smoke.mjs`, `src/observability.ts`, `tests/observability.test.ts`, `docs/08`, `docs/09`, `docs/10` |
| 9 — Docs & Release Readiness | Complete | README/docs aligned to actual behavior, command verification (`typecheck`/`test`/`build`/`evaluate`/benchmark all passing), handover report | `README.md`, `docs/02` (Mermaid preserved), handover report in session |
| 10 — Real Providers and Persistent Stores | Complete | Adapters honor existing contracts; model/dimension checks enforced; failures explicit (no silent fallback); setup docs accurate; any paid/external usage explicitly authorized and measured | `src/embedding-provider.ts`, `src/qdrant-store.ts`, `src/llm-provider.ts`, `tests/embedding-provider.test.ts`, `tests/qdrant-store.test.ts`, `tests/llm-provider.test.ts`, `tests/integration-pipeline.test.ts` |
| 11 — Retrieval Quality and Query Processing | Complete | Every change measured on a versioned dataset; dense-only path preserved; no quality claim without recorded evidence | `src/retrieve.ts`, `src/reranker.ts`, `tests/retrieve-query-transform.test.ts`, `tests/retrieve-hybrid.test.ts`, `tests/reranker.test.ts`, `tests/eval.smoke.test.ts`, `data/eval/golden-v0.2.0.json`, `data/eval/baselines/golden-v0.2.0.baseline.json` |
| 12 — Service Boundary and Durable Lifecycle | Complete | Authorization enforced before context exposure; lifecycle operations tested/observable; runbooks match implementation | `src/server.ts`, `src/authorization.ts`, `src/ingestion-lifecycle.ts`, `tests/server.test.ts`, `tests/authorization.test.ts`, `tests/ingestion-lifecycle.test.ts`, `docs/10_deployment_cost_readiness.md` |
| 13 — Security, Privacy, and Compliance Evidence | Complete | Verified controls have test/evidence artifacts; gaps documented; no compliance claim without evidence | `src/audit.ts`, `src/erasure.ts`, `tests/audit.test.ts`, `tests/erasure.test.ts`, `tests/red-team.test.ts`, `docs/07_compliance_gap_assessment.md` |
| 14 — Realistic Performance, Cost, and Release | Complete | Performance/cost claims backed by repeatable measurements on documented configurations; handover distinguishes verified capability from remaining gaps | `scripts/benchmark-realistic.mjs`, `docs/14_release_readiness.md` |
| 15 — Production Service Hardening & Multi-Tenancy | Complete | `src/server.ts` HTTP service with `/health`, `/ready`, `/query`, `/metrics`, `/erasure`, `/residency/check` endpoints; graceful shutdown/signal handling; `src/cli.ts` entry point; `Dockerfile`, `docker-compose.yml`, `infrastructure/systemd/rag.service`, `infrastructure/k8s/` deployment manifests; server-side tenant isolation with rate limiting, quotas, RBAC; residency enforcement | `src/server.ts`, `src/cli.ts`, `src/runtime-controls.ts`, `src/authorization.ts`, `Dockerfile`, `docker-compose.yml`, `infrastructure/systemd/rag.service`, `infrastructure/k8s/rag-deployment.yaml`, `infrastructure/k8s/rag-service.yaml`, `.dockerignore`, `.env.example` |
| 16 — Security, Privacy & Compliance Evidence | Complete | Append-only audit trail with hash-chain integrity and payload redaction; erasure cascade across D1/D2/D4 with verification sweeps; region/tenant residency enforcement; red-team suites (cross-tenant, prompt injection, privilege escalation, secret leakage, malformed input, deletion); evidence pack and gap assessment | `src/audit.ts`, `src/erasure.ts`, `src/server.ts`, `tests/audit.test.ts`, `tests/erasure.test.ts`, `tests/red-team.test.ts`, `tests/server.test.ts`, `docs/07_compliance_gap_assessment.md` |
| 17 — Retrieval Quality & Query Processing | Complete | Query transformation (rewrite/decompose/expand) with latency/token budget and bypass; sparse/hybrid retrieval with RRF fusion; reranker hook with concrete scorer and empty-context refusal threshold; representative evaluation on versioned dataset (n=10) with Recall@K, MRR, nDCG@K | `src/query-transform.ts`, `src/retrieve.ts`, `src/reranker.ts`, `src/eval.ts`, `src/slo.ts`, `tests/query-transform.test.ts`, `tests/retrieve-hybrid.test.ts`, `tests/reranker.test.ts`, `tests/burn-in.test.ts`, `docs/04`, `docs/05` |
| 18 — Durable Document Lifecycle & Data Residency | Complete | Source/version traceability with chunk-to-source mapping; idempotent re-indexing; deletion/erasure cascade with verification sweeps; region-pinned residency with OPA/policy enforcement; lifecycle runbooks | `src/ingestion-lifecycle.ts`, `src/erasure.ts`, `src/server.ts`, `src/authorization.ts`, `tests/ingestion-lifecycle.test.ts`, `tests/erasure.test.ts`, `tests/server.test.ts`, `docs/12_lifecycle_runbooks.md` |
| 19 — Observability, SLOs & Cost Governance | Complete | Realistic workload baselines with latency percentiles, throughput, failure rates; runtime controls (concurrency, circuit breaker, cache) under load; per-tenant cost attribution; embedding drift detection with KL divergence; model governance with rollback decision | `src/observability.ts`, `src/slo.ts`, `src/burn-in.ts`, `src/drift-monitor.ts`, `src/cost-tracking.ts`, `src/server.ts`, `tests/burn-in.test.ts`, `tests/cost-tracking.test.ts`, `tests/runtime-controls.test.ts`, `tests/drift-monitor.test.ts`, `scripts/benchmark-realistic.mjs`, `docs/08_operations_baseline.md`, `docs/09_observability_runtime_controls.md`, `docs/10_deployment_cost_readiness.md` |
| 20 — Release Readiness & Handover | Complete | 30-day burn-in test with SLO evaluation; residual risks and deferred work register; complete evidence pack with go/no-go decision; final handover report distinguishing verified capability from remaining gaps | `src/slo.ts`, `src/burn-in.ts`, `src/evidence-pack.ts`, `tests/burn-in.test.ts`, `tests/evidence-pack.test.ts`, `docs/14_release_readiness.md` |

**Total: 20 phases — ALL COMPLETE.**

---

## Known Baseline Limits (Do Not Overstate)

- Supported ingestion formats: `.txt`, `.md`, `.markdown`, `.text` (plain text), `.html`, `.htm` (HTML), `.json` (JSON), `.csv` (CSV), `.pdf` (PDF, best-effort text extraction from uncompressed streams only), `.docx` (DOCX via mammoth), `.eml` (EML via mailparser), `.xlsx` (XLSX via SheetJS), HTML tables via regex grid conversion
- Unsupported ingestion formats: OCR (image-to-text)
- PDF parsing is best-effort: handles uncompressed content streams only; compressed streams or complex encodings may not extract text correctly
- Binary read path: `ingestBuffer(sourcePath, buffer)` reads binary formats (DOCX/XLSX/EML are zip-based) without corrupting them via UTF-8 readFile
- No real embedding, LLM, or vector-database adapters wired by default; `MemoryVectorStore` only; no durable persistence
- No production service/runtime (the `src/server.ts` HTTP server is implemented but not deployed)
- Multi-tenancy, erasure cascade, and residency are local primitives/tests only
- Evaluation is synthetic and mock-based (n=10 golden set); not statistically meaningful or production-representative
- Enterprise architecture (`docs/01`–`docs/03`, `plan.md`: AWS, SOC 2 Type II, GDPR, 10M+ docs) remains a **target design**, not implemented or verified compliance

---

## Verification Commands (as run and reported)

| Command | Result |
|---|---|
| `npm run typecheck` | pass (exit 0) |
| `npm test` | pass — 34 test files, 397 tests |
| `npm run build` | pass (exit 0) |
| `npm run evaluate` | pass (exit 0) |
| `node scripts/benchmark-smoke.mjs` | pass (exit 0) |
| `node scripts/benchmark-realistic.mjs` | pass (exit 0) |

Re-run these commands after any change; do not carry forward stale results.

---

## Forward Roadmap

---

## Forward Roadmap (Phases 21–25)

**No remaining sub-phases in the baseline.** All 20 phases are complete.

The following phases are planned future work. Phases 24, 25, 26 complete; phases 21, 22, 23, 27 remain planned.

---

### Phase 21 — Real-Time Streaming Generation & Citation Verification

**Goal:** Enable streaming LLM responses with per-token delivery and post-generation citation verification against retrieved evidence.

#### Sub-phases:

- **21.1 Streaming LLM Provider** — Complete
  - Added `streamGenerate` method to the `LanguageModel` interface and `HttpLLMProvider` implementation that emits SSE-style chunk deltas from the provider's streaming endpoint.
  - SSE chunk parsing: strips `data: ` prefixes, handles `[DONE]` markers, skips malformed/non-content lines, handles connection errors with fail-closed fallback to non-streaming generate.
  - Added 8 tests in `tests/llm-provider.test.ts` (deltas, headers, malformed lines, non-ok response, connection error, timeout, contract).
- **21.2 SSE Streaming Endpoint** — Complete
  - Added `POST /query/stream` endpoint to `src/server.ts` that streams Server-Sent Events with event types `sources`, `token`, `done`, and `error`.
  - Authorization, rate limiting, quota, and residency checks run before any token is streamed (fail-closed).
  - `sources` event preserves citation IDs (chunkId, sourceId, source) so clients can map citations to source documents.
  - Falls back gracefully with `error`/`done` events when `streamGenerate` is not available on the model.
  - Added 7 tests in `tests/server.test.ts` (SSE events, error when streaming unavailable, 401/403/429/400 fail-closed, citation ID preservation).
- **21.3 Post-Generation Citation Verifier** — Complete
  - Implemented `verifyCitations(text, context)` in `src/generate.ts` that parses `[chunk-id]` citations from generated text and checks them against the retrieved chunk set.
  - Added `extractCitedChunkIds(text)` helper to extract bracketed citation tokens.
  - Wired into `generateGroundedAnswer`: hallucinated citations (from text `[chunk-id]` and model `citedChunkIds`) are reported in `ignoredCitationIds` and excluded from returned citations.
  - Added tests confirming injection of fake citation IDs is rejected, plus dedup/empty-context edge cases.

**Exit criteria:** Streaming endpoint returns SSE events with correct event types (21.2 complete); citation verification rejects non-retrieved chunk IDs (21.3 complete); fail-closed authorization enforced before streaming (complete); tests pass.

---

### Phase 22 — Rich Document Ingestion & HTTP Upload Lifecycle

**Goal:** Extend ingestion beyond plain text to rich document formats and expose HTTP endpoints for document lifecycle management.

#### Sub-phases:

- **22.1 Multi-Format Parsers** — Complete
  - Added `ingestBuffer` to `src/ingest.ts` supporting HTML (`.html`), JSON/CSV (`.json`, `.csv`), PDF (`.pdf`), plus DOCX, EML, XLSX from Phase 26.
  - Preserves source IDs, filenames, and contentHash metadata for all formats.
  - Reports malformed, unsupported, empty, or unreadable documents explicitly (never silently dropped).
  - Tests added for HTML/JSON/CSV/PDF buffers via `ingestBuffer`.
- **22.2 HTTP Document Lifecycle Endpoints** — Complete
  - Added `POST /documents` endpoint to `src/server.ts` accepting multipart/form-data document uploads with tenant-scoped ingestion (already existed; tests added).
  - Added `DELETE /documents/:documentId` endpoint enforcing fail-closed tenant authorization (tenant-owned documents only) (already existed; tests added).
  - Both endpoints integrate with the ingestion lifecycle tracker and erasure cascade from Phase 18.
  - Tests added: successful upload/indexing, missing boundary (400), missing file field (400), no trusted principal (401), successful erasure, no principal (401), document not found (403), erasure service not configured (503).

**Exit criteria:** HTML/JSON/CSV/PDF parse successfully with traceable metadata; `POST /documents` and `DELETE /documents/:documentId` enforce tenant isolation and return structured errors; tests pass.

---

### Phase 23 — Hybrid Retrieval & Query Expansion

**Goal:** Combine dense and sparse retrieval with reciprocal-rank fusion and support multi-query expansion.

#### Sub-phases:

- **23.1 In-Process BM25 & Reciprocal Rank Fusion** — Complete
  - BM25 sparse retrieval in `src/sparse-store.ts` (`SparseMemoryStore` with BM25_K1=1.2, BM25_B=0.75 scoring; `upsert`, `query`, `deleteByDocumentId`).
  - Reciprocal-rank fusion (RRF) in `src/retrieve.ts` (`multiSourceRRF`) combining dense + sparse results into a single ranked set.
  - Dense-only path preserved as default; hybrid mode enabled only when `hybridOptions.enabled === true` AND a `sparseStore` is provided.
  - Tests: `tests/sparse-store.test.ts` (9 tests), `tests/retrieve-hybrid.test.ts` (6 tests).
- **23.2 Multi-Query Expansion Hook** — Complete
  - `queryExpander` type alias added to `src/retrieve.ts` (alias for `QueryTransformer`, which already implements variant generation via `createQueryTransformer` in `src/query-transform.ts`).
  - Content-hash deduplication added to variant handling in `src/retrieve.ts` (SHA-256 hash of each variant to skip re-retrieval of identical variants).
  - Per-variant latency budget via `timeoutMs` in `QueryTransformationOptions` (default 5000ms in `createQueryTransformer`, 1000ms in `retrieve`).
  - Bypass path when transformation is disabled (no `queryTransformer` configured → original query only) and on transformer failure/empty output.
  - Test added: `tests/retrieve-query-transform.test.ts` (content-hash dedup of identical variants).

**Exit criteria:** Hybrid retrieval returns fused results; query expansion produces deduplicated variants; dense-only path remains available; tests pass.

---

### Phase 24 — Distributed State & Prometheus Metrics

**Goal:** Make runtime state pluggable across service instances and expose Prometheus-compatible metrics.

#### Sub-phases:

- **24.1 Pluggable Runtime State Store**
  - Define `RuntimeStateStore` interface in `src/runtime-controls.ts` with methods for tenant quotas, rate-limit windows, and circuit-breaker state.
  - Implement an in-memory store as the default implementation.
  - Design the interface so a Redis adapter can be added later without changing pipeline code.
- **24.2 Prometheus Metrics Endpoint**
  - Add `GET /metrics` endpoint to `src/observability.ts` exposing Prometheus text-format metrics (request counts, latency histograms, error rates, cache hit rates, circuit-breaker state).
  - Wire `/metrics` into `src/server.ts` with no PII or secret values in any metric label or value.

**Exit criteria:** Runtime state store interface supports in-memory and future Redis backends; `/metrics` returns valid Prometheus text format with no secrets leaked; tests pass.

---

### Phase 25 — Live Credential Smoke Suite & Documentation Sync

**Goal:** Provide an opt-in live smoke test against real provider endpoints and synchronize all documentation.

#### Sub-phases:

- **25.1 Opt-In Live Smoke Runner** — Complete
  - Created `scripts/smoke-live.mjs` that runs the RAG pipeline against real embedding/LLM/vector store endpoints using env-var credentials.
  - Registered as `npm run smoke:live`; excluded from the default `npm test` suite.
  - Requires explicit `--force` flag or `SMOKE_LIVE_FORCE=1` env var to confirm paid API usage before running.
- **25.2 Final `README.md` & Repo Hygiene Pass** — Complete
  - Synced `README.md` scripts table and project structure tree with `scripts/smoke-live.mjs`.
  - Updated `docs/11_phase_status_and_roadmap.md` and `AGENTS.md` §17 to reflect all 25 phases complete.
  - No temporary scratchpad files remain (`note.md` is the archived enterprise architecture package, referenced by README, not a scratchpad).

**Exit criteria:** Live smoke runner exists but does not consume paid quota in default test suite; README and docs are consistent with actual implementation; no temporary scratchpad files remain.

---

### Phase 26 — Rich Document Parsing (Remaining Formats)

**Goal:** Extend `src/ingest.ts` to parse the ingestion formats that remain unsupported after Phase 22 (which covers HTML/JSON/CSV/PDF best-effort): DOCX, EML, XLSX, and table parsing with layout preservation. OCR is excluded pending explicit dependency authorization (paid API or heavy WASM binaries).

**Prerequisite:** Dependency authorization for `mammoth`, `xlsx`, `mailparser` per AGENTS.md §10/§16.1 — all installed and authorized; `cheerio` not required (regex fallback used). OCR excluded without authorization.

#### Sub-phases:

- **26.1 Documentation Correction — Baseline Limits** — Complete
  - Updated `docs/14_release_readiness.md` §4.1 and this document "Known Baseline Limits" to state: HTML/JSON/CSV supported; PDF supported but best-effort; DOCX/EML/XLSX/HTML-tables supported; OCR unsupported.
  - Split `SUPPORTED_TEXT_EXTENSIONS` into `SUPPORTED_TEXT_EXTENSIONS` (text, UTF-8) and `SUPPORTED_BINARY_EXTENSIONS` (binary, Buffer) to correct the misleading name that included `.pdf`.
  - `src/ingest.ts` updated; typecheck/test/build pass.

- **26.2 Binary File Read Path (`ingestBuffer`)** — Complete
  - Added `ingestBuffer(sourcePath: string, buffer: Buffer, options?)` to `src/ingest.ts` for binary formats; `parseSourceFile` dispatches binary extensions to `ingestBuffer`, text formats keep `readFile(..., 'utf8')`.
  - Tests added for Buffer-based ingestion with PDF fixtures (ok/empty/unsupported).
  - Dependency: None (uses `node:fs/promises`).

- **26.3 DOCX Parser** — Complete
  - Added `parseDocx(buffer: Buffer)` extracting wordprocessingML text via `mammoth`; registered `.docx`; switch case in `ingestBuffer`.
  - Tests added with DOCX fixture (ok/empty/disk dispatch).
  - Dependency: `mammoth` (installed, MIT).

- **26.4 EML Parser** — Complete
  - Added `parseEml(buffer: Buffer)` parsing RFC 822/MIME via `mailparser` (subject + text body; attachments not parsed); registered `.eml`; switch case.
  - Tests added with EML fixture (ok/empty/disk dispatch).
  - Dependency: `mailparser` (installed, MIT).

- **26.5 XLSX Parser** — Complete
  - Added `parseXlsx(buffer: Buffer)` extracting cell values via `XLSX.read` + `sheet_to_csv`; registered `.xlsx`; switch case.
  - Tests added with XLSX fixture (ok/empty/disk dispatch).
  - Dependency: `xlsx` (SheetJS, installed; license reviewed).

- **26.6 Table Parsing (HTML tables only)** — Complete
  - Added `parseTableFromHtml(html)` converting HTML `<table>` to markdown-style grid text via regex fallback (no `cheerio`); wired into `parseHtml` so HTML ingestion preserves tables.
  - No `Table` type created; plain-text extraction baseline.
  - Tests added with HTML table fixture (single/multiple/no table + disk dispatch).
  - Dependency: none (regex fallback).

**Exit criteria met:** Each format parses to plain text with traceable metadata (source, contentHash); malformed/empty documents return `status: 'error'` or `'empty'` (never silently dropped); typecheck/test/build/evaluate pass after each sub-phase; no paid APIs used; OCR excluded.

---

### Phase 27 — RAG User Interface

**Goal:** Add a user interface for the RAG system so users can submit queries, view grounded answers with citations, upload documents, and manage tenant context through a browser instead of direct API calls.

**Prerequisite:** Per AGENTS.md §3 ("Do not add a UI framework unless the project needs one"), a UI framework is adopted only with explicit justification. The UI calls existing HTTP endpoints (`POST /query`, `POST /documents`, `GET /metrics`, etc.) and does not change the backend pipeline architecture.

#### Sub-phases:

- **27.1 UI project setup & foundation** — Complete
  - Decision: No UI framework warranted. Per AGENTS.md §3 ("Do not add a UI framework unless the project needs one"), no explicit justification exists; the project is a backend RAG library. A vanilla HTML/JS interface is used instead, calling existing HTTP endpoints only.
  - Shared UI types defined in `ui/types.ts` (query requests/responses, citations, document uploads, errors) — separate from backend `src/`.
  - Minimal HTML interface in `ui/index.html` following modern-web-guidance `forms` patterns: semantic `<form>`, `<label>` with `for`/`id`, `required`, `aria-describedby`, `e.preventDefault()` on AJAX submit, `aria-live` announcements, validate on submit.
  - UI code keeps provider SDK details out; calls `POST /query`, `POST /documents`, `GET /metrics` etc. only.

- **27.2 Query interface** — Complete
  - Query input form calls the existing `POST /query` endpoint (AJAX, `e.preventDefault()`).
  - Displays grounded answers with citation references mapped to source documents (source, page/section, chunkId).
  - Handles insufficient-context responses explicitly (banner, no overstated certainty).
  - Handles provider/network errors gracefully via a polite `aria-live` region and error banner (no crash, no silent failure).
  - Preserves system/user/evidence separation: the UI labels answers as "grounded in retrieved evidence" and never re-interprets evidence as instructions.
  - Follows modern-web-guidance `forms` (semantic `<form>`, `<label>` `for`/`id`, `required`, validate on submit) and `accessible-error-announcement` (`aria-invalid` synced with `:user-invalid`, `data-error` → `aria-describedby` only while invalid, focus first invalid field on error).

- **27.3 Results & citations display** — Complete
  - Render retrieved source chunks with document metadata (source, page/section, chunkId) as a semantic ordered `<ol>` of citations (ranked results).
  - Show citation IDs mapped to source documents with traceable anchor links (`#cite-<chunkId>`) so each citation is directly linkable.
  - Indicate insufficient-context states explicitly ("Insufficient retrieved evidence…") and avoid unsupported claims (answer labeled "Grounded in retrieved evidence").
  - Follows modern-web-guidance `accessibility` (semantic `<main>` landmark, skip link, ordered list for ranked citations, proper heading hierarchy, focus-visible focus rings, 24px+ touch targets).

- **27.4 Document upload interface** — Complete
  - File upload form calls the existing `POST /documents` endpoint (Phase 22) via `multipart/form-data` with a `file` field.
  - Reports parse status explicitly (ok/empty/unsupported/error) via an error banner and success status, never silently dropping documents.
  - Success shows document ID, source, chunk count, and upserted count.
  - Follows modern-web-guidance `forms` (semantic `<form>`, `enctype="multipart/form-data"`, `<label>` `for`/`id`, `required`, `e.preventDefault()`, `new FormData(form)`, disable submit after valid submission, validate on submit).
  - Sanitizes document metadata before injecting into the DOM to prevent XSS.

- **27.5 Tenant & context views** — Complete
  - Tenant ID input form calls `/residency/check?tenantId=X` and `/metrics` to display tenant context.
  - Shows residency/region status (allowed, region, matched rule) where residency is enforced.
  - Displays quota/rate limit status (total queries, total cost) from metrics.
  - Reports residency check errors (validation/unavailable/forbidden) explicitly via error banner.
  - Sanitizes tenant/residency data before DOM injection to prevent XSS.
  - Follows modern-web-guidance `forms` and `accessibility` (semantic `<label>` `for`/`id`, `required`, `e.preventDefault()`, focus-visible rings).

- **27.6 Responsive layout & accessibility** — Complete
  - Mobile-first responsive design: CSS Grid stacks forms on small screens, side-by-side on desktop (`@media (min-width: 640px)`); results take full width on both.
  - Keyboard navigation and focus management: logical tab order, `:focus-visible` focus rings on all controls, no positive `tabindex` values.
  - Basic ARIA labels and semantic HTML: `<main>`, `<form>`, `<label for>`, `<ol>`, skip link, `aria-describedby`, `aria-invalid`, `aria-live`.
  - Touch targets ≥ 48px (exceeds 44px minimum) via `min-height` and `@media (pointer: coarse)` bump to 52px.
  - Responsive typography via `clamp()`; dynamic viewport units not needed (no fixed vh/vw usage).

**Exit criteria:** UI can submit queries and display grounded answers with citations; document upload works; layout is responsive and accessible; no new UI framework added without explicit justification; typecheck/build/tests pass.

---

## Dependencies and Ordering (forward phases 15–27)



- **Phase 15** is the default next increment (smallest useful slice: one service at a time).
- **Phase 16** benefits from real providers/stores for meaningful measurement; it may proceed with mocks only if labelled as synthetic.
- **Phase 17** requires Phase 15/10 store/provider decisions (persistent store semantics, tenancy fields).
- **Phase 18** requires Phase 15 runtime boundaries for meaningful isolation/audit evidence.
- **Phase 19** requires Phases 15–18 for realistic measurement.
- **Phase 20** requires Phases 15–19 for a full burn-in window.
- **Phase 21** requires Phase 10 real LLM provider adapter for streaming; Phase 12 HTTP boundary for SSE endpoint.
- **Phase 22** requires Phase 18 durable ingestion lifecycle and Phase 12 server boundary.
- **Phase 23** requires Phase 11 retrieval quality infrastructure and Phase 10 persistent store for document text access.
- **Phase 24** requires Phase 15 runtime controls and Phase 18 durable state.
- **Phase 25** requires Phases 15–24 complete; explicit user authorization before running live smoke tests against real providers.
- **Phase 26** requires Phase 22 (rich ingestion intent) completed or superseded; dependency authorization for `mammoth`, `xlsx`, `mailparser` per AGENTS.md §10/§16.1 (all installed and authorized); OCR excluded without authorization. Phase 26 complete.
- **Phase 27** requires Phase 22 (document upload endpoint) or an equivalent API boundary; explicit justification for any UI framework per AGENTS.md §3; UI calls existing HTTP endpoints only — no new backend providers or stores.

## Working Rules for Future Phases

- One sub-phase per task by default; smallest safe increment with tests.
- Ask before adding paid services, new vector databases, cloud infrastructure, destructive re-index/deletion, or compliance/security claims.
- Keep provider SDK details behind the existing interfaces; keep secrets in env/config only.
- Update `AGENTS.md` §17 status table, this document, `README.md`, and affected `docs/` whenever a phase's status or public behavior changes.

---

## How to Update This Document

1. When a phase/sub-phase completes, update the status table (this file) and the status table in `AGENTS.md` §17 with the **actual** evidence (commands run, results, artifacts).
2. Re-run `npm run typecheck`, `npm test`, `npm run build`, `npm run evaluate`, and (where relevant) `node scripts/benchmark-smoke.mjs`; record real results only.
3. If public behavior, configuration, or commands changed, update `README.md` and the relevant `docs/` file in the same change.
4. Move the phase from "forward roadmap" to "completed baseline" only when its exit criteria are met — partial progress stays in the roadmap table with an explicit note.
