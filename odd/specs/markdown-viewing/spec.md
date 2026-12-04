# markdown-viewing Specification

## Purpose
The markdown-viewing capability turns a document's Markdown into the styled preview the user reads, covering GitHub Flavored Markdown, YAML front matter as a highlighted block, and syntax-highlighted code. It also covers safe rendering of untrusted content, in-document anchor navigation, and the read-only bundled Markdown guides. Mermaid diagrams belong here too: valid fences render as inline SVG, each can be opened in a zoomable modal and saved as PNG, and malformed fences fall back to a readable code block.
## Requirements
### Requirement: Render Markdown to clean preview
The system SHALL parse Markdown content and render it as clean, styled HTML in a preview area. Rendering SHALL support GitHub Flavored Markdown: headings, lists, tables, task lists, blockquotes, links, images, and inline/fenced code.

#### Scenario: Render a standard document
- **WHEN** a document containing headings, paragraphs, lists, and a table is loaded
- **THEN** the preview displays the corresponding formatted HTML with the app's clean typography

#### Scenario: Render GFM tables and task lists
- **WHEN** the document contains a GFM table and a task list
- **THEN** the table renders with aligned columns and the task list renders with checkbox markers reflecting checked/unchecked state

### Requirement: Render YAML front matter
The system SHALL recognize a YAML front matter block that starts on the first line of the document with `---` and closes with `---` or `...`, and SHALL render it at the top of the preview and exports as a YAML code block with syntax highlighting instead of as Markdown.

#### Scenario: Render front matter as a YAML code block
- **WHEN** a document starts with `---`, `title: untitled.md`, `date: 2026-09-25`, `---` followed by Markdown
- **THEN** the preview shows the front matter as a highlighted YAML code block followed by the rendered Markdown, and the front matter does not appear in the outline

#### Scenario: Unclosed or misplaced fence
- **WHEN** the opening `---` has no closing fence, or a `---` block appears after the first line
- **THEN** the content renders as regular Markdown (horizontal rule and text)

### Requirement: Syntax highlighting for code blocks
The system SHALL apply syntax highlighting to fenced code blocks based on the declared language.

#### Scenario: Highlight a fenced code block
- **WHEN** the document contains a fenced code block with a language tag (e.g. ```js)
- **THEN** the preview renders that block with language-appropriate syntax highlighting

#### Scenario: Unknown language falls back
- **WHEN** a fenced code block declares an unrecognized language
- **THEN** the block renders as plain monospaced text without breaking the preview

### Requirement: Safe rendering of untrusted content
The system SHALL sanitize rendered HTML so that Markdown files cannot execute scripts or embed active content in the preview.

#### Scenario: Strip embedded script
- **WHEN** a Markdown file contains raw HTML with a `<script>` tag or an `onerror` handler
- **THEN** the preview renders the safe content and the script/handler is not executed

### Requirement: Navigate long documents
The system SHALL keep the preview scrollable and resolve in-document heading anchors so links to headings jump to the correct section.

#### Scenario: Follow an internal anchor link
- **WHEN** the user clicks a link that targets a heading anchor within the same document
- **THEN** the preview scrolls to that heading

### Requirement: Bundled Markdown guide is read-only
The system SHALL open bundled localized Markdown guides as read-only reference documents and SHALL preserve ordinary viewing capabilities.

#### Scenario: User opens Markdown Guide
- **WHEN** user opens a bundled guide from status bar
- **THEN** guide opens in Preview mode with Save and Editor actions disabled

#### Scenario: Save is triggered outside disabled control
- **WHEN** a save or save-as action targets a bundled guide through a shortcut or programmatic caller
- **THEN** system refuses filesystem write and shows localized read-only notice

#### Scenario: User reads or exports guide
- **WHEN** bundled guide is active
- **THEN** preview, search, outline navigation, export, and tab closing remain available

### Requirement: Render Mermaid diagrams
The system SHALL render each valid fenced code block tagged `mermaid` as a visual inline SVG using the bundled Mermaid runtime. Rendered diagrams SHALL fit within the preview width without obscuring surrounding Markdown content.

#### Scenario: Render a valid flowchart
- **WHEN** a loaded document contains a fenced `mermaid` block beginning with a valid `flowchart` declaration
- **THEN** the preview displays its Mermaid flowchart as a visual diagram instead of source code

#### Scenario: Render a legacy graph declaration
- **WHEN** a loaded document contains a fenced `mermaid` block beginning with a valid `graph` declaration
- **THEN** the preview displays its Mermaid flowchart as a visual diagram

#### Scenario: Render a non-flowchart Mermaid diagram
- **WHEN** a loaded document contains a valid Mermaid sequence, Gantt, class, entity-relationship, state, or journey diagram
- **THEN** the preview displays that diagram as a visual diagram instead of source code

### Requirement: Inspect rendered Mermaid diagrams
The system SHALL open a rendered Mermaid diagram in a resizable modal when the user clicks it. Modal chrome and diagram canvas background SHALL follow current Markdown preview theme, including Mermaid's light or dark diagram palette. The modal SHALL support zoom controls and mouse-wheel zoom from 25% through 800%, drag navigation, a minimap showing visible area only above 100% zoom, and saving that individual diagram as a PNG through native save dialog.

#### Scenario: Navigate an enlarged diagram
- **WHEN** the user clicks a rendered Mermaid flowchart
- **THEN** the system opens a modal with the diagram, and the user can zoom, drag it, and use the minimap to reposition the visible area

#### Scenario: Export an enlarged diagram
- **WHEN** the user selects the PNG export action in the Mermaid diagram modal and chooses a destination
- **THEN** the system writes a PNG image of only that diagram to the selected path

### Requirement: Preserve readable Mermaid fallback
The system SHALL preserve a readable escaped code-block fallback when a Mermaid fence is malformed or fails to render. A failed diagram SHALL NOT prevent the rest of the document preview from rendering.

#### Scenario: Handle invalid flowchart source
- **WHEN** a fenced `mermaid` block contains invalid flowchart syntax
- **THEN** the preview shows the Mermaid source as a code-block fallback and renders the rest of the document
