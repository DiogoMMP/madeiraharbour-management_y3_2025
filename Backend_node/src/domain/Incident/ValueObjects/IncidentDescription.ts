import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

interface DescriptionProps { value: string }

const MAX_LENGTH = 2000; // allow longer text for incident descriptions

export class IncidentDescription extends ValueObject<DescriptionProps> {
  get value(): string { return this.props.value }

  private constructor(props: DescriptionProps) { super(props) }

  public static create(value?: string): Result<IncidentDescription> {
    // Allow optional value but normalize to empty string if undefined/null
    if (value === undefined || value === null) {
      return Result.ok<IncidentDescription>(new IncidentDescription({ value: '' }));
    }

    const guard = Guard.againstNullOrUndefined(value, 'description');
    if (!guard.succeeded) {
      return Result.fail<IncidentDescription>(guard.message);
    }

    const trimmed = value.trim();
    if (trimmed.length === 0) {
      // Permit empty descriptions but return a normalized VO
      return Result.ok<IncidentDescription>(new IncidentDescription({ value: '' }));
    }

    if (trimmed.length > MAX_LENGTH) {
      return Result.fail<IncidentDescription>(`description must not exceed ${MAX_LENGTH} characters`);
    }

    return Result.ok<IncidentDescription>(new IncidentDescription({ value: trimmed }));
  }
}

