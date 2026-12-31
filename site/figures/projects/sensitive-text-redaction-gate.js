(function () {
  'use strict';
  const text = (key, label, value) => ({ key, label, type: 'text', value });
  const span = (start, end) => ({ start, end });
  function union(intervals) {
    const result = [];
    for (const entry of intervals.slice().sort((a, b) => a.start - b.start)) {
      const last = result[result.length - 1];
      if (last && entry.start < last.end) last.end = Math.max(last.end, entry.end);
      else result.push({ ...entry });
    }
    return result;
  }
  function literalMatches(value, literal) {
    const chars = Array.from(value), needle = Array.from(literal), result = [];
    if (!needle.length) return result;
    for (let i = 0; i <= chars.length - needle.length; i += 1) {
      if (needle.every((character, j) => chars[i + j] === character)) result.push(span(i, i + needle.length));
    }
    return result;
  }
  window.AIFSProjectFigures.register('pj-sensitive-text-redaction-gate-1', {
    title: 'Localiza cada literal exacto, incluidas las coincidencias superpuestas',
    steps: [{ label: 'Leer', detail: 'Indexa caracteres Unicode.' }, { label: 'Comparar', detail: 'Compara cada inicio candidato.' }, { label: 'Registrar', detail: 'Retiene desplazamientos sin la subcadena de origen.' }],
    caption: 'Este control ilustra el detector de literales. Python también suministra los detectores de correo y IPv4 probados por separado.',
    lab: { controls: [text('text', 'Texto de entrada', 'banana'), text('literal', 'Literal exacto', 'ana')], calculate(values) {
      const matches = literalMatches(values.text, values.literal);
      return { summary: matches.length + ' coincidencias exactas; los desplazamientos de fin son exclusivos.', metrics: [{ label: 'Caracteres', value: Array.from(values.text).length }, { label: 'Coincidencias', value: matches.length }], columns: ['Inicio', 'Fin'], rows: matches.map(item => [item.start, item.end]) };
    } },
  });
  window.AIFSProjectFigures.register('pj-sensitive-text-redaction-gate-2', {
    title: 'Cuenta una vez los caracteres superpuestos',
    steps: [{ label: 'Ordenar', detail: 'Lee los intervalos por desplazamiento de inicio.' }, { label: 'Fusionar', detail: 'Extiende el fin actual para los rangos que se intersectan.' }, { label: 'Sumar', detail: 'Suma las longitudes de intervalos disjuntos.' }],
    caption: 'Los intervalos adyacentes permanecen separados; los intervalos que se intersectan forman su unión completa.',
    lab: { controls: [{ key: 'start', label: 'Inicio del segundo', type: 'range', min: 0, max: 8, value: 3, step: 1 }, { key: 'length', label: 'Longitud del segundo', type: 'range', min: 1, max: 5, value: 3, step: 1 }], calculate(values) {
      const original = [span(1, 4), span(values.start, values.start + values.length)], merged = union(original);
      return { summary: original.length + ' rangos del detector pasan a ' + merged.length + ' rangos disjuntos.', columns: ['Inicio', 'Fin'], rows: merged.map(item => [item.start, item.end]), metrics: [{ label: 'Caracteres eliminados', value: merged.reduce((total, item) => total + item.end - item.start, 0) }] };
    } },
  });
  window.AIFSProjectFigures.register('pj-sensitive-text-redaction-gate-3', {
    title: 'Avanza a través de los desplazamientos originales',
    steps: [{ label: 'Detectar', detail: 'Encuentra rangos de literal exacto.' }, { label: 'Reemplazar', detail: 'Añade los huecos intactos y los marcadores de reemplazo.' }, { label: 'Finalizar', detail: 'Añade el sufijo después del último desplazamiento original.' }],
    caption: 'La longitud del reemplazo nunca cambia las coordenadas originales.',
    lab: { controls: [text('text', 'Texto de entrada', '🌳 banana basket'), text('literal', 'Literal exacto', 'ana')], calculate(values) {
      const chars = Array.from(values.text), merged = union(literalMatches(values.text, values.literal));
      let cursor = 0, output = '';
      for (const item of merged) { output += chars.slice(cursor, item.start).join('') + '[REDACTED]'; cursor = item.end; }
      output += chars.slice(cursor).join('');
      return { summary: output, metrics: [{ label: 'Rangos de reemplazo', value: merged.length }, { label: 'Caracteres originales', value: chars.length }, { label: 'Caracteres de salida', value: Array.from(output).length }] };
    } },
  });
  window.AIFSProjectFigures.register('pj-sensitive-text-redaction-gate-4', {
    title: 'Distingue la cobertura de que el detector pase',
    steps: [{ label: 'Escanear', detail: 'Ejecuta los detectores compatibles.' }, { label: 'Exportar', detail: 'Escribe registros redactados y recibos de desplazamientos.' }, { label: 'Revisar', detail: 'Los tipos de entidad no compatibles pueden permanecer.' }],
    caption: 'Los conteos sintéticos etiquetados miden este fixture solo. Un conteo residual cero no es prueba de anonimización.',
    lab: { controls: [{ key: 'supported', label: 'Entidades compatibles etiquetadas', type: 'range', min: 0, max: 10, value: 4, step: 1 }, { key: 'unsupported', label: 'Entidades no compatibles etiquetadas', type: 'range', min: 0, max: 10, value: 2, step: 1 }], calculate(values) {
      const total = values.supported + values.unsupported;
      return { summary: values.unsupported + ' entidades no compatibles permanecen para revisión.', metrics: [{ label: 'Eliminadas', value: values.supported }, { label: 'Restantes', value: values.unsupported }, { label: 'Cobertura del fixture', value: total ? Math.round(values.supported / total * 100) + '%' : 'Sin entidades etiquetadas' }], bars: [{ label: 'Eliminadas entre las entidades etiquetadas del fixture', value: values.supported, max: Math.max(1, total) }] };
    } },
  });
})();