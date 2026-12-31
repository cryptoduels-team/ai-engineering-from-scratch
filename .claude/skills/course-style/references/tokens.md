# Tokens

El curso tiene dos conjuntos de tokens. Las páginas y los componentes del sitio
usan los tokens del sitio. Las figuras estáticas de manual usan los tokens de
figura `--m-`, así una figura se ve igual dentro de cualquier página.

Pon los valores claros en `:root`. Pon los valores oscuros en
`[data-theme="dark"]`. Un token sin valor oscuro es un defecto.

## Tokens del sitio

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--bg` | `#fafaf5` | `#0a0d1a` | papel de la página |
| `--bg-surface` | `#f3f1e8` | `#131830` | paneles, botones en reposo |
| `--bg-surface-hover` | `#ece9dc` | `#1b2244` | panel en hover |
| `--ink` | `#1a1a1a` | `#e8e6dc` | texto del cuerpo, sombras duras |
| `--ink-soft` | `#4a4a4a` | `#a8a6a0` | texto secundario, etiquetas |
| `--ink-mute` | `#7a7a78` | `#7a7878` | texto meta solo en tamaños grandes |
| `--rule` | `#1a1a1a` | `#e8e6dc` | bordes fuertes |
| `--rule-soft` | `rgba(26, 26, 26, 0.16)` | `rgba(232, 230, 220, 0.18)` | bordes por defecto |
| `--paper-rule` | `rgba(26, 26, 26, 0.08)` | `rgba(232, 230, 220, 0.08)` | cuadrícula de puntos del papel |
| `--blueprint` | `#3553ff` | `#6b8eff` | el único acento |
| `--blueprint-tint` | `rgba(53, 83, 255, 0.08)` | `rgba(107, 142, 255, 0.12)` | relleno de hover y selección |
| `--blueprint-tint-strong` | `rgba(53, 83, 255, 0.18)` | `rgba(107, 142, 255, 0.22)` | barras, sombra de tarjeta lista |
| `--status-complete` | `#3553ff` | `#6b8eff` | hecho |
| `--status-in-progress` | `#4a4a4a` | `#c8c6c0` | en curso |
| `--status-planned` | `#b8b6ad` | `#4a4a48` | planificado, solo no texto |
| `--warn` | `#b8870f` | `#d4a83d` | marcas de aviso, etiqueta de capstone |
| `--code-bg` | `#efece0` | `#131830` | bloques de código |
| `--modal-bg` | `#fafaf5` | `#0f1424` | paneles modales y de menú |
| `--overlay-bg` | `rgba(26, 26, 26, 0.55)` | `rgba(10, 13, 26, 0.78)` | fondo del modal |
| `--header-bg` | `rgba(250, 250, 245, 0.94)` | `rgba(10, 13, 26, 0.94)` | cabecera fija con desenfoque de 10px |
| `--accent-hover` | `#2840d6` | `#8aa5ff` | hover del acento |

Estos tokens tienen un solo valor para ambos temas, porque apuntan a otros
tokens:

```css
--text: var(--ink);
--text-muted: var(--ink-soft);
--border: var(--rule-soft);
--accent: var(--blueprint);
--secondary: var(--blueprint);
--complete: var(--status-complete);
--planned: var(--status-planned);
--shadow-color: var(--ink);
--shadow-hard: 3px 3px 0 var(--ink);
--shadow-hard-lg: 5px 5px 0 var(--ink);
--dot-color: var(--paper-rule);
--header-offset: 92px;
```

El papel es una cuadrícula de puntos en `body`:

```css
background-color: var(--bg);
background-image: radial-gradient(var(--paper-rule) 1px, transparent 1px);
background-size: 16px 16px;
background-attachment: fixed;
```

Las sombras son desplazamientos duros sin desenfoque. Usa `--shadow-hard` para
menús y `--shadow-hard-lg` para modales.

## Tokens de movimiento

| Token | Valor | Uso |
|---|---|---|
| `--motion-press` | `160ms` | respuesta al pulsar, `scale(0.97)` |
| `--motion-feedback` | `180ms` | cambios de color, borde y fondo |
| `--motion-enter` | `220ms` | apariciones, barras de progreso, entrada de título |
| `--motion-drawer` | `250ms` | modales y cajones |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | valor por defecto para cada entrada |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | movimiento entre dos posiciones |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | modales y cajones |

Valores de movimiento vistos en el sitio:

- Aparición: de `opacity: 0` y `translateY(8px)` a `opacity: 1` y sin transformación. Una aparición desde la izquierda usa `translateX(-8px)`.
- Escalonado: pon `--stagger-delay` en cada ítem y súmalo como retraso de transición.
- Modal: de `translateY(14px) scale(0.985)` a `translateY(0) scale(1)` durante `--motion-drawer` con `--ease-drawer`.
- Entrada de título: de `opacity: 0.82` y `translateY(6px)`, una vez.
- Las figuras SMIL usan la misma curva que `keySplines="0.23 1 0.32 1"`.

## Tokens de figura

Las figuras de manual escriben cada color como `var(--m-<token>, #hex)`. El hex
siempre es el valor claro de abajo.

| Token | Claro | Oscuro |
|---|---|---|
| `--m-paper` | `#fafaf5` | `#0a0d1a` |
| `--m-panel` | `#f3f1e8` | `#121729` |
| `--m-panel-edge` | `#e4e1d4` | `#232a45` |
| `--m-ink` | `#1a1a1a` | `#e8e6dc` |
| `--m-ink-soft` | `#4a4a4a` | `#b4b2aa` |
| `--m-ink-mute` | `#6f6f6a` | `#8a8882` |
| `--m-rule` | `rgba(26, 26, 26, 0.16)` | `rgba(232, 230, 220, 0.18)` |
| `--m-rule-strong` | `rgba(26, 26, 26, 0.42)` | `rgba(232, 230, 220, 0.45)` |
| `--m-accent` | `#3553ff` | `#6b8eff` |
| `--m-code-bg` | `#efece0` | `#131830` |

Cada tono tiene una tinta para trazos y texto y un relleno para fondos de caja.

| Tono | Tinta clara | Relleno claro | Tinta oscura | Relleno oscuro |
|---|---|---|---|---|
| grey | `#5e5e59` | `#ecebe3` | `#b9b7ae` | `rgba(232, 230, 220, 0.08)` |
| blue | `#2f5d9a` | `#e6edf6` | `#8fb3e8` | `rgba(110, 150, 220, 0.16)` |
| teal | `#18696a` | `#e1efee` | `#6cc4c2` | `rgba(80, 180, 175, 0.15)` |
| violet | `#5b4fa3` | `#ebe8f5` | `#b3a8ec` | `rgba(150, 135, 230, 0.16)` |
| green | `#336b40` | `#e5f0e4` | `#8fcf98` | `rgba(110, 190, 120, 0.15)` |
| amber | `#85590c` | `#f5ecd9` | `#e0b45c` | `rgba(220, 170, 70, 0.15)` |
| plum | `#8a3d72` | `#f4e6ef` | `#e29ccb` | `rgba(220, 130, 190, 0.15)` |
| olive | `#515f26` | `#eef0dc` | `#c3cf7e` | `rgba(180, 190, 100, 0.15)` |
| indigo | `#4b4f9e` | `#e9e9f6` | `#a9adf0` | `rgba(140, 145, 235, 0.16)` |
| rose | `#b0344d` | `#f7e4e7` | `#f08aa0` | `rgba(235, 110, 135, 0.16)` |

Los nombres de los tokens son `--m-<hue>-ink` y `--m-<hue>-fill`, como
`--m-teal-ink`.

### Significados de los tonos

Cuatro tonos tienen un significado en todos los manuales:

| Tono | Significado |
|---|---|
| rose | fallo: errores, cierres inesperados, abortos, trabajo perdido |
| grey | fuera del tema: el host, el operador, fuera de alcance |
| amber | ciclo de vida: tareas, fases, máquinas de estado |
| teal | estado durable: almacenamiento y registros confirmados |

Cada manual da un significado a cada uno de los otros seis tonos: blue, violet,
green, plum, olive, indigo. Un tono conserva ese significado en todas las
figuras del manual.

### Estilos de línea

| Estilo | Matriz de trazos |
|---|---|
| solid | ninguno |
| dashed | `5 4` |
| dotted | `1.5 3.5` |

## Contraste medido

Las relaciones se calculan con la fórmula de luminancia relativa de WCAG 2.x
contra `--bg`. WCAG AA pide 4.5:1 para texto normal y 3:1 para texto grande.

| Par | Claro | Oscuro |
|---|---|---|
| `--ink` | 16.62 | 15.46 |
| `--ink-soft` | 8.46 | 7.95 |
| `--ink-mute` | 4.11 | 4.41 |
| `--blueprint` | 5.23 | 6.39 |
| `--warn` | 3.08 | 8.72 |
| `--m-ink-mute` | 4.82 | 5.46 |
| `--status-planned` | 1.94 | no medido |
| white sobre `--blueprint` | 5.48 | no usado |

Reglas que se derivan de la tabla:

- Pon el texto del cuerpo en `--ink` o `--ink-soft`.
- Usa `--ink-mute` solo para texto de 24px o más, o 18.66px en negrita, o para
  marcas que no son texto.
- Usa `--warn` para marcas y etiquetas, y empareja cada una con una etiqueta de
  texto en `--ink` o `--ink-soft`.
- Usa `--status-planned` solo para bordes y puntos.
