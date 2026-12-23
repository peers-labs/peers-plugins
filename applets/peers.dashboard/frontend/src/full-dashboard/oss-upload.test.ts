import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  OssUploadError,
  PATH_DASHBOARD_OSS_UPLOAD,
  pickAndUploadOSSObject,
  type OssPickPort,
  type OssUploadPort,
} from './oss-upload.ts';

function ports(overrides: {
  files?: Array<{ name: string; mimeType: string; sizeBytes: number; path: string }>;
  upload?: (options: unknown) => Promise<{ status: number; body: unknown }>;
}) {
  const pickCalls: unknown[] = [];
  const uploadCalls: unknown[] = [];
  const picker = {
    pick: async (options: unknown) => {
      pickCalls.push(options);
      return { files: overrides.files ?? [] };
    },
  } as unknown as OssPickPort;
  const uploader = {
    uploadBinary: async (options: unknown) => {
      uploadCalls.push(options);
      if (overrides.upload) return overrides.upload(options);
      return { status: 200, body: { allowed: true, data: { key: 'b/cover.png' } } };
    },
  } as unknown as OssUploadPort;
  return { picker, uploader, pickCalls, uploadCalls };
}

test('uploads the picked file through the binary gateway bridge', async () => {
  const picked = { name: 'cover.png', mimeType: 'image/png', sizeBytes: 12, path: 'picked/a.png' };
  const p = ports({ files: [picked] });

  const outcome = await pickAndUploadOSSObject(
    { picker: p.picker, uploader: p.uploader },
    { bucketId: 'bucket-1', visibility: 'public' },
  );

  assert.deepEqual(p.pickCalls, [{ multiple: false, maxBytes: undefined, filters: undefined }]);
  assert.equal(p.uploadCalls.length, 1);
  assert.deepEqual(p.uploadCalls[0], {
    service: 'gateway',
    path: PATH_DASHBOARD_OSS_UPLOAD,
    filePath: 'picked/a.png',
    bucketId: 'bucket-1',
    visibility: 'public',
    chatSessionId: undefined,
    fileName: 'cover.png',
    mimeType: 'image/png',
  });
  assert.equal(outcome.status, 'uploaded');
  if (outcome.status === 'uploaded') {
    assert.equal(outcome.fileName, 'cover.png');
    assert.equal(outcome.sizeBytes, 12);
  }
});

test('returns cancelled when the user dismisses the picker', async () => {
  const p = ports({ files: [] });
  const outcome = await pickAndUploadOSSObject(
    { picker: p.picker, uploader: p.uploader },
    { bucketId: 'b' },
  );
  assert.deepEqual(outcome, { status: 'cancelled' });
  assert.equal(p.uploadCalls.length, 0);
});

test('rejects a file over the requested cap without uploading', async () => {
  const p = ports({
    files: [{ name: 'big.bin', mimeType: 'application/octet-stream', sizeBytes: 99, path: 'picked/big.bin' }],
  });
  await assert.rejects(
    pickAndUploadOSSObject({ picker: p.picker, uploader: p.uploader }, { bucketId: 'b', maxBytes: 10 }),
    (error: unknown) => error instanceof OssUploadError && error.code === 'oss_file_too_large',
  );
  assert.equal(p.uploadCalls.length, 0);
});

test('maps HTTP and allowed=false failures to OssUploadError', async () => {
  const file = [{ name: 'a.png', mimeType: 'image/png', sizeBytes: 1, path: 'picked/a.png' }];

  const http = ports({
    files: file,
    upload: async () => ({ status: 500, body: { code: 'boom', reason: 'disk full' } }),
  });
  await assert.rejects(
    pickAndUploadOSSObject({ picker: http.picker, uploader: http.uploader }, { bucketId: 'b' }),
    (error: unknown) => error instanceof OssUploadError && error.code === 'boom' && error.status === 500,
  );

  const denied = ports({
    files: file,
    upload: async () => ({ status: 200, body: { allowed: false, code: 'forbidden' } }),
  });
  await assert.rejects(
    pickAndUploadOSSObject({ picker: denied.picker, uploader: denied.uploader }, { bucketId: 'b' }),
    (error: unknown) => error instanceof OssUploadError && error.code === 'forbidden',
  );
});

test('requires a bucket id', async () => {
  await assert.rejects(
    pickAndUploadOSSObject(
      { picker: {} as OssPickPort, uploader: {} as OssUploadPort },
      { bucketId: '' },
    ),
    (error: unknown) => error instanceof OssUploadError && error.code === 'oss_upload_bucket_required',
  );
});
