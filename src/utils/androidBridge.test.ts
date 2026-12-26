import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { openSafeExternalUrl, resolveAndroidBackAction } from './androidBridge.ts';

describe('androidBridge', () => {
  it('resolves Android back button hierarchy correctly', () => {
    assert.equal(
      resolveAndroidBackAction({ mobileMenuOpen: true, activeView: 'settings' }),
      'close-drawer'
    );
    assert.equal(
      resolveAndroidBackAction({ mobileMenuOpen: false, activeView: 'coding' }),
      'go-chat'
    );
    assert.equal(
      resolveAndroidBackAction({ mobileMenuOpen: false, activeView: 'chat' }),
      'allow-exit'
    );
  });

  it('rejects unsafe external URL schemes', () => {
    assert.equal(openSafeExternalUrl('javascript:alert(1)'), false);
    assert.equal(openSafeExternalUrl('file:///etc/passwd'), false);
    assert.equal(openSafeExternalUrl('not-a-url'), false);
  });
});
