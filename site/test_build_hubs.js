const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const build = require('./build.js');
const hubBuilder = require('./build-hubs.js');

function buildHubs() {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const phases = build.parseReadme(readme, build.parseRoadmap(fs.readFileSync(path.join(ROOT, 'ROADMAP.md'), 'utf8')));
  const { lessonMinutes } = build.annotateLessonMeta(phases);
  const { lessonManifest } = build.buildSeoManifests(phases, build.parseCertifications(), build.parseLearningPaths(ROOT, phases));
  return {
    readme,
    phases,
    hubs: hubBuilder.buildHubs({
      phases,
      prerequisites: build.parseCurriculumPrereqs(readme, phases),
      glossary: build.parseGlossary(fs.readFileSync(path.join(ROOT, 'glossary', 'terms.md'), 'utf8')),
      categories: build.GLOSSARY_CATEGORY_ORDER,
      lessonManifest,
      minutes: lessonMinutes,
      englishLessonMeta: build.buildEnglishLessonMeta(phases),
    }),
  };
}

test('hub breadcrumbs label themselves in Spanish', () => {
  const { hubs } = buildHubs();
  assert.ok(hubs.phasePages.length > 0);
  assert.ok(hubs.termPages.length > 0);
  for (const page of [...hubs.phasePages, ...hubs.termPages]) {
    assert.match(page.html, /<nav class="hub-breadcrumb" aria-label="Ruta de navegación">/, page.name);
    assert.doesNotMatch(page.html, /aria-label="Breadcrumb"/, page.name);
  }
});

test('phase hubs write their counts, guides and FAQ in Spanish', () => {
  const { hubs } = buildHubs();
  for (const page of hubs.phasePages) {
    assert.match(page.markdown, /```bash\n[^\n]+/, page.name);
    assert.match(page.html, /La guía de la fase indica estos requisitos previos:/, page.name);
    assert.match(page.html, /Conserva el comando/, page.name);
    const main = page.html.match(/<main[\s\S]*<\/main>/)[0];
    for (const leak of ['What comes after', 'builds on this phase', 'Run this command', 'Cheat sheets:', ' lessons', ' hours', 'leccións']) {
      assert.ok(!main.includes(leak), `${page.name}: ${leak}`);
    }
    assert.ok(!page.markdown.includes('Canonical page:'), page.name);
    assert.ok(!page.markdown.includes('Course catalog'), page.name);
  }
  const deepLearning = hubs.phasePages.find(page => page.name === 'deep-learning-core');
  assert.match(deepLearning.html, /<h1>Aprendizaje profundo desde cero: 13 lecciones gratuitas<\/h1>/);
  assert.match(deepLearning.html, /<title>Aprendizaje profundo desde cero: 13 lecciones gratuitas<\/title>/);
  assert.match(deepLearning.html, /<p>Fase 03 tiene 13 lecciones, todas de tipo Construir\. El código de las lecciones usa Python, TypeScript, Julia y Rust\.<\/p>/);
  assert.match(deepLearning.html, /<h3>¿Es gratuita la fase 03\?<\/h3><p>Sí\. Las 13 lecciones se leen gratis/);
  assert.match(deepLearning.html, /<h3>¿Qué viene después de la fase 03\?<\/h3><p><a href="\/phase\/computer-vision">/);
  assert.match(deepLearning.html, /se apoyan en esta fase\./);
  const math = hubs.phasePages.find(page => page.name === 'math-foundations');
  assert.match(math.html, /<li><strong>22<\/strong> lecciones<\/li>/);
});

test('glossary terms match the lesson that teaches them in English, not only in Spanish', () => {
  const { hubs } = buildHubs();
  const model = slug => hubs.termModels.find(item => item.slug === slug);
  const covered = slug => model(slug).titled.concat(model(slug).mentioned).map(lesson => lesson.path);
  // The Spanish lesson title says "Cuantización"; only the English title names the term.
  assert.ok(covered('quantization').includes('phases/10-llms-from-scratch/11-quantization'));
  assert.ok(covered('temperature').length > 0, 'English headings count as a mention');
  // Display stays Spanish while the English metadata drives the match.
  assert.equal(hubs.termPages.find(page => page.name === 'quantization').html.match(/<title>([^<]+)<\/title>/)[1].startsWith('Quantization: '), true);
  const unlinked = hubs.termModels.filter(item => item.page && !item.learn.length && !covered(item.slug).length);
  assert.ok(unlinked.length < 61, unlinked.length + ' term pages link to no lesson');
  // Guards that a looser matcher would break.
  assert.ok(!model('weight').titled.some(lesson => /Open-Weight/.test(lesson.title)), 'hyphenated words do not match');
  assert.ok(!covered('exact-match-em').includes('phases/02-ml-fundamentals/07-unsupervised-learning'), 'names of two characters are skipped');
  assert.ok(!model('adam-optimizer').titled.some(lesson => /ZeRO Optimizer/.test(lesson.title)), 'a qualifier that names another term is not a match');
});

test('lesson durations retain hours when falling back to the English document', t => {
  const lesson = 'phases/19-capstone-projects/01-terminal-native-coding-agent';
  const spanish = path.join(ROOT, 'i18n', 'es', lesson, 'docs', 'es.md');
  const exists = fs.existsSync;
  t.mock.method(fs, 'existsSync', file => file !== spanish && exists(file));
  const { lessonMinutes } = build.annotateLessonMeta([{ lessons: [{ url: lesson }] }]);
  assert.equal(lessonMinutes[lesson], 35 * 60);
});

test('phase hubs count lesson durations from the Spanish Time field', () => {
  const { hubs } = buildHubs();
  const math = hubs.phaseModels.find(phase => phase.slug === 'math-foundations');
  assert.ok(math.minutes > 0, 'lesson minutes are read from the Spanish docs');
  assert.ok(math.lessons.every(lesson => lesson.minutes > 0), math.lessons.filter(lesson => !lesson.minutes).map(lesson => lesson.path).join(', '));
  const deepLearning = hubs.phasePages.find(page => page.name === 'deep-learning-core');
  assert.match(deepLearning.html, /Las estimaciones de tiempo de las \d+ lecciones suman unas \d+ horas\./);
});

test('term pages and their Markdown keep no English labels', () => {
  const { hubs } = buildHubs();
  for (const page of hubs.termPages) {
    const main = page.html.match(/<main[\s\S]*<\/main>/)[0];
    for (const leak of ['Also called', 'Covered in', 'Taught in', 'Math &amp; training']) {
      assert.ok(!main.includes(leak), `${page.name}: ${leak}`);
    }
    for (const leak of ['Canonical page:', 'Category:', 'What people say:', '## Lessons', '## Related terms', '## Sources', 'in practice', 'Why is it called']) {
      assert.ok(!page.markdown.includes(leak), `${page.name}: ${leak}`);
    }
  }
  const adamw = hubs.termPages.find(page => page.name === 'adamw');
  assert.match(adamw.html, /<p class="hub-kicker"><a href="\/glossary\?category=math-and-training">Matemáticas y entrenamiento<\/a> · Término del glosario<\/p>/);
  assert.match(adamw.markdown, /^# ¿Qué es AdamW\?\n\nPágina canónica: https:\/\/aiengineeringfromscratch\.com\/glossary\/adamw\nCategoría: Matemáticas y entrenamiento/);
  assert.match(adamw.markdown, /Lo que se suele decir: "/);
  const covered = hubs.termModels.filter(model => model.coveredIn.length).map(model => model.slug);
  assert.ok(covered.length > 0, 'some term pages are covered outside their taught phases');
  const agent = hubs.termPages.find(page => page.name === covered[0]);
  assert.match(agent.html, /<p>(?:También se cubre|Se cubre) en <a href="\/phase\//);
});
