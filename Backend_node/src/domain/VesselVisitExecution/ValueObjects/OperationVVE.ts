import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { DateTimeWindow } from "./DateTimeWindow.js";

export enum OperationVVEStatus {
  Started = "Started",
  Completed = "Completed",
  Delayed = "Delayed",
  Canceled = "Canceled"
}

interface OperationVVEProps {
  imo: string;
  operationType: string; // e.g., Preparing, Unloading, Loading
  dockId: string;
  timeWindow: DateTimeWindow; // actual/executed window
  assignedResourceId?: string;
  assignedStaffId?: string;
  status: OperationVVEStatus;
}

export class OperationVVE extends ValueObject<OperationVVEProps> {
  get imo(): string { return this.props.imo; }
  get operationType(): string { return this.props.operationType; }
  get dockId(): string { return this.props.dockId; }
  get timeWindow(): DateTimeWindow { return this.props.timeWindow; }
  get assignedResourceId(): string | undefined { return this.props.assignedResourceId; }
  get assignedStaffId(): string | undefined { return this.props.assignedStaffId; }
  get status(): OperationVVEStatus { return this.props.status; }

  private constructor(props: OperationVVEProps) { super(props); }

  public static create(props: {
    imo: string;
    operationType: string;
    dockId: string;
    timeWindow: DateTimeWindow;
    status: OperationVVEStatus;
    assignedResourceId?: string;
    assignedStaffId?: string;
  }): Result<OperationVVE> {
    const guard = Guard.againstNullOrUndefinedBulk([
      { argument: props.imo, argumentName: 'imo' },
      { argument: props.operationType, argumentName: 'operationType' },
      { argument: props.dockId, argumentName: 'dockId' },
      { argument: props.timeWindow, argumentName: 'timeWindow' },
      { argument: props.status, argumentName: 'status' }
    ]);
    if (!guard.succeeded) return Result.fail<OperationVVE>(guard.message);

    const imo = props.imo.trim();
    if (imo.length === 0) return Result.fail<OperationVVE>('IMO must be a non-empty string');
    if (!/^\d{7}$/.test(imo)) return Result.fail<OperationVVE>('Invalid IMO format. Expected 7 digits.');

    const dockId = props.dockId.trim();
    if (dockId.length === 0) return Result.fail<OperationVVE>('Dock ID must be a non-empty string');

    const opType = props.operationType.trim();
    if (opType.length === 0) return Result.fail<OperationVVE>('Operation type must be a non-empty string');

    return Result.ok<OperationVVE>(new OperationVVE({
      imo,
      operationType: opType,
      dockId,
      timeWindow: props.timeWindow,
      assignedResourceId: props.assignedResourceId,
      assignedStaffId: props.assignedStaffId,
      status: props.status
    }));
  }

  public overlaps(other: OperationVVE): boolean {
    return this.timeWindow.overlaps(other.timeWindow);
  }
}
