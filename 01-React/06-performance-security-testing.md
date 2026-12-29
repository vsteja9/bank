# React Performance, Calling .NET APIs, Authentication, Security, Testing, Build Tools

---

## 1. Performance optimisation techniques (asked: "slow React app — how to debug and fix?")

**Difficulty:** Medium · **Asked:** 11 times in the question bank

**Measure first:** React DevTools **Profiler** (which components render, how long, why), Chrome DevTools Performance/Lighthouse (LCP, INP, CLS,
bundle size), Network tab (payload sizes, waterfalls), `why-did-you-render`.

**Fixes:**
1. **Avoid unnecessary re-renders**: keep state as local as possible, split components, `React.memo`, `useCallback`/`useMemo` for props
   passed to memoised children, stable `key`s, avoid creating objects/functions inline for memoised children, split Contexts.
2. **Large lists** (10,000 records): **virtualisation/windowing** (`react-window`, `react-virtuoso`, TanStack Virtual) renders only visible rows;
   **server-side pagination** or infinite scroll; never put 10k rows in the DOM.
3. **Code splitting / lazy loading**: `React.lazy(() => import("./AdminPage"))` + `<Suspense fallback={<Spinner/>}>`, route-based splitting.
4. **Bundle size**: tree-shaking, import only what you need (`lodash-es`/per-function imports), analyse with `vite-bundle-visualizer`/`webpack-bundle-analyzer`, remove moment.js-style heavy libs.
5. **Expensive work**: `useMemo`, Web Workers for CPU-heavy tasks, `useTransition`/`useDeferredValue` to keep typing responsive.
6. **Network**: debounce search inputs, cache with React Query, compress responses (gzip/Brotli), HTTP caching/CDN for assets, prefetch.
7. **Images**: lazy-load (`loading="lazy"`), responsive sizes, modern formats (WebP/AVIF).
8. **SPA getting slower over time** → memory leaks: un-cleaned listeners/timers/subscriptions in effects, growing global caches; check with the DevTools Memory tab (heap snapshots).

**End-to-end performance (SQL → API → front end), asked as one question:** DB indexes/query tuning → API async + caching + pagination +
compression → front-end lazy loading, virtualisation, memoisation, CDN. Measure each layer (App Insights for API/SQL, Lighthouse for UI).

---

## 2. Calling a .NET Core Web API from React

**Difficulty:** Medium · **Asked:** 13 times in the question bank

```jsx
// no-run  (npm i axios)
// src/api/client.js
import axios from "axios";

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });   // per-environment URL from .env

api.interceptors.request.use(config => {                       // add the token to EVERY request
  const token = getAccessToken();                              // from memory/auth library (MSAL, Auth0...)
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => res,
  async error => {
    if (error.response?.status === 401) {                      // expired token -> refresh once, else go to login
      const refreshed = await tryRefreshToken();
      if (refreshed) return api(error.config);
      window.location.assign("/login");
    }
    return Promise.reject(error);
  });

// usage in a component / hook
const { data } = await api.get("/api/products", { params: { category: "jewelery", page: 1 } });
```
**fetch vs axios:** `fetch` is built in (no dependency) but doesn't throw on HTTP errors and has no interceptors; axios has interceptors,
automatic JSON, timeouts, cancellation, better errors. **Coordinating with the back-end team on API integration** (asked): agree on the OpenAPI
contract (generate a TypeScript client), error format (ProblemDetails), auth flow, CORS origins, pagination conventions, versioning, mock servers until the API is ready.

**"How does API work in React?"** React itself has no HTTP layer — you call `fetch`/axios inside effects, event handlers, React Query, or
framework loaders (Next.js/React Router), store the result in state and render it.

**Different types of authentication between UI and API:** OAuth2/OIDC with an identity provider (Entra ID via **MSAL React**, Auth0, Okta) using
**Authorization Code + PKCE** → JWT access token in the `Authorization` header; or cookie-based auth with a **BFF**; API keys are not suitable
for browser apps (they'd be exposed).

---

## 3. CORS from the front-end's point of view

**Difficulty:** Easy · **Asked:** 14 times in the question bank

The browser blocks the React app (`https://app.contoso.com`) from reading responses of the API (`https://api.contoso.com`) unless the API returns
`Access-Control-Allow-Origin`. Fix on the **server** (ASP.NET Core `AddCors` with the SPA's origin — see
[../02-DotNet/09-security-authentication.md](../02-DotNet/09-security-authentication.md)); in local development use the Vite dev-server proxy.
You can't fix CORS from React code. Typical console error: *"blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present"*.

---

## 4. Front-end security

**Difficulty:** Medium · **Asked:** 8 times in the question bank

- **XSS**: React escapes values in JSX by default; avoid `dangerouslySetInnerHTML` (sanitise with DOMPurify if you must), validate URLs (`javascript:`),
  set a **Content-Security-Policy**.
- **Token storage**: prefer HttpOnly secure cookies via a BFF or in-memory tokens; avoid long-lived tokens in localStorage.
- **CSRF**: relevant when using cookies — SameSite cookies + anti-forgery tokens.
- **Never put secrets in front-end code/env** (`VITE_*` variables are public in the bundle).
- **Authorisation**: hide UI by role for UX, but the **API must enforce** permissions.
- Dependency scanning (`npm audit`, Dependabot), HTTPS only, avoid exposing stack traces/PII.

---

## 5. Testing React apps

**Difficulty:** Medium · **Asked:** 6 times in the question bank

- **Jest** or **Vitest** (test runner, assertions, mocks) + **React Testing Library** (render components and interact like a user — query by role/label text, not implementation details).
- **MSW (Mock Service Worker)** to mock API calls at the network level.
- **E2E**: Playwright / Cypress.

```jsx
// no-run  (Vitest/Jest + @testing-library/react + @testing-library/user-event)
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Counter from "./Counter";

test("increments and decrements", async () => {
  render(<Counter />);
  await userEvent.click(screen.getByRole("button", { name: "+" }));
  await userEvent.click(screen.getByRole("button", { name: "+" }));
  await userEvent.click(screen.getByRole("button", { name: "-" }));
  expect(screen.getByText("1")).toBeInTheDocument();
});
```
*"Data binding issue in the UI — how to debug?"* React DevTools (inspect props/state), console/`debugger`, check that state is updated immutably,
check the network response shape, check effect dependencies.

---

## 6. Build tools: Webpack, Babel, Vite, bundling, minification

**Difficulty:** Easy · **Asked:** 1 time in the question bank

- **Bundling**: combining many modules into a few files the browser can load efficiently (with code splitting into chunks).
- **Minification**: removing whitespace/comments and shortening names to shrink files; **tree-shaking** removes unused exports.
- **Babel**: transpiles modern JS/JSX/TS into JS that target browsers understand.
- **Webpack**: configurable bundler (loaders, plugins, dev server) — used by Create React App (now deprecated).
- **Vite**: modern dev server using native ES modules (instant start, fast HMR) and Rollup/Rolldown-based production builds — the default for new React SPAs.
- **Next.js**: React framework with routing, SSR/SSG, server components, API routes.

---

## 7. Micro-frontends, Module Federation, BFF

**Difficulty:** Hard · **Asked:** 3 times in the question bank

- **Micro-frontends (MFE)**: split a large front end into independently developed/deployed apps owned by different teams (shell + remotes),
  composed at runtime. Integration: **Module Federation** (Webpack 5 / Vite plugin — load components/modules from another deployed bundle at runtime and share
  dependencies like React), iframes, Web Components, server-side composition. Costs: complexity, consistent UX, shared dependency versions.
- **BFF (Backend for Frontend)**: a backend tailored to one front end — aggregates multiple APIs, shapes payloads for the UI, and can keep tokens server-side
  (cookie session to the browser) for better security.

---

## 8. Web Workers vs Service Workers (asked with a link in the sheet)

**Difficulty:** Medium · **Asked:** 2 times in the question bank

| | Web Worker | Service Worker |
|---|---|---|
| Purpose | Run CPU-heavy JS off the main thread | Network proxy: offline cache, push notifications, background sync (PWA) |
| Lifetime | While the page that created it is open | Independent of pages, event-driven, installed per origin |
| DOM access | No | No |
| Communication | `postMessage` | Intercepts `fetch` events; `postMessage` with clients |

---

## 9. Displaying large data / import spreadsheets / long requests (front-end side)

**Difficulty:** Medium · **Asked:** 6 times in the question bank

- **Large records**: server pagination + virtualised table (AG Grid server-side row model, TanStack Table + virtualisation), filtering/sorting on the server.
- **Import a spreadsheet/CSV (asked as high-level design):** upload component with drag-drop and client-side validation (type/size), parse a preview
  (SheetJS/PapaParse) to show errors early, upload the file (direct-to-Blob with a SAS URL for big files), backend processes asynchronously (queue +
  function), UI polls a job status endpoint or listens via SignalR, then shows a summary/error report download.
- **Long-running API with progress**: 202 + status URL polling, or SignalR/Server-Sent Events push; show a progress bar; allow cancel (`AbortController`).
- **Download button that blocks the UI during download** (asked): do the download asynchronously (fetch → Blob → object URL, or a direct link
  with `Content-Disposition`), show progress, keep the UI interactive (no synchronous loops on the main thread), use a Web Worker for heavy client-side processing.
