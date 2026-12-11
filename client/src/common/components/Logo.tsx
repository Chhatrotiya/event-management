/** Ticket-shaped brand mark. */
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" fill="none" className={className}>
      <rect width="64" height="64" rx="16" className="fill-gold-400" />
      <path
        d="M12 22a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v5a5 5 0 0 0 0 10v5a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4v-5a5 5 0 0 0 0-10v-5z"
        className="fill-ink-950"
      />
      <path d="M41 22v20" className="stroke-gold-400" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 5" />
    </svg>
  );
}

export function Wordmark({ className = '', size = 'text-xl' }: { className?: string; size?: string }) {
  return <span className={`font-display font-bold tracking-tight ${size} ${className}`}>Eventful</span>;
}
