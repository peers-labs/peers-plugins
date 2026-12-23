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

interface UploadEnvelope {
  allowed?: boolean;
  data?: unknown;
  code?: string;
  reason?: string;
  error?: string;
}

/**
 * Pick one file through the host and stream its bytes to the OSS upload
 * endpoint via the binary multipart bridge. Kept framework-free and dependency
 * injected so the pick/upload policy is unit-testable without a real host.
 */
export async function pickAndUploadOSSObject(
  ports: { picker: OssPickPort; uploader: OssUploadPort },
  request: OssUploadRequest,
): Promise<OssUploadOutcome> {
  if (!request.bucketId) {
    throw new OssUploadError('oss_upload_bucket_required', 'A target bucket is required.');
  }
  const picked = await ports.picker.pick({
    multiple: false,
    maxBytes: request.maxBytes,
    filters:
      request.extensions || request.mimeTypes
        ? [{ extensions: request.extensions, mimeTypes: request.mimeTypes }]
        : undefined,
  });
  const file = picked.files[0];
  if (!file) return { status: 'cancelled' };
  if (request.maxBytes && file.sizeBytes > request.maxBytes) {
    throw new OssUploadError(
      'oss_file_too_large',
      `File ${file.name} exceeds the ${request.maxBytes}-byte limit.`,
    );
  }

  const response = await ports.uploader.uploadBinary<UploadEnvelope>({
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
    const body = response.body ?? {};
    throw new OssUploadError(
      body.code || 'oss_upload_failed',
      body.reason || body.error || `OSS upload failed (HTTP ${response.status}).`,
      response.status,
    );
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
    status: 'uploaded',
    fileName: file.name,
    sizeBytes: file.sizeBytes,
    object: envelope.data ?? envelope,
  };
}
