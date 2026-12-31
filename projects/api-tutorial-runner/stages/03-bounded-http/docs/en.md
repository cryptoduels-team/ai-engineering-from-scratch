# Ejecuta peticiones acotadas contra un servicio de prueba

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Ejercita el cable HTTP real con peticiones locales acotadas o con peticiones externas que el usuario acepte explícitamente.

## Contrato público

```typescript
runTutorial(steps:RequestStep[],baseURL:string,options?):Promise<Receipt[]>
```

La URL base debe ser un origen HTTP(S) desnudo y sin credenciales. De forma predeterminada solo se permiten direcciones literales de loopback; `allowNetwork:true` habilita un punto de prueba suministrado. El tiempo de espera por petición es de 1500 ms por defecto (máximo 30000) y el tamaño de respuesta es de 65536 bytes por defecto (máximo 1048576). Las variables de la URL se codifican en porcentaje, las redirecciones se rechazan, las respuestas se analizan como JSON y las aserciones de estado y de igualdad profunda se comprueban antes de las capturas. Un fallo detiene las peticiones restantes y registra recibos de omisión.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los datos de entrada originales. Modifica `main.ts`; la CLI ya está incluida. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que indica `PROJECT_WORKSPACE`.

## Ejemplo resuelto

El servidor local de muestra devuelve title, pero el ejemplo read-loan afirma bookName. create-loan pasa, read-loan falla con su línea de origen y el cuerpo de la respuesta, y return-loan se omite sin enviar DELETE.

```figure
pj-api-tutorial-runner-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py api-tutorial-runner --init my-api-tutorial-runner
python3 scripts/project_test.py api-tutorial-runner --stage 3 --path my-api-tutorial-runner --strict
```

Inicializa una sola vez. La primera etapa recién inicializada falla de forma intencional con un error explícito de función no implementada. Conserva las firmas y rechaza las entradas mal formadas con errores que indiquen qué hacer. No modifiques las entradas. Cada etapa incluye entradas reservadas propias; aprobar la demostración no basta.

## Casos de fallo y pistas

Acota todo el flujo de respuesta, no solo el establecimiento de la conexión. Nunca sigas una redirección fuera del origen elegido. Los campos ausentes producen fallos vinculados a la línea de origen, no valores inventados.

## Usa el resultado

Cuando termines la etapa cuatro, pasa un archivo JSON tuyo por el mismo punto de entrada:

```bash
cd my-api-tutorial-runner
node cli.ts sample.json output
```

Obtienes un manifiesto de peticiones reproducible, resultados JUnit y HTML de tutorial anotado. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade una política de reintentos declarada de forma explícita solo para ejemplos idempotentes.

Alcance: el fixture por defecto es un servidor HTTP temporal real en loopback que sirve rutas JSON escritas a mano. Es un verificador de tutoriales, no un probador de carga de producción. Los puntos de prueba externos requieren la opción `--allow-network`. Las respuestas son JSON; las redirecciones, los protocolos de streaming, las credenciales y la validación completa de OpenAPI quedan fuera de este subconjunto.
