/**
 * NEXT_PUBLIC_KNOWLEDGE_DEMO=true: /admin/documents shows the sample documents of
 * data/knowledgeDocumentsMock.ts (in memory) instead of the knowledge document API, for demos
 * of the redesigned screens without data in the database. Off by default.
 */
export const KNOWLEDGE_DEMO_MODE = process.env.NEXT_PUBLIC_KNOWLEDGE_DEMO === "true";
