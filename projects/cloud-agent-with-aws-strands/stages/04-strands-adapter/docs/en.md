# Ejecuta el bucle real de Strands con un modelo local

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

El Strands Agent real consume eventos en streaming de una subclase Model inyectada. Esto ejercita el bucle del framework sin credenciales ni llamadas a la nube. El modelo sigue proponiendo solo un plan; analiza y verifica su alcance con el validador anterior. Un constructor de Bedrock separado es explícito y las demostraciones y pruebas sin conexión no lo invocan.

## Resuelve un caso concreto

El Strands Agent opcional emite un plan JSON por su interfaz real de Model en streaming. Ese plan propuesto pasa luego por el mismo validador de alcance, el envoltorio de reintentos y el ejecutor acotado que usa cli.py.

```figure
pj-cloud-agent-with-aws-strands-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `strands_adapter.py`: `parse_model_plan`, `run_strands`, `bedrock_agent`. Este artefacto es la etapa 4 de Cloud Agent With AWS Strands. Consume entradas explícitas y devuelve un resultado inspeccionable que la siguiente etapa puede usar.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Mantén tres modos explícitos: núcleo puro sin conexión, comparación con modelo local mediante el SDK instalado y lecturas de AWS opcionales. Un SDK instalado que pasa una prueba con modelo falso es evidencia de integración útil, pero no dice nada sobre IAM ni sobre la disponibilidad de Bedrock.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py cloud-agent-with-aws-strands --init learning-artifacts/cloud-agent-with-aws-strands`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py cloud-agent-with-aws-strands --stage 4 --path learning-artifacts/cloud-agent-with-aws-strands --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/cloud-agent-with-aws-strands
python3 cli.py samples/input.json --output incident.json
```

## Investiga en qué condiciones falla

Ejecuta la muestra con cli.py e inspecciona cached=true en la lectura repetida de métricas. Después ejecuta --optional --strict con el SDK fijado para ejercitar los eventos del framework sin enviar solicitudes a la nube.

El modo predeterminado lee la grabación provista. --mode aws es un adaptador opcional de AWS CLI para servicios ECS, CPU de CloudWatch y lecturas de logs acotadas; requiere configuración del llamador, credenciales y permisos de AWS. No implica despliegue ni verificación en vivo.

## Verifica el framework real

Las cinco pruebas de etapa predeterminadas comprueban el contrato del adaptador sin importar el SDK. Instala la dependencia opcional fijada y luego incluye explícitamente las cinco pruebas de SDK real:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r projects/cloud-agent-with-aws-strands/requirements-framework.txt
.venv/bin/python scripts/project_test.py cloud-agent-with-aws-strands --solution --optional --strict
.venv/bin/python projects/cloud-agent-with-aws-strands/solution/framework_demo.py
```

Usa `--path my-cloud-agent-with-aws-strands` en lugar de `--solution` para evaluar tu implementación. Las dependencias faltantes producen un salto en el modo opcional y un fallo en el modo opcional estricto. La versión verificada del SDK es `strands-agents==1.57.1`; todas las respuestas del modelo son fixtures locales.

## Referencias

[Referencia 1](https://strandsagents.com/docs/user-guide/concepts/model-providers/custom_model_provider/)
