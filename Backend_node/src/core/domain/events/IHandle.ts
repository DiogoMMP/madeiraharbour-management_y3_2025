
import type { IDomainEvent } from "./IDomainEvent.js";

export interface IHandle<IDomainEvent> {
  setupSubscriptions(): void;
}
