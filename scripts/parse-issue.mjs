// GitHub 이슈 폼 본문을 제품 JSON으로 바꿉니다. 양식은 영어·한국어 겸용(2026-11-08)이고, 예전 한국어 양식 이슈도 읽습니다.
// 사용: node scripts/parse-issue.mjs <event.json>  → stdout에 JSON
import { readFileSync } from "node:fs";

// 체크 줄 맨 앞 이름으로 신호를 고른다. 「Public API」와 「OpenAPI spec」이 섞이지 않게 앞머리로만 맞춘다
const SIGNALS = [
  [["MCP server", "MCP 서버"], "mcp"], [["Public API", "공개 API"], "api"], [["CLI"], "cli"],
  [["OpenAPI spec", "OpenAPI 스펙"], "openapi"], [["llms.txt"], "llms"], [["Key auth", "키 인증"], "key"], [["Sandbox", "샌드박스"], "sandbox"],
];
// DB의 카테고리 값은 한국어 키다. 「Developer tools / 개발 도구」나 「개발 도구」 어느 쪽이든 키로 바꾼다
const CATEGORIES = ["개발 도구", "데이터베이스", "결제", "인프라", "이메일", "협업", "모니터링", "기타"];
// 칸 제목: 새 양식(영어 / 한국어)과 예전 양식(한국어)
const FIELDS = {
  name: ["Tool name / 제품 이름", "제품 이름"],
  url: ["Link / 링크", "링크"],
  tagline: ["One-line description / 한 줄 소개", "한 줄 소개"],
  category: ["Category / 카테고리", "카테고리"],
  checklist: ["Agent checklist / 에이전트 체크리스트", "에이전트 체크리스트"],
};

export function parseIssueForm(body) {
  const sections = {};
  let current = null;
  for (const line of String(body || "").replace(/\r/g, "").split("\n")) {
    const h = line.match(/^###\s+(.+?)\s*$/);
    if (h) { current = h[1]; sections[current] = []; continue; }
    if (current) sections[current].push(line);
  }
  const lines = (field) => sections[FIELDS[field].find((k) => k in sections)] || [];
  const text = (field) => {
    const v = lines(field).join("\n").trim();
    return v === "_No response_" ? "" : v;
  };
  const sigs = lines("checklist")
    .map((l) => l.match(/^- \[[xX]\]\s+(.+)$/)?.[1])
    .filter(Boolean)
    .map((label) => SIGNALS.find(([names]) => names.some((n) => label.startsWith(n)))?.[1])
    .filter(Boolean);
  const rawCategory = text("category");
  const category = CATEGORIES.find((c) => rawCategory === c || rawCategory.endsWith(`/ ${c}`)) || rawCategory;
  const tagline = text("tagline");
  // 한글이 없는 소개는 영어 소개로도 넣는다(사이트 영어 화면이 그대로 쓴다)
  const out = { name: text("name"), url: text("url"), tagline, category, sigs };
  if (tagline && !/[가-힣]/.test(tagline)) out.tagline_en = tagline;
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const event = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const issue = event.issue;
  const product = { ...parseIssueForm(issue.body), maker: issue.user.login, issue_number: issue.number };
  process.stdout.write(JSON.stringify(product));
}
