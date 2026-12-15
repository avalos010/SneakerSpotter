import type { Sneaker } from "../../src/types/sneaker";

const sneaker: Sneaker = {
  _id: "test-sneaker",
  shoeName: "Nike Air Max 90",
  thumbnail: "/src/assets/logo.png",
  styleID: "HQ7978-001",
  lowestResellPrice: { goat: 135, flightClub: 150, stadiumGoods: 160 },
  resellLinks: {
    goat: "https://www.goat.com/sneakers/test-sneaker",
    flightClub: "https://www.flightclub.com/test-sneaker",
    stadiumGoods: "https://www.stadiumgoods.com/products/test-sneaker",
  },
};

const popularRoute = {
  method: "GET",
  pathname: /\/popular$/,
  resourceType: /^(xhr|fetch)$/,
};

const detailedSneaker: Sneaker = {
  ...sneaker,
  brand: "Nike",
  colorway: "Black/White",
  description: "A sneaker for comparing sellers.",
  lowestResellPrice: { ...sneaker.lowestResellPrice, stockX: 120 },
  resellLinks: { ...sneaker.resellLinks, stockX: "https://stockx.com/test-sneaker" },
  resellPrices: {
    goat: { "8": 135, "9": 140 },
    flightClub: { "8": 150, "9": 155 },
    stadiumGoods: { "8": 160 },
    stockX: { "8": 120, "9": 130 },
  },
};

const sellerPricesRoute = "**/id/*/prices/*";

function sellerResponse(product: Sneaker, seller: string): Sneaker {
  return {
    ...product,
    resellLinks: { goat: product.resellLinks?.goat, [seller]: product.resellLinks?.[seller] },
    lowestResellPrice: { [seller]: product.lowestResellPrice?.[seller] },
    resellPrices: { [seller]: product.resellPrices?.[seller] },
    providerErrors: product.providerErrors?.filter((error) => error.provider === seller),
  };
}

function stubSellerPrices(product: Sneaker, delay = 0) {
  cy.intercept("GET", sellerPricesRoute, (request) => {
    const seller = new URL(request.url).pathname.split("/").pop() ?? "";
    request.reply({ body: sellerResponse(product, seller), delay });
  }).as("sellerPrices");
}

describe("Sneakers", () => {
  beforeEach(() => {
    cy.intercept(popularRoute, {
      body: [sneaker],
    }).as("popularSneakers");
    cy.intercept("GET", "**/search/*", {
      body: [sneaker],
    }).as("searchSneakers");
    stubSellerPrices(detailedSneaker);
  });

  it("loads the home page and navigates to popular sneakers", () => {
    cy.visit("/");
    cy.contains("h1", "Sneaker Spotter").should("be.visible");
    cy.contains("a", "Explore").click();
    cy.wait("@popularSneakers");
    cy.get('[data-cy="sneakers-page"]').should("be.visible");
  });

  it("switches themes and remembers the selection", () => {
    cy.visit("/", { onBeforeLoad(window) { window.localStorage.setItem("sneaker-spotter-theme", "light"); } });
    cy.get('img[alt="Black Nike Air Force 1 sneaker"]').should("be.visible");
    cy.get('button[aria-label="Switch to dark mode"]').click();
    cy.get("html").should("have.attr", "data-theme", "dark");
    cy.get('img[alt="White Nike Air Force 1 sneaker"]').should("be.visible");
    cy.reload();
    cy.get("html").should("have.attr", "data-theme", "dark");
    cy.get('img[alt="White Nike Air Force 1 sneaker"]').should("be.visible");
    cy.get('button[aria-label="Switch to light mode"]').click();
    cy.get("html").should("have.attr", "data-theme", "light");
    cy.get('img[alt="Black Nike Air Force 1 sneaker"]').should("be.visible");
  });

  it("updates search metadata as visitors navigate", () => {
    cy.visit("/");
    cy.title().should("eq", "Sneaker Spotter | Compare Sneaker Prices & Sizes");
    cy.get('link[rel="canonical"]').should("have.attr", "href", "https://jazzy-crepe-f479cc.netlify.app/");
    cy.contains("a", "Explore sneakers").click();
    cy.title().should("contain", "Popular Sneakers");
    cy.get('link[rel="canonical"]').should("have.attr", "href", "https://jazzy-crepe-f479cc.netlify.app/popular");
    cy.contains("a", "Compare sizes").first().click();
    cy.title().should("contain", sneaker.shoeName);
    cy.get('meta[property="og:url"]').should("have.attr", "content", "https://jazzy-crepe-f479cc.netlify.app/sneaker/HQ7978-001");
    cy.get('script[data-seo-jsonld]').should(($script) => {
      const data = JSON.parse($script.text());
      expect(data["@type"]).to.equal("Product");
      expect(data.name).to.equal(sneaker.shoeName);
      expect(data.offers.lowPrice).to.equal(120);
    });
    cy.visit("/sneakers/air%20max");
    cy.get('meta[name="robots"]').should("have.attr", "content", "noindex, follow");
    cy.get('script[data-seo-jsonld]').should("not.exist");
  });

  it("marks a missing sneaker as noindex", () => {
    cy.intercept("GET", sellerPricesRoute, { statusCode: 404, body: { error: "Product Not Found" } });
    cy.visit("/sneaker/missing");
    cy.contains('[role="alert"]', "Product Not Found").should("be.visible");
    cy.get('meta[name="robots"]').should("have.attr", "content", "noindex, follow");
  });

  it("shows card placeholders while the catalog loads", () => {
    cy.intercept(popularRoute, { delay: 1200, body: [sneaker] }).as("slowPopular");
    cy.visit("/popular");
    cy.get('[data-cy="catalog-skeleton"]').should("be.visible").and("have.attr", "role", "status");
    cy.contains("We check sneaker sites live for listings.").should("be.visible");
    cy.wait("@slowPopular");
    cy.get('[data-cy="catalog-skeleton"]').should("not.exist");
    cy.contains("h3", sneaker.shoeName).should("be.visible");
  });

  it("shows detail placeholders while seller prices load", () => {
    stubSellerPrices(detailedSneaker, 1200);
    cy.visit("/sneaker/HQ7978-001");
    cy.get('[data-cy="details-skeleton"]').should("be.visible").and("have.attr", "role", "status");
    cy.contains("We scrape sneaker sites for live prices.").should("be.visible");
    cy.wait("@sellerPrices");
    cy.get('[data-cy="details-skeleton"]').should("not.exist");
    cy.get('[data-cy="size-price-table"] table').should("be.visible");
  });

  it("shows sneaker information and marketplace links on the popular page", () => {
    cy.visit("/popular");
    cy.wait("@popularSneakers");
    cy.contains("h3", sneaker.shoeName).should("be.visible");
    cy.get('[data-cy="sneaker-price"]').should("have.length", 3);
    cy.contains('[data-cy="sneaker-price"]', "From $135").should("be.visible");
    cy.get('[data-cy="sneaker-image"]').should("be.visible");
    cy.contains("a", "GOAT").should("have.attr", "href", sneaker.resellLinks?.goat);
    cy.contains("a", "Flight Club").should("have.attr", "href", sneaker.resellLinks?.flightClub);
    cy.contains("a", "Stadium Goods").should("have.attr", "href", sneaker.resellLinks?.stadiumGoods);
    cy.contains("a", "StockX").should("not.exist");
  });

  it("fills GOAT and Flight Club prices when Popular returns only their links", () => {
    cy.intercept(popularRoute, { body: [{ ...sneaker, lowestResellPrice: { stadiumGoods: 160 } }] });
    cy.visit("/popular");
    cy.contains('[data-cy="seller-offer"]', "GOAT").should("contain", "From $135");
    cy.contains('[data-cy="seller-offer"]', "Flight Club").should("contain", "From $150");
  });

  it("renders catalog rows in batches and provides a load-more fallback", () => {
    cy.viewport(1024, 768);
    const sneakers = Array.from({ length: 24 }, (_, index) => ({ ...sneaker, _id: `shoe-${index}` }));
    cy.intercept(popularRoute, { body: sneakers }).as("manySneakers");
    cy.visit("/popular", {
      onBeforeLoad(window) {
        Object.defineProperty(window, "IntersectionObserver", { value: undefined, configurable: true });
      },
    });
    cy.wait("@manySneakers");
    cy.get('[data-cy="sneaker-image"]').should(($images) => {
      expect($images.first()).to.have.attr("loading", "lazy");
    }).then(($images) => {
      const initialCount = $images.length;
      expect(initialCount).to.be.lessThan(sneakers.length);
      cy.get('[data-cy="load-more"]').focus();
      cy.get('[data-cy="load-more"]').trigger("click", { detail: 0 });
      cy.get('[data-cy="sneaker-image"]').should(($loaded) => {
        expect($loaded.length).to.be.greaterThan(initialCount);
      });
      cy.get('[role="listitem"]').eq(initialCount).should("be.focused");
      cy.get('.sneaker-grid--announcement').should("contain", "sneakers");
    });
  });

  it("shows sneakers for a brand route", () => {
    cy.visit("/sneakers/nike");
    cy.wait("@searchSneakers").its("request.url").should("include", "/search/nike");
    cy.contains("h1", "NIKE").should("be.visible");
    cy.get('[data-cy="sneaker-price"]').should("be.visible");
    cy.get('[data-cy="sneaker-image"]').should("be.visible");
    cy.get('[data-cy="seller-offer"]').should("have.length", 4);
  });

  it("shows an available seller before a slow seller finishes", () => {
    cy.intercept("GET", "**/id/*/prices/stockX", { delay: 3000, body: sellerResponse(detailedSneaker, "stockX") }).as("slowSeller");
    cy.visit("/sneakers/nike");
    cy.contains('[data-cy="seller-offer"]', "GOAT").should("contain", "From $135");
    cy.contains("Loading seller prices…").should("be.visible");
    cy.wait("@slowSeller");
    cy.contains('[data-cy="seller-offer"]', "StockX").should("contain", "From $120");
  });

  it("submits a search using the focused input and closes the overlay", () => {
    cy.visit("/");
    cy.get('button[aria-label="Search sneakers"]').click();
    cy.get(".search-input").should("be.focused").type("air max{enter}");
    cy.location("pathname").should("eq", "/sneakers/air%20max");
    cy.wait("@searchSneakers").its("request.url").should("include", "/search/air%20max");
    cy.contains("h1", "AIR MAX").should("be.visible");
    cy.get(".search-overlay--container").should("not.exist");
  });

  it("keeps keyboard focus in search and restores it on close", () => {
    cy.visit("/");
    cy.get('button[aria-label="Search sneakers"]').click();
    cy.get(".search-input").should("be.focused");
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.get('dialog button[type="submit"]').should("be.focused");
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.get('button[aria-label="Close search"]').should("be.focused");
    cy.get("dialog").trigger("cancel");
    cy.get("dialog").should("not.exist");
    cy.get('button[aria-label="Search sneakers"]').should("be.focused");
  });

  it("handles the API's product-not-found response", () => {
    cy.intercept({ method: "GET", pathname: /\/search\/missing$/ }, {
      statusCode: 404,
      body: { error: "Product Not Found" },
    });
    cy.visit("/sneakers/missing");
    cy.contains("h3", "Product Not Found").should("be.visible");
    cy.get('[data-cy="sneaker-image"]').should("not.exist");
  });

  it("renders sneakers without marketplace prices or links", () => {
    cy.intercept(popularRoute, {
      body: [{ _id: sneaker._id, shoeName: sneaker.shoeName, thumbnail: sneaker.thumbnail }],
    });
    cy.visit("/popular");
    cy.contains("h3", sneaker.shoeName).should("be.visible");
    cy.get('[data-cy="sneaker-price"]').should("not.exist");
  });

  it("keeps seller links without prices and ignores empty price maps", () => {
    cy.intercept(popularRoute, {
      body: [{
        ...sneaker,
        lowestResellPrice: { goat: 135, flightClub: null, stadiumGoods: 0 },
        resellPrices: { stockX: {} },
      }],
    });
    cy.intercept("GET", "**/id/*/prices/flightClub", {
      body: sellerResponse({ ...sneaker, lowestResellPrice: {} }, "flightClub"),
    });
    cy.visit("/popular");
    cy.get('[data-cy="seller-offer"]').should("have.length", 3);
    cy.contains('[data-cy="seller-offer"]', "Flight Club").within(() => {
      cy.contains("Price unavailable").should("be.visible");
      cy.get("a").should("have.attr", "href", sneaker.resellLinks?.flightClub);
    });
    cy.contains("a", "StockX").should("not.exist");
    cy.contains('[data-cy="sneaker-price"]', "$0").should("not.exist");
  });

  it("opens all four sellers' detailed prices and compares the selected size", () => {
    cy.visit("/popular");
    cy.contains("a", "Compare sizes").click();
    cy.location("pathname").should("eq", "/sneaker/HQ7978-001");
    cy.get('[data-cy="seller-offer"]').should("have.length", 4);
    cy.contains("a", "StockX").should("have.attr", "href", detailedSneaker.resellLinks?.stockX);
    cy.contains("A sneaker for comparing sellers.").should("be.visible");
    cy.get("select").select("9");
    cy.contains('[data-cy="seller-offer"]', "StockX").should("contain", "$130");
    cy.contains('[data-cy="seller-offer"]', "GOAT").should("contain", "$140");
    cy.contains('[data-cy="seller-offer"]', "Flight Club").should("contain", "$155");
    cy.contains('[data-cy="seller-offer"]', "Stadium Goods").should("contain", "Price unavailable for this size");
    cy.get("select").select("");
    cy.contains('[data-cy="seller-offer"]', "StockX").should("contain", "From $120");
  });

  it("shows size prices while Flight Club is pending and keeps its link when the lookup fails", () => {
    cy.intercept("GET", "**/id/*/prices/flightClub", {
      delay: 2500,
      body: sellerResponse({
        ...sneaker,
        lowestResellPrice: {},
        providerErrors: [{ provider: "flightClub", operation: "prices", message: "HTTP 403" }],
      }, "flightClub"),
    }).as("slowFlightClub");
    cy.visit("/sneaker/HQ7978-001");
    cy.contains('[role="status"]', "Loading seller prices").should("be.visible");
    cy.get('tr[data-size="8"] td[data-seller="goat"]').should("have.text", "$135");
    cy.get("select").select("9");
    cy.wait("@slowFlightClub");
    cy.get("select").should("have.value", "9");
    cy.contains('[role="status"]', "Flight Club").should("be.visible");
    cy.contains('[data-cy="seller-offer"]', "Flight Club").within(() => {
      cy.contains("Price unavailable for this size").should("be.visible");
      cy.get("a").should("have.attr", "href", sneaker.resellLinks?.flightClub);
    });
  });

  it("shows a retry action for API errors", () => {
    cy.intercept(popularRoute, { statusCode: 502, body: { error: "Provider unavailable" } });
    cy.visit("/popular");
    cy.contains('[role="alert"]', "Unable to load popular sneakers.").should("be.visible");
    cy.intercept(popularRoute, { body: [sneaker] });
    cy.contains("button", "Try again").click();
    cy.contains("h3", sneaker.shoeName).should("be.visible");
  });

  it("shows a product-not-found page for missing detailed prices", () => {
    cy.intercept("GET", sellerPricesRoute, { statusCode: 404, body: { error: "Product Not Found" } });
    cy.visit("/sneaker/missing");
    cy.contains('[role="alert"]', "Product Not Found").should("be.visible");
  });

  it("shows every size and seller together in a table that fits mobile", () => {
    cy.viewport(390, 844);
    cy.visit("/sneaker/HQ7978-001");
    cy.get('[data-cy="size-price-table"] thead').within(() => {
      for (const name of ["Size", "GOAT", "StockX", "Flight Club", "Stadium Goods"]) {
        cy.contains("th", name).should("exist");
      }
    });
    cy.get('[data-cy="size-price-table"] tbody tr').should("have.length", 2);
    cy.get('tr[data-size="8"]').within(() => {
      cy.get('td[data-seller="goat"]').should("have.text", "$135");
      cy.get('td[data-seller="stockX"]').should("have.text", "$120").and("have.class", "size-price-table--lowest");
    });
    cy.get('tr[data-size="9"]').within(() => {
      cy.get('td[data-seller="goat"]').should("have.text", "$140");
      cy.get('td[data-seller="flightClub"]').should("have.text", "$155");
      cy.get('td[data-seller="stadiumGoods"] [aria-label="Price unavailable"]').should("have.text", "—");
      cy.get('td[data-seller="stockX"]').should("have.text", "$130");
    });
    cy.contains("button", "9").click();
    cy.get("select").should("have.value", "9");
    cy.contains('[data-cy="seller-offer"]', "StockX").should("contain", "$130");
    cy.get('[data-cy="size-price-table"] tbody tr').should("have.length", 2);
    cy.get('[aria-label="Size and seller prices"]').scrollTo("right");
    cy.get('tr[data-size="8"] button').should("be.visible");
    cy.get("select").select("8");
    cy.get('tr[data-size="8"] button').should("have.attr", "aria-pressed", "true");
    cy.document().then((document) => {
      expect(document.documentElement.scrollWidth).to.be.at.most(390);
    });
  });

  it("handles a table with one size or no available size prices", () => {
    stubSellerPrices({ ...sneaker, resellPrices: { goat: { "8": 135 } } });
    cy.visit("/sneaker/HQ7978-001");
    cy.get('[data-cy="size-price-table"] tbody tr').should("have.length", 1);
    cy.get('tr[data-size="8"] td[data-seller="goat"]').should("have.text", "$135");
    stubSellerPrices(sneaker);
    cy.reload();
    cy.contains("Size prices aren’t available for this sneaker yet.").should("be.visible");
    cy.get('[data-cy="size-price-table"] table').should("not.exist");
  });
});
