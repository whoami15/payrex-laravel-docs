import type { MarkdownRenderer } from "vitepress";

type Token = ReturnType<MarkdownRenderer["parse"]>[number];

/** One element of the page with everything inside it, such as a whole table. */
type Block = Token[];

/** Text, the code that belongs to it, and the text that follows the code. */
type Row = { lead: Block[]; code: Block[]; rest: Block[] };

function toBlocks(tokens: Token[]) {
  const blocks: Block[] = [];
  let block: Block = [];
  let depth = 0;

  for (const token of tokens) {
    block.push(token);
    depth += token.nesting;

    if (depth === 0) {
      blocks.push(block);
      block = [];
    }
  }

  return blocks;
}

const isHeading = ([token]: Block) => token.type === "heading_open";

const isSection = (block: Block) => isHeading(block) && block[0].tag === "h2";

const isParagraph = ([token]: Block) => token.type === "paragraph_open";

const isFence = ([token]: Block) =>
  token.type === "fence" || token.type === "container_code-group_open";

/** A line such as "**Example Response:**" above a code block. */
const isCodeTitle = (block: Block, next?: Block) =>
  isParagraph(block) &&
  /^\*\*[^*]+:\*\*$/.test(block[1].content) &&
  next !== undefined &&
  isFence(next);

function toRows(blocks: Block[]) {
  const rows: Row[] = [];
  let row: Row = { lead: [], code: [], rest: [] };

  const startRow = (lead: Block[] = []) => {
    rows.push(row);
    row = { lead, code: [], rest: [] };
  };

  blocks.forEach((block, index) => {
    if (isFence(block) || isCodeTitle(block, blocks[index + 1])) {
      if (row.rest.length > 0) {
        // The paragraph right above the code introduces it
        const previous = row.rest[row.rest.length - 1];
        const intro = isParagraph(previous) ? row.rest.splice(-1) : [];

        if (row.rest.length > 0 || row.code.length > 0) {
          startRow(intro);
        }
      }

      row.code.push(block);

      return;
    }

    if (isHeading(block)) {
      const following = blocks.slice(index + 1);
      const end = following.findIndex(isHeading);
      const section = end === -1 ? following : following.slice(0, end);

      if (isSection(block) || section.some(isFence)) {
        startRow();
      }
    }

    (row.code.length > 0 ? row.rest : row.lead).push(block);
  });

  return [...rows, row].filter(
    ({ lead, code }) => lead.length > 0 || code.length > 0,
  );
}

/**
 * Lay out the pages in api/ as rows with the text on the left and its code on
 * the right (theme/api.css). The order of the page doesn't change, so on a
 * narrow screen it reads like any other page.
 */
export function apiColumns(md: MarkdownRenderer) {
  md.core.ruler.push("api_columns", (state) => {
    if (!state.env.relativePath?.startsWith("api/")) {
      return;
    }

    const html = (content: string) => {
      const token = new state.Token("html_block", "", 0);
      token.content = content;

      return token;
    };

    state.tokens = toRows(toBlocks(state.tokens)).flatMap((row) => {
      const starts = row.lead.length > 0 && isSection(row.lead[0]);
      const classes = [
        "api-row",
        starts && "starts-section",
        row.code.length === 0 && "text-only",
      ].filter(Boolean);

      return [
        html(`<div class="${classes.join(" ")}">\n<div class="api-lead">\n`),
        ...row.lead.flat(),
        html("</div>\n"),
        ...(row.code.length > 0
          ? [
              html('<div class="api-code"><div class="api-code-inner">\n'),
              ...row.code.flat(),
              html("</div></div>\n"),
            ]
          : []),
        ...(row.rest.length > 0
          ? [
              html('<div class="api-rest">\n'),
              ...row.rest.flat(),
              html("</div>\n"),
            ]
          : []),
        html("</div>\n"),
      ];
    });
  });
}
