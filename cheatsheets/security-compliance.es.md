---
id: security-compliance
title: Secrets, Audit Logs and Compliance
code: AU
subtitle: Vault-backed keys, PII scrubbing, audit logs, signed webhooks, framework controls and AI law dates.
hue: 140
sources: phases/17-infrastructure-and-production/25-security-secrets-audit, phases/17-infrastructure-and-production/26-compliance-frameworks, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea, projects/signed-webhook-inbox
source_hash: 67e98f82b081e529
---

## Corre los labs
type: task-table
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/code/main.py, projects/signed-webhook-inbox/README.md

| Tarea | Código |
|---|---|
| Scrubber de PII y audit log, lección 25 | `code/main.py` |
| Mapa de controles y perfiles, lección 26 | `code/main.py` |
| Cronología de regulación de IA, fase 18 | `python3 code/main.py` |
| Demo del webhook: 202, 200, 401 | `go run . --mode demo` |
| Compilar el inbox del webhook | `go build -o /tmp/webhook-inbox .` |

## El gateway tira las claves del vault
type: architecture
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md

```arch
node | app | 1,1 | App | no provider key | client
node | gw | 2,1 | AI gateway | IAM role, guardrails | process
node | vault | 2,2 | Vault | OPENAI_API_KEY | store
node | egress | 3,1 | Egress whitelist | allowlist-only DNS | process
node | prov | 4,1 | Model provider | api.openai.com | model
node | audit | 3,2 | Audit log | immutable, per call | store
edge | app | gw | request
edge | gw | vault | pull at request time
edge | gw | egress | scrubbed prompt
edge | egress | prov | allowed host only
edge | gw | audit | append
```

## Números de seguridad
type: defaults
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, projects/signed-webhook-inbox/solution/main.go, projects/signed-webhook-inbox/README.md

| Ajuste | Defecto | Nota |
|---|---|---|
| Rotación de claves | ≤ 90 días | claves, root tokens del vault, credenciales CI/CD |
| Vida del token | horas | tokens de vida corta, no días |
| Retención del audit, SOC 2 | 1 año | retén según la regulación |
| Retención del audit, HIPAA | 6 años | retén según la regulación |
| Desfase de reloj del webhook | `5*time.Minute` | ambos lados del ahora |
| Tamaño del body del webhook | 1..65536 bytes | léelo antes de cualquier decodificación |
| Secreto del webhook | WEBHOOK_SECRET | al menos 16 bytes |
| `--seconds` | 60 | vida del receptor, 1..600 |

## Entrada del audit log
type: annotated-code
lang: python
from: phases/17-infrastructure-and-production/25-security-secrets-audit/code/main.py

```python
entry = AuditEntry(
    timestamp=datetime.utcnow().isoformat() + "Z",
    user=f"user_{i:03}",
    tenant="tenant_01",
    model="anthropic/claude-3.7-sonnet",  # model plus version
    prompt_hash=hash_short(scrubbed),  # hash, not the raw prompt
    response_hash=hash_short(response),
    input_tokens=len(scrubbed.split()),
    output_tokens=len(response.split()),
    cost_usd=0.0012,
    guardrail_trips=[],  # any guardrail trips
)
print(audit_log_call(entry))  # one JSON line per call
```

## Scrumbing de PII
type: concepts
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, phases/17-infrastructure-and-production/25-security-secrets-audit/code/main.py, phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md

- **Orden**: reconocimiento de entidades, enmascarar, tokenización consistente, mapeo inverso opcional.
- **Patrones del lab**: regex `SSN`, `EMAIL` y `PHONE` en `scrubber.scrub`.
- **Tokens consistentes**: el mismo valor mapea al mismo marcador cada vez.
- **Regex y NER**: la regex atrapa patrones básicos. El NER atrapa más. Usa los dos.
- **Cuándo**: antes de la llamada al LLM. La limpieza posterior no es defendible.
- **Almacenamiento**: solo prompts redactados más raw con opt-in consentido.
- **Guardrail de salida**: scrub por regex para patrones de API key fugadas.

## Vía del receptor de webhooks
type: flow
from: projects/signed-webhook-inbox/solution/main.go, projects/signed-webhook-inbox/README.md

1. **ReadDelivery**: necesita POST, un `X-Delivery-ID` válido y un `X-Timestamp` entero. Si no, 400.
2. **Verify**: rechaza con 401 un timestamp fuera de la ventana de 5 minutos.
3. **Verify**: compara el HMAC-SHA256 `v1=` de timestamp, ID y body con `hmac.Equal`. Si no, 401.
4. **Accept**: escribe con fsync y un hard link atómico. Una delivery nueva devuelve 202.
5. **Retry**: el mismo ID con el mismo body devuelve 200.
6. **Conflict**: el mismo ID con un body distinto devuelve 409.
7. **Replay**: un ID explícito de `--run` escribe un recibo de procesamiento. Un segundo replay lo reusa.

## Comandos del inbox de webhooks
type: command-table
span: 2
from: projects/signed-webhook-inbox/README.md

| Comando | Qué hace |
|---|---|
| `/tmp/webhook-inbox --mode serve --dir <dir> --listen 127.0.0.1:8141 --seconds 120` | Recibe deliveries durante 120 segundos |
| `/tmp/webhook-inbox --mode sign --id delivery-1 --timestamp <unix> --body fixtures/event.json` | Imprime los tres headers firmados |
| `/tmp/webhook-inbox --mode inspect --dir <dir> --id delivery-1` | Muestra la delivery guardada |
| `/tmp/webhook-inbox --mode replay --dir <dir> --id delivery-1 --run review-1` | Procesa una vez bajo el run ID review-1 |

## Frameworks y su deber LLM
type: concepts
from: phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md

- **SOC 2 Type II**: los controles operan efectivamente durante 6-12 meses.
- **HIPAA**: sin PHI a servicios de IA externos sin un BAA firmado.
- **GDPR**: redacción de PII en tiempo real, derechos del titular, registros del Artículo 30.
- **PCI-DSS**: configuración más contratos para la IA que toca el pago.
- **EU AI Act**: clasificación por tier de riesgo. El high-risk necesita evaluación de conformidad y logging.
- **Colorado AI Act**: evaluaciones de impacto y derecho a apelar. Vigente desde el 30 de junio de 2026.
- **ISO 42001**: gobernanza de IA. Va pareja con ISO 27001.

## Mapa de controles entre frameworks
type: command-table
from: phases/17-infrastructure-and-production/26-compliance-frameworks/code/main.py

| Comando | Qué hace |
|---|---|
| `access logging` | ISO 27001 A.5.15-5.18, GDPR Art. 32, HIPAA §164.312(a), SOC 2 CC6 |
| `encryption in transit` | ISO 27001 A.8.24, GDPR Art. 32, HIPAA §164.312(e) |
| `secrets management` | ISO 27001 A.8.19, PCI DSS Req. 8, SOC 2 CC6.1 |
| `audit log retention` | SOC 2 CC7, HIPAA §164.312(b), ISO 27001 A.8.15 |
| `PII redaction (inference-time)` | GDPR Art. 25, EU AI Act Art. 10, HIPAA §164.514 |
| `impact assessment` | Colorado AI Act SB24-205, EU AI Act Art. 27 |
| `BAA signed` | HIPAA §164.504(e) |

## Fechas y multas del EU AI Act
type: concepts
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md

- **1 ago 2024**: en vigor.
- **2 feb 2025**: aplican las prácticas prohibidas y la alfabetización en IA.
- **2 ago 2025**: aplican las obligaciones de GPAI y gobernanza.
- **2 ago 2026**: aplicabilidad completa, transparencia del Artículo 50, sanciones.
- **2 ago 2027**: GPAI legacy y sistemas high-risk embebidos.
- **Art. 99(4)**: hasta 15M € o 3% por obligaciones high-risk.
- **Art. 99(3)**: hasta 35M € o 7% por prácticas prohibidas.

## Cuatro jurisdicciones
type: comparison
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md

| Factor | UE | EE. UU. | Reino Unido | Corea |
|---|---|---|---|---|
| Postura | Estricta, por tier de riesgo | Pro-innovación | Foco estrecho en seguridad | Liderada por MSIT |
| Cuerpo | AI Office | CAISI bajo NIST | AI Security Institute | AISI bajo MSIT |
| Fecha clave | En vigor ago 2024 | Renombrada jun 2025 | Renombrada feb 2025 | Vigente ene 2026 |
| Deber central | Tiers de riesgo, logging | Apoyo a estándares | Seguridad fronteriza | Representante local |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, projects/signed-webhook-inbox/solution/main.go, projects/signed-webhook-inbox/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Claves de un `.env` borrado siguen fugando | Las claves se quedan en el historial de git | Rota las claves. Escanea cada commit |
| Los datos salen por una consulta DNS | El pod LLM puede llegar a cualquier host | Egress whitelist, resolver solo allowlist |
| Un SSN llegó al proveedor | Sin enmascarado antes de reenviar | Scrubbea la PII antes de que el prompt salga |
| 401 `signature mismatch` | Cambiaron los bytes del body | Envía los bytes exactos del archivo |
| 401 `timestamp outside acceptance window` | Timestamp viejo o futuro | Firma con el timestamp Unix actual |
| 409 en un ID de delivery conocido | Mismo ID, body distinto | Usa un ID de delivery nuevo |
| `--dir, 16-byte key env and seconds 1..600 required` | Clave corta o sin directorio de inbox | Pon un WEBHOOK_SECRET de 16 bytes y `--dir` |

## Preguntas
type: qa
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, projects/signed-webhook-inbox/README.md

- **¿Cómo tratas las credenciales CI/CD?** Como equivalentes a prod. Guárdalas en vault. Alcance estrecho. Rotación agresiva.
- **¿Type I o Type II?** Type II. El Type I es un arranque. El Type II es la compuerta.
- **¿Un 202 significa que la acción se ejecutó?** No. Bytes autenticados aceptados de forma duradera.
- **¿Qué reglas mandan entre jurisdicciones?** Las más estrictas, normalmente el EU AI Act en 2026.
- **¿Qué hace a un GPAI de riesgo sistémico?** Cómputo de entrenamiento sobre 1e25 FLOP.
