export function VegDot({ veg }: { veg: boolean }) {
  return (
    <span
      aria-label={veg ? "Vegetarian" : "Non vegetarian"}
      className={`inline-flex size-4 items-center justify-center rounded-[4px] border-2 ${
        veg ? "border-success" : "border-primary"
      }`}
    >
      <span className={`size-1.5 rounded-full ${veg ? "bg-success" : "bg-primary"}`} />
    </span>
  );
}