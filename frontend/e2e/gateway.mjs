// Test stand-in for Supabase: fake auth, real PostgREST behind /rest/v1
import http from "node:http";
import crypto from "node:crypto";

const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (claims) => {
  const d = b({ alg: "HS256", typ: "JWT" }) + "." + b({ role: "authenticated", exp: 2000000000, ...claims });
  return d + "." + crypto.createHmac("sha256", process.env.JWT_SECRET).update(d).digest("base64url");
};
const user = ({ sub, email }) => ({ id: sub, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };

http
  .createServer((req, res) => {
    if (req.method === "OPTIONS") return res.writeHead(204, cors).end();
    const json = (code, body) => res.writeHead(code, { "content-type": "application/json", ...cors }).end(JSON.stringify(body));
    const claims = () => {
      try { return JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")); } catch { return null; }
    };
    if (req.url.startsWith("/auth/v1/user")) {
      const c = claims();
      return c?.email ? json(200, user(c)) : json(401, { message: "no session" });
    }
    if (req.url.startsWith("/auth/v1/logout")) return res.writeHead(204, cors).end();
    if (req.url.startsWith("/auth/v1/token")) {
      let data = "";
      req.on("data", (x) => (data += x));
      return req.on("end", () => {
        const { email } = JSON.parse(data);
        const sub = `00000000-0000-0000-0000-0000000000${email[0]}${email[0]}`;
        json(200, { access_token: token({ email, sub }), token_type: "bearer", expires_in: 3600, expires_at: 2000000000, refresh_token: "x", user: user({ email, sub }) });
      });
    }
    if (!req.url.startsWith("/rest/v1")) return json(404, {});
    const up = http.request({ host: "127.0.0.1", port: 54322, path: req.url.slice(8), method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, { ...r.headers, ...cors });
      r.pipe(res);
    });
    up.on("error", () => json(502, {}));
    req.pipe(up);
  })
  .listen(54321, "127.0.0.1");
