# Inglés técnico llano

La prosa del curso sigue un conjunto corto de reglas tomadas del inglés técnico simplificado (Simplified Technical English). Cada regla es un test que un revisor o un script puede ejecutar sobre el texto. La auditoría de manuales y el test del archivo de habilidades aplican las mismas reglas.

## Qué cubren las reglas

Las reglas se aplican a toda línea de prosa: párrafos, elementos de lista, encabezados, celdas de tabla, pies de figura, títulos de figura, descripciones de figura y texto dentro de figuras.

Quedan exentos:

- los tramos de código en línea y los bloques de código cercados
- el texto entre comillas dobles rectas o tipográficas
- las citas como `{{spec §4.1}}`

## Límites

| Unidad | Límite |
|---|---|
| frase | 25 palabras como máximo |
| instrucción, conclusión o paso | 20 palabras como máximo, en imperativo |
| tesis | una frase, 30 palabras como máximo |
| afirmación de figura | una frase, 28 palabras como máximo, termina en punto |
| párrafo | un tema, seis frases como máximo |

Una palabra es cualquier secuencia de letras, dígitos y los caracteres `$ % . ' / -`. El divisor no termina una frase después de `e.g.`, `i.e.`, `vs.`, `etc.`, `approx.`, `Fig.`, `No.`, `U.S.`, `Inc.`, `Dr.`, `Mr.`, `Ms.` ni `p.`.

## Puntuación y gramática

1. No uses raya ni semirraya. Usa dos puntos, una coma o un punto.
2. No uses punto y coma. Divide la frase.
3. No uses contracciones. Escribe «do not», «it is», «you are».
4. En inglés, evita `may`. Usa `can` o indica la condición.
5. Escribe las instrucciones en imperativo: «Run the audit», no la descripción de una persona que lo ejecuta.
6. Prefiere la voz activa y el presente simple.
7. Una palabra para un significado. Define un término una vez y úsalo igual en todas partes.
8. Escríbele a un solo lector en segunda persona.

## Palabras prohibidas

Cada fila lista las formas prohibidas y la palabra llana que las sustituye. Las formas van en tramos de código, así este archivo pasa su propia comprobación.

### Palabras figuradas

| Prohibida | Usa en su lugar |
|---|---|
| `wire`, `wires`, `wired`, `wiring` | the request, the response, the stream, the network, connect |
| `stick`, `sticks`, `sticky`, `sticking`, `stuck` | stay, remain, keep |
| `glue`, `plumbing` | name the code |
| `knob`, `knobs` | the setting, the option |
| `gotcha`, `gotchas`, `footgun`, `footguns` | the defect, the trap, the error |
| `under the hood` | inside, internally |
| `escape hatch` | the override, the option |
| `sharp edge`, `sharp edges` | the limit, the defect |
| `first-class`, `first class` | built in, supported |
| `out of the box` | by default |
| `heavy lifting` | the main work |
| `moving parts` | parts, components |
| `sweet spot` | the best value, the range |
| `deep dive`, `deep-dive` | a detailed look |

### Frases verbales

| Prohibida | Usa en su lugar |
|---|---|
| `boil down`, `boils down` | reduce to, is |
| `spin up`, `spins up`, `spinning up`, `spun up` | start, create |
| `kick off`, `kicks off`, `kicked off`, `kicking off` | start |
| `bake in`, `baked in`, `baked` | include, build in |
| `fall back`, `falls back`, `falling back`, `fallback`, `fallbacks` | use instead, the default, the second choice |

### Sustantivos usados como verbos

| Prohibida | Usa en su lugar |
|---|---|
| `gate`, `gates`, `gated`, `gating` | allow, block, require, check |
| `surface`, `surfaces`, `surfaced`, `surfacing` | show, return, report. Como sustantivo, escribe «panel» o «area» |
| `fronts`, `fronted`, `fronting` | put before, serve |
| `land`, `lands`, `landed`, `landing` | arrive, merge, appear |
| `ship`, `ships`, `shipped`, `shipping` | release, publish, include |
| `fan out`, `fan-out`, `fans out`, `fanned out` | send to many, start in parallel |
| `catch`, `catches`, `catching` | find, detect, handle |
| `in flight`, `in-flight` | running, not finished |
| `out of band`, `out-of-band` | outside the protocol, separate |
| `bare` | plain |
| `hand off`, `hands off`, `handed off`, `hand over`, `hand to`, `handoff`, `handoffs` | send, give, pass |

### Palabras de relleno de la IA

| Prohibida | Usa en su lugar |
|---|---|
| `delve`, `delves`, `delving` | look at, read |
| `robust`, `robustly`, `robustness` | reliable, tested, strong |
| `seamless`, `seamlessly` | direct, without a break |
| `crucial`, `crucially` | necessary, required |
| `comprehensive`, `comprehensively` | full, complete |
| `landscape` | the field, the options |
| `tapestry` | delete it |
| `testament` | proof |
| `furthermore`, `moreover`, `additionally` | also, or start a new sentence |
| `leverage`, `leverages`, `leveraged`, `leveraging` | use |
| `actually` | delete it |
| `foster`, `fosters`, `fostered`, `fostering` | help, support |
| `garner`, `garners`, `garnered`, `garnering` | get, receive |
| `intricate`, `intricacies` | detailed, the details |
| `meticulous`, `meticulously` | careful, carefully |
| `quietly` | delete it, or say what happens |
| `showcase`, `showcases`, `showcased`, `showcasing` | show |
| `underscore`, `underscores`, `underscored`, `underscoring` | show, prove |
| `vibrant` | delete it |
| `enhance`, `enhances`, `enhanced`, `enhancing` | improve, add |
| `interplay` | the relation between |
| `align with`, `aligns with`, `aligned with` | match, follow |
| `enduring` | lasting, permanent |
| `bolster`, `bolsters`, `bolstered`, `bolstering` | support, add to |
| `highlight`, `highlights`, `highlighted`, `highlighting` | show, mark, point to |
| `valuable` | useful, or say what it gives |
| `journey` | the path, the steps |
| `unlock`, `unlocks`, `unlocked`, `unlocking` | allow, make possible |
| `supercharge` y sus formas | delete it |

### Señales

La auditoría también marca estos patrones dentro de una frase:

| Patrón | Ejemplo que evitar |
|---|---|
| «not X but Y» | `not just a cache but a store` |
| intensificadores | `crucially`, `importantly`, `notably`, `ultimately`, `essentially`, `fundamentally` |
| inflación | `game-changing`, `paradigm`, `pivotal`, `groundbreaking`, `revolutionary`, `unprecedented`, `cutting-edge` |
| evitar «is» o «has» | `serves as`, `stands as`, `acts as a testament`, `underscores`, `highlights the` |
| preámbulo escenificado | `here is the thing`, `here is why`, `here is what` |

## Tono

- Escribe prosa directa. Quita las palabras de relleno y los preámbulos.
- No escribas afirmaciones de marketing ni superlativos.
- No uses emojis en encabezados ni en prosa.
- Nombra el sistema real: el campo, el método, el archivo o el número concretos.

## Verificador

Ejecuta este script sobre cualquier archivo Markdown. Quita los tramos de código, los bloques cercados y las comillas, y después informa de cada coincidencia con su número de línea. Informa de cero líneas cuando el archivo pasa.

```javascript
#!/usr/bin/env node
'use strict';
const fs = require('fs');
const LEXICON = [
  /\bwir(e|es|ed|ing)\b/i,
  /\b(stick(s|y|ing)?|stuck)\b/i,
  /\b(glue|plumbing|knobs?|gotchas?|footguns?)\b/i,
  /\b(under the hood|escape hatch|sharp edges?|first[- ]class|out of the box|heavy lifting|moving parts|sweet spot|deep[- ]dive)\b/i,
  /\b(boils? down|spin(s|ning)? up|spun up|kick(s|ed|ing)? off|bak(e|es|ed|ing)[- ]in|baked|fall(s|ing)? back|fallbacks?)\b/i,
  /\b(gat(e|es|ed|ing)|surfac(e|es|ed|ing)|front(s|ed|ing)|land(s|ed|ing)?|ship(s|ped|ping)?|fan(s|ned|ning)?[- ]out|catch(es|ing)?)\b/i,
  /\b(in[- ]flight|out[- ]of[- ]band|bare|hand(s|ed|ing)? (off|over|to)|handoffs?)\b/i,
  /\b(delv(e|es|ing)|robust(ly|ness)?|seamless(ly)?|crucial(ly)?|comprehensive(ly)?|landscape|tapestry|testament|furthermore|moreover|leverag(e|es|ed|ing)|additionally|actually|foster(s|ed|ing)?|garner(s|ed|ing)?|intricate|intricacies|meticulous(ly)?|quietly|showcas(e|es|ed|ing)|underscor(e|es|ed|ing)|vibrant|enhanc(e|es|ed|ing)|interplay|align(s|ed)? with|enduring|bolster(s|ed|ing)?|highlight(s|ed|ing)?|valuable|journey|unlock(s|ed|ing)?|supercharg\w*)\b/i,
];
const CONTRACTION = /\b(\w+n['’]t|it['’]s|that['’]s|there['’]s|here['’]s|what['’]s|who['’]s|let['’]s|\w+['’]re|\w+['’]ve|\w+['’]ll|\w+['’]d|I['’]m)\b/i;
const text = fs.readFileSync(process.argv[2], 'utf8').replace(/^---\n[\s\S]*?\n---\n/, m => m.replace(/[^\n]/g, ''));
let fence = false;
text.split('\n').forEach((raw, i) => {
  if (/^\s*```/.test(raw)) { fence = !fence; return; }
  if (fence) return;
  const line = raw.replace(/`[^`]*`/g, '').replace(/[“"][^”"]*[”"]/g, '');
  const hit = rule => console.log(`${i + 1}: ${rule}: ${raw.trim().slice(0, 90)}`);
  if (/[—–]/.test(line)) hit('dash');
  if (line.includes(';')) hit('semicolon');
  if (/\bmay\b/i.test(line)) hit('may');
  if (CONTRACTION.test(line)) hit('contraction');
  for (const pattern of LEXICON) { const m = pattern.exec(line); if (m) hit(`word "${m[0]}"`); }
  for (const s of line.split(/(?<=[.!?])\s+(?=[A-Z0-9])/)) {
    const words = (s.match(/[\w$%.'/-]+/g) || []).length;
    if (words > 25) hit(`${words} words`);
  }
});
```

El script comprueba solo el límite de 25 palabras. Cuenta a mano los límites de instrucción y de párrafo, o amplía el script para tu tipo de archivo.
