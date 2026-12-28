# readme-in-motion

[![tests](https://github.com/shravan2705/readme-in-motion/actions/workflows/ci.yml/badge.svg)](https://github.com/shravan2705/readme-in-motion/actions/workflows/ci.yml)

**Type arrows. Get a diagram that moves**, right inside your GitHub README.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="examples/guarded-agent-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="examples/guarded-agent-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="examples/guarded-agent-dark.svg">
  <img src="examples/guarded-agent.svg" alt="An AI agent with a gate on both sides. User to Input gate; Input gate to AI agent; AI agent to Output gate; Output gate to Answer; Web page is stopped before Input gate (hidden instructions); AI agent to and from Tools.">
</picture>

That diagram is this text:

```text
title: An AI agent with a gate on both sides
User (person) -> Input gate -> AI agent -> Output gate -> Answer
Web page (outside) -x Input gate: hidden instructions
AI agent <-> Tools (store)
Input gate (gate): checks what goes in
Output gate (gate): checks what comes out
AI agent (main)
```

### [▶ Make one in your browser](https://shravan2705.github.io/readme-in-motion/)

No install and no sign-up. Your text stays in your browser.

## Three steps

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="examples/readme-steps-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="examples/readme-steps-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="examples/readme-steps-dark.svg">
  <img src="examples/readme-steps.svg" alt="Type arrows to readme-in-motion; readme-in-motion to diagram.svg; diagram.svg to Your README.">
</picture>

1. Type your arrows [in the editor](https://shravan2705.github.io/readme-in-motion/), or paste a Mermaid flowchart.
2. Download the SVG and save it in your repo, for example as `docs/diagram.svg`.
3. Paste the line from **Copy the README line** into your README.

Want to change it later? Open the SVG in the editor. The text is stored inside.

## All you can type

| Type | Get |
|---|---|
| `A -> B -> C` | Dots travel along the arrows |
| `A <-> B` | Both ways |
| `A -x B` | A red dot that is stopped before B |
| `A -- B` | A line with no motion |
| `A -> B: label` | Words on the arrow |
| `A + B -> C` | Several boxes at once |
| `A: some words` | A second line inside the box |
| `A (gate)` | A kind of box: `main`, `gate`, `store`, `person` or `outside` |
| `title: My system` | A heading |
| `theme: sunset` | Colours: `lagoon`, `sunset`, `grape` or `ink` |
| `direction: down` | Top to bottom |
| `speed: slow` | Or `normal`, or `fast` |

## Examples

**A web app**, in `sunset` ([text](examples/web-app.txt))

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="examples/web-app-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="examples/web-app-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="examples/web-app-dark.svg">
  <img src="examples/web-app.svg" alt="How a page loads. Browser to CDN; CDN to API; API to Database; API to Cache (9 of 10 reads); API to Queue; Queue to Worker; Worker to Email.">
</picture>

**A release**, in `grape` ([text](examples/deploy.txt))

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="examples/deploy-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="examples/deploy-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="examples/deploy-dark.svg">
  <img src="examples/deploy.svg" alt="From commit to production. Commit to Build; Build to Test; Test to Staging; Staging to Approve; Approve to Production; Test to Commit (fix and retry).">
</picture>

**A Mermaid flowchart**, pasted as it is ([text](examples/mermaid.txt))

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="examples/mermaid-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="examples/mermaid-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="examples/mermaid-dark.svg">
  <img src="examples/mermaid.svg" alt="Customer to Shop; Shop to Paid?; Paid? to Pack (yes); Paid? to Remind (no); Pack to Orders; Remind to Shop.">
</picture>

## From the command line

With Node 20 or newer, and nothing to install first:

```bash
npx github:shravan2705/readme-in-motion diagram.txt
```

This writes `diagram.svg` and prints the line for your README.

| Option | What it does |
|---|---|
| `-o docs/a.svg` | Writes to another place |
| `--picture` | Writes light, dark and phone versions, and prints the `<picture>` tag for them. This README uses it |
| `--theme grape`, `--down` | Changes the look without changing the text |
| `--check` | Fails if the SVG is missing or older than the text. Handy in CI |

From JavaScript: `import { render } from 'readme-in-motion'`, then `render('A -> B').svg`.

## Why the motion works on GitHub

GitHub shows an SVG in a README as an image, which blocks scripts and web fonts. So each picture is one file that needs neither:

- **Motion** uses SVG's own animation.
- **Letters** are drawn as shapes, so the text looks the same everywhere. Alphabets the built-in font doesn't cover use the reader's own font.
- **Light and dark** are both inside the file. With `--picture`, the README follows the reader's GitHub theme.
- **Everyone can read it.** The arrows are written out for screen readers, and people who ask their device for less motion see a still picture.

## What it doesn't do

- It draws flows. For sequence diagrams, class diagrams or charts, use [Mermaid](https://mermaid.js.org), which GitHub supports directly.
- From Mermaid it reads flowchart boxes, arrows and labels. Styles are skipped, and groups (`subgraph`) lose their frame.
- You can't move boxes by hand. The layout is automatic.
- A diagram can have up to 60 boxes and 120 arrows. About ten boxes is easiest to read.
- Some sites and slide tools show SVGs without motion.

## Join in

- **Made one?** [Share it in an issue](https://github.com/shravan2705/readme-in-motion/issues/new) and it can join the examples.
- **Looks wrong?** Open an issue with the link from **Copy a link to this**.
- **New colours?** A theme is two lines in [src/render.js](src/render.js).

Run the tests with `npm test`. There are no dependencies.

If it made your README better, a star helps other people find it.

## License

Code: [MIT](LICENSE). Letter shapes: Archivo, under the [SIL Open Font License](fonts/OFL.txt). The diagrams you make are yours.
