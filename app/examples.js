// The same diagrams as the files in examples/ (a test keeps them equal).
export default {
  'AI agent': `title: An AI agent with a gate on both sides
User (person) -> Input gate -> AI agent -> Output gate -> Answer
Web page (outside) -x Input gate: hidden instructions
AI agent <-> Tools (store)
Input gate (gate): checks what goes in
Output gate (gate): checks what comes out
AI agent (main)
`,
  'Web app': `title: How a page loads
theme: sunset
Browser (person) -> CDN -> API (main) -> Database (store)
API -> Cache (store): 9 of 10 reads
API -> Queue -> Worker -> Email
CDN: images and scripts
`,
  Deploy: `title: From commit to production
theme: grape
Commit -> Build -> Test (gate) -> Staging -> Approve (gate) -> Production (main)
Test -> Commit: fix and retry
Approve (gate): a person says yes
`,
  Mermaid: `flowchart LR
  A([Customer]) --> B[Shop]
  B --> C{Paid?}
  C -->|yes| D[Pack]
  C -->|no| E[Remind]
  D --> F[(Orders)]
  E --> B
`,
};
export const FILES = { 'AI agent': 'guarded-agent', 'Web app': 'web-app', Deploy: 'deploy', Mermaid: 'mermaid' };
