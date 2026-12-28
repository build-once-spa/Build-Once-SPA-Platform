/** Idempotent cleanup callback returned by state and signal subscriptions. */
export type StateUnsubscribe = () => void;

/** Listener invoked whenever a reactive signal or store snapshot changes. */
export type StateListener<T> = (value: T) => void;

/** Minimal reactive value container supporting reads, optional writes, and subscriptions. */
export interface Signal<T> {
  get(): T;
  set?(next: T): void;
  subscribe(listener: StateListener<T>): StateUnsubscribe;
}

/** Structural reactive state store supporting immutable snapshot reads, updates, and derived selectors. */
export interface ReactiveStore<TState> {
  getState(): TState;
  setState(updater: Partial<TState> | ((prev: TState) => TState)): void;
  subscribe(listener: StateListener<TState>): StateUnsubscribe;
  select?<TSelected>(selector: (state: TState) => TSelected): Signal<TSelected>;
}
