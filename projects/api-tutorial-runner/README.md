# Ejecutor de tutoriales de API

Ayuda a quien escribe documentación a verificar una secuencia de ejemplos HTTP. Analiza bloques de solicitud explícitos, sustituye solo las variables declaradas de respuestas anteriores y ejecuta contra un fixture local o un endpoint de prueba al que se da permiso. Produce un informe vinculado a la fuente que expone los ejemplos obsoletos y permite que un asistente proponga una corrección revisada.

Construyes un manifiesto de solicitudes reproducible, resultados JUnit y HTML de tutorial anotado.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes ni tener clave de API, cuenta de red o proveedor.

```bash
cd projects/api-tutorial-runner/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. Exporta requests.json reproducible, results.json, junit.xml, report.html y corrections.json. La muestra demuestra a propósito un fallo de campo obsoleto; el comando del informe termina con éxito después de escribir la evidencia, mientras que los recibos registran el fallo.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py api-tutorial-runner --init my-api-tutorial-runner
python3 scripts/project_test.py api-tutorial-runner --stage 1 --path my-api-tutorial-runner --strict
python3 scripts/project_test.py api-tutorial-runner --all --path my-api-tutorial-runner --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores añaden comportamiento en el mismo archivo.

1. [Extrae solicitudes explícitas de un tutorial creado para este proyecto](stages/01-extract-requests/docs/en.md)
2. [Resuelve variables tipadas entre pasos](stages/02-typed-variables/docs/en.md)
3. [Ejecuta solicitudes acotadas contra un servicio de prueba](stages/03-bounded-http/docs/en.md)
4. [Exporta fallos vinculados a la fuente y propuestas de corrección](stages/04-source-linked-report/docs/en.md)

## Contratos e integración

- `extractRequests(markdown:string):RequestStep[]`
- `resolveValue(value:unknown,variables:Record<string,string|number|boolean>):unknown; captureVariables(body,declarations,previous?):Record<string,string|number|boolean>`
- `runTutorial(steps:RequestStep[],baseURL:string,options?):Promise<Receipt[]>`
- `exportResults(steps,receipts):{junit,html,corrections}; acceptedCorrections(receipts,value):{id,line,proposal}[]`

Lee la documentación de las etapas para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa de TypeScript. El HTML se ejecuta localmente y sus descargas de revisión pueden pasarse de vuelta a la CLI cuando se documenten; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py api-tutorial-runner --all --solution --strict
```

El fixture predeterminado es un servidor HTTP real y temporal en loopback que ofrece rutas JSON creadas para este proyecto. Es un verificador de tutoriales, no un generador de carga de producción. Los endpoints de prueba externos requieren el flag --allow-network. Las respuestas son JSON; las redirecciones, los protocolos de streaming, las credenciales y la validación completa de OpenAPI quedan fuera de este subconjunto.

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado de aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.
