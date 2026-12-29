# Security — Authentication, Authorization, JWT, OAuth2/OIDC, CORS, OWASP

---

## 1. Authentication vs Authorization

**Difficulty:** Easy · **Asked:** 27 times in the question bank

| | Authentication (AuthN) | Authorization (AuthZ) |
|---|---|---|
| Question | **Who are you?** | **What are you allowed to do?** |
| Happens | First | After authentication |
| Failure | **401 Unauthorized** | **403 Forbidden** |
| ASP.NET Core | `AddAuthentication().AddJwtBearer()` + `UseAuthentication()` | `[Authorize(Roles/Policy)]` + `UseAuthorization()` |
| Examples | Password, JWT, cookie, certificate, Entra ID login, API key | Roles, claims, policies, resource-based checks, scopes |

**Authentication schemes used in projects:** JWT bearer tokens (APIs/SPAs), cookie authentication (server-rendered MVC), OAuth2/OpenID
Connect with Entra ID (Azure AD)/Auth0/Okta/IdentityServer, Windows authentication (intranet), API keys (partner integrations), client
certificates/mTLS (service-to-service), managed identity (Azure resources). *"Why JWT?"* — stateless (no server session store), works across
services/domains and mobile, carries claims, standard (RFC 7519), validated with just the issuer's key.

---

## 2. JWT (JSON Web Token) — structure and flow

**Difficulty:** Medium · **Asked:** 53 times in the question bank

`header.payload.signature` — three **Base64Url**-encoded parts separated by dots.
- **Header**: `{ "alg": "HS256" | "RS256", "typ": "JWT", "kid": "key-id" }`.
- **Payload (claims)**: registered claims `iss` (issuer), `sub` (subject/user id), `aud` (audience — which API it's for), `exp` (expiry),
  `nbf`, `iat`, `jti` (unique id); plus custom claims (`role`, `email`, `scope`, `tenantId`). **Not encrypted** — anyone can Base64-decode it,
  so **never put secrets/PII** in it.
- **Signature**: `HMACSHA256(base64Url(header) + "." + base64Url(payload), secret)` (symmetric HS256) or an RSA/ECDSA signature with the
  issuer's **private key** (RS256/ES256), verified with the **public key** (published at the issuer's JWKS endpoint).

**"If we modify the header or payload, will the signature still work?"** No — the signature covers both; any change makes validation fail.
**"How does encryption/decryption happen in JWT?"** Normal JWTs (JWS) are **signed, not encrypted** — integrity, not confidentiality. JWE is
the encrypted variant (rarely used); confidentiality in transit comes from HTTPS.
**Issuer** = who issued the token (`https://login.microsoftonline.com/{tenant}/v2.0`). **Audience** = who it's intended for (`api://orders-api`) —
an API must reject tokens issued for another audience. **Claims** = statements about the user (id, roles, email, scopes).
**"Can we use a stage-environment JWT in prod?"** No — different signing keys/issuer/audience per environment; validation fails (and must).

**Whole flow, client to server (asked in many rounds):**
1. User logs in (credentials or redirect to the identity provider).
2. Auth server validates and issues an **access token** (short-lived, e.g. 5–60 min) + a **refresh token** (long-lived).
3. The client stores them (SPA: memory / secure cookie via BFF; mobile: secure storage) and sends `Authorization: Bearer <access token>`
   on every API call — *"how are tokens added to each HTTP request from the frontend?"* → an **axios/fetch interceptor** (or Angular `HttpInterceptor`).
4. The API's JWT middleware **validates**: signature (key), `iss`, `aud`, `exp`/`nbf` (with clock skew), algorithm; builds `HttpContext.User` (ClaimsPrincipal).
5. Authorization checks roles/policies/scopes → 403 if not allowed.
6. When the access token expires (401), the client calls the token endpoint with the **refresh token** to get a new pair (refresh token
   **rotation**: each refresh token works once; reuse detection revokes the family).

**How is expiration handled?** The `exp` claim; the middleware rejects expired tokens (default `ClockSkew` 5 min — set it lower); the client refreshes.
**Where is the token stored?** Best for browsers: **not** in `localStorage` (XSS can steal it) — use an HttpOnly, Secure, SameSite cookie through a
**BFF**, or keep it in memory and refresh silently. **Logout / revocation:** delete client tokens, revoke refresh tokens server-side; access
tokens stay valid until expiry (keep them short) unless you keep a deny-list.

```csharp
// no-run (Program.cs) - NuGet: Microsoft.AspNetCore.Authentication.JwtBearer
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,  ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidateAudience = true, ValidAudience = builder.Configuration["Jwt:Audience"],
            ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(30),
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!)) // from Key Vault
        };
        // With Entra ID instead: o.Authority = "https://login.microsoftonline.com/{tenant}/v2.0"; o.Audience = "api://orders";
        // -> keys are downloaded automatically from the authority's JWKS endpoint.
    });
builder.Services.AddAuthorization(o =>
{
    o.AddPolicy("CanReadOrders", p => p.RequireClaim("scope", "orders.read"));
    o.AddPolicy("AdminOnly", p => p.RequireRole("Admin", "SuperAdmin"));
});
app.UseAuthentication();
app.UseAuthorization();
```

**Generating a JWT in C# (asked "JWT token code in C#"):**

```csharp
// no-run - NuGet: System.IdentityModel.Tokens.Jwt
public string CreateToken(User user)
{
    var claims = new[]
    {
        new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
        new Claim(JwtRegisteredClaimNames.Email, user.Email),
        new Claim(ClaimTypes.Role, user.Role),
        new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
    };
    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Key));      // >= 256-bit secret from Key Vault
    var token = new JwtSecurityToken(
        issuer: _options.Issuer, audience: _options.Audience, claims: claims,
        expires: DateTime.UtcNow.AddMinutes(15),
        signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
    return new JwtSecurityTokenHandler().WriteToken(token);
}
```

**Decoding a JWT payload without any library (shows it's only Base64):**

```csharp
string jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiIsInJvbGUiOiJBZG1pbiJ9.signature";
string payload = jwt.Split('.')[1].Replace('-', '+').Replace('_', '/');
payload = payload.PadRight(payload.Length + (4 - payload.Length % 4) % 4, '=');
Console.WriteLine(System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(payload)));   // {"sub":"42","role":"Admin"}
```

**"An attacker has your client ID, secret and token URL and can generate access tokens — what do you do?"** Rotate the client secret
immediately (Key Vault), revoke issued tokens/refresh tokens, audit logs; prevent recurrence: use **certificates or managed identity /
workload identity federation** instead of secrets, restrict the app's permissions (least privilege), conditional access/IP restrictions,
short token lifetimes, secret scanning in repos.

**JWT alternatives:** opaque reference tokens (validated by introspection — revocable), session cookies, PASETO, API keys, mTLS.

---

## 3. OAuth 2.0 vs OpenID Connect vs Entra ID

**Difficulty:** Hard · **Asked:** 16 times in the question bank

- **OAuth 2.0** — an **authorization** framework: lets a client obtain an **access token** to call an API on behalf of a user (delegation).
  It does not define who the user is.
- **OpenID Connect (OIDC)** — an **authentication** layer on top of OAuth 2.0: adds the **ID token** (a JWT about the user), `/userinfo`, standard scopes `openid profile email`.
- **Azure AD / Microsoft Entra ID** — Microsoft's identity provider implementing OAuth2/OIDC (and SAML). *"Azure AD vs OAuth2 vs JWT — when to use?"*
  → Entra ID is the **service**, OAuth2/OIDC the **protocols**, JWT the **token format**.

**Grant types (flows):**
| Flow | Use |
|---|---|
| **Authorization Code + PKCE** | Web apps, SPAs, mobile — the recommended user flow. **PKCE** (Proof Key for Code Exchange): the client sends a hash of a random `code_verifier` with the request and the verifier itself when redeeming the code, so a stolen code is useless. |
| **Client Credentials** | Service-to-service / daemons (no user). Token represents the app. |
| **On-Behalf-Of** | An API calls another API on behalf of the signed-in user. |
| **Device Code** | Devices without browsers (TVs, CLIs). |
| **Refresh Token** | Get new access tokens without re-login. |
| Implicit, Resource Owner Password | **Deprecated/legacy** — avoid. |

**Service-to-service auth** (asked): client credentials or **managed identity** (no secrets at all in Azure), or forward the user's token / OBO.
**"Each time I don't want to enter credentials — how to set up authentication between Azure resources?"** → **Managed identity**.

**Implementing OAuth2 for a REST API (e.g. library management system):** register the API in Entra ID (expose scopes `books.read`,
`books.write`), register the client app, the client gets tokens via auth code + PKCE, the API validates tokens (`AddMicrosoftIdentityWebApi`
or `AddJwtBearer` with Authority/Audience) and enforces scopes/roles with policies per endpoint.

---

## 4. Role-based, claims-based and policy-based authorization

**Difficulty:** Medium · **Asked:** 7 times in the question bank

```csharp
// no-run
[Authorize]                                        // any authenticated user
public class ReportsController : ControllerBase
{
    [HttpGet] [Authorize(Roles = "Admin,SuperAdmin")]           // "allow specific roles to use an endpoint"
    public IActionResult All() => Ok();

    [HttpGet("mine")] [Authorize(Policy = "CanReadOrders")]       // policy = claims/scopes/custom requirements
    public IActionResult Mine() => Ok();

    [HttpPost("login")] [AllowAnonymous]                          // excluded from auth
    public IActionResult Login() => Ok();
}
```
- **Read vs write permissions for different users** (asked): policies `CanRead`/`CanWrite` mapped to roles/scopes; `[Authorize(Policy="CanWrite")]` on POST/PUT/DELETE.
- **Resource-based** authorization (user can edit only *their own* order): `IAuthorizationService.AuthorizeAsync(User, order, "OwnerPolicy")`.
- **Restrict which UI components a user sees** (asked): the API returns the user's permissions/roles; the UI hides components (React
  conditional rendering / route guards) — but **always enforce on the server**.
- **Different roles in middleware** (asked): `context.User.IsInRole("Admin")` inside middleware, or better, endpoint policies.
- **File: two people can read, only one can write** → ACLs/RBAC: Azure Storage RBAC roles (*Storage Blob Data Reader* vs *Contributor*) or app-level permission table + policy.

---

## 5. CORS

**Difficulty:** Easy · **Asked:** 15 times in the question bank

**What:** browsers block JavaScript from calling a **different origin** (scheme + host + port) unless the server allows it via CORS headers
(`Access-Control-Allow-Origin`, `-Methods`, `-Headers`, `-Credentials`). Non-simple requests trigger a **preflight** `OPTIONS` request.
CORS is enforced **by browsers only** — it does not protect an API from Postman/servers (*"can we restrict both client and backend jobs with
CORS?"* — no; backend-to-backend calls ignore CORS, use authentication/network rules for those).
**Typical error:** *"Access to fetch at 'https://api...' from origin 'https://app...' has been blocked by CORS policy: No
'Access-Control-Allow-Origin' header is present on the requested resource."*

```csharp
// no-run
builder.Services.AddCors(o =>
{
    o.AddPolicy("SpaPolicy", p => p.WithOrigins("https://app.contoso.com")      // never AllowAnyOrigin with credentials
                                    .WithMethods("GET", "POST")
                                    .WithHeaders("Authorization", "Content-Type")
                                    .AllowCredentials());
    o.AddPolicy("PostOnly", p => p.WithOrigins("https://partner.com").WithMethods("POST"));  // "allow only POST for one endpoint"
});
app.UseRouting();
app.UseCors();                       // after UseRouting, before UseAuthorization
app.MapPost("/api/webhooks", () => Results.Ok()).RequireCors("PostOnly");
// or [EnableCors("PostOnly")] on a controller/action, [DisableCors] to opt out
```

---

## 6. OWASP Top 10 and common attacks

**Difficulty:** Medium · **Asked:** 20 times in the question bank

**OWASP** (Open Worldwide Application Security Project) publishes the **Top 10** web risks (2021 list): A01 Broken Access Control,
A02 Cryptographic Failures, A03 Injection (incl. XSS), A04 Insecure Design, A05 Security Misconfiguration, A06 Vulnerable & Outdated
Components, A07 Identification & Authentication Failures, A08 Software & Data Integrity Failures, A09 Security Logging & Monitoring
Failures, A10 Server-Side Request Forgery. (There is also an **OWASP API Security Top 10**.)

| Attack | What | Prevention in .NET |
|---|---|---|
| **SQL injection** | User input concatenated into SQL changes the query (`' OR 1=1 --`) | **Parameterised queries** (`SqlParameter`, Dapper `@p`, EF Core LINQ / `FromSqlInterpolated`), stored procedures with parameters, least-privilege DB user, input validation; never `"... WHERE Name = '" + input + "'"` |
| **XSS** (Cross-Site Scripting) | Attacker's script runs in another user's browser (stored/reflected/DOM) | Output encoding (Razor and React encode by default; avoid `Html.Raw`/`dangerouslySetInnerHTML`), Content-Security-Policy header, HttpOnly cookies, sanitise HTML input |
| **CSRF** (Cross-Site Request Forgery) | A malicious site makes the victim's browser send an authenticated request (cookies are sent automatically) | **Anti-forgery tokens** (`[ValidateAntiForgeryToken]`, `@Html.AntiForgeryToken()` / automatic in Razor forms), `SameSite` cookies, use bearer tokens in headers for APIs (not auto-sent) |
| Broken access control / IDOR | `/orders/124` returns someone else's order | Check ownership server-side for every resource |
| Mass assignment / over-posting | Client sets `IsAdmin=true` | Input DTOs, `[BindNever]` |
| Sensitive data exposure | Secrets/PII in logs, URLs, responses | HTTPS, encryption at rest, mask PII in logs, DTOs |
| Brute force | Password guessing | Rate limiting, lockout, MFA, CAPTCHA |
| SSRF | Server fetches attacker-supplied URLs | Allow-list outbound hosts |

```csharp
// no-run - the vulnerable code they showed:
// string sql = "SELECT * FROM Users WHERE Name = '" + userInput + "'";
// Fixed:
// using var cmd = new SqlCommand("SELECT Id, Name FROM Users WHERE Name = @name", conn);
// cmd.Parameters.Add("@name", SqlDbType.NVarChar, 100).Value = userInput;
```
**Tools to find vulnerabilities:** SonarQube/SonarCloud (SAST), GitHub Advanced Security/CodeQL, OWASP ZAP / Burp Suite (DAST),
`dotnet list package --vulnerable`, Dependabot/Snyk/Mend (dependencies), Microsoft Defender for Cloud, container scanning (Trivy).

---

## 7. Securing an API end to end (asked: "how to secure a Web API", "best practices for an endpoint", "data in transit")

**Difficulty:** Medium · **Asked:** 25 times in the question bank

1. **HTTPS everywhere** (TLS 1.2+), HSTS, redirect HTTP → HTTPS — protects data **in transit**.
2. **Authenticate** every call (OAuth2/JWT, managed identity, API keys + IP restrictions for partners); **authorize** with least privilege (policies, scopes, resource checks).
3. **Validate all input**, limit payload sizes, parameterised queries.
4. **Rate limiting** / throttling, request size limits, timeouts.
5. **Don't leak information**: ProblemDetails without stack traces, generic auth errors, remove `Server`/`X-Powered-By` headers.
6. **Secrets** in Key Vault, never in code or appsettings in Git.
7. **CORS** whitelist; security headers (CSP, X-Content-Type-Options, X-Frame-Options).
8. **Network**: private endpoints/VNet integration, WAF (Front Door/App Gateway), APIM in front with policies.
9. **Logging & monitoring**: audit logs (who did what — *"how audit was maintained for CRUD"*: audit table written in `SaveChanges` interceptor
   or temporal tables, with user, timestamp, old/new values), alerts on anomalies, no PII in logs.
10. **Dependencies** patched, SAST/DAST in CI, penetration tests.
11. **Data at rest**: TDE for SQL, Always Encrypted / column encryption for sensitive fields, hash passwords.

**API keys (`x-api-key`)** (asked): a static key sent in a header (`x-api-key: abc123`) identifying the calling application; validate in
middleware or APIM; easy but weaker than OAuth (no user identity, long-lived) — rotate them and combine with IP allow-lists.

**Prevent external users from calling an endpoint** (asked): require authentication, put internal APIs on a private network (VNet,
private endpoints, internal ingress), IP restrictions/NSGs, expose only selected APIs via APIM, mTLS.

**Encryption/decryption in a Web API** (asked): TLS for transport; for sensitive payload fields use **AES** (symmetric) with keys in Key
Vault (or the ASP.NET Core **Data Protection** API for app-level protection); asymmetric (RSA) when the sender only has a public key.

---

## 8. Cryptography basics

**Difficulty:** Medium · **Asked:** 14 times in the question bank

- **Symmetric** (AES): one shared key encrypts and decrypts — fast, used for bulk data; problem is key distribution.
- **Asymmetric** (RSA, ECC): public key encrypts/verifies, private key decrypts/signs — used for key exchange, signatures, certificates (TLS, JWT RS256).
- **Hashing** (SHA-256): one-way digest for integrity. **Passwords**: never encrypt or plain-hash them — use a slow salted algorithm:
  **PBKDF2** (ASP.NET Core Identity `PasswordHasher`), bcrypt, Argon2. *"How to protect passwords in the database?"* → that.
- **How TLS/HTTPS works:** client hello → server sends its **certificate** (public key, signed by a CA) → client validates the chain → they
  agree on a **symmetric session key** via (EC)DHE key exchange (asymmetric crypto) → all traffic encrypted with that session key.
  HTTP vs HTTPS: HTTPS = HTTP over TLS (encryption, integrity, server authentication), port 443.

```csharp
using System.Security.Cryptography;

// Password hashing with PBKDF2 (what ASP.NET Core Identity does conceptually)
byte[] salt = RandomNumberGenerator.GetBytes(16);
byte[] hash = Rfc2898DeriveBytes.Pbkdf2("P@ssw0rd!", salt, 100_000, HashAlgorithmName.SHA256, 32);
byte[] attempt = Rfc2898DeriveBytes.Pbkdf2("P@ssw0rd!", salt, 100_000, HashAlgorithmName.SHA256, 32);
Console.WriteLine(CryptographicOperations.FixedTimeEquals(hash, attempt));   // True

// Symmetric AES encryption/decryption
using var aes = Aes.Create();
byte[] cipher = aes.EncryptCbc(System.Text.Encoding.UTF8.GetBytes("card ending 4242"), aes.IV);
Console.WriteLine(System.Text.Encoding.UTF8.GetString(aes.DecryptCbc(cipher, aes.IV)));   // card ending 4242
```

---

## 9. Secrets management (asked in many forms)

**Difficulty:** Medium · **Asked:** 29 times in the question bank

*"Where to store confidential data?", "how to keep the connection string secure instead of appsettings.json", "where to store client secrets",
"how did you manage secrets in the project?"*
- **Azure Key Vault** (or AWS Secrets Manager / Parameter Store, HashiCorp Vault) accessed with **managed identity** — no secret needed to get secrets.
- App Service **Key Vault references** in app settings (`@Microsoft.KeyVault(SecretUri=...)`).
- Local dev: **user secrets** (`dotnet user-secrets set "ConnectionStrings:Db" "..."`) — stored outside the repo.
- CI/CD: pipeline secret variables / variable groups linked to Key Vault; GitHub Actions secrets + OIDC federation.
- Prefer **identity-based connections** (Entra ID auth to Azure SQL, Storage, Service Bus) so there's no connection-string password at all.
- **Restrict Key Vault access**: RBAC (*Key Vault Secrets User* for the app's managed identity only), private endpoint, firewall, soft-delete + purge protection, audit logs.
- **Mask PII in logs**: don't log request bodies blindly, use Serilog destructuring policies/enrichers or `Microsoft.Extensions.Compliance.Redaction` (.NET 8), log IDs instead of names/emails.
