import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

/**
 * Properties required to create a Dock value object.
 */
interface DockProps {
  dockId: string;
}

/**
 * Value Object representing a dock in an Operation Plan.
 */
export class Dock extends ValueObject<DockProps> {
  get dockId(): string {
    return this.props.dockId;
  }

  private constructor(props: DockProps) {
    super(props);
  }

  /**
   * Creates a new Dock value object after validating the input.
   */
  public static create(props: { dockId: string }): Result<Dock> {
    const guardResult = Guard.againstNullOrUndefined(props.dockId, "dockId");
    if (!guardResult.succeeded) {
      return Result.fail<Dock>(guardResult.message);
    }

    const dockId = props.dockId.trim();
    if (dockId.length === 0) {
      return Result.fail<Dock>("Dock ID must be a non-empty string");
    }

    return Result.ok<Dock>(new Dock({ dockId }));
  }
}

