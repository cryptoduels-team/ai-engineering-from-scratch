# Crea un borrador sin enviar con una cita de origen

> Genera borradores de correo revisables sin inventar compromisos.

**Tipo:** Construcción  
**Lenguaje:** Python  
**Etapa:** 3 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

Una clasificación no te dice qué debe prometer la respuesta. El borrador sin conexión cita la primera línea de origen y luego deja un lugar claramente marcado para tu respuesta. Usa EmailMessage para serializar cabeceras y finales de línea. No armes cabeceras en bruto con concatenación de cadenas.

```figure
pj-inbox-triage-desk-3
```

## Recorre un ejemplo

Para un remitente que pregunta Could you lend two chairs?, el borrador señala esa frase y contiene [Write and check your response here.]. No afirma que haya sillas disponibles. X-Unsent: 1 identifica el flujo de borrador previsto; el proyecto no hace ninguna llamada SMTP.

Antes de escribir código, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Guarda el resultado esperado junto a tu implementación para distinguir un cambio de contrato de un error.

## Implementa el contrato

- `build_draft(message: dict, decision: dict) -> dict`
- `provider_proposal(message, endpoint, model, api_key="") -> dict`

Comprueba que la decisión pertenece al mensaje y que cada rango de evidencia suministrado coincide con el cuerpo. Devuelve message_id, to, subject, body, eml, status=draft-only y source_quote. Añade In-Reply-To y References deduplicados. El clasificador HTTP opcional debe rechazar categorías no soportadas, citas vacías y citas ausentes del cuerpo. Devuelve review_required=True. Exige HTTPS para los endpoints remotos. Permite HTTP solo para localhost o una dirección de loopback explícita (IPv4 o IPv6), con un nombre de host y un puerto válidos. Rechaza credenciales en la URL, fragmentos y espacios en blanco. Usa un opener de urllib dedicado cuyo HTTPRedirectHandler.redirect_request devuelva None, de modo que todas las redirecciones fallen antes de que una segunda petición pueda reenviar credenciales.

Mantén funcionando las etapas anteriores. Implementa estas funciones en tu espacio de trabajo del aprendiz y deja la solución de referencia cerrada mientras trabajas el ejemplo.

## Pistas y casos de fallo

Analiza de nuevo tu .eml generado con BytesParser e inspecciona las cabeceras de destinatario e hilo. Para el adaptador, prueba la petición serializada contra un servidor local o un transporte simulado; una prueba sin conexión no demuestra la calidad de un modelo real.

## Ejecuta la etapa

Inicializa una sola vez desde la raíz del repositorio y después ejecuta las pruebas acumuladas:

```bash
python3 scripts/project_test.py inbox-triage-desk --init my-inbox-triage-desk
python3 scripts/project_test.py inbox-triage-desk --stage 3 --path my-inbox-triage-desk
```

El esqueleto lanza de forma intencionada un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado aprobado exige que se ejecute cada prueba seleccionada; una prueba omitida no demuestra que la etapa esté completa.

## Comprueba tu razonamiento

¿Por qué una cita fundamentada no basta para verificar la categoría elegida por un modelo? ¿Qué componente cambiarías para redactar respuestas más útiles sin perder la revisión?

## Integra el resultado en el artefacto final

Una mesa de revisión HTML, triage.json y borradores .eml sin enviar y descargables. El clasificador por defecto usa reglas de frases explícitas, no un LLM. Procesa una carpeta de mensajes exportados y nunca se conecta a tu buzón ni envía respuestas. Las fechas, la urgencia y las acciones prometidas no se infieren.

Cuando termines el proyecto, prueba tus propias entradas:

```bash
cd my-inbox-triage-desk
python3 main.py --input ./fixtures --out ./inbox-output
```

Compara las propuestas del modelo con tu línea base de frases en un conjunto retenido que etiquetes tú mismo. Informa de las discrepancias; no llames mejora a cualquier salida del modelo.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/email.parser.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas propias del proyecto se indican arriba.
