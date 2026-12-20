---
name: skill-diseno-general
description: Design and architect modern user interfaces, frontends, dashboards, mobile or web apps, and visual layouts using the Chroma Obsidian and Alabaster design system. Framework-agnostic and adaptable to any frontend stack or product (Vue, React, Angular, Svelte, Flutter, JavaFX, HTML/CSS/JS, or UI specs). Use whenever the user asks to design an interface, build a frontend, style an app, create a dashboard, or apply their custom design system with dark/light modes, SVG-only icons, open hairline layouts, and high-contrast action colors.
---

# Skill Diseno General

A framework-agnostic frontend and UI design system. Adapt the Chroma Obsidian & Alabaster aesthetic to whatever product, platform, or tech stack the user is building (web apps, mobile apps, dashboards, habit trackers, SaaS tools, desktop UIs, or component libraries).

## When to Use

- The user asks to design or build any frontend interface, app screen, dashboard, landing page, or interactive prototype.
- The user wants to design a specific product (e.g., a habit tracker, finance app, inventory tool, or portfolio) that adapts to their features and requirements.
- The user wants to apply their personal design system to a new or existing project in any framework or language.

## Workflow

### 1. Understand the Product and Adapt to the Stack

First, identify what the user is building, what features/flows they want to include, and what technology they are using (e.g., Vue, React, Svelte, Flutter, JavaFX, plain HTML/CSS/JS, or just a UI/UX design specification).

- **Adapt to the user's stack:** Never force HTML/CSS/JS if the user is working in Vue, React, Flutter, or another framework. Output idiomatic code, components, or design tokens for whatever stack they are using.
- **Adapt to the product's features:** Design the layout, navigation, and components specifically around the user's requested features rather than forcing generic template widgets.

### 2. Ask for Palette and Mode Preferences

Before generating the full UI, check if the user already specified a theme color and mode. If not, ask briefly:

- Which primary accent color they want from the 5 built-in palettes (**Morado**, **Verde**, **Rojo**, **Azul**, **Amarillo**) or a custom color of their choice.
- Whether they want **Dark Mode (Obsidian)**, **Light Mode (Alabaster)**, or **both with a theme toggle**.

If the user says "sorprendeme" or leaves it open, default to **Dark Mode (Obsidian)** with **Morado (Violet)** and include support for **Light Mode (Alabaster)**.

### 3. Load the Design Tokens and Documentation

Read `references/design-system.md` before styling or writing UI code so you apply the exact hex values, 3-tone high-contrast button pairings, surface tokens, and 3x3 typography scale consistently.

### 4. Apply the Core Design Principles

- **Open Canvas, No Card Overuse:** Avoid wrapping every widget or section inside heavy, boxed cards with thick shadows. Organize content directly on the base canvas using generous whitespace, clean grid alignment, and crisp `1px` hairline dividers. Reserve subtle surface elevation only for interactive controls, floating popovers, modals, or active navigation states.
- **100% Vector Icons (SVG), Zero Emojis:** Never use Unicode emojis for UI icons, status indicators, or navigation. Use crisp, minimalist vector/SVG icons with uniform stroke weight (`1.6px`, rounded caps and joins, `24x24` viewBox).
- **Uniform Color Discipline:** Keep the entire interface anchored to one primary accent family at a time. Charts, heatmaps, active tabs, sliders, progress indicators, and dot-matrix elements should all derive from that single accent scale so the UI feels cohesive.
- **3-Tone High-Contrast Companion Color:** Pair the primary palette with a dedicated high-contrast secondary color in 3 tones (Base, Emphasis/Hover, Subtle Surface) exclusively for priority CTAs, destructive actions (such as delete buttons), and critical alerts that must stand out immediately from the rest of the interface.
- **WCAG Contrast Verification:** Always ensure readable text contrast (minimum 4.5:1 for normal text, 3:1 for large text and UI components). On bright accent fills like Yellow/Amber or bright Cyan/Emerald, use dark ink text (`#09090D`) instead of white text.
- **Strict 3x3 Typography Matrix:** Use only 3 font families (`Plus Jakarta Sans` for UI, `JetBrains Mono` for data/code/labels, `DotGothic16` for dot-matrix accent displays), each restricted to exactly 3 sizes as defined in `references/design-system.md`.
- **Restrained Micro-Interactions:** Include clean, purposeful feedback (subtle glow indicator bar on active navigation items, tactile switches/sliders, fast transitions under `200ms`, and undoable toast feedback for destructive actions).

## Gotchas

- **Locking into one tech stack:** Do not assume vanilla HTML/CSS/JS. Always match the user's requested framework, platform, or design format.
- **Over-boxing layouts:** Agents naturally default to putting every block inside rounded cards with drop shadows. Actively strip unnecessary borders and rely on grid alignment and `1px` hairlines.
- **Emoji creep:** Never slip emojis into buttons, headings, or toasts. Always use clean vector/SVG icons.
- **Unreadable button text:** Never hardcode white text (`#FFFFFF`) on all colored buttons. Check the luminance of the chosen theme and contrast color, especially in Yellow/Amber and Light Mode variants.
- **Inconsistent font sizes:** Do not invent arbitrary sizes. Stick strictly to the 9 defined tokens in the 3x3 typography matrix.
