export const PATH_DASHBOARD_OSS_UPLOAD =
  '/api/v1/extensibility/dashboard/oss/upload';

export const GATEWAY_SERVICE_ID = 'gateway';

/** Typed failure for the pick→upload use case; code mirrors the wire error. */
export class OssUploadError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 0) {
    super(message);
    this.name = 'OssUploadError';
    this.code = code;
    this.status = status;
  }
}

/** Minimal picker surface the orchestration needs (SDK `sdk.file`). */
export interface OssPickPort {
  pick(options?: {
    multiple?: boolean;
    maxBytes?: number;
    filters?: Array<{ label?: string; extensions?: string[]; mimeTypes?: string[] }>;
  }): Promise<{ files: Array<OssPickedFile> }>;
}

/** Minimal binary upload surface (SDK `sdk.network`). */
export interface OssUploadPort {
  uploadBinary<TBody = unknown>(options: {
    service: string;
    path: string;
    filePath: string;
    bucketId: string;
    visibility?: string;
    chatSessionId?: string;
    fileName?: string;
    mimeType?: string;
  }): Promise<{ status: number; body: TBody }>;
}

export interface OssPickedFile {
  name: string;
  mimeType: string;
  sizeBytes: number;
  path: string;
}

export interface OssUploadRequest {
  bucketId: string;
  visibility?: string;
  chatSessionId?: string;
  /** Hard cap enforced before upload; the picker also receives it. */
  maxBytes?: number;
  /** Optional extension/MIME filter for the native picker. */
  extensions?: string[];
  mimeTypes?: string[];
}

export type OssUploadOutcome =
  | { status: 'cancelled' }
  | {
      status: 'uploaded';
      fileName: string;
      sizeBytes: number;
      object: unknown;
    };

/** Successful two-phase upload result (pick + upload). */
export interface OssUploadedObject {
  fileName: string;
  sizeBytes: number;
  object: unknown;
}

interface UploadEnvelope {
  allowed?: boolean;
  data?: unknown;
  code?: string;
  reason?: string;
  error?: string;
}

function toUploadError(response: { status: number; body?: UploadEnvelope }): OssUploadError {
  const body = response.body ?? {};
  return new OssUploadError(
    body.code || 'oss_upload_failed',
    body.reason || body.error || `OSS upload failed (HTTP ${response.status}).`,
    response.status,
  );
}

/**
 * Open the host picker and return the chosen sandbox file. Resolves `null`
 * when the user cancels. The size guard mirrors the picker `maxBytes` so an
 * over-cap file is rejected before any multipart stream is opened.
 */
export async function pickOSSFile(
  picker: OssPickPort,
  request: OssUploadRequest,
): Promise<OssPickedFile | null> {
  const picked = await picker.pick({
    multiple: false,
    maxBytes: request.maxBytes,
    filters:
      request.extensions || request.mimeTypes
        ? [{ extensions: request.extensions, mimeTypes: request.mimeTypes }]
        : undefined,
  });
  const file = picked.files[0];
  if (!file) return null;
  if (request.maxBytes && file.sizeBytes > request.maxBytes) {
    throw new OssUploadError(
      'oss_file_too_large',
      `File ${file.name} exceeds the ${request.maxBytes}-byte limit.`,
    );
  }
  return file;
}

/**
 * Stream an already-picked sandbox file to the OSS upload endpoint. Retrying
 * with the same {@link OssPickedFile} does not re-open the picker because the
 * host-imported sandbox path stays valid for the applet session.
 */
export async function uploadPickedOSSObject(
  uploader: OssUploadPort,
  file: OssPickedFile,
  request: OssUploadRequest,
): Promise<OssUploadedObject> {
  if (!request.bucketId) {
    throw new OssUploadError('oss_upload_bucket_required', 'A target bucket is required.');
  }

  const response = await uploader.uploadBinary<UploadEnvelope>({
    service: GATEWAY_SERVICE_ID,
    path: PATH_DASHBOARD_OSS_UPLOAD,
    filePath: file.path,
    bucketId: request.bucketId,
    visibility: request.visibility,
    chatSessionId: request.chatSessionId,
    fileName: file.name,
    mimeType: file.mimeType,
  });

  if (response.status < 200 || response.status >= 300) {
    throw toUploadError(response);
  }
  const envelope = response.body ?? {};
  if (envelope.allowed === false) {
    throw new OssUploadError(
      envelope.code || 'oss_upload_denied',
      envelope.reason || envelope.error || 'OSS upload was denied.',
      response.status,
    );
  }
  return {
    fileName: file.name,
    sizeBytes: file.sizeBytes,
    object: envelope.data ?? envelope,
  };
}

/**
 * Pick one file through the host and stream its bytes to the OSS upload
 * endpoint via the binary multipart bridge. Kept framework-free and dependency
 * injected so the pick/upload policy is unit-testable without a real host.
 *
 * The interactive card uses {@link pickOSSFile} +
 * {@link uploadPickedOSSObject} separately so it can show the selected file
 * and retry without re-picking; this combined helper preserves the one-shot
 * flow for callers that do not need the intermediate state.
 */
export async function pickAndUploadOSSObject(
  ports: { picker: OssPickPort; uploader: OssUploadPort },
  request: OssUploadRequest,
): Promise<OssUploadOutcome> {
  if (!request.bucketId) {
    throw new OssUploadError('oss_upload_bucket_required', 'A target bucket is required.');
  }
  const file = await pickOSSFile(ports.picker, request);
  if (!file) return { status: 'cancelled' };
  const uploaded = await uploadPickedOSSObject(ports.uploader, file, request);
  return { status: 'uploaded', ...uploaded };
}
