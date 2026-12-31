'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const outages = load(path.join(__dirname, '../../capture/lab/summary/dependency-loss-x86.json')).outages;
const lag = key => outages[key].summary.suspended.last_failure_t - outages[key].dependency_ready_t;
const kube = outages['kube-apiserver'].summary;
const panels = [
  { key: 'postgres', name: 'Postgres fuera', sign: `un timeout a los 9 s, luego 500. Los nuevos resumes fallan por ${lag('postgres')} s tras ready.` },
  { key: 'ate-api-server', name: 'ate-api-server fuera', sign: '503 dentro de 5 s. El router encuentra los pods nuevos solo.' },
  { key: 'kube-apiserver', name: 'kube-apiserver fuera', sign: `${kube.running.ok_during_outage} de ${kube.running.requests_during_outage} requests y ${kube.suspended.ok_during_outage} de ${kube.suspended.requests_during_outage} nuevos resumes servidos.` },
];
const streams = [
  { key: 'running', name: 'actor en running', span: 1 },
  { key: 'suspended', name: 'nuevo resume', span: 5 },
  { key: 'proxy', name: 'vía proxy', span: 1 },
];
const LEFT = 118;
const SCALE = 3.3;
const FIRST = -10;
const LAST = 120;
const px = t => LEFT + (Math.min(Math.max(t, FIRST), LAST) - FIRST) * SCALE;

function runs(points, span) {
  const sorted = points.slice().sort((a, b) => a.t - b.t);
  const out = [];
  sorted.forEach((point, index) => {
    const next = sorted[index + 1];
    const end = next ? next.t : point.t + span;
    const last = out[out.length - 1];
    if (last && last.ok === point.ok) last.end = end;
    else out.push({ start: point.t, end, ok: point.ok });
  });
  return out;
}

module.exports = figure('fig-8-2', {
  height: 392,
  title: 'Tres outages, segundo a segundo',
  desc: 'Tres paneles, uno por cada dependencia que se quitó: Postgres por 61 segundos, ate-api-server por 60 segundos, y el Kubernetes API server por 86 segundos. Las peticiones a un actor en running y los nuevos resumes fallan en los dos primeros paneles y todas tienen éxito en el tercero, donde solo fallan las peticiones vía kubectl ate proxy. El conteo de requests fallidos está al final de cada fila.',
}, f => {
  f.rect(20, 14, 12, 8, { fill: color('green-ink'), stroke: 'none' });
  f.text(38, 22, 'la request regresó 200', { size: 11, hue: 'ink-soft' });
  f.rect(190, 14, 12, 8, { fill: color('rose-ink'), stroke: 'none' });
  f.text(208, 22, 'la request falló', { size: 11, hue: 'ink-soft' });
  f.rect(320, 12, 12, 12, { hue: 'grey', stroke: 'none' });
  f.text(338, 22, 'dependencia fuera', { size: 11, hue: 'ink-soft' });
  f.rule(468, 12, 468, 24, { hue: 'ink', dash: 'dashed' });
  f.text(476, 22, 'ready de nuevo', { size: 11, hue: 'ink-soft' });

  panels.forEach((panel, index) => {
    const data = outages[panel.key];
    const top = 46 + index * 100;
    f.kicker(20, top + 88, `${panel.name}, ${data.outage_seconds} s`, { hue: 'ink-soft' });
    f.text(620, top + 14, panel.sign, { size: 11, serif: true, anchor: 'end', hue: 'ink-soft' });
    f.rect(px(0), top + 24, px(data.outage_seconds) - px(0), 60, { hue: 'grey', stroke: 'none' });
    streams.forEach((stream, row) => {
      const y = top + 32 + row * 18;
      const points = data.per_second[stream.key];
      const failed = points.filter(point => !point.ok).length;
      f.text(20, y + 9, stream.name, { size: 11, serif: true, hue: 'ink-soft' });
      for (const run of runs(points, stream.span)) {
        const x1 = px(run.start);
        const x2 = px(run.end);
        if (x2 - x1 < 0.5) continue;
        f.rect(x1, y, x2 - x1, 10, { fill: color(run.ok ? 'green-ink' : 'rose-ink'), stroke: 'none' });
      }
      f.text(620, y + 9, `${failed} fallidas`, { size: 11, anchor: 'end', weight: failed ? 700 : undefined, hue: failed ? 'rose' : 'green' });
    });
    f.rule(px(data.dependency_ready_t), top + 24, px(data.dependency_ready_t), top + 84, { hue: 'ink', dash: 'dashed' });
  });

  f.rule(px(FIRST), 352, px(LAST), 352, { hue: 'ink' });
  for (const t of [0, 30, 60, 90, 120]) {
    f.rule(px(t), 348, px(t), 356, { hue: 'ink' });
    f.text(px(t), 370, `${t} s`, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.text((px(FIRST) + px(LAST)) / 2, 388, 'segundos desde que la dependencia se fue', { size: 11.5, serif: true, anchor: 'middle', hue: 'ink-soft' });
});
