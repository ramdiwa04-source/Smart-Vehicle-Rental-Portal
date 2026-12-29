import React, { useState, useEffect } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useLocation,
  NavLink,
  Navigate,
} from "react-router-dom";
import {
  api,
  act,
  send,
  notice,
  money,
  values,
  Data,
  Empty,
  Field,
  useData,
  Load,
  error,
} from "./api";
import Ride from "./Ride";

import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import {
  CarFront,
  LayoutDashboard,
  Heart,
  Users,
  Settings,
  LifeBuoy,
  Star,
  Wallet,
  CalendarDays,
  Bell,
  User,
  History,
  ChartColumn,
  Tags,
  Compass,
  Search,
  LogOut,
  FileText,
  Sun,
  Moon,
  Menu,
} from "lucide-react";
import { Catalog, Details, Editor } from "./Fleet";
import { Trips, Overview } from "./Trips";
import Community from "./Community";
import "@fontsource-variable/manrope";
import "./style.css";
const customer = {
  dashboard: ["Overview", LayoutDashboard],
  search: ["Search", Search],
  vehicles: ["Browse fleet", CarFront],
  bookings: ["My bookings", CalendarDays],
  history: ["Booking history", History],
  payments: ["Payments", Wallet],
  reviews: ["My reviews", Star],
  wishlist: ["Wishlist", Heart],
  notifications: ["Notifications", Bell],
  profile: ["Profile", User],
  settings: ["Settings", Settings],
  tickets: ["Help & support", LifeBuoy],
};
const staff = {
  dashboard: ["Overview", LayoutDashboard],
  users: ["Users", Users],
  vehicles: ["Vehicles", CarFront],
  categories: ["Categories", Tags],
  bookings: ["Bookings", CalendarDays],
  payments: ["Payments", Wallet],
  reviews: ["Reviews", Star],
  tickets: ["Support", LifeBuoy],
  reports: ["Reports", FileText],
  revenue: ["Revenue", ChartColumn],
  trends: ["Booking trends", History],
  settings: ["System settings", Settings],
};
function Toast() {
  const [msg, set] = useState("");
  useEffect(() => {
    let timer;
    window.addEventListener("toast", (e) => {
      set(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => set(""), 4000);
    });
  }, []);
  return (
    msg && (
      <div role="status" className="toast">
        {msg}
      </div>
    )
  );
}
function Access({ page, reload }) {
  const nav = useNavigate(),
    register = page === "register",
    forgot = page === "forgot",
    reset = page === "reset";
  function submit(e) {
    const data = values(e);
    act(
      async () => {
        await send("/auth/" + page, { ...data, token: location.hash.slice(1) });
        if (register)
          await send("/auth/login", {
            email: data.email,
            password: data.password,
          });
      },
      () => {
        if (forgot) notice("Check your inbox if your account exists");
        reload();
        nav(
          forgot || reset
            ? "/login"
            : sessionStorage.getItem("next") || "/dashboard",
          { replace: true },
        );
        sessionStorage.removeItem("next");
      },
    );
  }
  return (
    <form className="panel narrow" onSubmit={submit}>
      <h2>
        {
          {
            login: "Welcome back",
            register: "Create account",
            forgot: "Recover account",
            reset: "Set password",
          }[page]
        }
      </h2>
      {register && <Field name="name" maxLength={100} />}
      {!reset && <Field name="email" type="email" />}
      {!forgot && (
        <Field name="password" type="password" minLength={8} maxLength={72} />
      )}
      <button>
        {forgot
          ? "Send recovery link"
          : reset
            ? "Update password"
            : register
              ? "Register"
              : "Sign in"}
      </button>
      {page === "login" && <Link to="/forgot">Forgot password?</Link>}
      <Link to={register || forgot ? "/login" : "/register"}>
        {register || forgot ? "Sign in" : "Create account"}
      </Link>
    </form>
  );
}
function App() {
  const [user, reload, err] = useData("/auth/me"),
    [open, toggle] = useState(false);
  const [theme, set] = useState(localStorage.theme || "dark");
  const { pathname } = useLocation(),
    nav = useNavigate();
  useEffect(() => {
    localStorage.theme = theme;
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    toggle(false);
    scrollTo(0, 0);
  }, [pathname]);
  if (!user) return <Load err={err} retry={reload} />;
  const logged = !!user.id,
    admin = pathname.startsWith("/admin/"),
    items = admin ? staff : customer,
    prefix = admin ? "/admin/" : "/";
  const [page, id] = pathname.slice(prefix.length).split("/");
  const switcher = (
    <button
      className="ghost"
      onClick={() => set(theme === "dark" ? "light" : "dark")}
    >
      {theme === "dark" ? <Sun /> : <Moon />}{" "}
      {theme === "dark" ? "Light" : "Dark"} mode
    </button>
  );
  let view;
  if (admin && user.role !== "ADMIN")
    return <Navigate to={logged ? "/dashboard" : "/login"} replace />;
  const props = { user, page, id, reload, admin, prefix, switcher };
  if (["login", "register", "forgot", "reset"].includes(page))
    view = logged ? <Navigate to="/dashboard" /> : <Access {...props} />;
  else if (page === "vehicles" && id && !admin) view = <Details {...props} />;
  else if (admin && page === "vehicles" && id) view = <Editor id={id} />;
  else if (["", "vehicles", "search"].includes(page))
    view = <Catalog {...props} />;
  else if (page === "about")
    view = (
      <section className="hero">
        <div>
          <small>About Velora</small>
          <h1>More ways to move.</h1>
          <p>
            From city scooters to weekend SUVs, compare local vehicles, reserve
            by the hour or day and collect at your selected station.
          </p>
          <Link className="btn" to="/vehicles">
            Explore vehicles
          </Link>
        </div>
        <Ride />
      </section>
    );
  else if (page === "contact")
    view = (
      <form
        className="panel narrow"
        onSubmit={(e) => {
          const form = e.currentTarget,
            data = values(e);
          act(
            () => send("/contact", data),
            () => {
              form.reset();
              notice("Message sent to support");
            },
          );
        }}
      >
        <h2>Contact us</h2>
        <Field type="email" name="email" />
        <Field name="message" type="textarea" />
        <button>Send message</button>
      </form>
    );
  else if (!logged) return <Navigate to="/login" />;
  else if (["bookings", "history", "payments"].includes(page))
    view = <Trips {...props} />;
  else if (["dashboard", "revenue", "trends", "reports"].includes(page))
    view = <Overview {...props} />;
  else if (items[page]) view = <Community {...props} />;
  else view = <Empty text="Page not found" />;
  return (
    <>
      <header>
        <Link className="logo" to="/">
          <Compass />
          Velora
        </Link>
        {logged ? (
          <>
            <button
              className="mobile ghost"
              aria-label="Menu"
              onClick={() => toggle(!open)}
            >
              <Menu />
            </button>
            {user.role === "ADMIN" && (
              <Link to={admin ? "/dashboard" : "/admin/dashboard"}>
                {admin ? "Customer" : "Admin"}
              </Link>
            )}
            <Link to="/profile">{user.name}</Link>
            <button
              className="ghost"
              aria-label="Sign out"
              onClick={() =>
                act(
                  () => send("/auth/logout"),
                  () => {
                    reload();
                    nav("/");
                  },
                )
              }
            >
              <LogOut />
            </button>
          </>
        ) : (
          <>
            <NavLink to="/vehicles">Fleet</NavLink>
            <NavLink to="/about">About</NavLink>
            <NavLink to="/contact">Contact</NavLink>
            <Link className="btn" to="/login">
              Sign in
            </Link>
          </>
        )}
      </header>
      <div className={logged ? "shell" : ""}>
        {logged && (
          <aside className={open ? "open" : ""}>
            {Object.entries(items).map(([path, [name, Icon]]) => (
              <NavLink key={path} to={prefix + path}>
                <Icon />
                {name}
              </NavLink>
            ))}
          </aside>
        )}
        <main key={pathname}>
          {items[page] && !id && <h2>{items[page][0]}</h2>}
          {view}
        </main>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Toast />
    <App />
  </BrowserRouter>,
);
