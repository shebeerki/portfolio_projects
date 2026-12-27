/** A section title over a thin rule with a blue middle. */
export function Heading({ children, note }: { children: string; note?: string }) {
  return (
    <div className="mb-10 text-center md:mb-14">
      <h2 className="title-lg relative inline-block pb-5 text-slate uppercase before:absolute before:bottom-0 before:left-1/2 before:h-px before:w-32 before:-translate-x-1/2 before:bg-line after:absolute after:-bottom-px after:left-1/2 after:h-[3px] after:w-11 after:-translate-x-1/2 after:bg-cobalt">{children}</h2>
      {note && <p className="mt-5 text-quiet">{note}</p>}
    </div>
  )
}
