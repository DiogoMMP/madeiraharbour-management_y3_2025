import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

/**
 * Properties required to create a Resource value object.
 */
interface ResourceProps {
  resourceId: string;
  /** The dock where this resource is located */
  dockId: string;
  /** Optional staff ID assigned to operate this resource */
  assignedStaffId: string | null;
}

/**
 * Value Object representing a physical resource (e.g., crane, forklift) in an Operation Plan.
 * A resource can optionally have an assigned staff member.
 */
export class Resource extends ValueObject<ResourceProps> {
  get resourceId(): string {
    return this.props.resourceId;
  }

  get dockId(): string {
    return this.props.dockId;
  }

  get assignedStaffId(): string | null {
    return this.props.assignedStaffId;
  }

  private constructor(props: ResourceProps) {
    super(props);
  }

  /**
   * Creates a new Resource value object after validating the input.
   */
  public static create(props: { resourceId: string; dockId: string; assignedStaffId?: string | null }): Result<Resource> {
    const guardBulk = Guard.againstNullOrUndefinedBulk([
      { argument: props.resourceId, argumentName: "resourceId" },
      { argument: props.dockId, argumentName: "dockId" },
    ]);
    if (!guardBulk.succeeded) {
      return Result.fail<Resource>(guardBulk.message);
    }

    const resourceId = props.resourceId.trim();
    if (resourceId.length === 0) {
      return Result.fail<Resource>("Resource ID must be a non-empty string");
    }

    const dockId = props.dockId.trim();
    if (dockId.length === 0) {
      return Result.fail<Resource>("Dock ID must be a non-empty string");
    }

    const assignedStaffId = props.assignedStaffId?.trim() || null;

    return Result.ok<Resource>(new Resource({
      resourceId,
      dockId,
      assignedStaffId,
    }));
  }
}
