'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const rows = [
  { lines: ['# syntax=docker/sandbox-kit:3'], note: 'despacha el frontend, sandbox-kit 3.0.0-m.8' },
  { lines: ['schemaVersion: "3"'], note: 'REQUIRED, exactamente la cadena "3" (kitspec 4)' },
  { lines: ['kind: workload'], note: 'workload, mixin o set (kitspec 4)' },
  { lines: ['displayName: hello-kit'], note: 'pasa a org.opencontainers.image.title' },
  { lines: ['description: A shell workload with one', '  network grant, in the v3 descriptor form.'], note: 'pasa a org.opencontainers.image.description' },
  { lines: ['version: "1.0.0"'], note: 'pasa a org.opencontainers.image.version' },
  { lines: ['licenses: [Apache-2.0]'], note: 'pasa a org.opencontainers.image.licenses' },
  { lines: ['build: |', '  FROM docker/sandbox-templates:shell', '  COPY HELLO.md /home/agent/HELLO.md'], note: 'la receta de las capas (kitspec 3.2)' },
  { lines: ['capabilities:', '  - type: com.docker.sandbox/network-policy@2', '    config:', '      runtime:', '        allow:', '          - example.com'], note: 'una lista de type y config (kitspec 7)' },
];

const annotations = [
  { key: 'vnd.docker.sandbox.kit.descriptor', value: 'kit.yaml como JSON, más 402 deb/ provides' },
  { key: 'vnd.docker.sandbox.kit.schema-version', value: '"3"' },
  { key: 'vnd.docker.sandbox.kit.capabilities', value: 'com.docker.sandbox/network-policy@2' },
  { key: 'vnd.docker.sandbox.kit.built-by', value: 'docker/sandbox-kit 3.0.0-m.8, 129be2ff' },
];

module.exports = figure('fig-4-1', {
  height: 612,
  title: 'Un descriptor v3 y el manifest de imagen que lo lleva',
  desc: 'Izquierda: las nueve entradas de nivel superior del kit.yaml del kit hello, desde la línea syntax hasta la lista capabilities, cada una con una nota de lo que se convierte. Derecha: lo que devolvió el registro local para m101/hello-kit:v1, un OCI image index sin annotations y el manifest de imagen linux/arm64. El manifest lleva cuatro annotations vnd.docker.sandbox.kit, el descriptor como JSON con 402 deb provides derivados, schema-version 3, la capability network-policy@2 y built-by sandbox-kit 3.0.0-m.8, más cuatro claves org.opencontainers.image, el config OCI y 16 capas con las fuentes preparadas en /usr/share/sandbox/kit/kit. Las líneas teal conectan cada fila del descriptor con la annotation o capa en la que se convierte.',
}, f => {
  f.kicker(20, 18, 'kit.yaml de hello-kit, tal cual');
  f.kicker(356, 18, 'lo que devolvió el registro');
  f.box({ x: 20, y: 28, w: 306, h: 26, hue: 'green', title: 'hello-kit/kit.yaml', titleSize: 11.5, align: 'left', pad: 8 });

  const rowTops = [];
  let y = 54;
  rows.forEach(row => {
    const h = row.lines.length * 15 + 24;
    rowTops.push(y);
    f.rect(20, y, 306, h, { fill: color('paper'), stroke: color('panel-edge') });
    row.lines.forEach((line, index) => {
      const indent = line.length - line.trimStart().length;
      f.text(26 + indent * 6.6, y + 15 + index * 15, line.trimStart(), { size: 11 });
    });
    f.text(26, y + h - 7, row.note, { size: 11, serif: true, hue: 'ink-soft' });
    y += h;
  });

  const right = 356;
  f.rect(right, 28, 264, 72, { fill: color('panel'), stroke: color('grey-ink') });
  f.text(right + 8, 45, 'OCI image index, tag v1', { size: 12, weight: 700 });
  f.text(right + 8, 61, 'application/vnd.oci.image.index.v1+json', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(right + 8, 76, 'linux/arm64 y un manifest de attestation', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(right + 8, 91, 'annotations: ninguna', { size: 11, serif: true, hue: 'ink-soft' });

  f.rect(right, 108, 264, 414, { fill: color('panel'), stroke: color('grey-ink') });
  f.text(right + 8, 125, 'manifest de plataforma, linux/arm64', { size: 12, weight: 700 });
  f.text(right + 8, 141, 'application/vnd.oci.image.manifest.v1+json', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(right + 8, 162, 'annotations', { size: 11, hue: 'ink-soft' });
  const annCenters = annotations.map((annotation, index) => {
    const top = 168 + index * 46;
    f.rect(right + 8, top, 252, 42, { fill: color('teal-fill'), stroke: color('teal-ink') });
    f.text(right + 10, top + 16, annotation.key, { size: 11, hue: 'teal' });
    f.text(right + 10, top + 33, annotation.value, { size: 11, serif: true, hue: 'ink-soft' });
    return top + 21;
  });
  f.rect(right + 8, 352, 252, 58, { fill: color('teal-fill'), stroke: color('teal-ink') });
  f.text(right + 10, 368, 'org.opencontainers.image.*', { size: 11, hue: 'teal' });
  f.text(right + 10, 384, 'title hello-kit, version 1.0.0,', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(right + 10, 399, 'licenses Apache-2.0, description', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(right + 8, 416, 252, 40, { fill: color('paper'), stroke: color('panel-edge') });
  f.text(right + 12, 432, 'config', { size: 11, hue: 'ink-soft' });
  f.text(right + 12, 448, 'application/vnd.oci.image.config.v1+json', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(right + 8, 462, 252, 54, { fill: color('green-fill'), stroke: color('green-ink') });
  f.text(right + 12, 478, '16 capas', { size: 11, hue: 'green' });
  f.text(right + 12, 494, 'shell template, HELLO.md y fuentes', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(right + 12, 509, 'preparadas en /usr/share/sandbox/kit/kit', { size: 11, serif: true, hue: 'ink-soft' });

  const link = (fromY, toY, lane) => f.path(`M326 ${fromY} H${lane} V${toY} H${right + 7}`, { style: 'write', packet: false });
  link(rowTops[7] + 18, 489, 331);
  link(rowTops[3] + 34, 381, 335);
  link(rowTops[0] + 12, annCenters[3], 339);
  link(rowTops[1] + 19, annCenters[1], 343);
  link(41, annCenters[0], 347);
  link(rowTops[8] + 50, annCenters[2], 351);

  f.text(20, 548, 'docker buildx build -f fixtures/kits/hello-kit/kit.yaml --builder m101-builder', { size: 11 });
  f.text(33.2, 564, '-t m101-registry:5000/m101/hello-kit:v1 --push fixtures/kits/hello-kit', { size: 11 });
  f.text(20, 584, 'Con el driver docker por defecto el push no conservó annotation (28-manifest-docker-driver.json).', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 600, 'El index no lleva ninguna de las ocho, pese a kitspec 9.3 (28-index.json).', { size: 11, serif: true, hue: 'ink-soft' });
});
