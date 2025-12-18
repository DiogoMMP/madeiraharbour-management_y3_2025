import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

/**
 * Value Object representing a time window within a single day.
 * Hours are integers in the range 1..24 representing the hour of the day.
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
   * Create a TimeWindow from start and end hours.
   * @param startHour - Start hour (1-24)
   * @param endHour - End hour (1-24)
   */
  public static create(startHour: number, endHour: number): Result<TimeWindow> {
    const gStart = Guard.againstNullOrUndefined(startHour, "startHour");
    const gEnd = Guard.againstNullOrUndefined(endHour, "endHour");

    if (!gStart.succeeded) return Result.fail<TimeWindow>(gStart.message);
    if (!gEnd.succeeded) return Result.fail<TimeWindow>(gEnd.message);

    if (!Number.isInteger(startHour) || !Number.isInteger(endHour)) {
      return Result.fail<TimeWindow>("Hours must be integers.");
    }

    if (startHour < 1 || startHour > 24) {
      return Result.fail<TimeWindow>("Start hour must be between 1 and 24.");
    }

    if (endHour < 1 || endHour > 24) {
      return Result.fail<TimeWindow>("End hour must be between 1 and 24.");
    }

    if (startHour > endHour) {
      return Result.fail<TimeWindow>("Start hour must be before or equal to end hour.");
    }

    return Result.ok<TimeWindow>(new TimeWindow({ startHour, endHour }));
  }

  /**
   * Returns the duration in hours.
   */
  public get durationHours(): number {
    return this.props.endHour - this.props.startHour;
  }

  /**
   * Returns true if the ranges overlap (using [start, end) semantics).
   */
  public overlaps(other: TimeWindow): boolean {
    return this.props.startHour < other.props.endHour && other.props.startHour < this.props.endHour;
  }

  public override toString(): string {
    return `${this.props.startHour}-${this.props.endHour}`;
  }
}

