interface BadgeProps {
  color: string;
  label: string;
}

export default function Badge({ color, label }: BadgeProps) {
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
      style={{ backgroundColor: color + "26", color: darkenColor(color) }}
    >
      {label}
    </span>
  );
}

function darkenColor(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.floor(r * 0.6)}, ${Math.floor(g * 0.6)}, ${Math.floor(b * 0.6)})`;
}

export function DocumentStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    PENDING: { label: "Pendiente", color: "#94a3b8" },
    UPLOADED: { label: "Recibido", color: "#3b82f6" },
    APPROVED: { label: "Aprobado", color: "#22c55e" },
    REJECTED: { label: "Observado", color: "#f59e0b" },
  };
  const { label, color } = map[status] ?? { label: status, color: "#94a3b8" };
  return <Badge color={color} label={label} />;
}
