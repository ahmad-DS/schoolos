import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { attendanceRisk, RISK_LABELS, type RiskLevel } from "@/lib/domain/attendance";

const TONE: Record<RiskLevel, StatusTone> = { none: "success", watch: "caution", at_risk: "warning", critical: "danger" };

export function RiskBadge({ rate, streak, marked }: { rate: number | null; streak: number; marked: number }) {
  const risk = attendanceRisk({ rate, streak, marked });
  if (marked === 0) return <StatusBadge tone="neutral">No data</StatusBadge>;
  return (
    <StatusBadge tone={TONE[risk.level]} title={risk.reasons.join(" · ") || undefined}>
      {RISK_LABELS[risk.level]}
    </StatusBadge>
  );
}
