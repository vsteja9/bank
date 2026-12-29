# Coding Questions — Strings

Every snippet is a **complete C# program** (top-level statements, .NET 6+). Paste it as-is into an online compiler
(dotnetfiddle.net, Programiz, OneCompiler) and run it. The expected output is in the comments.

**How to answer a coding question in the interview:**
1. Repeat the problem and ask about edge cases (null/empty, case-sensitive?, spaces?, huge input?).
2. Say the brute-force idea, then the better one, with time/space complexity.
3. Write clean code with meaningful names, then dry-run one example out loud.
4. Mention tests you would write (normal case, empty, single char, special characters).

---

## 1. Reverse a string (without `Array.Reverse` / LINQ)

**Difficulty:** Easy · **Asked:** 12 times in the question bank

*Asked as: "Reverse string code", "reverse it in-place (char array) and discuss space complexity".*

```csharp
Console.WriteLine(Reverse("hello")); // olleh

static string Reverse(string input)
{
    char[] chars = input.ToCharArray();
    for (int left = 0, right = chars.Length - 1; left < right; left++, right--)
        (chars[left], chars[right]) = (chars[right], chars[left]);   // tuple swap
    return new string(chars);
}
```
- **Time O(n), space O(n)** for the new array. If the input is already a `char[]`, the swap loop is **O(1) extra space** (in place).
- Strings are immutable in .NET, so a "reversed string" always means a new string.
- Shortcut answers they may accept after you show the loop: `new string(input.Reverse().ToArray())` or `Array.Reverse(chars)`.

---

## 2. Palindrome check

**Difficulty:** Easy · **Asked:** 8 times in the question bank

*Asked as: "palindrome", "C# program to check if a string is a palindrome: radar", "palindrome using extension method".*

```csharp
Console.WriteLine(IsPalindrome("radar"));  // True
Console.WriteLine(IsPalindrome("Madam"));  // True
Console.WriteLine("hello".IsPal());        // False  (extension method version)

static bool IsPalindrome(string s)
{
    for (int l = 0, r = s.Length - 1; l < r; l++, r--)
        if (char.ToLowerInvariant(s[l]) != char.ToLowerInvariant(s[r])) return false;
    return true;
}

static class StringExtensions
{
    public static bool IsPal(this string s)
    {
        for (int l = 0, r = s.Length - 1; l < r; l++, r--)
            if (char.ToLowerInvariant(s[l]) != char.ToLowerInvariant(s[r])) return false;
        return true;
    }
}
```
O(n) time, O(1) space. Ask: ignore case? ignore spaces/punctuation ("A man, a plan...")? If yes, skip non-letters with `char.IsLetterOrDigit`.

---

## 3. Anagram check (+ the unit tests they asked for)

**Difficulty:** Medium · **Asked:** 6 times in the question bank

*Asked as: "Check if 2 strings are anagram and write unit test cases", with these cases from one company:*
`"i am lord voldemort"/"tom marvolo riddle" → YES`, `"debit card"/"bad credit" → YES`, `"dormitory"/"dirt room" → NO`.

The given expected outputs only work if **spaces are ignored** (the first pair has 19 vs 18 characters with spaces).
"dormitory" vs "dirtroom" → NO because "dirt room" has no `y`.

```csharp
Console.WriteLine(AreAnagrams("i am lord voldemort", "tom marvolo riddle")); // True
Console.WriteLine(AreAnagrams("debit card", "bad credit"));                 // True
Console.WriteLine(AreAnagrams("dormitory", "dirt room"));                   // False

static bool AreAnagrams(string a, string b)
{
    var counts = new Dictionary<char, int>();
    foreach (char c in a)
    {
        if (c == ' ') continue;
        char k = char.ToLowerInvariant(c);
        counts[k] = counts.GetValueOrDefault(k) + 1;
    }
    foreach (char c in b)
    {
        if (c == ' ') continue;
        char k = char.ToLowerInvariant(c);
        if (!counts.TryGetValue(k, out int n) || n == 0) return false;
        counts[k] = n - 1;
    }
    return counts.Values.All(v => v == 0);
}
```
- Counting: **O(n) time, O(k) space** (k = distinct chars). Sorting both strings: O(n log n) — simpler to say but slower.
- **Test cases to list** (they asked "what scenarios will you cover?"): both anagrams, not anagrams, different lengths,
  same letters different counts (`"aab"/"abb"`), case difference (`"Listen"/"Silent"`), spaces, empty strings, `null` → `ArgumentNullException`.

```csharp
// xUnit style, if they ask you to write the tests
[Theory]
[InlineData("debit card", "bad credit", true)]
[InlineData("dormitory", "dirt room", false)]
[InlineData("aab", "abb", false)]
[InlineData("", "", true)]
public void AreAnagrams_ReturnsExpected(string a, string b, bool expected)
    => Assert.Equal(expected, Anagram.AreAnagrams(a, b));   // Arrange-Act-Assert in one line
```

---

## 4. Reverse the order of words / reverse each word

**Difficulty:** Easy · **Asked:** 7 times in the question bank

*Asked as: "Welcome to CSharp interview" → "interview CSharp to Welcome"; "john bob ted roy" → "roy ted bob john";
"This is my world" → "sihT si ym dlrow".*

```csharp
Console.WriteLine(ReverseWordOrder("Welcome to CSharp interview")); // interview CSharp to Welcome
Console.WriteLine(ReverseEachWord("This is my world"));            // sihT si ym dlrow

static string ReverseWordOrder(string s)
{
    string[] words = s.Split(' ', StringSplitOptions.RemoveEmptyEntries);
    Array.Reverse(words);
    return string.Join(' ', words);
}

static string ReverseEachWord(string s)
{
    var sb = new System.Text.StringBuilder(s.Length);
    int start = 0;
    for (int i = 0; i <= s.Length; i++)
    {
        if (i == s.Length || s[i] == ' ')
        {
            for (int j = i - 1; j >= start; j--) sb.Append(s[j]);   // copy the word backwards
            if (i < s.Length) sb.Append(' ');
            start = i + 1;
        }
    }
    return sb.ToString();
}
```
Both O(n). Use `StringBuilder` when concatenating in a loop (string `+=` in a loop is O(n²) because each `+` creates a new string).

---

## 5. Character count / duplicate characters

**Difficulty:** Easy · **Asked:** 15 times in the question bank

*Asked as: "print each char count", "Reversible → r, count 2; e, count 3", "letters count of your name",
"number of chars and its count where count > 1", `"abbcdeeefg".GetCount()` returning a dictionary.*

```csharp
foreach (var (ch, count) in CharCounts("Reversible").Where(kv => kv.Value > 1))
    Console.WriteLine($"{ch}, count {count}");     // r, count 2   e, count 3

foreach (var kv in "abbcdeeefg".GetCount())
    Console.Write($"[{kv.Key}, {kv.Value}] ");     // [a, 1] [b, 2] [c, 1] [d, 1] [e, 3] [f, 1] [g, 1]

static List<KeyValuePair<char, int>> CharCounts(string s)
{
    var order = new List<char>();               // keeps first-seen order
    var counts = new Dictionary<char, int>();
    foreach (char raw in s)
    {
        char c = char.ToLowerInvariant(raw);
        if (!counts.ContainsKey(c)) { counts[c] = 0; order.Add(c); }
        counts[c]++;
    }
    return order.Select(c => new KeyValuePair<char, int>(c, counts[c])).ToList();
}

static class Ext
{
    public static Dictionary<char, int> GetCount(this string s)
    {
        var d = new Dictionary<char, int>();
        foreach (char c in s) d[c] = d.GetValueOrDefault(c) + 1;
        return d;
    }
}
```
LINQ one-liner (say it after the loop version):
`s.GroupBy(c => c).Where(g => g.Count() > 1).Select(g => $"{g.Key}:{g.Count()}")`.

**Follow-up — "consider characters are not case-sensitive, how does it change?"** Normalise with `char.ToLowerInvariant`
(or use a dictionary with a case-insensitive comparer for strings).

---

## 6. String compression (run-length encoding)

**Difficulty:** Medium · **Asked:** 8 times in the question bank

*Asked as: "aaabbcaadddd → a3b2c1a2d4" (time-boxed, 7 minutes), "AAABBBCCCAAADDDCCBB → A3B3C3A3D3C2B2".*

Note the output counts **consecutive runs**, not totals (the `a` appears twice: `a3` … `a2`).

```csharp
Console.WriteLine(Compress("aaabbcaadddd"));         // a3b2c1a2d4
Console.WriteLine(Compress("AAABBBCCCAAADDDCCBB"));  // A3B3C3A3D3C2B2

static string Compress(string s)
{
    var sb = new System.Text.StringBuilder();
    for (int i = 0; i < s.Length;)
    {
        char current = s[i];
        int run = 0;
        while (i < s.Length && s[i] == current) { run++; i++; }
        sb.Append(current).Append(run);
    }
    return sb.ToString();
}
```
O(n) time — each character is visited once even though there are two loops.

---

## 7. Remove duplicate characters without built-in functions

**Difficulty:** Easy · **Asked:** 2 times in the question bank

*Asked as: "GOOGLE → GOLE remove duplicate characters without using any built in functions", "remove duplicate chars in a string".*

```csharp
Console.WriteLine(RemoveDuplicates("GOOGLE")); // GOLE

static string RemoveDuplicates(string s)
{
    bool[] seen = new bool[char.MaxValue + 1];   // lookup table instead of HashSet/Distinct
    char[] result = new char[s.Length];
    int length = 0;
    foreach (char c in s)
    {
        if (seen[c]) continue;
        seen[c] = true;
        result[length++] = c;
    }
    return new string(result, 0, length);
}
```
O(n) time; the 65,536-entry table is constant space. With built-ins: `new string(s.Distinct().ToArray())` (Distinct keeps first occurrence order).

---

## 8. Longest common prefix

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: {"geeksforgeeks","geeks","geek","geezer"} → "gee"; {"apple","ape","april"} → "ap".*

```csharp
Console.WriteLine(LongestCommonPrefix(new[] { "geeksforgeeks", "geeks", "geek", "geezer" })); // gee
Console.WriteLine(LongestCommonPrefix(new[] { "apple", "ape", "april" }));                    // ap

static string LongestCommonPrefix(string[] words)
{
    if (words.Length == 0) return "";
    string first = words[0];
    for (int i = 0; i < first.Length; i++)              // column by column
        foreach (string w in words)
            if (i >= w.Length || w[i] != first[i]) return first[..i];
    return first;
}
```
O(S) where S = total characters. Alternative: sort the array and compare only the first and last string.

---

## 9. All substrings

**Difficulty:** Medium · **Asked:** 3 times in the question bank

*Asked as: "abcd → a ab abc abcd b bc bcd c cd d".*

```csharp
Console.WriteLine(string.Join(" ", AllSubstrings("abcd"))); // a ab abc abcd b bc bcd c cd d

static List<string> AllSubstrings(string s)
{
    var result = new List<string>();
    for (int start = 0; start < s.Length; start++)
        for (int len = 1; start + len <= s.Length; len++)
            result.Add(s.Substring(start, len));
    return result;
}
```
There are n(n+1)/2 substrings, so the output itself is O(n²) items (O(n³) characters).

---

## 10. Permutations / "can it be rearranged into a palindrome"

**Difficulty:** Hard · **Asked:** 6 times in the question bank

*Asked as: "from an input string find all possible permutations of length 4", "determine whether the string can be
rearranged to form a palindrome", "find if a string would yield a palindrome".*

```csharp
Console.WriteLine(string.Join(",", Permutations("abc", 2))); // ab,ac,ba,bc,ca,cb
Console.WriteLine(CanFormPalindrome("carrace"));             // True  ("racecar")
Console.WriteLine(CanFormPalindrome("abc"));                 // False

static SortedSet<string> Permutations(string s, int length)
{
    var results = new SortedSet<string>();          // set: duplicate letters give duplicate strings
    var used = new bool[s.Length];
    var current = new System.Text.StringBuilder();

    void Backtrack()
    {
        if (current.Length == length) { results.Add(current.ToString()); return; }
        for (int i = 0; i < s.Length; i++)
        {
            if (used[i]) continue;
            used[i] = true; current.Append(s[i]);   // choose
            Backtrack();                            // explore
            used[i] = false; current.Length--;      // un-choose
        }
    }
    Backtrack();
    return results;
}

// A palindrome can be formed when at most ONE character has an odd count.
static bool CanFormPalindrome(string s)
{
    var odd = new HashSet<char>();
    foreach (char c in s)
        if (!odd.Add(c)) odd.Remove(c);   // toggles membership
    return odd.Count <= 1;
}
```
Permutations: O(n!/(n−k)!) results — explain it is exponential by nature. Palindrome check: O(n).

---

## 11. Decode "2(ab)3(de)5(f)"

**Difficulty:** Hard · **Asked:** 2 times in the question bank

*Asked as: "2(ab)3(de)5(f) → ababdededefffff", "2($0)1(***)5(@) → $0$0***@@@@@".*

```csharp
Console.WriteLine(Expand("2(ab)3(de)5(f)"));    // ababdededefffff
Console.WriteLine(Expand("2($0)1(***)5(@)"));   // $0$0***@@@@@

static string Expand(string pattern)
{
    var sb = new System.Text.StringBuilder();
    int i = 0;
    while (i < pattern.Length)
    {
        int count = 0;
        while (char.IsDigit(pattern[i])) count = count * 10 + (pattern[i++] - '0'); // supports "10(x)"
        int close = pattern.IndexOf(')', i);       // pattern[i] is '('
        string chunk = pattern.Substring(i + 1, close - i - 1);
        for (int k = 0; k < count; k++) sb.Append(chunk);
        i = close + 1;
    }
    return sb.ToString();
}
```
If they add **nesting** (`3(a2(b))`), switch to a stack of (count, builder) pairs — LeetCode 394 "Decode String".

---

## 12. Increment every character

**Difficulty:** Easy · **Asked:** 2 times in the question bank

*Asked as: `"absd123456"` → increase every char by 1 so "a" becomes "b", "1" becomes "2".*

> The example output in the sheet (`"bsde234567"`) is a typo: applying the rule gives **`"bcte234567"`**
> (a→b, b→c, s→t, d→e). Point this out politely — interviewers like candidates who verify examples.
> Also ask what happens to `z` and `9`; this solution wraps them to `a` and `0`.

```csharp
Console.WriteLine(Increment("absd123456")); // bcte234567
Console.WriteLine(Increment("zZ9"));        // aA0

static string Increment(string s)
{
    char[] c = s.ToCharArray();
    for (int i = 0; i < c.Length; i++)
        c[i] = c[i] switch
        {
            'z' => 'a', 'Z' => 'A', '9' => '0',
            >= 'a' and < 'z' or >= 'A' and < 'Z' or >= '0' and < '9' => (char)(c[i] + 1),
            _ => c[i]                                   // leave other characters unchanged
        };
    return new string(c);
}
```

---

## 13. Maximum numeric value inside a string

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: `"abc123212nb32uyt545hg34342434234gt"` → get the maximum number.*

```csharp
Console.WriteLine(MaxNumber("abc123212nb32uyt545hg34342434234gt")); // 34342434234

static string MaxNumber(string s)
{
    string best = "";
    int i = 0;
    while (i < s.Length)
    {
        if (!IsDigit(s[i])) { i++; continue; }
        int start = i;
        while (i < s.Length && IsDigit(s[i])) i++;
        string run = s[start..i].TrimStart('0');
        if (run == "") run = "0";
        // compare as strings: longer is bigger; same length -> lexicographic. No overflow for huge numbers.
        if (run.Length > best.Length || (run.Length == best.Length && string.CompareOrdinal(run, best) > 0))
            best = run;
    }
    return best;
}

static bool IsDigit(char c) => c >= '0' && c <= '9';
```
`34342434234` does **not fit in `int`** (max 2,147,483,647) — mention that, then either use `long`/`BigInteger` or compare as strings as above.

---

## 14. Keep only words starting with an uppercase letter

**Difficulty:** Easy · **Asked:** 2 times in the question bank

*Asked as: `"I am in EPAM pune Now!"` → `'I EPAM Now'`.*

```csharp
Console.WriteLine(UppercaseWords("I am in EPAM pune Now!")); // I EPAM Now

static string UppercaseWords(string s) =>
    string.Join(' ', s.Split(' ', StringSplitOptions.RemoveEmptyEntries)
        .Select(w => new string(w.Where(char.IsLetterOrDigit).ToArray()))   // strip "!" etc.
        .Where(w => w.Length > 0 && char.IsUpper(w[0])));
```

---

## 15. Smooth sentence

**Difficulty:** Easy · **Asked:** 3 times in the question bank

*Asked as: a sentence is smooth when the last letter of each word equals the first letter of the next word (case-insensitive).
"Carlos swam masterfully" is smooth.*

```csharp
Console.WriteLine(IsSmooth("Carlos swam masterfully"));        // True
Console.WriteLine(IsSmooth("Someone is outside the doorway")); // False

static bool IsSmooth(string s)
{
    string[] w = s.Split(' ', StringSplitOptions.RemoveEmptyEntries);
    for (int i = 1; i < w.Length; i++)
        if (char.ToLowerInvariant(w[i - 1][^1]) != char.ToLowerInvariant(w[i][0])) return false;
    return true;
}
```

---

## 16. Merge strings alternately

**Difficulty:** Easy · **Asked:** 7 times in the question bank

*Asked as: word1 = "abc", word2 = "pqr" → "apbqcr"; longer string's leftover goes at the end ("ab","pqrs" → "apbqrs").*

```csharp
Console.WriteLine(Merge("abc", "pqr"));  // apbqcr
Console.WriteLine(Merge("ab", "pqrs"));  // apbqrs
Console.WriteLine(Merge("abcd", "pq"));  // apbqcd

static string Merge(string a, string b)
{
    var sb = new System.Text.StringBuilder(a.Length + b.Length);
    for (int i = 0; i < Math.Max(a.Length, b.Length); i++)
    {
        if (i < a.Length) sb.Append(a[i]);
        if (i < b.Length) sb.Append(b[i]);
    }
    return sb.ToString();
}
```

---

## 17. Valid / balanced brackets

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: "Validate braces in the text — (, ), {, }, [, ]", "check whether a string contains properly balanced brackets".*

```csharp
Console.WriteLine(IsBalanced("{[()]}"));  // True
Console.WriteLine(IsBalanced("([)]"));    // False
Console.WriteLine(IsBalanced("(("));      // False

static bool IsBalanced(string s)
{
    var stack = new Stack<char>();
    var pairs = new Dictionary<char, char> { [')'] = '(', [']'] = '[', ['}'] = '{' };
    foreach (char c in s)
    {
        if (c is '(' or '[' or '{') stack.Push(c);
        else if (pairs.TryGetValue(c, out char open))
            if (stack.Count == 0 || stack.Pop() != open) return false;
    }
    return stack.Count == 0;   // leftovers mean unclosed brackets
}
```
O(n) time, O(n) space. Key insight: the most recent unmatched opener must close first → **stack** (LIFO).

---

## 18. Uppercase letters first

**Difficulty:** Easy · **Asked:** 1 time in the question bank

*Asked as: "AppDev" → "ADppev" (uppercase to the start, lowercase to the end).*

```csharp
Console.WriteLine(UpperFirst("AppDev")); // ADppev

static string UpperFirst(string s)
{
    var upper = new System.Text.StringBuilder();
    var rest = new System.Text.StringBuilder();
    foreach (char c in s) (char.IsUpper(c) ? upper : rest).Append(c);
    return upper.Append(rest).ToString();   // stable: relative order kept in both groups
}
```

---

## 19. Title case with minor words

**Difficulty:** Medium · **Asked:** 3 times in the question bank

*Asked as: "Program that converts a sentence into title case while keeping minor words in lowercase".*

```csharp
Console.WriteLine(TitleCase("the lord of the rings")); // The Lord of the Rings

static string TitleCase(string s)
{
    var minor = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        { "a", "an", "the", "and", "but", "or", "for", "nor", "of", "on", "in", "at", "to", "by", "up", "as" };
    string[] w = s.ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries);
    for (int i = 0; i < w.Length; i++)
        if (i == 0 || i == w.Length - 1 || !minor.Contains(w[i]))   // first/last word always capitalised
            w[i] = char.ToUpperInvariant(w[i][0]) + w[i][1..];
    return string.Join(' ', w);
}
```

---

## 20. Add two huge numbers stored as strings

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: "sum of 2 huge numbers stored as a string, take care of carry over" (`addLargeNumbers("9999999", "99000999")`).*

```csharp
Console.WriteLine(AddLarge("9999999", "99000999"));     // 109000998
Console.WriteLine(AddLarge("111222222", "2222233338")); // 2333455560
Console.WriteLine(AddLarge("999", "1"));                // 1000

static string AddLarge(string a, string b)
{
    var sb = new System.Text.StringBuilder();
    int i = a.Length - 1, j = b.Length - 1, carry = 0;
    while (i >= 0 || j >= 0 || carry > 0)          // keep going while a digit or a carry is left
    {
        int sum = carry;
        if (i >= 0) sum += a[i--] - '0';           // char digit -> int
        if (j >= 0) sum += b[j--] - '0';
        sb.Insert(0, (char)('0' + sum % 10));
        carry = sum / 10;
    }
    return sb.ToString();
}
```
O(max(n, m)). (`Insert(0, …)` is O(n) each; for very long inputs append and reverse at the end.) In real code: `System.Numerics.BigInteger.Parse(a) + BigInteger.Parse(b)`.

---

## 21. Most frequent character in an infinitely repeated string

**Difficulty:** Hard · **Asked:** 1 time in the question bank

*Asked as: "An INFINITE STRING with the given string repeating. Find the character repeated maximum times in the first n characters."*

Never build the n-length string (n can be 10¹²). Count full repetitions + the leftover prefix.

```csharp
Console.WriteLine(MostFrequent("abcac", 10));             // (a, 4)  -> "abcacabcac": a=4, c=4, b=2; tie -> first in pattern
Console.WriteLine(MostFrequent("aba", 1_000_000_000_000)); // (a, 666666666667)

static (char, long) MostFrequent(string pattern, long n)
{
    long full = n / pattern.Length;
    int remainder = (int)(n % pattern.Length);
    var counts = new Dictionary<char, long>();
    for (int i = 0; i < pattern.Length; i++)
        counts[pattern[i]] = counts.GetValueOrDefault(pattern[i]) + full + (i < remainder ? 1 : 0);
    char best = pattern[0];
    foreach (char c in pattern) if (counts[c] > counts[best]) best = c;
    return (best, counts[best]);
}
```
O(|pattern|) regardless of n. Ask how ties should be broken (the question did not say).

---

## 22. Small ones that were asked

**Difficulty:** Easy · **Asked:** 18 times in the question bank

```csharp
// 123 -> "321123" : the integer backwards followed by the original
int n = 123;
Console.WriteLine(new string(n.ToString().Reverse().ToArray()) + n);          // 321123

// Unique words: "is var are is" -> is, var, are
Console.WriteLine(string.Join(", ", "is var are is".Split(' ').Distinct()));  // is, var, are

// Sort names alphabetically, uppercase them, print comma separated
var names = new List<string> { "carol", "Alice", "bob" };
Console.WriteLine(string.Join(",", names.OrderBy(x => x, StringComparer.OrdinalIgnoreCase)
                                        .Select(x => x.ToUpperInvariant())));   // ALICE,BOB,CAROL

// Duplicate count in a string ARRAY
var fruits = new[] { "apple", "kiwi", "apple", "pear", "kiwi", "apple" };
foreach (var g in fruits.GroupBy(f => f).Where(g => g.Count() > 1))
    Console.WriteLine($"{g.Key}: {g.Count()}");                                 // apple: 3  kiwi: 2

// Distinct characters from a char array, keeping order
char[] chars = { 'a', 'b', 'a', 'c', 'b' };
Console.WriteLine(new string(chars.Distinct().ToArray()));                      // abc

// String comparison WITHOUT loops and predefined methods -> recursion
Console.WriteLine(Same("abc", "abc", 0));                                       // True
static bool Same(string a, string b, int i) =>
    a.Length == b.Length && (i == a.Length || (a[i] == b[i] && Same(a, b, i + 1)));
```

### "Find the single city mentioned exactly once, else print None"

*Asked as: cities = "Paris, London, Kyiv, New York"; "I live in London, but used to live in Kyiv" → None.*

```csharp
using System.Text.RegularExpressions;

var cities = new[] { "Paris", "London", "Kyiv", "New York" };
foreach (var s in new[] { "I used to live in Paris.", "I live in Erevan.",
                          "I live in London, but used to live in Kyiv", "I live in New York", "I used to live in New." })
    Console.WriteLine(FindCity(s, cities));   // Paris, None, None, New York, None

static string FindCity(string sentence, string[] cities)
{
    var found = cities.SelectMany(c => Regex.Matches(sentence, $@"\b{Regex.Escape(c)}\b").Select(_ => c)).ToList();
    return found.Count == 1 ? found[0] : "None";   // whole-word match so "New" != "New York"
}
```
