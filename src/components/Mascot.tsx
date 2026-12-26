/** 织线引路人：使用用户提供的正式美术图（public/assets/art/mascot-guide.png）。 */
export function Mascot({ className }: { className?: string }) {
  return (
    <img
      className={`mascot-img ${className ?? ''}`.trim()}
      src="/assets/art/mascot-guide.png"
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
