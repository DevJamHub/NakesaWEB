// Unit tests for js/professions.js — run with: node --test "tests/**/*.test.mjs"
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { practitionerLine, titledName } from '../js/professions.js';

describe('practitionerLine: baris nama di papan praktik', () => {
  it('tidak menulis profesi dua kali kalau gelarnya sudah menyebutnya', () => {
    assert.equal(practitionerLine('Siti Aminah', 'bidan'), 'Bidan Siti Aminah');
  });

  it('menambahkan profesi dan spesialisasi', () => {
    assert.equal(practitionerLine('Andi Pratama', 'dokter_umum'), 'dr. Andi Pratama, Dokter Umum');
    assert.equal(practitionerLine('Dewi Lestari', 'dokter_spesialis', 'Anak'), 'dr. Dewi Lestari, Dokter Spesialis Anak');
  });

  it('tetap terisi walaupun nama belum ada', () => {
    assert.equal(practitionerLine(null, 'fisioterapis'), 'Fisioterapis');
  });
});

describe('titledName', () => {
  it('tidak menggandakan gelar yang sudah ditulis sendiri', () => {
    assert.equal(titledName('dr. Andi', 'dokter_umum'), 'dr. Andi');
  });
});
