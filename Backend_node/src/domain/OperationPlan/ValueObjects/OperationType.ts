import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

/**
 * Enum representing the valid operation types.
 * Operations are always executed in this order: Preparing -> Unloading -> Loading
 */
export enum OperationTypeEnum {
  Preparing = "Preparing",
  Unloading = "Unloading",
  Loading = "Loading"
}

/**
 * Supported operation types
 */
const SUPPORTED_OPERATION_TYPES = Object.values(OperationTypeEnum);

/**
 * Order of operations - used for sorting
 */
export const OPERATION_TYPE_ORDER: Record<OperationTypeEnum, number> = {
  [OperationTypeEnum.Preparing]: 1,
  [OperationTypeEnum.Unloading]: 2,
  [OperationTypeEnum.Loading]: 3
};

interface OperationTypeProps {
  value: OperationTypeEnum;
}

/**
 * Value Object representing the type of an operation.
 * Valid types: Preparing, Unloading, Loading
 *
 * Operations are executed in the order: Preparing -> Unloading -> Loading
 */
export class OperationType extends ValueObject<OperationTypeProps> {
  get value(): OperationTypeEnum {
    return this.props.value;
  }

  /**
   * Returns the order/priority of this operation type.
   * Lower numbers execute first.
   */
  get order(): number {
    return OPERATION_TYPE_ORDER[this.props.value];
  }

  private constructor(props: OperationTypeProps) {
    super(props);
  }

  /**
   * Creates an OperationType from a string value.
   * @param operationType - The operation type string (Preparing, Unloading, Loading)
   */
  public static create(operationType: string): Result<OperationType> {
    const guardResult = Guard.againstNullOrUndefined(operationType, "operationType");
    if (!guardResult.succeeded) {
      return Result.fail<OperationType>(guardResult.message);
    }

    const trimmed = operationType.trim();
    if (trimmed.length === 0) {
      return Result.fail<OperationType>("OperationType cannot be empty.");
    }

    if (!OperationType.isSupported(trimmed)) {
      return Result.fail<OperationType>(
        `Unsupported operation type '${trimmed}'. Supported types: ${SUPPORTED_OPERATION_TYPES.join(", ")}.`
      );
    }

    return Result.ok<OperationType>(
      new OperationType({ value: trimmed as OperationTypeEnum })
    );
  }

  /**
   * Creates an OperationType for Preparing.
   */
  public static preparing(): OperationType {
    return new OperationType({ value: OperationTypeEnum.Preparing });
  }

  /**
   * Creates an OperationType for Unloading.
   */
  public static unloading(): OperationType {
    return new OperationType({ value: OperationTypeEnum.Unloading });
  }

  /**
   * Creates an OperationType for Loading.
   */
  public static loading(): OperationType {
    return new OperationType({ value: OperationTypeEnum.Loading });
  }

  /**
   * Checks if a given string is a supported operation type.
   */
  public static isSupported(operationType: string): boolean {
    return SUPPORTED_OPERATION_TYPES.includes(operationType as OperationTypeEnum);
  }

  /**
   * Returns all supported operation types.
   */
  public static supportedTypes(): string[] {
    return [...SUPPORTED_OPERATION_TYPES];
  }

  /**
   * Compares two operation types by their order.
   * Returns negative if this comes before other, positive if after, 0 if equal.
   */
  public compareTo(other: OperationType): number {
    return this.order - other.order;
  }

  public override toString(): string {
    return this.props.value;
  }
}

