const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
const sponsorUrl = 'https://serpapi.com/ai-engineering-from-scratch';
const description = 'Web Search API for your AI apps. Available in Markdown and JSON for any integration.';
// This fork ships the README in Spanish; the banner alt text follows.
const descriptionEs = 'API de búsqueda web para tus aplicaciones de IA. Disponible en Markdown y JSON para cualquier integración.';
const tierLabel = /\b(?:Backer|Bronze|Silver|Gold|Platinum|Diamond|Title Partner)\b/i;

function between(text, start, end, file) {
  const section = text.split(start)[1];
  assert.ok(section, `${file} is missing ${start.trim()}`);
  const placement = section.split(end)[0];
  assert.notEqual(placement, section, `${file} is missing ${end.trim()}`);
  return placement;
}

function checkSponsorLink(text, file) {
  const sponsorLink = text.match(/href="([^"]*SPONSORS\.md)">([^<]+)<\/a>/);
  assert.ok(sponsorLink, file);
  assert.equal(path.resolve(root, path.dirname(file), sponsorLink[1]), path.join(root, 'SPONSORS.md'), file);
  assert.ok(sponsorLink[2].trim(), file);
  if (file === 'README.md') assert.equal(sponsorLink[2], 'Conviértete en patrocinador');
}

test('sponsor placements preserve copy, destinations, and local artwork without tier labels', () => {
  const placements = [
    ['README.md', '### Patrocinadores\n', '## Rutas de aprendizaje'],
    ['SPONSORS.md', '## Patrocinadores\n', '## Cómo patrocinar'],
    ['BACKERS.md', '## Patrocinadores\n', '## Apoyo de infraestructura'],
  ];
  for (const [file, start, end] of placements) {
    const text = read(file);
    const placement = between(text, start, end, file);
    assert.ok(placement.includes(description) || placement.includes(descriptionEs), file);
    assert.doesNotMatch(placement, tierLabel, file);
    assert.doesNotMatch(text, /serpapi\.com\/\?utm_/);
  }
  const sponsors = read('SPONSORS.md');
  assert.ok(sponsors.includes(`href="${sponsorUrl}"`));
  assert.match(sponsors, /media="\(prefers-color-scheme: dark\)" srcset="https:\/\/serpapi\.com\/assets\/media_kit\/logo-with-wordmark-white\.svg"/);
  assert.match(sponsors, /<img src="https:\/\/serpapi\.com\/assets\/media_kit\/logo-with-wordmark\.svg" alt="SerpApi" width="180">/);
  const readme = read('README.md');
  const placement = between(readme, '### Patrocinadores\n', '## Rutas de aprendizaje', 'README.md');
  const banners = [...placement.matchAll(/<a href="([^"]+)">\s*<picture><source\b([^>]+)><img\b([^>]+)><\/picture>\s*<\/a>/g)];
  const readmeOverride = readme !== read('SPONSORS.md') ? descriptionEs : null;
  const expectedBanners = [
    {
      url: sponsorUrl,
      src: 'assets/sponsors/serpapi-banner-compact.png',
      alt: readmeOverride ? `SerpApi. ${readmeOverride}` : `SerpApi. ${description}`,
    },
  ];
  assert.equal(banners.length, expectedBanners.length);
  for (const expected of expectedBanners) {
    const banner = banners.find(match => match[1] === expected.url);
    assert.ok(banner, expected.url);
    const source = Object.fromEntries([...banner[2].matchAll(/([\w-]+)="([^"]*)"/g)].map(match => [match[1], match[2]]));
    assert.equal(source.media, '(min-width: 768px)');
    assert.equal(source.srcset, expected.src);
    assert.equal(source.width, '48%');
    const attrs = Object.fromEntries([...banner[3].matchAll(/([\w-]+)="([^"]*)"/g)].map(match => [match[1], match[2]]));
    assert.equal(attrs.src, expected.src);
    assert.equal(attrs.alt, expected.alt);
    assert.ok(Number(attrs.width) > 0 && Number(attrs.width) <= 440);
    const image = fs.readFileSync(path.join(root, attrs.src));
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(image.readUInt32BE(20) > 0);
    assert.ok(image.readUInt32BE(16) / image.readUInt32BE(20) >= 3);
  }
  assert.ok(placement.includes('Tu apoyo mantiene todas las lecciones gratuitas y de código abierto.'));
  assert.ok(placement.includes('href="#supporters"'));
  assert.ok(placement.includes('href="SPONSORS.md"'));
  assert.ok(readme.includes('\n## Patrocina el proyecto\n'));
  assert.doesNotMatch(readme, /### Current sponsors|\| Tier \|/);
  assert.match(readme, /<p align="center"><sub><b>[\d,]+<\/b> (readers|lectores)/);
});

test('backer listings are reachable and preserve existing supporters', () => {
  for (const file of ['README.md', 'SPONSORS.md']) {
    assert.match(read(file), /\[[^\]]+\]\(BACKERS\.md\)/, file);
  }
  const backers = read('BACKERS.md');
  assert.match(backers, /^# Backers\n/);
  assert.ok(backers.includes(`[SerpApi](${sponsorUrl})`));
  assert.ok(backers.includes('[SPONSORS.md](SPONSORS.md)'));
  for (const name of ['CodeRabbit', 'Vercel Open Source Program']) {
    assert.ok(backers.includes(`[${name}](https://`), name);
  }
  for (const [, destination] of backers.matchAll(/\]\(([^)]+)\)/g)) {
    if (destination.startsWith('https://')) {
      assert.equal(new URL(destination).protocol, 'https:', destination);
    } else {
      assert.ok(fs.statSync(path.join(root, destination)).isFile(), destination);
    }
  }
});

test('supporter navigation survives translated README headings', () => {
  const translations = fs.readdirSync(path.join(root, 'i18n'), { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => path.join('i18n', entry.name, 'README.md'));
  assert.ok(translations.length > 0);
  for (const file of ['README.md', ...translations]) {
    const text = read(file);
    assert.ok(text.includes('href="#supporters"'), file);
    assert.ok(text.includes('<a id="supporters"></a>'), file);
    checkSponsorLink(text, file);
    const sources = [...text.matchAll(/<source media="\(min-width: 768px\)" srcset="([^"]+)" width="48%">/g)];
    assert.equal(sources.length, 1, file);
    for (const [, src] of sources) {
      assert.ok(fs.statSync(path.resolve(root, path.dirname(file), src)).isFile(), file);
      assert.ok(text.includes(`<img src="${src}"`), file);
    }
    if (file !== 'README.md') {
      assert.doesNotMatch(
        text,
        /Thank you to our sponsors\.|Your support keeps every lesson free and open source\.|See all supporters|SerpApi\. Web Search API|## Sponsor the work|Free, MIT-licensed, 523 lessons\.|See all sponsors and backers|Want to support the work\?/
      );
    }
  }
});

test('sponsor navigation accepts translated labels without accepting broken targets', () => {
  const file = 'i18n/he/README.md';
  checkSponsorLink('<a href="../../SPONSORS.md">Become a sponsor</a>', file);
  checkSponsorLink('<a href="../../SPONSORS.md">תמכו בפרויקט</a>', file);
  assert.throws(() => checkSponsorLink('<a href="SPONSORS.md">תמכו בפרויקט</a>', file));
  assert.throws(() => checkSponsorLink('<a href="../../SPONSORS.md"> </a>', file));
});

test('sponsors page is rendered from SPONSORS.md at build time', () => {
  const { renderSponsorsMarkdown } = require('./build.js');
  const page = read('site/sponsors.html');
  const generated = between(page, '<!-- GENERATED:SPONSORS:START -->\n', '\n          <!-- GENERATED:SPONSORS:END -->', 'site/sponsors.html');
  assert.equal(generated, renderSponsorsMarkdown(read('SPONSORS.md')));
  assert.ok(generated.startsWith('<h1 id="patrocinio">Patrocinio</h1>'));
  for (const anchor of ['hardware-lab-partner', 'reglas-estrictas', 'anclas-de-precio']) {
    assert.ok(generated.includes(`id="${anchor}"`), anchor);
    assert.ok(generated.includes(`href="#${anchor}"`), anchor);
  }
  assert.ok(generated.includes(`<a href="${sponsorUrl}" target="_blank" rel="noopener"><picture><source media="(prefers-color-scheme: dark)" srcset="https://serpapi.com/assets/media_kit/logo-with-wordmark-white.svg">`));
  assert.ok(generated.includes('href="https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/BACKERS.md" target="_blank" rel="noopener"'));
  assert.ok(generated.includes('<td class="align-right">521,690</td>'));
  assert.ok(generated.includes('<td class="align-right">280,632</td>'));
  assert.ok(generated.includes('<td class="align-right">65,223</td>'));
  assert.ok(generated.includes('<td class="align-right">11,000+</td>'));
  assert.ok(generated.includes('<li><strong>Base de código abierto</strong>'));
  const mailto = '<a href="mailto:ghumare64@gmail.com">ghumare64@gmail.com</a>';
  const howTo = between(generated, '<h2 id="cmo-patrocinar">', '<h2 ', 'site/sponsors.html');
  assert.ok(howTo.includes('github.com/sponsors/rohitg00'));
  assert.ok(howTo.includes('GitHub Sponsors gestiona la facturación, los recibos y los formularios fiscales.'));
  assert.ok(howTo.includes(`duda de facturación, escribe a ${mailto}`));
  const steps = between(generated, '<h2 id="cmo-convertirte-en-patrocinador">', '</ol>', 'site/sponsors.html');
  assert.ok(steps.includes(`A partir de Silver, envía un email a ${mailto} con:`));
  assert.ok(steps.includes(`a nombre de tu empresa, escribe a ${mailto}.`));
  assert.doesNotMatch(generated, /\n\s*\[Babel\]/);
});

test('sponsor markdown keeps only allowlisted HTML and safe links', () => {
  const { renderSponsorsMarkdown } = require('./build.js');
  const html = renderSponsorsMarkdown([
    '<img src="https://example.com/logo.svg" onerror="alert(1)" alt="Logo" width="120">',
    '<script>alert(1)</script> <a href="javascript:alert(1)">bad</a>',
    '[plain](javascript:alert) [parent](../secret.md) [anchor](#tiers)',
    '[mail](mailto:billing@example.com) [bad mail](mailto:a@b.com?bcc=c@d.com)',
  ].join('\n'));
  assert.ok(html.includes('<img src="https://example.com/logo.svg" alt="Logo" width="120">'));
  assert.doesNotMatch(html, /<script|<a href="javascript|onerror|href="[^"]*\.\./);
  assert.equal((html.match(/<a /g) || []).length, (html.match(/<\/a>/g) || []).length);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('bad&lt;/a&gt;'));
  assert.ok(html.includes('plain parent <a href="#tiers">anchor</a>'));
  assert.ok(html.includes('<a href="mailto:billing@example.com">mail</a> bad mail'));
});

test('the hamburger menu and every page footer link to the sponsors page', () => {
  const pages = fs.readdirSync(path.join(root, 'site')).filter(name => name.endsWith('.html'));
  let footers = 0;
  for (const page of pages) {
    const text = read(path.join('site', page));
    if (!text.includes('<div class="footer-links">')) continue;
    footers++;
    const links = between(text, '<div class="footer-links">', '</div>', page);
    assert.ok(links.includes('<a href="sponsors.html">Patrocina el proyecto</a>'), page);
  }
  assert.ok(footers >= 13);
  assert.ok(read('site/header.js').includes("ensureNavigationLink(nav, 'sponsors.html', 'Patrocina el proyecto', 'header-mobile-only');"));
  const uiKeys = JSON.parse(read('site/ui-strings.json')).keys;
  assert.ok(uiKeys.includes('Sponsor us') || uiKeys.includes('Patrocina el proyecto'));
  const vercel = JSON.parse(read('vercel.json'));
  assert.ok(vercel.rewrites.some(rule => rule.source === '/sponsors' && rule.has && rule.destination === '/agent-pages/sponsors.md'));
  assert.ok(vercel.rewrites.some(rule => rule.source === '/sponsors' && !rule.has && rule.destination === '/sponsors.html'));
  assert.equal(require('../lib/agent-content').PAGES['/sponsors'], 'sponsors.html');
});

test('sponsor changes are reserved for maintainers', () => {
  const contributing = read('CONTRIBUTING.md').replace(/\s+/g, ' ');
  assert.ok(contributing.includes('Las propuestas de los colaboradores no pueden modificar los patrocinios mediante una solicitud de incorporación de cambios (pull request).'), 'CONTRIBUTING.md');
  assert.ok(contributing.includes('El responsable del mantenimiento gestiona los nombres, logotipos, enlaces y niveles de patrocinio.'), 'CONTRIBUTING.md');
  const sponsors = read('SPONSORS.md').replace(/\s+/g, ' ');
  assert.ok(sponsors.includes('Los cambios de patrocinio no se aceptan mediante pull requests de colaboradores.'), 'SPONSORS.md');
  assert.ok(sponsors.includes('Los nombres, logos, enlaces y asignaciones de nivel de los sponsors los gestiona el mantenedor.'), 'SPONSORS.md');
});
