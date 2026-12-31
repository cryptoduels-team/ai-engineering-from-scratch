'use strict';

// Closure gate for the native-Spanish fork: the project page must render every
// hero skill chip, usefulFor item and prerequisite lesson title in Spanish
// (i18n/es/site/projects.json), keep em/en dashes out of every ES value, and
// display stage difficulty tiers in Spanish without mutating the raw data.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'projects.js'), 'utf8');
const esMap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'i18n', 'es', 'site', 'projects.json'), 'utf8'));

global.window = {};
require('./projects-data.js');
const data = global.window.AIFS_PROJECTS;
delete global.window;

// The real catalog carries figure scripts that never load in the harness; the
// hero rendering does not depend on them.
const catalog = JSON.parse(JSON.stringify(data));
for (const project of catalog.projects) {
  project.figureScripts = [];
  delete project.figures;
}

function element(id) {
  const attributes = {};
  const events = {};
  const node = {
    id,
    hidden: false,
    disabled: false,
    checked: false,
    title: '',
    value: '',
    textContent: '',
    style: {},
    classList: { toggle() {}, contains: () => false, add() {} },
    getAttribute: name => (name in attributes ? attributes[name] : null),
    setAttribute: (name, value) => { attributes[name] = String(value); },
    addEventListener: (type, fn) => (events[type] = events[type] || []).push(fn),
    fire: (type, event = {}) => (events[type] || []).forEach(fn => fn(event)),
    insertAdjacentElement() {},
    querySelector: () => element(''),
  };
  let html = '';
  Object.defineProperty(node, 'innerHTML', { get: () => html, set: value => { html = String(value); } });
  return node;
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function renderPage(projectId, pageData) {
  const nodes = {};
  const get = id => (nodes[id] = nodes[id] || element(id));
  const windowEvents = {};
  const location = { search: '?id=' + encodeURIComponent(projectId), href: 'https://example.test/project.html?id=' + encodeURIComponent(projectId), pathname: '/project.html', hash: '' };
  const window = {
    AIFS_PROJECTS: pageData || catalog,
    location,
    addEventListener: (type, fn) => (windowEvents[type] = windowEvents[type] || []).push(fn),
    matchMedia: () => ({ matches: false }),
    history: { replaceState() {}, pushState() {} },
  };
  const document = {
    documentElement: element('html'),
    body: { getAttribute: () => 'project' },
    currentScript: null,
    title: '',
    getElementById: id => (id === 'aifsProjectsEs' ? JSON.stringify(esMap) : get(id)),
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => element(''),
    head: { appendChild() {} },
  };
  const context = {
    window, document,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location, history: window.history, URL, URLSearchParams,
    console: { log() {}, warn() {} }, Promise, setTimeout, clearTimeout, setImmediate,
    fetch: () => Promise.reject(new Error('offline')),
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return {
    nodes,
    settle: async () => { await new Promise(resolve => setImmediate(resolve)); await new Promise(resolve => setImmediate(resolve)); },
  };
}

let heroes = null;
async function allHeroes() {
  if (!heroes) {
    heroes = new Map();
    for (const project of data.projects) {
      const view = renderPage(project.id);
      await view.settle();
      heroes.set(project.id, view.nodes.pjProjectHero.innerHTML);
    }
  }
  return heroes;
}

test('every project hero renders its skill chips in Spanish with no EN residue', async () => {
  const rendered = await allHeroes();
  let chips = 0;
  for (const project of data.projects) {
    const html = rendered.get(project.id);
    for (const skill of project.skills || []) {
      const es = esMap['skill:' + project.id + ':' + skill];
      assert.ok(es, 'missing ES skill key for ' + project.id + ': ' + skill);
      assert.ok(html.includes('<span class="pj-skill">' + esc(es) + '</span>'), project.id + ' does not render the ES chip for: ' + skill);
      assert.ok(!html.includes('<span class="pj-skill">' + esc(skill) + '</span>'), project.id + ' still renders the EN chip: ' + skill);
      chips += 1;
    }
  }
  assert.equal(chips, 259);
});

test('every project hero renders its usefulFor items in Spanish with no EN residue', async () => {
  const rendered = await allHeroes();
  let items = 0;
  for (const project of data.projects) {
    const html = rendered.get(project.id);
    for (const useful of project.usefulFor || []) {
      const es = esMap['useful:' + project.id + ':' + useful];
      assert.ok(es, 'missing ES usefulFor key for ' + project.id + ': ' + useful);
      assert.ok(html.includes('<li>' + esc(es) + '</li>'), project.id + ' does not render the ES usefulFor item');
      assert.ok(!html.includes('<li>' + esc(useful) + '</li>'), project.id + ' still renders the EN usefulFor item');
      items += 1;
    }
  }
  assert.equal(items, 75);
});

test('every project hero renders its prerequisite lesson titles in Spanish with no EN residue', async () => {
  const rendered = await allHeroes();
  let titles = 0;
  for (const project of data.projects) {
    const html = rendered.get(project.id);
    (project.prerequisites || []).forEach((prerequisite, index) => {
      if (!prerequisite || !prerequisite.title) return;
      const es = esMap['prereq:' + project.id + ':' + index];
      assert.ok(es, 'missing ES prereq key for ' + project.id + ' index ' + index);
      assert.ok(html.includes('>' + esc(es) + '</a>'), project.id + ' does not render the ES prereq title: ' + prerequisite.title);
      assert.ok(!html.includes('>' + esc(prerequisite.title) + '</a>'), project.id + ' still renders the EN prereq title: ' + prerequisite.title);
      titles += 1;
    });
  }
  assert.equal(titles, 54);
});

test('no ES projects value keeps an em or en dash and the binary-inspector summary reads with commas', () => {
  for (const [key, value] of Object.entries(esMap)) {
    assert.ok(!/[—–]/.test(String(value)), key + ' contains an em or en dash');
  }
  const summary = esMap['proj:binary-inspector:summary'];
  assert.match(summary, /los símbolos, con un pequeño demangler de Itanium, las importaciones/);
});

test('stage difficulty tiers display in Spanish while the data keeps the raw upstream values', async () => {
  const tiers = ['starter', 'core', 'stretch', 'builder', 'engineer'];
  const tierProject = {
    id: 'tier-check', title: 'Tier check', tagline: 'Tiers', summary: 'One stage per tier.',
    level: 1, hours: 5, source: 'core', languages: ['Python'],
    skills: [], usefulFor: [], prerequisites: [],
    stages: tiers.map((tier, index) => ({
      id: 'tier-' + tier, number: index + 1, title: 'Tier ' + tier, summary: 'Check the tier.',
      hours: 1, language: 'python', difficulty: tier,
      doc: 'projects/tier-check/stages/tier-' + tier + '/docs/en.md',
    })),
  };
  const view = renderPage('tier-check', { levels: [{ level: 1, name: 'Inicial', summary: '' }], projects: [tierProject], planned: [], roles: [] });
  await view.settle();
  const rail = view.nodes.pjStageList.innerHTML;
  for (const [raw, es] of [['starter', 'inicial'], ['core', 'central'], ['stretch', 'avanzado'], ['builder', 'constructor'], ['engineer', 'ingeniero']]) {
    assert.ok(rail.includes(es), 'the rail does not display the ES tier for ' + raw);
    assert.ok(!rail.includes('>' + raw + '<'), 'the rail still displays the raw tier ' + raw);
  }
  assert.match(view.nodes.pjStage.innerHTML, /ETAPA 1 DE 5 · INICIAL/);
  assert.deepEqual(tierProject.stages.map(stage => stage.difficulty), tiers, 'rendering must not mutate the raw difficulty values');
  const realTiers = new Set(data.projects.flatMap(project => (project.stages || []).map(stage => stage.difficulty)));
  for (const tier of realTiers) assert.ok(tiers.includes(tier), 'unmapped difficulty tier in real data: ' + tier);
});