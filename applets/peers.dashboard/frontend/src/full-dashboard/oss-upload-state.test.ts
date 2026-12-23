import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  uploadPickedOSSObject,
  type OssPickedFile,
  type OssUploadPort,
} from './oss-upload.ts';
import {
  formatOssUploadBytes,
  initialOssUploadState,
  ossUploadReducer,
  visibilityWireValue,
} from './oss-upload-state.ts';

const file: OssPickedFile = {
  name: 'cover-final.png',
  mimeType: 'image/png',
  sizeBytes: 2_400_000,
  path: 'sandbox/picked/cover-final.png',
};

test('reducer walks idle → selected → uploading → success', () => {
  let state = ossUploadReducer(initialOssUploadState, { type: 'file-picked', file });
  assert.equal(state.phase, 'selected');
  assert.equal(state.file?.path, file.path);

  state = ossUploadReducer(state, { type: 'begin-upload' });
  assert.equal(state.phase, 'uploading');
  assert.equal(state.attempt, 1);

  state = ossUploadReducer(state, { type: 'upload-succeeded', file });
  assert.equal(state.phase, 'success');
  assert.equal(state.uploadedName, 'cover-final.png');
  assert.equal(state.uploadedSizeBytes, 2_400_000);
});

test('upload failure keeps the file for retry and retry increments attempt', () => {
  let state = ossUploadReducer(initialOssUploadState, { type: 'file-picked', file });
  state = ossUploadReducer(state, { type: 'begin-upload' });
  state = ossUploadReducer(state, {
    type: 'upload-failed',
    code: 'network_interrupted',
    message: 'stream cut at 64%',
  });
  assert.equal(state.phase, 'error');
  assert.equal(state.errorCode, 'network_interrupted');
  assert.equal(state.file?.path, file.path);

  state = ossUploadReducer(state, { type: 'retry' });
  assert.equal(state.phase, 'uploading');
  assert.equal(state.attempt, 2);
  assert.equal(state.file?.path, file.path, 'retry must not require re-picking');
});

test('remove-file and reset return to idle but preserve visibility choice', () => {
  const chosen = ossUploadReducer(initialOssUploadState, {
    type: 'set-visibility',
    visibility: 'public',
  });
  const withFile = ossUploadReducer(chosen, { type: 'file-picked', file });
  const removed = ossUploadReducer(withFile, { type: 'remove-file' });
  assert.equal(removed.phase, 'idle');
  assert.equal(removed.file, null);
  assert.equal(removed.visibility, 'public');

  const reset = ossUploadReducer(withFile, { type: 'reset' });
  assert.equal(reset.phase, 'idle');
  assert.equal(reset.visibility, 'public');
});

test('pick-failed surfaces an error without dropping a prior file', () => {
  const withFile = ossUploadReducer(initialOssUploadState, { type: 'file-picked', file });
  const failed = ossUploadReducer(withFile, {
    type: 'pick-failed',
    code: 'oss_file_too_large',
    message: 'too big',
  });
  assert.equal(failed.phase, 'error');
  assert.equal(failed.file?.name, 'cover-final.png');
});

test('visibility follow maps to undefined wire value', () => {
  assert.equal(visibilityWireValue('follow'), undefined);
  assert.equal(visibilityWireValue('public'), 'public');
  assert.equal(visibilityWireValue('private'), 'private');
});

test('formatOssUploadBytes uses binary units', () => {
  assert.equal(formatOssUploadBytes(0), '0 B');
  assert.equal(formatOssUploadBytes(1024), '1.0 KB');
  assert.equal(formatOssUploadBytes(2_400_000), '2.3 MB');
  assert.equal(formatOssUploadBytes(200 * 1024 * 1024), '200 MB');
});

test('uploadPickedOSSObject retries the same sandbox path without a new pick', async () => {
  const calls: string[] = [];
  let attempt = 0;
  const uploader = {
    uploadBinary: async (options: { filePath: string }) => {
      calls.push(options.filePath);
      attempt += 1;
      if (attempt === 1) {
        return { status: 502, body: { code: 'network_interrupted', reason: 'cut' } };
      }
      return { status: 200, body: { allowed: true, data: { key: 'x.png' } } };
    },
  } as unknown as OssUploadPort;

  await assert.rejects(
    uploadPickedOSSObject(uploader, file, { bucketId: 'b' }),
    (error: unknown) => error instanceof Error && (error as { code?: string }).code === 'network_interrupted',
  );
  const result = await uploadPickedOSSObject(uploader, file, { bucketId: 'b' });
  assert.equal(result.fileName, 'cover-final.png');
  assert.deepEqual(calls, [file.path, file.path], 'retry reuses the imported file path');
});
