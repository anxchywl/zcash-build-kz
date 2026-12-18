# Standards: design, copy and edge cases

Every builder and reviewer reads the part they need. The moderator seeds `DESIGN.md` from Part B and the spec's edge cases from Part C.

# Part B: Design and copy standard (seed for DESIGN.md)

The product must feel calm, clear and made by people with taste, as in NUmer: proper UX, not
a template and not AI-generated.

**Visual:**
- **Color:** one accent color, used sparingly for the primary action and the current state.
  Neutral surfaces and text. Contrast at least 4.5:1 for text.
- **Type:** one family, with Cyrillic and Kazakh coverage if the audience is local (for
  example Golos Text or Inter). A type scale of at most 5 sizes and 2 weights.
- **Spacing and radii:** a 4 px spacing grid. Two or three radii. Hierarchy from spacing and
  type, not from boxes.
- **Banned:**
  - gradients, glassmorphism, glow, neon, decorative blobs;
  - emoji;
  - icons inside colored circles, sparkle icons for AI;
  - stock or 3D illustrations;
  - grey slab cards, cards inside cards;
  - colored side stripes;
  - badge and tag clusters;
  - three-column feature grids.
- **Icons.** Never emoji. Use one professional set for the whole product, picked in
  `DESIGN.md`:
  - default: Lucide (`lucide-react`). Alternatives with the same discipline: Phosphor
    (regular weight only) or Tabler;
  - one stroke width (1.5 px or 2 px), sizes only 16, 20 and 24 px, and `currentColor`, so
    icons follow the text color;
  - icons sit on the text baseline with fixed gaps from the spacing scale, never inside
    colored circles or tiles.

  Custom icons are welcome for the product's signature concept (its logo mark, a domain
  object the set does not have):
  - drawn as inline SVG on the same 24 px grid, stroke width and caps as the set, so they
    look like one family;
  - kept in `src/components/icons/`, exported as components, with a `title` for
    accessibility.

  Use an icon only where it speeds up scanning or replaces a well-known word (search, close,
  back, settings). Never put an icon next to every list item or heading for decoration.
  Icon-only buttons get an `aria-label` and a tooltip.
- **Layout:** real content over decoration. Lists and clear sections, generous whitespace,
  aligned edges.
- **Motion:** 150 to 250 ms, ease-out, only to explain a change. Respect reduced motion.
- **States:**
  - every screen has empty, loading (skeleton, not a page spinner), error (what happened and
    what to do) and success states;
  - inputs have inline validation;
  - buttons show a pending state and prevent double submit.
- **Signature detail:** one small, specific detail tied to the product's idea. Nothing
  generic.

**UX principles.** Every screen is checked against these:
- **One job per screen.** Each screen has one primary action, visually dominant: filled with
  the accent, in the natural reading position. Everything else is secondary (outline or
  text) or moved away.
- **Hierarchy by type and space.**
  - **Reading order:** the title, then the key number or content, then actions, then
    details. A user must understand the screen in 3 seconds.
  - **Grouping:** related items sit close together, unrelated groups get clearly more
    space.
- **Show, don't ask.** Smart defaults, prefilled values, and examples in placeholders.
  Ask for the minimum input needed to show value. The first useful result appears within
  the first minute of use.
- **First run.** No tutorial carousel. The empty state teaches by doing: one sentence of
  what goes here and one button that creates the first item, or sample data the user can
  clear.
- **Feedback for every action within 100 ms:** pressed states, optimistic updates for
  simple actions, a skeleton for loads over 300 ms, and inline confirmation instead of
  toasts where possible.
- **Errors humans can act on.** Say what happened and what to do, in plain words, next to
  the place it happened. Keep the user's input; never clear a form on error.
- **Forms:**
  - **Labels and layout:** labels above fields, one column, the right keyboard type on
    mobile.
  - **Validation:** inline, on blur, not on every keystroke. The submit button stays
    enabled and explains what is missing.
- **Navigation.** At most 5 top-level destinations. The current place is always visible.
  Back always works, including the browser back button and refresh (state lives in the URL
  where it matters).
- **Destructive actions** need confirmation or an undo. Prefer undo.
- **Lists and data:**
  - **Alignment:** numbers right-aligned in tables, tabular figures for changing numbers.
  - **Formats:** dates relative when recent ("2 hours ago") and absolute when older. Units
    and currency always shown (₸ for tenge).
  - **Long lists** get search or filters only when there are more than about 20 items.
- **Mobile first.**
  - **Thumb reach:** primary actions in the lower half on phones.
  - **Hover:** no hover-only interactions.
  - **Layout:** nothing breaks at 375 px, and nothing scrolls horizontally.
- **Every screen size, not only mobile.** Design and check each screen at 375, 768, 1280
  and 1600 px. Desktop uses its width well, with side panels, two columns or a sidebar,
  instead of stretching the phone column. Text keeps a readable measure and content has a
  max width. `DESIGN.md` names the breakpoints and what changes at each one. Every brief
  with a screen lists these widths in its acceptance checks.
- **Language.** Kazakh, Russian and English strings are 30 to 40% longer than you expect.
  Layouts must not depend on short text. Never truncate a primary action label.
- **Dark mode**, if supported: designed, not inverted. Surfaces get lighter as they rise,
  and the accent is checked for contrast on both themes.
- **Polish details that signal care:**
  - consistent corner radii and alignment to one grid;
  - no orphaned single words in headings;
  - focus states visible;
  - cursor pointer only on clickable things;
  - smooth but short transitions between screens;
  - favicon and page title set;
  - a proper loading state for the first paint.

**Copy, in every language the product uses:**
- **Style:** sentence case, short sentences, plain words. Buttons are verbs: "Save plan", not
  "Submit".
- **Punctuation:** no em dashes or en dashes. No middle dots or bullets between words as
  separators. No "…" and no exclamation marks.
- **Banned words:** seamless, leverage, unlock, elevate, empower, delve, robust, effortless,
  game-changer, supercharge, "in today's world", "your journey".
- **Rhythm:** no lists of three for rhythm, no slogans, no filler intros. Specific numbers
  beat adjectives.
- **Translations:** Russian and Kazakh copy is written naturally, not translated word for
  word.

**Accessibility:** touch targets at least 44 px, real buttons and links, a visible focus ring,
form labels, alt text on content images.

---

# Part C: Edge-case catalogue

Specs pick the cases that apply per screen; briefs list them; QA walks them.

- **Data:** empty state, first run, one item, many items (100+), very long text, Cyrillic
  and Kazakh letters, emoji in user input, missing optional fields.
- **Input:** empty submit, invalid format, too long, whitespace only, pasted content,
  numbers out of range.
- **Actions:** double click or double submit, back button mid-flow, page refresh mid-flow,
  two tabs at once.
- **Network:** slow (3 s or more), failed request, timeout, offline at load. Every request
  shows pending and error states.
- **AI calls:** slow response, error, empty or malformed output, refusal, a prompt-injection
  attempt in user input. Always a fallback and a retry.
- **Layout:** 375 px, 768 px and desktop widths; long words wrapping; dark mode if
  supported.
- **Security:** no secrets in the client bundle, server-side validation of every input,
  escaped user content, rate limit on any AI or paid endpoint.
- **Demo:** the exact demo inputs work on the deployed build, recorded fallbacks exist for
  every external dependency, and there are no console errors.
- **Zcash and money:**
  - **Address:** wrong network (mainnet address on testnet and back), transparent instead of
    shielded, Sapling vs Orchard vs unified, a typo or a truncated paste, a ZNS name that does
    not resolve.
  - **Amount:** values in zatoshi as integers, never floats; zero, negative and dust amounts;
    more than 8 decimals; KZT or USD rate missing or stale (show the rate time, lock it with
    an expiry).
  - **Memo:** empty, exactly 512 bytes, over 512 bytes, multibyte Cyrillic that crosses the
    byte limit, binary or non UTF-8 content.
  - **Payment state:** not seen yet, seen in mempool, mined with 1 confirmation, enough
    confirmations, expired request, underpaid, overpaid, paid twice, paid to an old request.
  - **Chain access:** lightwalletd or node unreachable, slow sync, a block reorganisation,
    a transaction that expires unmined. Show the state honestly, never a fake success.
  - **Keys:** spending keys never leave the user's wallet; viewing keys only on the server
    that needs them, only from `.env`, never logged or sent to the client.
  - **Privacy claims:** every claim in the UI and README says what Zcash protects and what
    still leaks (server logs, IP, timing, metadata). No claim the code does not back.
