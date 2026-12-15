import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { sellerKeys } from "../../api";
import SellerOffers from "../../components/SellerOffers/SellerOffers";
import { DetailsSkeleton } from "../../components/Skeleton/Skeleton";
import SizePriceTable from "../../components/SizePriceTable/SizePriceTable";
import useSellerPrices from "../../hooks/useSellerPrices";
import Seo from "../../seo/Seo";
import type { Sneaker } from "../../types/sneaker";
import { formatPrice, sellerName, validPrice } from "../../utils/sellers";
import "../../components/Card/card.css";
import "./details.css";

function SneakerDetails({ styleID, preview }: { styleID: string; preview?: Sneaker }) {
  const [size, setSize] = useState("");
  const [imageIndex, setImageIndex] = useState(0);
  const { data, pendingSellers, failedSellers, notFound, retry } = useSellerPrices(styleID, sellerKeys, preview);
  const isLoading = pendingSellers.length > 0;

  const sizes = Array.from(new Set(
    Object.values(data?.resellPrices ?? {}).flatMap((prices) =>
      Object.entries(prices ?? {}).filter(([, price]) => validPrice(price)).map(([size]) => size),
    ),
  )).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const images = Array.from(new Set(data?.imageLinks?.length ? data.imageLinks : data ? [data.thumbnail] : []));

  return (
    <section className="sneaker-details">
      <Seo product={data} notFound={notFound} />
      <Link className="sneaker-details--back" to="/popular">← Browse popular sneakers</Link>
      {!data && isLoading && <DetailsSkeleton />}
      {!data && !isLoading && (
        <div role="alert">
          <h2>{notFound ? "Product Not Found" : "Unable to load sneaker prices."}</h2>
          {!notFound && <button onClick={() => void retry()}>Try again</button>}
        </div>
      )}
      {data && (
        <>
          <h1>{data.shoeName}</h1>
          <div className="sneaker-details--layout">
            <div className="sneaker-details--images">
              <img className="sneaker-details--main-image" src={images[imageIndex] ?? data.thumbnail} alt={data.shoeName} />
              {images.length > 1 && (
                <div className="sneaker-details--thumbnails">
                  {images.map((url, index) => (
                    <button key={url} type="button" aria-label={`Show view ${index + 1}`} aria-pressed={imageIndex === index} onClick={() => setImageIndex(index)}>
                      <img src={url} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="sneaker-details--info">
              <dl>
                <dt>Style</dt><dd>{data.styleID ?? styleID}</dd>
                {data.brand && <><dt>Brand</dt><dd>{data.brand}</dd></>}
                {data.colorway && <><dt>Colorway</dt><dd>{data.colorway}</dd></>}
                {data.retailPrice != null && <><dt>Retail price</dt><dd>{formatPrice(data.retailPrice)}</dd></>}
                {data.releaseDate && <><dt>Release date</dt><dd>{data.releaseDate.slice(0, 10)}</dd></>}
              </dl>
              <h2>Compare sellers</h2>
              {sizes.length > 0 && (
                <label className="sneaker-details--size">
                  Shoe size
                  <select value={size} onChange={(event) => setSize(event.target.value)}>
                    <option value="">Lowest price across sizes</option>
                    {sizes.map((size) => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
              )}
              <SellerOffers sneaker={data} size={size} pendingSellers={pendingSellers} />
              {isLoading && <p className="sneaker-details--notice" role="status">Loading seller prices…</p>}
              {failedSellers.length > 0 && (
                <p className="sneaker-details--notice" role="status">Some prices could not be refreshed for {failedSellers.map(sellerName).join(", ")}.</p>
              )}
              {data.description && (
                <details className="sneaker-details--description" open>
                  <summary>About this sneaker</summary>
                  <p>{data.description}</p>
                </details>
              )}
            </div>
          </div>
          <SizePriceTable sneaker={data} sizes={sizes} selectedSize={size} onSelectSize={setSize} pendingSellers={pendingSellers} />
        </>
      )}
    </section>
  );
}

export default function SneakerDetailsPage() {
  const { styleID } = useParams();
  const state: { sneaker?: Sneaker } | null = useLocation().state;
  const preview = state?.sneaker?.styleID === styleID ? state?.sneaker : undefined;
  return styleID ? <SneakerDetails key={styleID} styleID={styleID} preview={preview} /> : null;
}
