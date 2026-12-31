import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { shiftTime } from "@/lib/event-fields";

export function Counter({
  label,
  value,
  onChange,
  time = false,
  invalid = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  time?: boolean;
  invalid?: boolean;
}) {
  const adjust = (direction: number) =>
    onChange(
      time
        ? shiftTime(value, direction * 15)
        : String(Math.max(1, (Number(value) || 1) + direction)),
    );
  return (
    <div className="counter">
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={`− ${label}`}
        onClick={() => adjust(-1)}
      >
        <Minus size={16} />
      </Button>
      <Input
        aria-label={label}
        aria-invalid={invalid}
        type={time ? "time" : "number"}
        min={time ? undefined : 1}
        step={time ? 900 : 1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={`+ ${label}`}
        onClick={() => adjust(1)}
      >
        <Plus size={16} />
      </Button>
    </div>
  );
}
