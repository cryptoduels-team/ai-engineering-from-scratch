# Cumplimiento — SOC 2, HIPAA, GDPR, PCI-DSS, EU AI Act, ISO 42001

> La cobertura multimarco es el mínimo indispensable para los acuerdos empresariales en 2026. **EU AI Act**: en vigor desde el 1 de agosto de 2024. La mayoría de los requisitos de alto riesgo se aplican a partir del 2 de agosto de 2026. Multas de hasta €15M o el 3% de la facturación anual global por obligaciones de sistemas de alto riesgo (Art. 99(4)); hasta €35M o el 7% por prácticas de IA prohibidas (Art. 99(3)). Se aplica globalmente si se sirve a usuarios de la UE. **Colorado AI Act**: en vigor desde el 30 de junio de 2026 (retrasado desde febrero de 2026 por SB25B-004) — evaluaciones de impacto para sistemas de alto riesgo, derecho a apelar las decisiones de IA. Virginia tiene algo similar para crédito/empleo/vivienda/educación. **SOC 2 Type II**: requisito de facto para IA en B2B (Type II, no Type I, para fintech). **GDPR**: la mayor multa documentada específica de IA es de €30.5M contra Clearview AI (DPA neerlandesa, septiembre de 2024); el Garante italiano impuso €15M a OpenAI en diciembre de 2024 (posteriormente anulada en apelación en marzo de 2026). La eliminación de PII en tiempo real en la inferencia es el estándar defendible; la limpieza en posprocesamiento no es suficiente. **HIPAA**: obliga al sector salud — no se puede enviar PHI a servicios de IA externos sin un BAA. **PCI-DSS**: la cobertura de la capa de interacción con IA requiere configuración + acuerdos contractuales, no es automática. **ISO 42001**: estándar emergente de gobernanza de IA, requisito de compras en crecimiento junto a ISO 27001. Perfil de referencia: OpenAI mantiene SOC 2 Type 2, ISO/IEC 27001:2022, ISO/IEC 27701:2019, GDPR/CCPA/HIPAA (BAA)/FERPA, PCI-DSS para los componentes de pago de ChatGPT. El mapeo entre marcos reduce la fatiga de auditoría: los controles de acceso se mapean a través de ISO 27001 A.5.15-5.18, GDPR Art. 32, HIPAA §164.312(a).

**Tipo:** Aprender
**Lenguajes:** (Python, TypeScript opcional: el cumplimiento es política + proceso, no código)
**Prerrequisitos:** Fase 17 · 25 (Seguridad), Fase 17 · 13 (Observabilidad)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enumerar los siete marcos de 2026 relevantes para productos LLM y asociar cada uno a un segmento de cliente.
- Citar la cronología de aplicación del EU AI Act (en vigor en agosto de 2024; aplicación de los requisitos de alto riesgo en agosto de 2026) y el techo de multas de dos niveles (€15M / 3% por obligaciones de alto riesgo, €35M / 7% por prácticas prohibidas).
- Explicar por qué la limpieza de PII en posprocesamiento no basta para GDPR y nombrar la eliminación en la capa de inferencia en tiempo real como el estándar defendible.
- Describir el mapeo de controles entre marcos (p. ej., el control de acceso se mapea a ISO 27001 A.5.15-5.18 + GDPR Art. 32 + HIPAA §164.312(a)).

## El problema

El equipo de compras de un cliente empresarial pide SOC 2 Type II, GDPR, BAA de HIPAA, ISO 27001 y una "declaración de cumplimiento del EU AI Act". Tu equipo tiene SOC 2 Type I. Estás a seis meses de Type II y no has empezado los registros del Artículo 30 del GDPR.

La cobertura multimarco no es un problema de LLM — es un problema de SaaS empresarial, con capas específicas de LLM. Los equipos de compras en 2026 quieren una matriz con una fila por marco y una columna por control, no un PDF.

## El concepto

### Los siete marcos

| Marco | Alcance | Requisito específico de LLM |
|-----------|-------|--------------------------|
| SOC 2 Type II | Línea base de B2B SaaS | Controles de proceso auditados durante 6-12 meses |
| HIPAA | Salud en EE. UU. | BAA requerido; el PHI no puede salir de la infraestructura sin un acuerdo firmado |
| GDPR | Usuarios de la UE | Eliminación de PII en tiempo real; derechos de los interesados; registros del Artículo 30 |
| PCI-DSS | Datos de pago | Configuración + contratos para la IA que toca pagos |
| EU AI Act | Servicio a usuarios de la UE | Clasificación por niveles de riesgo; sistemas de alto riesgo: evaluación de conformidad, documentación, registro de logs |
| Colorado AI Act | Servicio a residentes de CO | Evaluaciones de impacto; derecho a apelar |
| ISO 42001 | Gobernanza de IA | Emergente; se combina con ISO 27001 |

### Cronología del EU AI Act

- 1 de agosto de 2024: en vigor.
- 2 de febrero de 2025: se aplican las prácticas de IA prohibidas.
- 2 de agosto de 2026: se aplican los requisitos de sistemas de alto riesgo (evaluación de conformidad, documentación, registro de logs).
- Agosto de 2027: sistemas de alto riesgo en productos bajo legislación armonizada.

Niveles de riesgo: Inaceptable (prohibido), Alto riesgo (conformidad + registro de logs), Riesgo limitado (transparencia), Riesgo mínimo (sin restricción). La mayoría del SaaS con LLM en B2B es de riesgo limitado; el alto riesgo entra en juego para empleo, crédito, educación, aplicación de la ley, migración y servicios esenciales.

Multas (Artículo 99): hasta €15M o el 3% de la facturación anual global por infracciones de las obligaciones de sistemas de alto riesgo (Art. 99(4)); hasta €35M o el 7% por prácticas de IA prohibidas (Art. 99(3)); se aplica la que sea mayor.

### GDPR — la eliminación en tiempo real es el estándar

La limpieza en posprocesamiento (eliminar la PII después de que el LLM la haya visto) no es una postura defendible — el modelo ya vio los datos. La eliminación en la capa de inferencia en tiempo real es el estándar de 2026:

- Reconocimiento de entidades antes de la llamada al LLM.
- La tokenización consistente (enfoque Mesh) preserva la semántica.
- Almacenar solo los prompts con la PII eliminada + los datos en bruto solo con consentimiento opt-in.

Aplicación reciente: la multa de €30.5M contra Clearview AI (DPA neerlandesa, septiembre de 2024) es la mayor multa GDPR específica de IA documentada hasta la fecha; la de €15M contra OpenAI (Garante italiano, diciembre de 2024) es la mayor multa específica de LLM, aunque fue anulada en apelación en marzo de 2026 y la resolución sigue en revisión adicional. Las afirmaciones basadas en posprocesamiento han fallado en auditorías.

### HIPAA — el BAA no es opcional

No puedes enviar PHI a servicios de IA externos sin un Acuerdo de Socio de Negocios (BAA) firmado. Las tres plataformas LLM de los hyperscalers (Bedrock, Azure OpenAI, Vertex) ofrecen BAA. La API directa de OpenAI ofrece BAA. La API directa de Anthropic ofrece BAA. Confirma antes de enviar PHI.

### SOC 2 Type II

Type I: controles diseñados y documentados.
Type II: los controles operan con eficacia durante 6-12 meses.

Las compras B2B en 2026 asumen por defecto Type II. Type I es el punto de partida; Type II es la puerta de entrada.

Impulsores comunes de auditoría: logs de acceso (quién vio qué), gestión de cambios (cómo se desplegó), evaluaciones de riesgo (trimestrales), respuesta a incidentes (¿probada?). El registro de auditoría de la Fase 17 · 25 es directamente reutilizable.

### Mapeo entre marcos

Una política de control de acceso satisface los controles de múltiples marcos:

| Control | Marcos |
|---------|-----------|
| Registro de accesos (logs) | ISO 27001 A.5.15-5.18, GDPR Art. 32, HIPAA §164.312(a) |
| Gestión de cambios | ISO 27001 A.8.32, PCI DSS Req. 6, alcance de notificación de brechas de HIPAA |
| Cifrado en tránsito | ISO 27001 A.8.24, GDPR Art. 32, HIPAA §164.312(e) |
| Gestión de secretos | ISO 27001 A.8.19, PCI DSS Req. 8, SOC 2 CC6.1 |

Las herramientas de cumplimiento (Drata, Vanta, Secureframe) automatizan este mapeo. Vale la pena el costo a escala.

### ISO 42001 — emergente

Publicado a finales de 2023. Requisito de compras en crecimiento junto a ISO 27001. Marco de gobernanza de IA que incluye gestión de riesgos, calidad de datos, transparencia y supervisión humana.

### El perfil de referencia de OpenAI

OpenAI mantiene SOC 2 Type 2, ISO/IEC 27001:2022, ISO/IEC 27701:2019, GDPR/CCPA/HIPAA (BAA)/FERPA, PCI-DSS para los componentes de pago de ChatGPT. Eso es aproximadamente el mínimo indispensable empresarial en 2026.

### Números que deberías recordar

- Multas del EU AI Act: hasta €15M / 3% (obligaciones de alto riesgo, Art. 99(4)); hasta €35M / 7% (prácticas prohibidas, Art. 99(3)).
- Aplicación de alto riesgo del EU AI Act: 2 de agosto de 2026.
- La mayor multa GDPR específica de IA documentada: €30.5M, Clearview AI (DPA neerlandesa, septiembre de 2024).
- La mayor multa GDPR específica de LLM: €15M, OpenAI (Garante italiano, diciembre de 2024; anulada en apelación en marzo de 2026).
- Ventana de SOC 2 Type II: 6-12 meses de controles en operación.
- Fecha de entrada en vigor del Colorado AI Act: 30 de junio de 2026 (retrasada desde febrero de 2026 por SB25B-004).

```figure
i4-control-matrix
```

## Úsalo

`code/main.py` es una hoja de cálculo de mapeo de cumplimiento en Python — dado un control, enumera los marcos que satisface.

## Entrégalo

Esta lección produce `outputs/skill-compliance-matrix.md`. Dado un segmento de cliente y una geografía, especifica los marcos y los controles requeridos.

## Ejercicios

1. Tu primer cliente empresarial requiere SOC 2 Type II, BAA de HIPAA y declaración del EU AI Act. ¿Cuál es la postura de cumplimiento mínima viable para ganar el acuerdo?
2. Clasifica tres productos LLM hipotéticos según los niveles de riesgo del EU AI Act. ¿Qué cambia en alto riesgo?
3. Enviaste accidentalmente PHI a un proveedor sin BAA. Recorre paso a paso la respuesta al incidente.
4. Argumenta si ISO 42001 es "necesaria en 2026" para un proveedor de IA de mercado medio.
5. Mapea los campos de tu registro de auditoría de LLM (Fase 17 · 25) a al menos tres controles de los marcos.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| SOC 2 Type II | "controles auditados" | Controles en operación durante 6-12 meses, atestiguados de forma independiente |
| HIPAA BAA | "contrato de salud" | Acuerdo de Socio de Negocios; requerido para PHI |
| GDPR | "privacidad de la UE" | La eliminación de PII en tiempo real es el estándar defendible de 2026 |
| EU AI Act | "reglas de IA de la UE" | Aplicación de alto riesgo en agosto de 2026; €15M / 3% (obligaciones de alto riesgo) — €35M / 7% (prácticas prohibidas) |
| Colorado AI Act | "ley estatal de IA de EE. UU." | En vigor el 30 de junio de 2026 (retrasada por SB25B-004); evaluaciones de impacto |
| ISO 42001 | "gobernanza de IA" | Marco emergente para riesgo de IA + transparencia |
| ISO 27001 | "SGSI de seguridad" | Línea base del Sistema de Gestión de Seguridad de la Información |
| Conformity assessment | "paquete de documentación del EU AI Act" | Requisito de alto riesgo: documentación, pruebas, registro de logs |
| Cross-framework mapping | "un control, muchos marcos" | Una sola política satisface los controles de múltiples marcos |

## Lecturas adicionales

- [Seguridad y privacidad de OpenAI](https://openai.com/security-and-privacy/) — perfil de cumplimiento de referencia.
- [GuardionAI — Cumplimiento LLM 2026: ISO 42001, EU AI Act, SOC 2, GDPR](https://guardion.ai/blog/llm-compliance-guide-iso-42001-eu-ai-act-soc2-gdpr-2026)
- [Dsalta — Guía de auditoría SOC 2 Type 2 2026: 10 controles de IA](https://www.dsalta.com/resources/ai-compliance/soc-2-type-2-audit-guide-2026-10-ai-powered-controls-every-saas-team-needs)
- [Texto oficial del EU AI Act](https://eur-lex.europa.eu/eli/reg/2024/1689/oj) — fuente primaria.
- [Colorado AI Act](https://leg.colorado.gov/bills/sb24-205) — fuente primaria.
- [ISO/IEC 42001:2023](https://www.iso.org/standard/81230.html) — estándar de sistema de gestión de IA.