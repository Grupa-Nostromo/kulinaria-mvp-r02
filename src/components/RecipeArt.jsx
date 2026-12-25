import { useId } from 'react';

function Leaf({ x = 0, y = 0, rotate = 0, scale = 1, fill = '#4F7A3A', opacity = 1 }) {
  return (
    <path
      d="M0 0 C 9 -15 25 -16 35 -1 C 25 12 8 12 0 0 Z"
      fill={fill}
      opacity={opacity}
      transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}
    />
  );
}

function Steam({ x = 200, y = 54, scale = 1, opacity = 0.65, color = '#FFFFFF' }) {
  return (
    <g
      fill="none"
      stroke={color}
      strokeWidth="5"
      strokeLinecap="round"
      opacity={opacity}
      transform={`translate(${x} ${y}) scale(${scale})`}
    >
      <path d="M-30 14 C -42 -2 -20 -12 -30 -30" />
      <path d="M0 6 C -12 -12 12 -22 0 -42" />
      <path d="M30 14 C 18 -2 40 -12 30 -30" />
    </g>
  );
}

function Plate({ cx = 200, cy = 172, rx = 140, ry = 96, fill = '#FFF9EF', rim = '#EADBC8', filter }) {
  return (
    <g filter={filter}>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={rim} strokeWidth="3" />
      <ellipse cx={cx} cy={cy} rx={rx - 20} ry={ry - 15} fill="#F6ECDE" opacity="0.85" />
      <ellipse cx={cx} cy={cy - 3} rx={rx - 24} ry={ry - 19} fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.7" />
    </g>
  );
}

function Bowl({ cx = 200, cy = 176, r = 104, rim = '#F4E7D5', inner = '#E7D3B8', filter, children }) {
  return (
    <g filter={filter}>
      <circle cx={cx} cy={cy} r={r} fill={rim} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="3" />
      <circle cx={cx} cy={cy} r={r - 15} fill={inner} />
      <circle cx={cx} cy={cy} r={r - 17} fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" />
      {children}
    </g>
  );
}

function Pierogi() {
  const dumplings = [
    { x: 182, y: 126, r: -14, s: 0.96 },
    { x: 232, y: 146, r: 24, s: 0.9 },
    { x: 158, y: 178, r: -28, s: 0.9 },
    { x: 210, y: 192, r: 12, s: 0.94 },
    { x: 188, y: 155, r: -4, s: 0.84 },
  ];
  return (
    <>
      <Steam x={192} y={52} scale={0.82} opacity={0.55} />
      <Plate cx={188} cy={172} rx={140} ry={96} />
      {dumplings.map((d, index) => (
        <g key={index} transform={`translate(${d.x} ${d.y}) rotate(${d.r}) scale(${d.s})`}>
          <path d="M-56 8 C -50 -38 50 -38 56 8 C 30 34 -30 34 -56 8 Z" fill="#F4D18B" stroke="#D7A355" strokeWidth="2.5" />
          <path d="M-47 5 C -34 -20 34 -20 47 5" fill="none" stroke="#E8BB6C" strokeWidth="2.5" opacity="0.8" />
          <path d="M-45 8 C -22 22 22 22 45 8" fill="none" stroke="#CE9443" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
          <ellipse cx="-14" cy="-14" rx="18" ry="6" fill="#FFF1C9" opacity="0.55" transform="rotate(-8 -14 -14)" />
        </g>
      ))}
      {[
        [116, 148, -25], [262, 116, 20], [286, 176, -10], [132, 210, 35], [238, 230, 5], [162, 112, 55], [304, 144, 60],
      ].map(([x, y, r], i) => (
        <rect key={i} x={x} y={y} width="15" height="5" rx="2.5" fill={i % 3 === 0 ? '#F7D97A' : '#E3B55F'} transform={`rotate(${r} ${x} ${y})`} />
      ))}
      {[
        [140, 140, 50], [264, 188, -30], [178, 224, 10], [220, 114, 70], [292, 128, -50], [150, 200, 20], [310, 186, 60],
      ].map(([x, y, r], i) => (
        <rect key={i} x={x} y={y} width="9" height="4" rx="2" fill="#5C8A45" transform={`rotate(${r} ${x} ${y})`} />
      ))}
      <g transform="translate(300 214)">
        <circle r="30" fill="#F2E6D7" stroke="#D9C6AD" strokeWidth="2.5" />
        <circle r="21" fill="#FFFDF7" />
        <path d="M-12 -4 C -2 -12 10 -8 12 2 C 6 12 -8 10 -12 -4Z" fill="#F2EFE4" opacity="0.85" />
        <circle cx="-4" cy="3" r="2.2" fill="#6C9A4E" />
        <circle cx="5" cy="-3" r="2.2" fill="#6C9A4E" />
      </g>
    </>
  );
}

function Zurek() {
  return (
    <>
      <Steam x={196} y={50} scale={0.9} opacity={0.6} />
      <g>
        <rect x="302" y="86" width="20" height="150" rx="10" fill="#9B673D" transform="rotate(24 312 160)" />
        <ellipse cx="354" cy="96" rx="23" ry="15" fill="#AD7849" transform="rotate(24 354 96)" />
      </g>
      <Bowl cx={196} cy={176} r={108} rim="#F1E2CE" inner="#D5BA98">
        <circle cx="196" cy="176" r="89" fill="#B45B2D" />
        <circle cx="196" cy="176" r="89" fill="#8D421E" opacity="0.25" />
        <path d="M124 160 C 154 126 238 124 270 160" fill="none" stroke="#D98445" strokeWidth="10" strokeLinecap="round" opacity="0.55" />
        <path d="M146 196 C 178 222 228 220 256 190" fill="none" stroke="#7E3718" strokeWidth="9" strokeLinecap="round" opacity="0.3" />
        <path d="M142 170 C 166 138 202 190 230 158 C 252 134 270 156 258 178 C 242 206 196 212 170 192 C 158 182 150 178 142 170 Z" fill="none" stroke="#FFF3E0" strokeWidth="7" strokeLinecap="round" opacity="0.9" />
        <g transform="translate(168 186) rotate(-16)">
          <ellipse rx="28" ry="19" fill="#FFF8EB" />
          <circle cx="2" cy="0" r="11" fill="#F3B437" />
          <circle cx="-2" cy="-3" r="4" fill="#FFD56B" opacity="0.7" />
        </g>
        <g transform="translate(236 162) rotate(18)">
          <ellipse rx="27" ry="18" fill="#FFF8EB" />
          <circle cx="-2" cy="1" r="11" fill="#F3B437" />
          <circle cx="-5" cy="-2" r="4" fill="#FFD56B" opacity="0.7" />
        </g>
        {[
          [142, 154], [244, 204], [170, 226], [286, 184], [222, 126],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${i * 34 - 30})`}>
            <ellipse rx="15" ry="11" fill="#D98B6B" stroke="#B76A4E" strokeWidth="2" />
            <circle cx="-3" cy="-2" r="2.4" fill="#FBE3D6" />
            <circle cx="5" cy="3" r="2" fill="#FBE3D6" />
          </g>
        ))}
        {[
          [156, 202, 20], [218, 194, 70], [250, 140, -20], [130, 174, 40], [280, 160, 80], [188, 138, -40],
        ].map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx="5" ry="2.8" fill="#5C8A45" transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </Bowl>
    </>
  );
}

function Bigos() {
  const pieces = [
    { x: 154, y: 142, c: '#D7B06B', w: 40, h: 9, r: -24 },
    { x: 222, y: 134, c: '#E3C181', w: 46, h: 9, r: 16 },
    { x: 128, y: 186, c: '#C99A54', w: 42, h: 10, r: 38 },
    { x: 260, y: 180, c: '#D7B06B', w: 44, h: 9, r: -34 },
    { x: 196, y: 212, c: '#E3C181', w: 50, h: 10, r: 8 },
    { x: 176, y: 166, c: '#C98F4A', w: 38, h: 9, r: -6 },
    { x: 236, y: 160, c: '#D7B06B', w: 36, h: 8, r: 48 },
    { x: 142, y: 214, c: '#E3C181', w: 36, h: 8, r: -48 },
  ];
  return (
    <>
      <Steam x={196} y={50} scale={0.92} opacity={0.55} />
      <g>
        <rect x="300" y="78" width="20" height="160" rx="10" fill="#8A5A35" transform="rotate(22 310 158)" />
        <ellipse cx="354" cy="86" rx="24" ry="15" fill="#A67141" transform="rotate(22 354 86)" />
      </g>
      <Bowl cx={196} cy={176} r={110} rim="#6D4A3A" inner="#4A2F26">
        <circle cx="196" cy="176" r="91" fill="#6F3F25" />
        <circle cx="196" cy="176" r="91" fill="#3D2114" opacity="0.22" />
        {pieces.map((p, i) => (
          <rect key={i} x={p.x - p.w / 2} y={p.y - p.h / 2} width={p.w} height={p.h} rx={p.h / 2} fill={p.c} transform={`rotate(${p.r} ${p.x} ${p.y})`} />
        ))}
        {[
          [166, 122, 32], [246, 208, -20], [118, 168, 65], [272, 150, 48], [196, 188, -52], [198, 242, 12], [118, 206, -10],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${i * 47})`}>
            <ellipse rx="16" ry="11" fill="#A8533C" stroke="#843C2A" strokeWidth="2" />
            <circle cx="-4" cy="-2" r="2.5" fill="#F6D8C7" />
            <circle cx="5" cy="3" r="2" fill="#F6D8C7" />
          </g>
        ))}
        {[
          [178, 146], [228, 172], [148, 188], [212, 148], [242, 214], [162, 218],
        ].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="10" ry="6.5" fill="#3E2420" transform={`rotate(${i * 35} ${x} ${y})`} />
        ))}
        {[
          [154, 162, 30], [262, 192, -25], [190, 126, 10], [130, 148, 70],
        ].map(([x, y, r], i) => (
          <rect key={i} x={x} y={y} width="16" height="5" rx="2.5" fill="#B8643C" transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </Bowl>
    </>
  );
}

function Nalesniki() {
  const rolls = [
    { x: 158, y: 152, r: -24 },
    { x: 174, y: 188, r: -18 },
    { x: 208, y: 150, r: -34 },
  ];
  return (
    <>
      <Plate cx={196} cy={174} rx={142} ry={98} />
      {rolls.map((roll, index) => (
        <g key={index} transform={`translate(${roll.x} ${roll.y}) rotate(${roll.r})`}>
          <rect x="-76" y="-20" width="152" height="40" rx="20" fill="#E9B665" stroke="#D19A48" strokeWidth="2.5" />
          <path d="M-58 -8 C -20 -16 22 -16 58 -6" fill="none" stroke="#F7D79A" strokeWidth="6" strokeLinecap="round" opacity="0.75" />
          <path d="M-62 9 C -24 16 24 16 64 8" fill="none" stroke="#C98E3F" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
        </g>
      ))}
      <path d="M126 136 C 150 116 190 120 208 132 C 234 148 262 140 280 126" fill="none" stroke="#B83A59" strokeWidth="9" strokeLinecap="round" opacity="0.88" />
      <path d="M132 214 C 164 230 212 230 248 212" fill="none" stroke="#B83A59" strokeWidth="8" strokeLinecap="round" opacity="0.8" />
      {[
        [278, 118], [292, 130], [270, 131], [286, 108],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="10" fill="#C53B5C" />
          <circle cx={x - 3} cy={y - 3} r="3" fill="#F4A1B5" opacity="0.85" />
        </g>
      ))}
      <Leaf x={128} y={118} rotate={-38} scale={0.62} fill="#5C8A45" />
      <Leaf x={140} y={104} rotate={-12} scale={0.52} fill="#76A259" />
      {[
        [148, 160, 2], [188, 140, 1.5], [236, 168, 2], [262, 186, 1.6], [176, 220, 1.8], [220, 200, 1.5], [302, 154, 1.8], [116, 190, 1.6],
      ].map(([x, y, s], i) => (
        <circle key={i} cx={x} cy={y} r={s} fill="#FFFFFF" opacity="0.9" />
      ))}
    </>
  );
}

function Toast() {
  return (
    <>
      <ellipse cx="200" cy="220" rx="146" ry="52" fill="#B98252" opacity="0.35" />
      <g transform="translate(150 160) rotate(-8)">
        <rect x="-64" y="-76" width="128" height="152" rx="26" fill="#B87B42" />
        <rect x="-54" y="-66" width="108" height="132" rx="20" fill="#F0D39C" />
        <rect x="-44" y="-56" width="88" height="112" rx="14" fill="#F8E3B8" opacity="0.7" />
        {[0, 1, 2, 3].map((row) => (
          <g key={row} opacity="0.35">
            <circle cx="-26" cy={-36 + row * 26} r="3" fill="#D2A868" />
            <circle cx="12" cy={-24 + row * 26} r="2.5" fill="#D2A868" />
            <circle cx="32" cy={-40 + row * 26} r="2.5" fill="#D2A868" />
          </g>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M-40 ${-16 + i * 18} C -18 ${-28 + i * 18} 14 ${-6 + i * 18} 42 ${-18 + i * 18}`} fill="none" stroke="#7FA65A" strokeWidth="13" strokeLinecap="round" />
        ))}
        <g transform="translate(8 -10)">
          <path d="M-28 -4 C -26 -24 -2 -32 14 -22 C 26 -14 32 -2 26 10 C 20 24 -4 28 -18 18 C -26 12 -30 4 -28 -4Z" fill="#FFF9EE" />
          <circle cx="-3" cy="2" r="13" fill="#F2B035" />
          <circle cx="-7" cy="-2" r="4" fill="#FFD66E" opacity="0.8" />
        </g>
      </g>
      <g transform="translate(256 170) rotate(9)">
        <rect x="-60" y="-74" width="120" height="148" rx="26" fill="#B87B42" />
        <rect x="-51" y="-65" width="102" height="130" rx="20" fill="#F0D39C" />
        <rect x="-42" y="-56" width="84" height="112" rx="14" fill="#F8E3B8" opacity="0.7" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M-36 ${-26 + i * 20} C -12 ${-38 + i * 20} 12 ${-16 + i * 20} 38 ${-28 + i * 20}`} fill="none" stroke="#7FA65A" strokeWidth="12" strokeLinecap="round" />
        ))}
        {[
          [-26, 24], [-10, 34], [10, 20], [28, 38], [18, -6], [-24, -34], [26, 48], [2, 48],
        ].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="5" ry="3" fill="#C84A35" transform={`rotate(${i * 40 - 30} ${x} ${y})`} />
        ))}
      </g>
      <Leaf x={316} y={116} rotate={-34} scale={0.7} fill="#527E3F" />
      <Leaf x={328} y={138} rotate={-66} scale={0.54} fill="#6E9A55" />
      {[
        [112, 140, 4], [112, 166, 3.5], [104, 184, 3], [322, 212, 4],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#F6E4BF" />
      ))}
    </>
  );
}

function Krem() {
  return (
    <>
      <Steam x={198} y={50} scale={0.85} opacity={0.55} />
      <Bowl cx={196} cy={176} r={110} rim="#FFF8ED" inner="#F1E5D3">
        <circle cx="196" cy="176" r="90" fill="#D9583C" />
        <circle cx="196" cy="176" r="90" fill="#B83B29" opacity="0.22" />
        <path d="M134 152 C 166 128 230 130 262 156" fill="none" stroke="#EE8A68" strokeWidth="10" strokeLinecap="round" opacity="0.65" />
        <path d="M196 176 C 180 166 180 148 198 144 C 222 138 242 156 236 178 C 228 206 190 212 166 194 C 148 180 150 152 170 136" fill="none" stroke="#FFF9EE" strokeWidth="8" strokeLinecap="round" opacity="0.92" />
        <path d="M244 196 C 224 214 188 218 162 206" fill="none" stroke="#FFF9EE" strokeWidth="6" strokeLinecap="round" opacity="0.75" />
        {[
          [150, 152, -16], [238, 134, 18], [268, 186, -8], [164, 214, 24],
        ].map(([x, y, r], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
            <rect x="-11" y="-11" width="22" height="22" rx="5" fill="#EBC17A" stroke="#D3A054" strokeWidth="2" />
            <rect x="-6" y="-6" width="12" height="12" rx="3" fill="#F7DCA5" opacity="0.8" />
          </g>
        ))}
        {[
          [274, 152, 20], [142, 190, -30], [200, 128, 10], [226, 226, 60],
        ].map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx="8" ry="4.5" fill="#4E6B3A" transform={`rotate(${r} ${x} ${y})`} />
        ))}
        <Leaf x={286} y={212} rotate={-40} scale={0.66} fill="#4F7A3A" />
        <Leaf x={272} y={222} rotate={-8} scale={0.52} fill="#6C9854" />
        {[[166, 158, 4], [248, 170, 3], [156, 190, 3], [222, 146, 3]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#F3B43F" opacity="0.7" />
        ))}
      </Bowl>
    </>
  );
}

function Curry() {
  return (
    <>
      <Steam x={178} y={54} scale={0.85} opacity={0.5} />
      <Bowl cx={176} cy={176} r={108} rim="#44513F" inner="#2E382B">
        <circle cx="176" cy="176" r="90" fill="#D59435" />
        <circle cx="176" cy="176" r="90" fill="#B57625" opacity="0.28" />
        <path d="M112 160 C 142 132 204 130 240 156" fill="none" stroke="#EDB758" strokeWidth="11" strokeLinecap="round" opacity="0.6" />
        <path d="M196 176 C 182 164 186 144 206 142 C 230 140 244 160 234 182 C 222 206 186 208 166 190" fill="none" stroke="#F7D58D" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
        {[
          [136, 154], [188, 136], [222, 180], [158, 204], [124, 196], [192, 218],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${i * 28 - 20})`}>
            <rect x="-20" y="-13" width="40" height="26" rx="10" fill="#EAC89D" stroke="#CFA172" strokeWidth="2" />
            <path d="M-10 -4 H10 M-10 4 H10" stroke="#B98355" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
          </g>
        ))}
        {[
          [160, 172, 30], [232, 150, -24], [150, 228, 10], [108, 170, 75],
        ].map(([x, y, r], i) => (
          <rect key={i} x={x} y={y} width="24" height="6" rx="3" fill="#C84A35" transform={`rotate(${r} ${x} ${y})`} />
        ))}
        {[[146, 138], [210, 206], [198, 156], [134, 180]].map(([x, y], i) => (
          <Leaf key={i} x={x} y={y} rotate={i * 70 - 20} scale={0.42} fill="#5C8C45" />
        ))}
      </Bowl>
      <g>
        <circle cx="302" cy="206" r="52" fill="#FFF9EF" stroke="#EADBC8" strokeWidth="2.5" />
        <circle cx="302" cy="206" r="38" fill="#F7EEDF" />
        <path d="M270 206 C 280 178 326 178 334 204 C 328 232 280 236 270 206Z" fill="#FFFDF7" />
        {[
          [282, 194, -30], [300, 184, 20], [320, 192, -10], [314, 210, 40], [292, 216, -20], [304, 200, 70], [322, 220, 10],
        ].map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx="6" ry="2.6" fill="#E4D6BC" transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </g>
      <g transform="translate(310 96) rotate(18)">
        <path d="M-30 0 C -22 -24 6 -30 30 -18 C 20 -2 2 14 -24 12 C -28 10 -30 6 -30 0Z" fill="#89A94D" />
        <path d="M-26 4 C -6 -4 10 -10 26 -16" fill="none" stroke="#F3F6D9" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
      </g>
      <path d="M90 118 C 104 102 124 110 118 126 C 112 142 92 144 86 158" fill="none" stroke="#C43A2D" strokeWidth="10" strokeLinecap="round" />
      <path d="M82 112 C 92 100 102 100 108 108" fill="none" stroke="#4E7A3C" strokeWidth="6" strokeLinecap="round" />
    </>
  );
}

function Salatka() {
  const tomato = [
    [150, 144], [236, 152], [188, 210],
  ];
  return (
    <>
      <Plate cx={200} cy={174} rx={146} ry={100} fill="#FFFDF8" rim="#E9E0D2" />
      {[
        [126, 176, 146], [160, 128, 98], [260, 132, 34], [292, 180, 78], [244, 228, 118], [144, 224, 166],
      ].map(([x, y, rot], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}>
          <path d="M0 0 C 12 -30 52 -32 76 0 C 50 28 18 28 0 0Z" fill={i % 2 ? '#6B9B51' : '#548443'} />
          <path d="M8 0 C 28 -10 48 -8 66 0" fill="none" stroke="#A7C78D" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        </g>
      ))}
      {tomato.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${i * 40 - 20})`}>
          <circle r="25" fill="#D64B36" />
          <circle r="18" fill="#EB6B4E" />
          <path d="M-9 -2 C -4 -12 4 -12 9 -2 C 4 8 -4 8 -9 -2Z" fill="#F6B08F" opacity="0.75" />
          <circle cx="-6" cy="6" r="2" fill="#F8D28B" />
          <circle cx="6" cy="6" r="2" fill="#F8D28B" />
        </g>
      ))}
      {[
        [206, 166], [136, 192], [252, 196], [228, 128],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${i * 25 - 10})`}>
          <rect x="-15" y="-13" width="30" height="26" rx="5" fill="#FFF8E8" stroke="#E4D4BA" strokeWidth="2" />
          <circle cx="-5" cy="-3" r="2.5" fill="#E8D5B4" />
          <circle cx="6" cy="4" r="2" fill="#E8D5B4" />
        </g>
      ))}
      {[
        [178, 160], [270, 164], [150, 244], [224, 190],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${i * 32})`}>
          <ellipse rx="11" ry="7" fill="#42523D" />
          <ellipse cx="3" cy="-1" rx="3.5" ry="2.2" fill="#C8AD73" />
        </g>
      ))}
      {[
        [164, 180, '#9A4A7A'], [274, 206, '#B45A8C'], [210, 142, '#8F4471'],
      ].map(([x, y, c], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${i * 50})`}>
          <circle r="13" fill="none" stroke={c} strokeWidth="6" />
          <circle r="7" fill="none" stroke="#E7B7D0" strokeWidth="2" />
        </g>
      ))}
      {[[116, 156], [288, 148], [196, 244], [256, 214], [128, 214]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.5" fill="#F4E6D4" />
      ))}
    </>
  );
}

function Owsianka() {
  return (
    <>
      <Steam x={184} y={54} scale={0.8} opacity={0.5} />
      <Bowl cx={184} cy={176} r={108} rim="#EFE1D1" inner="#DCC3A5">
        <circle cx="184" cy="176" r="88" fill="#D2AF85" />
        <circle cx="184" cy="176" r="88" fill="#C09363" opacity="0.25" />
        <path d="M116 164 C 142 136 206 134 240 158" fill="none" stroke="#E8CFAB" strokeWidth="11" strokeLinecap="round" opacity="0.7" />
        <path d="M146 196 C 170 174 218 186 238 164 C 250 150 244 188 224 202 C 196 222 158 216 146 196Z" fill="none" stroke="#B24C3A" strokeWidth="7" strokeLinecap="round" opacity="0.8" />
        {[
          [146, 168], [172, 152], [200, 160], [224, 142],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${i * 20 - 25})`}>
            <circle r="21" fill="#F7E3A1" stroke="#E5C67A" strokeWidth="2" />
            <circle r="11" fill="none" stroke="#E4BF78" strokeWidth="2" />
            <circle r="2" fill="#B58A4C" />
            <circle cx="6" cy="-2" r="1.5" fill="#B58A4C" />
          </g>
        ))}
        {[
          [150, 202], [226, 186], [244, 208], [190, 222], [126, 184], [212, 128],
        ].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="9" fill="#4D568D" />
            <circle cx={x - 3} cy={y - 3} r="2.5" fill="#8E98C8" opacity="0.8" />
          </g>
        ))}
        {[
          [252, 172, -24], [262, 194, 12], [236, 224, -8], [122, 214, 30], [164, 134, -34],
        ].map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx="11" ry="4.5" fill="#F0D9B3" stroke="#D8B98C" strokeWidth="1.5" transform={`rotate(${r} ${x} ${y})`} />
        ))}
        <Leaf x={252} y={144} rotate={-30} scale={0.52} fill="#5C8A45" />
        <Leaf x={264} y={154} rotate={4} scale={0.42} fill="#78A45D" />
      </Bowl>
    </>
  );
}

function Losos() {
  return (
    <>
      <Steam x={186} y={58} scale={0.72} opacity={0.45} />
      <Plate cx={200} cy={174} rx={146} ry={100} fill="#FFFCF6" rim="#E9DFD0" />
      <g transform="translate(146 166) rotate(-14)">
        <path d="M-76 -32 C -48 -62 28 -58 72 -16 C 52 22 38 48 6 52 C -32 56 -68 34 -76 -32Z" fill="#E88467" />
        <path d="M-68 -24 C -36 -44 30 -40 62 -12" fill="none" stroke="#F7B89E" strokeWidth="10" strokeLinecap="round" opacity="0.65" />
        {[-40, -12, 18, 44].map((x, i) => (
          <path key={i} d={`M${x} ${-44 + i * 2} C ${x + 10} -16 ${x + 14} 14 ${x + 8} 42`} fill="none" stroke="#FFF2E8" strokeWidth="5" strokeLinecap="round" opacity="0.78" />
        ))}
        <path d="M-74 -32 C -48 -62 28 -58 72 -16 C 52 22 38 48 6 52 C -32 56 -68 34 -76 -32Z" fill="none" stroke="#CF6A50" strokeWidth="2.5" opacity="0.7" />
      </g>
      {[
        { x: 238, y: 160, r: -24 }, { x: 246, y: 178, r: -20 }, { x: 254, y: 196, r: -16 }, { x: 262, y: 214, r: -12 },
      ].map((a, i) => (
        <g key={i} transform={`translate(${a.x} ${a.y}) rotate(${a.r})`}>
          <rect x="-34" y="-4.5" width="68" height="9" rx="4.5" fill={i % 2 ? '#6E9A50' : '#5B8743'} />
          <path d="M26 -4 L38 0 L26 4Z" fill="#8FB36E" />
        </g>
      ))}
      <g transform="translate(292 138) rotate(14)">
        <circle r="28" fill="#F3CD46" />
        <circle r="22" fill="#FAE27C" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <path key={deg} d="M0 0 L0 -20 A 20 20 0 0 1 17 -10 Z" fill="#F5D557" stroke="#FFF6C7" strokeWidth="2" transform={`rotate(${deg})`} />
        ))}
        <circle r="3" fill="#FFF6C7" />
      </g>
      {[
        { x: 148, y: 222, r: 12 }, { x: 176, y: 230, r: -8 }, { x: 128, y: 214, r: -20 },
      ].map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.r})`}>
          <ellipse rx="23" ry="16" fill="#E8BE6E" stroke="#D3A251" strokeWidth="2" />
          <circle cx="-8" cy="2" r="2.2" fill="#7C9B50" />
          <circle cx="6" cy="-4" r="2" fill="#7C9B50" />
        </g>
      ))}
      <Leaf x={196} y={118} rotate={-40} scale={0.5} fill="#4F7A3A" />
      <Leaf x={206} y={110} rotate={4} scale={0.42} fill="#6C9854" />
      {[[304, 220, 5], [318, 208, 3.5], [94, 142, 4], [108, 126, 3]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#D7A25A" stroke="#BC8741" strokeWidth="1.5" />
      ))}
    </>
  );
}

function Sernik() {
  return (
    <>
      <ellipse cx="180" cy="184" rx="126" ry="50" fill="#FFFFFF" opacity="0.55" />
      <ellipse cx="180" cy="176" rx="116" ry="74" fill="#F3E7D7" stroke="#DDC9AF" strokeWidth="3" />
      <circle cx="180" cy="166" r="102" fill="#C08A53" />
      <circle cx="180" cy="166" r="94" fill="#F5E2BF" />
      <path d="M180 166 L 282 166 A 102 102 0 0 0 258 94 Z" fill="#F3E7D7" />
      <path d="M180 166 L 274 186 A 102 102 0 0 1 228 250 Z" fill="#F3E7D7" />
      <g>
        {[
          [146, 128, 28, 16], [206, 116, 34, 18], [226, 174, 30, 15], [136, 190, 26, 14], [180, 152, 20, 12], [168, 206, 22, 12],
        ].map(([x, y, rx, ry], i) => (
          <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill="#D8A366" opacity="0.5" transform={`rotate(${i * 26 - 20} ${x} ${y})`} />
        ))}
        <circle cx="216" cy="128" r="15" fill="#C23A56" />
        <circle cx="235" cy="140" r="13" fill="#D44964" />
        <circle cx="204" cy="142" r="12" fill="#B62F4B" />
        <Leaf x={238} y={116} rotate={-28} scale={0.5} fill="#5C8A45" />
        <Leaf x={248} y={126} rotate={10} scale={0.42} fill="#76A259" />
        {[[152, 154, 2.5], [190, 184, 2], [134, 136, 2], [210, 202, 2.4], [222, 156, 1.8], [164, 112, 2]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity="0.9" />
        ))}
      </g>
      <g transform="translate(304 214) rotate(18)">
        <ellipse rx="60" ry="40" fill="#FFFFFF" opacity="0.9" />
        <ellipse rx="60" ry="40" fill="none" stroke="#E6D8C6" strokeWidth="2" />
        <path d="M-48 22 L 8 -18 C 26 -26 44 -14 48 4 L 22 30 Z" fill="#E5C28E" />
        <path d="M-38 16 L 10 -14 C 24 -20 38 -12 42 0 L 20 22 Z" fill="#F7E5C4" />
        <path d="M-28 14 L 14 -10 C 22 -14 32 -8 34 0 L 16 16 Z" fill="#FAEDD4" />
        <circle cx="28" cy="6" r="8" fill="#C23A56" />
        <Leaf x={8} y={-12} rotate={-30} scale={0.36} fill="#5C8A45" />
      </g>
      <Leaf x={326} y={150} rotate={-38} scale={0.62} fill="#4F7A3A" />
      <Leaf x={338} y={166} rotate={-4} scale={0.5} fill="#6C9854" />
    </>
  );
}

function Hummus() {
  return (
    <Bowl cx={164} cy={172} r={110} rim="#F2E7D7" inner="#DDCAB0">
      <circle cx="164" cy="172" r="90" fill="#D2A45D" />
      <circle cx="164" cy="172" r="90" fill="#B88947" opacity="0.22" />
      <circle cx="164" cy="172" r="66" fill="#E2BA78" opacity="0.7" />
      <path d="M164 172 C 146 162 146 138 168 130 C 196 122 224 144 218 172 C 210 204 168 216 140 194 C 118 176 122 142 148 124" fill="none" stroke="#F3D9A3" strokeWidth="10" strokeLinecap="round" opacity="0.85" />
      <path d="M124 188 C 142 210 188 214 218 194" fill="none" stroke="#C2924E" strokeWidth="7" strokeLinecap="round" opacity="0.55" />
      <ellipse cx="182" cy="160" rx="30" ry="20" fill="#E0A63D" opacity="0.55" transform="rotate(-18 182 160)" />
      {[
        [152, 150], [190, 148], [174, 178], [204, 184], [142, 186], [166, 202],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="8.5" fill="#EAD0A4" stroke="#C9A56D" strokeWidth="2" />
          <path d={`M${x - 4} ${y + 1} q 4 4 8 0`} fill="none" stroke="#B99358" strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
      {[[130, 154, 2], [206, 134, 2], [238, 160, 2.2], [118, 202, 2], [190, 222, 2], [156, 122, 1.8], [220, 208, 1.8]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#C64731" />
      ))}
      <Leaf x={194} y={206} rotate={-24} scale={0.4} fill="#5C8A45" />
      <Leaf x={204} y={214} rotate={20} scale={0.34} fill="#76A259" />
      {[
        { x: 304, y: 112, r: 28, c: '#D89A45' }, { x: 322, y: 146, r: -18, c: '#D89A45' },
        { x: 314, y: 184, r: 12, c: '#6F9A55' }, { x: 292, y: 214, r: 44, c: '#6F9A55' },
        { x: 268, y: 236, r: -24, c: '#D45B42' }, { x: 316, y: 232, r: -50, c: '#D45B42' },
      ].map((v, i) => (
        <g key={i} transform={`translate(${v.x} ${v.y}) rotate(${v.r})`}>
          <rect x="-38" y="-8" width="76" height="16" rx="8" fill={v.c} />
          <rect x="-28" y="-4" width="46" height="4" rx="2" fill="#FFFFFF" opacity="0.25" />
        </g>
      ))}
      {[
        { x: 338, y: 92, r: 20 }, { x: 354, y: 116, r: -16 },
      ].map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.r})`}>
          <path d="M-26 14 L 0 -24 L 26 14 Z" fill="#E8BC75" stroke="#CF9D55" strokeWidth="2" />
          <circle cx="-4" cy="4" r="2.5" fill="#C7914C" />
          <circle cx="8" cy="8" r="2" fill="#C7914C" />
        </g>
      ))}
    </Bowl>
  );
}

function CustomDish({ accent }) {
  const colors = [accent, '#E07A5F', '#81A263', '#E9C46A', '#8E6C88', '#F4A261'];
  return (
    <>
      <Steam x={196} y={54} scale={0.8} opacity={0.5} />
      <Plate cx={200} cy={174} rx={140} ry={96} />
      <ellipse cx="200" cy="174" rx="92" ry="58" fill="#F0E4D2" />
      <path d="M118 172 C 144 132 228 126 272 160 C 250 214 156 226 118 172Z" fill="#E7D2B3" />
      {Array.from({ length: 22 }).map((_, i) => {
        const angle = (i / 22) * Math.PI * 2;
        const radius = 28 + (i % 4) * 14;
        return (
          <circle
            key={i}
            cx={200 + Math.cos(angle) * radius}
            cy={172 + Math.sin(angle) * radius * 0.62}
            r={4 + (i % 3)}
            fill={colors[i % colors.length]}
            opacity="0.9"
          />
        );
      })}
      <g transform="translate(198 170)">
        <circle r="32" fill="#FFF9EC" opacity="0.92" />
        <path d="M-20 -6 C -8 -24 16 -20 24 -4 C 18 16 -10 22 -20 -6Z" fill="#7FA65A" />
        <circle cx="2" cy="0" r="11" fill="#F2B035" />
        <circle cx="-1" cy="-3" r="3.5" fill="#FFD66E" />
      </g>
      {[
        [134, 142, -28], [270, 148, 32], [150, 216, 16], [258, 214, -24],
      ].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <circle r="16" fill="#D64B36" />
          <circle r="10" fill="#EB6B4E" />
        </g>
      ))}
      <Leaf x={118} y={188} rotate={20} scale={0.6} fill="#5C8A45" />
      <Leaf x={282} y={188} rotate={-20} scale={0.55} fill="#76A259" />
      {[[156, 122, 2.5], [238, 118, 2], [302, 164, 2.2], [108, 166, 2], [188, 236, 2.4]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity="0.85" />
      ))}
    </>
  );
}

const DISH_RENDERERS = {
  pierogi: Pierogi,
  zurek: Zurek,
  bigos: Bigos,
  nalesniki: Nalesniki,
  toast: Toast,
  krem: Krem,
  curry: Curry,
  salatka: Salatka,
  owsianka: Owsianka,
  losos: Losos,
  sernik: Sernik,
  hummus: Hummus,
};

export function RecipeArt({ kind = 'custom', accent = '#D9A24A', className = '' }) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const backgroundId = `art-bg-${uid}`;
  const shadowId = `art-shadow-${uid}`;
  const Dish = DISH_RENDERERS[kind] || CustomDish;
  return (
    <svg
      className={`recipe-art ${className}`}
      viewBox="0 0 400 300"
      role="img"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={backgroundId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF8EB" />
          <stop offset="0.52" stopColor={accent} stopOpacity="0.55" />
          <stop offset="1" stopColor={accent} stopOpacity="0.95" />
        </linearGradient>
        <filter id={shadowId} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#3B1E10" floodOpacity="0.28" />
        </filter>
      </defs>
      <rect width="400" height="300" fill={`url(#${backgroundId})`} />
      <circle cx="354" cy="38" r="86" fill="#FFFFFF" opacity="0.2" />
      <circle cx="26" cy="282" r="70" fill={accent} opacity="0.32" />
      <path d="M0 250 C 84 224 136 268 216 252 C 304 234 342 260 400 240 L400 300 L0 300Z" fill="#FFFFFF" opacity="0.26" />
      <g fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.45">
        <path d="M32 42 q 10 -12 20 0 q 10 -12 20 0" />
        <path d="M338 266 q 8 -10 16 0 q 8 -10 16 0" />
      </g>
      <g opacity="0.9">
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={352 + (i % 2) * 14} cy={202 + i * 15} r="3" fill="#FFFFFF" opacity="0.38" />
        ))}
      </g>
      <g filter={`url(#${shadowId})`}>
        <Dish accent={accent} />
      </g>
    </svg>
  );
}
