import { useQueries } from "@tanstack/react-query";
import axios from "axios";
import { getSellerPrices, type SellerKey } from "../api";
import type { Sneaker } from "../types/sneaker";

export default function useSellerPrices(styleID: string | undefined, sellers: readonly SellerKey[], preview?: Sneaker) {
  const results = useQueries({
    queries: styleID ? sellers.map((seller) => ({
      queryKey: ["sellerPrices", styleID, seller],
      queryFn: () => getSellerPrices(styleID, seller),
      staleTime: 30_000,
      refetchOnMount: true,
    })) : [],
  });

  const firstResult = results.find((result) => result.data)?.data;
  const product = firstResult ?? preview;
  const resellLinks = { ...preview?.resellLinks, ...firstResult?.resellLinks };
  const lowestResellPrice = { ...preview?.lowestResellPrice };
  const resellPrices = { ...preview?.resellPrices };
  const pendingSellers: SellerKey[] = [];
  const failedSellers: SellerKey[] = [];

  results.forEach((result, index) => {
    const seller = sellers[index];
    const offer = result.data;
    if (result.isFetching && !offer) pendingSellers.push(seller);
    if (result.isError || offer?.providerErrors?.some((error) => error.provider === seller && error.operation !== "pictures")) {
      failedSellers.push(seller);
    }
    if (!offer) return;
    resellLinks[seller] = offer.resellLinks?.[seller] ?? resellLinks[seller];
    lowestResellPrice[seller] = offer.lowestResellPrice?.[seller];
    resellPrices[seller] = offer.resellPrices?.[seller];
  });

  const notFound = results.length > 0 && results.every(({ error }) =>
    axios.isAxiosError(error) && error.response?.status === 404,
  );
  return {
    data: product && !notFound ? { ...product, resellLinks, lowestResellPrice, resellPrices } : undefined,
    pendingSellers,
    failedSellers,
    notFound,
    retry: () => Promise.all(results.filter((result) => result.isError).map((result) => result.refetch())),
  };
}
