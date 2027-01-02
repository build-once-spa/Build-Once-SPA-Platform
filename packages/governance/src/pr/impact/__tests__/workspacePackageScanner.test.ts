import assert from 'node:assert/strict';
import test from 'node:test';
import { scanWorkspacePackages } from '../workspacePackageScanner.ts';

test('scanWorkspacePackages returns empty array when no workspace directories exist', () => {
  assert.deepEqual(scanWorkspacePackages('/tmp/nonexistent-ws-12345'), []);
});
