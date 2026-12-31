// T9/S6 — certificaciones y evaluaciones en ES. Dominio verificado MET por el
// verify de T9 (sin blockers): este test FIJA el estado verificado, por lo que
// no hubo RED — pasa desde la primera ejecución como prueba de preservación.
// Base: probe del verify de certificaciones. Ajuste del writer: ALLOW incluye
// example.com — «other-client.json» (mcpa-f mock-02 q040) es una URL de fixture
// del spec MCP (dominio de ejemplo), no prosa EN; el match era la stopword
// «other» dentro de la URL.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const EN = /\b(the|and|you|your|with|that|this|what|which|should|would|from|are|was|has|have|will|not|but|them|they|their|how|why|when|cannot|please|there|these|those|been|following|below|other|for|each|answer|correct|option|question|scenario)\b/i;
const ALLOW = /RFC 2119|RFC 8174|MUST|SHOULD|MAY|404 Not Found|not-found|method-not-found|jsonrpc|instructions|Use tools|Before answering|Architecture and Components|Interactions and Execution|Security and Governance|Use Cases and Ecosystem|Anthropic|Claude|GitHub|Model Context Protocol|example\.com/i;

test('assessments sin prosa EN', () => {
  let n = 0;
  for (const r of ['certifications/claude/assessments', 'certifications/mcpa/assessments'])
    for (const d of fs.readdirSync(path.join(root, r)))
      for (const f of fs.readdirSync(path.join(root, r, d))) {
        if (!f.endsWith('.json')) continue;
        const j = JSON.parse(fs.readFileSync(path.join(root, r, d, f), 'utf8'));
        assert.match(j.title, /(Diagnóstico|Mock)/, `${r}/${d}/${f}`);
        for (const q of j.questions || []) { n++;
          for (const s of [q.prompt, q.explanation, ...(q.options || [])])
            if (typeof s === 'string' && EN.test(s) && !ALLOW.test(s))
              assert.fail(`EN en ${r}/${d}/${f} ${q.id}: ${s.slice(0, 80)}`);
        }
      }
  assert.ok(n >= 500, `preguntas: ${n}`);
});

test('certification-data.js ES horneado', () => {
  const src = fs.readFileSync(path.join(root, 'site/certification-data.js'), 'utf8');
  const g = {}; new Function('g', src.replace('const CERTIFICATIONS', 'g.CERTIFICATIONS'))(g);
  assert.equal(src.includes('El ciclo del agente'), false);
  let desc = 0;
  for (const l of Object.values(g.CERTIFICATIONS.lessonsByPath)) {
    assert.equal(l.quiz.questions.length, 6);
    for (const o of l.files?.outputs || []) if (o.description?.trim()) { desc++;
      if (EN.test(o.description) && !ALLOW.test(o.description))
        assert.fail(`EN en output ${o.name}: ${o.description.slice(0, 80)}`); }
  }
  assert.equal(desc, 54);
  for (const a of Object.values(g.CERTIFICATIONS.assessmentsById))
    assert.match(a.title, /(Diagnóstico de|Mock)/);
});