# Sistema de Diseño y Referencias Visuales - Data Weaver

## 1. Análisis de las Imágenes de Referencia

La identidad visual de **Data Weaver** se extrae y formaliza a partir del análisis riguroso de las referencias visuales provistas:

### 1.1. Referencias Claras: `DesignInspiration.png` y `DesignInspiration2.png`
* **Estructura y Disposición:**
  - **Activity Bar Vertical Izquierda:** Barra de herramientas ultralimpia con iconos minimalistas centrados (Home, Árbol de relaciones, Esquema, Documentos, Play, Consola, Settings).
  - **Explorador Jerárquico en Árbol:** Lista colapsable con carpetas (`Tables`), prefijos de esquema (`dbo.Customer`, `dbo.OrderItem`), y ramificaciones de columnas (`plan_id`, `name`, `createdAt`).
  - **Pestañas de Trabajo con Bordes Redondeados:** Tabs superiores compactos con icono representativo (`CustomerName ✕`, `pubspec.lock ✕`), fondo blanco/crema sobre gris claro y botón de cierre discreto.
  - **Tarjetas de Entidad (Nodos de Tabla / Schema Diagram):**
    - Contenedores con esquinas redondeadas generosas (`rounded-xl` / `12px-16px`).
    - Borde sutil y sombra suave que eleva la tarjeta sobre el lienzo.
    - Cabecera con Badge de tipo (`trigger`, `table`), título destacado (`dbo.Customer`), Node ID en gris tenue.
    - Filas de atributos con iconos de tipo (`#` para numérico, `T` para texto, check para booleano) y chips redondeados suaves a la derecha con el tipo de dato (`Integer`, `Character`).
  - **Menú Contextual Flotante (Popup Action Menu):**
    - Fondo blanco puro con sombra flotante profunda (`shadow-2xl`).
    - Opciones espaciadas con iconos de acción (`Edit [Enter]`, `+ Data Preview`, `Add to column`, `Copy Link`, `Hide`, `Delete [Del]`).
    - Indicadores de atajos de teclado alineados a la derecha (`Enter`, `Insert`, `Del`) en badges compactos.
  - **Panel de Inspección Lateral Derecho:** Editor de propiedades en acordeón (`Title`, `Node ID`, `Description`, `Value`, `Fallback Values`, botón `Add label`).
  - **Barra de Estado Inferior:** Discreta, monocromática, estilo VS Code (`Ln 17, col 51 | Spaces: 4 | UTF-8 | LF | Cursor Tab`).

### 1.2. Referencia de Visualizador de Datos Oscuro: `DesignInspiration3-tabs.png`
* **Data Grid de Alto Contraste:**
  - Barra de herramientas con selector de vistas (`Table`, `Board`, `List`), buscador global, botones de acción (`Hide`, `Customize`, `Export`, `+ Add filter`).
  - Encabezados de tabla con iconos semánticos (`@ Email`, `⚙ Role`, `◉ Status`, `📅 Joined date`, `🛡 2F Auth`).
  - Fila con checkbox selector, avatares o iconos de entidad.
  - Badges de estado con puntos indicadores luminosos (`• Active` en verde menta brillante, `• Inactive` en rojo tenue).
  - Badges de tags/categorías con fondo semitransparente suave (`Enabled` en chip verde oliva).
  - Acciones rápidas por fila (`Edit`, `Delete`) visibles al pasar el ratón o siempre disponibles.
  - Barra de paginación inferior: Selector de filas (`Rows per page [15]`), conteo (`1-15 of 380 rows`), botones de navegación `« < 1 2 ... 5 > »`.

### 1.3. Referencias de Canvas y Diagrama Oscuro: `DesignInspiration4-schema.png` y `DesignInspiration5-schema.png`
* **Lienzo Infinito con Rejilla de Puntos (Dot-Grid):**
  - Fondo ultraoscuro (`#0b0f19` / `#0d111d`) con micro-puntos tenues espaciados a `20px`.
  - Nodos de tabla oscuros con resplandor suave (*subtle glow*) en el borde al seleccionarse.
  - Conexiones relacionales ortogonales o curvas bezier con badges indicadores en el centro del conector (`customer_id`, `product_id`).
  - Controles de zoom flotantes (`- 100% +`) en la esquina superior derecha.

---

## 2. Paleta de Colores Tokenizada

El sistema de diseño define tokens semánticos independientes que se adaptan fluidamente a Dark Mode y Light Mode:

| Token Semántico | Dark Mode (Principal) | Light Mode | Propósito |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#0b0f19` | `#f8fafc` | Fondo del lienzo principal y diagramas. |
| `--bg-primary` | `#0f141d` | `#ffffff` | Fondo base de editores y paneles de contenido. |
| `--bg-secondary` | `#181f2c` | `#f1f5f9` | Fondo de barras laterales, headers y toolbars. |
| `--bg-elevated` | `#222b3d` | `#e2e8f0` | Modales, popups, menús contextuales y dropdowns. |
| `--border-subtle` | `#2b364c` | `#cbd5e1` | Separadores de paneles y bordes de tarjetas. |
| `--border-focused`| `#4dc0b5` | `#0d9488` | Borde de inputs y elementos seleccionados. |
| `--text-primary` | `#f8fafc` | `#0f172a` | Texto de lectura principal y encabezados. |
| `--text-secondary`| `#94a3b8` | `#475569` | Etiquetas, placeholders y textos descriptivos. |
| `--text-muted` | `#64748b` | `#94a3b8` | Metadatos secundarios, líneas de número y notas. |
| `--accent-teal` | `#4dc0b5` | `#0d9488` | Color de marca, botones principales y foco. |
| `--accent-teal-hover`| `#38b2ac`| `#0f766e` | Estado hover de botones de acción primaria. |
| `--accent-purple` | `#818cf8` | `#6366f1` | Conectores relacionales y badges de procedimientos. |
| `--semantic-success`| `#34d399`| `#059669` | Indicador de conexión activa, queries exitosas. |
| `--semantic-warning`| `#fbbf24`| `#d97706` | Advertencias de timeout, campos nullables. |
| `--semantic-error` | `#f87171` | `#dc2626` | Fallos de conexión, errores de sintaxis SQL. |

---

## 3. Escala de Espaciados y Densidades

En herramientas de escritorio para desarrolladores, los espaciados deben optimizarse para balancear densidad de datos y ergonomía visual:

* `2xs`: `2px` (`0.125rem`) — Separación entre iconos y micro-badges.
* `xs`: `4px` (`0.25rem`) — Padding interno de celdas compactas e items de menú.
* `sm`: `8px` (`0.5rem`) — Separación entre campos de formulario y botones de toolbar.
* `md`: `12px` (`0.75rem`) — Padding de tarjetas de tabla y padding horizontal de tabs.
* `lg`: `16px` (`1rem`) — Padding interno de modales y paneles laterales.
* `xl`: `24px` (`1.5rem`) — Separación entre secciones mayores del layout.

---

## 4. Tipografía y Jerarquías

* **Familia UI:** `Inter`, `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`.
* **Familia Monospace (SQL / Datos / Código):** `'JetBrains Mono', 'Source Code Pro', 'Fira Code', monospace`.

| Nivel | Tamaño | Peso | Uso |
| :--- | :--- | :--- | :--- |
| **Encabezado Modal** | `15px` (`0.9375rem`) | SemiBold (`600`) | Título de modales y configuración. |
| **Título de Sección** | `11px` (`0.6875rem`) | Bold (`700`), Uppercase | Títulos de barra lateral (`EXPLORADOR DE ESQUEMA`). |
| **Texto de Interfaz** | `12px` (`0.75rem`) | Regular / Medium | Botones, inputs, tabs y árbol de navegación. |
| **Texto de Grilla SQL** | `11px` (`0.6875rem`) | Monospace Regular | Contenido de celdas de bases de datos. |
| **Metadatos y Badges** | `10px` (`0.625rem`) | Monospace Medium | Tipos de datos (`INTEGER`, `VARCHAR`), conteos. |

---

## 5. Reglas de Iconografía (`lucide-react`)

1. **Uso Exclusivo de `lucide-react`:** Garantiza coherencia de grosor de trazo (`strokeWidth={1.75}`) y estilo geométrico.
2. **Prohibición de Emojis:** Nunca uses emojis (ej. ❌, 🔑, 📊, ⚡) como iconos de interfaz. Usa `X`, `Key`, `BarChart`, `Zap` de Lucide.
3. **Escala de Tamaños Estandarizada:**
   - Micro-iconos en badges y árboles: `w-3 h-3` (`12px`).
   - Iconos de botones, inputs y toolbars: `w-3.5 h-3.5` (`14px`) o `w-4 h-4` (`16px`).
   - Iconos de Activity Bar y navegación: `w-5 h-5` (`20px`).
   - Iconos de Empty State: `w-8 h-8` o `w-10 h-10` (`32px`-`40px`) con opacidad tenue (`opacity-40`).

---

## 6. Componentes Visuales del Sistema

### 6.1. Botones (`Button`)
* **Primary:** Fondo `--accent-teal` (`#4dc0b5`), texto oscuro contrastante (`#0f141d`), hover a `--accent-teal-hover`, sombra suave.
* **Secondary:** Fondo `--bg-elevated` (`#222b3d`), texto claro, borde `--border-subtle`, hover a fondo más claro.
* **Danger:** Fondo rojizo transparente (`bg-rose-950/40`), borde rojizo, texto `text-rose-300`, hover a `bg-rose-900/60`.
* **Ghost / Icon:** Fondo transparente, texto atenuado (`#94a3b8`), hover con fondo suave y texto blanco.

### 6.2. Inputs y Controles de Formulario (`Input`, `Select`)
* Fondo `--bg-canvas` (`#0f141d`), borde definido `--border-subtle` (`#2b364c`).
* Foco con anillo y borde de acento `--border-focused` (`#4dc0b5`).
* Placeholder en color atenuado `--text-muted` (`#64748b`).

### 6.3. Tarjetas de Nodos de Tabla (Canvas Schema)
* Borde redondeado `rounded-xl`.
* Cabecera con nombre de la tabla en tipografía semi-negrita y menú de 3 puntos verticales (`MoreVertical`) para acciones rápidas.
* Lista de columnas con icono identificador a la izquierda y chip redondeado a la derecha que describe el tipo de dato.

