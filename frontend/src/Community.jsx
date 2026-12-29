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

import { Card } from "./Fleet";
function Message({
  title,
  url,
  method = "post",
  done,
  initial = "",
  max = 3000,
}) {
  return (
    <form
      className="row"
      onSubmit={(e) => {
        const form = e.currentTarget,
          data = values(e);
        act(
          () => send(url, data, method),
          () => {
            form.reset();
            done?.();
          },
        );
      }}
    >
      <input
        name="message"
        aria-label={title}
        placeholder={title}
        required
        maxLength={max}
        defaultValue={initial}
      />
      <button>{title}</button>
    </form>
  );
}
export default function Community({
  page,
  admin,
  user,
  prefix,
  reload,
  switcher,
}) {
  const url = prefix + page;
  if (page === "profile")
    return (
      <article>
        <h3>{user.email}</h3>
        <Message
          title="Update name"
          url={url}
          initial={user.name}
          max={100}
          done={reload}
          method="put"
        />
      </article>
    );
  if (page === "settings")
    return (
      <section>
        {switcher}
        {admin ? (
          <>
            <h3>Announcements</h3>
            <Message title="Broadcast to all" url="/admin/announcements" />
            <Data url={url}>
              {(s, refresh) => (
                <button
                  onClick={() =>
                    act(
                      () =>
                        send(
                          url + "?booking=" + (s.content !== "true"),
                          {},
                          "put",
                        ),
                      refresh,
                      "Change booking availability?",
                    )
                  }
                >
                  {s.content === "true" ? "Pause" : "Resume"} new bookings
                </button>
              )}
            </Data>
          </>
        ) : (
          <Link to="/dashboard"> Back to overview</Link>
        )}
      </section>
    );
  return (
    <Data url={page === "categories" ? "/categories" : url}>
      {(rows, refresh) => (
        <>
          {page === "categories" && (
            <Message title="Add category" url={url} max={80} done={refresh} />
          )}
          {page === "tickets" && !admin && (
            <Message title="Open support ticket" url={url} done={refresh} />
          )}
          {page === "notifications" && rows.some((n) => !n.seen) && (
            <button onClick={() => act(() => send(url, {}, "put"), refresh)}>
              Mark all read
            </button>
          )}
          {!rows.length && <Empty />}
          {rows.map((r) => {
            const path = url + "/" + r.id;
            if (page === "wishlist") return <Card key={r.id} v={r} />;
            return (
              <article key={r.id}>
                {page === "categories" && (
                  <Message
                    title="Rename"
                    url={path}
                    initial={r.name}
                    max={80}
                    method="put"
                    done={refresh}
                  />
                )}
                {page === "users" && (
                  <>
                    <h3>
                      {r.name} · {r.role}
                    </h3>
                    <p>{r.email}</p>
                    {r.role === "USER" && (
                      <button
                        onClick={() =>
                          act(
                            () => send(path, {}, "put"),
                            refresh,
                            "Change account access?",
                          )
                        }
                      >
                        {r.enabled ? "Suspend" : "Restore"}
                      </button>
                    )}
                  </>
                )}
                {page === "notifications" && (
                  <small>
                    {!r.seen && "New • "}
                    {new Date(r.created_at).toLocaleString()}
                  </small>
                )}
                {page === "reviews" && (
                  <h3>
                    {r.vehicle} · ★ {r.rating} · {r.author}
                  </h3>
                )}
                {page === "tickets" && (
                  <small>
                    #{r.id} · {r.email}
                  </small>
                )}
                <p>{r.message}</p>
                {r.reply && <p>Support: {r.reply}</p>}
                {page === "tickets" && admin && (
                  <Message
                    title="Reply"
                    method="put"
                    done={refresh}
                    url={path}
                  />
                )}
                {["categories", "reviews"].includes(page) && (
                  <button
                    className="ghost"
                    onClick={() =>
                      act(
                        () => send(path, {}, "delete"),
                        refresh,
                        "Delete entry?",
                      )
                    }
                  >
                    Delete
                  </button>
                )}
              </article>
            );
          })}
        </>
      )}
    </Data>
  );
}
