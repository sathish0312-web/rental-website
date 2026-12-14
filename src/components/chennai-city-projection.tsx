type ChennaiCityProjectionProps = {
  className?: string;
};

const towers = [
  { x: 112, y: 298, width: 82, height: 184 },
  { x: 211, y: 238, width: 106, height: 244 },
  { x: 338, y: 322, width: 74, height: 160 },
  { x: 430, y: 187, width: 112, height: 295 },
  { x: 561, y: 267, width: 88, height: 215 },
  { x: 674, y: 218, width: 126, height: 264 },
  { x: 824, y: 313, width: 76, height: 169 },
  { x: 916, y: 254, width: 98, height: 228 },
];

export function ChennaiCityProjection({
  className = "",
}: ChennaiCityProjectionProps) {
  return (
    <div
      aria-hidden="true"
      className={`city-projection ${className}`.trim()}
    >
      <div className="city-projection__plane">
        <svg
          className="city-projection__art"
          viewBox="0 0 1200 740"
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
        >
          <defs>
            <linearGradient id="city-sky" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0" stopColor="#0b1c2a" />
              <stop offset="0.58" stopColor="#153747" />
              <stop offset="1" stopColor="#315864" />
            </linearGradient>
            <linearGradient id="city-horizon" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#efb868" stopOpacity="0" />
              <stop offset="1" stopColor="#efb868" stopOpacity="0.38" />
            </linearGradient>
            <linearGradient id="city-water" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1c5260" />
              <stop offset="1" stopColor="#0a1a29" />
            </linearGradient>
            <linearGradient id="tower-face" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#193d4a" />
              <stop offset="0.54" stopColor="#36606a" />
              <stop offset="1" stopColor="#112b3b" />
            </linearGradient>
            <radialGradient id="city-glow">
              <stop offset="0" stopColor="#f1bc72" stopOpacity="0.72" />
              <stop offset="1" stopColor="#f1bc72" stopOpacity="0" />
            </radialGradient>
            <pattern
              id="tower-windows"
              width="17"
              height="21"
              patternUnits="userSpaceOnUse"
            >
              <rect x="4" y="5" width="3" height="6" fill="#eabf7d" opacity="0.62" />
              <rect x="11" y="5" width="2" height="6" fill="#93b9b6" opacity="0.46" />
            </pattern>
            <pattern
              id="city-grid"
              width="72"
              height="52"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M72 0H0V52"
                fill="none"
                stroke="#91c5bf"
                strokeOpacity="0.22"
                strokeWidth="1"
              />
              <circle cx="0" cy="0" r="2" fill="#f3c27b" fillOpacity="0.62" />
            </pattern>
          </defs>

          <rect width="1200" height="740" fill="url(#city-sky)" />
          <circle cx="903" cy="267" r="206" fill="url(#city-glow)" />
          <path
            d="M0 436C160 416 254 431 372 421S603 399 726 420s204 5 298-9 135-7 176 0v88H0Z"
            fill="url(#city-horizon)"
          />

          <g opacity="0.34" fill="#aac5bb">
            <path d="M38 364h44v116H38zM80 343h18v137H80zM100 385h31v95h-31z" />
            <path d="M324 369h35v111h-35zM368 345h21v135h-21zM401 379h24v101h-24z" />
            <path d="M801 382h26v98h-26zM1030 351h34v129h-34zM1072 378h24v102h-24z" />
          </g>

          <g>
            {towers.map((tower, index) => (
              <g key={tower.x}>
                <path
                  d={`M${tower.x} ${tower.y + 16}l${tower.width * 0.18} -16h${tower.width * 0.82}v${tower.height}h-${tower.width}z`}
                  fill="url(#tower-face)"
                  stroke="#82b7b0"
                  strokeOpacity="0.5"
                />
                <path
                  d={`M${tower.x + 8} ${tower.y + 30}h${tower.width - 16}v${tower.height - 44}h-${tower.width - 16}z`}
                  fill="url(#tower-windows)"
                  opacity={index % 2 === 0 ? 0.72 : 0.46}
                />
                <path
                  d={`M${tower.x + tower.width * 0.18} ${tower.y + 3}v${tower.height - 4}`}
                  stroke="#b5d1c5"
                  strokeOpacity="0.2"
                />
                <path
                  d={`M${tower.x - 4} ${tower.y + tower.height}h${tower.width + 8}`}
                  stroke="#e9b873"
                  strokeOpacity="0.78"
                  strokeWidth="2"
                />
              </g>
            ))}
          </g>

          <g className="city-projection__lighthouse">
            <path d="M1072 341h26v141h-26z" fill="#d5c6a6" />
            <path d="M1067 341h36l-9-24h-18z" fill="#f2c578" />
            <path d="M1072 366h26" stroke="#264959" strokeWidth="8" />
            <path
              d="M1085 316v-33m-16 5 16-14 16 14"
              fill="none"
              stroke="#f2c578"
              strokeWidth="3"
            />
            <path
              d="M1095 330 1190 294M1095 330l105 12"
              stroke="#f2c578"
              strokeOpacity="0.26"
              strokeWidth="2"
            />
          </g>

          <path
            d="M0 479c143-20 247 7 367-4 122-12 204-37 324-18 126 21 240-5 334-20 78-13 128-7 175 4v299H0z"
            fill="url(#city-water)"
          />
          <path
            d="M0 486c143-20 247 7 367-4 122-12 204-37 324-18 126 21 240-5 334-20 78-13 128-7 175 4"
            fill="none"
            stroke="#e7b66f"
            strokeOpacity="0.9"
            strokeWidth="3"
          />

          <g className="city-projection__street-grid">
            <path
              d="M592 484 162 740m430-256L395 740m197-256L602 740m-10-256 208 256m-208-256 419 256M0 565h1200M0 625h1200M0 684h1200"
              fill="none"
              stroke="#9bd1c4"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <path
              d="M0 506h1200v234H0z"
              fill="url(#city-grid)"
              opacity="0.6"
            />
          </g>

          <g className="city-projection__route">
            <path
              d="M170 656c134-102 221 30 339-91s211 42 310-62 162 1 257-77"
              fill="none"
              stroke="#ffd28b"
              strokeWidth="3"
              strokeDasharray="9 13"
            />
            <circle cx="170" cy="656" r="7" fill="#ffd28b" />
            <circle cx="509" cy="565" r="7" fill="#ffd28b" />
            <circle cx="819" cy="503" r="7" fill="#ffd28b" />
            <circle cx="1076" cy="426" r="7" fill="#ffd28b" />
          </g>

          <g fill="#f4cb8a">
            <circle cx="145" cy="540" r="2" />
            <circle cx="277" cy="594" r="2" />
            <circle cx="693" cy="533" r="2" />
            <circle cx="947" cy="580" r="2" />
            <circle cx="1087" cy="624" r="2" />
          </g>
        </svg>
      </div>
      <span className="city-projection__beam" />
      <span className="city-projection__marker city-projection__marker--one" />
      <span className="city-projection__marker city-projection__marker--two" />
      <span className="city-projection__marker city-projection__marker--three" />
    </div>
  );
}
