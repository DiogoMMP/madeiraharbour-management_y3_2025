import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

export type AlgorithmType = "Bruteforce" | "Heuristic" | "Genetic";

/**
 * Properties required to create an Algorithm value object.
 */
interface AlgorithmProps {
  value: AlgorithmType;
}

/**
 * Value Object representing an Algorithm used in an Operation Plan.
 */
export class Algorithm extends ValueObject<AlgorithmProps> {
  /**
   * Gets the algorithm value.
   */
  get value(): AlgorithmType {
    return this.props.value;
  }

  /**
   * Private constructor to enforce the use of the static create method.
   * @param props - The properties of the Algorithm.
   * @private
   */
  private constructor(props: AlgorithmProps) {
    super(props);
  }

  /**
   * Checks if the provided value is a supported algorithm type.
   * @param value - The algorithm value to check.
   */
  public static isSupported(value: string): value is AlgorithmType {
    return ["Bruteforce", "Heuristic", "Genetic"].includes(value);
  }

  /**
   * Creates a new Algorithm value object after validating the input.
   * @param value - The algorithm value to create.
   */
  public static create(value: string): Result<Algorithm> {
    const guardResult = Guard.againstNullOrUndefined(value, "algorithm");
    if (!guardResult.succeeded) {
      return Result.fail<Algorithm>(guardResult.message);
    }

    const normalized = value.trim();

    /**
     * Check if the value is one of the supported algorithms.
     */
    if (!Algorithm.isSupported(normalized)) {
      return Result.fail<Algorithm>(`Unsupported algorithm '${value}'.`);
    }

    /**
     * Create and return the Algorithm value object.
     */
    return Result.ok<Algorithm>(new Algorithm({ value: normalized } as AlgorithmProps));
  }
}
