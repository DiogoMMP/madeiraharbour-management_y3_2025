import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

/**
 * Types of resources that can be assigned in an Operation Plan.
 */
export type ResourceType = "PhysicalResource" | "Staff";

/**
 * Properties required to create an AssignedResource value object.
 */
interface AssignedResourceProps {
  resourceId: string;
  type: ResourceType;
  quantity: number; // e.g., number of workers or units
}

/**
 * Value Object representing a resource assigned in an Operation Plan.
 */
export class AssignedResource extends ValueObject<AssignedResourceProps> {
  /**
   * Gets the ID of the assigned resource.
   */
  get resourceId(): string {
    return this.props.resourceId;
  }

  /**
   * Gets the type of the assigned resource.
   */
  get type(): ResourceType {
    return this.props.type;
  }

  /**
   * Gets the quantity of the assigned resource.
   */
  get quantity(): number {
    return this.props.quantity;
  }

  /**
   * Private constructor to enforce the use of the static create method.
   * @param props - The properties of the AssignedResource.
   * @private
   */
  private constructor(props: AssignedResourceProps) {
    super(props);
  }

  /**
   * Creates a new AssignedResource value object after validating the input.
   * @param props
   */
  public static create(props: AssignedResourceProps): Result<AssignedResource> {
    const guardBulk = Guard.againstNullOrUndefinedBulk([
      { argument: props.resourceId, argumentName: "resourceId" },
      { argument: props.type, argumentName: "type" },
      { argument: props.quantity, argumentName: "quantity" },
    ]);
    if (!guardBulk.succeeded) {
      return Result.fail<AssignedResource>(guardBulk.message);
    }

    if (props.quantity <= 0) {
      return Result.fail<AssignedResource>("AssignedResource quantity must be a positive number");
    }

    return Result.ok<AssignedResource>(new AssignedResource({
      resourceId: props.resourceId,
      type: props.type,
      quantity: props.quantity,
    }));
  }
}
