# React Hooks

**Hooks** are functions (`use...`) that let function components use state, side effects, context, refs and more.
**Rules of hooks:** call them only at the **top level** of a component/custom hook (never inside conditions, loops or nested functions) and only
from React functions — React identifies each hook by its **call order**. The `eslint-plugin-react-hooks` enforces this.

| Hook | Purpose |
|---|---|
| `useState` | Local state |
| `useEffect` | Side effects after render (fetching, subscriptions, timers, DOM sync) |
| `useLayoutEffect` | Like useEffect but runs **before paint** (measure layout, avoid flicker) |
| `useContext` | Read a Context value without prop drilling |
| `useReducer` | State with complex transitions (reducer + actions) |
| `useRef` | Mutable box that survives renders **without causing re-render**; DOM refs |
| `useMemo` | Cache a **computed value** between renders |
| `useCallback` | Cache a **function reference** between renders |
| `useId` | Stable unique IDs (labels/aria) |
| `useTransition` / `useDeferredValue` | Mark updates as non-urgent (keep typing responsive) |
| `useImperativeHandle` | Customise what a parent sees through a ref |
| `useSyncExternalStore` | Subscribe to external stores (used by Redux/Zustand) |
| React 19: `use`, `useActionState`, `useOptimistic`, `useFormStatus` | Promises/context reading, form actions, optimistic UI |

---

## 1. useState

**Difficulty:** Easy · **Asked:** 13 times in the question bank

```jsx
// no-run
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount(c => c - 1)}>-</button>   {/* functional update: uses the latest value */}
      <span> {count} </span>
      <button onClick={() => setCount(c => c + 1)}>+</button>
    </div>
  );
}
```
- `setCount(count + 1)` three times in one handler adds **1** (same stale `count` in the closure); `setCount(c => c + 1)` three times adds **3**.
- State updates are **asynchronous/batched**: the new value is visible on the **next render**, not right after `setX`.
- **"If you have two useState calls updated in one event, will it re-render twice?"** No — React 18 **batches** updates in the same event
  (and since React 18 also in promises/timeouts — *automatic batching*) → **one** re-render.
- **Objects/arrays must be replaced, not mutated:** `setUser({ ...user, name })`, `setItems([...items, item])`, `setItems(items.filter(i => i.id !== id))`.
- Lazy initial state for expensive defaults: `useState(() => JSON.parse(localStorage.getItem("cart") ?? "[]"))`.

---

## 2. useEffect

**Difficulty:** Medium · **Asked:** 3 times in the question bank

```jsx
// no-run
useEffect(() => {
  // runs AFTER render when `userId` changes (and on mount)
  const controller = new AbortController();
  fetch(`/api/users/${userId}`, { signal: controller.signal })
    .then(r => r.json())
    .then(setUser)
    .catch(e => { if (e.name !== "AbortError") setError(e); });

  return () => controller.abort();   // CLEANUP: before the next effect run and on unmount (avoids race conditions/leaks)
}, [userId]);                         // dependency array
```
| Dependency array | Runs |
|---|---|
| none | After **every** render |
| `[]` | Once after mount (cleanup on unmount) |
| `[a, b]` | After mount and whenever `a` or `b` changes (`Object.is` comparison) |

- **"Do you need two different useEffects if you have two different useStates?"** Not because of the states — split effects by **concern**:
  if two pieces of logic depend on different values (fetch user when `userId` changes, update the title when `count` changes), use two effects
  with their own dependencies so each runs only when needed.
- Common mistakes: missing dependencies (stale values), objects/functions in deps re-created every render (infinite loops) → `useMemo/useCallback`
  or move them inside the effect; setting state unconditionally in an effect without deps → infinite loop; forgetting cleanup (timers, subscriptions, listeners).
- **You might not need an effect**: derive values during render instead of syncing state with effects; handle user events in event handlers.

---

## 3. useRef

**Difficulty:** Medium · **Asked:** 2 times in the question bank

- Returns `{ current }` that **persists across renders** and changing it **does not re-render**.
- Uses: DOM access (`inputRef.current.focus()`), storing timers/interval ids, previous values, latest callback, instance-like variables.

```jsx
// no-run
function SearchBox() {
  const inputRef = useRef(null);
  const renders = useRef(0);
  renders.current++;                                   // counts renders without causing one
  return (
    <>
      <input ref={inputRef} />
      <button onClick={() => inputRef.current.focus()}>Focus</button>
      <small>rendered {renders.current} times</small>
    </>
  );
}
```
**`React.memo` vs `useRef`** (asked): unrelated tools. `React.memo` wraps a **component** so it skips re-rendering when its props are shallow-equal.
`useRef` stores a **mutable value / DOM node** inside a component without triggering renders.

---

## 4. useMemo vs useCallback vs React.memo

**Difficulty:** Medium · **Asked:** 5 times in the question bank

- **`useMemo(() => compute(a, b), [a, b])`** → caches the **result** of an expensive calculation; recomputes only when deps change.
- **`useCallback(fn, deps)`** → caches the **function itself** (same reference between renders) — equivalent to `useMemo(() => fn, deps)`.
  Useful when passing callbacks to `React.memo` children or as effect dependencies.
- **`React.memo(Component)`** → skip re-rendering a child when props haven't changed (shallow compare).
- Don't memoise everything — it costs memory and comparison time; use when profiling shows expensive renders/calculations or referential
  equality matters. (React 19's **React Compiler** can auto-memoise.)

```jsx
// no-run
const ProductRow = React.memo(function ProductRow({ product, onSelect }) {
  console.log("render row", product.id);
  return <li onClick={() => onSelect(product.id)}>{product.name}</li>;
});

function ProductList({ products, filter }) {
  const [selected, setSelected] = useState(null);

  const visible = useMemo(                                   // expensive filter/sort only when inputs change
    () => products.filter(p => p.name.includes(filter)).sort((a, b) => a.price - b.price),
    [products, filter]);

  const handleSelect = useCallback(id => setSelected(id), []);   // same function every render -> memoised rows don't re-render

  return (
    <>
      <p>Selected: {selected}</p>
      <ul>{visible.map(p => <ProductRow key={p.id} product={p} onSelect={handleSelect} />)}</ul>
    </>
  );
}
```

---

## 5. useContext and the Context API

**Difficulty:** Medium · **Asked:** 3 times in the question bank

Context provides a value to **all components below a Provider** without passing props through every level (fixes prop drilling).
Good for: theme, current user/auth, locale, feature flags. **Caveat:** every consumer re-renders when the context value changes — split contexts
and memoise the value; for frequently changing global state prefer Redux/Zustand.

```jsx
// no-run
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const value = useMemo(() => ({ user, login: setUser, logout: () => setUser(null) }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {                                  // custom hook wrapping the context
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

function Navbar() {
  const { user, logout } = useAuth();
  return user ? <button onClick={logout}>Logout {user.name}</button> : <a href="/login">Login</a>;
}
```

---

## 6. useReducer

**Difficulty:** Medium · **Asked:** 2 times in the question bank

For state with several related fields or many transitions; the logic lives in a **pure reducer** `(state, action) => newState` (testable,
same idea as Redux but local).

```jsx
// no-run
function cartReducer(state, action) {
  switch (action.type) {
    case "add":    return { ...state, items: [...state.items, action.item] };
    case "remove": return { ...state, items: state.items.filter(i => i.id !== action.id) };
    case "clear":  return { ...state, items: [] };
    default:       throw new Error(`Unknown action ${action.type}`);
  }
}
function Cart() {
  const [state, dispatch] = useReducer(cartReducer, { items: [] });
  return (
    <>
      <button onClick={() => dispatch({ type: "add", item: { id: Date.now(), name: "Pen" } })}>Add pen</button>
      <button onClick={() => dispatch({ type: "clear" })}>Clear</button>
      <p>{state.items.length} items</p>
    </>
  );
}
```
**useReducer + useContext** = a lightweight global store without Redux.

---

## 7. Custom hooks

**Difficulty:** Medium · **Asked:** 3 times in the question bank

A custom hook is a function starting with `use` that calls other hooks to **reuse stateful logic** between components (each component gets its
own state). Examples: `useFetch`, `useDebounce`, `useLocalStorage`, `useAuth`, `useWindowSize`.

**Asked: "Write a custom hook that monitors page scroll and changes the body background to a random colour."**

```jsx
// no-run
import { useEffect, useState } from "react";

function randomColor() {
  return `hsl(${Math.floor(Math.random() * 360)}, 70%, 85%)`;
}

export function useScrollColor(throttleMs = 200) {
  const [color, setColor] = useState(null);

  useEffect(() => {
    let last = 0;
    const onScroll = () => {
      const now = Date.now();
      if (now - last < throttleMs) return;          // throttle: scroll fires very often
      last = now;
      const c = randomColor();
      document.body.style.backgroundColor = c;
      setColor(c);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {                                  // cleanup: remove the listener and restore the style
      window.removeEventListener("scroll", onScroll);
      document.body.style.backgroundColor = "";
    };
  }, [throttleMs]);

  return color;
}

// Usage
export default function App() {
  const color = useScrollColor();
  return <div style={{ height: "300vh", padding: 16 }}>Scroll me! Current colour: {color ?? "none yet"}</div>;
}
```

**Data-fetching hook:**
```jsx
// no-run
export function useFetch(url) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    const controller = new AbortController();
    setState(s => ({ ...s, loading: true }));
    fetch(url, { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(data => setState({ data, loading: false, error: null }))
      .catch(error => { if (error.name !== "AbortError") setState({ data: null, loading: false, error }); });
    return () => controller.abort();
  }, [url]);
  return state;
}
```

**Debounce hook (search-as-you-type):**
```jsx
// no-run
export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);                   // a new keystroke cancels the pending update
  }, [value, delay]);
  return debounced;
}
```

**Custom events vs custom hooks** (asked): a *custom event* is a DOM `CustomEvent` dispatched with `element.dispatchEvent(new CustomEvent("cart:updated", { detail }))`
and listened to with `addEventListener` (cross-framework communication); a *custom hook* reuses React stateful logic. In React prefer callbacks/props/context over DOM custom events.
