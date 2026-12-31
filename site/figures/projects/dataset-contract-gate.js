(function () {
  'use strict';
  const range = (key, label, value, max) => ({ key, label, type: 'range', min: 0, max, step: 1, value });
  window.AIFSProjectFigures.register('pj-dataset-contract-gate-1', {
    title: 'Rechaza contratos contradictorios antes de leer filas',
    steps: [{ label: 'Declarar', detail: 'Nombra un campo y su intervalo numérico permitido.' }, { label: 'Validar', detail: 'Exige que el mínimo no exceda el máximo.' }, { label: 'Continuar', detail: 'Solo un contrato válido puede evaluar registros.' }],
    caption: 'Una política mala es un error de entrada, separado de un fallo de calidad del conjunto de datos.',
    lab: { controls: [range('min', 'Tokens mínimos', 0, 20), range('max', 'Tokens máximos', 10, 20)], calculate(values) {
      return { summary: values.min <= values.max ? 'Intervalo de contrato válido.' : 'Contrato inválido: el mínimo excede el máximo.', metrics: [{ label: 'Mínimo', value: values.min }, { label: 'Máximo', value: values.max }, { label: 'Ancho del intervalo', value: Math.max(0, values.max - values.min) }] };
    } },
  });
  window.AIFSProjectFigures.register('pj-dataset-contract-gate-2', {
    title: 'Comprueba los tipos antes de comparar límites',
    steps: [{ label: 'Leer', detail: 'Analiza el escalar JSON suministrado.' }, { label: 'Tipo', detail: 'Exige un entero sin coaccionar cadenas ni Booleanos.' }, { label: 'Límite', detail: 'Acepta enteros de cero a diez.' }],
    caption: 'Esta etapa modela un campo entero con min=0 y max=10.',
    lab: { controls: [{ key: 'value', label: 'Valor JSON', type: 'text', value: 'true' }], calculate(values) {
      let value;
      try { value = JSON.parse(values.value); } catch (_) { return { summary: 'Entrada JSON inválida.', metrics: [] }; }
      let rule = 'pass';
      if (typeof value !== 'number' || !Number.isSafeInteger(value)) rule = 'type';
      else if (value < 0) rule = 'min';
      else if (value > 10) rule = 'max';
      return { summary: 'Resultado de la regla: ' + rule, columns: ['Entrada', 'Tipo en tiempo de ejecución', 'Resultado'], rows: [[values.value, typeof value, rule]] };
    } },
  });
  window.AIFSProjectFigures.register('pj-dataset-contract-gate-3', {
    title: 'Aísla cada miembro duplicado',
    steps: [{ label: 'Indexar', detail: 'Asocia claves a números de fila basados en uno.' }, { label: 'Agrupar', detail: 'Conserva los grupos con dos o más filas.' }, { label: 'Marcar', detail: 'Marca cada miembro, incluida la primera.' }],
    caption: 'Introduce un array JSON de IDs de cadena. Las mayúsculas siguen siendo significativas.',
    lab: { controls: [{ key: 'ids', label: 'IDs de registro', type: 'text', value: '["a","b","a","c"]' }], calculate(values) {
      let ids;
      try { ids = JSON.parse(values.ids); } catch (_) { return { summary: 'Introduce un array JSON.', metrics: [] }; }
      if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string')) return { summary: 'Cada ID debe ser una cadena.', metrics: [] };
      const index = new Map();
      ids.forEach((id, i) => { if (!index.has(id)) index.set(id, []); index.get(id).push(i + 1); });
      const groups = Array.from(index.values()).filter(rows => rows.length > 1);
      return { summary: groups.length + ' grupos duplicados.', metrics: [{ label: 'Filas aisladas', value: groups.reduce((sum, rows) => sum + rows.length, 0) }], columns: ['Filas de origen'], rows: groups.map(rows => [rows.join(', ')]) };
    } },
  });
  window.AIFSProjectFigures.register('pj-dataset-contract-gate-4', {
    title: 'Una partición limpia puede seguir fallando la puerta del conjunto de datos',
    steps: [{ label: 'Particionar', detail: 'Separa las filas inválidas de las filas aceptadas.' }, { label: 'Conjunto de datos', detail: 'Comprueba el tamaño original del lote.' }, { label: 'Puerta', detail: 'Exige ningún problema de fila y ningún problema del conjunto de datos.' }],
    caption: 'La puerta concierne al lote suministrado. Exportar las filas aceptadas no borra sus fallos.',
    lab: { controls: [range('rows', 'Filas de entrada', 4, 12), range('bad', 'Filas con problemas', 3, 12), range('minimum', 'Tamaño mínimo del lote', 1, 12)], calculate(values) {
      const bad = Math.min(values.bad, values.rows), accepted = values.rows - bad, failedSize = values.rows < values.minimum;
      return { summary: !bad && !failedSize ? 'PASS: el lote de entrada cumple ambas reglas.' : 'FAIL: inspecciona la evidencia de fila y de conjunto de datos.', metrics: [{ label: 'Aceptadas', value: accepted }, { label: 'Aisladas', value: bad }, { label: 'Comprobación de tamaño mínimo', value: failedSize ? 'fail' : 'pass' }], bars: [{ label: 'Filas aceptadas', value: accepted, max: Math.max(1, values.rows) }, { label: 'Filas aisladas', value: bad, max: Math.max(1, values.rows) }] };
    } },
  });
})();