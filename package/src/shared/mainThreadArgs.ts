// Restores main-thread console args on the background thread.
// The encoder is inlined in the "main thread" function (_setupMainThreadConsole.ts). Change both together.
//
// Format: strings, booleans, finite numbers and null pass through, and plain objects stay JSON objects.
// Everything else is an array whose first item is a tag.
//   ["u"]                    undefined
//   ["N", "NaN" | "-0" …]    numbers JSON can't carry
//   ["B", "123"]             BigInt
//   ["Y", description]       Symbol
//   ["F", name]              function (not callable)
//   ["C"]                    circular reference
//   ["D", time]              Date
//   ["R", source, flags]     RegExp
//   ["M", [[k, v], …]]       Map
//   ["S", [v, …]]            Set
//   ["A", [v, …]]            array
//   ["a", length, [[i, v]]]  sparse array
//   ["O", className, props]  class instance
//   ["E", className, name, message, stack, props, cause?]  Error

// Marks main-thread functions. Symbol.for keeps it the same across split bundles
export const MAIN_THREAD_FUNCTION = Symbol.for(
  "lynx-console.mainThreadFunction",
);

type Ctor = new (...args: never[]) => object;

const ERRORS: Record<string, ErrorConstructor> = {
  Error,
  TypeError,
  RangeError,
  SyntaxError,
  ReferenceError,
  EvalError,
  URIError,
};

const defineValue = (target: object, key: string, value: unknown): void => {
  Object.defineProperty(target, key, {
    value,
    writable: true,
    configurable: true,
    enumerable: false,
  });
};

// Keys such as __proto__ become plain own fields too
const assign = (target: object, props: unknown): void => {
  const source = props as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    Object.defineProperty(target, key, {
      value: decodeMainThreadArg(source[key]),
      writable: true,
      configurable: true,
      enumerable: true,
    });
  }
};

// LogItem previews by constructor.name, so attach a constructor with the same name
const constructors: Record<string, Ctor> = Object.create(null);
const namedConstructor = (name: string, base?: Ctor): Ctor => {
  const key = `${base ? base.name : ""}:${name}`;
  let ctor = constructors[key];
  if (!ctor) {
    // Use a class, not an arrow function, since it needs a prototype
    ctor = base ? class extends base {} : class {};
    Object.defineProperty(ctor, "name", { value: name, configurable: true });
    constructors[key] = ctor;
  }
  return ctor;
};

const mainThreadFunction = (name: string): (() => void) => {
  const fn = (): void => {};
  Object.defineProperty(fn, "name", { value: name, configurable: true });
  defineValue(fn, "toString", () => `ƒ ${name || "anonymous"}()`);
  defineValue(fn, MAIN_THREAD_FUNCTION as unknown as string, true);
  return fn;
};

const decodeError = (value: unknown[]): Error => {
  const className = value[1] as string;
  const name = value[2] as string;
  const Base = ERRORS[className] || ERRORS[name] || Error;
  const error = new Base(value[3] as string);
  if (className && className !== Base.name) {
    Object.setPrototypeOf(
      error,
      namedConstructor(className, Base as unknown as Ctor).prototype,
    );
  }
  if (error.name !== name) defineValue(error, "name", name);
  if (value[4] !== null) defineValue(error, "stack", value[4]);
  if (value.length > 6)
    defineValue(error, "cause", decodeMainThreadArg(value[6]));
  assign(error, value[5]);
  return error;
};

// The package lib is es2019, so there's no BigInt type. Engines without BigInt show a `123n` string
const toBigInt = (globalThis as { BigInt?: (value: string) => unknown }).BigInt;

export const decodeMainThreadArg = (value: unknown): unknown => {
  if (value === null || typeof value !== "object") return value;
  if (!Array.isArray(value)) {
    const out = {};
    assign(out, value);
    return out;
  }
  const a = value[1];
  const b = value[2];
  switch (value[0]) {
    case "u":
      return undefined;
    case "N":
      return Number(a);
    case "B":
      return toBigInt ? toBigInt(a as string) : `${a}n`;
    case "Y":
      return a === null ? Symbol() : Symbol(a);
    case "F":
      return mainThreadFunction(a);
    case "C":
      return "[Circular]";
    case "D":
      return new Date(decodeMainThreadArg(a) as number);
    case "R":
      try {
        return new RegExp(a, b);
      } catch {
        // Show it as text if the background engine doesn't know a flag
        return `/${a}/${b}`;
      }
    case "M":
      return new Map(
        (a as unknown[][]).map((entry) => [
          decodeMainThreadArg(entry[0]),
          decodeMainThreadArg(entry[1]),
        ]),
      );
    case "S":
      return new Set((a as unknown[]).map(decodeMainThreadArg));
    case "A":
      return (a as unknown[]).map(decodeMainThreadArg);
    case "a": {
      const out: unknown[] = [];
      out.length = a;
      for (const entry of b as [number, unknown][]) {
        out[entry[0]] = decodeMainThreadArg(entry[1]);
      }
      return out;
    }
    case "O": {
      const out = Object.create(namedConstructor(a).prototype);
      assign(out, b);
      return out;
    }
    case "E":
      return decodeError(value);
  }
  return value;
};
