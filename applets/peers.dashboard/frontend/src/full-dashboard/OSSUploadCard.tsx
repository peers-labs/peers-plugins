/**
 * OSSUploadCard — confirmed OSS upload entry for the ReactLynx Dashboard.
 *
 * Visual structure follows the 2026-12-23 owner-confirmed prototype
 * (`packages/prototypes/dashboard/station-dashboard/oss-upload.html`):
 * header, target bucket + visibility, dashed dropzone, selected file card,
 * progress, success/error banners and a footer with cancel/upload/retry.
 *
 * The host picker and binary multipart bridge are injected from the applet
 * SDK by default; tests and the standalone harness can supply fakes. The
 * numeric progress fraction is intentionally not fabricated: the current host
 * bridge resolves on completion and exposes no progress channel, so the
 * uploading bar is indeterminate until that channel exists.
 */
import { useEffect, useReducer, useState } from '@lynx-js/react';
import { Button } from '@peers-touch/ui-lynx';
import { sdk } from '@peers-touch/applet-sdk';

import { errorMessage, type OSSBucketProjection } from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';
import {
  OssUploadError,
  pickOSSFile,
  uploadPickedOSSObject,
  type OssPickPort,
  type OssUploadPort,
} from './oss-upload.ts';
import {
  formatOssUploadBytes,
  initialOssUploadState,
  ossUploadReducer,
  visibilityWireValue,
  type OssUploadVisibilityChoice,
} from './oss-upload-state.ts';

/** Client-side guard matching the confirmed prototype copy (200 MB). */
export const OSS_UPLOAD_MAX_BYTES = 200 * 1024 * 1024;

const VISIBILITY_OPTIONS: ReadonlyArray<{ value: OssUploadVisibilityChoice; label: string }> = [
  { value: 'follow', label: 'Follow bucket' },
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
];

const hostPicker: OssPickPort = {
  pick: (options) => sdk.file.pick(options),
};

const hostUploader: OssUploadPort = {
  uploadBinary: (options) => sdk.network.uploadBinary(options),
};

export interface OSSUploadCardProps {
  buckets: OSSBucketProjection[];
  /** Called after a successful upload so the route refreshes buckets/audit. */
  onUploaded?: () => void;
  picker?: OssPickPort;
  uploader?: OssUploadPort;
}

function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot < 0 || dot === name.length - 1) return 'FILE';
  return name.slice(dot + 1).toUpperCase().slice(0, 4);
}

export function OSSUploadCard({
  buckets,
  onUploaded,
  picker = hostPicker,
  uploader = hostUploader,
}: OSSUploadCardProps) {
  const [state, dispatch] = useReducer(ossUploadReducer, initialOssUploadState);
  const [bucketId, setBucketId] = useState('');

  useEffect(() => {
    if (!bucketId && buckets.length > 0) setBucketId(buckets[0].id);
  }, [buckets, bucketId]);

  const busy = state.phase === 'uploading';
  const hasBuckets = buckets.length > 0;
  const selectedBucket = buckets.find((bucket) => bucket.id === bucketId);
  const canSubmit = hasBuckets && !!bucketId && !!state.file && !busy
    && (state.phase === 'selected' || state.phase === 'error');

  const chooseFile = async () => {
    if (busy) return;
    if (!bucketId) {
      dispatch({
        type: 'pick-failed',
        code: 'bucket_required',
        message: 'Select a target bucket before choosing a file.',
      });
      return;
    }
    try {
      const file = await pickOSSFile(picker, { bucketId, maxBytes: OSS_UPLOAD_MAX_BYTES });
      if (!file) return; // host picker cancelled: keep current state
      dispatch({ type: 'file-picked', file });
    } catch (reason) {
      dispatch({
        type: 'pick-failed',
        code: reason instanceof OssUploadError ? reason.code : 'pick_failed',
        message: errorMessage(reason),
      });
    }
  };

  const submit = async () => {
    if (!state.file || !bucketId || busy) return;
    dispatch({ type: state.phase === 'error' ? 'retry' : 'begin-upload' });
    try {
      await uploadPickedOSSObject(uploader, state.file, {
        bucketId,
        maxBytes: OSS_UPLOAD_MAX_BYTES,
        visibility: visibilityWireValue(state.visibility),
      });
      dispatch({ type: 'upload-succeeded', file: state.file });
      onUploaded?.();
    } catch (reason) {
      dispatch({
        type: 'upload-failed',
        code: reason instanceof OssUploadError ? reason.code : 'oss_upload_failed',
        message: errorMessage(reason),
      });
    }
  };

  const showProgress = busy || state.phase === 'success' || state.phase === 'error';
  const progressFillStyle =
    state.phase === 'success'
      ? fdStyles.progressFillComplete
      : busy
        ? fdStyles.progressFillIndeterminate
        : null;

  return (
    <view style={fdStyles.uploadCard}>
      <view style={fdStyles.uploadHeader}>
        <view style={fdStyles.uploadHeaderMark}>
          <text style={fdStyles.uploadHeaderMarkText}>{'↑'}</text>
        </view>
        <view style={fdStyles.fieldColumn}>
          <text style={fdStyles.uploadTitle}>
            {selectedBucket ? `Upload to ${selectedBucket.name || selectedBucket.id}` : 'Upload to a bucket'}
          </text>
          <text style={fdStyles.uploadSubtitle}>
            File is picked natively, imported into the applet sandbox, then streamed as multipart
            from the host. The applet never sees the native path.
          </text>
        </view>
      </view>

      <view style={fdStyles.fieldColumn}>
        <text style={fdStyles.fieldLabel}>Target bucket</text>
        {hasBuckets ? (
          <view style={fdStyles.bucketChipRow}>
            {buckets.map((bucket) => {
              const active = bucket.id === bucketId;
              return (
                <view
                  key={bucket.id || bucket.name}
                  style={{ ...fdStyles.chip, ...(active ? fdStyles.chipActive : {}) }}
                  bindtap={() => {
                    if (!busy) setBucketId(bucket.id);
                  }}
                >
                  <text
                    style={{ ...fdStyles.chipText, ...(active ? fdStyles.chipTextActive : {}) }}
                  >
                    {bucket.name || bucket.id}
                  </text>
                </view>
              );
            })}
          </view>
        ) : (
          <text style={fdStyles.emptyText}>Create a bucket below before uploading objects.</text>
        )}
      </view>

      <view
        style={{
          ...fdStyles.dropzone,
          ...(busy ? fdStyles.dropzoneDisabled : {}),
        }}
        bindtap={chooseFile}
      >
        <view style={fdStyles.dropzoneIcon}>
          <text style={fdStyles.dropzoneIconText}>{'↑'}</text>
        </view>
        <text style={fdStyles.dropzoneTitle}>Choose a file to upload</text>
        <text style={fdStyles.dropzoneHint}>
          {`Images, documents, archives · up to ${formatOssUploadBytes(OSS_UPLOAD_MAX_BYTES)} · binary-safe`}
        </text>
      </view>

      {state.file ? (
        <view style={fdStyles.fileCard}>
          <view style={fdStyles.fileIcon}>
            <text style={fdStyles.fileIconText}>{fileExtension(state.file.name)}</text>
          </view>
          <view style={fdStyles.fileMeta}>
            <text style={fdStyles.fileName}>{state.file.name}</text>
            <text style={fdStyles.fileSub}>
              {`${state.file.mimeType || 'application/octet-stream'} · ${formatOssUploadBytes(state.file.sizeBytes)}`}
            </text>
          </view>
          {!busy ? (
            <view
              style={fdStyles.fileRemove}
              bindtap={() => dispatch({ type: 'remove-file' })}
            >
              <text style={fdStyles.fileRemoveText}>{'×'}</text>
            </view>
          ) : null}
        </view>
      ) : null}

      {showProgress ? (
        <view style={fdStyles.fieldColumn}>
          <view style={fdStyles.progressTrack}>
            {progressFillStyle ? <view style={{ ...fdStyles.progressFill, ...progressFillStyle }} /> : null}
          </view>
          <view style={fdStyles.progressRow}>
            <text style={fdStyles.progressLabel}>
              {state.phase === 'success'
                ? 'Uploaded'
                : state.phase === 'error'
                  ? 'Interrupted — retry available'
                  : 'Uploading…'}
            </text>
            <text style={fdStyles.progressPct}>
              {state.phase === 'success' ? '100%' : busy ? 'in progress' : ''}
            </text>
          </view>
        </view>
      ) : null}

      {state.phase === 'success' ? (
        <view style={{ ...fdStyles.uploadBanner, ...fdStyles.uploadBannerSuccess }}>
          <view style={fdStyles.fieldColumn}>
            <text style={{ ...fdStyles.uploadBannerTitle, ...fdStyles.uploadBannerTitleSuccess }}>
              Upload complete
            </text>
            <text style={fdStyles.uploadBannerBody}>
              {`${state.uploadedName} is now available in ${selectedBucket?.name || 'the bucket'} and the audit event was recorded.`}
            </text>
          </view>
        </view>
      ) : null}

      {state.phase === 'error' && state.errorMessage ? (
        <view style={{ ...fdStyles.uploadBanner, ...fdStyles.uploadBannerError }}>
          <view style={fdStyles.fieldColumn}>
            <text style={{ ...fdStyles.uploadBannerTitle, ...fdStyles.uploadBannerTitleError }}>
              {`Upload failed · ${state.errorCode || 'oss_upload_failed'}`}
            </text>
            <text style={fdStyles.uploadBannerBody}>{state.errorMessage}</text>
          </view>
        </view>
      ) : null}

      <view style={fdStyles.fieldColumn}>
        <text style={fdStyles.fieldLabel}>Object visibility</text>
        <view style={fdStyles.bucketChipRow}>
          {VISIBILITY_OPTIONS.map((option) => {
            const active = state.visibility === option.value;
            return (
              <view
                key={option.value}
                style={{ ...fdStyles.chip, ...(active ? fdStyles.chipActive : {}) }}
                bindtap={() => {
                  if (!busy) dispatch({ type: 'set-visibility', visibility: option.value });
                }}
              >
                <text style={{ ...fdStyles.chipText, ...(active ? fdStyles.chipTextActive : {}) }}>
                  {option.label}
                </text>
              </view>
            );
          })}
        </view>
        <text style={fdStyles.emptyText}>
          The object key is derived from the file name by Station; prefixes are not part of the
          current upload contract.
        </text>
      </view>

      <view style={fdStyles.uploadFooter}>
        <text style={fdStyles.uploadFooterHint}>Runs under your owner scope · audit logged</text>
        <view style={fdStyles.uploadActions}>
          {state.file && state.phase !== 'success' ? (
            <Button emphasis="quiet" size="compact" disabled={busy} onClick={() => dispatch({ type: 'reset' })}>
              Cancel
            </Button>
          ) : null}
          {state.phase === 'success' ? (
            <Button emphasis="primary" size="compact" onClick={() => dispatch({ type: 'reset' })}>
              Upload another
            </Button>
          ) : (
            <Button
              emphasis="primary"
              size="compact"
              disabled={!canSubmit}
              onClick={submit}
            >
              {busy ? 'Uploading…' : state.phase === 'error' ? 'Retry upload' : 'Upload'}
            </Button>
          )}
        </view>
      </view>
    </view>
  );
}
