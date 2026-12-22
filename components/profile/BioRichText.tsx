import React from "react";

function parseInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < text.length) {
    // ***bold + italic***
    if (text.startsWith("***", i)) {
      const end = text.indexOf("***", i + 3);
      if (end !== -1) {
        nodes.push(
          <strong key={`${keyPrefix}-${k++}`} className="font-semibold italic text-white">
            {parseInline(text.slice(i + 3, end), `${keyPrefix}-bi-${k}`)}
          </strong>,
        );
        i = end + 3;
        continue;
      }
    }

    // **bold**
    if (text.startsWith("**", i)) {
      const end = text.indexOf("**", i + 2);
      if (end !== -1) {
        nodes.push(
          <strong key={`${keyPrefix}-${k++}`} className="font-semibold text-white">
            {parseInline(text.slice(i + 2, end), `${keyPrefix}-b-${k}`)}
          </strong>,
        );
        i = end + 2;
        continue;
      }
    }

    // __underline__
    if (text.startsWith("__", i)) {
      const end = text.indexOf("__", i + 2);
      if (end !== -1) {
        nodes.push(
          <span
            key={`${keyPrefix}-${k++}`}
            className="underline decoration-amber-300/80 underline-offset-2"
          >
            {parseInline(text.slice(i + 2, end), `${keyPrefix}-u-${k}`)}
          </span>,
        );
        i = end + 2;
        continue;
      }
    }

    // ~~strike~~
    if (text.startsWith("~~", i)) {
      const end = text.indexOf("~~", i + 2);
      if (end !== -1) {
        nodes.push(
          <del key={`${keyPrefix}-${k++}`} className="text-slate-400 line-through">
            {parseInline(text.slice(i + 2, end), `${keyPrefix}-s-${k}`)}
          </del>,
        );
        i = end + 2;
        continue;
      }
    }

    // *italic*
    if (text[i] === "*") {
      const end = text.indexOf("*", i + 1);
      if (end !== -1) {
        nodes.push(
          <em key={`${keyPrefix}-${k++}`} className="italic text-slate-200">
            {parseInline(text.slice(i + 1, end), `${keyPrefix}-i-${k}`)}
          </em>,
        );
        i = end + 1;
        continue;
      }
    }

    // Texto plano hasta el siguiente marcador potencial
    let next = i + 1;
    while (next < text.length && !"*_~".includes(text[next])) {
      next++;
    }
    nodes.push(
      <React.Fragment key={`${keyPrefix}-${k++}`}>
        {text.slice(i, next)}
      </React.Fragment>,
    );
    i = next;
  }

  return nodes;
}

export function BioRichText({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (/^[-•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc space-y-1 pl-5 text-slate-200">
          {items.map((item, idx) => (
            <li key={idx}>{parseInline(item, `ul-${i}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="list-decimal space-y-1 pl-5 text-slate-200">
          {items.map((item, idx) => (
            <li key={idx}>{parseInline(item, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    if (line.trim() === "") {
      blocks.push(<div key={`sp-${i}`} className="h-2.5" />);
    } else {
      blocks.push(
        <p key={`p-${i}`} className="leading-relaxed text-slate-200">
          {parseInline(line, `p-${i}`)}
        </p>,
      );
    }
    i++;
  }

  return <div className="space-y-1 text-sm">{blocks}</div>;
}

export default BioRichText;