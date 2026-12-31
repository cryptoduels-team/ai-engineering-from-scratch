// T9 lessons-domain gate: ES types, no prereq-token leak, no agentess typo, synced dictionaries.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SITE = __dirname;
const ui = () => JSON.parse(fs.readFileSync(path.join(SITE, 'i18n/es/ui.json'), 'utf8'));
const html = () => fs.readFileSync(path.join(SITE, 'lesson.html'), 'utf8');

test('ui.json: 0 dash walls, 0 broken {n}', () => {
  const { strings } = ui();
  for (const [k, v] of Object.entries(strings)) {
    assert.doesNotMatch(k, /[—–]/, 'dash in key: ' + k);
    assert.doesNotMatch(String(v), /[—–]/, 'dash in value: ' + k);
    assert.strictEqual((String(v).match(/\{n\}/g) || []).length, (k.match(/\{n\}/g) || []).length, 'broken {n}: ' + k);
  }
});

test('embedded AIFS_UI_STRINGS.es in sync with ui.json', () => {
  const m = html().match(/AIFS_UI_STRINGS\.es\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(m, 'embedded map missing');
  const emb = JSON.parse(m[1]);
  const ref = ui().strings;
  assert.deepStrictEqual(Object.keys(emb).sort(), Object.keys(ref).sort());
  for (const k of Object.keys(ref)) assert.strictEqual(emb[k], ref[k], 'drift: ' + k);
});

test('data.js types are ES-safe: no prereq-token leak, no agentess typo', () => {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SITE, 'data.js'), 'utf8') + '\n;globalThis.__P=PHASES;', ctx);
  const flat = ctx.__P.flatMap(p => p.lessons || []);
  assert.strictEqual(flat.length, 542);
  for (const l of flat) {
    assert.doesNotMatch(String(l.type), /^P\d/, 'prereq tokens in type: ' + l.name);
    assert.ok(!/agentess/i.test(String(l.type) + l.name + (l.summary || '')), 'typo agentess: ' + l.name);
  }
});

test('prereq label does not return raw EN "Phase "', () => {
  const fn = html().match(/function learningPathPrerequisiteLabel[\s\S]*?\n      \}/);
  assert.ok(fn, 'function not found');
  assert.doesNotMatch(fn[0], /return 'Phase '/, 'raw EN label');
});

// Reader language resolution: `?lang=en` is an explicit English reader contract
// (api/lesson.js serves the English source for it), so hydration must not let a
// saved preference or the Spanish fork default overwrite it.
function pickerContext(search, saved) {
  const store = Object.assign({}, saved || {});
  const noop = () => {};
  function fakeNode(tag) {
    const node = {
      tagName: String(tag || 'DIV').toUpperCase(), hidden: false, tabIndex: 0, style: {},
      dataset: {}, classList: { add: noop, remove: noop, contains: () => false },
      setAttribute: noop, getAttribute: () => null, addEventListener: noop, focus: noop, appendChild: noop,
      querySelector: () => null, querySelectorAll: () => [], contains: () => false, closest: () => null,
    };
    // innerHTML assignments create the panel/button children lang-picker wires up.
    Object.defineProperty(node, 'innerHTML', {
      set: (html) => {
        const names = { 'lang-current': 'span', 'lang-filter': 'input', 'lang-list': 'div' };
        for (const cls of Object.keys(names)) {
          if (String(html).indexOf('"' + cls + '"') < 0) continue;
          const child = fakeNode(names[cls]);
          node['__' + cls] = child;
        }
      },
      get: () => '',
    });
    node.querySelector = (sel) => {
      const m = /^\.([a-z-]+)$/.exec(sel);
      return m && node['__' + m[1]] ? node['__' + m[1]] : null;
    };
    Object.defineProperty(node, 'textContent', { set: noop, get: () => '' });
    return node;
  }
  const ctx = {
    document: {
      documentElement: { lang: '', dir: '' },
      readyState: 'complete',
      querySelector: (sel) => (sel === 'meta[name="aifs-lesson-path"]' ? { content: 'phases/00-setup-and-tooling/01-dev-environment' } : null),
      querySelectorAll: () => [],
      // Document the picker mounts into; lang-picker applies dir/lang on init.
      createElement: fakeNode,
      getElementById: (id) => (id === 'langPicker' ? fakeNode('div') : null),
      addEventListener: noop,
      dispatchEvent: noop,
    },
    location: { search: search, pathname: '/lesson', href: 'https://aiengineeringfromscratch.com/lesson' + search },
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    URL: URL, URLSearchParams: URLSearchParams,
  };
  ctx.window = ctx;
  ctx.AIFS_LANGS = JSON.parse(fs.readFileSync(path.join(SITE, 'langs.js'), 'utf8')
    .match(/AIFS_LANGS\s*=\s*(\[[\s\S]*?\]);/)[1]);
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SITE, 'lang-picker.js'), 'utf8'), ctx);
  return ctx;
}

test('reader language: ?lang=en stays English against the Spanish default and a saved locale', () => {
  const noSaved = pickerContext('?path=phases/00-setup-and-tooling/01-dev-environment&lang=en', {});
  assert.strictEqual(noSaved.AIFS_currentLang(), 'en');
  const savedEs = pickerContext('?path=phases/00-setup-and-tooling/01-dev-environment&lang=en', { lang: 'es' });
  assert.strictEqual(savedEs.AIFS_currentLang(), 'en');
  const savedZh = pickerContext('?path=phases/00-setup-and-tooling/01-dev-environment&lang=en', { lang: 'zh' });
  assert.strictEqual(savedZh.AIFS_currentLang(), 'en');
});

test('reader language: Spanish default and ?lang=es local stay Spanish', () => {
  assert.strictEqual(pickerContext('?path=phases/00-setup-and-tooling/01-dev-environment', {}).AIFS_currentLang(), 'es');
  assert.strictEqual(pickerContext('?path=phases/00-setup-and-tooling/01-dev-environment&lang=es', {}).AIFS_currentLang(), 'es');
  assert.strictEqual(pickerContext('?path=phases/00-setup-and-tooling/01-dev-environment', { lang: 'es' }).AIFS_currentLang(), 'es');
});

test('fallback quizzes localize every phase group without changing the answer keys', () => {
  const source = html().match(/function getQuizQuestions\(\) \{[\s\S]*?\n      \}/)[0];
  for (const phase of ['math', 'ml', 'neural', 'llm', 'rag', 'agent', 'eval', 'other']) {
    const quiz = lang => vm.runInNewContext(source + '; getQuizQuestions()', {
      lessonPath: `phases/01-${phase}/01-example`, currentLang: () => lang,
    });
    const en = quiz('en');
    const es = quiz('es');
    assert.equal(es.length, 3);
    es.forEach((question, i) => {
      assert.match(question.q, /^¿.*\?$/);
      assert.match(en[i].q, /^(What|Why|A matrix)/);
      assert.equal(question.answer, en[i].answer);
      assert.equal(question.opts.length, 4);
      assert.notEqual(question.explain, en[i].explain);
      question.opts.forEach((option, j) => {
        if (/[a-z]/i.test(option)) assert.notEqual(option, en[i].opts[j]);
      });
    });
  }
});

test('focused path links preserve explicit reader language without adding a default', () => {
  const source = html().match(/function learningPathLessonHref\(path\) \{[\s\S]*?\n      \}/)[0];
  const suffix = html().match(/function courseLanguageSuffix\(\) \{[\s\S]*?\n      \}/)[0];
  const link = search => vm.runInNewContext(suffix + source + '; learningPathLessonHref("phases/a/b")', {
    window: { location: { search } }, URLSearchParams, currentLang: () => 'en', learningPath: { id: 'dev' },
  });
  assert.equal(link(''), 'lesson?path=phases%2Fa%2Fb&learningPath=dev');
  assert.equal(link('?lang=en'), 'lesson?path=phases%2Fa%2Fb&learningPath=dev&lang=en');
});

test('lesson navigation keeps an explicit course language and localizes the next action', () => {
  const source = html().match(/function courseLanguageSuffix\(\) \{[\s\S]*?\n      \}/)[0] + html().match(/function addBottomNav\(html\) \{[\s\S]*?\n      \}/)[0];
  const render = (lang, locked = false) => vm.runInNewContext(source + '; addBottomNav("")', {
    window: { location: { search: '?lang=' + lang } }, URLSearchParams,
    currentLessonIndex: 1, flatLessons: ['a', 'b', 'c'].map(path => ({ path, lessonName: path, isReadable: true })),
    learningPathMode: locked, certificationMode: false, learningPath: { id: 'dev' },
    learningPathGateClass: () => '', learningPathGateAttributes: () => '', learningPathEntryLocked: () => locked,
    currentLang: () => lang, escapeHtml: String, uiChrome: key => lang === 'es' ? ui().strings[key] : key,
  });
  assert.match(render('es'), />Siguiente →</);
  assert.match(render('es', true), />Bloqueada</);
  assert.match(render('en'), />Next →</);
  for (const target of ['a', 'c']) assert.ok(render('en').includes(`lesson?path=${target}&lang=en`));
  assert.ok(render('es', true).includes('lesson?path=c&learningPath=dev&lang=es'));
});

test('reader language: other locales and certification handling are preserved', () => {
  const zh = pickerContext('?path=phases/00-setup-and-tooling/01-dev-environment&lang=zh', { lang: 'es' });
  assert.strictEqual(zh.AIFS_currentLang(), 'zh');
  assert.strictEqual(zh.document.documentElement.lang, 'zh');
  const cert = pickerContext('?path=certifications/claude/lessons/01-x&lang=en', { lang: 'en' });
  assert.strictEqual(cert.AIFS_currentLang(), 'es');
  assert.strictEqual(cert.document.documentElement.lang, 'es');
});

test('no agentess typo across sources', () => {
  for (const f of ['../README.md', '../i18n/es/README.md', 'i18n/es/README.md', 'agent-pages/phase/capstone-projects.md', 'data.js', 'lesson-seo.json']) {
    assert.ok(!fs.readFileSync(path.join(SITE, f), 'utf8').includes('Arnés de agentess'), f);
  }
});
