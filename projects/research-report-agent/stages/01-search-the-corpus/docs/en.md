# Busca en el corpus

> La recuperación decide qué evidencia puede usar el resto del sistema.

**Tipo:** Construcción
**Lenguajes:** Rust, Python
**Etapa:** 1 de 7 (starter)
**Tiempo:** ~5 horas

## Qué vas a construir

Implementa `search/main.rs`: un motor Rust que solo usa la biblioteca estándar, carga documentos markdown, construye un índice BM25 y atiende una solicitud JSON por línea. El módulo `report_agent/search.py` de Python compila e invoca ese motor; no implementa un segundo algoritmo de ordenación.

```figure
pj-rra-bm25
```

Rust encaja con el trabajo de indexación porque la propiedad hace explícita la vida del índice y los bucles nativos procesan recuentos de términos con eficiencia. Python se queda como una capa pequeña de orquestación. Una frontera entre lenguajes solo resulta útil cuando ambos lados tienen un contrato claro y pruebas que ejercitan el proceso real.

## Analiza el corpus

Cada documento empieza con tres líneas de cabecera, una línea en blanco y texto explicativo original:

```text
title: A user-space kernel intercepts system calls
source_url: https://www.kernel.org/doc/html/latest/userspace-api/seccomp_filter.html
published: 2026-09-28

A user-space kernel implements an application kernel between a sandboxed process and the host.
```

El corpus de fixtures contiene 12 notas originales sobre conceptos de aislamiento. Los enlaces de origen remiten a especificaciones o documentación oficiales de respaldo; estas notas son materiales didácticos de prueba, no documentación de producto copiada. Que falte un campo de cabecera es un error. Mantén el cuerpo separado de los metadatos y ordena las rutas de archivo antes de cargarlas, para que las pruebas no dependan del orden de enumeración del directorio.

## Construye el índice

Tokeniza el título y el cuerpo, pasa las letras ASCII a minúsculas, conserva los dígitos y elimina las stopwords suministradas. Cuenta cuántas veces aparece cada término en cada documento y en cuántos documentos aparece. La frecuencia de documento cuenta documentos, no apariciones.

```text
idf(t) = log(1 + (N - df(t) + 0.5) / (df(t) + 0.5))
score(t,d) = idf(t) * tf(t,d) * (k1+1)
             / (tf(t,d) + k1 * (1-b + b*len(d)/avglen))
```

Con `k1=1.5`, repetir una palabra ayuda cada vez menos a medida que crece su frecuencia. Con `b=0.75`, los documentos largos reciben una corrección por longitud. Un término raro como `interceptor` contribuye más que `kernel`. Suma la contribución de los términos de la consulta y ordena por puntuación descendente y luego por id de documento ascendente. Una consulta vacía o una palabra desconocida no devuelven resultados.

## Define el contrato del proceso

Una solicitud tiene una operación y campos tipados. El motor vacía cada línea de respuesta y termina cuando la entrada estándar llega a EOF. Escribe los diagnósticos en la salida de errores para que la salida estándar siga siendo JSON analizable.

```json
{"query":"daemon socket","k":3}
```

```json
{"cmd":"tokenize","text":"The kernel, VM!"}
```

La segunda solicitud devuelve exactamente `{"tokens":["kernel","vm"]}`. El protocolo también admite `idf`, `docs`, `doc` y `score`. Un JSON inválido o tipos de campo incorrectos devuelven un objeto `error`. El códec suministrado gestiona cadenas y escapes según [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), incluidos los pares sustitutos Unicode. Un límite fraccionario de resultados es inválido; el cero es una solicitud válida de resultado vacío.

Implementa `engine_binary()` para devolver un `pathlib.Path` al ejecutable compilado llamado `search`. Compila una sola vez por proceso en un directorio temporal privado nuevo con el prefijo `rra-private-build-` y el modo `0700`; reutiliza esa ruta dentro del proceso y registra la limpieza al salir. Nunca confíes en una caché de ejecutables compartida y predecible.

Cada índice escribe sus documentos de entrada en un directorio temporal privado. Usa una lista de argumentos con `subprocess.run`, un tiempo límite y comprobaciones explícitas del código de retorno. Nunca pongas una pregunta dentro de un comando de shell.

## Tu tarea

El esqueleto suministra `wire.rs` para analizar y escapar JSON y para el bucle de entrada estándar. Implementa el analizador del corpus, el tokenizador, `Index` y `handle_line`. Completa el cargador del corpus y el adaptador en Python con la API existente de `engine_binary`, `BM25Index`, `search`, `score` e `idf`. La puntuación de oraciones en Python reutiliza más adelante la misma regla de tokenización, mientras que la ordenación de documentos se queda en Rust.

```bash
python3 scripts/project_test.py research-report-agent --init my-report-agent
python3 scripts/project_test.py research-report-agent --stage 1 --path my-report-agent
rustc --edition 2021 -O my-report-agent/search/main.rs -o /tmp/rra-search
printf '%s\n' '{"query":"daemon socket","k":3}' | /tmp/rra-search projects/research-report-agent/fixtures/corpus
```

## Resultado esperado

El espacio de trabajo nuevo falla con un mensaje claro de implementación de la etapa 1. Un espacio de trabajo completo supera 7 pruebas de Rust y 12 pruebas de integración de Python. La consulta coloca `03-daemon-socket-escape` en primer lugar, con una puntuación positiva; la puntuación exacta depende del texto de los fixtures. Las pruebas nativas cubren JSON mal formado, idas y vueltas Unicode, ponderación de términos raros y empates deterministas.

## Comprueba tu razonamiento

¿Por qué la frecuencia de documento cuenta un término repetido una sola vez por documento? ¿Qué ocurre si la salida estándar contiene un registro de compilación antes de su respuesta JSON? ¿Qué consulta perderá la búsqueda por palabras clave porque la nota relevante usa un sinónimo?

## Para ir más lejos

Añade un índice de embeddings y fusiona las ordenaciones solo después de medir esta línea base. Mantén el formato de mensajes sin cambios para que el planificador y el escritor puedan usar cualquiera de los dos backends.

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md).

Empieza por la recuperación, no por una tarea de analizador JSON. El esqueleto suministra wire.rs y la plomería de la entrada estándar. Tú implementas la validación del corpus, la tokenización, la indexación BM25 y el adaptador de proceso en Python. Rust compila en un directorio privado por proceso.

```text
N=2, df(orchard)=2 -> idf=log(1.2)=0.1823
df(expiration)=1 -> idf=log(2)=0.6931
rare expiration term receives more weight
```

## Construye y revisa el resultado

Traza por separado un recuento de términos y un recuento de frecuencia de documento. Mantén el código de transporte en wire.rs salvo que elijas la extensión opcional del códec.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py research-report-agent --init learning-artifacts/research-report-agent
python3 scripts/project_test.py research-report-agent --stage 1 --path learning-artifacts/research-report-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué un término repetido aumenta la frecuencia de término pero no la frecuencia de documento?
