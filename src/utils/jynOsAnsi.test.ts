import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeJynOsCommand, parseAnsiSegments, stripAnsi } from './jynOsAnsi';

test('stripAnsi removes SGR color sequences while preserving text', () => {
  const raw = '\x1b[96m\x1b[1m1. Mostek OpenSSH:\x1b[0m \x1b[92mONLINE\x1b[0m';
  assert.equal(stripAnsi(raw), '1. Mostek OpenSSH: ONLINE');
});

test('parseAnsiSegments preserves colors, bold, dim, and resets', () => {
  const raw = '\x1b[96m\x1b[1mHeader\x1b[0m plain \x1b[92mOK\x1b[0m \x1b[2mdim\x1b[0m';
  const segments = parseAnsiSegments(raw);
  assert.deepEqual(segments, [
    { text: 'Header', color: 'cyan', bold: true, dim: false },
    { text: ' plain ', color: 'default', bold: false, dim: false },
    { text: 'OK', color: 'green', bold: false, dim: false },
    { text: ' ', color: 'default', bold: false, dim: false },
    { text: 'dim', color: 'default', bold: false, dim: true },
  ]);
});

test('parseAnsiSegments handles plain text without escape sequences', () => {
  assert.deepEqual(parseAnsiSegments('JYN_OS ready'), [
    { text: 'JYN_OS ready', color: 'default', bold: false, dim: false },
  ]);
});

test('normalizeJynOsCommand collapses newlines and trims whitespace', () => {
  assert.equal(normalizeJynOsCommand('  mcp   ping\n\r '), 'mcp   ping');
  assert.equal(normalizeJynOsCommand('   '), '');
});
