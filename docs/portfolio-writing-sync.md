# Sincronización de blogs y guías

La colección `/blogs` y los lectores de `/blog/<slug>/` y `/guides/<slug>/` muestran artículos completos publicados en AI Engineering from Scratch. Las figuras interactivas y los scripts en línea de los artículos se conservan. Los artículos relacionados, la navegación de la colección y la búsqueda siguen en el sitio del curso. Cada artículo mantiene su URL canónica original `https://rohitghumare.com/...`; la colección tiene su propia canónica del curso.

## Publicación

Publica y edita el contenido en `rohitg00/portfolio` con su flujo normal de sitemap y metadatos de página. Su endpoint público `/api/content` deriva la colección de las páginas publicadas. El curso obtiene este feed y el HTML original del artículo a demanda. No hace falta una segunda lista de contenido, ni un commit programado, ni un secreto de webhook, ni reconstruir el curso.

Ambos servicios cachean durante cinco minutos, así que los cambios se propagan en varios minutos, no de inmediato. El curso agrupa las solicitudes concurrentes y acota el tamaño de las respuestas de artículo y su caché en proceso. Un proceso en caliente puede servir contenido ya validado durante una caída de la fuente hasta 24 horas, con una caché de CDN más corta. Los arranques en frío devuelven una página de recuperación 503 sin caché cuando la fuente no está disponible. Los elementos eliminados devuelven 404 tras refrescarse el feed.

Las actualizaciones fallidas esperan 30 segundos antes de reintentar la fuente. Este backoff no amplía el límite de antigüedad del contenido ya validado.

Solo se pueden pedir entradas de feed publicadas y validadas del origen fijo del portfolio. El lector rechaza páginas noindex, redirecciones y canónicas que no coincidan. El HTML original aporta el estilo y las animaciones del artículo. Los recursos relativos se resuelven a las URLs originales de recursos; esos recursos deben seguir disponibles públicamente. El lector adapta la navegación del sitio sin reescribir los scripts en línea ejecutables.

## Descubrimiento en buscadores

La colección es una página de destino de búsqueda propiedad del curso y autocanónica, con contexto temático original, autoría visible, enlaces al plan de estudios y enlaces completos a los artículos renderizados en el servidor. Sus datos estructurados CollectionPage, Person, ItemList y breadcrumb reflejan el feed actual sin reconstruir. Un enlace estático en la página de inicio, una entrada en el sitemap y una entrada en llms.txt exponen la colección a los rastreadores. Googlebot, Bingbot y los rastreadores de IA orientados a búsqueda ya pueden acceder al sitio con la política actual de robots.txt.

Los artículos replicados conservan la canónica del portfolio y los metadatos Article originales. Quedan deliberadamente fuera del sitemap del curso, que enumera páginas canónicas del curso. Esto sigue la [guía de canonicalización de Google](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls): el artículo original es el resultado de búsqueda preferido, y las señales de página duplicada pueden consolidarse allí. La colección del curso y las lecciones originales pueden posicionarse de forma independiente. Para priorizar el curso en consultas de artículos concretos habría que cambiar la estrategia de canónicas; los metadatos no pueden prometer posiciones ni anular esa preferencia.

Tras el despliegue, revisa `/blogs` y una URL de lector de muestra en la Search Console de cada propiedad. Confirma la canónica que elige Google, envía el sitemap del curso y vigila impresiones y clics de la colección y de las lecciones. El acceso a Search Console y la indexación son independientes del despliegue de código.

## Orden de despliegue

Despliega primero el cambio del portfolio que expone `/api/content`. Después despliega el cambio del curso. Ambos repositorios usan sus despliegues de Vercel conectados a Git. Hasta que exista el feed, el lector del curso devuelve 503 en lugar de un listado vacío con éxito.

## Verificación

```bash
node --test site/test_portfolio_sync.js site/test_writing_mirror.js site/test_portfolio_cache.js site/test_writing_seo.js
node site/build.js
node site/build-projects.js --strict
node site/build-manuals.js
node site/version-assets.js
node scripts/preview-writing.js /path/to/portfolio
```

La vista previa local usa el manejador de feed real del checkout del portfolio y el HTML completo del artículo por HTTP en loopback. Sirve la colección del curso y los lectores en `http://127.0.0.1:4178/blogs`. Usa un checkout que contenga la implementación del feed. Las imágenes externas, las fuentes y el script de dithering siguen cargándose desde sus URLs públicas originales.

Comprueba los filtros y la búsqueda de la colección, sigue los enlaces de blog y de guía, acciona una figura de artículo y revisa capturas móvil y de escritorio en ambos temas. Revisa en el HTML de respuesta la canónica original del artículo y el contenido completo con JavaScript desactivado. Los servidores estáticos simples no pueden ejecutar estas rutas de lector.

Las salidas de build generadas y las reescrituras de versión de assets no se commitean. Producción usa el pipeline de build existente y empaqueta explícitamente la plantilla de la colección con la función de servidor.
