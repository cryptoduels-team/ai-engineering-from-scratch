const fs = require('node:fs');
const path = require('node:path');
const { ORIGIN, PAGES } = require('../lib/agent-content');
const { agentFrontMatter } = require('../lib/agent-search');

const ROOT = path.join(__dirname, '..');
const { githubSourceUrl } = require('./build');

function pageMarkdown(html, filename) {
  const content = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || '';
  const title = html.match(/<title>(.*?)<\/title>/i)?.[1] || filename;
  const text = content.replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, value) => '\n\n' + '#'.repeat(Number(level)) + ' ' + value + '\n\n')
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, value) => `[${value.replace(/<[^>]*>/g, '').trim()}](${new URL(href.replace(/&amp;/g, '&'), ORIGIN + '/' + filename).href})`)
    .replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/(?:p|div|section|ul|ol|pre)>/gi, '\n\n')
    .replace(/<br\s*\/?\s*>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g, entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ' })[entity])
    .replace(/[ \t]+/g, ' ').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return `${agentFrontMatter()}# ${title}\n\nPágina canónica: ${ORIGIN}/${filename === 'index.html' ? '' : filename}\n\n${text}\n\n[Índice del currículo](${ORIGIN}/llms.txt) | [Documentación de la API y MCP](${ORIGIN}/docs)\n`;
}

const DISCOVERY_HEADING = '## API y MCP';

function withDiscovery(llms) {
  if (llms.split('\n').includes(DISCOVERY_HEADING)) return llms;
  const discovery = `${DISCOVERY_HEADING}\n\n- [Documentación de la API de AI Engineering from Scratch](${ORIGIN}/docs): API pública de solo lectura, política de autenticación, errores, cuotas y versionado.\n- [OpenAPI 3.1](${ORIGIN}/openapi.json): operaciones REST tipadas.\n- [Manifiesto MCP](${ORIGIN}/server.json): conectar mediante Streamable HTTP en ${ORIGIN}/mcp.\n\n`;
  const at = llms.search(/^## /m);
  return at < 0 ? llms.trimEnd() + '\n\n' + discovery : llms.slice(0, at) + discovery + llms.slice(at);
}

function build() {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'lesson-seo.json'), 'utf8'));
  const entries = Object.values(manifest.lessons).map(entry => {
    const original = `${entry.path}/docs/en.md`;
    const local = (entry.path.startsWith('phases/') ? 'site/i18n/es/' : '') + entry.path + '/docs/es.md';
    return {
      path: entry.path, kind: 'lesson', title: entry.title, description: entry.description,
      url: entry.canonicalUrl, sourceUrl: githubSourceUrl(original, 'blob'),
      translations: [...new Set(['es', ...(entry.translations || [])])],
      markdown: fs.readFileSync(path.join(ROOT, original), 'utf8'),
      spanish: { sourceUrl: githubSourceUrl(local, 'blob'), markdown: fs.readFileSync(path.join(ROOT, local), 'utf8') },
    };
  });
  const projects = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n/es/site/projects.json'), 'utf8'));
  for (const directory of fs.readdirSync(path.join(ROOT, 'projects')).sort()) {
    if (directory.startsWith('_') || !fs.existsSync(path.join(ROOT, 'projects', directory, 'project.json'))) continue;
    const project = JSON.parse(fs.readFileSync(path.join(ROOT, 'projects', directory, 'project.json'), 'utf8'));
    const resourcePath = `projects/${directory}`;
    entries.push({ path: resourcePath, kind: 'project', title: projects[`proj:${project.id}:title`] || project.title,
      description: projects[`proj:${project.id}:summary`] || project.summary, url: `${ORIGIN}/project.html?id=${encodeURIComponent(project.id)}`,
      sourceUrl: githubSourceUrl(`${resourcePath}/README.md`, 'blob'),
      markdown: fs.readFileSync(path.join(ROOT, resourcePath, 'README.md'), 'utf8'),
    });
  }
  entries.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  fs.mkdirSync(path.join(ROOT, 'generated'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'generated/agent-content.json'), JSON.stringify(entries));
  fs.mkdirSync(path.join(__dirname, 'agent-pages'), { recursive: true });
  for (const filename of new Set(Object.values(PAGES))) {
    const markdown = filename === 'developer.html'
      ? agentFrontMatter() + fs.readFileSync(path.join(__dirname, 'developer.md'), 'utf8')
      : pageMarkdown(fs.readFileSync(path.join(__dirname, filename), 'utf8'), filename);
    fs.writeFileSync(path.join(__dirname, 'agent-pages', filename.replace('.html', '.md')), markdown);
  }
  const llmsPath = path.join(__dirname, 'llms.txt');
  const llms = fs.readFileSync(llmsPath, 'utf8');
  const next = withDiscovery(llms);
  if (next !== llms) fs.writeFileSync(llmsPath, next);
  console.log(`Built ${entries.length} agent resources and ${new Set(Object.values(PAGES)).size} Markdown pages.`);
}

if (require.main === module) build();
module.exports = { pageMarkdown, withDiscovery, build };
