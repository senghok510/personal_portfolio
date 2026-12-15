/**
 * KaTeX's own math face, borrowed for the figures.
 *
 * The figures are client components, and SVG text cannot hold KaTeX's HTML
 * output anyway — but the page already loads katex.min.css for the typeset
 * formulas, so the italic math letterforms are available to anything that asks
 * for the family by name. That gets variables in a chart label or a caption
 * looking like the variables in the equations above them, without shipping the
 * KaTeX runtime to the browser.
 */
export const MATH_FACE = {
  fontFamily: "KaTeX_Math, Cambria, Times, serif",
  fontStyle: "italic",
} as const;

/** One variable, set in the math face, inside running text. */
export function Mi({ children }: { children: React.ReactNode }) {
  return <span style={MATH_FACE}>{children}</span>;
}
