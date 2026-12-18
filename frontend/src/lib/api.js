async function request(url, options) {
  const res = await fetch(url, options);
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* resposta sem corpo */
  }
  if (!res.ok) {
    const detail = typeof body?.detail === "string" ? body.detail : res.statusText;
    throw new Error(detail || "Erro inesperado");
  }
  return body;
}

export const api = {
  get: (url) => request(url),
  post: (url, data) =>
    request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  put: (url, data) =>
    request(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  patch: (url) => request(url, { method: "PATCH" }),
  upload: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return request("/api/imports/shopee", { method: "POST", body: fd });
  },
};

export const brl = (n) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n ?? 0);
