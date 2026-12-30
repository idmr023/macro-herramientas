/** Isotipo recreado a partir del video. Reemplázalo por el archivo oficial si lo tienes en vector. */
export function Hex({ plate = false }: { plate?: boolean }) {
  const id = plate ? "p" : "l";
  return (
    <svg viewBox="0 0 120 134" aria-hidden="true">
      <defs>
        <linearGradient id={`rim-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f4f4" />
          <stop offset=".45" stopColor="#6b6f76" />
          <stop offset=".6" stopColor="#d9dce0" />
          <stop offset="1" stopColor="#5a5e65" />
        </linearGradient>
        <linearGradient id={`face-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3d42" />
          <stop offset="1" stopColor="#17181a" />
        </linearGradient>
        <linearGradient id={`m-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".5" stopColor="#e4e6e9" />
          <stop offset=".52" stopColor="#8a8f97" />
          <stop offset="1" stopColor="#c9cdd2" />
        </linearGradient>
      </defs>
      <path d="M60 3 116 35v64L60 131 4 99V35z" fill={`url(#rim-${id})`} />
      <path d="M60 9.500 110.500 38.400v57.200L60 124.500 9.500 95.600V38.400z" fill={`url(#face-${id})`} />
      <path d="M60 15 105.700 41v52L60 119 14.300 93V41z" fill="none" stroke="#5c6067" strokeWidth=".8" />
      <path d="M23 96V41h15l22 29 22-29h15v55H83V64L63.500 89h-7L37 64v32z" fill={`url(#m-${id})`} />
      <path d="M23 102h74v5H23z" fill="#0f62fe" />
    </svg>
  );
}
