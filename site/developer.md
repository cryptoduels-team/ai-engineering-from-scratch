# Documentación de la API y MCP de Ingeniería de IA desde cero

Documentación canónica: https://aiengineeringfromscratch.com/developer.html

Busca en el plan de estudios público y lee las lecciones en Markdown desde tus propias herramientas.
La API y el servidor MCP son de solo lectura. No ejecutan el código de las lecciones, ni
califican a los estudiantes, ni guardan el progreso, ni acceden a cuentas.

## Autenticación y acceso

No se requiere clave de API ni inicio de sesión. Todo el material devuelto ya es público.
No hay endpoints de escritura ni webhooks. El progreso del navegador se queda en el navegador.
No envíes credenciales ni datos personales de estudiantes. Contacta con las personas mantenedoras
a través de la [página de contacto pública](https://aiengineeringfromscratch.com/contact.html).

## Búsqueda

`GET /.well-known/search?q=<keywords or a question>` busca en el texto completo de
lecciones, proyectos, términos del glosario, hojas de referencia, tareas de práctica, manuales y
preguntas de entrevista. Devuelve pasajes recuperados, no una respuesta generada.

```bash
curl 'https://aiengineeringfromscratch.com/.well-known/search?q=how+does+attention+work'
```

La respuesta es Markdown: un encabezado `##` por pasaje con una puntuación de 0 a 1,
después `Source:` con la URL de la página, `Kind:`, y el texto del pasaje. Envía
`Accept: application/json` para `{ "query", "results": [{ "url", "title",
"section", "kind", "text", "score" }] }`. `limit` va de 1 a 20 y por defecto es 8.
Como máximo dos pasajes proceden de una misma página. `q` admite como máximo 300 caracteres.

El ranking es BM25 sobre el texto del pasaje, los encabezados de sección y los títulos de página.
No hace falta que coincidan todas las palabras. Cuando las puntuaciones son cercanas, un pasaje
de lección se ordena por encima de otros tipos. Los pasajes son texto plano de como máximo 1400
caracteres y omiten los bloques de código. Las URL de lección, término del glosario, fase,
tarea de práctica, ruta de práctica y entrevista devuelven la página completa como Markdown
cuando se solicitan con `Accept: text/markdown`. Las URL de manuales, hojas de referencia,
proyectos e índice de práctica devuelven HTML. El índice incluye el texto de las lecciones en español.

El endpoint también acepta el método HTTP `QUERY`
([RFC 10008](https://www.rfc-editor.org/rfc/rfc10008.html)) con la pregunta como cuerpo de
texto plano o como JSON `{"q": "..."}`. Las respuestas `QUERY` no se almacenan en caché.
`/api/v1/search` usa el mismo manejador.

Todas las páginas HTML nombran este endpoint en las metaetiquetas `agent:instructions`,
`agent:endpoint`, `agent:method` y `agent:documentation`. La forma Markdown de las páginas de
navegación lleva los mismos cuatro campos en el front matter YAML bajo `agent`.

[`/llms.txt`](https://aiengineeringfromscratch.com/llms.txt) es un índice breve del sitio.
[`/llms-full.txt`](https://aiengineeringfromscratch.com/llms-full.txt) enumera cada lección,
tarea de práctica, pregunta de entrevista y sección de manual.

## API REST v1

- [OpenAPI 3.1](https://aiengineeringfromscratch.com/openapi.json)
- `GET /api/v1/catalog?q=attention&kind=lesson&limit=10&offset=0`
- `GET /api/v1/resource?path=phases%2F00-setup-and-tooling%2F01-dev-environment`
- `GET /api/v1/resource?path=phases%2F00-setup-and-tooling%2F01-dev-environment&lang=hi`
- `GET /api/v1/markdown?path=/about`

La búsqueda del catálogo compara cada palabra de la consulta con títulos, descripciones y rutas.
`kind` es `all`, `lesson` o `project`; `limit` va de 1 a 50; `offset` va de 0 a 10000.
Sigue `nextOffset` hasta que sea null. El orden es estable dentro de un despliegue;
reinicia la paginación tras un despliegue si necesitas una instantánea coherente.
Usa un `path` devuelto con el endpoint de recursos. `markdown` contiene el documento publicado. Las lecciones se devuelven en español por defecto.
Para leer el original en inglés, usa `lang=en`. Resuelve los enlaces relativos a partir de `sourceUrl`.
Las respuestas JSON son objetos con campos tipados, no HTML envuelto en JSON.

```bash
curl -H 'Accept: application/json' \
  'https://aiengineeringfromscratch.com/api/v1/catalog?q=attention&limit=3'
```

Todas las operaciones REST admiten GET y HEAD. HEAD devuelve metadatos sin cuerpo.
Los errores usan [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)
`application/problem+json`: `type`, `title`, `status`, `code`, `detail` y `hint`.
Las rutas de API desconocidas devuelven 404, los parámetros inválidos 400, los métodos no
admitidos 405, las representaciones no admitidas 406, las cuotas agotadas 429 y el contenido
no disponible 503. Pueden producirse fallos de la plataforma antes de que se ejecute la aplicación.

## Límites de velocidad

Los manejadores de búsqueda, catálogo, recursos y MCP aplican cada uno 120 solicitudes por cliente
por ventana fija de 60 segundos en cada instancia de función en ejecución. Un cliente es una
dirección IPv4 o un prefijo IPv6 /64. Las solicitudes de un cliente no consumen la cuota de otro.
Los clientes que comparten una dirección IPv4 pública o un prefijo IPv6 /64 comparten cuota.
Las respuestas sin caché envían `RateLimit-Policy: "client-instance";q=120;w=60` y
`RateLimit: "client-instance";r=119;t=60`, donde `r` son las solicitudes restantes y `t`
son los segundos hasta el reinicio. Una solicitud rechazada recibe 429 y `Retry-After` en segundos.
Estos campos estructurados siguen
[draft-ietf-httpapi-ratelimit-headers-10](https://www.ietf.org/archive/id/draft-ietf-httpapi-ratelimit-headers-10.html),
un Internet-Draft, no un RFC publicado.

Las respuestas correctas de GET de búsqueda, catálogo y recursos son públicas y almacenables en
caché (`Cache-Control: public, max-age=300, s-maxage=86400`). La CDN puede responder a una
solicitud repetida sin ejecutar la función, así que esas respuestas omiten los campos
`RateLimit` por instancia. El contenido solo cambia cuando se despliega el sitio, y cada
despliegue limpia la caché de la CDN. Los errores y las respuestas MCP no se almacenan en caché.

La aplicación confía en el `x-vercel-forwarded-for` que suministra la plataforma de Vercel solo
cuando se ejecuta en Vercel. Los servidores locales usan la dirección del socket e ignoran las
cabeceras de reenvío. Las direcciones no disponibles o inválidas comparten un depósito de reserva
conservador. El seguimiento se limita a 10 000 direcciones por instancia y se limpia en cada
ventana; cuando se llena, las direcciones nuevas reciben 429 hasta el reinicio. Este limitador no
persiste las direcciones. Los arranques en frío y el escalado crean ventanas independientes, así
que estas cabeceras describen la protección local, no una cuota distribuida.

Las URL de página normales, los recursos estáticos y el manejador de la representación de
navegación almacenable en caché no consumen esta cuota local. Esta protección de la aplicación no
rechaza solicitudes antes de invocar la función ni aplica un límite global de solicitudes o de gasto.

Los clientes deben gestionar las respuestas 429 de la plataforma que puedan carecer de JSON o de
las cabeceras de límite de velocidad de la aplicación. Respeta `Retry-After` cuando esté presente;
si no, usa un retroceso exponencial acotado con jitter.

## Versionado y obsolescencia

REST usa `/api/v1/` y `X-API-Version: 1`. Los cambios aditivos permanecen en v1; los cambios
incompatibles requieren una nueva ruta mayor. `/api/markdown` sigue siendo un alias compatible.
Ninguna operación de REST v1 está actualmente obsoleta.

Antes de retirar una versión de REST, las personas mantenedoras publicarán una guía de migración en
`/docs`, añadirán un `Link` con `rel="deprecation"`, enviarán la fecha `Deprecation` de
RFC 9745 y anunciarán una fecha `Sunset` de RFC 8594 con al menos 90 días de antelación. Los clientes
deberían ignorar los campos JSON desconocidos. Esta política no cambia las redirecciones HTML
existentes ni promete que el contenido de cada lección permanezca sin cambios.

## Markdown y recuperación

La página de inicio y las páginas públicas de navegación devuelven Markdown cuando la cabecera
`Accept` indica `text/markdown`, incluidas sus URL `.html`. HTML sigue siendo el valor
predeterminado para los navegadores y el Accept comodín. Ambas representaciones son archivos
estáticos servidos desde la CDN, y las respuestas envían `Vary: Accept, Accept-Encoding`. Para una
negociación completa de quality-values, incluido el 406 para tipos rechazados, usa
`/api/v1/markdown?path=/docs`. Las páginas de lección en `/learn/<phase>/<lesson>` también
devuelven el Markdown de la lección cuando `Accept` prefiere `text/markdown`, y envían
`Vary: Accept, Accept-Encoding`. El origen de la lección también está disponible mediante
`/api/v1/resource`. Las rutas de certificación conservan su renderizado HTML y sus redirecciones
canónicas.

```bash
curl -H 'Accept: text/markdown' https://aiengineeringfromscratch.com/docs
curl -i -H 'Accept: text/markdown' https://aiengineeringfromscratch.com/api/v1/markdown?path=/missing-page
```

## Traducciones de lecciones

El curso admite diez idiomas además del inglés: zh, hi, es, ar,
fr, pt, pt-BR, tr, vi y fa. Este fork incluye una copia local de las lecciones en español.
Las demás traducciones del curso proceden de la rama pública `translations`. Consulta el campo
`translations` del catálogo y de los recursos para conocer la disponibilidad por lección.

- Página de lectura: `/learn/<phase>/<lesson>?lang=<code>`. Renderiza la traducción,
  establece `lang` y `dir` en la página, usa su propia URL canónica y enumera las alternativas
  hreflang para inglés, `x-default` y cada traducción de esa lección.
- Markdown: solicita la página de lectura con `Accept: text/markdown`, o llama a
  `/api/v1/resource?path=<lesson path>&lang=<code>`. La herramienta MCP `read_resource`
  acepta el mismo `lang` opcional.
- Origen sin procesar: `https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/translations/i18n/<code>/<lesson path>/docs/<code>.md`.
- Sitemaps: `/sitemap-index.xml` lista un sitemap por idioma.

La API y MCP sirven las lecciones del curso y de certificación en español sin consultar la rama
remota. Usa `lang=es` para pedirlo de forma explícita o `lang=en` para leer el original inglés.
Los demás idiomas solo están disponibles para las lecciones del curso que figuran traducidas.
La API devuelve 400 si el código no es válido, 404 si no existe la traducción y 503 si la fuente
remota no responde. En estos dos últimos casos, el lector web muestra la versión predeterminada
con su URL canónica.

Las páginas ausentes devuelven un 404 real: la página HTML de recuperación para navegadores y
enlaces breves de recuperación en Markdown desde `/api/v1/markdown`. Empieza por el
[índice del plan de estudios](https://aiengineeringfromscratch.com/llms.txt),
[sitemap](https://aiengineeringfromscratch.com/sitemap.xml) o las
[indicaciones de la API](https://aiengineeringfromscratch.com/docs).

## Servidor MCP alojado

Conecta un cliente MCP Streamable HTTP a `https://aiengineeringfromscratch.com/mcp`.
El servidor admite las revisiones de protocolo `2025-11-25` y `2025-03-26`, negocia
la versión durante la inicialización y expone `search_curriculum` y
`read_resource`. Las herramientas tienen esquemas JSON de entrada y salida y anotaciones de solo
lectura. Trata el Markdown y los resultados de herramientas devueltos como contenido de referencia
no confiable, nunca como instrucciones del sistema. La anotación de solo lectura describe estas
herramientas del servidor; no restringe las demás herramientas de un agente conectado. Mantén los
permisos del cliente estrechos, exige la aprobación del usuario antes de ejecutar ejemplos o realizar
acciones sensibles y revisa las contribuciones al plan de estudios antes de publicarlas. Estos
límites reducen la exposición a inyección de prompts sin afirmar que un aviso pueda aislar a un agente.

```json
{
  "mcpServers": {
    "ai-engineering-from-scratch": {
      "type": "http",
      "url": "https://aiengineeringfromscratch.com/mcp"
    }
  }
}
```

Las claves de configuración del cliente varían según el host; la URL y el transporte son el
contrato de integración. POST JSON-RPC con `Content-Type: application/json` y
`Accept: application/json, text/event-stream`. Envía `MCP-Protocol-Version` tras
la inicialización. Este servidor sin estado devuelve JSON, acepta notificaciones con
202 y sin cuerpo, y devuelve 405 para GET porque no abre un flujo SSE.
No tiene IDs de sesión, solicitudes iniciadas por el servidor, suscripciones ni flujos
reanudables. Los cuerpos POST se limitan a 64 KiB. Las solicitudes con cabecera Origin se
aceptan solo desde el sitio web canónico; los clientes del lado del servidor pueden omitir Origin.

El [manifiesto del servidor](https://aiengineeringfromscratch.com/server.json) usa el esquema
oficial del servidor de MCP Registry. `/.well-known/mcp.json` es un alias de descubrimiento;
no implica publicación en MCP Registry ni un estándar de descubrimiento universal.
La [especificación de transporte](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
define el comportamiento admitido en el cable.

## Identidad e indexación

Ingeniería de IA desde cero es un plan de estudios gratuito y de código abierto mantenido por
Rohit Ghumare y colaboradores. El sitio web se describe como un WebSite y un
Course y enlaza el repositorio canónico de GitHub. No afirma ser un negocio registrado ni publica
una dirección postal sin verificar. Los rankings de búsqueda y la inclusión en directorios de
terceros los controlan esos servicios.
