/** A line of narration with the word being spoken under the highlighter. */
export function SpokenLine({ text, char }: { text: string; char: number }) {
  const end = text.slice(char).search(/\s/);
  const stop = end === -1 ? text.length : char + end;
  return (
    <>
      {text.slice(0, char)}
      <mark className="spoken">{text.slice(char, stop)}</mark>
      {text.slice(stop)}
    </>
  );
}
