import { AggregateRoot } from "../../../core/domain/AggregateRoot.js";
import { UniqueEntityID } from "../../../core/domain/UniqueEntityID.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { DateVO } from "../../Shared/Date.js";
import { AuthorID } from "../../Shared/AuthorID.js";
import { Algorithm } from "../ValueObjects/Algorithm.js";
import { Operation } from "../ValueObjects/Operation.js";
import { Resource } from "../ValueObjects/Resource.js";
import { Staff } from "../ValueObjects/Staff.js";
import { Dock } from "../ValueObjects/Dock.js";

/**
 * Properties required to create an OperationPlan aggregate.
 */
interface OperationPlanProps {
  /** Vessel IMO number - the vessel this operation plan is for */
  imo: string;
  /** Target day for which the plan is generated */
  day: DateVO;
  /** Author/creator of the plan */
  author: AuthorID;
  /** Algorithm used to generate the plan */
  algorithm: Algorithm;
  /** List of docks available for the plan (at least 1) */
  docks: Dock[];
  /** List of physical resources available for the plan (at least 1) */
  resources: Resource[];
  /** List of staff available for the plan (at least 1) */
  staff: Staff[];
  /** Sequence/collection of operations for the VVN(s) */
  operations: Operation[];
  /** Creation timestamp (date-only VO) */
  createdAt: DateVO;
  /** Manual change logs for edit history */
  changeLogs?: { date: DateVO; author: AuthorID; reason: string }[];
  /** Optional group id for batch created plans (e.g., GP-1) */
  groupId?: string;
}

/**
 * OperationPlan aggregate: aggregates operations related to one or more VVNs
 * for a given target day, including assigned resources and planned time windows.
 */
export class OperationPlan extends AggregateRoot<OperationPlanProps> {
  get imo(): string { return this.props.imo; }
  get day(): DateVO { return this.props.day; }
  get author(): AuthorID { return this.props.author; }
  get algorithm(): Algorithm { return this.props.algorithm; }
  get docks(): Dock[] { return this.props.docks; }
  get resources(): Resource[] { return this.props.resources; }
  get staff(): Staff[] { return this.props.staff; }
  get operations(): Operation[] { return this.props.operations; }
  get createdAt(): DateVO { return this.props.createdAt; }
  get changeLogs(): { date: DateVO; author: AuthorID; reason: string }[] { return this.props.changeLogs ?? []; }
  get groupId(): string | undefined { return this.props.groupId; }

  private constructor(props: OperationPlanProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /**
   * Factory to create an OperationPlan aggregate
   */
  public static create(props: {
    imo: string;
    day: DateVO;
    author: AuthorID;
    algorithm: Algorithm;
    docks: Dock[];
    resources: Resource[];
    staff: Staff[];
    operations: Operation[];
    createdAt: DateVO;
    changeLogs?: { date: DateVO; author: AuthorID; reason: string }[];
    groupId?: string;
  }, id?: UniqueEntityID): Result<OperationPlan> {
    const guardedProps = [
      { argument: props.imo, argumentName: "imo" },
      { argument: props.day, argumentName: "day" },
      { argument: props.author, argumentName: "author" },
      { argument: props.algorithm, argumentName: "algorithm" },
      { argument: props.docks, argumentName: "docks" },
      { argument: props.resources, argumentName: "resources" },
      { argument: props.staff, argumentName: "staff" },
      { argument: props.operations, argumentName: "operations" },
      { argument: props.createdAt, argumentName: "createdAt" },
    ];

    const guardResult = Guard.againstNullOrUndefinedBulk(guardedProps);
    if (!guardResult.succeeded) {
      return Result.fail<OperationPlan>(guardResult.message);
    }

    // Validate IMO format: 7 digits
    const imo = props.imo.trim();
    if (!/^\d{7}$/.test(imo)) {
      return Result.fail<OperationPlan>("Invalid IMO format. Expected 7 digits.");
    }

    if (!Array.isArray(props.docks)) {
      return Result.fail<OperationPlan>("docks must be an array");
    }

    if (!Array.isArray(props.resources)) {
      return Result.fail<OperationPlan>("resources must be an array");
    }

    if (!Array.isArray(props.staff)) {
      return Result.fail<OperationPlan>("staff must be an array");
    }

    if (!Array.isArray(props.operations)) {
      return Result.fail<OperationPlan>("operations must be an array");
    }

    // Business rule: Must have at least one dock
    if (props.docks.length === 0) {
      return Result.fail<OperationPlan>(
        "Operation plan must include at least one dock"
      );
    }

    // Business rule: Must have at least one resource
    if (props.resources.length === 0) {
      return Result.fail<OperationPlan>(
        "Operation plan must include at least one resource (PhysicalResource)"
      );
    }

    // Business rule: Must have at least one staff
    if (props.staff.length === 0) {
      return Result.fail<OperationPlan>(
        "Operation plan must include at least one staff member"
      );
    }

    // Build lookup maps
    const dockIds = new Set(props.docks.map(d => d.dockId));
    const resourceMap = new Map(props.resources.map(r => [r.resourceId, r]));
    const staffMap = new Map(props.staff.map(s => [s.staffId, s]));

    // Validate resources reference valid docks
    for (const resource of props.resources) {
      if (!dockIds.has(resource.dockId)) {
        return Result.fail<OperationPlan>(
          `Resource '${resource.resourceId}' references unknown dock ID: ${resource.dockId}`
        );
      }
    }

    // Validate staff reference valid docks
    for (const staffMember of props.staff) {
      if (!dockIds.has(staffMember.dockId)) {
        return Result.fail<OperationPlan>(
          `Staff '${staffMember.staffId}' references unknown dock ID: ${staffMember.dockId}`
        );
      }
    }

    // Validate operations
    for (const op of props.operations) {
      // Check operation references a valid dock
      if (!dockIds.has(op.dockId)) {
        return Result.fail<OperationPlan>(
          `Operation references unknown dock ID: ${op.dockId}`
        );
      }

      // Check operation references a valid resource
      const resource = resourceMap.get(op.assignedResourceId);
      if (!resource) {
        return Result.fail<OperationPlan>(
          `Operation references unknown resource ID: ${op.assignedResourceId}`
        );
      }

      // Check resource is at the same dock as the operation
      if (resource.dockId !== op.dockId) {
        return Result.fail<OperationPlan>(
          `Resource '${op.assignedResourceId}' is at dock '${resource.dockId}' but operation is at dock '${op.dockId}'`
        );
      }

      // Check staff - staff is always required
      const staffMember = staffMap.get(op.assignedStaffId);
      if (!staffMember) {
        return Result.fail<OperationPlan>(
          `Operation references unknown staff ID: ${op.assignedStaffId}`
        );
      }

      // Check staff is at the same dock as the operation
      if (staffMember.dockId !== op.dockId) {
        return Result.fail<OperationPlan>(
          `Staff '${op.assignedStaffId}' is at dock '${staffMember.dockId}' but operation is at dock '${op.dockId}'`
        );
      }
    }

    const operationPlan = new OperationPlan({
      ...props,
    }, id);

    return Result.ok<OperationPlan>(operationPlan);
  }

  /**
   * Appends a change log entry to the operation plan.
   */
  public addChangeLog(author: AuthorID, date: DateVO, reason: string): Result<void> {
    if (!reason || reason.trim().length === 0) {
      return Result.fail<void>('Change reason is required');
    }
    const logs = this.props.changeLogs ?? [];
    logs.push({ date, author, reason });
    this.props.changeLogs = logs;
    return Result.ok<void>();
  }

  /**
   * Adds an operation to the plan (can overlap with others).
   */
  public addOperation(op: Operation): Result<void> {
    const dockIds = new Set(this.props.docks.map(d => d.dockId));
    const resourceMap = new Map(this.props.resources.map(r => [r.resourceId, r]));
    const staffMap = new Map(this.props.staff.map(s => [s.staffId, s]));

    // Check operation references a valid dock
    if (!dockIds.has(op.dockId)) {
      return Result.fail<void>(`Operation references unknown dock ID: ${op.dockId}`);
    }

    // Check operation references a valid resource
    const resource = resourceMap.get(op.assignedResourceId);
    if (!resource) {
      return Result.fail<void>(`Operation references unknown resource ID: ${op.assignedResourceId}`);
    }

    // Check resource is at the same dock as the operation
    if (resource.dockId !== op.dockId) {
      return Result.fail<void>(
        `Resource '${op.assignedResourceId}' is at dock '${resource.dockId}' but operation is at dock '${op.dockId}'`
      );
    }

    // Check staff - staff is always required
    const staffMember = staffMap.get(op.assignedStaffId);
    if (!staffMember) {
      return Result.fail<void>(`Operation references unknown staff ID: ${op.assignedStaffId}`);
    }

    // Check staff is at the same dock as the operation
    if (staffMember.dockId !== op.dockId) {
      return Result.fail<void>(
        `Staff '${op.assignedStaffId}' is at dock '${staffMember.dockId}' but operation is at dock '${op.dockId}'`
      );
    }

    this.props.operations.push(op);
    return Result.ok<void>();
  }

  /**
   * Returns operations for a given vessel IMO.
   */
  public operationsForImo(imo: string): Operation[] {
    return this.props.operations.filter(o => o.imo === imo);
  }

  /**
   * Gets a dock by ID.
   */
  public getDockById(dockId: string): Dock | undefined {
    return this.props.docks.find(d => d.dockId === dockId);
  }

  /**
   * Gets a resource by ID.
   */
  public getResourceById(resourceId: string): Resource | undefined {
    return this.props.resources.find(r => r.resourceId === resourceId);
  }

  /**
   * Gets a staff member by ID.
   */
  public getStaffById(staffId: string): Staff | undefined {
    return this.props.staff.find(s => s.staffId === staffId);
  }
}
