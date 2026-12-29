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

async function checkout(id, reload) {
  try {
    if (!window.Razorpay)
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://checkout.razorpay.com/v1/checkout.js";
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    const { data } = await send("/payments/create-order", { bookingId: id });
    new window.Razorpay({
      ...data,
      name: "Velora",
      handler: (proof) =>
        act(
          () => send("/payments/verify", { bookingId: id, ...proof }),
          reload,
        ),
    }).open();
  } catch (e) {
    notice(error(e));
  }
}
function Trip({ b, admin, reload, page }) {
  const payment = page === "payments";
  const options = {
    Pending: ["Confirmed", "Rejected"],
    Confirmed: ["Active", "Cancelled"],
    Active: ["Completed"],
  };
  const change = (path, message) =>
    act(
      () => send(path, { message }, "put"),
      reload,
      "Confirm " + message + "?",
    );
  return (
    <article>
      <small>
        #{b.id} · {b.status} {admin && " • Customer #" + b.user_id}
      </small>
      <h3>
        {b.name} · {money(b.amount)}
      </h3>
      <p>
        {b.location} · {b.pickup.replace("T", " ")} →{" "}
        {b.dropoff.replace("T", " ")}
      </p>
      <p>
        {b.method} · {b.payment} {b.transaction_id}{" "}
        {b.refund && " • Refund: " + b.refund}
      </p>
      <div className="row">
        {admin ? (
          <>
            {!payment &&
              options[b.status]?.map((next) => (
                <button
                  key={next}
                  onClick={() => change("/admin/bookings/" + b.id, next)}
                >
                  {next}
                </button>
              ))}
            {b.method === "CASH" && b.payment === "Due" && (
              <button
                onClick={() =>
                  change("/admin/payments/" + b.id + "/cash", "cash received")
                }
              >
                Record cash
              </button>
            )}
            {b.refund && b.payment === "Paid" && (
              <button
                onClick={() =>
                  change(
                    "/admin/payments/" + b.id + "/refund",
                    b.method === "CASH" ? "cash returned" : "refund request",
                  )
                }
              >
                {b.method === "CASH"
                  ? "Record cash return"
                  : "Process / refresh refund"}
              </button>
            )}
          </>
        ) : (
          <>
            <a
              className="btn"
              download={"velora-" + b.id + ".pdf"}
              href={"/api/bookings/" + b.id + "/invoice"}
            >
              {b.payment === "Paid" ? "Receipt" : "Invoice"} PDF
            </a>
            {b.payment === "Due" && b.method === "ONLINE" && (
              <button onClick={() => checkout(b.id, reload)}>Pay online</button>
            )}
            {["Pending", "Confirmed"].includes(b.status) && (
              <button
                className="ghost"
                onClick={() =>
                  change("/bookings/" + b.id + "/cancel", "cancellation")
                }
              >
                Cancel
              </button>
            )}
          </>
        )}
      </div>
      {!admin && b.status === "Completed" && !payment && (
        <details>
          <summary>Write or update review</summary>
          <form
            onSubmit={(e) => {
              const data = values(e);
              act(() => send("/reviews", { ...data, vehicleId: b.vehicle_id }));
            }}
          >
            <Field name="rating" options={[5, 4, 3, 2, 1]} />
            <Field name="message" />
            <button>Save review</button>
          </form>
        </details>
      )}
    </article>
  );
}
export function Trips({ admin, page }) {
  const type = page === "payments" ? "payments" : "bookings";
  return (
    <Data url={admin ? "/admin/" + type : "/" + type + "/my"}>
      {(rows, reload) => {
        const list = rows.filter(
          (b) =>
            admin ||
            type === "payments" ||
            (page === "history") ===
              ["Completed", "Rejected", "Cancelled"].includes(b.status),
        );
        return list.length ? (
          list.map((b) => <Trip key={b.id} {...{ admin, b, page, reload }} />)
        ) : (
          <Empty />
        );
      }}
    </Data>
  );
}
function Stats({ data }) {
  return (
    <div className="cards">
      {Object.entries(data).map(([name, n]) => (
        <article key={name}>
          <small>{name}</small>
          <h2>{name === "revenue" ? money(n) : n}</h2>
        </article>
      ))}
    </div>
  );
}
function Chart({ name, rows }) {
  const [selected, set] = useState(null),
    max = Math.max(...rows.map((r) => r.total));
  return (
    <article>
      <h3>{name}</h3>
      {!rows.length ? (
        <Empty text="No activity yet" />
      ) : (
        rows.map((r) => (
          <button
            key={r.label}
            className="bar"
            style={{ "--amount": (100 * r.total) / max + "%" }}
            onClick={() => set(r)}
          >
            {r.label} <b>{r.total}</b>
          </button>
        ))
      )}
      {selected && (
        <p>
          {selected.label}:{" "}
          {(
            (selected.total * 100) /
            rows.reduce((n, r) => n + Number(r.total), 0)
          ).toFixed(1)}
          % of total
        </p>
      )}
    </article>
  );
}
export function Overview({ admin, page, user }) {
  if (!admin)
    return (
      <Data url="/bookings/my">
        {(rows) => (
          <>
            <h3>Welcome, {user.name}</h3>
            <Stats
              data={{
                total: rows.length,
                ...Object.fromEntries(
                  ["Pending", "Active", "Completed"].map((s) => [
                    s,
                    rows.filter((b) => b.status === s).length,
                  ]),
                ),
              }}
            />
            <h3>Recent activity</h3>
            <Data url="/notifications">
              {(list) =>
                list.length ? (
                  list
                    .slice(0, 5)
                    .map((n) => <article key={n.id}>{n.message}</article>)
                ) : (
                  <Empty />
                )
              }
            </Data>
          </>
        )}
      </Data>
    );
  return (
    <Data url={page === "dashboard" ? "/admin/dashboard" : "/admin/analytics"}>
      {(d) => (
        <>
          <Stats data={d.totals} />
          {page === "reports" && (
            <a
              download="velora.csv"
              className="btn"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(
                  [
                    "Metric,Period,Value",
                    ...Object.entries(d.totals).map(
                      ([k, n]) => k + ",All," + n,
                    ),
                    ...["revenue", "bookings", "availability"].flatMap((k) =>
                      d[k].map((r) => [k, r.label, r.total].join(",")),
                    ),
                  ].join("\n"),
                )
              }
            >
              Download CSV report
            </a>
          )}
          {page !== "trends" && (
            <Chart name="Monthly revenue (INR)" rows={d.revenue} />
          )}
          {page !== "revenue" && (
            <Chart name="Monthly bookings" rows={d.bookings} />
          )}
          {page === "dashboard" && (
            <Chart name="Availability now" rows={d.availability} />
          )}
        </>
      )}
    </Data>
  );
}
