import type { MarkdownRenderer } from "vitepress";

type Token = ReturnType<MarkdownRenderer["parse"]>[number];

const roles: Record<string, string> = {
  table_open: "table",
  thead_open: "rowgroup",
  tbody_open: "rowgroup",
  tr_open: "row",
  th_open: "columnheader",
  td_open: "cell",
};

function textOf(inline: Token) {
  return (inline.children ?? [])
    .filter(({ type }) => type === "text" || type === "code_inline")
    .map(({ content }) => content)
    .join("")
    .trim();
}

/**
 * Prepare tables to be shown as lists, on phones and on the API pages: each
 * cell knows the title of its column, and "Yes" under "Required" becomes a
 * word that is clear without that title. The roles keep a table readable as a
 * table for screen readers when CSS changes its display.
 */
export function labelTableCells(md: MarkdownRenderer) {
  md.core.ruler.push("label_table_cells", (state) => {
    let table: Token | undefined;
    let titles: string[] = [];
    let column = 0;

    state.tokens.forEach((token, index) => {
      if (roles[token.type]) {
        token.attrSet("role", roles[token.type]);
      }

      const content = state.tokens[index + 1];

      if (token.type === "table_open") {
        table = token;
        titles = [];
      } else if (token.type === "tr_open") {
        column = 0;
      } else if (token.type === "th_open") {
        titles.push(textOf(content));
      } else if (token.type === "thead_close") {
        table?.attrJoin("class", `columns-${titles.length}`);
      } else if (token.type === "td_open") {
        const title = titles[column++] ?? "";
        token.attrSet("data-title", title);

        if (title === "Required") {
          markRequired(token, content);
        }
      }
    });
  });
}

function markRequired(cell: Token, content: Token) {
  const text = textOf(content);

  if (text !== "Yes" && text !== "No") {
    return;
  }

  cell.attrJoin("class", text === "Yes" ? "is-required" : "is-optional");
  content.children = (content.children ?? []).slice(0, 1);
  content.children[0].content = text === "Yes" ? "Required" : "Optional";
}
