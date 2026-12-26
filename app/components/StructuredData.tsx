/** Facts for search engines and AI assistants, as JSON-LD. The data lives in app/lib/structured-data.ts. */
export default function StructuredData({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
