import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { AssignedResource } from "./AssignedResource.js";
import { TimeWindow } from "./TimeWindow.js";

/**
 * Properties required to create an Operation value object.
 */
interface OperationProps {
  /** Vessel IMO number associated to the operation */
  imo: string;
  /** Planned time window (start/end within a day) */
  timeWindow: TimeWindow;
  /** Assigned resource for the operation */
  assignedResource: AssignedResource;
}

/**
 * Value Object representing a single cargo operation for a VVN.
 * Multiple operations can exist for the same plan and may overlap in time.
 */
export class Operation extends ValueObject<OperationProps> {
  get imo(): string { return this.props.imo; }
  get timeWindow(): TimeWindow { return this.props.timeWindow; }
  get assignedResource(): AssignedResource { return this.props.assignedResource; }

  private constructor(props: OperationProps) { super(props); }

  /**
   * Create an Operation value object.
   */
  public static create(props: {
    imo: string;
    timeWindow: TimeWindow;
    assignedResource: AssignedResource;
  }): Result<Operation> {
    const guardBulk = Guard.againstNullOrUndefinedBulk([
      { argument: props.imo, argumentName: "imo" },
      { argument: props.timeWindow, argumentName: "timeWindow" },
      { argument: props.assignedResource, argumentName: "assignedResource" },
    ]);
    if (!guardBulk.succeeded) return Result.fail<Operation>(guardBulk.message);

    const imo = props.imo.trim();
    if (imo.length === 0) return Result.fail<Operation>("IMO must be a non-empty string");
    // Basic IMO format check: seven digits
    if (!/^\d{7}$/.test(imo)) {
      return Result.fail<Operation>("Invalid IMO format. Expected 7 digits.");
    }

    return Result.ok<Operation>(new Operation({
      imo,
      timeWindow: props.timeWindow,
      assignedResource: props.assignedResource,
    }));
  }

  public overlaps(other: Operation): boolean {
    return this.timeWindow.overlaps(other.timeWindow);
  }
}
