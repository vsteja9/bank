# State Management — Context, Redux / Redux Toolkit, alternatives

---

## 1. Why a state library when we have useState? (asked)

**Difficulty:** Medium · **Asked:** 5 times in the question bank

`useState` is **local** to one component. When many distant components need the **same, frequently changing** data (cart, logged-in user,
notifications, filters), passing it down causes prop drilling and lifting it to the root makes huge parts re-render. A store gives:
a **single source of truth**, predictable updates (actions → reducers), selective subscriptions (components re-render only for the slice they
select), devtools/time-travel debugging, middleware (logging, async), easier testing.

**Options:** Context + useReducer (small apps), **Redux Toolkit** (large apps, teams, complex flows), **Zustand**/Jotai (minimal global state),
**React Query / RTK Query** for **server state** (caching, refetching, deduplication — most "global state" is really cached API data), URL state.
*"Apart from useContext, how else can you manage state globally?"* → those.

---

## 2. How Redux works

**Difficulty:** Medium · **Asked:** 12 times in the question bank

```
UI event ──dispatch(action)──► store ──► reducer(state, action) => newState ──► subscribers (useSelector) re-render
                 ▲                                    (pure, immutable)
          middleware (thunks, logging, API calls) sit between dispatch and the reducer
```
- **Store**: one object tree holding app state.
- **Action**: a plain object `{ type: "cart/added", payload: item }` describing *what happened*.
- **Reducer**: a **pure function** `(state, action) => newState` — no side effects, never mutates (Redux Toolkit lets you "mutate" thanks to Immer, which produces an immutable copy).
- **Dispatch**: send an action. **Selector**: read a slice (`useSelector(state => state.cart.items)`).
- **Middleware**: intercepts actions for async work (**thunks**: `createAsyncThunk`), logging, analytics. (Redux-Saga/Observable for complex flows.)
- **Redux Toolkit (RTK)** is the official, recommended way: `configureStore`, **`createSlice`** (actions + reducer in one), `createAsyncThunk`, **RTK Query**.

**`createSlice` (asked "what is createSlice")** — generates action creators and the reducer for one feature from an object of case reducers.

```jsx
// no-run  (npm i @reduxjs/toolkit react-redux)
import { useEffect } from "react";
import { configureStore, createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { Provider, useDispatch, useSelector } from "react-redux";

export const fetchProducts = createAsyncThunk("products/fetch", async () => {
  const res = await fetch("https://fakestoreapi.com/products?limit=5");
  return res.json();
});

const cartSlice = createSlice({
  name: "cart",
  initialState: { items: [], products: [], status: "idle" },
  reducers: {
    added(state, action) { state.items.push(action.payload); },                       // Immer: safe "mutation"
    removed(state, action) { state.items = state.items.filter(i => i.id !== action.payload); },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchProducts.pending, state => { state.status = "loading"; })
      .addCase(fetchProducts.fulfilled, (state, action) => { state.status = "done"; state.products = action.payload; })
      .addCase(fetchProducts.rejected, state => { state.status = "failed"; });
  },
});
export const { added, removed } = cartSlice.actions;

const store = configureStore({ reducer: { cart: cartSlice.reducer } });

function Cart() {
  const items = useSelector(s => s.cart.items);
  const { products, status } = useSelector(s => s.cart);
  const dispatch = useDispatch();
  useEffect(() => { dispatch(fetchProducts()); }, [dispatch]);
  if (status === "loading") return <p>Loading...</p>;
  return (
    <>
      <p>{items.length} in cart</p>
      <ul>{products.map(p => <li key={p.id}>{p.title} <button onClick={() => dispatch(added(p))}>Add</button></li>)}</ul>
    </>
  );
}

export default function App() {
  return <Provider store={store}><Cart /></Provider>;
}
```

**Redux vs useReducer:** same reducer idea; `useReducer` is local to a component tree (share via Context), Redux is a global store with
middleware, devtools and fine-grained subscriptions.
**Redux vs Context:** Context is a **dependency-injection** mechanism, not a state manager — every consumer re-renders on any value change; Redux
lets components subscribe to slices. Use Context for rarely changing values (theme, auth user), Redux for complex/high-frequency shared state.
**RTK (asked "Do you know RTK?")** — Redux Toolkit; **RTK Query** adds API caching (`createApi`, auto-generated `useGetProductsQuery` hooks).

---

## 3. Zustand (minimal alternative)

**Difficulty:** Medium · **Asked:** 0 times in the question bank

```jsx
// no-run  (npm i zustand)
import { create } from "zustand";
const useCart = create(set => ({
  items: [],
  add: item => set(s => ({ items: [...s.items, item] })),
  clear: () => set({ items: [] }),
}));
function CartBadge() { const count = useCart(s => s.items.length); return <span>{count}</span>; }
```

---

## 4. Server state with React Query (TanStack Query)

**Difficulty:** Medium · **Asked:** 0 times in the question bank

```jsx
// no-run  (npm i @tanstack/react-query)
const { data, isLoading, error } = useQuery({
  queryKey: ["products", category],
  queryFn: () => api.get(`/products?category=${category}`).then(r => r.data),
  staleTime: 60_000,            // cached for 1 minute, deduplicated across components, refetched in background
});
```
Avoids writing loading/error/caching logic in Redux for API data; Redux/Zustand then only hold true client state.

---

## 5. "Optimise the same HTTP call made from different components"

**Difficulty:** Medium · **Asked:** 1 time in the question bank

The same request fired by several components → **cache/deduplicate**: React Query/RTK Query (same `queryKey` → one request), lift the fetch to a
common parent/store, or a shared promise cache in the API service. (The Angular version of this question is answered with `shareReplay`.)
