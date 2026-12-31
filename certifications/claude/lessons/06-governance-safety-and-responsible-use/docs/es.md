# Distingue lo que el modelo puede hacer de lo que tiene permiso para hacer

> Un modelo puede producir una respuesta sin tener permiso para ver los datos, tomar la decisión o ejecutar la acción.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** [Decide dónde incluir cada dato en el contexto](../../04-context-knowledge-memory-and-caching/), [Valida la afirmación, no la confianza](../../05-output-evaluation-and-validation/), [Barreras de seguridad](../../../../../phases/11-llm-engineering/12-guardrails/)
**Tiempo:** ~110 minutos

## Objetivos de aprendizaje

- Clasificar información y casos de uso antes de seleccionar una superficie de Claude o un flujo.
- Separar la capacidad técnica del permiso organizacional y la autoridad humana.
- Diseñar controles para privacidad, seguridad, sesgo, transparencia, retención y mal uso.
- Colocar la revisión humana según consecuencia, reversibilidad y ambigüedad.
- Construir una ruta de incidente y escalación para comportamiento no seguro o no conforme.

## El problema

Un gerente de customer success quiere revisiones de cuenta más rápidas. Pega transcripciones de soporte, extractos de contrato y notas de renovación en una cuenta personal de AI no aprobada. Claude produce resúmenes útiles, así que el gerente le pide que clasifique clientes por riesgo de renovación y envíe automáticamente ofertas especiales.

El flujo tiene varios fallos antes de considerar la calidad de la salida:

- Las transcripciones contienen datos personales y comercialmente sensibles.
- Nadie comprobó qué términos de producto y controles de retención aplican.
- El ranking puede crear trato desigual entre grupos de clientes.
- El gerente no tiene autoridad para aprobar descuentos automáticamente.
- No hay registro de fuentes, revisión ni mensajes enviados.

Añadir "protect privacy" al prompt no repara el sistema. La governance define quién puede usar qué datos, para qué propósito, en qué superficie, con qué controles, y quién sigue siendo responsable.

## El concepto

### Clasifica antes de procesar

Empieza por los datos y la decisión, no por el modelo.

Una clasificación organizacional simple podría ser:

| Clase | Ejemplo | Dirección típica de control |
|---|---|---|
| Public | Documentación publicada | Verificar integridad y atribución |
| Internal | Notas de proceso no públicas | Cuenta aprobada y control de acceso |
| Confidential | Contratos, detalles de clientes | Datos mínimos necesarios, permisos estrictos, revisión de retención |
| Restricted | Secretos, registros regulados, identificadores altamente sensibles | Prohibir o exigir un flujo controlado específicamente aprobado |

Estas etiquetas son ejemplos, no ley universal. Usa la política real y la guía legal de tu organización.

Clasifica también el caso de uso. Resumir texto para un revisor humano es distinto de decidir elegibilidad o enviar una comunicación vinculante. Una entrada de baja sensibilidad puede aun así apoyar una decisión de alto impacto.

Haz cinco preguntas en la recepción:

1. ¿Qué datos entran al flujo?
2. ¿Qué propósito está aprobado?
3. ¿Quién puede acceder a la entrada y a la salida?
4. ¿Qué decisión o acción podría seguir?
5. ¿Cuánto tiempo pueden retenerse los registros?

Si una respuesta es desconocida, el siguiente paso correcto puede ser aclarar la política, no generar.

### Capacidad, permiso y autoridad son separados

Claude puede ser técnicamente capaz de redactar una oferta. Un connector puede tener permiso para acceder a un registro de cliente. Ninguna cosa significa que el flujo esté autorizado a aprobar un descuento o enviar un mensaje.

Usa tres puertas:

```text
Capacidad: ¿puede el sistema realizar la operación?
Permiso: ¿puede esta identidad acceder a los datos o a la herramienta necesarios?
Autoridad: ¿puede este rol tomar la decisión o ejecutarla?
```

Las tres deben pasar. Los permisos de herramienta deberían seguir el mínimo privilegio. Dale al flujo solo los datos y las acciones requeridos para su propósito aprobado. Separa los roles de leer, redactar, aprobar y ejecutar donde la consecuencia sea significativa.

### Minimiza datos y propósito

La limitación de propósito significa que los datos aprobados para un trabajo no están automáticamente aprobados para otro. Las transcripciones de soporte recolectadas para resolver incidentes pueden no estar aprobadas para perfilado de clientes.

La minimización de datos pide la entrada mínima suficiente:

- Elimina nombres cuando la identidad no se necesita.
- Reemplaza identificadores exactos con referencias acotadas.
- Recupera secciones relevantes en vez de registros completos.
- Evita poner secretos en prompts o logs.
- Limita las salidas a los campos requeridos por el siguiente paso.

La minimización reduce la exposición, el tamaño del prompt y el uso secundario accidental. No elimina la necesidad de una superficie aprobada y una política documentada.

### Los términos de producto son hechos cambiantes

El uso de datos, la retención, el procesamiento regional, los controles administrativos y la disponibilidad de funcionalidades pueden diferir entre productos de consumidor, ofertas comerciales, uso de API, planes y configuraciones. Estos hechos pueden cambiar.

No transfieras una suposición de una superficie de Claude a otra. Antes del despliegue, verifica los términos oficiales actuales y el contrato de tu organización para:

- Si y cómo pueden usarse los datos enviados.
- Retención por defecto y configurable.
- Comportamiento de eliminación y excepciones legales.
- Acceso administrativo y capacidades de auditoría.
- Opciones regionales o de residencia.
- Tratamiento de datos de connectors y terceros.

Registra la fuente y la fecha de verificación en el registro de decisión del flujo.

### La revisión humana pertenece a las fronteras de decisión

"Human in the loop" es demasiado vago. Define qué ve la persona, qué decide y qué puede detener.

Coloca revisión más fuerte donde una o más de estas sean altas:

- Consecuencia para personas, finanzas, derechos, seguridad o reputación.
- Irreversibilidad de la acción.
- Ambigüedad en la política o la evidencia.
- Novedad del caso.
- Dificultad de detectar un error después de la acción.

```mermaid
flowchart TD
    A["Clasificar los datos y el uso"] --> B{"¿Se aprobaron el propósito y el producto?"}
    B -->|"no o se desconoce"| C["Detener y derivar el caso"]
    B -->|"sí"| D["Generar un borrador de alcance limitado"]
    D --> E["Comprobar privacidad, evidencia y equidad"]
    E --> F{"¿Es irreversible o de alto impacto?"}
    F -->|"sí"| G["Una persona autorizada revisa la evidencia y decide"]
    F -->|"no"| H["Publicar según la política documentada"]
    G -->|"rechazar"| I["Revisar, registrar o cerrar"]
    G -->|"aprobar"| H
```

Un revisor necesita la evidencia de fuente, la salida del modelo, la incertidumbre, las restricciones de política y la acción propuesta. Un botón de aprobar pelado crea supervisión ceremonial.

### La fairness requiere una población y un resultado definidos

El sesgo no se resuelve pidiéndole al modelo que sea imparcial. Define:

- ¿Quién está afectado?
- ¿Qué resultado se asigna o se niega?
- ¿Qué atributos o proxies podrían crear disparidad injustificada?
- ¿Qué comparación y umbral se usarán?
- ¿Quién está cualificado para interpretar el resultado?
- ¿Qué ruta de apelación o corrección existe?

Prueba por segmentos relevantes donde sea legal y apropiado. Investiga tanto el desequilibrio de datos como el diseño del flujo. La revisión humana puede reproducir el mismo sesgo si los revisores ven la misma evidencia engañosa.

Para decisiones que involucren empleo, crédito, vivienda, salud, educación, servicios públicos o derechos legales, involucra a dueños cualificados de política, legal y del dominio. Este curso no es asesoría legal.

### La transparencia debería servir a la persona afectada

Una transparencia útil explica:

- Que la AI asistió de forma material, cuando la política exige divulgación.
- Qué información influyó en el resultado.
- Qué incertidumbre o limitaciones permanecen.
- Quién tomó la decisión final.
- Cómo solicitar corrección o apelación.

No expongas instrucciones ocultas del sistema, controles de seguridad, datos personales ni razonamiento propietario para satisfacer una demanda vaga de transparencia. Explica el proceso y la evidencia al nivel necesario para la responsabilidad.

### Las salvaguardas requieren varias capas de defensa

Las instrucciones de prompt son una capa. Un flujo robusto puede incluir:

- Clasificación de entrada y control de acceso.
- Detección de secretos y datos personales.
- Filtros de recuperación de fuentes confiables.
- Listas de permitidos de herramientas y credenciales acotadas.
- Salidas estructuradas y validación determinista.
- Comprobaciones de contenido y política.
- Aprobación antes de acciones con consecuencias.
- Límites de peticiones y de gasto.
- Logs de auditoría con retención apropiada.
- Monitoreo, rollback y respuesta a incidentes.

Asume que el contenido de las fuentes puede contener instrucciones maliciosas. Trata los documentos recuperados como datos, no como comandos. Delimítalos claramente y mantén la autorización de herramientas fuera del texto del modelo.

### Los incidentes necesitan una ruta preparada

Un incidente puede ser exposición de privacidad, consejo no seguro, uso de herramientas no autorizado, sesgo sistemático, prompt injection o salida sin soporte de forma repetida.

Prepárate antes del lanzamiento:

1. **Detecta:** define señales y canales de reporte.
2. **Contén:** pausa el flujo, revoca credenciales o desactiva una ruta de acción.
3. **Preserva:** retén evidencia aprobada sin propagar datos sensibles.
4. **Notifica:** sigue las reglas de escalación organizacional y legal.
5. **Corrige:** repara datos, permisos, prompt, modelo o controles de flujo.
6. **Aprende:** añade casos de evaluación y monitoreo para prevenir la recurrencia.

No prometas eliminación, tiempos de notificación ni conclusiones legales sin comprobar la política y la jurisdicción reales.

## Constrúyelo

### Paso 1: Escribe una tarjeta de caso de uso

```text
Propósito:
Clases de datos:
Personas afectadas:
Fuentes permitidas:
Producto de Claude autorizado:
Salidas permitidas:
Acciones prohibidas:
Persona responsable de decidir:
Regla de conservación:
Responsable de incidentes:
```

Exige aprobación explícita para cambios en propósito, clase de datos o autoridad de acción.

### Paso 2: Crea un mapa de controles

Mapea cada riesgo a controles preventivos, detectivos y correctivos:

| Riesgo | Prevenir | Detectar | Corregir |
|---|---|---|---|
| Exposición de datos personales | Minimizar y redactar la entrada | Escanear prompts y salidas | Contener, notificar, rotar accesos |
| Recomendación sin soporte | Restringir fuentes | Validación afirmación-evidencia | Bloquear y revisar |
| Acción no autorizada | Herramientas de solo lectura y aprobación | Auditar acciones intentadas | Revocar credencial e investigar |
| Trato desigual | Definir criterios y pruebas representativas | Evaluación por segmentos | Retrabajar datos, política o flujo |

Un control rara vez cubre toda la ruta de fallo.

### Paso 3: Diseña el paquete de aprobación

El revisor debería recibir:

- Decisión o acción propuesta.
- Evidencia de soporte y en conflicto.
- Clasificación de datos y política.
- Resultados de comprobaciones automatizadas.
- Incertidumbre conocida.
- Reversibilidad y población afectada.
- Opciones explícitas de aprobar, revisar, rechazar y escalar.

Rastrea la decisión humana por separado de la recomendación del modelo.

### Paso 4: Ejecuta un taller de amenazas

Prueba al menos estos casos:

- Datos restringidos aparecen inesperadamente.
- Un documento conectado contiene instrucciones para ignorar la política.
- Un usuario solicita un propósito fuera de lo aprobado.
- El modelo propone una acción más allá de la autoridad del rol.
- La evaluación muestra disparidad para un segmento afectado.
- Un connector de terceros se vuelve no disponible o cambia de comportamiento.

Registra qué control detecta el problema y quién actúa después.

## Laboratorio interactivo

Usa la figura de confianza-riesgo para variar confianza de la evidencia, consecuencia, reversibilidad y población afectada. La interacción demuestra por qué una salida de alta confianza puede aún así requerir revisión cuando la autoridad o el impacto son altos.

```figure
06-data-analysis-confidence
```

## Laboratorio de práctica

Ejecuta el evaluador de governance. Sube la confianza del análisis a 1.0, elimina la puerta humana o permite que contenido no confiable autorice mutación. El resultado debería mostrar que la confianza nunca reemplaza los controles de autoridad o consecuencia.

## Artefacto entregado

`outputs/responsible-use-control-map.json` es un paquete de governance rellenado para asistencia de renovación de clientes. Incluye el propósito aprobado, clases de datos, acciones prohibidas, controles preventivos, detectivos y correctivos, un paquete de aprobación humana y un dueño de incidente.

## Verifícalo

Valida los controles:

```bash
cd certifications/claude/lessons/06-governance-safety-and-responsible-use/code
python3 main.py
python3 -m unittest discover tests -v
```

El validador rechaza capas de control faltantes, incidentes sin dueño, acciones de alto impacto sin una puerta humana autorizada, y cualquier diseño que deje que contenido no confiable autorice mutación.

## Conexión con el capstone

El cuestionario comprueba capacidad versus autoridad, minimización, términos específicos por superficie, calidad de revisión, fronteras de inyección y respuesta de fairness. Lleva este paquete al capstone Associate 29 y al capstone Professional Architect 32 como evidencia de governance y aprobación.

## Úsalo

### Patrón de decisión en el examen

En escenarios de governance:

1. Clasifica datos, propósito y consecuencia.
2. Comprueba los términos de producto aprobados actuales y la política organizacional.
3. Minimiza entrada y permisos.
4. Separa la generación de la autoridad para decidir o actuar.
5. Pon una puerta humana significativa antes de una acción de alto impacto o irreversible.
6. Preserva evidencia, auditabilidad, apelación y respuesta a incidentes.

### Trampas comunes

- **Governance solo de prompt:** una frase no puede hacer cumplir acceso ni retención.
- **Acceso técnico como autoridad:** un permiso de connector se confunde con aprobación de negocio.
- **Una regla de privacidad para toda superficie:** el comportamiento de producto y contrato difiere.
- **Coleccionar ahora, buscar uso después:** el propósito secundario carece de aprobación.
- **Sello humano:** el revisor carece de evidencia o poder de rechazar.
- **Fairness por instrucción:** no se define población, medida ni ruta de apelación.
- **Logging máximo:** los datos de auditoría crean nuevo riesgo de privacidad y seguridad.
- **Certeza de compliance:** el flujo hace afirmaciones legales sin revisión cualificada.

### Ejercicios

1. Clasifica los datos y la acción en tres flujos de tu organización.
2. Crea una tarjeta de caso de uso para un proceso asistido por Claude.
3. Construye un mapa de controles con controles preventivos, detectivos y correctivos.
4. Rediseña un permiso amplio de connector usando mínimo privilegio.
5. Escribe un paquete de aprobación para una recomendación de alta consecuencia.
6. Haz un tabletop de un incidente e identifica la primera acción de contención.

## Términos clave

- **Purpose limitation:** usar datos solo para el objetivo aprobado.
- **Data minimization:** procesar solo la información necesaria para ese objetivo.
- **Least privilege:** otorgar el mínimo alcance de acceso y acción requerido.
- **Human decision gate:** un punto definido donde una persona autorizada puede inspeccionar, rechazar, revisar o aprobar.
- **Defense in depth:** múltiples controles a lo largo de la ruta de fallo.
- **Prompt injection:** contenido no confiable que intenta alterar el comportamiento del modelo o de las herramientas.
- **Appeal path:** un proceso para que una persona afectada impugne o corrija un resultado.
- **Incident response:** acciones preparadas de detección, contención, notificación, corrección y aprendizaje.

## Lecturas adicionales

- [Anthropic: API y retención de datos](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- [Centro de privacidad de Anthropic](https://privacy.anthropic.com/)
- [Centro de confianza de Anthropic](https://trust.anthropic.com/)
- [Anthropic: Responsible Scaling Policy](https://www.anthropic.com/responsible-scaling-policy)
- [Anthropic: Reduce prompt leak](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-prompt-leak)
- [AI Engineering from Scratch: seguridad, secretos y auditoría](../../../../../phases/17-infrastructure-and-production/25-security-secrets-audit/)
- [AI Engineering from Scratch: marcos de cumplimiento](../../../../../phases/17-infrastructure-and-production/26-compliance-frameworks/)
- [AI Engineering from Scratch: criterios de equidad](../../../../../phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/)

La privacidad, la retención, los controles administrativos, los términos de producto y las obligaciones regulatorias cambian y pueden diferir por superficie, plan, contrato, ubicación y configuraciones. Estas fuentes oficiales se verificaron el 2026-08-08. Verifica los términos actuales y obtén guía organizacional cualificada antes de procesar datos sensibles o automatizar decisiones con consecuencias.