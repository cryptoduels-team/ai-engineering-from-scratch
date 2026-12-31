# Panel de revisión de código con múltiples agentes

Una mesa de trabajo de desacuerdos de revisión que mide cuándo ayuda el quórum y cuándo esconde hallazgos.

Node 22.18+ y Python 3 para el calificador; objetos, conjuntos, promesas, AbortSignal y precisión/exhaustividad en TypeScript. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py multi-agent-code-review-panel --init learning-artifacts/multi-agent-code-review-panel
python3 scripts/project_test.py multi-agent-code-review-panel --stage 1 --path learning-artifacts/multi-agent-code-review-panel --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py multi-agent-code-review-panel --all --path learning-artifacts/multi-agent-code-review-panel --strict
cd learning-artifacts/multi-agent-code-review-panel
node cli.ts --input samples/review.json --output panel.json --html panel.html
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py multi-agent-code-review-panel --all --solution --strict
cd projects/multi-agent-code-review-panel/solution
node cli.ts --input samples/review.json --output panel.json --html panel.html
```

## Observa el cambio

El revisor amplio marca un comentario y dos candidatos reales: precisión 2/3. El quórum elimina el falso positivo aislado del comentario y alcanza precisión 1 conservando el desacuerdo de severidad de TLS. Un presupuesto de 1 no produce consenso.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Los archivos de entrada asignan nombres a texto o líneas. Los reviewers opcionales contienen grabaciones de id, cost y findings. Las etiquetas esperadas usan {file,line,rule}; el informe registra la huella del origen y las métricas por revisor frente al consenso.

Los revisores locales son heurísticas estáticas distintas, no LLM independientes. El consenso mide respaldo, no verdad. Los callbacks externos deben respetar AbortSignal; el tiempo de espera no puede deshacer un efecto secundario remoto.

## Etapas

1. [Valida la evidencia del revisor](stages/01-evidence/docs/en.md)
2. [Agrega el respaldo independiente](stages/02-agreement/docs/en.md)
3. [Reserva costos y aplica plazos](stages/03-budgets/docs/en.md)
4. [Mide la precisión y la exhaustividad del panel](stages/04-evaluate/docs/en.md)


## Referencias principales

[AbortController en Node](https://nodejs.org/api/globals.html#class-abortcontroller)
[Ejecutor de pruebas de Node](https://nodejs.org/api/test.html)

## Reutiliza un recibo de revisión de PR

Ejecuta el Reportero de revisiones de PR sobre una diferencia creada para este proyecto y después suministra su salida schema_version1 con `--pr-report /path/review.json` y una instantánea completa del código fuente coincidente:

```bash
node cli.ts --input samples/pr-snapshot.json --pr-report /path/review.json --output composed-panel.json
```

El adaptador convierte la severidad high/medium/low a 3/2/1, conserva la identidad file/line/rule y registra pr_diff_sha256. Los hallazgos importados siguen pasando la puerta de citas de origen del panel. Esto prueba la compatibilidad de artefactos; no convierte detectores léxicos correlacionados en juicios independientes.
