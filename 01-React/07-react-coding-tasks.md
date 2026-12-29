# React Coding Tasks From the Interviews

Each task is a complete `App.jsx`. Open **codesandbox.io** or **stackblitz.com** → "React" template → replace `App.jsx` (or `App.js`) with the code.

---

## 1. Counter with increment and decrement

**Difficulty:** Easy · **Asked:** 1 time in the question bank

*Asked as: "Create a sample React app with increment and decrement counter (coding in a React editor)".*

```jsx
import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);
  return (
    <div style={{ fontFamily: "sans-serif", padding: 16 }}>
      <h2>Counter</h2>
      <button onClick={() => setCount(c => c - 1)} disabled={count === 0}>-</button>
      <span style={{ margin: "0 12px" }}>{count}</span>
      <button onClick={() => setCount(c => c + 1)}>+</button>
      <button onClick={() => setCount(0)} style={{ marginLeft: 12 }}>Reset</button>
    </div>
  );
}
```
Talking points: functional updates (`c => c + 1`) avoid stale state; disabling "−" at 0 is a business rule; state is local because no other component needs it.

---

## 2. Display a table with dummy data (with sorting and filtering)

**Difficulty:** Easy · **Asked:** 1 time in the question bank

*Asked as: "Writing code to display a table with dummy data — React".*

```jsx
import { useMemo, useState } from "react";

const employees = [
  { id: 1, name: "John", department: "IT", salary: 10000 },
  { id: 2, name: "Alice", department: "HR", salary: 9000 },
  { id: 3, name: "Mark", department: "IT", salary: 7500 },
  { id: 4, name: "Carol", department: "Finance", salary: 12000 },
];

export default function App() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "name", asc: true });

  const rows = useMemo(() => {
    const filtered = employees.filter(e => e.name.toLowerCase().includes(search.toLowerCase()));
    return [...filtered].sort((a, b) => {                       // copy before sorting: never mutate the source
      const r = a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0;
      return sort.asc ? r : -r;
    });
  }, [search, sort]);

  const header = (key, label) => (
    <th onClick={() => setSort(s => ({ key, asc: s.key === key ? !s.asc : true }))} style={{ cursor: "pointer" }}>
      {label} {sort.key === key ? (sort.asc ? "▲" : "▼") : ""}
    </th>
  );

  return (
    <div style={{ padding: 16 }}>
      <input placeholder="Search name..." value={search} onChange={e => setSearch(e.target.value)} />
      <table border="1" cellPadding="6" style={{ marginTop: 8, borderCollapse: "collapse" }}>
        <thead><tr>{header("name", "Name")}{header("department", "Department")}{header("salary", "Salary")}</tr></thead>
        <tbody>
          {rows.map(e => (
            <tr key={e.id}><td>{e.name}</td><td>{e.department}</td><td>{e.salary.toLocaleString()}</td></tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={3}>No results</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
```

---

## 3. Horizontal menu that opens a dynamic vertical menu

**Difficulty:** Medium · **Asked:** 1 time in the question bank

*Asked as: "Given an image of a horizontal menu and a vertical menu (on click of any option in the horizontal menu a dynamic vertical menu opens),
develop that using React".*

```jsx
import { useState } from "react";

const menu = [
  { id: "products", label: "Products", items: ["Laptops", "Phones", "Tablets"] },
  { id: "services", label: "Services", items: ["Repair", "Installation"] },
  { id: "support", label: "Support", items: ["FAQ", "Contact", "Warranty", "Downloads"] },
];

export default function App() {
  const [activeId, setActiveId] = useState(menu[0].id);
  const [selected, setSelected] = useState(null);
  const active = menu.find(m => m.id === activeId);

  return (
    <div style={{ fontFamily: "sans-serif" }}>
      <nav style={{ display: "flex", gap: 8, background: "#20232a", padding: 8 }}>
        {menu.map(m => (
          <button key={m.id} onClick={() => { setActiveId(m.id); setSelected(null); }}
                  style={{ color: "white", background: m.id === activeId ? "#61dafb33" : "transparent", border: 0, padding: 8 }}>
            {m.label}
          </button>
        ))}
      </nav>
      <div style={{ display: "flex" }}>
        <aside style={{ width: 160, borderRight: "1px solid #ddd" }}>
          <ul style={{ listStyle: "none", margin: 0, padding: 8 }}>
            {active.items.map(item => (                               // vertical menu built from data -> "dynamic"
              <li key={item}>
                <button onClick={() => setSelected(item)}
                        style={{ width: "100%", textAlign: "left", border: 0, padding: 6, background: item === selected ? "#eee" : "transparent" }}>
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <main style={{ padding: 16 }}>{selected ? `${active.label} › ${selected}` : `Choose a ${active.label} option`}</main>
      </div>
    </div>
  );
}
```
In a real app the menu would come from an API and each item would be a `<NavLink>` route.

---

## 4. Fetch products from an API and show them as cards

**Difficulty:** Medium · **Asked:** 4 times in the question bank

*Asked as: "Make an HTTP GET to `https://fakestoreapi.com/products?limit={limit}`, parse the response and return it to the UI",
"I want to display a list of cards — which HTML tag?".*

```jsx
import { useEffect, useState } from "react";

export default function App() {
  const [limit, setLimit] = useState(5);
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("idle");      // idle | loading | error | done

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    fetch(`https://fakestoreapi.com/products?limit=${limit}`, { signal: controller.signal })
      .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
      .then(data => { setProducts(data); setStatus("done"); })
      .catch(err => { if (err.name !== "AbortError") setStatus("error"); });
    return () => controller.abort();                 // cancel if limit changes quickly or the component unmounts
  }, [limit]);

  return (
    <div style={{ padding: 16, fontFamily: "sans-serif" }}>
      <label>Limit: <input type="number" min="1" max="20" value={limit} onChange={e => setLimit(Number(e.target.value) || 1)} /></label>
      {status === "loading" && <p>Loading...</p>}
      {status === "error" && <p role="alert">Could not load products.</p>}
      <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12, listStyle: "none", padding: 0 }}>
        {products.map(p => (
          <li key={p.id}>
            <article style={{ border: "1px solid #ddd", borderRadius: 8, padding: 8, height: "100%" }}>
              <img src={p.image} alt={p.title} style={{ height: 100, objectFit: "contain", width: "100%" }} />
              <h3 style={{ fontSize: 14 }}>{p.title}</h3>
              <p>${p.price}</p>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
```
(The .NET side of the same question — `HttpClientFactory` calling `products/category/jewelery` — is in
[../02-DotNet/06-aspnetcore-fundamentals.md](../02-DotNet/06-aspnetcore-fundamentals.md).)

---

## 5. Debounced search box (call the server only after the user stops typing)

**Difficulty:** Medium · **Asked:** 1 time in the question bank

*Asked as: "if the user types in an input field and stops for 100 ms, only then send a database call".*

```jsx
import { useEffect, useState } from "react";

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export default function App() {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState([]);
  const [calls, setCalls] = useState(0);
  const debounced = useDebounce(term, 300);

  useEffect(() => {
    if (debounced.trim().length < 2) { setResults([]); return; }
    const controller = new AbortController();
    setCalls(c => c + 1);
    fetch(`https://jsonplaceholder.typicode.com/users?name_like=${encodeURIComponent(debounced)}`, { signal: controller.signal })
      .then(r => r.json())
      .then(users => setResults(users.filter(u => u.name.toLowerCase().includes(debounced.toLowerCase()))))
      .catch(() => {});
    return () => controller.abort();                    // ignore responses for outdated terms
  }, [debounced]);

  return (
    <div style={{ padding: 16 }}>
      <input placeholder="Search users..." value={term} onChange={e => setTerm(e.target.value)} />
      <p><small>API calls made: {calls}</small></p>
      <ul>{results.map(u => <li key={u.id}>{u.name}</li>)}</ul>
    </div>
  );
}
```

---

## 6. Parent ↔ child and unrelated components communication

**Difficulty:** Medium · **Asked:** 4 times in the question bank

*Asked as: "How to pass data between independent components?", "communication between parent and child component", "write the syntax".*

```jsx
import { createContext, useContext, useState } from "react";

const SelectionContext = createContext(null);              // shared by unrelated components

function ProductPicker() {                                 // writes to context
  const { setSelected } = useContext(SelectionContext);
  return ["Pen", "Book", "Bag"].map(p => <button key={p} onClick={() => setSelected(p)}>{p}</button>);
}

function Summary() {                                       // reads from context (not a parent/child of ProductPicker)
  const { selected } = useContext(SelectionContext);
  return <p>Selected product: {selected ?? "none"}</p>;
}

function Child({ value, onIncrement }) {                   // parent -> child (props) and child -> parent (callback)
  return <button onClick={onIncrement}>Child sees {value}, click to tell parent</button>;
}

export default function App() {
  const [selected, setSelected] = useState(null);
  const [clicks, setClicks] = useState(0);
  return (
    <SelectionContext.Provider value={{ selected, setSelected }}>
      <div style={{ padding: 16 }}>
        <ProductPicker />
        <Summary />
        <Child value={clicks} onIncrement={() => setClicks(c => c + 1)} />
      </div>
    </SelectionContext.Provider>
  );
}
```

---

## 7. Todo list (add / toggle / delete) — the most common "build something small" task

**Difficulty:** Easy · **Asked:** 2 times in the question bank

```jsx
import { useState } from "react";

export default function App() {
  const [todos, setTodos] = useState([]);
  const [text, setText] = useState("");

  const add = e => {
    e.preventDefault();                                     // stop the form from reloading the page
    if (!text.trim()) return;
    setTodos(t => [...t, { id: crypto.randomUUID(), text: text.trim(), done: false }]);
    setText("");
  };
  const toggle = id => setTodos(t => t.map(x => (x.id === id ? { ...x, done: !x.done } : x)));   // immutable update
  const remove = id => setTodos(t => t.filter(x => x.id !== id));

  return (
    <form onSubmit={add} style={{ padding: 16 }}>
      <input value={text} onChange={e => setText(e.target.value)} placeholder="New task" />
      <button type="submit">Add</button>
      <ul>
        {todos.map(t => (
          <li key={t.id}>
            <label style={{ textDecoration: t.done ? "line-through" : "none" }}>
              <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} /> {t.text}
            </label>
            <button type="button" onClick={() => remove(t.id)}>x</button>
          </li>
        ))}
      </ul>
      <p>{todos.filter(t => !t.done).length} remaining</p>
    </form>
  );
}
```
