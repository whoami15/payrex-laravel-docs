/**
 * Turn the source of a page into Markdown that makes sense outside this site:
 * no frontmatter, Vue tags or VitePress markers, and links with a full URL.
 */
export function toPlainMarkdown(source: string, siteUrl: string) {
  return source
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/^<script[\s\S]*?^<\/script>\n/gm, "")
    .replace(/^ *<\/?(?:[A-Z]\w*|template)\b[^>]*>\n/gm, "")
    .replace(/^::: (?:tip|info|warning|danger|details) (.+)$/gm, "**$1**\n")
    .replace(/^:::.*\n/gm, "")
    .replace(/ *(?:\/\/ \[!code [^\]]*\]|<!-- \[!code [^\]]*\] -->)/g, "")
    .replace(/^(#{1,6} .+?) \{#[\w-]+\}$/gm, "$1")
    .replace(/\]\(\/(?!\/)/g, `](${siteUrl}`)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
