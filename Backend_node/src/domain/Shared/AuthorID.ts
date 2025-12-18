import { ValueObject } from "../../core/domain/ValueObject.js";
import { Result } from "../../core/logic/Result.js";
import { Guard } from "../../core/logic/Guard.js";

/**
 * Value Object representing an Author's unique identifier.
 */
interface AuthorIDProps { value: string; }

/**
 * AuthorID Value Object
 */
export class AuthorID extends ValueObject<AuthorIDProps> {
  /**
   * Gets the value of the AuthorID.
   */
  get value(): string { return this.props.value; }

  /**
   * Creates a new AuthorID instance after validating the input.
   * @param props - The properties for the AuthorID.
   * @private
   */
  private constructor(props: AuthorIDProps) { super(props); }

  /**
   * Factory method to create an AuthorID instance.
   * @param value - The string value of the AuthorID.
   * @returns A Result containing the AuthorID or an error message.
   */
  public static create(value: string): Result<AuthorID> {
    const guardResult = Guard.againstNullOrUndefined(value, "authorId");
    if (!guardResult.succeeded) {
      return Result.fail<AuthorID>(guardResult.message);
    }
    if (value.trim().length === 0) {
      return Result.fail<AuthorID>("AuthorID must be a non-empty string");
    }
    return Result.ok<AuthorID>(new AuthorID({ value: value.trim() }));
  }
}
