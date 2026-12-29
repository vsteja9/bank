# React Core Concepts

Snippets are React 18/19 function components. Run them in **CodeSandbox / StackBlitz** (React template) — paste a component into `App.jsx`.

---

## 1. What React is and how a React app works ("explain the entire flow of a React project")

**Difficulty:** Medium · **Asked:** 2 times in the question bank

React is a JavaScript **library for building UIs from components**; you describe *what* the UI should look like for a given **state**, and
React updates the DOM efficiently when state changes (**declarative**, **one-way data flow**).

**Flow of a typical project:**
1. **Build tool** (Vite / Next.js; older: Create React App + webpack) compiles JSX/TypeScript, bundles modules, serves with hot reload.
2. `index.html` has `<div id="root">`; `main.jsx` calls `createRoot(document.getElementById("root")).render(<App />)`.
3. `<App>` composes the tree: **providers** (Redux store, React Query, theme, auth context) → **router** (`react-router`) → **pages** → **components**.
4. Components hold **state** (`useState`) or read global state; **props** flow down; events flow up via callbacks.
5. Data comes from the **.NET Web API** via `fetch`/axios (often in a service layer or React Query hooks) with a **JWT** added by an interceptor.
6. On state change React **re-renders** the component (calls the function again), diffs the new virtual DOM with the old one (**reconciliation**) and patches the real DOM.
7. `npm run build` → static files (JS/CSS) deployed to a CDN/Static Web App/App Service; environment-specific API URLs via `.env`.

---

## 2. JSX, Virtual DOM, reconciliation, Fiber

**Difficulty:** Medium · **Asked:** 3 times in the question bank

- **JSX**: syntax extension that looks like HTML inside JS; compiled to `React.createElement(...)`/`jsx()` calls producing plain objects
  (React elements). Use `className`, `htmlFor`, camelCase events (`onClick`), `{expression}` for JS.
- **Virtual DOM**: a lightweight in-memory tree of React elements. On every render React builds a new tree and **diffs** it against the previous
  one, then applies the **minimal** set of real DOM changes (real DOM operations are expensive).
- **Reconciliation**: the diffing algorithm — elements of a **different type** → rebuild that subtree; **same type** → update changed props;
  lists use **`key`** to match items between renders (O(n) heuristics instead of O(n³) tree diff).
- **Keys**: must be **stable and unique among siblings** (use IDs, not array index when items can be reordered/inserted/deleted — index keys cause
  wrong state reuse and extra re-renders).
- **React Fiber** (React 16+): the re-implementation of the reconciler that splits rendering work into units ("fibers") that can be **paused,
  prioritised and resumed** → enables concurrent rendering, `startTransition`, `Suspense`, time-slicing so big updates don't block user input.
- **Render phase vs commit phase**: render = calculate what changed (pure, can be interrupted); commit = apply DOM changes and run effects.

---

## 3. Components: function vs class, props vs state

**Difficulty:** Easy · **Asked:** 3 times in the question bank

**Function components** (modern standard) use **hooks** for state and side effects. **Class components** (legacy) extend `React.Component`,
use `this.state`/`this.setState` and lifecycle methods. Hooks replaced classes because they're shorter, reuse logic via custom hooks, avoid `this` binding issues.

| | Props | State |
|---|---|---|
| Owned by | Parent | The component itself |
| Mutable by the component? | **No** (read-only) | Yes, via the setter (`setX`) |
| Purpose | Configure/pass data & callbacks down | Data that changes over time and affects rendering |
| Change causes re-render? | Yes, when the parent passes new props | Yes |

**Types of state** (asked): local UI state (`useState`), shared/global state (Context, Redux, Zustand), **server state** (cached API data —
React Query/RTK Query), URL state (route params, query string), form state (React Hook Form), persisted state (localStorage).

**Component without a selector** — that's an **Angular** concept; in React every component is just a function, used by name in JSX.

```jsx
// no-run (React)
function Greeting({ name, onLogout }) {          // props destructured
  return (
    <header>
      <span className="user-name">Hello, {name}</span>
      <button onClick={onLogout}>Logout</button>
    </header>
  );
}

class LegacyCounter extends React.Component {     // class component (legacy)
  state = { count: 0 };
  increment = () => this.setState(prev => ({ count: prev.count + 1 }));
  render() { return <button onClick={this.increment}>{this.state.count}</button>; }
}
```

---

## 4. Lifecycle: class methods vs hooks

**Difficulty:** Medium · **Asked:** 13 times in the question bank

| Phase | Class component | Function component (hooks) |
|---|---|---|
| Mount | `constructor` → `render` → `componentDidMount` | Body runs → `useEffect(() => {...}, [])` after first paint |
| Update | `shouldComponentUpdate` → `render` → `componentDidUpdate(prevProps, prevState)` | `useEffect(() => {...}, [deps])` when deps change; `React.memo` ≈ shouldComponentUpdate |
| Unmount | `componentWillUnmount` | **cleanup function** returned from `useEffect` |
| Errors | `componentDidCatch`, `static getDerivedStateFromError` | (still needs a class **Error Boundary** or a library like react-error-boundary) |
| Before paint | — | `useLayoutEffect` (measure DOM synchronously) |

*"Do lifecycle hooks need to be handled manually or automatically?"* React calls them automatically; you only write the code for the phases you care about
(and must clean up subscriptions/timers yourself).
*"Where do you fetch data when the component loads?"* In `useEffect(() => { ... }, [])` (or better a data library like React Query / a router loader).

**Order with hooks:** render → commit DOM → `useLayoutEffect` → browser paint → `useEffect`. On update, the previous effect's cleanup runs before the new effect.
In development **StrictMode** mounts, unmounts and re-mounts components once to surface missing cleanups (effects run twice in dev only).

---

## 5. Component communication

**Difficulty:** Medium · **Asked:** 21 times in the question bank

| Direction | How |
|---|---|
| Parent → child | **Props** |
| Child → parent | Pass a **callback** prop; the child calls it (`onChange(value)`) |
| Siblings | **Lift state up** to the nearest common parent |
| Deep / unrelated components | **Context API**, Redux/Zustand store, URL params, event bus (rare) |
| Parent calling a child's method | `useRef` + `forwardRef` + `useImperativeHandle` (rare — usually lift state instead) |

**Prop drilling** = passing props through many intermediate components that don't use them. *"Why maintain the parent's state down to n
levels?"* — you shouldn't; fix with **Context**, a state library, or **component composition** (pass components as `children`).

**"User changes a value in component A and it should reflect in component B (unrelated)"** → lift the state to a common ancestor, or put it in Context/Redux.

```jsx
// no-run
function Parent() {
  const [text, setText] = useState("");
  return (
    <>
      <InputBox value={text} onChange={setText} />   {/* child -> parent via callback */}
      <Preview text={text} />                          {/* sibling receives the lifted state */}
    </>
  );
}
const InputBox = ({ value, onChange }) => <input value={value} onChange={e => onChange(e.target.value)} />;
const Preview = ({ text }) => <p>You typed: {text}</p>;
```

---

## 6. Forms: controlled vs uncontrolled, validation

**Difficulty:** Medium · **Asked:** 10 times in the question bank

- **Controlled**: input value lives in React state (`value` + `onChange`) — single source of truth, easy validation/conditional UI.
- **Uncontrolled**: the DOM keeps the value; read it with a `ref` (`useRef`) on submit — less re-rendering (file inputs are always uncontrolled).
- **Libraries**: **React Hook Form** (performant, uncontrolled under the hood) + **zod/yup** schemas; Formik (older).
- (*Reactive vs template-driven forms* and *Auth guards/interceptors/pipes/ngIf/ngFor* are **Angular** questions from the sheets — not covered here as agreed.)

**Full-name example (WinForms-style question, React answer):** two inputs (first/last name) and a third showing the full name → don't store
full name in state; **derive** it during render: `const fullName = `${first} ${last}`.trim();`.

---

## 7. Routing (React Router)

**Difficulty:** Easy · **Asked:** 3 times in the question bank

`react-router-dom` maps URLs to components in an SPA without full page reloads:

```jsx
// no-run (react-router-dom v6+)
<BrowserRouter>
  <Routes>
    <Route path="/" element={<Layout />}>
      <Route index element={<Home />} />
      <Route path="orders/:id" element={<OrderDetails />} />     {/* useParams() -> id */}
      <Route path="admin" element={<RequireAuth role="Admin"><AdminPage /></RequireAuth>} />   {/* route guard */}
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
</BrowserRouter>
```
Hooks: `useNavigate`, `useParams`, `useSearchParams`, `useLocation`. **Protecting routes** (the React equivalent of Angular guards): a wrapper component
that checks auth/roles and renders `<Navigate to="/login" />` otherwise — **and** the API must enforce authorization too.
**Prevent access to child pages while allowing the parent page:** nest the child routes under a guard component (`<Route element={<RequireRole />}>`).

---

## 8. Error boundaries

**Difficulty:** Medium · **Asked:** 1 time in the question bank

A class component implementing `static getDerivedStateFromError` (render a fallback) and/or `componentDidCatch` (log the error) that catches **render/lifecycle
errors** in its child tree so one broken widget doesn't blank the whole app. It does **not** catch errors in event handlers, async code (`setTimeout`,
promises) or server-side rendering — handle those with try/catch and state.

```jsx
// no-run
class ErrorBoundary extends React.Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error, info) { logToServer(error, info.componentStack); }     // e.g. App Insights / Sentry
  render() { return this.state.hasError ? <p>Something went wrong.</p> : this.props.children; }
}
// <ErrorBoundary><Dashboard /></ErrorBoundary>
```
**Handling errors end to end in the UI** (asked): error boundaries for render errors, try/catch around async calls with error state, a global axios
response interceptor (401 → redirect to login/refresh token, 500 → toast with trace ID), ProblemDetails from the API mapped to field errors, logging to a monitoring tool.

---

## 9. Other core topics

**Difficulty:** Easy · **Asked:** 8 times in the question bank

- **Fragments** `<>...</>` — group children without an extra DOM node.
- **Conditional rendering** — `cond && <X/>`, ternaries, early `return null`.
- **Lists** — `items.map(i => <Row key={i.id} {...i} />)`.
- **Higher-Order Component (HOC)** — a function that takes a component and returns an enhanced one (`withAuth(Page)`); mostly replaced by hooks.
- **Render props** — pass a function as a child/prop to share logic; also replaced by hooks.
- **Portals** — render into a DOM node outside the parent (modals, tooltips): `createPortal(child, document.body)`.
- **Refs** — access DOM nodes/imperative APIs (`useRef`, `forwardRef`).
- **StrictMode** — dev-only checks (double render/effects).
- **Server Components / Next.js** — React 18+/19 with frameworks can render components on the server (SSR/SSG/RSC) for SEO and faster first paint.
- **SPA (Single Page Application)** — one HTML page; navigation handled client-side by JS (React Router), data via APIs; pros: app-like UX; cons: initial bundle size, SEO (solved by SSR).
- **"Common component" in React** (asked) — a reusable, presentational component with a clear props API (`<Button variant="primary" onClick>`,
  `<DataTable columns rows onSort>`) in a shared folder or component library (Storybook for documentation).
- **Which React version have you used?** Know your answer: React 18 (concurrent features, automatic batching, `createRoot`, `useId`, `useTransition`)
  or React 19 (Actions, `useActionState`, `useOptimistic`, `use()`, ref as a prop, React Compiler for automatic memoisation).
- **Flux** — the original unidirectional data-flow architecture (Action → Dispatcher → Store → View) that Redux simplified (single store, reducers).
