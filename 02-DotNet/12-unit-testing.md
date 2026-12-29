# Unit Testing, Mocking, TDD and Code Coverage

(You asked not to add test *projects* to this repo — this file is study material for the testing **questions** interviewers ask.
The test code below is for reading; it needs an xUnit project with Moq to run.)

---

## 1. Concepts

**Difficulty:** Easy · **Asked:** 27 times in the question bank

| Term | Meaning |
|---|---|
| **Unit test** | Tests one unit (method/class) in isolation; dependencies replaced by fakes; fast, no DB/network. |
| **Integration test** | Tests components together with real infrastructure (DB, HTTP pipeline) — e.g. `WebApplicationFactory<Program>` + Testcontainers/SQL LocalDB. |
| **End-to-end (E2E)** | Tests the whole system through the UI/API like a user (Playwright, Selenium, Cypress). |
| **Contract test** | Verifies a consumer and provider agree on the API contract (Pact). |
| **Testing pyramid** | Many fast unit tests at the bottom, fewer integration tests, very few slow E2E tests at the top. |
| **Regression / smoke / load / performance / security / UAT / mutation testing** | Re-run existing tests after changes / quick sanity check after deploy / behaviour under load / speed / vulnerabilities / business acceptance / mutate the code and check that tests fail (Stryker.NET) to measure test quality. |

**Unit vs integration (asked):** unit = isolated, mocked dependencies, milliseconds, pinpoints the failing logic; integration = real
collaborators, slower, catches wiring/config/SQL problems. *"In which test is it allowed to update database values?"* — integration tests
(against a test DB / container, reset between tests), never unit tests.

**AAA pattern:** **Arrange** (set up inputs/mocks) → **Act** (call the method once) → **Assert** (verify the outcome).
**FIRST principles:** **F**ast, **I**ndependent/Isolated (no order dependency, no shared state), **R**epeatable (same result anywhere —
no `DateTime.Now`/random without control), **S**elf-validating (pass/fail, no manual checking), **T**imely (written with/before the code).
*"Two unit tests for one feature that must run in sequence — is that good?"* No — violates Independence; each test arranges its own state.

**Good unit tests:** one behaviour per test, descriptive names (`Withdraw_WhenBalanceTooLow_Throws`), no logic in tests, test public behaviour
not implementation, cover edge cases (null, empty, boundaries, exceptions), deterministic (inject clock/random), readable assertions
(FluentAssertions/Shouldly).

---

## 2. Frameworks

**Difficulty:** Easy · **Asked:** 11 times in the question bank

| | xUnit | NUnit | MSTest |
|---|---|---|---|
| Test attribute | `[Fact]`, `[Theory]` + `[InlineData]`/`[MemberData]` | `[Test]`, `[TestCase]` | `[TestMethod]`, `[DataRow]` |
| Setup/teardown | **Constructor / `IDisposable`** (new instance per test), `IClassFixture<T>` for shared context | `[SetUp]`/`[TearDown]`, `[OneTimeSetUp]` | `[TestInitialize]`/`[TestCleanup]` |
| Assertions | `Assert.Equal`, `Assert.Throws<T>` | `Assert.That(x, Is.EqualTo(y))` (constraint model), `Assert.AreEqual` | `Assert.AreEqual`, `Assert.ThrowsException` |
| Notes | Used by the .NET team & ASP.NET Core; isolation by design; parallel by default | Very feature-rich, older, popular | Microsoft's, built into VS |

*"xUnit vs NUnit — which is better?"* Both are fine; xUnit enforces isolation (fresh instance per test, no `[SetUp]`), is the default in
`dotnet new` templates and in Microsoft's own repos; NUnit has more attributes and the fluent constraint model. Teams pick one and standardise.
**NUnit Assert methods (asked):** `Assert.That`, `Is.EqualTo`, `Is.Null`, `Is.True`, `Has.Count.EqualTo(3)`, `Does.Contain`, `Throws.TypeOf<T>()`,
`Assert.Throws<T>()`, `Assert.Multiple(() => ...)`.

**Mocking frameworks:** **Moq** (most common), **NSubstitute**, FakeItEasy. HTTP: `MockHttpMessageHandler`, WireMock.Net. EF Core: SQLite in-memory
or Testcontainers (the EF InMemory provider is not a relational DB — avoid it for query behaviour).

---

## 3. Mocks vs stubs vs fakes

**Difficulty:** Medium · **Asked:** 14 times in the question bank

- **Stub**: returns canned answers so the test can run (`repo.Get(1)` returns a fixed order). You assert on the SUT's **output/state**.
- **Mock**: also records calls so you **verify interactions** (`emailSender.Verify(x => x.Send(...), Times.Once)`).
- **Fake**: a working lightweight implementation (in-memory repository).
- **Spy / dummy**: spy records calls on a real object; dummy is just passed to satisfy a signature.
(In Moq, `new Mock<T>()` can act as either a stub or a mock depending on whether you `Verify`.)

---

## 4. Example: testing a service with Moq (xUnit)

**Difficulty:** Medium · **Asked:** 25 times in the question bank

```csharp
// no-run (xUnit + Moq)
public class OrderServiceTests
{
    private readonly Mock<IOrderRepository> _repo = new();
    private readonly Mock<IEmailSender> _email = new();
    private readonly OrderService _sut;                       // system under test

    public OrderServiceTests() => _sut = new OrderService(_repo.Object, _email.Object);   // fresh per test (xUnit)

    [Fact]
    public async Task PlaceOrder_ValidOrder_SavesAndSendsEmail()
    {
        // Arrange
        var order = new Order(1, customerEmail: "a@x.com", total: 100m);
        _repo.Setup(r => r.SaveAsync(order)).ReturnsAsync(true);

        // Act
        var result = await _sut.PlaceOrderAsync(order);

        // Assert
        Assert.True(result.Success);
        _repo.Verify(r => r.SaveAsync(order), Times.Once);
        _email.Verify(e => e.SendAsync("a@x.com", It.Is<string>(s => s.Contains("confirmed"))), Times.Once);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public async Task PlaceOrder_InvalidTotal_Throws(decimal total)
    {
        var order = new Order(2, "a@x.com", total);
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => _sut.PlaceOrderAsync(order));
        _repo.Verify(r => r.SaveAsync(It.IsAny<Order>()), Times.Never);   // nothing saved
    }

    [Fact]
    public async Task PlaceOrder_RepositoryFails_DoesNotSendEmail()
    {
        _repo.Setup(r => r.SaveAsync(It.IsAny<Order>())).ThrowsAsync(new TimeoutException());
        await Assert.ThrowsAsync<TimeoutException>(() => _sut.PlaceOrderAsync(new Order(3, "a@x.com", 10m)));
        _email.VerifyNoOtherCalls();
    }
}
```

**Testing the "UserService with `new BirthDetailsService()` and `DateTime.Now`" (asked: "how will you create a mock for this line?")** —
you can't mock `new` or `DateTime.Now` directly; refactor: inject `IBirthDetailsService`/`IEducationDetailsService` interfaces and a clock
(`TimeProvider` in .NET 8 — `FakeTimeProvider` in tests). See the DIP refactor in
[../05-ProblemSolving-Design/04-solid-principles.md](../05-ProblemSolving-Design/04-solid-principles.md).

**How do you unit test…**
- **A method that calls the DB?** Unit test: mock the repository interface; don't hit the DB. Also write integration tests for the repository itself against a real DB (container/LocalDB).
- **A private method?** Through the public method that uses it. If it's complex enough to need its own tests, extract it into a separate class (SRP). Avoid reflection/`InternalsVisibleTo` hacks except for `internal` members.
- **Static classes / singletons?** Wrap them behind an interface (adapter) and inject; static pure functions can be tested directly.
- **A service in another project of the same solution?** Reference the project and mock its interface; mock only what you own.
- **Async code?** `async Task` test methods, `await Assert.ThrowsAsync`, `ReturnsAsync` in Moq; never `.Result`.
- **An API endpoint?** Integration test with `WebApplicationFactory<Program>` + `HttpClient`; replace external services in `ConfigureTestServices`.
- **The anagram program (asked: "what scenarios will you cover?")** — anagram, not anagram, different lengths, same letters different counts, case/space handling, empty, null.
- **Exceptions of multiple types?** `[Theory]` with input → expected exception type (`Assert.Throws(expectedType, ...)`).
- **Mocking a third-party API that isn't ready?** Agree on the contract; mock via an interface (`IPaymentGateway`) or WireMock.Net/Postman mock server for integration tests.

---

## 5. TDD and BDD

**Difficulty:** Medium · **Asked:** 6 times in the question bank

- **TDD** (Test-Driven Development): **Red** (write a failing test) → **Green** (minimum code to pass) → **Refactor**. Benefits: design pressure toward small,
  decoupled, testable units; living documentation; safety net. *"Is it useful or does it kill development speed?"* Slower at first, faster
  overall due to fewer regressions; apply pragmatically (core business logic, bug fixes — write the failing test first).
- **BDD** (Behaviour-Driven Development): specifications in business language — `Given/When/Then` (Gherkin) — tooling SpecFlow/Reqnroll; focuses on behaviour and collaboration with BAs/QA.
- **DI in TDD**: constructor injection makes every dependency replaceable by a test double — the main enabler of TDD in .NET.

---

## 6. Code coverage

**Difficulty:** Medium · **Asked:** 8 times in the question bank

- Measured with **coverlet** (`dotnet test --collect:"XPlat Code Coverage"`) + **ReportGenerator** for HTML; Visual Studio Enterprise / dotCover; uploaded to **SonarQube**/Azure DevOps.
- Types: line, branch, method coverage.
- *"What coverage is good?"* 70–80% on business logic is a common target; 100% is rarely worth it. Coverage shows what is **executed**, not what is
  **asserted** — high coverage with weak assertions is useless (mutation testing reveals that).
- *"How to stop a developer merging code without coverage?"* — branch policies/PR checks: CI runs tests with coverage, **quality gate** in SonarQube
  ("coverage on new code ≥ 80%") as a required status check; PR review checklist.
- *"Write test cases for a legacy application with zero tests — how do you estimate/approach it?"* — start with **characterisation tests** around
  the most critical/changing areas (capture current behaviour), add tests for every bug fix and new change (boy-scout rule), introduce seams
  (interfaces) gradually, integration tests at the API boundary first; estimate per module by complexity/risk rather than "the whole app".
- **Cognitive complexity below 10 for all methods** (one company's requirement) — refactor into smaller methods, guard clauses, polymorphism;
  Sonar measures it; unit tests become simpler as complexity drops.

---

## 7. What does a developer do beyond relying on QA (asked)

**Difficulty:** Easy · **Asked:** 1 time in the question bank

Unit + integration tests in CI, test locally with Postman/Swagger/`.http` files, contract tests, static analysis (Sonar), code review, test
data builders, run the app against realistic data, check logs/telemetry after deploy (smoke tests), add automated regression tests for every bug.
