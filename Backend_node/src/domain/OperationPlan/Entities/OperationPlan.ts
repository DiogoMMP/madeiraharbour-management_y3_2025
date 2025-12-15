import { AggregateRoot } from "../../../core/domain/AggregateRoot.js";
import { UniqueEntityID } from "../../../core/domain/UniqueEntityID.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { DateVO } from "../../Shared/Date.js";
import { AuthorID } from "../../Shared/AuthorID.js";
import { Algorithm } from "../ValueObjects/Algorithm.js";
import { Operation } from "../ValueObjects/Operation.js";

/**
 * Properties required to create an OperationPlan aggregate.
 */
interface OperationPlanProps {
  /** Target day for which the plan is generated */
  day: DateVO;
  /** Author/creator of the plan */
  author: AuthorID;
  /** Algorithm used to generate the plan */
  algorithm: Algorithm;
  /** Sequence/collection of operations for the VVN(s) */
  operations: Operation[];
  /** Creation timestamp (date-only VO) */
  createdAt: DateVO;
}

/**
 * OperationPlan aggregate: aggregates operations related to one or more VVNs
 * for a given target day, including assigned resources and planned time windows.
 */
export class OperationPlan extends AggregateRoot<OperationPlanProps> {
  get day(): DateVO { return this.props.day; }
  get author(): AuthorID { return this.props.author; }
  get algorithm(): Algorithm { return this.props.algorithm; }
  get operations(): Operation[] { return this.props.operations; }
  get createdAt(): DateVO { return this.props.createdAt; }

  private constructor(props: OperationPlanProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /**
   * Factory to create an OperationPlan aggregate
   */
  public static create(props: {
    day: DateVO;
    author: AuthorID;
    algorithm: Algorithm;
    operations: Operation[];
    createdAt: DateVO;
  }, id?: UniqueEntityID): Result<OperationPlan> {
    const guardedProps = [
      { argument: props.day, argumentName: "day" },
      { argument: props.author, argumentName: "author" },
      { argument: props.algorithm, argumentName: "algorithm" },
      { argument: props.operations, argumentName: "operations" },
      { argument: props.createdAt, argumentName: "createdAt" },
    ];

    const guardResult = Guard.againstNullOrUndefinedBulk(guardedProps);
    if (!guardResult.succeeded) {
      return Result.fail<OperationPlan>(guardResult.message);
    }

    if (!Array.isArray(props.operations)) {
      return Result.fail<OperationPlan>("operations must be an array");
    }

    // Business rule: Every operation plan must have at least one crane and one staff
    const hasPhysicalResource = props.operations.some(
      op => op.assignedResource.type === 'PhysicalResource'
    );
    const hasStaff = props.operations.some(
      op => op.assignedResource.type === 'Staff'
    );

    if (!hasPhysicalResource) {
      return Result.fail<OperationPlan>(
        "Operation plan must include at least one operation with a PhysicalResource (crane)"
      );
    }

    if (!hasStaff) {
      return Result.fail<OperationPlan>(
        "Operation plan must include at least one operation with Staff"
      );
    }

    const operationPlan = new OperationPlan({
      ...props,
    }, id);

    return Result.ok<OperationPlan>(operationPlan);
  }

  /**
   * Adds an operation to the plan (can overlap with others).
   */
  public addOperation(op: Operation): void {
    this.props.operations.push(op);
  }

  /**
   * Returns operations for a given vessel IMO.
   */
  public operationsForImo(imo: string): Operation[] {
    return this.props.operations.filter(o => o.imo === imo);
  }
}
