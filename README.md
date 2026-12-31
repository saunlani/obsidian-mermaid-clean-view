# Mermaid Clean View

A clean, responsive Mermaid diagram viewer for Obsidian.

Mermaid Clean View improves the reading and navigation
experience of Mermaid diagrams with responsive sizing,
unobtrusive controls and an adaptive expanded view.

## Features

- Responsive diagram sizing.
- Automatically hiding, non-overlapping toolbar.
- Cursor-centered SVG zoom.
- Drag-to-pan navigation.
- Adaptive expanded view.
- Configurable zoom controls.
- Native Obsidian theme integration.
- Keyboard-accessible controls.
- No additional runtime dependencies.

## Usage

Hover over a Mermaid diagram to reveal its controls.

| Action | Interaction |
| --- | --- |
| Zoom in or out | Toolbar buttons |
| Cursor-centered zoom | Cmd/Ctrl + scroll |
| Pan | Drag a zoomed diagram |
| Reset zoom | Double-click or reset button |
| Expanded view | Expand button |
| Close expanded view | Escape |

Normal scrolling is preserved with the default settings.

## Settings

- Toolbar visibility
- Toolbar hide delay
- Enlarge small diagrams
- Scroll zoom modifier

## Installation

### Manual installation

Download `main.js`, `manifest.json` and `styles.css`
from the latest GitHub release.

Place the files in:

`.obsidian/plugins/mermaid-clean-view/`

Reload Obsidian and enable Mermaid Clean View under
Settings → Community plugins.

## Compatibility

Designed for desktop Obsidian.

The plugin enhances Obsidian's existing Mermaid renderer
and does not replace the underlying Mermaid library.

Compatibility with individual themes, Obsidian versions
and other diagram-enhancement plugins may vary.

## Privacy

No telemetry, external network requests or collection
of note contents.

Plugin preferences are stored locally by Obsidian.

## Development

Written in vanilla JavaScript and CSS.
No compilation or runtime dependencies are required.

Validate JavaScript syntax with:

    node --check main.js

## Author

Shaun Ittner

## License

MIT
