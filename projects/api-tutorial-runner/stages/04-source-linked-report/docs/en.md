# Exporta fallos vinculados a la fuente y propuestas de corrección

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Produce evidencia de prueba portable y exige una corrección revisada en lugar de editar un tutorial en silencio.

## Contrato público

```typescript
exportResults(steps,receipts):{junit,html,corrections}; acceptedCorrections(receipts,value):{id,line,proposal}[]
```

JUnit tiene un elemento testcase por recibo, con elementos failure o skipped. El HTML muestra las líneas de origen y la evidencia real de petición y respuesta. El borrador de corrección `{id,line,issue,proposal:"",approved:false}` se puede editar en el navegador. Las correcciones versionadas solo se reimportan cuando id, line e issue coinciden con el recibo fallido actual, approved es booleano y la propuesta aprobada no está vacía.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los datos de entrada originales. Modifica `main.ts`; la CLI ya está incluida. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que indica `PROJECT_WORKSPACE`.

## Ejemplo resuelto

El informe exporta 3 casos de prueba con 1 fallo y 1 omisión. Escribe una corrección propuesta que cambie bookName por title, revísala, descarga corrections.json y vuelve a importarlo. El tutorial de origen permanece sin cambios hasta que quien escribe el tutorial aplique un parche.

```figure
pj-api-tutorial-runner-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py api-tutorial-runner --init my-api-tutorial-runner
python3 scripts/project_test.py api-tutorial-runner --stage 4 --path my-api-tutorial-runner --strict
```

Inicializa una sola vez. La primera etapa recién inicializada falla de forma intencional con un error explícito de función no implementada. Conserva las firmas y rechaza las entradas mal formadas con errores que indiquen qué hacer. No modifiques las entradas. Cada etapa incluye entradas reservadas propias; aprobar la demostración no basta.

## Casos de fallo y pistas

La CLI del informe termina con código cero tras escribir un informe aunque los ejemplos fallen; inspecciona results.json y el JUnit. Ninguna corrección cambia el tutorial de forma automática.

## Usa el resultado

Cuando termines la etapa cuatro, pasa un archivo JSON tuyo por el mismo punto de entrada:

```bash
cd my-api-tutorial-runner
node cli.ts sample.json output
```

Obtienes un manifiesto de peticiones reproducible, resultados JUnit y HTML de tutorial anotado. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina. Después de descargar corrections.json, ejecuta `node cli.ts sample.json reviewed-output --corrections corrections.json`. accepted-corrections.json contiene solo las propuestas revisadas vinculadas a los fallos actuales.

## Amplía la solución

Conecta accepted-corrections.json con un generador de parches de documentación que solo se use para revisión.

Alcance: el fixture por defecto es un servidor HTTP temporal real en loopback que sirve rutas JSON escritas a mano. Es un verificador de tutoriales, no un probador de carga de producción. Los puntos de prueba externos requieren la opción `--allow-network`. Las respuestas son JSON; las redirecciones, los protocolos de streaming, las credenciales y la validación completa de OpenAPI quedan fuera de este subconjunto.
