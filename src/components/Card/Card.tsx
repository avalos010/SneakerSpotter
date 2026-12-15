import { Link } from "react-router-dom";
import type { SellerKey } from "../../api";
import useSellerPrices from "../../hooks/useSellerPrices";
import type { Sneaker } from "../../types/sneaker";
import SellerOffers from "../SellerOffers/SellerOffers";
import "./card.css";

interface CardProps {
  sneaker: Sneaker;
  priceSellers: readonly SellerKey[];
}

function Card({ sneaker, priceSellers }: CardProps) {
  const styleID = sneaker.styleID;
  const { data, pendingSellers } = useSellerPrices(styleID, priceSellers, sneaker);
  return (
    <div className="card-container--item animate-slideInFade" role="listitem" aria-label={sneaker.shoeName} tabIndex={-1}>
      <div className="card-image"><img
        data-cy="sneaker-image"
        width={300}
        src={sneaker.thumbnail}
        loading="lazy"
        decoding="async"
        alt={`image of ${sneaker.shoeName}`}
      /></div>
      <div className="card-heading"><span>{sneaker.brand || "SNEAKER SPOTTER"}</span><h3>{sneaker.shoeName}</h3>{sneaker.styleID && <p>{sneaker.styleID}</p>}</div>
      <div className="card-sellers">
        <SellerOffers sneaker={data ?? sneaker} pendingSellers={pendingSellers} />
        {pendingSellers.length > 0 && <p role="status">Loading seller prices…</p>}
      </div>
      {sneaker.styleID && (
        <Link className="btn compare-sizes" to={`/sneaker/${encodeURIComponent(sneaker.styleID)}`} state={{ sneaker: data ?? sneaker }}>
          Compare sizes <span aria-hidden="true">↗</span>
        </Link>
      )}
    </div>
  );
}

export default Card;
