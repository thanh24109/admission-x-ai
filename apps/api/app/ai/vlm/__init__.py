"""Vision-language models used by the document pipeline (Task 3, docs/ingestion/03-gemini-vlm.md).

`pool.ModelPool` walks the ordered list of Gemini models and skips the ones over their quota;
`gemini.GeminiClient` makes one `generateContent` call over HTTP.
"""
