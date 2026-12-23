/**
 * Pure view-state machine for the OSS upload card.
 *
 * The ReactLynx component owns the async host calls and dispatches the
 * outcomes here; keeping transitions framework-free lets node:test cover the
 * selected → uploading → success/error → retry-without-repick paths.
 */
import type { OssPickedFile } from './oss-upload.ts';

/**
 * `follow` omits the multipart visibility field so Station applies the
 * bucket default. The other values are the Station OSS whitelist.
 */
export type OssUploadVisibilityChoice = 'follow' | 'public' | 'chat' | 'private';

export type OssUploadPhase = 'idle' | 'selected' | 'uploading' | 'success' | 'error';

export interface OssUploadState {
  phase: OssUploadPhase;
  file: OssPickedFile | null;
  visibility: OssUploadVisibilityChoice;
  errorCode: string;
  errorMessage: string;
  uploadedName: string;
  uploadedSizeBytes: number;
  /** Increments on every upload attempt; drives the retry UI/key. */
  attempt: number;
}

export const initialOssUploadState: OssUploadState = {
  phase: 'idle',
  file: null,
  visibility: 'follow',
  errorCode: '',
  errorMessage: '',
  uploadedName: '',
  uploadedSizeBytes: 0,
  attempt: 0,
};

export type OssUploadAction =
  | { type: 'set-visibility'; visibility: OssUploadVisibilityChoice }
  | { type: 'file-picked'; file: OssPickedFile }
  | { type: 'pick-failed'; code: string; message: string }
  | { type: 'begin-upload' }
  | { type: 'upload-succeeded'; file: OssPickedFile }
  | { type: 'upload-failed'; code: string; message: string }
  | { type: 'retry' }
  | { type: 'remove-file' }
  | { type: 'reset' };

function withError(state: OssUploadState, code: string, message: string): OssUploadState {
  return { ...state, phase: 'error', errorCode: code, errorMessage: message };
}

export function ossUploadReducer(
  state: OssUploadState,
  action: OssUploadAction,
): OssUploadState {
  switch (action.type) {
    case 'set-visibility':
      return { ...state, visibility: action.visibility };
    case 'file-picked':
      return {
        ...state,
        phase: 'selected',
        file: action.file,
        errorCode: '',
        errorMessage: '',
        uploadedName: '',
        uploadedSizeBytes: 0,
      };
    case 'pick-failed':
      // A picker/size failure keeps any previously selected file so the user
      // is not forced to re-pick after a transient error.
      return withError(state, action.code, action.message);
    case 'begin-upload':
      return { ...state, phase: 'uploading', errorCode: '', errorMessage: '', attempt: state.attempt + 1 };
    case 'upload-succeeded':
      return {
        ...state,
        phase: 'success',
        file: action.file,
        uploadedName: action.file.name,
        uploadedSizeBytes: action.file.sizeBytes,
        errorCode: '',
        errorMessage: '',
      };
    case 'upload-failed':
      // Preserve the file and its sandbox path for retry without re-picking.
      return withError(state, action.code, action.message);
    case 'retry':
      return { ...state, phase: 'uploading', errorCode: '', errorMessage: '', attempt: state.attempt + 1 };
    case 'remove-file':
      return { ...initialOssUploadState, visibility: state.visibility };
    case 'reset':
      return { ...initialOssUploadState, visibility: state.visibility };
    default:
      return state;
  }
}

/** Human-readable byte size shared by the upload card and its tests. */
export function formatOssUploadBytes(value: number): string {
  if (!value) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size >= 100 ? Math.round(size) : size.toFixed(1)} ${units[unit]}`;
}

/** Map the card visibility choice to the wire field (undefined = bucket default). */
export function visibilityWireValue(choice: OssUploadVisibilityChoice): string | undefined {
  return choice === 'follow' ? undefined : choice;
}
