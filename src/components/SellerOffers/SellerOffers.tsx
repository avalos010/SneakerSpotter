import type { Sneaker } from "../../types/sneaker";
import { formatPrice, getSellers } from "../../utils/sellers";

interface SellerOffersProps {
  sneaker: Sneaker;
  size?: string;
  pendingSellers: readonly string[];
}

export default function SellerOffers({ sneaker, size = "", pendingSellers }: SellerOffersProps) {
  const sellers = getSellers(sneaker, size);

  if (!sellers.length) return pendingSellers.length ? null : <p>No seller listings available.</p>;

  return (
    <div className="card-item--button-container">
      {sellers.map((seller) => (
        <div className="card-item--price--container" data-cy="seller-offer" key={seller.key}>
          <p data-cy="sneaker-price">
            {seller.price !== undefined && `${size ? "" : "From "}${formatPrice(seller.price)}`}
            {seller.price === undefined && (pendingSellers.includes(seller.key)
              ? <span className="seller-price-loading" role="status" aria-label={`Checking ${seller.name} price`} />
              : size ? "Price unavailable for this size" : "Price unavailable")}
          </p>
          {seller.url ? (
            <a className="btn" target="_blank" rel="noreferrer" href={seller.url}>
              {seller.name}
            </a>
          ) : (
            <span className="seller-name">{seller.name}</span>
          )}
        </div>
      ))}
    </div>
  );
}
