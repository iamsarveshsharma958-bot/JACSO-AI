interface JacsoLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export function JacsoLogo({ size = 'md' }: JacsoLogoProps) {
  const dimensions =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-8 h-8';

  return (
    <span
      className={`${dimensions} relative inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 shadow-sm shadow-violet-900/30`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className="w-[62%] h-[62%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M16 4L26 9.75V22.25L16 28L6 22.25V9.75L16 4Z"
          stroke="white"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M16 10.5V18.5C16 20.1569 14.6569 21.5 13 21.5C11.8 21.5 10.8 20.8 10.35 19.8"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="20.5" cy="12.5" r="1.75" fill="white" />
      </svg>
    </span>
  );
}
