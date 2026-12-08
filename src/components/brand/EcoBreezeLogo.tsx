import { cn } from "@/lib/utils";

interface EcoBreezeLogoProps {
  className?: string;
}

/**
 * Minimal ECOBREEZE airflow mark matching the blue reference identity.
 */
export function EcoBreezeLogo({ className }: EcoBreezeLogoProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5", className)}
    >
      <path
        d="M4 10.5H17.5C19.433 10.5 21 8.933 21 7C21 5.067 19.433 3.5 17.5 3.5C15.95 3.5 14.635 4.507 14.175 5.9"
        stroke="var(--accent-primary)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M4 14.5H22C23.657 14.5 25 15.843 25 17.5C25 19.157 23.657 20.5 22 20.5"
        stroke="var(--accent-bright)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M6.5 18.5H17.5C19.157 18.5 20.5 19.843 20.5 21.5C20.5 23.157 19.157 24.5 17.5 24.5C16.1 24.5 14.95 23.55 14.6 22.25"
        stroke="var(--accent-secondary)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
