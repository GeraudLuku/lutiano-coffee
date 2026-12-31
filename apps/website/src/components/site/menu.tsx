import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Coffee, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/config";
import { useI18n } from "@/lib/i18n";
import type { Catalogue, Product } from "@/lib/types";

/** Lower case without accents, so "cafe" finds "Café". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Photo({ product }: { product: Product }) {
  return product.image ? (
    <img src={product.image} alt="" loading="lazy" />
  ) : (
    <span className="no-photo doodle-light">
      <Coffee aria-hidden />
    </span>
  );
}

function usePrice() {
  const { t, lang } = useI18n();
  return (p: Product) =>
    `${p.sizes.some((s) => s.price !== p.price) ? `${t.common.from} ` : ""}${formatPrice(p.price, lang)}`;
}

function ProductCard({ product, onOpen }: { product: Product; onOpen: () => void }) {
  const { t } = useI18n();
  const price = usePrice();
  return (
    <button className="product-card" type="button" onClick={onOpen}>
      <span className="product-image">
        <Photo product={product} />
        <span className="product-category">{product.category}</span>
        <span className="product-more" title={t.common.details}>
          <Plus size={16} aria-hidden />
        </span>
      </span>
      <span className="product-info">
        <strong>{product.name}</strong>
        <span className="product-price">{price(product)}</span>
        {product.description && <span className="product-text">{product.description}</span>}
      </span>
    </button>
  );
}

function PriceList({ title, items }: { title: string; items: { name: string; price: number }[] }) {
  const { t, lang } = useI18n();
  return (
    <section>
      <h3>{title}</h3>
      <ul className="price-list">
        {items.map((item) => (
          <li key={item.name}>
            <span>{item.name}</span>
            <span>{item.price ? formatPrice(item.price, lang) : t.products.free}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  const { t } = useI18n();
  const price = usePrice();
  const [open, setOpen] = useState<Product | null>(null);
  return (
    <>
      <div className="product-grid">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} onOpen={() => setOpen(p)} />
        ))}
      </div>
      <Dialog open={open !== null} onOpenChange={(isOpen) => !isOpen && setOpen(null)}>
        {open && (
          <DialogContent
            className="product-dialog"
            closeLabel={t.common.close}
            {...(open.description ? {} : { "aria-describedby": undefined })}
          >
            <div className="product-dialog-photo">
              <Photo product={open} />
            </div>
            <DialogTitle>{open.name}</DialogTitle>
            <p className="product-price">{price(open)}</p>
            <div className="product-options" tabIndex={0}>
              {open.description && <DialogDescription>{open.description}</DialogDescription>}
              {open.sizes.length > 0 && <PriceList title={t.products.sizes} items={open.sizes} />}
              {open.extras.map((g) => (
                <PriceList key={g.name} title={g.name} items={g.items} />
              ))}
            </div>
            <Button asChild>
              <Link to="/get-the-app">
                {t.products.order}
                <ArrowUpRight />
              </Link>
            </Button>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export function FullMenu({ categories, products }: Catalogue) {
  const { t } = useI18n();
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const found = products.filter(
    (p) =>
      (!category || p.category === category) &&
      plain(`${p.name} ${p.description ?? ""}`).includes(plain(search.trim())),
  );
  return (
    <>
      <div className="catalogue-tools">
        <div className="filter-buttons">
          {["", ...categories].map((c) => (
            <Button
              key={c}
              variant={category === c ? "secondary" : "ghost"}
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              {c || t.products.all}
            </Button>
          ))}
        </div>
        <Input
          type="search"
          aria-label={t.products.search}
          placeholder={t.products.search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {found.length ? <ProductGrid products={found} /> : <p role="status">{t.products.empty}</p>}
    </>
  );
}
