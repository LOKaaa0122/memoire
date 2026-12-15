import type { Product } from "@/lib/products";
import DesignCanvas from "./DesignCanvas";

// A product's shop preview: the admin's photo if there is one, else its first design drawn.
export default function Preview({ p }: { p: Pick<Product, "id" | "name" | "image"> }) {
  // eslint-disable-next-line @next/next/no-img-element -- private Blob file behind /api/file, not optimisable
  return p.image ? <img className="photo" src={`/api/file/${p.image}`} alt={p.name} loading="lazy" /> : <DesignCanvas productId={p.id} />;
}
