import { Suspense, lazy, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchData } from "../helpers/fetchData";
import CountryCard from "../components/CountryCard";
import Icon from "../components/Icon";
import Loader from "../components/Loader";

const Globe = lazy(() => import("../components/Globe"));

const regions = [
  "Africa",
  "Americas",
  "Asia",
  "Europe",
  "Oceania",
  "Antarctic",
];

const sorters = {
  name: (a, b) => a.name.common.localeCompare(b.name.common, "en"),
  most: (a, b) => (b.population ?? -1) - (a.population ?? -1),
  least: (a, b) => (a.population ?? Infinity) - (b.population ?? Infinity),
};

// Lets "aland" find "Åland" and "reunion" find "Réunion".
const normalize = (text) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const Home = () => {
  // Filters live in the URL, so they survive going to a country and back.
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const region = params.get("region") ?? "";
  const sort = sorters[params.get("sort")] ? params.get("sort") : "name";

  const { isLoading, isError, data } = useQuery({
    queryKey: ["allCountries"],
    queryFn: () => fetchData(),
  });

  useEffect(() => {
    document.title = "Where in the world?";
  }, []);

  const setParam = (key, value) =>
    setParams(
      (prev) => {
        if (value) prev.set(key, value);
        else prev.delete(key);
        return prev;
      },
      { replace: true },
    );

  const word = normalize(search.trim());
  const countries = useMemo(
    () =>
      data
        ?.filter(
          (country) =>
            (!region || country.region === region) &&
            [
              country.name.common,
              country.name.official,
              ...country.capital,
            ].some((text) => normalize(text).includes(word)),
        )
        .sort(sorters[sort]),
    [data, region, word, sort],
  );
  const visibleIds = useMemo(
    () => new Set(countries?.map(({ cca2 }) => cca2)),
    [countries],
  );

  // One result, or a name typed in full ("France" also finds other places).
  const match =
    countries?.length === 1
      ? countries[0]
      : word && countries?.find((c) => normalize(c.name.common) === word);
  const soleMatch = match ? match.cca2 : "";

  return (
    <div className="wrap">
      <section className="finder">
        <div className="finder-text">
          <h1>Find a country</h1>
          <label className="search">
            <Icon name="search" />
            <input
              type="search"
              placeholder="Country or capital"
              aria-label="Search by country or capital"
              value={search}
              onChange={(e) => setParam("q", e.target.value)}
            />
          </label>
          <div className="controls">
            <div className="regions" role="group" aria-label="Filter by region">
              <button aria-pressed={!region} onClick={() => setParam("region")}>
                All
              </button>
              {regions.map((name) => (
                <button
                  key={name}
                  data-region={name}
                  aria-pressed={region === name}
                  onClick={() => setParam("region", name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="globe-slot">
          {data && (
            <Suspense fallback={null}>
              <Globe
                countries={data}
                visibleIds={visibleIds}
                region={region}
                soleMatch={soleMatch}
              />
            </Suspense>
          )}
        </div>
      </section>

      {isLoading && <Loader />}
      {isError && (
        <div className="message">
          <h2>The country list did not load</h2>
          <p>Check your connection, then reload the page.</p>
          <button onClick={() => window.location.reload()}>Reload</button>
        </div>
      )}
      {countries?.length === 0 && (
        <div className="message">
          <h2>No matches</h2>
          <p>Try a different spelling, or search all regions.</p>
          <button onClick={() => setParams({}, { replace: true })}>
            Clear search and filters
          </button>
        </div>
      )}
      {countries?.length > 0 && (
        <>
          <div className="list-head">
            <p className="count" role="status">
              {countries.length}{" "}
              {countries.length === 1
                ? "country or territory"
                : "countries and territories"}
            </p>
            <label className="sort">
              Sort by
              <select
                value={sort}
                onChange={(e) => setParam("sort", e.target.value)}
              >
                <option value="name">Name</option>
                <option value="most">Most people</option>
                <option value="least">Fewest people</option>
              </select>
            </label>
          </div>
          <ul className="grid">
            {countries.map((country) => (
              <li key={country.cca2}>
                <CountryCard country={country} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default Home;
