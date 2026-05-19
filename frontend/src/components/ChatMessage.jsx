import CitationCard from "./CitationCard.jsx";
import { Bot, UserRound } from "lucide-react";

export default function ChatMessage({ message }) {
  const isUser = message.role === "user";
  return (
    <article className={`chat-message ${isUser ? "user" : "assistant"}`}>
      <div className="avatar">{isUser ? <UserRound size={16} /> : <Bot size={16} />}</div>
      <div className="message-body">
        <div className="message-meta">
          <strong>{isUser ? "You" : "DocuSherlock"}</strong>
          <span>{message.created_at ? new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Now"}</span>
        </div>
        {isUser ? <p>{message.content}</p> : <FormattedAnswer content={message.content} />}
        {!!message.citations?.length && (
          <div className="citation-grid">
            {message.citations.map((citation, index) => <CitationCard key={index} citation={citation} compact />)}
          </div>
        )}
      </div>
    </article>
  );
}

function FormattedAnswer({ content = "" }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = [];
  let code = [];
  let inCode = false;

  function flushParagraph() {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", text: paragraph.join(" ") });
      paragraph = [];
    }
  }

  function flushList() {
    if (list.length) {
      blocks.push({ type: "list", items: list });
      list = [];
    }
  }

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (line.startsWith("```")) {
      if (inCode) {
        blocks.push({ type: "code", text: code.join("\n") });
        code = [];
      } else {
        flushParagraph();
        flushList();
      }
      inCode = !inCode;
      return;
    }

    if (inCode) {
      code.push(rawLine);
      return;
    }

    if (!line) {
      flushParagraph();
      flushList();
      return;
    }

    const heading = line.match(/^(#{1,3}\s+|\*\*)(.+?)(\*\*)?$/);
    if (heading && line.length < 90) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", text: cleanup(heading[2]) });
      return;
    }

    const bullet = line.match(/^([-*•]|\d+[.)])\s+(.+)$/);
    if (bullet) {
      flushParagraph();
      list.push(cleanup(bullet[2]));
      return;
    }

    paragraph.push(cleanup(line));
  });

  flushParagraph();
  flushList();
  if (code.length) blocks.push({ type: "code", text: code.join("\n") });

  if (!blocks.length) return <p>{content}</p>;

  return (
    <div className="formatted-answer">
      {blocks.map((block, index) => {
        if (block.type === "heading") return <h3 key={index}>{block.text}</h3>;
        if (block.type === "list") return <ul key={index}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>;
        if (block.type === "code") return <pre key={index}><code>{block.text}</code></pre>;
        return <p key={index}>{block.text}</p>;
      })}
    </div>
  );
}

function cleanup(text) {
  return text.replace(/\*\*/g, "").trim();
}
