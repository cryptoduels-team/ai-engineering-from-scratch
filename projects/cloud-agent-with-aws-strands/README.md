# Agente en la nube con AWS Strands

Un lector de incidentes de nube acotado con un recibo de ejecución por cada acierto de caché y cada reintento.

Python 3.10+; JSON, conjuntos, excepciones, callbacks y configuración de entorno. Las comparaciones opcionales con el SDK usan requirements-framework.txt. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py cloud-agent-with-aws-strands --init learning-artifacts/cloud-agent-with-aws-strands
python3 scripts/project_test.py cloud-agent-with-aws-strands --stage 1 --path learning-artifacts/cloud-agent-with-aws-strands --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py cloud-agent-with-aws-strands --all --path learning-artifacts/cloud-agent-with-aws-strands --strict
cd learning-artifacts/cloud-agent-with-aws-strands
python3 cli.py samples/input.json --output incident.json
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py cloud-agent-with-aws-strands --all --solution --strict
cd projects/cloud-agent-with-aws-strands/solution
python3 cli.py samples/input.json --output incident.json
```

## Observa el cambio

Tres lecturas planificadas producen tres resultados conservados pero solo dos lecturas al proveedor, porque metrics.read repetida usa la caché local de la solicitud. El recibo expone ambas llamadas y la reutilización.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Importa run(payload, provider). El proveedor recibe solo una operación validada y un recurso acotado. El modelo opcional de Strands propone un plan; nunca se salta el validador determinista.

El modo predeterminado lee la grabación provista. --mode aws es un adaptador opcional de la CLI de AWS para servicios ECS, CPU de CloudWatch y lecturas acotadas de registros; requiere configuración del llamador, credenciales y permisos de AWS. No implica despliegue ni verificación en vivo.

## Etapas

1. [Valida un plan de inspección de nube acotado](stages/01-plan/docs/en.md)
2. [Ejecuta lecturas dentro de presupuestos de pasos y respuestas](stages/02-executor/docs/en.md)
3. [Reintenta lecturas transitorias y reutiliza solicitudes completadas](stages/03-retry/docs/en.md)
4. [Maneja el bucle real de Strands con un modelo local](stages/04-strands-adapter/docs/en.md)

## Integración opcional con el framework

Las etapas base usan solo la biblioteca estándar. El adaptador del framework está implementado y tiene una prueba de humo aparte que usa el SDK real instalado con un modelo falso local. Nunca contacta un servicio de nube.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r projects/cloud-agent-with-aws-strands/requirements-framework.txt
.venv/bin/python scripts/project_test.py cloud-agent-with-aws-strands --solution --optional --strict
.venv/bin/python projects/cloud-agent-with-aws-strands/solution/framework_demo.py
```

La integración se verificó contra `strands-agents==1.57.1`. La ruta del proveedor de nube, cuando existe, sigue siendo opcional y requiere tus propias credenciales del entorno; no se realiza ningún despliegue en la nube.

El calificador predeterminado cubre el núcleo sin conexión y la integración de entrada. `--optional` añade 5 pruebas que usan el SDK real y un modelo local determinista. Un SDK ausente se informa como SKIP con una sugerencia de instalación; `--optional --strict` falla cuando falta la dependencia. Aprobar solo las pruebas predeterminadas no afirma la verificación del framework.

## Referencias principales

[Proveedores de modelo personalizados de Strands](https://strandsagents.com/docs/user-guide/concepts/model-providers/custom_model_provider/) explica el adaptador de modelo determinista opcional.

## Configura el lector opcional de AWS

Antes de --mode aws, añade un objeto aws con una clave por cada servicio acotado. Cada entrada necesita region. inventory.list y metrics.read también necesitan cluster; logs.read necesita log_group. metrics.read requiere start y end como marcas de tiempo ISO con zona horaria, por ejemplo 2026-01-01T00:00:00Z y 2026-01-01T01:00:00Z. logs.read acepta el mismo par opcional, convertido a milisegundos de época para --start-time y --end-time. Omitir ambos conserva una lectura de registros sin ventana; proporcionar solo uno es un error. Ambas operaciones rechazan ventanas inválidas, sin zona horaria, anteriores a la época o no crecientes. El adaptador emite describe-services de ECS, get-metric-statistics de CloudWatch para CPUUtilization y filter-log-events de Logs con límite 20.

Las credenciales provienen del entorno de la CLI de AWS o de la cadena de credenciales configurada. La validación de alcance no sustituye a IAM: configura permisos solo para las lecturas y los recursos de servicio previstos. La región y la ventana de tiempo son configuración del llamador, no argumentos ejecutables suministrados por el modelo. Cada llamada de la CLI tiene un tiempo de espera de diez segundos; solo se reintentan los errores de tiempo de espera.
