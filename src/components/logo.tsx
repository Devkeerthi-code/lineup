export function LogoMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="7" fill="var(--accent)" />
      <rect x="8" y="9" width="16" height="2.5" rx="1.25" fill="var(--accent-fg)" />
      <rect x="8" y="14.75" width="11" height="2.5" rx="1.25" fill="var(--accent-fg)" opacity="0.8" />
      <rect x="8" y="20.5" width="6" height="2.5" rx="1.25" fill="var(--accent-fg)" opacity="0.6" />
    </svg>
  );
}
