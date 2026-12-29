# JavaScript Fundamentals (for React interviews)

Every `javascript` block runs as-is in the browser console, Node.js, or an online JS playground (jsfiddle, playcode, programiz).

---

## 1. `var` vs `let` vs `const`, hoisting

**Difficulty:** Easy · **Asked:** 7 times in the question bank

| | `var` | `let` | `const` |
|---|---|---|---|
| Scope | **Function** | **Block** `{}` | Block |
| Hoisted | Yes, initialised to `undefined` | Yes, but in the **Temporal Dead Zone** until the declaration (ReferenceError) | Same as let |
| Re-declare in same scope | Allowed | Error | Error |
| Re-assign | Yes | Yes | **No** (but object/array contents can still change) |
| Global object property | Yes (`window.x`) | No | No |

**Hoisting** = declarations are processed before code runs: `var` and function declarations are moved to the top of their scope (functions
fully, `var` as `undefined`); `let/const/class` are hoisted but not initialised (TDZ).

```javascript
console.log(a);          // undefined  (var hoisted)
var a = 1;
try { console.log(b); } catch (e) { console.log(e.name); }   // ReferenceError (TDZ)
let b = 2;
console.log(sayHi());    // hi  (function declarations are fully hoisted)
function sayHi() { return "hi"; }

const user = { name: "Ann" };
user.name = "Bob";        // allowed: the binding is constant, not the object
console.log(user.name);  // Bob

for (var i = 0; i < 3; i++) setTimeout(() => console.log("var", i));   // var 3, var 3, var 3 (one shared i)
for (let j = 0; j < 3; j++) setTimeout(() => console.log("let", j));   // let 0, let 1, let 2 (new j per iteration)
```
TypeScript: same semantics — `var vs let in TypeScript` is the same answer (TS adds compile-time errors for using `let` before declaration).

---

## 2. `==` vs `===`

**Difficulty:** Easy · **Asked:** 7 times in the question bank

- `===` **strict equality**: no type conversion — types and values must match. **Use it by default.**
- `==` **loose equality**: converts types first (type coercion) → surprising results.
- Use `==` only for the idiom `x == null` (true for both `null` and `undefined`).

```javascript
console.log(0 == "0", 0 === "0");          // true false
console.log(null == undefined, null === undefined);   // true false
console.log("" == 0, [] == false);         // true true   (coercion surprises)
console.log(NaN === NaN, Number.isNaN(NaN)); // false true
```

---

## 3. Closures

**Difficulty:** Medium · **Asked:** 7 times in the question bank

A **closure** is a function that **remembers the variables of the scope where it was created**, even after that scope has finished.
Uses: data privacy (module pattern), factories, memoisation, event handlers, React hooks (stale closure bugs!).

```javascript
function outer() {
  let count = 0;
  return function inner() {
    count++;
    console.log(count);
  };
}
const fn = outer();
fn(); // 1
fn(); // 2
fn(); // 3   -> count lives on inside the closure

function makeCounter() {          // private state
  let value = 0;
  return { increment: () => ++value, get: () => value };
}
const c = makeCounter();
c.increment(); c.increment();
console.log(c.get(), c.value);    // 2 undefined (value is not reachable from outside)
```

---

## 4. `this`, arrow functions vs normal functions, call/apply/bind

**Difficulty:** Medium · **Asked:** 4 times in the question bank

- **Normal function**: `this` depends on **how it is called** (object before the dot, `new`, `call/apply/bind`; `undefined` in strict mode for a plain call).
- **Arrow function**: has **no own `this`** — it uses `this` from the surrounding (lexical) scope; also no `arguments`, can't be used with `new`.
- `call(thisArg, a, b)`, `apply(thisArg, [a, b])` invoke immediately; `bind(thisArg)` returns a new function with `this` fixed.

```javascript
const Person = {
  name: "",
  age: "",
  setName: (name) => { this.name = name; },        // arrow: `this` is NOT Person
  setAge: function (age) { this.age = age; }        // normal: `this` is Person
};
Person.setName("Rahul");
Person.setAge(23);
console.log(Person.name);   // ""   (empty string - the arrow function did not set it)
console.log(Person.age);    // 23

const user = {
  name: "Alice",
  sayHi: function () { console.log(this.name); }
};
user.sayHi();                          // Alice
const greet = user.sayHi;
try { greet(); } catch (e) { console.log("TypeError"); }   // detached call: sloppy mode -> this = global object (prints undefined in Node, window.name in a browser); strict mode/ES modules -> this = undefined -> TypeError
const bound = user.sayHi.bind(user);
bound();                               // Alice

function intro(greeting, punct) { return `${greeting}, I am ${this.name}${punct}`; }
console.log(intro.call({ name: "Bob" }, "Hi", "!"));      // Hi, I am Bob!
console.log(intro.apply({ name: "Cy" }, ["Hello", "."])); // Hello, I am Cy.
```
**Interview version note:** `const name = "bob"` at the top level and `greet()` detached: in a browser **non-module** script with sloppy
mode `this` is `window` and `window.name` is the window's name (often `""`) — `const` does **not** create a `window.name` property; in
strict mode/modules it throws. So the answer is "Alice, then `""`/error depending on mode", and the fix is `bind` or an arrow wrapper.

---

## 5. Event loop, call stack, microtasks vs macrotasks

**Difficulty:** Hard · **Asked:** 5 times in the question bank

JavaScript is **single-threaded**: one call stack. Async work (timers, network, DOM events) is handled by the environment (browser/Node), and
callbacks are queued. The **event loop**: when the call stack is empty → run **all microtasks** (Promise `.then`, `queueMicrotask`, `await`
continuations) → then **one macrotask** (setTimeout, setInterval, I/O, UI events) → repeat (rendering happens between macrotasks).
*"How is concurrency handled in JS?"* — exactly this: non-blocking async I/O on one thread; real parallelism needs **Web Workers**.

```javascript
console.log("Hello");
setTimeout(() => { console.log("World"); }, 0);           // macrotask
Promise.resolve("Bye").then(data => console.log(data));   // microtask
console.log("Sync end");
// Hello
// Sync end
// Bye     <- microtasks run before timers, even setTimeout(0)
// World
```

---

## 6. Promises, async/await

**Difficulty:** Medium · **Asked:** 29 times in the question bank

A **Promise** represents a future value: states **pending → fulfilled | rejected** (settled once). It resolves with **one** value
(*"how many values can a promise resolve?"* → one; wrap several in an array/object). Methods: `then/catch/finally`, `Promise.all` (all succeed or
first rejection), `Promise.allSettled` (all results), `Promise.race` (first settled), `Promise.any` (first fulfilled).
**Observables vs Promises** (RxJS): Promise = one value, eager, not cancellable; Observable = 0..n values over time, lazy (runs on subscribe),
cancellable (unsubscribe), operators (map, debounceTime, switchMap).

```javascript
const test1 = value => value * 1;
const test2 = value => value * 2;
const value = 1;

test(value)
  .then(data => data + 5)
  .then(data => console.log(data * 4))
  .catch(err => console.log(err));

function test(value) {
  return new Promise((resolve, reject) => {
    const a = test1(value);
    const b = test2(value);
    const c = a + b;
    if (c === 3) resolve(c); else reject("Not applicable");
    console.log(a);              // the executor keeps running after resolve()
    console.log(b);
  });
}
// 1
// 2
// 32    -> (3 + 5) * 4, printed later because .then callbacks are microtasks
```

```javascript
async function getUser(id) {
  const res = await fetch(`https://jsonplaceholder.typicode.com/users/${id}`);   // await pauses this function only
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
async function main() {
  try {
    const [u1, u2] = await Promise.all([getUser(1), getUser(2)]);   // parallel
    console.log(u1.name, "|", u2.name);
  } catch (err) {
    console.log("Failed:", err.message);
  }
}
main();
// Cancel a fetch: const ctrl = new AbortController(); fetch(url, { signal: ctrl.signal }); ctrl.abort();
```

---

## 7. Primitive vs reference values, spread, destructuring

**Difficulty:** Easy · **Asked:** 3 times in the question bank

```javascript
let a = 1;
let b = a;          // copy of the value
a = 5;
const obj1 = { greeting: "hello" };
const obj2 = obj1;  // copy of the reference
obj1["greeting"] = "Bye";
console.log(a);     // 5
console.log(b);     // 1
console.log(obj1);  // { greeting: 'Bye' }
console.log(obj2);  // { greeting: 'Bye' }  - same object

const copy = { ...obj1, extra: true };               // spread: SHALLOW copy
const nested = { user: { name: "Ann" } };
const shallow = { ...nested };
shallow.user.name = "Changed";
console.log(nested.user.name);                       // Changed (inner object shared)
const deep = structuredClone(nested);                // deep copy (modern browsers / Node 17+)
deep.user.name = "Deep";
console.log(nested.user.name, copy.extra);           // Changed true

const { name, age = 30 } = { name: "Ann" };          // object destructuring with default
const [first, , third, ...rest] = [1, 2, 3, 4, 5];  // array destructuring + rest
console.log(name, age, first, third, rest);          // Ann 30 1 3 [ 4, 5 ]
```
Immutability matters in React: state updates must create **new** objects/arrays (`[...items, newItem]`, `{ ...user, name }`) so React detects the change.

---

## 8. Arrays: map, filter, find, reduce, higher-order functions

**Difficulty:** Easy · **Asked:** 10 times in the question bank

A **higher-order function** takes and/or returns a function (`map`, `filter`, `reduce`, `setTimeout`, `debounce`).

```javascript
const emp = [{ name: "abc", id: 1 }, { name: "abd", id: 2 }, { name: "xyz", id: 3 }];

console.log(emp.map(e => e.name));                   // [ 'abc', 'abd', 'xyz' ]  -> transform every item (same length)
console.log(emp.filter(e => e.name.startsWith("a")).map(e => e.name));   // [ 'abc', 'abd' ] -> "names starting with a"
console.log(emp.find(e => e.id === 2));              // { name: 'abd', id: 2 } -> FIRST match or undefined
console.log(emp.findIndex(e => e.id === 3));         // 2
console.log(emp.some(e => e.id > 2), emp.every(e => e.id > 0));   // true true
console.log([1, 2, 3, 4].reduce((sum, n) => sum + n, 0));          // 10 -> fold to one value

const byFirstLetter = emp.reduce((acc, e) => {       // group with reduce
  (acc[e.name[0]] ??= []).push(e.name);
  return acc;
}, {});
console.log(byFirstLetter);                          // { a: [ 'abc', 'abd' ], x: [ 'xyz' ] }
```
**`map` vs `find`:** `map` returns a **new array** of the same length (transformation); `find` returns the **first element** that matches (or `undefined`).
**`map` vs `forEach`:** `map` returns a new array; `forEach` returns `undefined` (side effects only).

---

## 9. Prototype and prototypal inheritance

**Difficulty:** Medium · **Asked:** 1 time in the question bank

Every object has an internal link `[[Prototype]]` (`__proto__`) to another object; property lookup walks up this **prototype chain**.
`class` syntax is sugar over prototypes.

```javascript
function Animal(name) { this.name = name; }
Animal.prototype.speak = function () { return `${this.name} makes a sound`; };   // shared by all instances
const dog = new Animal("Rex");
console.log(dog.speak());                                    // Rex makes a sound
console.log(Object.getPrototypeOf(dog) === Animal.prototype); // true

class Cat extends Animal { speak() { return `${this.name} meows`; } }
console.log(new Cat("Tom").speak());                         // Tom meows
```

---

## 10. Debounce and throttle

**Difficulty:** Medium · **Asked:** 3 times in the question bank

- **Debounce**: run the function only after the calls **stop** for N ms (search-as-you-type, resize end). *"Call the server only when the user stops typing for 100 ms"*.
- **Throttle**: run at most **once every N ms** (scroll, mousemove, button spam). From a security/performance angle throttling also protects APIs.

```javascript
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);                         // cancel the previous pending call
    timer = setTimeout(() => fn(...args), delay);
  };
}
function throttle(fn, interval) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= interval) { last = now; fn(...args); }
  };
}

const search = debounce(term => console.log("searching:", term), 100);
search("r"); search("re"); search("rea"); search("react");      // only "searching: react" after 100 ms

const log = throttle(n => console.log("throttled call", n), 1000);
for (let i = 1; i <= 5; i++) log(i);                             // only "throttled call 1"
```

---

## 11. DOM, events, bubbling, delegation

**Difficulty:** Medium · **Asked:** 6 times in the question bank

- **DOM** = the browser's tree of objects representing the HTML; JS reads/changes it (`document.querySelector`, `element.textContent`, `classList`).
  React manipulates it for you via the virtual DOM.
- **Event bubbling**: an event fires on the target, then **bubbles up** through its ancestors. **Capturing** is the opposite phase (top → target).
  *"`onclick` on a div and on a button inside it — which runs on button click?"* → **both**: the button's handler first, then the div's (bubbling);
  stop it with `event.stopPropagation()`.
- **Event delegation**: one listener on a parent handles events from many children via `event.target` (fewer listeners, works for dynamic items).
- `preventDefault()` stops the browser's default action (form submit, link navigation).

```javascript
// Browser only - paste in DevTools console on any page
// document.body.innerHTML = '<div id="outer"><button id="btn">Click</button></div>';
// document.getElementById("outer").addEventListener("click", () => console.log("div handler"));
// document.getElementById("btn").addEventListener("click", e => { console.log("button handler"); /* e.stopPropagation(); */ });
// document.getElementById("btn").click();   // button handler, div handler
console.log("see the commented browser example above");
```

---

## 12. Storage: localStorage vs sessionStorage vs cookies

**Difficulty:** Easy · **Asked:** 4 times in the question bank

| | localStorage | sessionStorage | Cookies |
|---|---|---|---|
| Capacity | ~5–10 MB per origin | ~5 MB | ~4 KB per cookie |
| Lifetime | Until cleared | Until the **tab** closes | Expiry date / session |
| Sent to server | No | No | **Yes, with every request** to that domain |
| Accessible from JS | Yes | Yes | Yes unless **HttpOnly** |
| Use | Preferences, non-sensitive cache | Per-tab wizard state | Session/auth (HttpOnly + Secure + SameSite) |

**Don't store JWTs in localStorage** if you can avoid it — any XSS can read it. Prefer HttpOnly cookies (with CSRF protection) or in-memory tokens + refresh via a BFF.
**Can JS read a local file?** Only one the user selects (`<input type="file">` + `FileReader`/`file.text()`), or via the File System Access API with permission — never arbitrary disk paths.

---

## 13. Garbage collection, Web Workers vs Service Workers, `==` misc

**Difficulty:** Medium · **Asked:** 12 times in the question bank

- **GC in JavaScript**: automatic, **mark-and-sweep** from roots (global object, call stack); unreachable objects are freed. Leaks: forgotten timers/listeners, global variables, closures holding large data, detached DOM nodes.
- **Web Worker**: runs JS on a **background thread** for CPU-heavy work (parsing, image processing) without freezing the UI; communicates via `postMessage`; no DOM access.
- **Service Worker**: a proxy between the app and the network running in the background — **offline caching**, push notifications, background sync (PWAs).
- **JavaScript vs C#**: JS is dynamically typed, prototype-based, single-threaded with an event loop, runs in browsers/Node; C# is statically typed,
  class-based, multi-threaded, compiled to IL. JS for UI/front-end (and Node back ends), C# for back-end services, desktop, games.
- **Interpreted vs compiled languages**: compiled (C, C++) → machine code ahead of time; interpreted → executed by an interpreter line by line.
  Modern JS engines (V8) and .NET both **JIT-compile** — the line is blurred.
- **jQuery vs JavaScript** (legacy question): jQuery is a library that simplified DOM selection/AJAX/events across old browsers (`$("input[type='text']")`);
  modern JS (`querySelectorAll`, `fetch`) and frameworks (React) replaced it. AJAX = asynchronous HTTP from the page (`XMLHttpRequest`, `fetch`, `$.ajax`).
- **Accessibility (a11y)**: semantic HTML, `alt` text, labels for inputs, keyboard navigation/focus management, ARIA attributes only when needed, colour contrast.
- **Can we hide `.js`/`.ts` files from the browser network tab?** No — anything the browser executes is downloadable. Minify/obfuscate, keep secrets
  and business rules on the **server**, never ship API keys in front-end code.
