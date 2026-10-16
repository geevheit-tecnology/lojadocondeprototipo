import { SVGProps } from "react";
const paths = {
  search: "m21 21-4.4-4.4 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0",
  bag: "M5 7h14l1 14H4L5 7Z M8 8V6a4 4 0 0 1 8 0v2",
  user: "M20 21v-2a7 7 0 0 0-14 0v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  box: "m3 7 9-5 9 5v10l-9 5-9-5V7Z m0 0 9 5 9-5 M12 12v10 M7.5 4.5l9 5",
  arrow: "M4 12h16 m-6-6 6 6-6 6",
  chevron: "m9 5 7 7-7 7",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  shield: "m12 2 8 3v6c0 6-8 11-8 11S4 17 4 11V5l8-3Z m-4 10 3 3 5-5",
  tag: "M3 3h8l10 10-8 8L3 11V3Z M7 7h.01",
  shirt: "m8 3 4 2 4-2 6 4-3 5-3-2v11H8V10l-3 2-3-5 6-4Z",
  bottle: "M9 2h6v4H9z M8 6h8v4l3 3v9H5v-9l3-3V6Z M5 15h14",
  sparkles: "m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z",
  gift: "M3 8h18v4H3z M5 12v10h14V12 M12 8v14 M12 8H8a3 3 0 1 1 3-3l1 3Z M12 8h4a3 3 0 1 0-3-3l-1 3Z",
  heart:
    "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
  crown: "m3 6 4 4 5-7 5 7 4-4-2 13H5L3 6Z M5 22h14",
  check: "m5 12 4 4L19 6",
  up: "m6 14 6-6 6 6",
  close: "m6 6 12 12 M18 6 6 18",
};
export function Icon({
  name,
  ...props
}: SVGProps<SVGSVGElement> & { name: keyof typeof paths }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name]} />
    </svg>
  );
}
