# TypeScript, HTML and CSS Essentials

---

## 1. TypeScript

**Difficulty:** Easy · **Asked:** 10 times in the question bank

**TypeScript vs JavaScript:** TS is a **superset** of JS that adds a **static type system**, compiled (transpiled) to plain JS. Types are
erased at runtime.
- **Pros:** compile-time error detection, IntelliSense/refactoring, self-documenting contracts (props, API DTOs), safer large codebases/teams.
- **Cons:** build step, learning curve, type gymnastics for complex generics, types can lie at runtime (validate external data with zod etc.).

```typescript
// no-run (TypeScript)
type Status = "Pending" | "InProgress" | "Completed";          // union of literal types
interface Task { id: string; title: string; status: Status; dueDate?: Date }   // optional property

function describe(task: Task): string { return `${task.title} is ${task.status}`; }

// Generics
function first<T>(items: T[]): T | undefined { return items[0]; }

// any vs unknown vs never
let a: any = 5;      a.foo();            // any: turns type-checking OFF (compiles, may crash)
let u: unknown = 5;  // u.foo();         // unknown: must narrow before use (type-safe "any")
if (typeof u === "number") console.log(u.toFixed(2));
function fail(msg: string): never { throw new Error(msg); }      // never: a function that never returns
function assertNever(x: never): never { throw new Error(`Unhandled: ${x}`); }   // exhaustive switch checks

// Utility types
type TaskPreview = Pick<Task, "id" | "title">;
type TaskUpdate = Partial<Task>;          // all optional
type ReadonlyTask = Readonly<Task>;
type ById = Record<string, Task>;

// React props typing
type ButtonProps = { label: string; onClick: () => void; disabled?: boolean };
```
- **`interface` vs `type`**: both describe shapes; interfaces can be **merged/extended** (`extends`), types can express unions/intersections/mapped types. Teams pick one convention.
- **`unknown` vs `any`** (asked as "Unknown vs ANY"): `any` disables checks; `unknown` forces you to check the type first — prefer `unknown` for external data.
- **`never`**: values that never occur — functions that throw/never end, exhaustive checks in `switch` on a union.
- **Enums vs union literal types**: unions are lighter (no runtime object); enums exist at runtime.
- **Decorators**, **namespaces vs modules** (use ES modules), **`tsconfig.json`** (`strict: true` recommended).
- **"zone" in TypeScript** — Zone.js is an **Angular** change-detection library, not a TypeScript feature.

---

## 2. HTML

**Difficulty:** Easy · **Asked:** 7 times in the question bank

- **Semantic tags**: `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, `<footer>`, `<figure>`, `<time>` — meaning for SEO and screen readers instead of `<div>` soup.
- **`<!DOCTYPE html>`** tells the browser to use **standards mode** (HTML5). **`<meta>`** provides metadata: `charset="utf-8"`, `viewport`
  (`width=device-width, initial-scale=1` for responsive design), description (SEO), Open Graph tags.
- **`<p>` vs `<span>`**: `<p>` is a **block-level** paragraph (starts on a new line, has margins); `<span>` is **inline** and has no meaning — used to style part of text.
- **Which tag to show a user name / print "I live on earth"?** Text content: `<p>` for a paragraph, `<span>` inline (e.g. `<span class="user-name">Ann</span>` inside a header); headings `<h1>`–`<h6>` for titles.
- **A list of cards**: a `<ul>`/`<ol>` with `<li>` items (each containing an `<article>`), or a CSS grid of `<article>` elements — semantic list structure helps accessibility.
- **Forms**: `<form>`, `<label for>`, `<input type="email|number|date">`, built-in validation attributes (`required`, `pattern`, `min`, `max`).
- **Attributes vs properties** (JavaScript): attributes are in the HTML (`getAttribute`), properties are on the DOM object (`input.value` changes, the `value` attribute is the initial value); `data-*` attributes for custom data.

---

## 3. CSS

**Difficulty:** Easy · **Asked:** 18 times in the question bank

**Box model**: every element = **content + padding + border + margin**. `box-sizing: border-box` makes `width` include padding and border (most projects set it globally).

**Specificity** (which rule wins): inline styles (1,0,0,0) > **ID** (0,1,0,0) > **class / attribute / pseudo-class** (0,0,1,0) > **element / pseudo-element** (0,0,0,1);
equal specificity → the **later** rule wins; `!important` overrides (avoid).

**`display: none` vs `visibility: hidden`**: `none` removes the element from the layout (takes **no space**, not rendered); `hidden` hides it but it
**still occupies space**. (`opacity: 0` → invisible but still interactive.)

**Flexbox vs Grid:**
- **Flexbox** — **one-dimensional** layout (a row **or** a column): nav bars, aligning items, distributing space (`justify-content`, `align-items`, `flex: 1`, `gap`).
- **Grid** — **two-dimensional** (rows **and** columns): page layouts, card galleries (`grid-template-columns: repeat(auto-fill, minmax(200px, 1fr))`).

**Centre a div in its parent** (asked):
```css
/* no-run */
.parent { display: flex; justify-content: center; align-items: center; height: 300px; }   /* flexbox */
.parent { display: grid; place-items: center; }                                            /* grid: shortest */
.child  { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); }     /* absolute positioning (parent: position: relative) */
```

**Red colour to all `<p>` tags:** `p { color: red; }`. **All labels inside a container red:** `.container label { color: red; }` (descendant selector).

**`z-index`**: stacking order of **positioned** elements (`position` other than `static`) within the same stacking context — higher is on top.

**Position values**: `static` (default), `relative` (offset from itself, creates a reference for absolute children), `absolute` (relative to the
nearest positioned ancestor), `fixed` (relative to the viewport), `sticky` (relative until a scroll threshold).

**Responsive design using only CSS**: fluid layouts (%, `fr`, `minmax`), flexbox/grid, **media queries** (`@media (max-width: 768px) {...}`), relative units
(`rem`, `em`, `vw`, `vh`), responsive images (`max-width: 100%`, `srcset`), mobile-first approach, `clamp()` for fluid typography, container queries.

**SCSS vs CSS**: SCSS (Sass) is a **preprocessor** that compiles to CSS and adds variables (`$primary`), nesting, mixins, functions, partials/imports,
`@extend`. Modern CSS now has native variables (`--primary`) and nesting, but SCSS is still common. **CSS Modules** (`Button.module.css`) scope class names
per component; **styled-components/Emotion** = CSS-in-JS (styles written in JS, scoped, can use props); **Tailwind** = utility classes;
**Material UI (MUI)** = React component library implementing Material Design.

**Basic CSS properties to know:** `color`, `background`, `font-*`, `margin/padding`, `border`, `width/height`, `display`, `position`, `overflow`, `opacity`,
`transition`, `transform`, `cursor`, `box-shadow`, `flex*`, `grid*`.
