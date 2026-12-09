export default function BrandLogo({ size = 30 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        fill="#161a23"
        stroke="rgba(255, 255, 255, 0.16)"
        strokeWidth="1.5"
      />
      {/* Custom JT monogram */}
      <path
        d="M12.5 10V18.2C12.5 20.1 11.3 21.5 9.5 21.5C8.6 21.5 7.9 21.2 7.5 20.8"
        stroke="#f4f5f7"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M16 10.5H23.5M19.75 10.5V21"
        stroke="#34d399"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
