// Shared UI types for the RAG interface.
// Kept separate from backend pipeline modules (src/).
// Does not import provider SDK details.

export interface UiQueryRequest {
  query: string;
  topK?: number;
  tenantId?: string;
}

export interface UiCitation {
  sourceId: string;
  chunkId: string;
  source: string;
  page?: number;
  section?: string;
}

export interface UiGeneratedAnswer {
  text: string;
  citations: readonly UiCitation[];
  insufficientContext: boolean;
  ignoredCitationIds: readonly string[];
}

export interface UiQueryResponse {
  answer: UiGeneratedAnswer;
  retrieved: readonly {
    chunkId: string;
    sourceId: string;
    score: number;
    rank: number;
  }[];
}

export interface UiDocumentUploadRequest {
  file: File;
}

export interface UiDocumentUploadResponse {
  ok: boolean;
  documentId: string;
  document: { id: string; source: string; chunkCount: number };
  chunksUpserted: number;
}

export interface UiError {
  code: string;
  message: string;
}

export interface UiErrorResponse {
  error: UiError;
}
