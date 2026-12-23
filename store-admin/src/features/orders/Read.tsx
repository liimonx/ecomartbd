export { Read } from "@/components/Read";
import { label } from "./model";

export function Badge({value}: {value: string}) {
  return <span className={"badge " + value}>{label(value)}</span>;
}

