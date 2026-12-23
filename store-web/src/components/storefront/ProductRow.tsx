import { Grid, GridCol } from "@shohojdhara/atomix";
import type { Product } from "@/lib/types";
import ProductCard from "./ProductCard";
import styles from "./ProductRow.module.css";

export const maxProducts = 5;

export default function ProductRow({ products, className = "" }: {
  products: Product[];
  className?: string;
}) {
  return (
    <Grid className={`${styles.grid} ${className}`}>
      {products.slice(0, maxProducts).map((product) => (
        <GridCol key={product.id} xs={6} md={4} lg={3}>
          <ProductCard product={product} />
        </GridCol>
      ))}
    </Grid>
  );
}
