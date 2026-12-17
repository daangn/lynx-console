---
"lynx-console": patch
---

Drop the `devalue` dependency used to serialize main-thread console args, and replace it with a small in-repo encoder and decoder to cut bundle size (main thread about 6.7 KB → 1.9 KB, background about 4.5 KB → 1.6 KB, minified). Apps no longer need to add `devalue` to `source.include`.

Values logged on the main thread now show up more faithfully:

- `Error` comes back as a real `Error`, keeping built-in types such as `TypeError`, `name`, `message`, `stack`, `cause` and own fields.
- Class instances keep their fields and class name (`Foo`).
- Functions show as `ƒ name()`.
- `undefined`, `NaN`, `Infinity`, `-0`, BigInt, `Date`, `RegExp`, `Map`, `Set` and sparse arrays are preserved, and circular references show as `[Circular]`.
- Encoding stops at 10 levels deep and 5000 values per console call, so logging a large object doesn't stall the main thread. Values past the limit show as `[Object]`, `[Array(3)]` or `… 12 more`.
