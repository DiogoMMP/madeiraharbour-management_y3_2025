import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

/**
 * Properties required to create a Staff value object.
 */
interface StaffProps {
  staffId: string;
  /** The dock where this staff member works */
  dockId: string;
  /** Optional resource ID this staff member is assigned to operate */
  assignedResourceId: string | null;
}

/**
 * Value Object representing a staff member in an Operation Plan.
 * A staff member can optionally be assigned to operate a resource.
 */
export class Staff extends ValueObject<StaffProps> {
  get staffId(): string {
    return this.props.staffId;
  }

  get dockId(): string {
    return this.props.dockId;
  }

  get assignedResourceId(): string | null {
    return this.props.assignedResourceId;
  }

  private constructor(props: StaffProps) {
    super(props);
  }

  /**
   * Creates a new Staff value object after validating the input.
   */
  public static create(props: { staffId: string; dockId: string; assignedResourceId?: string | null }): Result<Staff> {
    const guardBulk = Guard.againstNullOrUndefinedBulk([
      { argument: props.staffId, argumentName: "staffId" },
      { argument: props.dockId, argumentName: "dockId" },
    ]);
    if (!guardBulk.succeeded) {
      return Result.fail<Staff>(guardBulk.message);
    }

    const staffId = props.staffId.trim();
    if (staffId.length === 0) {
      return Result.fail<Staff>("Staff ID must be a non-empty string");
    }

    const dockId = props.dockId.trim();
    if (dockId.length === 0) {
      return Result.fail<Staff>("Dock ID must be a non-empty string");
    }

    const assignedResourceId = props.assignedResourceId?.trim() || null;

    return Result.ok<Staff>(new Staff({
      staffId,
      dockId,
      assignedResourceId,
    }));
  }
}
