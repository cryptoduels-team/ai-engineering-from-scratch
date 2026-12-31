'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

function withLang(lang, run) {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'window');
  globalThis.window = { AIFS_currentLang: () => lang };
  delete require.cache[require.resolve('./cmdpalette.js')];
  try {
    return run(require('./cmdpalette.js'));
  } finally {
    if (saved) Object.defineProperty(globalThis, 'window', saved);
    else delete globalThis.window;
  }
}

test('the palette chips and artifact metadata speak Spanish', () => {
  withLang('es', (palette) => {
    const lesson = { kind: 'lesson', name: 'The Perceptron', phaseId: 3, lessonPath: 'phases/03-deep-learning-core/01-the-perceptron', url: '' };
    assert.equal(palette.lessonChip(lesson), 'Fase 03');
    assert.equal(palette.lessonChip({ kind: 'lesson', name: 'X', pageType: 'Lesson', phaseName: 'Deep' }), 'Lección');
    assert.equal(palette.lessonMeta({ kind: 'lesson', name: 'X', pageType: 'Lesson', phaseName: 'Deep' })[0], 'Deep');
  });
});

test('the palette keeps the English variant when the reader is not Spanish', () => {
  withLang('en', (palette) => {
    const lesson = { kind: 'lesson', name: 'The Perceptron', phaseId: 3, lessonPath: 'phases/03-deep-learning-core/01-the-perceptron', url: '' };
    assert.equal(palette.lessonChip(lesson), 'Phase 03');
    assert.equal(palette.lessonChip({ kind: 'lesson', name: 'X', pageType: 'Lesson', phaseName: 'Deep' }), 'Lesson');
  });
});

test('the artifact phase label and pageType key keep their shape', () => {
  const source = fs.readFileSync(path.join(__dirname, 'cmdpalette.js'), 'utf8');
  assert.ok(source.includes("metaParts.push((isEs() ? 'Fase ' : 'Phase ')"), 'artifact phase metadata');
  assert.ok(source.includes("pageType === 'Lesson'"), 'pageType key stays English');
  assert.ok(!source.includes("metaParts.push('Phase '"), 'no hardcoded English artifact phase');
});
