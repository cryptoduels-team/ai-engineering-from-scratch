(function () {
  'use strict';
  const unit = 'unidades didácticas';
  const number = (key, label, value) => ({ key, label, type: 'number', value, min: 0, step: 1 });
  const integer = (value, label) => {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(label + ' necesita un entero seguro no negativo.');
    return value;
  };
  const copy = value => JSON.parse(JSON.stringify(value));
  const item = (id, label, value, detail, tone = 'neutral') => ({ id, label, value, detail, tone });
  const lane = (id, label, items) => ({ id, label, items });
  const finish = frames => Object.assign({}, frames[frames.length - 1], { frames });
  const held = state => Object.values(state.holds).reduce((sum, value) => sum + value, 0);
  const available = state => state.limit - state.spent - held(state);
  const bars = state => [
    { label: 'Gastado', value: state.spent, max: state.limit, unit },
    { label: 'Retenido', value: held(state), max: state.limit, unit },
    { label: 'Disponible', value: available(state), max: state.limit, unit },
  ];
  function initialLedger(v, holdKey) {
    const state = {
      limit: integer(v.limit, 'Límite'), spent: integer(v.spent, 'Gasto anterior'),
      holds: { A: integer(v[holdKey], 'Retención existente A') }, closed: [],
    };
    integer(state.spent + held(state), 'Capacidad comprometida');
    if (available(state) < 0) throw new Error('El gasto anterior y las retenciones existentes deben caber en el límite.');
    return state;
  }
  function ledgerLanes(state, pending = []) {
    return [
      lane('spent', 'Gastado', [item('prior-spend', 'Uso anterior', state.spent, unit)]),
      lane('held', 'Retenido', Object.entries(state.holds).map(([id, amount]) => item('hold-' + id, 'Solicitud ' + id, amount, unit, 'warn'))),
      lane('available', 'Disponible', [item('free-capacity', 'Capacidad sin asignar', available(state), unit)]),
      lane('pending', 'Solicitud', pending),
    ];
  }
  function ledgerFrame(label, explanation, state, pending, extra) {
    return Object.assign({ label, explanation, summary: label, lanes: ledgerLanes(state, pending), bars: bars(state), receipt: copy(state) }, extra);
  }

  window.AIFSProjectFigures.register('pj-agent-budget-planner-1', {
    title: 'Estima una solicitud en unidades didácticas enteras',
    caption: 'Una estimación combina el costo del prompt y el tope de salida. Las tasas aquí son unidades didácticas arbitrarias.',
    lab: {
      question: 'Si el tope de salida es cero, ¿qué parte de la solicitud aún cuesta algo?',
      controls: [number('inputTokens', 'Tokens de entrada', 120), number('outputLimit', 'Tope de salida (tokens)', 40), number('inputRate', 'Tasa de entrada (unidades didácticas/token)', 2), number('outputRate', 'Tasa de salida (unidades didácticas/token)', 5)],
      scenarios: [{ label: 'Solicitud predeterminada', values: {} }, { label: 'Sin tokens de salida', values: { outputLimit: 0 } }, { label: 'Tope de salida mayor', values: { outputLimit: 400 } }],
      calculate(v) {
        const inputTokens = integer(v.inputTokens, 'Tokens de entrada'), outputLimit = integer(v.outputLimit, 'Tope de salida');
        const inputRate = integer(v.inputRate, 'Tasa de entrada'), outputRate = integer(v.outputRate, 'Tasa de salida');
        const inputCost = integer(inputTokens * inputRate, 'Producto de entrada'), outputCost = integer(outputLimit * outputRate, 'Producto de salida');
        const total = integer(inputCost + outputCost, 'Estimación total');
        const operands = [item('prompt', 'Tokens de entrada', inputTokens, 'tokens'), item('input-rate', 'Tasa de entrada', inputRate, unit + '/token'), item('output', 'Tope de salida', outputLimit, 'tokens'), item('output-rate', 'Tasa de salida', outputRate, unit + '/token')];
        const inputTerm = item('input-term', 'Costo del prompt', inputCost, unit, 'active');
        const outputTerm = item('output-term', 'Costo del tope de salida', outputCost, unit, 'active');
        return finish([
          { label: 'Valida los operandos', explanation: 'Los cuatro operandos deben ser enteros no negativos. El tope es un límite de tokens, no un recibo.', summary: 'Dos conteos de tokens y dos tasas enteras', lanes: [lane('operands', 'Operandos', operands), lane('products', 'Productos', [])], formula: 'tokens de entrada × tasa de entrada + tope de salida × tasa de salida' },
          { label: 'Precifica el prompt', explanation: 'Los tokens de entrada se cobran incluso cuando el tope de salida es cero.', summary: 'Costo del prompt calculado', lanes: [lane('operands', 'Operandos', operands), lane('products', 'Productos', [inputTerm])], links: [{ from: 'prompt', to: 'input-term', label: 'Multiplica por la tasa de entrada' }], formula: `${inputTokens} × ${inputRate} = ${inputCost} ${unit}`, metrics: [{ label: 'Costo del prompt', value: inputCost + ' ' + unit }] },
          { label: 'Precifica el tope de salida', explanation: 'Multiplica los tokens de salida máximos permitidos por la tasa de salida. Aún no se ha observado ningún uso real.', summary: 'Ambos componentes de costo calculados', lanes: [lane('operands', 'Operandos', operands), lane('products', 'Productos', [inputTerm, outputTerm])], links: [{ from: 'output', to: 'output-term', label: 'Multiplica por la tasa de salida' }], formula: `${outputLimit} × ${outputRate} = ${outputCost} ${unit}`, metrics: [{ label: 'Costo del prompt', value: inputCost }, { label: 'Costo del tope de salida', value: outputCost }] },
          { label: 'Suma la estimación', explanation: `La solicitud necesita un tope de ${total} ${unit}. La liquidación usará más tarde un recibo real.`, summary: 'Tope estimado: ' + total + ' ' + unit, lanes: [lane('products', 'Componentes de costo', [inputTerm, outputTerm]), lane('estimate', 'Estimación', [item('total', 'Tope de solicitud', total, unit, 'good')])], links: [{ from: 'input-term', to: 'total', label: 'Suma el costo del prompt' }, { from: 'output-term', to: 'total', label: 'Suma el costo del tope de salida' }], formula: `${inputCost} + ${outputCost} = ${total} ${unit}`, metrics: [{ label: 'Tope estimado', value: total + ' ' + unit }], receipt: { unit: 'teaching_units', input_cost: inputCost, output_ceiling_cost: outputCost, estimate: total } },
        ]);
      },
    },
  });

  window.AIFSProjectFigures.register('pj-agent-budget-planner-2', {
    title: 'Reserva capacidad antes del despacho',
    caption: 'La admisión cuenta el gasto y las retenciones existentes. Una reserva rechazada conserva el registro original.',
    lab: {
      question: 'Después de contar el gasto y las retenciones existentes, ¿cabe la reserva solicitada en la capacidad restante?',
      controls: [number('limit', 'Límite (unidades didácticas)', 100), number('spent', 'Gasto anterior', 20), number('existingHold', 'Retención existente A', 30), { key: 'requestId', label: 'ID de solicitud nueva', type: 'text', value: 'B' }, number('amount', 'Reserva solicitada', 60)],
      scenarios: [{ label: 'Capacidad insuficiente', values: {} }, { label: 'Llenar la capacidad restante', values: { amount: 50 } }, { label: 'ID de solicitud duplicado', values: { requestId: 'A', amount: 1 } }, { label: 'Reserva cero', values: { amount: 0 } }],
      calculate(v) {
        const before = initialLedger(v, 'existingHold');
        const amount = integer(v.amount, 'Reserva');
        const id = v.requestId;
        const validId = typeof id === 'string' && id.length > 0 && !Object.hasOwn(before.holds, id) && !before.closed.includes(id);
        const request = item('new-request', 'Solicitud ' + (id || '(vacío)'), amount, 'solicitadas ' + unit, 'active');
        const frames = [ledgerFrame('Lee el registro', `${before.limit} − ${before.spent} − ${held(before)} = ${available(before)} ${unit} disponibles. La retención existente A sigue comprometida.`, before, [request], { formula: `${before.limit} − ${before.spent} − ${held(before)} = ${available(before)}` })];
        frames.push(ledgerFrame('Comprueba la identidad de la solicitud', validId ? `El ID ${id} no está retenido ni cerrado. Comprueba la capacidad a continuación.` : 'Una reserva necesita un ID nuevo y no vacío. La identidad falla antes de comprobar la capacidad.', before, [Object.assign({}, request, { tone: validId ? 'active' : 'bad' })]));
        const reason = !validId ? 'new request id required' : amount > available(before) ? 'budget exceeded' : null;
        if (reason) {
          frames.push(ledgerFrame('Rechaza sin mutar', reason === 'budget exceeded' ? `Los ${amount} solicitados exceden los ${available(before)} disponibles. Ninguna capacidad se mueve y A conserva su retención.` : 'No se crea ninguna reserva. El gasto, la retención A y la capacidad disponible conservan sus valores originales.', before, [Object.assign({}, request, { tone: 'bad', detail: reason })], { receipt: { status: 'rejected', reason, before: copy(before), after: copy(before) } }));
        } else {
          frames.push(ledgerFrame('La capacidad cabe', `${amount} ≤ ${available(before)}. La admisión y la reserva pueden formar ahora una sola transición.`, before, [request], { formula: `${amount} ≤ ${available(before)}` }));
          const after = { ...before, holds: { ...before.holds, [id]: amount }, closed: [...before.closed] };
          const lanes = ledgerLanes(before);
          lanes.find(entry => entry.id === 'available').items[0].value = available(after);
          lanes.find(entry => entry.id === 'held').items.push(Object.assign({}, request, { label: 'Solicitud ' + id, detail: 'retenidas ' + unit, tone: 'good' }));
          frames.push(ledgerFrame('Reserva registrada', `${amount} ${unit} pasan de la capacidad disponible a la retención ${id}. El registro original no cambia; el registro devuelto contiene ambas retenciones.`, after, [], { lanes, links: [{ from: 'free-capacity', to: 'new-request', label: amount + ' ' + unit + ' reservadas' }], receipt: { status: 'reserved', before: copy(before), after: copy(after) } }));
        }
        return finish(frames);
      },
    },
  });

  window.AIFSProjectFigures.register('pj-agent-budget-planner-3', {
    title: 'Liquida el uso real y libera la capacidad sin usar',
    caption: 'Un recibo faltante o que excede el tope conserva su retención para reconciliación. Un recibo cero válido libera la retención.',
    lab: {
      question: 'Cuando llega un recibo válido, ¿a dónde van el uso real y la parte sin usar de la reserva?',
      controls: [number('limit', 'Límite (unidades didácticas)', 100), number('spent', 'Gasto anterior', 20), number('hold', 'Retención existente A', 70), number('actual', 'Recibo real (unidades didácticas)', 20), { key: 'missing', label: 'Recibo faltante', type: 'checkbox', value: false }, { key: 'duplicate', label: 'Entregar el recibo dos veces', type: 'checkbox', value: false }],
      scenarios: [{ label: 'Liquida 20, libera 50', values: {} }, { label: 'Recibo cero confirmado', values: { actual: 0 } }, { label: 'Recibo faltante', values: { missing: true } }, { label: 'Por encima del tope', values: { actual: 71 } }, { label: 'Recibo duplicado', values: { duplicate: true } }],
      calculate(v) {
        const before = initialLedger(v, 'hold');
        const actual = v.missing ? null : integer(v.actual, 'Recibo real');
        const frames = [ledgerFrame('Localiza la reserva A', `A retiene ${v.hold} ${unit}. Su costo final aún no se liquida; ${available(before)} siguen disponibles.`, before, [])];
        if (v.missing || actual > v.hold) {
          const reason = v.missing ? 'missing receipt' : 'actual cost exceeds reservation';
          frames.push(ledgerFrame('Mantén A retenida', v.missing ? 'La ausencia de recibo significa que el trabajo pudo completarse. Liberar A ocultaría un costo desconocido; conserva toda su retención para reconciliación.' : `Los ${actual} exceden el tope de ${v.hold} unidades de A. Rechaza el recibo y deja el registro sin cambios para reconciliación.`, before, [], { summary: 'Necesita reconciliación; retención A conservada', receipt: { status: 'needs_reconciliation', reason, ledger: copy(before) } }));
          return finish(frames);
        }
        frames.push(ledgerFrame('Valida el recibo', `Los ${actual} son un entero no negativo que no excede la retención de ${v.hold} unidades. A sigue abierta.`, before, [], { formula: `0 ≤ ${actual} ≤ ${v.hold}`, receipt: { request_id: 'A', actual, ledger: copy(before) } }));
        const unused = v.hold - actual;
        const partition = ledgerLanes(before);
        partition.find(entry => entry.id === 'held').items = [item('hold-A', 'A: porción real', actual, 'aún retenida; aún no gastada', 'active'), item('unused-A', 'A: porción sin usar', unused, 'aún retenida; aún no disponible', 'active')];
        frames.push(ledgerFrame('Particiona la retención', `${v.hold} = ${actual} real + ${unused} sin usar. Estas dos porciones aún pertenecen a la retención hasta que la liquidación se comprometa.`, before, [], { lanes: partition, formula: `${v.hold} = ${actual} + ${unused}` }));
        const after = { limit: before.limit, spent: before.spent + actual, holds: {}, closed: ['A'] };
        const settled = copy(partition);
        settled.find(entry => entry.id === 'held').items = [];
        settled.find(entry => entry.id === 'spent').items.push(item('hold-A', 'A: uso liquidado', actual, unit, 'good'));
        settled.find(entry => entry.id === 'available').items.push(item('unused-A', 'A: capacidad liberada', unused, unit, 'good'));
        const receipt = { status: 'settled', actual, released: unused, before: copy(before), after: copy(after) };
        frames.push(ledgerFrame('Compromete la liquidación una vez', `Los ${actual} pasan al gasto y ${unused} regresan a la capacidad disponible. A se cierra; la capacidad disponible ahora es ${available(after)}.`, after, [], { lanes: settled, metrics: [{ label: 'Uso real', value: actual + ' ' + unit }, { label: 'Liberada', value: unused + ' ' + unit }], receipt }));
        if (v.duplicate) {
          frames.push(ledgerFrame('Rechaza el segundo recibo', 'A está cerrada y ya no tiene retención. Un segundo recibo no puede cobrar el mismo trabajo de nuevo; el registro liquidado queda sin cambios.', after, [], { lanes: settled, receipt: { ...receipt, second_receipt: { status: 'rejected', reason: 'unknown reservation', before: copy(after), after: copy(after) } } }));
        }
        return finish(frames);
      },
    },
  });

  window.AIFSProjectFigures.register('pj-agent-budget-planner-4', {
    title: 'Reproduce trabajos ordenados bajo límites de presupuesto y plazo',
    caption: 'La repetición determinista de admisión usa costos y duraciones conocidos. No interrumpe una devolución de llamada síncrona en vivo.',
    lab: {
      question: '¿Qué trabajos admite o rechaza cada puerta? ¿Cómo cambian esas decisiones el gasto y el tiempo transcurrido?',
      controls: [
        number('limit', 'Límite de presupuesto (unidades didácticas)', 100), number('deadline', 'Plazo límite (ms)', 100),
        number('costA', 'Costo de A (unidades didácticas)', 60), number('durationA', 'Duración de A (ms)', 40),
        number('costB', 'Costo de B (unidades didácticas)', 50), number('durationB', 'Duración de B (ms)', 30),
        number('costC', 'Costo de C (unidades didácticas)', 30), number('durationC', 'Duración de C (ms)', 80),
        number('costD', 'Costo de D (unidades didácticas)', 20), number('durationD', 'Duración de D (ms)', 20),
        { key: 'order', label: 'Orden de trabajos', type: 'select', value: 'ABCD', options: [{ value: 'ABCD', label: 'A, B, C, D' }, { value: 'DCBA', label: 'D, C, B, A' }, { value: 'ACBD', label: 'A, C, B, D' }] },
      ],
      scenarios: [{ label: 'Dos rechazos distintos', values: {} }, { label: 'Justo en el plazo límite', values: { deadline: 60 } }, { label: 'Caben todos los trabajos', values: { limit: 160, deadline: 170 } }, { label: 'Invierte el orden', values: { order: 'DCBA' } }, { label: 'Plazo antes que presupuesto', values: { deadline: 10, limit: 10 } }],
      calculate(v) {
        const limit = integer(v.limit, 'Límite de presupuesto'), deadline = integer(v.deadline, 'Plazo límite');
        if (!['ABCD', 'DCBA', 'ACBD'].includes(v.order)) throw new Error('Elige un orden de trabajos de la lista.');
        const jobs = [...v.order].map(id => ({ id, cost: integer(v['cost' + id], 'Costo de ' + id), duration_ms: integer(v['duration' + id], 'Duración de ' + id) }));
        let state = { limit, spent: 0, holds: {}, closed: [] }, elapsed = 0;
        const events = [], locations = Object.fromEntries(jobs.map(job => [job.id, 'queue'])), notes = {}, frames = [];
        function snapshot(label, explanation, formula) {
          const lanes = ['queue', 'deadline', 'budget', 'completed', 'rejected'].map(id => lane(id, { queue: 'Cola ordenada', deadline: 'Puerta de plazo', budget: 'Puerta de presupuesto', completed: 'Completados', rejected: 'Rechazados' }[id], jobs.filter(job => locations[job.id] === id).map(job => item('job-' + job.id, 'Trabajo ' + job.id, `${job.cost} unidades / ${job.duration_ms} ms`, notes[job.id] || 'en espera', id === 'completed' ? 'good' : id === 'rejected' ? 'bad' : id === 'queue' ? 'neutral' : 'active'))));
          frames.push({ label, explanation, summary: `${state.spent} ${unit} gastados; ${elapsed} ms transcurridos`, formula, lanes, bars: [...bars(state), { label: 'Tiempo transcurrido', value: elapsed, max: deadline, unit: 'ms' }], receipt: { ledger: copy(state), events: copy(events), elapsed_ms: elapsed } });
        }
        snapshot('Lee la cola ordenada', 'Cada trabajo enfrenta primero la puerta de plazo, luego la puerta de presupuesto. Solo la completación hace avanzar el tiempo y el gasto.');
        for (const job of jobs) {
          const predicted = integer(elapsed + job.duration_ms, 'Completación predicha');
          locations[job.id] = 'deadline';
          notes[job.id] = `${elapsed} + ${job.duration_ms} = ${predicted} ms`;
          snapshot(job.id + ': comprobar plazo', `La completación predicha es de ${predicted} ms frente a un plazo de ${deadline} ms. La igualdad se permite.`, `${elapsed} + ${job.duration_ms} = ${predicted} ms`);
          if (predicted > deadline) {
            locations[job.id] = 'rejected'; notes[job.id] = 'plazo límite';
            events.push({ id: job.id, status: 'rejected', reason: 'deadline' });
            snapshot(job.id + ': rechazar por plazo', `${predicted} > ${deadline}. Salta la puerta de presupuesto. Este rechazo no gasta ni hace avanzar el tiempo.`);
            continue;
          }
          locations[job.id] = 'budget'; notes[job.id] = `${job.cost} solicitados / ${available(state)} disponibles`;
          snapshot(job.id + ': comprobar presupuesto', `El plazo pasa. Compara el costo ${job.cost} con la capacidad disponible ${available(state)}.`, `${job.cost} ≤ ${available(state)}?`);
          if (job.cost > available(state)) {
            locations[job.id] = 'rejected'; notes[job.id] = 'presupuesto excedido';
            events.push({ id: job.id, status: 'rejected', reason: 'budget exceeded' });
            snapshot(job.id + ': rechazar por presupuesto', `El costo ${job.cost} excede la capacidad disponible. El gasto y el tiempo transcurrido quedan sin cambios.`);
            continue;
          }
          state = { ...state, holds: { [job.id]: job.cost } };
          notes[job.id] = `${job.cost} retenido antes de completarse`;
          snapshot(job.id + ': reservar capacidad', `Los ${job.cost} ${unit} pasan de disponible a retenido. La completación aún no ha hecho avanzar el tiempo.`);
          state = { ...state, spent: state.spent + job.cost, holds: {}, closed: [...state.closed, job.id] };
          elapsed = predicted;
          locations[job.id] = 'completed'; notes[job.id] = `completado en ${elapsed} ms`;
          events.push({ id: job.id, status: 'completed', cost: job.cost, elapsed_ms: elapsed });
          snapshot(job.id + ': completar', `Liquida el costo conocido de ${job.cost} unidades y hace avanzar el tiempo ${job.duration_ms} ms. No queda ninguna retención sin resolver.`);
        }
        return finish(frames);
      },
    },
  });
}());