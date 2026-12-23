---
"lynx-console": minor
---

Redesign the console panel.

- The tab bar is now a segmented control with an explicit `All` segment. Tapping the selected tab no longer turns it off; pick `All` to see everything. The selected tab shows its entry count, and the bar scrolls when the tabs don't fit.
- The level dropdown is replaced with level chips, and the search bar with a search field that expands from a magnifier button.
- Code run from the REPL is now logged before its result, so it reaches `console.log` as an extra entry.
- The jump-to-bottom button only appears when the list is scrolled away from the bottom.
- The default floating button is a single capsule that inverts with the theme.
- Text glyphs are replaced with Lucide icons, and the built-in `%c` chips follow the dark theme.
