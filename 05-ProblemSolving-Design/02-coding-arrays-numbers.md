# Coding Questions — Arrays, Numbers, Linked Lists, Trees

Every snippet is a complete C# program (top-level statements). Paste into an online compiler and run.

**Complexity cheat sheet to quote:** `List<T>` index O(1), `Contains` O(n); `HashSet`/`Dictionary` lookup O(1) average;
sorting O(n log n); two nested loops O(n²); binary search O(log n).

---

## 1. Binary array — minimum swaps (two different questions!)

**Difficulty:** Medium · **Asked:** 5 times in the question bank

**Version A** *(HackerRank-style)*: "Given an array of 0s and 1s, sort so zeros are at one end and ones at the other.
**Which end does not matter.** Minimum number of swaps. `[0,1,0,1,0]` → 1 (swap index 1 and 4)." Any two elements may be swapped.

**Version B** *(GeeksforGeeks-style)*: "Sort this binary array using minimum swaps. `[0,0,1,0,1,0,1,1]` → 3." Here only
**adjacent** swaps are allowed and zeros go left — that is why the answer is 3 (version A would give 1).

Clarify which one the interviewer means before coding.

```csharp
Console.WriteLine(MinSwapsAnyPair(new[] { 0, 1, 0, 1, 0 }));          // 1
Console.WriteLine(MinAdjacentSwaps(new[] { 0, 0, 1, 0, 1, 0, 1, 1 })); // 3

// A: zeros-left needs (#ones inside the first #zeros slots) swaps; do the same for ones-left; take the min.
static int MinSwapsAnyPair(int[] a)
{
    int zeros = a.Count(x => x == 0), ones = a.Length - zeros;
    int onesInZeroZone = 0, zerosInOneZone = 0;
    for (int i = 0; i < zeros; i++) if (a[i] == 1) onesInZeroZone++;
    for (int i = 0; i < ones; i++) if (a[i] == 0) zerosInOneZone++;
    return Math.Min(onesInZeroZone, zerosInOneZone);
}

// B: every 1 must hop over each 0 on its right, one adjacent swap per hop.
static int MinAdjacentSwaps(int[] a)
{
    int swaps = 0, zerosToRight = 0;
    for (int i = a.Length - 1; i >= 0; i--)
    {
        if (a[i] == 0) zerosToRight++;
        else swaps += zerosToRight;
    }
    return swaps;
}
```
Both O(n) time, O(1) space.

---

## 2. Segregate 0s and 1s / sort 0, 1, 2

**Difficulty:** Medium · **Asked:** 4 times in the question bank

*Asked as: "Arrange all zeros on left and all ones on right", "array contains only 0,1,2 ([2,0,1,1,0,0,2,2]) — how would you
sort it? What is the complexity?"*

```csharp
int[] bits = { 0, 1, 0, 1, 0, 1, 0, 1 };
Segregate(bits);
Console.WriteLine(string.Join(",", bits));   // 0,0,0,0,1,1,1,1

int[] a = { 2, 0, 1, 1, 0, 0, 2, 2 };
DutchFlag(a);
Console.WriteLine(string.Join(",", a));      // 0,0,0,1,1,2,2,2

static void Segregate(int[] a)                // two pointers from both ends
{
    int l = 0, r = a.Length - 1;
    while (l < r)
    {
        if (a[l] == 0) l++;
        else if (a[r] == 1) r--;
        else { (a[l], a[r]) = (a[r], a[l]); l++; r--; }
    }
}

static void DutchFlag(int[] a)                // Dijkstra's Dutch National Flag: one pass
{
    int low = 0, mid = 0, high = a.Length - 1;
    while (mid <= high)
    {
        if (a[mid] == 0) { (a[low], a[mid]) = (a[mid], a[low]); low++; mid++; }
        else if (a[mid] == 1) mid++;
        else { (a[mid], a[high]) = (a[high], a[mid]); high--; }   // don't move mid: new a[mid] is unchecked
    }
}
```
**O(n) time, O(1) space, single pass.** Simpler alternative: count the 0s, 1s, 2s and rewrite the array (two passes).
`Array.Sort` would be O(n log n) — mention why counting/partitioning beats it.

---

## 3. Second largest / second smallest without sorting

**Difficulty:** Easy · **Asked:** 7 times in the question bank

*Asked as: "second highest number without Sort or OrderBy", "second smallest element in an unsorted array, you can't sort it",
"array of 10 random numbers, find max and second max and explain the logic".*

```csharp
int[] a = { 7, 3, 9, 9, 1, 3 };
Console.WriteLine(SecondLargest(a));   // 7   (9 is duplicated; "second" means second DISTINCT value)
Console.WriteLine(SecondSmallest(a));  // 3

var rnd = new Random();
int[] r = Enumerable.Range(0, 10).Select(_ => rnd.Next(1, 100)).ToArray();
Console.WriteLine($"{string.Join(",", r)} -> max {r.Max()}, second {SecondLargest(r)}");

static int? SecondLargest(int[] a)
{
    int? first = null, second = null;
    foreach (int v in a)
    {
        if (first is null || v > first) { second = first; first = v; }   // new max pushes old max down
        else if (v != first && (second is null || v > second)) second = v;
    }
    return second;   // null when all values are equal or the array has < 2 distinct values
}

static int? SecondSmallest(int[] a)
{
    int? first = null, second = null;
    foreach (int v in a)
    {
        if (first is null || v < first) { second = first; first = v; }
        else if (v != first && (second is null || v < second)) second = v;
    }
    return second;
}
```
Single pass, **O(n)**, O(1) space. Using `int.MinValue` as the start value instead of `int?` breaks when the array actually contains `int.MinValue` — nullable avoids that.

---

## 4. Missing number in a sequence

**Difficulty:** Easy · **Asked:** 2 times in the question bank

*Asked as: "find the missing number in the array of continuous elements [1,2,4,5,6]".*

```csharp
Console.WriteLine(Missing(new[] { 1, 2, 4, 5, 6 }));   // 3

static int Missing(int[] a)
{
    int min = a.Min(), max = a.Max();
    long expected = (long)(min + max) * (max - min + 1) / 2;   // arithmetic series sum
    long actual = a.Sum(x => (long)x);                          // long avoids overflow
    return (int)(expected - actual);
}
```
O(n). Alternative without overflow risk: XOR all expected numbers with all actual numbers.
Multiple missing numbers → put values in a `HashSet` and scan the range.

---

## 5. Remove duplicates from an int array

**Difficulty:** Easy · **Asked:** 7 times in the question bank

*Asked as: "C# program to remove duplicate elements in an int array", "create a new array with unique values".*

```csharp
Console.WriteLine(string.Join(",", RemoveDuplicates(new[] { 3, 1, 3, 2, 1 })));   // 3,1,2

static int[] RemoveDuplicates(int[] a)
{
    var seen = new HashSet<int>();
    var result = new List<int>(a.Length);
    foreach (int x in a)
        if (seen.Add(x)) result.Add(x);   // Add returns false if already present
    return result.ToArray();
}
```
O(n). Without any collection: sort, then copy elements that differ from the previous one (O(n log n), loses order).
LINQ: `a.Distinct().ToArray()`.

---

## 6. Rotate an array right by k

**Difficulty:** Medium · **Asked:** 1 time in the question bank

*Asked as: nums = [1,2,3,4,5,6,7], n = 3 → [5,6,7,1,2,3,4].*

```csharp
int[] nums = { 1, 2, 3, 4, 5, 6, 7 };
RotateRight(nums, 3);
Console.WriteLine(string.Join(",", nums));   // 5,6,7,1,2,3,4

static void RotateRight(int[] a, int k)
{
    k %= a.Length;                 // k can be larger than the length
    Array.Reverse(a);              // 7 6 5 4 3 2 1
    Array.Reverse(a, 0, k);        // 5 6 7 | 4 3 2 1
    Array.Reverse(a, k, a.Length - k); // 5 6 7 | 1 2 3 4
}
```
**O(n) time, O(1) extra space.** Simple version: `result[(i + k) % n] = a[i]` with a new array (O(n) space).

---

## 7. Two Sum

**Difficulty:** Easy · **Asked:** 1 time in the question bank

*Asked as: "Given an array of integers and a target sum, return the indices of two numbers that add up to the target".*

```csharp
Console.WriteLine(TwoSum(new[] { 2, 7, 11, 15 }, 9));   // (0, 1)

static (int, int)? TwoSum(int[] a, int target)
{
    var indexOf = new Dictionary<int, int>();          // value -> index seen so far
    for (int i = 0; i < a.Length; i++)
    {
        if (indexOf.TryGetValue(target - a[i], out int j)) return (j, i);
        indexOf.TryAdd(a[i], i);
    }
    return null;
}
```
Brute force O(n²) with two loops → dictionary gives **O(n) time, O(n) space**.

---

## 8. Common elements in 3 lists / custom Intersect

**Difficulty:** Easy · **Asked:** 4 times in the question bank

*Asked as: "You have 3 lists, find common elements", "implement Intersect(IEnumerable<string> first, IEnumerable<string> second)",
"find common numbers from two lists using LINQ".*

```csharp
var a = new List<int> { 1, 3, 5, 7 };
var b = new List<int> { 3, 5, 9 };
var c = new List<int> { 5, 3, 3 };

var common = new HashSet<int>(a);
common.IntersectWith(b);
common.IntersectWith(c);
Console.WriteLine(string.Join(",", common));                       // 3,5
Console.WriteLine(string.Join(",", a.Intersect(b).Intersect(c)));  // 3,5  (LINQ)

Console.WriteLine(string.Join(",", Intersect(new[] { "a", "b", "b", "c" }, new[] { "b", "c", "d" }))); // b,c

static IEnumerable<string> Intersect(IEnumerable<string> first, IEnumerable<string> second)
{
    var lookup = new HashSet<string>(second);
    foreach (var item in first)
        if (lookup.Remove(item))      // Remove => each common item is returned once (distinct, like LINQ)
            yield return item;        // lazy / deferred like LINQ
}
```
O(a + b + c) vs O(a·b·c) with nested loops.

---

## 9. Count sub-arrays with a given sum

**Difficulty:** Hard · **Asked:** 1 time in the question bank

*Asked as: "Give the count of sub-arrays for a given sum. array = [1,2,5,3,4,6,7], sum = 3 → output 1 ([1,2]).
Single element array not to be considered."*

```csharp
Console.WriteLine(CountSubarrays(new[] { 1, 2, 5, 3, 4, 6, 7 }, 3)); // 1  (the single element [3] is excluded)
Console.WriteLine(BruteForce(new[] { 1, 2, 5, 3, 4, 6, 7 }, 3));     // 1

// Brute force first (say this in the interview): O(n^2)
static int BruteForce(int[] a, int target)
{
    int count = 0;
    for (int i = 0; i < a.Length; i++)
    {
        int sum = a[i];
        for (int j = i + 1; j < a.Length; j++)        // j starts at i+1 => length >= 2
        {
            sum += a[j];
            if (sum == target) count++;
        }
    }
    return count;
}

// Optimised: prefix sums + dictionary, O(n), also works with negative numbers.
// sum(j+1..i) = P[i] - P[j]. Length >= 2 means only prefixes up to P[i-2] may be matched.
static int CountSubarrays(int[] a, int target)
{
    var prefix = new long[a.Length + 1];
    for (int i = 0; i < a.Length; i++) prefix[i + 1] = prefix[i] + a[i];

    var seen = new Dictionary<long, int>();
    int count = 0;
    for (int i = 2; i <= a.Length; i++)
    {
        seen[prefix[i - 2]] = seen.GetValueOrDefault(prefix[i - 2]) + 1;
        count += seen.GetValueOrDefault(prefix[i] - target);
    }
    return count;
}
```
If all numbers are positive, a **sliding window** (two pointers) also works in O(n) with O(1) space.

---

## 10. Duplicates sorted descending, LINQ only

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: "Write FindDuplicates: numbers that appear more than once, sorted descending, using LINQ, no explicit loops.
[1,2,2,3,3,3,4,5,5] → [5,3,2]".*

```csharp
Console.WriteLine(string.Join(",", FindDuplicates(new[] { 1, 2, 2, 3, 3, 3, 4, 5, 5 })));   // 5,3,2

static List<int> FindDuplicates(int[] numbers) =>
    numbers.GroupBy(n => n)
           .Where(g => g.Count() > 1)
           .Select(g => g.Key)
           .OrderByDescending(n => n)
           .ToList();
```
Also asked: "how many numbers are repeated and how many times" → `.ToDictionary(g => g.Key, g => g.Count())` after the `Where`.

---

## 11. Kids with candies (LeetCode 1431)

**Difficulty:** Easy · **Asked:** 12 times in the question bank

*Asked as: candies = [2,3,5,1,3], extraCandies = 3 → [true,true,true,false,true]. "Make it production-level code."*

```csharp
Console.WriteLine(string.Join(",", KidsWithCandies(new[] { 2, 3, 5, 1, 3 }, 3)));   // True,True,True,False,True
Console.WriteLine(string.Join(",", KidsWithCandies(new[] { 4, 2, 1, 1, 2 }, 1)));   // True,False,False,False,False

static bool[] KidsWithCandies(int[] candies, int extraCandies)
{
    ArgumentNullException.ThrowIfNull(candies);                 // "production level": validate inputs
    if (candies.Length == 0) return Array.Empty<bool>();
    if (extraCandies < 0) throw new ArgumentOutOfRangeException(nameof(extraCandies));

    int max = candies.Max();                                    // compute once, not per kid -> O(n)
    return candies.Select(c => c + extraCandies >= max).ToArray();
}
```
"Production level" means: input validation, no magic numbers, clear naming, O(n) instead of O(n²), unit tests.

---

## 12. Ship dock planner

**Difficulty:** Hard · **Asked:** 28 times in the question bank

*Asked as: "Each dock contains sections 1..n. Dock is an array of 0 (free) / 1 (occupied). Each ship takes 2 sections and requires
free space before and after it. Return the maximum number of planned ships that can be placed.
dock = [0,0,0,0,0,0,0], ships = 2 → 2; dock = [0,1,1,0,0,0,0], ships = 2 → 1."*

Assumption to state: the dock edge counts as "free space" (both readings give the same answers for the given examples).

```csharp
Console.WriteLine(PlaceShips(new[] { 0, 0, 0, 0, 0, 0, 0 }, 2));   // 2
Console.WriteLine(PlaceShips(new[] { 0, 1, 1, 0, 0, 0, 0 }, 2));   // 1

static int PlaceShips(int[] dock, int planned)
{
    var s = (int[])dock.Clone();               // don't mutate the caller's array
    int n = s.Length, placed = 0;
    bool FreeOrEdge(int i) => i < 0 || i >= n || s[i] == 0;

    for (int i = 0; i + 1 < n && placed < planned; i++)
    {
        if (s[i] == 0 && s[i + 1] == 0 && FreeOrEdge(i - 1) && FreeOrEdge(i + 2))
        {
            s[i] = s[i + 1] = 1;               // dock the ship
            placed++;
            i += 2;                            // skip the gap section after it
        }
    }
    return placed;
}
```
Greedy "place as far left as possible" is optimal for equal-length items — O(n).

---

## 13. Fibonacci (iterative, recursive, memoised)

**Difficulty:** Easy · **Asked:** 7 times in the question bank

*Asked as: "program of fibonacci series", "Fibonacci using recursion", "Fibonacci series logic that we use for story points".*

```csharp
Console.WriteLine(string.Join(",", Series(10)));   // 0,1,1,2,3,5,8,13,21,34
Console.WriteLine(Recursive(10));                  // 55
Console.WriteLine(Memo(50, new()));                // 12586269025

static IEnumerable<long> Series(int count)          // O(n)
{
    long a = 0, b = 1;
    for (int i = 0; i < count; i++) { yield return a; (a, b) = (b, a + b); }
}

static long Recursive(int n) => n < 2 ? n : Recursive(n - 1) + Recursive(n - 2);  // O(2^n) - say it!

static long Memo(int n, Dictionary<int, long> cache)                               // O(n)
{
    if (n < 2) return n;
    if (cache.TryGetValue(n, out long v)) return v;
    return cache[n] = Memo(n - 1, cache) + Memo(n - 2, cache);
}
```
Story points use a Fibonacci-like scale (1, 2, 3, 5, 8, 13) because the growing gaps reflect growing uncertainty in big estimates.

---

## 14. Climbing stairs

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: "It takes n steps to reach the top. Each time you can climb 1 or 2 steps. In how many distinct ways?"*

```csharp
Console.WriteLine(ClimbStairs(5));   // 8

// ways(n) = ways(n-1) + ways(n-2): the last move was either a 1-step or a 2-step.
static long ClimbStairs(int n)
{
    long prev = 1, curr = 1;         // ways(0) = 1, ways(1) = 1
    for (int i = 2; i <= n; i++) (prev, curr) = (curr, prev + curr);
    return curr;
}
```
Dynamic programming, O(n) time, O(1) space. It is Fibonacci shifted by one.

---

## 15. Prime numbers

**Difficulty:** Easy · **Asked:** 1 time in the question bank

```csharp
Console.WriteLine(IsPrime(97));                         // True
Console.WriteLine(string.Join(",", Sieve(30)));         // 2,3,5,7,11,13,17,19,23,29

static bool IsPrime(int n)                              // O(sqrt n)
{
    if (n < 2) return false;
    if (n % 2 == 0) return n == 2;
    for (int d = 3; (long)d * d <= n; d += 2)
        if (n % d == 0) return false;
    return true;
}

static List<int> Sieve(int max)                         // Sieve of Eratosthenes, O(n log log n)
{
    var composite = new bool[max + 1];
    var primes = new List<int>();
    for (int i = 2; i <= max; i++)
    {
        if (composite[i]) continue;
        primes.Add(i);
        for (long j = (long)i * i; j <= max; j += i) composite[j] = true;
    }
    return primes;
}
```
Why stop at √n: if n = a × b and both a, b > √n then a × b > n — so one factor is always ≤ √n.

---

## 16. Sum of digits, digital root, century, swap

**Difficulty:** Easy · **Asked:** 7 times in the question bank

*Asked as: "123 → 6", "Input 358 Output 3+5+8=16", "sum of digits until single digit (expected to use recursion)",
"given a year provide the century", "swap two numbers".*

```csharp
Console.WriteLine(SumDigits(123));                       // 6
Console.WriteLine($"{string.Join('+', "358".ToCharArray())}={SumDigits(358)}");   // 3+5+8=16
Console.WriteLine(DigitalRoot(9875));                    // 2   (9875 -> 29 -> 11 -> 2)
Console.WriteLine(Century(1900) + " " + Century(1901) + " " + Century(2001));   // 19 20 21

int x = 3, y = 7;
(x, y) = (y, x);                                         // modern swap with a tuple
Console.WriteLine($"{x} {y}");                           // 7 3
x ^= y; y ^= x; x ^= y;                                  // classic "without temp variable" trick
Console.WriteLine($"{x} {y}");                           // 3 7

static int SumDigits(int n)
{
    n = Math.Abs(n);
    int sum = 0;
    while (n > 0) { sum += n % 10; n /= 10; }            // % 10 = last digit, / 10 = drop it
    return sum;
}

static int DigitalRoot(int n)
{
    int s = SumDigits(n);
    return s < 10 ? s : DigitalRoot(s);                  // recursion with a clear base case
}

static int Century(int year) => (year + 99) / 100;       // 1-100 -> 1st century, 1901 -> 20th
```
(Math trick for digital root: `1 + (n - 1) % 9` for n > 0.)

---

## 17. Linked list: reverse (iterative + recursive), detect loop, merge sorted

**Difficulty:** Medium · **Asked:** 7 times in the question bank

*Asked as: "Reverse link code recursive function", "Linked List: Detect loop", "Merge 2 sorted lists", "singly-linked list".*

```csharp
var list = Node.From(1, 2, 3, 4);
Console.WriteLine(Node.Print(ReverseRecursive(list)));          // 4 3 2 1
Console.WriteLine(Node.Print(ReverseIterative(Node.From(1, 2, 3)))); // 3 2 1

var cyclic = Node.From(1, 2, 3)!;
cyclic.Next!.Next!.Next = cyclic.Next;                           // 3 -> 2 creates a loop
Console.WriteLine(HasCycle(cyclic));                             // True

Console.WriteLine(Node.Print(Merge(Node.From(1, 3, 5), Node.From(2, 4, 6))));   // 1 2 3 4 5 6

static Node? ReverseIterative(Node? head)          // O(n) time, O(1) space
{
    Node? prev = null;
    while (head != null)
    {
        Node? next = head.Next;   // remember the rest
        head.Next = prev;         // flip the pointer
        prev = head;              // advance prev
        head = next;              // advance head
    }
    return prev;
}

static Node? ReverseRecursive(Node? head)          // O(n) time, O(n) call stack
{
    if (head?.Next == null) return head;           // empty or last node = new head
    Node? newHead = ReverseRecursive(head.Next);
    head.Next.Next = head;                         // the next node points back to me
    head.Next = null;
    return newHead;
}

static bool HasCycle(Node? head)                   // Floyd's tortoise & hare, O(1) space
{
    Node? slow = head, fast = head;
    while (fast?.Next != null)
    {
        slow = slow!.Next;
        fast = fast.Next.Next;
        if (ReferenceEquals(slow, fast)) return true;   // fast caught up => loop
    }
    return false;
}

static Node? Merge(Node? a, Node? b)
{
    var dummy = new Node(0);                       // dummy head avoids special-casing the first node
    var tail = dummy;
    while (a != null && b != null)
    {
        if (a.Value <= b.Value) { tail.Next = a; a = a.Next; }
        else { tail.Next = b; b = b.Next; }
        tail = tail.Next;
    }
    tail.Next = a ?? b;
    return dummy.Next;
}

class Node
{
    public int Value;
    public Node? Next;
    public Node(int value) => Value = value;
    public static Node? From(params int[] v) { Node? h = null; for (int i = v.Length - 1; i >= 0; i--) h = new Node(v[i]) { Next = h }; return h; }
    public static string Print(Node? n) { var s = new List<int>(); for (; n != null; n = n.Next) s.Add(n.Value); return string.Join(" ", s); }
}
```

**"Difference between hashtable and linked list":** linked list = nodes with pointers, O(1) insert/delete at a known node,
O(n) search, no index. Hashtable = array of buckets indexed by hash code, O(1) average lookup by key, no ordering.

---

## 18. Binary tree: left view / traversals

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: "what is a binary tree?", "traverse all left nodes in a binary tree".*

A **binary tree** is a tree where each node has at most two children. A **binary search tree (BST)** additionally keeps
left < node < right, so search is O(log n) when balanced. "All left nodes" is usually the **left view** — the first node of each level.

```csharp
//        4
//      /   \
//     2     6
//    / \     \
//   1   3     7
var root = new T(4, new T(2, new T(1), new T(3)), new T(6, null, new T(7)));
Console.WriteLine(string.Join(",", LeftView(root)));   // 4,2,1
Console.WriteLine(string.Join(",", InOrder(root)));    // 1,2,3,4,6,7  (sorted, because it is a BST)

static List<int> LeftView(T? root)                     // BFS level by level
{
    var result = new List<int>();
    if (root == null) return result;
    var q = new Queue<T>();
    q.Enqueue(root);
    while (q.Count > 0)
    {
        int levelSize = q.Count;
        for (int i = 0; i < levelSize; i++)
        {
            T node = q.Dequeue();
            if (i == 0) result.Add(node.V);            // first node of the level
            if (node.L != null) q.Enqueue(node.L);
            if (node.R != null) q.Enqueue(node.R);
        }
    }
    return result;
}

static List<int> InOrder(T? n)                          // left, root, right (recursive)
{
    var r = new List<int>();
    void Walk(T? x) { if (x == null) return; Walk(x.L); r.Add(x.V); Walk(x.R); }
    Walk(n);
    return r;
}

record T(int V, T? L = null, T? R = null);
```
Pre-order = root, left, right (copy a tree). Post-order = left, right, root (delete a tree). BFS = level order (queue).

---

## 19. Data-structure theory questions

**Difficulty:** Medium · **Asked:** 18 times in the question bank

| Question | Answer |
|---|---|
| Array vs `List<T>` | Array: fixed size, contiguous. `List<T>`: wraps an array and **doubles capacity** when full (amortised O(1) `Add`). |
| `ArrayList` vs `List<T>` | `ArrayList` stores `object` → boxing for value types, no type safety, casts needed. `List<T>` is generic: type-safe, no boxing. Never use `ArrayList` in new code. |
| How does `Dictionary` work / why fast? | Array of buckets. `GetHashCode()` picks the bucket, `Equals()` resolves collisions inside it. Average O(1); worst O(n) if many keys collide. |
| Why is insert slower than lookup in a Dictionary? | Insert may trigger a **resize + rehash** of every entry (amortised O(1) but occasional O(n)). |
| `List` vs `Dictionary` for search/insert/delete | List: search O(n), insert at end O(1), insert/delete in middle O(n). Dictionary: search/insert/delete by key O(1) average, no index/order guarantee. |
| `Stack` / `Queue` | Stack = LIFO (undo, brackets, DFS). Queue = FIFO (BFS, job processing). |
| `PriorityQueue<TElement,TPriority>` (.NET 6+) | Min-heap: `Dequeue` returns the lowest priority value. O(log n) enqueue/dequeue. Use for scheduling, Dijkstra, "top K". |
| `HashSet<T>` | Unique items, O(1) `Contains`/`Add`; supports `UnionWith`, `IntersectWith`. |
| Favourite data structure | Pick `Dictionary`/`HashSet` and explain O(1) lookups turning O(n²) solutions into O(n) — that is what they want to hear. |
| Tic-tac-toe design | `char[3,3]` board (or `int[9]`); after each move check the move's row, column and the 2 diagonals → O(1) win check with row/col/diag counters (+1 for X, −1 for O; win when |count| == 3). |
