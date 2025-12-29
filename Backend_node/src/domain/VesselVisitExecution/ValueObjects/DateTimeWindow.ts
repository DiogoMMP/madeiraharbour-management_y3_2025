import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

interface DateTimeWindowProps {
  startISO: string;
  endISO: string;
}

/**
 * Value Object representing a precise datetime window (to minutes precision).
 */
export class DateTimeWindow extends ValueObject<DateTimeWindowProps> {
  get startISO(): string { return this.props.startISO; }
  get endISO(): string { return this.props.endISO; }

  private constructor(props: DateTimeWindowProps) { super(props); }

  public static create(startISO: string, endISO: string): Result<DateTimeWindow> {
    const gStart = Guard.againstNullOrUndefined(startISO, 'startISO');
    const gEnd = Guard.againstNullOrUndefined(endISO, 'endISO');
    if (!gStart.succeeded) return Result.fail<DateTimeWindow>(gStart.message);
    if (!gEnd.succeeded) return Result.fail<DateTimeWindow>(gEnd.message);

    const sTrim = (startISO as string).toString().trim();
    const eTrim = (endISO as string).toString().trim();
    if (sTrim.length === 0) return Result.fail<DateTimeWindow>('startISO must be a non-empty ISO string');
    if (eTrim.length === 0) return Result.fail<DateTimeWindow>('endISO must be a non-empty ISO string');

    const s = Date.parse(sTrim);
    const e = Date.parse(eTrim);
    if (Number.isNaN(s)) return Result.fail<DateTimeWindow>(`startISO '${sTrim}' is not a valid ISO date string`);
    if (Number.isNaN(e)) return Result.fail<DateTimeWindow>(`endISO '${eTrim}' is not a valid ISO date string`);

    if (s >= e) return Result.fail<DateTimeWindow>('startISO must be earlier than endISO');

    return Result.ok<DateTimeWindow>(new DateTimeWindow({ startISO: new Date(s).toISOString(), endISO: new Date(e).toISOString() }));
  }

  public static createFromDate(start: unknown, end: unknown): Result<DateTimeWindow> {
    const gStart = Guard.againstNullOrUndefined(start, 'start');
    const gEnd = Guard.againstNullOrUndefined(end, 'end');
    if (!gStart.succeeded) return Result.fail<DateTimeWindow>(gStart.message);
    if (!gEnd.succeeded) return Result.fail<DateTimeWindow>(gEnd.message);

    const sDate = new Date(start as any);
    const eDate = new Date(end as any);
    if (Number.isNaN(sDate.getTime())) return Result.fail<DateTimeWindow>('start is not a valid Date');
    if (Number.isNaN(eDate.getTime())) return Result.fail<DateTimeWindow>('end is not a valid Date');

    return DateTimeWindow.create(sDate.toISOString(), eDate.toISOString());
  }

  public overlaps(other: DateTimeWindow): boolean {
    const s1 = Date.parse(this.startISO);
    const e1 = Date.parse(this.endISO);
    const s2 = Date.parse(other.startISO);
    const e2 = Date.parse(other.endISO);
    return s1 < e2 && s2 < e1;
  }

  public get durationMinutes(): number {
    return Math.round((Date.parse(this.endISO) - Date.parse(this.startISO)) / 60000);
  }

  public override toString(): string {
    return `${this.startISO}/${this.endISO}`;
  }
}

