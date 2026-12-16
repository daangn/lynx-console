---
"lynx-console": patch
---

Build `dist` with an ES2020 target so syntax PrimJS (the Lynx JS engine) can't parse, such as `??=`, `||=` and `static {}`, is lowered. The current output is unchanged.
