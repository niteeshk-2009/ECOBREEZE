import { cn } from "@/lib/utils";

interface EcoBreezeLogoProps {
  className?: string;
}

/**
 * Minimal ECOBREEZE mark combining airflow trajectories and a geometric leaf-vane.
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
        d="M4.5 11.5H17.5C19.433 11.5 21 9.933 21 8C21 6.067 19.433 4.5 17.5 4.5C15.95 4.5 14.635 5.507 14.175 6.9"
        stroke="var(--accent-primary)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M4.5 16.5H20.5C22.433 16.5 24 18.067 24 20C24 21.933 22.433 23.5 20.5 23.5C18.95 23.5 17.635 22.493 17.175 21.1"
        stroke="var(--accent-secondary)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M6.5 14H13.5C13.5 14 11.75 10.75 9 10.75C7.15 10.75 5.95 12.1 6.5 14Z"
        fill="var(--accent-primary)"
        fillOpacity="0.22"
        stroke="var(--accent-primary)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
