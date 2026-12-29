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

import { MapPin, Search, ArrowUpRight, Heart } from "lucide-react";
export function Card({ v, admin, reload }) {
  return (
    <article>
      <Ride v={v} />
      <small>
        {v.category} {v.rating && "★ " + v.rating}{" "}
        {!v.available && " • Offline"}
      </small>
      <h3>
        {v.brand} {v.name}
      </h3>
      <p>
        <MapPin />
        {v.location}
      </p>
      <div className="row">
        <strong>{money(v.daily)} / day</strong>
        <Link
          className="btn"
          to={(admin ? "/admin" : "") + "/vehicles/" + v.id}
        >
          {admin ? "Edit" : "Details"} <ArrowUpRight />
        </Link>
        {admin && (
          <button
            className="ghost"
            onClick={() =>
              act(
                () => send("/admin/vehicles/" + v.id, {}, "delete"),
                reload,
                "Delete this vehicle?",
              )
            }
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}
export function Catalog({ user, admin, page }) {
  const [filter, set] = useState({ page: 0 }),
    [past, refresh] = useData(user.id ? "/history" : null);
  function search(e) {
    const data = values(e);
    set({ ...data, page: 0 });
    if (user.id && data.q.trim())
      send("/history", { message: data.q })
        .then(refresh)
        .catch((e) => notice(error(e)));
  }
  return (
    <>
      {!page && (
        <section className="hero">
          <div>
            <small>Velora • Self-drive rentals</small>
            <h1>
              Own the road.
              <br />
              <em>Skip ownership.</em>
            </h1>
            <p>Find your next ride, by the hour or by the day.</p>
            <a href="#browse" className="btn">
              Explore fleet <ArrowUpRight />
            </a>
          </div>
          <Ride />
        </section>
      )}
      {admin && (
        <Link className="btn" to="/admin/vehicles/new">
          + Add vehicle
        </Link>
      )}
      <Data url="/categories">
        {(cats) => (
          <form
            id="browse"
            key={filter.q}
            className="panel row"
            onSubmit={search}
          >
            <input
              aria-label="Vehicle"
              name="q"
              maxLength={200}
              placeholder="Search brand or model"
              defaultValue={filter.q}
            />
            <input
              aria-label="Location"
              name="location"
              placeholder="City or station"
              defaultValue={filter.location}
            />
            <select
              aria-label="Category"
              name="category"
              defaultValue={filter.category}
            >
              <option value="0">All categories</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select aria-label="Sort" name="sort" defaultValue={filter.sort}>
              <option value="name">Name</option>
              <option value="low">Price ↑</option>
              <option value="high">Price ↓</option>
              <option value="rating">Top rated</option>
            </select>
            <button>
              <Search />
              Search
            </button>
          </form>
        )}
      </Data>
      {!!past?.length && (
        <div className="row">
          Recent:{" "}
          {past.map((h) => (
            <button
              className="ghost"
              key={h.id}
              onClick={() => set({ q: h.query, page: 0 })}
            >
              {h.query}
            </button>
          ))}
          <button
            onClick={() => act(() => send("/history", {}, "delete"), refresh)}
          >
            Clear
          </button>
        </div>
      )}
      <Data url={"/vehicles?" + new URLSearchParams({ ...filter, all: admin })}>
        {(rows, reload) => (
          <>
            {!rows.length && (
              <Empty text="No matches. Try another station or category." />
            )}
            <div className="cards">
              {rows.slice(0, 6).map((v) => (
                <Card key={v.id} {...{ v, admin, reload }} />
              ))}
            </div>
            <div className="row">
              {filter.page > 0 && (
                <button
                  onClick={() => set({ ...filter, page: filter.page - 1 })}
                >
                  Previous
                </button>
              )}
              {rows.length > 6 && (
                <button
                  onClick={() => set({ ...filter, page: filter.page + 1 })}
                >
                  Next
                </button>
              )}
            </div>
          </>
        )}
      </Data>
    </>
  );
}
function Calendar({ ranges }) {
  const [month, setMonth] = useState(() =>
    new Date(Date.now() + 19800000).toISOString().slice(0, 7),
  );
  const [year, number] = month.split("-").map(Number);
  if (!number)
    return (
      <input
        aria-label="Availability month"
        type="month"
        onChange={(e) => setMonth(e.target.value)}
      />
    );
  return (
    <div>
      <input
        aria-label="Availability month"
        type="month"
        value={month}
        onChange={(e) => setMonth(e.target.value)}
      />
      <div className="grid grid-cols-7 text-center gap-1 my-3">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
          <small key={day}>{day}</small>
        ))}
        {Array.from(
          { length: new Date(year, number, 0).getDate() },
          (_, index) => {
            const day = month + "-" + String(index + 1).padStart(2, "0");
            const reserved = ranges.some(
              (r) =>
                r.pickup < day + "T24:00" &&
                r.dropoff.slice(0, 16) > day + "T00:00",
            );
            return (
              <span
                key={day}
                title={reserved ? "Has reservations" : "Open"}
                className={reserved ? "rounded-md bg-pink-500/40" : ""}
                style={
                  index === 0
                    ? {
                        gridColumnStart:
                          new Date(year, number - 1, 1).getDay() + 1,
                      }
                    : undefined
                }
              >
                {index + 1}
              </span>
            );
          },
        )}
      </div>
      <p>Highlighted days have reserved hours.</p>
    </div>
  );
}
const atStation = (time) => Date.parse(time + "+05:30");
export function Quote({ v, start, end }) {
  const hours = Math.ceil((atStation(end) - atStation(start)) / 3600000);
  if (!(hours > 0 && hours <= 8760))
    return <p>Choose a rental of up to 365 days.</p>;
  const busy = v.calendar.some(
    (b) =>
      atStation(start) < atStation(b.dropoff) &&
      atStation(end) > atStation(b.pickup),
  );
  return busy ? (
    <p>Already booked for those times</p>
  ) : (
    <>
      <strong>
        {hours} billable hours •{" "}
        {money(
          Math.floor(hours / 24) * v.daily +
            Math.min((hours % 24) * v.hourly, v.daily),
        )}
      </strong>
      <button>Confirm booking</button>
    </>
  );
}
export function Details({ user, id }) {
  const [start, a] = useState(""),
    [end, b] = useState(""),
    [image, show] = useState(0),
    nav = useNavigate();
  function book(e) {
    const data = values(e);
    act(
      () => send("/bookings", { ...data, vehicleId: id }),
      () => nav("/bookings"),
      "Reserve this vehicle?",
    );
  }
  return (
    <Data url={"/vehicles/" + id}>
      {(v) => (
        <div className="columns">
          <section>
            <Ride v={{ ...v, image: v.images[image] }} />
            <div className="row">
              {v.images.map((url, i) => (
                <button key={i} onClick={() => show(i)}>
                  Image {i + 1}
                </button>
              ))}
            </div>
            <h2>
              {v.brand} {v.name} {v.model}
            </h2>
            <small>
              {v.category} · {v.fuel} · {v.transmission} · {v.seats} seats
            </small>
            <p>{v.description}</p>
            {user.id && (
              <Data url="/wishlist">
                {(list, reload) => {
                  const saved = list.some((w) => w.id === v.id);
                  return (
                    <button
                      className="ghost"
                      onClick={() =>
                        act(
                          () =>
                            send(
                              "/wishlist/" + id,
                              {},
                              saved ? "delete" : "post",
                            ),
                          reload,
                        )
                      }
                    >
                      <Heart />
                      {saved ? "Remove favorite" : "Save to wishlist"}
                    </button>
                  );
                }}
              </Data>
            )}
            <h3>Customer reviews</h3>
            <Data url={"/vehicles/" + id + "/reviews"}>
              {(rows) =>
                rows.length ? (
                  rows.map((r) => (
                    <p key={r.id}>
                      ★ {r.rating} · {r.author}: {r.message}
                    </p>
                  ))
                ) : (
                  <Empty text="No reviews yet" />
                )
              }
            </Data>
          </section>
          <form className="panel" onSubmit={book}>
            <h3>
              {money(v.hourly)} / hour · {money(v.daily)} / day
            </h3>
            <small>Availability calendar • India time</small>
            <Calendar ranges={v.calendar} />
            {v.calendar.length ? (
              v.calendar.map((r, i) => (
                <p key={i}>
                  Reserved: {r.pickup.replace("T", " ")} →{" "}
                  {r.dropoff.replace("T", " ")}
                </p>
              ))
            ) : (
              <p>No reserved dates</p>
            )}
            {!v.available ? (
              <p>Unavailable</p>
            ) : user.id ? (
              <>
                <Field
                  name="location"
                  label="Pickup station"
                  options={[v.location]}
                />
                <Field
                  name="pickup"
                  type="datetime-local"
                  onChange={(e) => a(e.target.value)}
                />
                <Field
                  name="dropoff"
                  label="Return"
                  type="datetime-local"
                  onChange={(e) => b(e.target.value)}
                />
                <Field
                  name="method"
                  label="Payment"
                  options={["CASH", "ONLINE"]}
                />
                <Quote {...{ v, start, end }} />
              </>
            ) : (
              <Link
                className="btn"
                to="/login"
                onClick={() => (sessionStorage.next = location.pathname)}
              >
                Sign in to reserve
              </Link>
            )}
          </form>
        </div>
      )}
    </Data>
  );
}
export function Editor({ id }) {
  const nav = useNavigate(),
    fresh = id === "new";
  function save(e) {
    const data = values(e);
    data.available = !!data.available;
    data.images = data.images.split(/\s+/).filter(Boolean);
    act(
      () =>
        send(
          "/admin/vehicles" + (fresh ? "" : "/" + id),
          data,
          fresh ? "post" : "put",
        ),
      () => nav("/admin/vehicles"),
    );
  }
  const form = (v) => (
    <Data url="/categories">
      {(cats) => (
        <form className="panel" onSubmit={save}>
          <h2>{fresh ? "Add" : "Edit"} vehicle</h2>
          <div className="cards">
            {[
              "name",
              "brand",
              "model",
              "registration",
              "fuel",
              "transmission",
              "location",
              "seats",
              "daily",
              "hourly",
            ].map((n, i) => (
              <Field
                key={n}
                name={n}
                type={i >= 7 ? "number" : "text"}
                step={i > 7 ? 0.01 : 1}
                defaultValue={v[n]}
              />
            ))}
            <Field
              name="category_id"
              label="Category"
              options={cats}
              defaultValue={v.category_id}
            />
          </div>
          <Field
            type="textarea"
            name="description"
            defaultValue={v.description}
          />
          <Field
            type="textarea"
            name="images"
            required={false}
            label="HTTPS images (one URL per line)"
            defaultValue={v.images?.join("\n")}
          />
          <Field
            name="available"
            type="checkbox"
            required={false}
            defaultChecked={fresh || !!v.available}
          />
          <button>Save vehicle</button>
        </form>
      )}
    </Data>
  );
  return fresh ? form({}) : <Data url={"/vehicles/" + id}>{form}</Data>;
}
