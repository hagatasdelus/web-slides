import type { Paragraph, RootContent, Text } from "mdast";

import { isDirectiveLine, SPEAKER_NOTES_DIRECTIVE } from "./marker.ts";

export type RawPage = {
  page: number;
  markerLines: string[];
  content: RootContent[];
  notes: string;
};

type Boundary = {
  nodes: RootContent[];
  end: number;
};

export function splitPages(nodes: RootContent[], source: string): RawPage[] {
  return toBoundaries(nodes, source).map(({ nodes: pageNodes, end }, index) =>
    buildPage(pageNodes, source, end, index + 1),
  );
}

function toBoundaries(nodes: RootContent[], source: string): Boundary[] {
  const boundaries: Boundary[] = [{ nodes: [], end: source.length }];

  for (const node of nodes) {
    if (node.type !== "thematicBreak") {
      current(boundaries).nodes.push(node);
      continue;
    }
    current(boundaries).end = offsetOf(node) ?? current(boundaries).end;
    boundaries.push({ nodes: [], end: source.length });
  }

  return boundaries;
}

function buildPage(nodes: RootContent[], source: string, end: number, page: number): RawPage {
  const { markerLines, body } = takeLeadingMarkers(nodes, source);
  const notesAt = findSpeakerNotes(body, source);

  if (notesAt === undefined) {
    return { page, markerLines, content: body, notes: "" };
  }

  const lineEnd = source.indexOf("\n", notesAt);
  const notesStart = lineEnd === -1 ? source.length : lineEnd + 1;

  return {
    page,
    markerLines,
    content: cutNodesBefore(body, notesAt),
    notes: source.slice(notesStart, end).trim(),
  };
}

function takeLeadingMarkers(
  nodes: RootContent[],
  source: string,
): { markerLines: string[]; body: RootContent[] } {
  const markerLines: string[] = [];
  const body = [...nodes];

  while (body.length > 0) {
    const first = body[0];

    if (first?.type !== "paragraph") {
      break;
    }

    const paragraphStart = first.position?.start.offset;
    if (paragraphStart === undefined) {
      break;
    }

    const lines = sourceOf(first, source).split("\n");
    let count = 0;
    while (count < lines.length) {
      const line = stripCarriageReturn(lines[count] ?? "");
      if (!isDirectiveLine(line) || line === SPEAKER_NOTES_DIRECTIVE) {
        break;
      }
      count += 1;
    }

    if (count === 0) {
      break;
    }

    const taken = lines.slice(0, count);
    markerLines.push(...taken.map(stripCarriageReturn));

    if (count === lines.length) {
      body.shift();
      continue;
    }

    body[0] = cutAfter(first, paragraphStart + taken.join("\n").length + 1);
    break;
  }

  return { markerLines, body };
}

function findSpeakerNotes(nodes: RootContent[], source: string): number | undefined {
  for (const node of nodes) {
    const start = node.position?.start.offset;

    if (node.type !== "paragraph" || start === undefined) {
      continue;
    }

    let offset = 0;
    for (const line of sourceOf(node, source).split("\n")) {
      if (stripCarriageReturn(line).startsWith(SPEAKER_NOTES_DIRECTIVE)) {
        return start + offset;
      }
      offset += line.length + 1;
    }
  }

  return undefined;
}

function cutNodesBefore(nodes: RootContent[], offset: number): RootContent[] {
  return nodes.flatMap((node) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;

    if (start === undefined || end === undefined || start >= offset) {
      return [];
    }
    if (end <= offset) {
      return [node];
    }
    return node.type === "paragraph" ? [cutBefore(node, offset)] : [];
  });
}

function cutBefore(node: Paragraph, offset: number): Paragraph {
  return {
    ...node,
    children: node.children.flatMap((child) => {
      const start = child.position?.start.offset ?? 0;
      const end = child.position?.end.offset ?? 0;

      if (end <= offset) {
        return [child];
      }
      if (start >= offset || child.type !== "text") {
        return [];
      }
      return [{ ...child, value: (child as Text).value.slice(0, offset - start) }];
    }),
  };
}

function cutAfter(node: Paragraph, offset: number): Paragraph {
  return {
    ...node,
    children: node.children.flatMap((child) => {
      const start = child.position?.start.offset ?? 0;
      const end = child.position?.end.offset ?? 0;

      if (start >= offset) {
        return [child];
      }
      if (end <= offset || child.type !== "text") {
        return [];
      }
      return [{ ...child, value: (child as Text).value.slice(offset - start) }];
    }),
  };
}

function sourceOf(node: RootContent, source: string): string {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;

  if (start === undefined || end === undefined) {
    return "";
  }

  return source.slice(start, end);
}

const stripCarriageReturn = (line: string): string =>
  line.endsWith("\r") ? line.slice(0, -1) : line;

function offsetOf(node: RootContent): number | undefined {
  return node.position?.start.offset;
}

function current(boundaries: Boundary[]): Boundary {
  return boundaries[boundaries.length - 1] as Boundary;
}
