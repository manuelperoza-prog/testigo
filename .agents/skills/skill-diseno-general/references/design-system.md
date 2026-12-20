# Chroma Obsidian & Alabaster - Documentacion de Diseno

Sistema de diseno minimalista, de alto contraste y doble modo (Oscuro / Claro) enfocado en superficies abiertas sin sobrecarga de tarjetas, iconografia 100% SVG, tipografia estricta 3x3 y paletas configurables con pares de alto contraste.

## 1. Principios Fundamentales

- **Lienzo abierto (Sin sobreexplotacion de tarjetas):** El contenido vive directamente sobre el fondo principal separado por divisores finos de `1px` (`--border-hairline`) y espacio negativo. Las superficies elevadas se reservan solo para controles interactivos, barras laterales, modales o estados activos.
- **Uniformidad cromatica:** Toda la interfaz comparte una unica familia de color principal (graficos, heatmaps, sliders, pestanas activas y estados), evitando el ruido visual.
- **Contraste intencional (Regla de 3 tonalidades):** Cada color principal incluye un color companero de alto contraste en 3 tonos (`base`, `emphasis`, `subtle`) reservado para acciones criticas, botones destructivos (eliminar, cancelar) o llamadas a la accion prioritarias.
- **Iconografia 100% SVG:** Cero emojis en toda la interfaz. Todos los iconos deben usar trazo lineal uniforme (`stroke-width: 1.6`, `stroke-linecap: round`, `stroke-linejoin: round`, `viewBox="0 0 24 24"`).

## 2. Superficies Neutras (Modo Oscuro y Modo Claro)

### Modo Oscuro (Obsidian)

- `--bg-canvas`: `#09090D` (fondo principal)
- `--bg-elevated`: `#111117` (sidebar, inputs, controles sutiles)
- `--bg-hover`: `#191922` (hover de filas e items)
- `--border-hairline`: `rgba(255, 255, 255, 0.08)`
- `--border-strong`: `rgba(255, 255, 255, 0.16)`
- `--text-primary`: `#F4F4F8`
- `--text-secondary`: `#9A9AA8`
- `--text-muted`: `#636372`

### Modo Claro (Alabaster)

- `--bg-canvas`: `#F7F7F9` (fondo principal)
- `--bg-elevated`: `#FFFFFF` (sidebar, inputs, controles)
- `--bg-hover`: `#ECECF1` (hover de filas e items)
- `--border-hairline`: `rgba(9, 9, 13, 0.09)`
- `--border-strong`: `rgba(9, 9, 13, 0.18)`
- `--text-primary`: `#0D0D12`
- `--text-secondary`: `#525260`
- `--text-muted`: `#828292`

## 3. Los 5 Temas del Sistema y sus Pares de Alto Contraste

Cada tema define su acento principal y un color companero de alto contraste con 3 tonalidades (`--contrast-base`, `--contrast-strong`, `--contrast-soft`), mas el color de texto seguro para botones (`--on-accent` y `--on-contrast`) cumpliendo WCAG AA/AAA.

### 1. Morado (Violet)

- **Dark Accent:** `#8B5CF6` | Hover: `#A78BFA` | Soft: `rgba(139, 92, 246, 0.14)` | Texto sobre acento: `#FFFFFF`
- **Light Accent:** `#6D28D9` | Hover: `#5B21B6` | Soft: `rgba(109, 40, 217, 0.10)` | Texto sobre acento: `#FFFFFF`
- **Alto Contraste (Coral / Rojo Critico - 3 tonos):**
  - Base: `#F43F5E` (Dark) / `#E11D48` (Light)
  - Emphasis: `#FB7185` (Dark) / `#BE123C` (Light)
  - Subtle: `rgba(244, 63, 94, 0.15)` (Dark) / `rgba(225, 29, 72, 0.10)` (Light)
  - Texto sobre contraste: `#FFFFFF`

### 2. Verde (Emerald)

- **Dark Accent:** `#10B981` | Hover: `#34D399` | Soft: `rgba(16, 185, 129, 0.14)` | Texto sobre acento: `#09090D`
- **Light Accent:** `#047857` | Hover: `#065F46` | Soft: `rgba(4, 120, 87, 0.10)` | Texto sobre acento: `#FFFFFF`
- **Alto Contraste (Carmesi / Alerta - 3 tonos):**
  - Base: `#EF4444` (Dark) / `#DC2626` (Light)
  - Emphasis: `#F87171` (Dark) / `#B91C1C` (Light)
  - Subtle: `rgba(239, 68, 68, 0.15)` (Dark) / `rgba(220, 38, 38, 0.10)` (Light)
  - Texto sobre contraste: `#FFFFFF`

### 3. Rojo (Crimson)

- **Dark Accent:** `#F43F5E` | Hover: `#FB7185` | Soft: `rgba(244, 63, 94, 0.14)` | Texto sobre acento: `#FFFFFF`
- **Light Accent:** `#BE123C` | Hover: `#9F1239` | Soft: `rgba(190, 18, 60, 0.10)` | Texto sobre acento: `#FFFFFF`
- **Alto Contraste (Cian Electrico / Accion Prioritaria - 3 tonos):**
  - Base: `#06B6D4` (Dark) / `#0E7490` (Light)
  - Emphasis: `#22D3EE` (Dark) / `#155E75` (Light)
  - Subtle: `rgba(6, 182, 212, 0.15)` (Dark) / `rgba(14, 116, 144, 0.10)` (Light)
  - Texto sobre contraste: `#09090D` (Dark) / `#FFFFFF` (Light)

### 4. Azul (Cobalt)

- **Dark Accent:** `#3B82F6` | Hover: `#60A5FA` | Soft: `rgba(59, 130, 246, 0.14)` | Texto sobre acento: `#FFFFFF`
- **Light Accent:** `#1D4ED8` | Hover: `#1E40AF` | Soft: `rgba(29, 78, 216, 0.10)` | Texto sobre acento: `#FFFFFF`
- **Alto Contraste (Naranja / Ambar Critico - 3 tonos):**
  - Base: `#F97316` (Dark) / `#C2410C` (Light)
  - Emphasis: `#FB923C` (Dark) / `#9A3412` (Light)
  - Subtle: `rgba(249, 115, 22, 0.15)` (Dark) / `rgba(194, 65, 12, 0.10)` (Light)
  - Texto sobre contraste: `#09090D` (Dark) / `#FFFFFF` (Light)

### 5. Amarillo (Amber)

- **Dark Accent:** `#F59E0B` | Hover: `#FBBF24` | Soft: `rgba(245, 158, 11, 0.15)` | Texto sobre acento: `#09090D`
- **Light Accent:** `#B45309` | Hover: `#92400E` | Soft: `rgba(180, 83, 9, 0.10)` | Texto sobre acento: `#FFFFFF`
- **Alto Contraste (Indigo / Violeta Profundo - 3 tonos):**
  - Base: `#6366F1` (Dark) / `#4338CA` (Light)
  - Emphasis: `#818CF8` (Dark) / `#3730A3` (Light)
  - Subtle: `rgba(99, 102, 241, 0.15)` (Dark) / `rgba(67, 56, 202, 0.10)` (Light)
  - Texto sobre contraste: `#FFFFFF`

## 4. Matriz Tipografica Estricta (3 Fuentes x 3 Tamanos)

No usar tamanos arbitrarios fuera de esta escala de 9 tokens:

### 1. Sans UI (`Plus Jakarta Sans`, sans-serif)

- `--fs-sans-lg`: `1.75rem` (28px) - Titulos de pagina y cabeceras principales (weight 600-700)
- `--fs-sans-md`: `0.9375rem` (15px) - Cuerpo, navegacion, botones y controles (weight 400-500)
- `--fs-sans-sm`: `0.8125rem` (13px) - Subtitulos, descripciones secundarias y notas (weight 400)

### 2. Tecnica / Monospace (`JetBrains Mono`, monospace)

- `--fs-mono-lg`: `1.5rem` (24px) - Cifras KPI, totales monetarios y metricas (weight 600)
- `--fs-mono-md`: `0.8125rem` (13px) - Etiquetas de datos, badges, horas y ratios WCAG (weight 500)
- `--fs-mono-sm`: `0.6875rem` (11px) - Metadatos, encabezados de seccion en mayusculas con tracking `0.08em` (weight 500)

### 3. Dot-Matrix / Display (`DotGothic16`, monospace)

- `--fs-dot-lg`: `2.5rem` (40px) - Relojes, contadores hero o porcentajes destacados
- `--fs-dot-md`: `1.25rem` (20px) - Indicadores de estado, widgets de clima o rachas
- `--fs-dot-sm`: `0.875rem` (14px) - Micro-etiquetas tecnicas inspiradas en Nothing OS

## 5. Patrones de Componentes Clave

- **Navegacion lateral colapsable:** Fondo `--bg-elevated` con borde derecho `1px solid var(--border-hairline)`. El item activo muestra una barra vertical luminosa de `3px` en el borde izquierdo usando `--accent`.
- **Heatmaps y matrices de puntos:** Cuadriculas compactas con 4 niveles de opacidad derivados exclusivamente de `--accent` (`12%`, `35%`, `65%`, `100%`) sin mezclar colores ajenos al tema activo.
- **Botones prioritarios y destructivos:** Usan el par de alto contraste (`--contrast-base`, hover en `--contrast-strong`, texto en `--on-contrast`). Las acciones destructivas deben incluir retroalimentacion inmediata (toast con opcion de deshacer).
- **Controles tactiles:** Switches, sliders y pestanas tipo pildora con transiciones rapidas (`160ms ease`) y estados de foco visibles (`outline: 2px solid var(--accent); outline-offset: 2px`).
