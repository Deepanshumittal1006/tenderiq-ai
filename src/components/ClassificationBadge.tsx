import { ClassificationCode } from "@/types/tender";
import { CLASSIFICATION_META } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";

export function ClassificationBadge({
  code,
  compact = false,
}: {
  code: ClassificationCode;
  compact?: boolean;
}) {
  const meta = CLASSIFICATION_META[code];
  return (
    <Badge className={meta.badgeClass} title={meta.description}>
      <span className="font-mono font-semibold">{meta.code}</span>
      {!compact && <span>· {meta.label}</span>}
    </Badge>
  );
}
