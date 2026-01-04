import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { TimeWindow } from "./TimeWindow.js";
import { OperationType } from "./OperationType.js";

/**
 * Properties required to create an Operation value object.
 */
interface OperationProps {
  /** Vessel IMO number associated to the operation */
  imo: string;
  /** Type of operation: Preparing, Unloading, or Loading */
  operationType: OperationType;
  /** The dock where this operation takes place */
  dockId: string;
  /** Planned time window (start/end within a day) */
  timeWindow: TimeWindow;
  /** ID of the assigned resource (must exist in OperationPlan.resources and have same dockId) */
  assignedResourceId: string;
  /** ID of the assigned staff (optional, must exist in OperationPlan.staff and have same dockId) */
  assignedStaffId: string;
}

/**
 * Value Object representing a single cargo operation for a VVN.
 * Multiple operations can exist for the same plan and may overlap in time.
 * Operations are ordered: Preparing -> Unloading -> Loading
 */
export class Operation extends ValueObject<OperationProps> {
  get imo(): string { return this.props.imo; }
  get operationType(): OperationType { return this.props.operationType; }
  get dockId(): string { return this.props.dockId; }
  get timeWindow(): TimeWindow { return this.props.timeWindow; }
  get assignedResourceId(): string { return this.props.assignedResourceId; }
  get assignedStaffId(): string { return this.props.assignedStaffId; }

  private constructor(props: OperationProps) { super(props); }

  /**
   * Create an Operation value object.
   */
  public static create(props: {
    imo: string;
    operationType: OperationType;
    dockId: string;
    timeWindow: TimeWindow;
    assignedResourceId: string;
    assignedStaffId: string;
  }): Result<Operation> {
    const guardBulk = Guard.againstNullOrUndefinedBulk([
      { argument: props.imo, argumentName: "imo" },
      { argument: props.operationType, argumentName: "operationType" },
      { argument: props.dockId, argumentName: "dockId" },
      { argument: props.timeWindow, argumentName: "timeWindow" },
      { argument: props.assignedResourceId, argumentName: "assignedResourceId" },
    ]);
    if (!guardBulk.succeeded) return Result.fail<Operation>(guardBulk.message);

    const imo = props.imo.trim();
    if (imo.length === 0) return Result.fail<Operation>("IMO must be a non-empty string");
    // Basic IMO format check: seven digits
    if (!/^\d{7}$/.test(imo)) {
      return Result.fail<Operation>("Invalid IMO format. Expected 7 digits.");
    }

    const dockId = props.dockId.trim();
    if (dockId.length === 0) {
      return Result.fail<Operation>("Dock ID must be a non-empty string");
    }

    const assignedResourceId = props.assignedResourceId.trim();
    if (assignedResourceId.length === 0) {
      return Result.fail<Operation>("Assigned resource ID must be a non-empty string");
    }

    const assignedStaffId = props.assignedStaffId.trim();
    if (assignedStaffId.length === 0) {
      return Result.fail<Operation>("Assigned staff ID must be a non-empty string");
    }

    return Result.ok<Operation>(new Operation({
      imo,
      operationType: props.operationType,
      dockId,
      timeWindow: props.timeWindow,
      assignedResourceId,
      assignedStaffId,
    }));
  }

  public overlaps(other: Operation): boolean {
    return this.timeWindow.overlaps(other.timeWindow);
  }

  /**
   * Compares two operations by their type order.
   * Returns negative if this should come before other, positive if after, 0 if same type.
   */
  public compareByTypeOrder(other: Operation): number {
    return this.operationType.compareTo(other.operationType);
  }
}
