/**
 * A button label with a short form for narrow screens. Signature buttons keep their label on one
 * line, so "Pay the balance of ₦1,250,000" would be cut off below 480px; there the short form
 * ("Pay now") shows, next to the amount already on the page. Only one form is ever rendered visibly,
 * so screen readers hear one label.
 */
export function FitLabel({ short, full }: { short: string; full: string }) {
  return (
    <>
      <span className="xs:hidden">{short}</span>
      <span className="hidden xs:inline">{full}</span>
    </>
  );
}
