import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

/**
 * Value Object representing a time window within a single day using whole hours.
 * Hours are integers in the range 1..24.
 */
interface TimeWindowProps {
  startHour: number;
  endHour: number;
}

export class TimeWindow extends ValueObject<TimeWindowProps> {
  get startHour(): number { return this.props.startHour; }
  get endHour(): number { return this.props.endHour; }

  private constructor(props: TimeWindowProps) { super(props); }

  /**
   * Create a TimeWindow from hour values.
   */
  public static create(startHour: number, endHour: number): Result<TimeWindow> {
    const gStart = Guard.againstNullOrUndefined(startHour, "startHour");
    const gEnd = Guard.againstNullOrUndefined(endHour, "endHour");
    if (!gStart.succeeded) return Result.fail<TimeWindow>(gStart.message);
    if (!gEnd.succeeded) return Result.fail<TimeWindow>(gEnd.message);

    if (!TimeWindow.isValidRange(startHour, endHour)) {
      return Result.fail<TimeWindow>("Invalid time window. Expected 1 <= start <= end <= 24.");
    }

    return Result.ok<TimeWindow>(new TimeWindow({ startHour, endHour }));
  }

  /**
   * Parse a time window from strings in H or HH format (01..24).
   */
  public static parse(start: string, end: string): Result<TimeWindow> {
    const startH = TimeWindow.tryParseHour(start);
    const endH = TimeWindow.tryParseHour(end);
    if (startH === null || endH === null) {
      return Result.fail<TimeWindow>("Invalid hour format. Expected 1..24 or zero-padded 01..24");
    }
    return TimeWindow.create(startH, endH);
  }

  /**
   * Returns true if the ranges overlap (using [startHour, endHour) semantics).
   */
  public overlaps(other: TimeWindow): boolean {
    // [startHour, endHour) semantics; zero-length windows never overlap
    return this.startHour < other.endHour && other.startHour < this.endHour;
  }

  public override toString(): string {
    return `${TimeWindow.formatHour(this.startHour)}-${TimeWindow.formatHour(this.endHour)}`;
  }

  private static isValidRange(startHour: number, endHour: number): boolean {
    if (!Number.isInteger(startHour) || !Number.isInteger(endHour)) return false;
    if (startHour < 1 || startHour > 24) return false;
    if (endHour < 1 || endHour > 24) return false;
    if (startHour > endHour) return false;
    return true;
  }

  private static tryParseHour(hh: string): number | null {
    if (!hh || hh.trim().length === 0) return null;
    const trimmed = hh.trim();
    if (!/^\d{1,2}$/.test(trimmed)) return null;
    const h = Number(trimmed);
    if (!Number.isFinite(h)) return null;
    if (h < 1 || h > 24) return null;
    return h;
  }

  private static formatHour(h: number): string {
    return String(h).padStart(2, "0");
  }
}
