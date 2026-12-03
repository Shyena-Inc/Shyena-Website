import GithubSlugger from "github-slugger";
import type { Heading, Nodes, Root } from "mdast";
import { toString } from "mdast-util-to-string";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

type Section = { id: string; title: string; depth: number };

const parser = unified().use(remarkParse).use(remarkGfm);

function walkHeadings(
  root: Nodes,
  visit: (node: Heading, section: Section) => void,
) {
  const slugger = new GithubSlugger();

  function visitNode(node: Nodes) {
    if (node.type === "heading") {
      const title = toString(node);
      visit(node, {
        id: "section-" + slugger.slug(title || "heading"),
        title,
        depth: node.depth,
      });
    } else if ("children" in node) {
      node.children.forEach(visitNode);
    }
  }

  visitNode(root);
}

export function headings(source: string) {
  const sections: Section[] = [];
  walkHeadings(parser.parse(source), (_node, section) => {
    if (section.title && section.depth <= 3) sections.push(section);
  });
  return sections;
}

function assignHeadingIds() {
  return (tree: Root) => {
    walkHeadings(tree, (node, section) => {
      node.data = { ...node.data, hProperties: { id: section.id } };
      // The article or preview supplies the top-level heading.
      if (node.depth === 1) node.depth = 2;
    });
  };
}

export function Markdown({ source }: { source: string }) {
  return (
    <div className="journal-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, assignHeadingIds]}
        skipHtml
        disallowedElements={["img"]}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
