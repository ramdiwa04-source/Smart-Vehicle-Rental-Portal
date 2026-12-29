import React, { useEffect, useState } from "react";
import axios from "axios";
export const api = axios.create({ baseURL: "/api", withCredentials: true });
api.interceptors.request.use(async (config) => {
  if (config.method !== "get")
    config.headers["X-CSRF-TOKEN"] = (await api.get("/auth/csrf")).data.token;
  return config;
});
export const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function notice(message) {
  window.dispatchEvent(new CustomEvent("toast", { detail: message }));
}
export function error(e) {
  return (
    e.response?.data?.message ||
    {
      401: "Please sign in again",
      403: "Access denied",
      400: "Check your form values",
    }[e.response?.status] ||
    "Request failed. Check your connection and try again."
  );
}
export async function act(work, done = () => {}, ask) {
  if (ask && !window.confirm(ask)) return;
  try {
    await work();
    notice("Saved successfully");
    done();
  } catch (e) {
    notice(error(e));
  }
}
export function send(path, data = {}, method = "post") {
  return api({ url: path, data, method });
}
export function useData(url) {
  const [result, set] = useState({}),
    [version, bump] = useState(0);
  const reload = () => {
    set({});
    bump((x) => x + 1);
  };
  useEffect(() => {
    let current = true;
    if (url)
      api
        .get(url)
        .then((r) => current && set({ url, data: r.data }))
        .catch((e) => current && set({ url, err: error(e) }));
    return () => {
      current = false;
    };
  }, [url, version]);
  return [
    result.url === url ? result.data : null,
    reload,
    result.url === url ? result.err : null,
  ];
}
export function Load({ err, retry }) {
  return err ? (
    <section role="alert">
      {err} <button onClick={retry}>Retry</button>
    </section>
  ) : (
    <div role="status" className="loader" />
  );
}
export function Data({ url, children }) {
  const [data, reload, err] = useData(url);
  return data ? children(data, reload) : <Load err={err} retry={reload} />;
}
export function Empty({ text = "Nothing here yet" }) {
  return <section className="empty">{text}</section>;
}
export const values = (e) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
export function Field({
  name,
  label = name,
  type = "text",
  options,
  ...extra
}) {
  return (
    <label>
      {label}
      {options ? (
        <select required name={name} {...extra}>
          {options.map((o) => (
            <option key={o.id ?? o} value={o.id ?? o}>
              {o.name ?? o}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea required name={name} {...extra} />
      ) : (
        <input required name={name} type={type} {...extra} />
      )}
    </label>
  );
}
