import React, { useId } from "react";
export default function Ride({ v = {} }) {
  const id = useId(),
    paint = "url(#" + id + ")";
  if (v.image) return <img className="ride" alt={v.name} src={v.image} />;
  const bike = v.seats === 2,
    suv = v.category === "SUV";
  return (
    <svg
      className="ride"
      viewBox="0 0 560 265"
      role="img"
      aria-label={v.name || "Velora coupe"}
    >
      <defs>
        <linearGradient id={id} x2="0.18" y2="1">
          {[
            "#ffffff",
            v.id % 2 ? "#56dcff" : "#b8a5ff",
            v.id % 2 ? "#207cc7" : "#714cf5",
            "#151537",
            "#060821",
          ].map((color, i) => (
            <stop key={i} offset={i / 4} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <ellipse cx="280" cy="220" rx="248" ry="15" fill="#08041e" opacity=".6" />
      {[bike ? 161 : 130, bike ? 392 : 433].map((x) => (
        <g key={x} transform={"translate(" + x + " 184)"}>
          <circle r="45" fill="#090c20" stroke="#342f52" strokeWidth="6" />
          <circle r="31" stroke="#bcb7eb" strokeWidth="3" fill="#17162a" />
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              transform={"rotate(" + i * 36 + ")"}
              d="M-4 0L-2 -30H6L2 0"
              fill="#756fa3"
            />
          ))}
          <circle r="9" fill="#14142b" stroke="#d5dbff" />
        </g>
      ))}
      {bike ? (
        <>
          <path
            d="M161 184L254 168 313 99 221 131Z M392 184L326 53H294"
            fill="none"
            stroke="#aea5d6"
            strokeWidth="11"
          />
          <path
            fill={paint}
            d="M123 89L222 107Q270 56 326 94L310 125 272 175H211L199 131Z M338 77L361 65 371 98 349 103Z"
          />
          <path d="M120 85L239 105 229 119 129 100Z" fill="#11132a" />
        </>
      ) : (
        <>
          <path
            fill={paint}
            stroke="#c8c1ff"
            strokeWidth="2"
            d={
              suv
                ? "M35 181L42 77Q58 49 101 49H306L397 111 515 130 529 193H487Q432 58 379 194H184Q130 58 77 194Z"
                : "M28 175L44 117 130 99Q244 15 380 104Q513 115 536 156L525 188 488 193C482 108 387 111 378 193H184C179 112 83 108 76 192L32 187Z"
            }
          />
          <path
            d={suv ? "M66 68H303L370 111H64Z" : "M153 102Q247 35 357 105Z"}
            fill="#111831"
          />
          <path
            d="M249 61L240 106H261Z M331 102L303 70 354 104"
            fill="#6f6aa5"
          />
          <path
            d="M41 146L407 124 201 151 339 163 181 171Q159 99 41 146"
            fill="#fff"
            opacity=".22"
          />
          <path d="M474 133L523 144 532 157 495 152Z" fill="#b0faff" />
          <path d="M42 125L85 127 76 137H39" fill="#ff476b" />
          <path
            d="M184 191L372 188M276 120h24"
            stroke="#c4bcff"
            strokeWidth="4"
          />
        </>
      )}
    </svg>
  );
}
