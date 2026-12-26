const STARS = Array.from({ length: 92 }, (_, i) => {
  const x = (i * 197.3 + 43) % 1600;
  const y = (i * 83.7 + 29) % 610;
  const r = 0.5 + ((i * 37) % 13) / 10;
  const delay = ((i * 53) % 9) * 0.6;
  const duration = 3 + ((i * 29) % 7) * 0.5;
  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), r: Number(r.toFixed(2)), delay, duration, bright: i % 9 === 0 };
});

const BRIGHT_STARS = [
  [176, 92],
  [342, 168],
  [502, 58],
  [694, 236],
  [768, 96],
  [910, 190],
  [1050, 62],
  [1420, 70],
  [1532, 300],
  [118, 336],
  [620, 388],
  [970, 312],
];

/** 封面场景：全部为可缩放矢量绘制的占位美术，后续可整体换成正式封面图。 */
export function CoverScene({ motion }: { motion: boolean }) {
  return (
    <div className={`cover-scene ${motion ? 'has-motion' : 'no-motion'}`} aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="cover-sky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#03060f" />
            <stop offset=".38" stopColor="#081226" />
            <stop offset=".7" stopColor="#15102c" />
            <stop offset="1" stopColor="#27101f" />
          </linearGradient>
          <radialGradient id="cover-glow-moon" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#ffe6a8" stopOpacity=".55" />
            <stop offset=".35" stopColor="#c99a5c" stopOpacity=".2" />
            <stop offset="1" stopColor="#1b1530" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cover-glow-loom" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#f4b867" stopOpacity=".42" />
            <stop offset=".5" stopColor="#b0603a" stopOpacity=".15" />
            <stop offset="1" stopColor="#160c12" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cover-glow-left" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#244d78" stopOpacity=".32" />
            <stop offset="1" stopColor="#07111f" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cover-moon-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3cf" />
            <stop offset=".55" stopColor="#edc780" />
            <stop offset="1" stopColor="#c08a4a" />
          </linearGradient>
          <linearGradient id="cover-thread" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#f7d38b" stopOpacity=".1" />
            <stop offset=".45" stopColor="#f8d68f" stopOpacity=".95" />
            <stop offset="1" stopColor="#fff1c4" stopOpacity=".25" />
          </linearGradient>
          <linearGradient id="cover-wood" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#140b0b" />
            <stop offset=".45" stopColor="#4a2a1c" />
            <stop offset=".7" stopColor="#75452a" />
            <stop offset="1" stopColor="#281410" />
          </linearGradient>
          <linearGradient id="cover-cloth" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3d1428" />
            <stop offset=".5" stopColor="#17213b" />
            <stop offset="1" stopColor="#541d2a" />
          </linearGradient>
          <linearGradient id="cover-left-shade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#02040b" stopOpacity=".86" />
            <stop offset=".36" stopColor="#03060e" stopOpacity=".62" />
            <stop offset=".68" stopColor="#05060f" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="cover-bottom-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset=".55" stopColor="#02030a" stopOpacity="0" />
            <stop offset="1" stopColor="#02030a" stopOpacity=".78" />
          </linearGradient>
          <radialGradient id="cover-vignette" cx=".5" cy=".45" r=".75">
            <stop offset=".55" stopColor="#02030a" stopOpacity="0" />
            <stop offset="1" stopColor="#02030a" stopOpacity=".7" />
          </radialGradient>
          <filter id="cover-blur-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="8" />
          </filter>
          <filter id="cover-blur-tiny" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        </defs>

        <rect width="1600" height="900" fill="url(#cover-sky)" />
        <ellipse cx="1230" cy="250" rx="600" ry="390" fill="url(#cover-glow-moon)" />
        <ellipse cx="1330" cy="700" rx="520" ry="360" fill="url(#cover-glow-loom)" />
        <ellipse cx="120" cy="640" rx="520" ry="430" fill="url(#cover-glow-left)" />

        {/* 星云带 */}
        <g filter="url(#cover-blur-soft)" opacity=".55">
          <path d="M580 30 C850 120 900 250 1180 320 C980 300 820 230 620 130Z" fill="#3c2a6e" opacity=".48" />
          <path d="M880 420 C1080 350 1300 400 1640 310 L1640 390 C1340 460 1130 440 900 500Z" fill="#6d335f" opacity=".38" />
          <path d="M-80 560 C180 500 360 530 640 470 C420 560 180 600 -80 660Z" fill="#1e4670" opacity=".4" />
        </g>

        {/* 星尘 */}
        <g fill="#f8e7c2">
          {STARS.map((star, index) => (
            <circle
              key={index}
              className={star.bright ? 'cover-star cover-star--bright' : 'cover-star'}
              cx={star.x}
              cy={star.y}
              r={star.r}
              opacity={star.bright ? 0.9 : 0.55}
              style={{ animationDelay: `${star.delay}s`, animationDuration: `${star.duration}s` }}
            />
          ))}
        </g>
        {BRIGHT_STARS.map(([x, y], index) => (
          <g key={index} transform={`translate(${x} ${y})`} className="cover-spark" style={{ animationDelay: `${(index % 5) * 0.7}s` }}>
            <path d="M0 -10 2.2 -2.2 10 0 2.2 2.2 0 10 -2.2 2.2 -10 0 -2.2 -2.2 0 -10Z" fill="#ffe9b8" opacity=".9" />
            <circle r="13" fill="#ffd995" opacity=".16" filter="url(#cover-blur-tiny)" />
          </g>
        ))}

        {/* 星座连线 */}
        <g fill="none" stroke="#e8c780" strokeWidth=".9" opacity=".34">
          <path d="M960 120 1080 80 1210 140 1310 90 1450 160 1390 250 1240 270 1110 230 960 120Z" />
          <path d="M1080 80 1110 230 1210 140 1240 270 1310 90" opacity=".7" />
          <path d="M236 190 322 116 436 164 502 110 580 202 420 248 236 190Z" opacity=".6" />
          <path d="M322 116 420 248M502 110 580 202" opacity=".5" />
        </g>
        <g fill="#ffe6b0">
          {[
            [960, 120], [1080, 80], [1210, 140], [1310, 90], [1450, 160], [1390, 250], [1240, 270], [1110, 230],
            [236, 190], [322, 116], [436, 164], [502, 110], [580, 202], [420, 248],
          ].map(([x, y], index) => (
            <circle key={index} cx={x} cy={y} r={index % 3 === 0 ? 2.6 : 1.7} opacity=".85" />
          ))}
        </g>

        {/* 月轮 */}
        <circle cx="1282" cy="242" r="188" fill="url(#cover-glow-moon)" opacity=".85" />
        <g filter="url(#cover-blur-tiny)" opacity=".7">
          <path d="M1316 146A98 98 0 1 0 1352 338 84 84 0 1 1 1316 146Z" fill="#f0c783" />
        </g>
        <path d="M1316 146A98 98 0 1 0 1352 338 84 84 0 1 1 1316 146Z" fill="url(#cover-moon-fill)" />
        <circle cx="1272" cy="198" r="14" fill="#b9864f" opacity=".22" />
        <circle cx="1314" cy="278" r="20" fill="#b9864f" opacity=".18" />
        <circle cx="1256" cy="264" r="9" fill="#b9864f" opacity=".2" />
        <path d="M1380 190 1385 202 1397 207 1385 212 1380 224 1375 212 1363 207 1375 202 1380 190Z" fill="#fff0c9" />
        <circle cx="1282" cy="242" r="110" fill="none" stroke="#f2d28f" strokeDasharray="1.5 10" strokeWidth=".8" opacity=".42" />

        {/* 远山与云海 */}
        <g filter="url(#cover-blur-soft)" opacity=".8">
          <ellipse cx="760" cy="690" rx="600" ry="50" fill="#27375e" opacity=".45" />
          <ellipse cx="1190" cy="760" rx="520" ry="44" fill="#3c2748" opacity=".55" />
          <ellipse cx="300" cy="740" rx="470" ry="40" fill="#19324f" opacity=".5" />
        </g>
        <path d="M0 690 C130 662 240 686 360 650 480 616 540 670 660 648 780 626 860 680 970 660 1090 638 1170 676 1290 640 1410 604 1510 660 1600 630 L1600 900 0 900Z" fill="#0c1426" />
        <path d="M0 742 C160 704 260 742 410 710 560 678 640 736 790 712 930 688 1010 742 1150 710 1300 678 1450 736 1600 692 L1600 900 0 900Z" fill="#070d19" />

        {/* 命运织机 */}
        <g transform="translate(1070 430) rotate(1.2 250 220)">
          <ellipse cx="260" cy="260" rx="330" ry="230" fill="url(#cover-glow-loom)" />
          {/* 后框 */}
          <path d="M132 86 394 62 400 82 138 106Z" fill="#2a1712" />
          <path d="M120 82 128 460 154 460 146 86Z" fill="#241310" />
          <path d="M374 56 386 434 412 432 400 60Z" fill="#20100d" />
          {/* 经线 */}
          <g stroke="#f0cb84" strokeWidth=".85" opacity=".38">
            {Array.from({ length: 26 }, (_, i) => (
              <line key={i} x1={150 + i * 9.1} y1={92 - i * 0.95} x2={158 + i * 9.1} y2={338 - i * 0.4} />
            ))}
          </g>
          <g stroke="#fff0bf" strokeWidth=".45" opacity=".22">
            {Array.from({ length: 13 }, (_, i) => (
              <line key={i} x1={154 + i * 18.2} y1={92 - i * 1.9} x2={190 + i * 18.2} y2={344 + i * 0.6} />
            ))}
          </g>
          {/* 织好的布 */}
          <path d="M152 286 384 272 390 340 160 354Z" fill="url(#cover-cloth)" stroke="#d4ad66" strokeWidth="1" />
          <path d="M160 298 381 285M164 326 387 312" stroke="#e8c179" strokeWidth=".6" opacity=".5" />
          <g fill="#edcc86" opacity=".6">
            {Array.from({ length: 9 }, (_, i) => (
              <path key={i} d={`M${184 + i * 22} ${294 - i * 1.4} l4 5 -4 5 -4 -5Z`} />
            ))}
            {Array.from({ length: 8 }, (_, i) => (
              <path key={i} d={`M${198 + i * 22} ${322 - i * 1.4} l3 4 -3 4 -3 -4Z`} />
            ))}
          </g>
          {/* 前框木梁 */}
          <path d="M74 366 454 340 458 368 82 394Z" fill="url(#cover-wood)" stroke="#8a5532" strokeWidth="1.2" />
          <path d="M78 157 430 130 432 150 82 177Z" fill="url(#cover-wood)" stroke="#8a5532" strokeWidth="1" />
          <path d="M74 110 86 110 116 470 98 470Z" fill="url(#cover-wood)" stroke="#7a482a" strokeWidth="1" />
          <path d="M420 86 438 86 456 466 432 468Z" fill="url(#cover-wood)" stroke="#7a482a" strokeWidth="1" />
          <path d="M98 470 116 470 344 446 344 426 104 450Z" fill="#2a1510" />
          <path d="M432 468 456 466 434 440 412 444Z" fill="#1a0c0b" />
          <circle cx="88" cy="128" r="12" fill="#3a2015" stroke="#b17b46" strokeWidth="1.2" />
          <circle cx="428" cy="102" r="12" fill="#3a2015" stroke="#b17b46" strokeWidth="1.2" />
          <circle cx="88" cy="128" r="4" fill="#d2a25f" />
          <circle cx="428" cy="102" r="4" fill="#d2a25f" />
          {/* 梭子 */}
          <path d="M226 228 C258 210 300 208 328 224 300 242 258 244 226 228Z" fill="#6b3a22" stroke="#e1b871" strokeWidth="1" />
          <ellipse cx="277" cy="228" rx="20" ry="6" fill="#f1cc85" opacity=".78" />
          <path d="M328 224C390 232 448 252 510 300" stroke="#f6d58e" strokeWidth="1.5" fill="none" opacity=".75" />
        </g>

        {/* 命运金线 */}
        <g className="cover-threads" fill="none" strokeLinecap="round">
          <g filter="url(#cover-blur-tiny)" opacity=".55">
            <path d="M1236 660 C1090 600 1000 490 900 420 C790 342 720 300 620 250" stroke="#f4c56f" strokeWidth="6" />
            <path d="M1280 650 C1120 520 1060 360 940 250 C854 174 760 150 660 90" stroke="#f4c56f" strokeWidth="4" />
            <path d="M1340 660 C1180 640 1040 610 884 560 C748 516 648 522 512 460" stroke="#eeae5c" strokeWidth="4" />
          </g>
          <path className="cover-thread cover-thread--1" d="M1236 660 C1090 600 1000 490 900 420 C790 342 720 300 620 250" stroke="url(#cover-thread)" strokeWidth="2" />
          <path className="cover-thread cover-thread--2" d="M1280 650 C1120 520 1060 360 940 250 C854 174 760 150 660 90" stroke="url(#cover-thread)" strokeWidth="1.5" />
          <path className="cover-thread cover-thread--3" d="M1340 660 C1180 640 1040 610 884 560 C748 516 648 522 512 460" stroke="url(#cover-thread)" strokeWidth="1.5" />
          <path d="M1180 646 C960 540 780 560 640 420 C580 360 540 290 420 280" stroke="#f5cd7d" strokeWidth=".8" opacity=".45" />
          <path d="M1420 654 C1320 580 1260 430 1150 360 C1080 314 1020 340 960 280" stroke="#f5cd7d" strokeWidth=".7" opacity=".4" />
        </g>
        <g fill="#ffe7af">
          <circle cx="620" cy="250" r="3" />
          <circle cx="660" cy="90" r="2.4" />
          <circle cx="512" cy="460" r="2.4" />
          <circle cx="420" cy="280" r="1.8" />
        </g>

        {/* 漂浮的三张命运牌 */}
        <g className="cover-cards">
          <g transform="translate(832 264) rotate(-15)" opacity=".94">
            <rect x="-60" y="-102" width="126" height="212" rx="10" fill="#071120" opacity=".7" filter="url(#cover-blur-tiny)" />
            <rect x="-64" y="-106" width="126" height="212" rx="10" fill="#0e1930" stroke="#d3ac66" strokeWidth="1.5" />
            <rect x="-56" y="-98" width="110" height="196" rx="6" fill="none" stroke="#d3ac66" strokeWidth=".6" opacity=".7" />
            <circle cx="-1" cy="-18" r="30" fill="none" stroke="#e6c37c" strokeWidth="1" />
            <circle cx="-1" cy="-18" r="23" fill="none" stroke="#e6c37c" strokeWidth=".5" strokeDasharray="1.5 4" />
            <path d="M-1 -40 8 -23 26 -18 8 -13 -1 4 -10 -13 -26 -18 -10 -23Z" fill="#e9c57d" opacity=".8" />
            <path d="M-40 62 38 62M-28 72 28 72" stroke="#e6c37c" strokeWidth=".8" opacity=".6" />
            <path d="M-1 26 -8 40 -1 54 6 40Z" fill="none" stroke="#e6c37c" strokeWidth=".8" />
          </g>
          <g transform="translate(948 310) rotate(5)" opacity=".96">
            <rect x="-62" y="-106" width="128" height="214" rx="10" fill="#071120" opacity=".6" filter="url(#cover-blur-tiny)" />
            <rect x="-66" y="-110" width="128" height="214" rx="10" fill="#1d112b" stroke="#e2bd76" strokeWidth="1.6" />
            <rect x="-58" y="-102" width="112" height="198" rx="6" fill="none" stroke="#e2bd76" strokeWidth=".6" opacity=".7" />
            <path d="M16 -46A34 34 0 1 0 28 16 29 29 0 1 1 16 -46Z" fill="#efcf8c" opacity=".9" />
            <circle cx="-8" cy="-16" r="40" fill="none" stroke="#e9c47c" strokeWidth=".8" strokeDasharray="1.5 6" />
            <path d="M-4 50 26 50M-18 60 26 60" stroke="#e6c37c" strokeWidth=".8" opacity=".6" />
            <circle cx="22" cy="-26" r="2.5" fill="#fff0c7" />
            <circle cx="-30" cy="30" r="1.8" fill="#fff0c7" opacity=".8" />
          </g>
          <g transform="translate(858 410) rotate(20)" opacity=".88">
            <rect x="-54" y="-92" width="110" height="186" rx="9" fill="#071120" opacity=".55" filter="url(#cover-blur-tiny)" />
            <rect x="-57" y="-95" width="110" height="186" rx="9" fill="#2a1124" stroke="#d8b26b" strokeWidth="1.4" />
            <rect x="-50" y="-88" width="96" height="172" rx="5" fill="none" stroke="#d8b26b" strokeWidth=".55" opacity=".7" />
            <circle cx="-2" cy="-18" r="27" fill="none" stroke="#e6c37c" strokeWidth=".9" />
            <path d="M-2 -38 5 -23 20 -20 6 -12 0 5 -7 -12 -20 -20 -5 -23Z" fill="none" stroke="#e6c37c" strokeWidth="1.1" />
            <path d="M-32 50 28 50M-20 60 20 60" stroke="#e6c37c" strokeWidth=".7" opacity=".55" />
          </g>
        </g>

        {/* 前景藤蔓与烛光 */}
        <g opacity=".85">
          <path d="M0 900 C80 820 150 800 240 820 C120 838 80 876 58 900Z" fill="#04070f" />
          <path d="M1600 900 C1510 820 1440 812 1360 838 C1460 850 1516 880 1548 900Z" fill="#04070f" />
          <path d="M60 892 C120 838 180 812 262 806 M84 892 C130 850 178 832 236 822" stroke="#c49555" strokeWidth="1.1" fill="none" opacity=".48" />
          <g fill="#f0c97c" opacity=".7">
            <circle cx="184" cy="822" r="2.4" />
            <circle cx="212" cy="808" r="1.7" />
            <circle cx="144" cy="850" r="1.7" />
          </g>
        </g>

        <rect width="1600" height="900" fill="url(#cover-left-shade)" />
        <rect width="1600" height="900" fill="url(#cover-bottom-shade)" />
        <rect width="1600" height="900" fill="url(#cover-vignette)" />
      </svg>
    </div>
  );
}
