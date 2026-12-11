// Run with:
// API_BASE_URL=http://127.0.0.1:8000/api/v1 SA_EMAIL=... SA_PASSWORD=... mise exec -- bun run scripts/check-superadmin-integration.ts

const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

const FRONTEND_ORIGIN =
  process.env.FRONTEND_ORIGIN || "http://127.0.0.1:3000";

const SA_EMAIL = process.env.SA_EMAIL || process.env.SUPERADMIN_EMAIL || "";
const SA_PASSWORD =
  process.env.SA_PASSWORD || process.env.SUPERADMIN_PASSWORD || "";
const SA_USERNAME =
  process.env.SA_USERNAME || process.env.SUPERADMIN_USERNAME || "";

interface StepResult {
  step: string;
  ok: boolean;
  status?: number;
  detail: string;
}

class SimpleCookieJar {
  private cookies = new Map<string, string>();

  absorb(response: Response): void {
    const rawHeaders =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : response.headers.get("set-cookie")
          ? [response.headers.get("set-cookie") as string]
          : [];

    for (const header of rawHeaders) {
      const firstPair = header.split(";")[0]?.trim();
      if (!firstPair) continue;
      const eqIndex = firstPair.indexOf("=");
      if (eqIndex <= 0) continue;
      const name = firstPair.slice(0, eqIndex).trim();
      const value = firstPair.slice(eqIndex + 1).trim();
      if (value === "" || value === '""') {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  get(name: string): string | undefined {
    return this.cookies.get(name);
  }

  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  names(): string[] {
    return Array.from(this.cookies.keys());
  }
}

const results: StepResult[] = [];
const jar = new SimpleCookieJar();

async function request(
  path: string,
  init: RequestInit = {},
  includeCookies = true
): Promise<{ res: Response; body: unknown; text: string }> {
  const headers = new Headers(init.headers);
  headers.set("Origin", FRONTEND_ORIGIN);
  if (includeCookies && jar.header()) {
    headers.set("Cookie", jar.header());
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    redirect: "manual",
  });

  if (includeCookies) {
    jar.absorb(res);
  }

  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON response
  }
  return { res, body, text };
}

function record(step: string, ok: boolean, detail: string, status?: number) {
  results.push({ step, ok, status, detail });
  const icon = ok ? "PASS" : "FAIL";
  const code = status !== undefined ? ` [${status}]` : "";
  console.log(`${icon}${code} ${step} — ${detail}`);
}

async function run() {
  console.log(`\nChecking backend integration against: ${API_BASE_URL}`);
  console.log(`Simulating browser Origin: ${FRONTEND_ORIGIN}\n`);

  // 1. Health Check
  try {
    const { res, text } = await request("/health", { method: "GET" }, false);
    record(
      "1. Backend Health",
      res.ok,
      res.ok ? text.slice(0, 120) : `Unexpected response: ${text.slice(0, 120)}`,
      res.status
    );
  } catch (err) {
    record("1. Backend Health", false, `Connection failed: ${String(err)}`);
    printSummaryAndExit();
    return;
  }

  // 2. CORS Preflight Check (critical for cookie-based Next.js <-> Django auth)
  const corsCheck = await request(
    "/auth/login",
    {
      method: "OPTIONS",
      headers: {
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,x-csrftoken",
      },
    },
    false
  );
  const allowOrigin = corsCheck.res.headers.get("access-control-allow-origin");
  const allowCreds = corsCheck.res.headers.get(
    "access-control-allow-credentials"
  );
  const corsOk =
    allowOrigin === FRONTEND_ORIGIN && allowCreds?.toLowerCase() === "true";
  record(
    "2. CORS + Credentials",
    corsOk,
    `Allow-Origin=${allowOrigin ?? "missing"}, Allow-Credentials=${allowCreds ?? "missing"}`,
    corsCheck.res.status
  );

  // 3. CSRF Bootstrap
  const csrfRes = await request("/auth/csrf", { method: "GET" }, true);
  const csrfFromBody =
    typeof csrfRes.body === "object" && csrfRes.body !== null
      ? (csrfRes.body as Record<string, unknown>).csrfToken ??
        (csrfRes.body as Record<string, unknown>).csrf_token
      : undefined;
  const csrfToken =
    jar.get("csrftoken") ||
    (typeof csrfFromBody === "string" ? csrfFromBody : "");

  record(
    "3. CSRF Token Bootstrap",
    csrfRes.res.ok && Boolean(csrfToken),
    csrfToken
      ? `Received CSRF token (${csrfToken.slice(0, 8)}...), cookies=[${jar.names().join(", ")}]`
      : `No csrftoken cookie or JSON token returned`,
    csrfRes.res.status
  );

  // 4. Unauthenticated SuperAdmin Route Protection Check
  const unauthDash = await request(
    "/superadmin/dashboard",
    { method: "GET" },
    false
  );
  const unauthBlocked =
    unauthDash.res.status === 401 || unauthDash.res.status === 403;
  record(
    "4. Unauthenticated Guard (/superadmin/dashboard)",
    unauthBlocked,
    unauthBlocked
      ? "Correctly rejected unauthenticated access"
      : `Expected 401/403, got ${unauthDash.res.status}`,
    unauthDash.res.status
  );

  // 5. SuperAdmin Login Integration Check
  if (!SA_PASSWORD || (!SA_EMAIL && !SA_USERNAME)) {
    record(
      "5. SuperAdmin Login",
      false,
      "Skipped: set SA_EMAIL (or SA_USERNAME) and SA_PASSWORD env vars to test login + protected routes"
    );
    printSummaryAndExit();
    return;
  }

  const loginPayload: Record<string, string> = {
    role: "SUPERADMIN",
    password: SA_PASSWORD,
  };
  if (SA_EMAIL) loginPayload.email = SA_EMAIL;
  if (SA_USERNAME) loginPayload.username = SA_USERNAME;

  let loginRes = await request(
    "/auth/login",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": csrfToken,
      },
      body: JSON.stringify(loginPayload),
    },
    true
  );

  // Fallback check on compatibility route if primary returns 404
  if (loginRes.res.status === 404) {
    loginRes = await request(
      "/superadmin/auth/login",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfToken,
        },
        body: JSON.stringify(loginPayload),
      },
      true
    );
  }

  const loginOk = loginRes.res.ok;
  record(
    "5. SuperAdmin Login (Cookie + CSRF)",
    loginOk,
    loginOk
      ? `Authenticated! Active cookies=[${jar.names().join(", ")}]`
      : `Login failed: ${loginRes.text.slice(0, 180)}`,
    loginRes.res.status
  );

  if (!loginOk) {
    printSummaryAndExit();
    return;
  }

  // Refresh CSRF token if rotated after login
  const activeCsrf = jar.get("csrftoken") || csrfToken;

  // 6. Protected SuperAdmin Endpoints Sweep
  const protectedEndpoints = [
    "/superadmin/dashboard",
    "/superadmin/devices",
    "/superadmin/audit-logs",
    "/superadmin/users",
    "/superadmin/profile-settings",
  ];

  for (const endpoint of protectedEndpoints) {
    const check = await request(endpoint, { method: "GET" }, true);
    record(
      `6. GET ${endpoint}`,
      check.res.ok,
      check.res.ok
        ? `OK (${check.text.length} bytes)`
        : `Error: ${check.text.slice(0, 140)}`,
      check.res.status
    );
  }

  // 7. Logout Check (unsafe POST requiring CSRF)
  const logoutRes = await request(
    "/auth/logout",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": activeCsrf,
      },
      body: JSON.stringify({ role: "SUPERADMIN" }),
    },
    true
  );
  record(
    "7. SuperAdmin Logout",
    logoutRes.res.ok,
    logoutRes.res.ok
      ? "Session cleared cleanly"
      : `Logout error: ${logoutRes.text.slice(0, 140)}`,
    logoutRes.res.status
  );

  printSummaryAndExit();
}

function printSummaryAndExit() {
  const passed = results.filter((r) => r.ok).length;
  console.log(`\nSummary: ${passed}/${results.length} checks passed.\n`);
  process.exit(passed === results.length ? 0 : 1);
}

run();