type P = { size?: number };
const make = (d: React.ReactNode) =>
  function Icon({ size = 20 }: P) {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        {d}
      </svg>
    );
  };

export const ArrowRight = make(<path d="M3 10h13M11 5l5 5-5 5" />);
export const ArrowLeft = make(<path d="M17 10H4M9 5l-5 5 5 5" />);
export const ArrowDown = make(<path d="M10 3v13M5 11l5 5 5-5" />);
export const Plus = make(<path d="M10 3v14M3 10h14" />);
export const Minus = make(<path d="M3 10h14" />);
export const Close = make(<path d="m4 4 12 12M16 4 4 16" />);
export const Search = make(<><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 5 5" /></>);
export const Clipboard = make(<><path d="M5 4H3.5v14h13V4H15" /><path d="M7 2.5h6v3H7zM7 10h6M7 13.5h6" /></>);
export const User = make(<><circle cx="10" cy="7" r="3.5" /><path d="M3 18c.6-4 3.2-6 7-6s6.400 2 7 6" /></>);
export const Chat = make(<path d="M2.500 3.500h15v10.500H9l-4 3.500V14H2.500z" />);
export const Check = make(<path d="m4 10.500 4 4 8-9" />);
export const Copy = make(<><path d="M7 7h10v10H7z" /><path d="M13 7V3H3v10h4" /></>);
export const Pin = make(<><path d="M10 18s6-5.500 6-10a6 6 0 1 0-12 0c0 4.500 6 10 6 10Z" /><circle cx="10" cy="8" r="2.200" /></>);
export const Gear = make(<><circle cx="10" cy="10" r="2.700" /><path d="M10 2v2.500M10 15.500V18M2 10h2.500M15.500 10H18M4.300 4.300l1.800 1.800M13.900 13.900l1.800 1.800M15.700 4.300l-1.800 1.800M6.100 13.900l-1.800 1.800" /></>);
export const Send = make(<path d="m3 3.500 14 6.500-14 6.500 2.500-6.500zM5.500 10H17" />);
export const Instagram = make(<><path d="M3 3h14v14H3z" /><circle cx="10" cy="10" r="3.300" /><path d="M14 5.800h.1" strokeWidth="2" /></>);
export const WhatsApp = make(<><path d="m3 17 1.100-3.600A7 7 0 1 1 6.800 16z" /><path d="M7.500 7c0 3 2.500 5.500 5.500 5.500l.8-1.500-2-.9-.8.8c-1-.5-1.600-1.100-2-2l.8-.8-.9-2z" /></>);
export const Rotate = make(<><path d="M16.500 10a6.500 6.500 0 1 1-2-4.700" /><path d="M15 2v4h-4" /></>);
export const Explode = make(<path d="M8 8 3 3M3 7V3h4M12 8l5-5M13 3h4v4M8 12l-5 5M3 13v4h4M12 12l5 5M17 13v4h-4" />);
export const Ruler = make(<path d="M2 7h16v6H2zM5 7v3M8 7v2M11 7v3M14 7v2" />);
export const Wrench = make(<path d="M12.500 7.500 4 16l-1.500-1.500L11 6a4 4 0 0 1 5-4L13.500 4.500l2 2L18 4a4 4 0 0 1-5.500 3.500Z" />);
