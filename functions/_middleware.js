export async function onRequest(context) {
  const { request, env, next } = context;
  const expectedUser = env.PKWT_ACCESS_USER;
  const expectedPassword = env.PKWT_ACCESS_PASSWORD;

  // Fail closed: jangan publikasikan data karyawan tanpa kredensial.
  if (!expectedUser || !expectedPassword) {
    return new Response("Akses belum dikonfigurasi. Hubungi administrator.", { status: 503 });
  }

  const header = request.headers.get("Authorization") || "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      const separator = decoded.indexOf(":");
      const user = decoded.slice(0, separator);
      const password = decoded.slice(separator + 1);
      if (separator >= 0 && user === expectedUser && password === expectedPassword) {
        return next();
      }
    } catch (_) {}
  }

  return new Response("Autentikasi diperlukan.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="HC PKWT Management", charset="UTF-8"' }
  });
}
