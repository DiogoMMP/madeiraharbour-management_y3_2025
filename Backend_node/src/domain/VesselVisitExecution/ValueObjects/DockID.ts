import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

interface DockIDProps { value: string }

/**
 * Value Object representing a Dock identifier in the format D00001
 */
export class DockID extends ValueObject<DockIDProps> {
  get value (): string { return this.props.value }

  private constructor (props: DockIDProps) { super(props) }

  /**
   * Creates a new DockID after validating the provided value.
   * Expected format: 'D' followed by exactly 5 digits, e.g. D00001
   */
  public static create (value: string): Result<DockID> {
    const guardResult = Guard.againstNullOrUndefined(value, 'DockID')
    if (!guardResult.succeeded) {
      return Result.fail<DockID>(guardResult.message)
    }

    const trimmed = value.trim()
    if (trimmed.length === 0) {
      return Result.fail<DockID>('DockID must be a non-empty string')
    }

    const regex = /^D\d{5}$/
    if (!regex.test(trimmed)) {
      return Result.fail<DockID>(`DockID must match pattern D00001 (D followed by 5 digits). Got '${trimmed}'`)
    }

    return Result.ok<DockID>(new DockID({ value: trimmed }))
  }
}
