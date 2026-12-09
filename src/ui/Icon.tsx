export const Icon = ({ name, size = 18 }: { name: string; size?: number }) => {
  const paths: Record<string, string> = {
    home: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
    doc: "M6 2h8l4 4v16H6z M14 2v5h5 M9 12h6 M9 16h6",
    check: "m4 12 5 5L20 6",
    box: "M4 7 12 3l8 4-8 4z M4 7v10l8 4 8-4V7 M12 11v10",
    chart: "M4 20V10 M10 20V4 M16 20v-7 M22 20H2",
    bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
    log: "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5",
    gear: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M4.9 4.9 7 7 M17 17l2.1 2.1 M2 12h3 M19 12h3 M4.9 19.1 7 17 M17 7l2.1-2.1",
    search: "m21 21-4.3-4.3 M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4",
    chevron: "m9 18 6-6-6-6",
    arrow: "m9 18 6-6-6-6",
    plus: "M12 5v14 M5 12h14",
    close: "M6 6l12 12M18 6 6 18",
    alert: "M12 3 2 21h20z M12 9v5 M12 18h.01",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 22a8 8 0 0 1 16 0",
    filter: "M4 5h16l-6 7v6l-4 2v-8z",
    clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2",
    download: "M12 3v12m0 0 5-5m-5 5-5-5 M5 21h14",
    upload: "M12 16V4m0 0 5 5m-5-5L7 9 M4 20h16",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12m10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
    lock: "M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z",
    menu: "M4 6h16 M4 12h16 M4 18h16",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.doc} />
    </svg>
  );
};
