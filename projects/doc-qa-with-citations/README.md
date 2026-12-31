# Document QA con citas y LangChain

Un recibo de citas que separa el respaldo exacto de la fuente de la relevancia para la pregunta.

Python 3.10+; pathlib, cadenas, desplazamientos, diccionarios y funciones callback. Las dependencias opcionales de LangChain se fijan por separado. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py doc-qa-with-citations --init learning-artifacts/doc-qa-with-citations
python3 scripts/project_test.py doc-qa-with-citations --stage 1 --path learning-artifacts/doc-qa-with-citations --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py doc-qa-with-citations --all --path learning-artifacts/doc-qa-with-citations --strict
cd learning-artifacts/doc-qa-with-citations
python3 cli.py samples/docs "When does cache expire?" --output answer.json --html answer.html
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py doc-qa-with-citations --all --solution --strict
cd projects/doc-qa-with-citations/solution
python3 cli.py samples/docs "When does cache expire?" --output answer.json --html answer.html
```

## Observa el cambio

Una pregunta sobre la caché selecciona la oración de la caché y devuelve su tramo exacto de origen, su línea y su SHA-256. Una consulta sobre cebras se abstiene; una cita literal de plátano para una pregunta sobre la caché pasa a needs_review.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Importa query(directory, question, model). Un callback de modelo devuelve JSON {source:chunk_id,quote:exact_text}. --response acepta una respuesta registrada y aplica la misma puerta.

El respondedor predeterminado es local y extractivo. El solapamiento léxico no puede establecer una implicación semántica. Una cita válida puede seguir siendo irrelevante o estar desactualizada; el hash del contenido permite al lector detectar cambios en la fuente.

## Etapas

1. [Carga documentos locales con procedencia estable](stages/01-documents/docs/en.md)
2. [Ordena fragmentos con una puntuación de palabras clave inspeccionable](stages/02-retrieval/docs/en.md)
3. [Acepta solo respuestas fundamentadas en tramos recuperados](stages/03-answer/docs/en.md)
4. [Usa un divisor del framework sin perder desplazamientos](stages/04-adapter/docs/en.md)

## Integración opcional con el framework

Las etapas base usan solo la biblioteca estándar. El adaptador del framework está implementado y tiene una prueba de humo aparte que usa el SDK real instalado con un modelo falso local. Nunca contacta un servicio de nube.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r projects/doc-qa-with-citations/requirements-framework.txt
.venv/bin/python scripts/project_test.py doc-qa-with-citations --solution --optional --strict
.venv/bin/python projects/doc-qa-with-citations/solution/framework_demo.py
```

La integración se verificó contra `langchain-text-splitters==1.1.2`. La ruta del proveedor de nube, cuando existe, sigue siendo opcional y requiere tus propias credenciales del entorno; no se realiza ningún despliegue en la nube.

El calificador predeterminado cubre el núcleo sin conexión y la integración de entrada. `--optional` añade 5 pruebas que usan el SDK real y un modelo local determinista. Un SDK ausente se informa como SKIP con una sugerencia de instalación; `--optional --strict` falla cuando falta la dependencia. Aprobar solo las pruebas predeterminadas no afirma la verificación del framework.

## Referencias principales
