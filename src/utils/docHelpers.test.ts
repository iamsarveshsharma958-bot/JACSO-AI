import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeDownloadFilename, validateDocumentFile } from './docHelpers.ts';

describe('docHelpers', () => {
  it('accepts PDF as binary and markdown/python as text', () => {
    assert.deepEqual(
      validateDocumentFile({ name: 'notes.pdf', size: 1024, type: 'application/pdf' }),
      { ok: true, kind: 'binary' }
    );
    assert.deepEqual(
      validateDocumentFile({ name: 'readme.md', size: 512, type: '' }),
      { ok: true, kind: 'text' }
    );
  });

  it('rejects empty, oversized, and unsupported files', () => {
    assert.equal(validateDocumentFile({ name: 'empty.txt', size: 0, type: 'text/plain' }).ok, false);
    assert.equal(
      validateDocumentFile({ name: 'huge.pdf', size: 9 * 1024 * 1024, type: 'application/pdf' }).ok,
      false
    );
    assert.equal(
      validateDocumentFile({ name: 'app.exe', size: 2048, type: 'application/octet-stream' }).ok,
      false
    );
  });

  it('sanitizes download filenames safely', () => {
    assert.equal(sanitizeDownloadFilename('../../weird file!!.md'), 'weird-file-.md');
    assert.equal(sanitizeDownloadFilename('///', 'fallback.txt'), 'fallback.txt');
  });
});
