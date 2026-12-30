const RING_SIZE = {
  xs: "w-3 h-3 border-2",
  sm: "w-4 h-4 border-4",
  lg: "w-12 h-12 border-4",
};
const DOT_SIZE = { sm: "w-2 h-2", lg: "w-4 h-4" };
const DOT_COLOR = { blue: "bg-indigo-500", white: "bg-white" };

/** `type="dots"` bounces three dots; the default is a spinning ring. */
export default function LoadingSpinner({ size = "lg", color = "blue", type = "spinner" }) {
  if (type === "dots") {
    return (
      <div className="flex justify-center items-center gap-2" role="status" aria-label="Loading">
        {[0, 150, 300].map((delay) => (
          <div
            key={delay}
            className={`${DOT_SIZE[size]} ${DOT_COLOR[color]} rounded-full animate-bounce`}
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex justify-center items-center" role="status" aria-label="Loading">
      <div className="relative">
        <div className={`${RING_SIZE[size]} rounded-full border-border`} />
        <div
          className={`absolute top-0 start-0 ${RING_SIZE[size]} rounded-full border-indigo-500 border-t-transparent animate-spin`}
        />
      </div>
    </div>
  );
}
