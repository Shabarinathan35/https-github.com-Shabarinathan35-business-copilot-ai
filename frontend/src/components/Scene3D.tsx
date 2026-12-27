"use client";

// Quiet structural wrappers (kept exported so existing imports remain stable
// while removing distracting looping particle blobs and card tilt/scale slop).

export function Neural3DCanvas({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
      style={{
        backgroundImage:
          "radial-gradient(rgba(237,237,237,0.035) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
    />
  );
}

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}

export function Tilt3DCard({ children, className = "" }: Tilt3DCardProps) {
  return <div className={className}>{children}</div>;
}
