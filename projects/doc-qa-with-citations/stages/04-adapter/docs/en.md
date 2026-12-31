# Usa un divisor del framework sin perder los desplazamientos

La etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

El adaptador conserva la recuperación desde cero y el validador de respuestas. La ruta opcional de LangChain aporta un corte recursivo y una interfaz de modelo falsa, y después convierte cada fragmento de vuelta a desplazamientos exactos en la fuente. Si un divisor reescribe el texto, recházalo en lugar de inventar procedencia. Las subcadenas solapadas repetidas deben avanzar el cursor de búsqueda una posición, no la longitud completa del fragmento.

## Resuelve un caso concreto

Un divisor del framework devuelve dos copias solapadas de "aba" a partir de "ababa". Sus posiciones son 0 y 2; avanzar el cursor de búsqueda la longitud completa del fragmento omitiría la segunda aparición válida.

```figure
pj-doc-qa-with-citations-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la evidencia de completitud.

## Implementa el contrato

Implementa `adapter.py`: `adapt_splits`, `framework_qa`. Este artefacto es la etapa 4 de Document QA With Citations y LangChain. Consume entradas explícitas y devuelve un resultado inspeccionable que la siguiente etapa puede usar.

Usa el [contrato de la API pública](../../../API.md) y las firmas del esqueleto tipado. Devuelve los valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, del análisis de argumentos y de la presentación.

Mueve el cursor un carácter más allá de la última coincidencia y verifica cada parte devuelta contra el texto original. Mantén la recuperación desde cero y el validador de citas alrededor de la ruta opcional del SDK.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py doc-qa-with-citations --init learning-artifacts/doc-qa-with-citations`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py doc-qa-with-citations --stage 4 --path learning-artifacts/doc-qa-with-citations --strict
```

Un espacio de trabajo recién inicializado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/doc-qa-with-citations
python3 cli.py samples/docs "When does cache expire?" --output answer.json --html answer.html
```

## Investiga en qué condiciones falla

Ejecuta la CLI de carpeta con dos archivos de texto propios. Después instala las dependencias opcionales con versión fijada y compara los desplazamientos de los fragmentos, no solo su número.

El respondedor por defecto es local y extractivo. El solapamiento léxico no puede establecer implicación semántica. Una cita válida puede seguir siendo irrelevante o estar desactualizada; el hash del contenido permite a quien lee detectar cambios en la fuente.

## Verifica el framework real

Las cinco pruebas de etapa por defecto comprueban el contrato del adaptador sin importar el SDK. Instala la dependencia opcional con versión fijada y luego incluye explícitamente las cinco pruebas con el SDK real:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r projects/doc-qa-with-citations/requirements-framework.txt
.venv/bin/python scripts/project_test.py doc-qa-with-citations --solution --optional --strict
.venv/bin/python projects/doc-qa-with-citations/solution/framework_demo.py
```

Usa `--path my-doc-qa-with-citations` en lugar de `--solution` para evaluar tu implementación. Las dependencias que faltan producen una omisión en modo opcional y un fallo en el modo opcional estricto. La versión del SDK verificada es `langchain-text-splitters==1.1.2`; todas las respuestas del modelo son fixtures locales.

## Referencias

[Referencia 1](https://docs.langchain.com/oss/python/integrations/splitters/recursive_text_splitter)
