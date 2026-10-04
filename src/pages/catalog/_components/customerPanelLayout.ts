/** Keep the icon anchor when possible, then fit the panel above the keyboard. */
export function getCustomerPanelLayout({
  anchorTop,
  contentHeight,
  viewportTop,
  viewportHeight,
}: {
  anchorTop: number;
  contentHeight: number;
  viewportTop: number;
  viewportHeight: number;
}) {
  const margin = 12;
  const availableHeight = Math.max(0, viewportHeight - margin * 2);
  const visibleHeight = Math.min(contentHeight, availableHeight);
  const top = Math.max(
    viewportTop + margin,
    Math.min(anchorTop, viewportTop + viewportHeight - visibleHeight - margin),
  );

  return {
    topOffset: top - anchorTop,
    maxHeight: Math.max(0, viewportTop + viewportHeight - top - margin),
  };
}
