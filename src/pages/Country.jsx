import { useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchData } from "../helpers/fetchData";
import Icon from "../components/Icon";
import Loader from "../components/Loader";

const Country = () => {
  const navigate = useNavigate();
  const { code } = useParams();

  const { isLoading, isError, data } = useQuery({
    queryKey: ["allCountries"],
    queryFn: () => fetchData(),
  });

  const country = data?.find(({ cca2, cca3 }) =>
    [cca2, cca3].includes(code.toUpperCase())
  );
  const name = country?.name.common;

  useEffect(() => {
    if (name) document.title = `${name} | Where in the world?`;
  }, [name]);

  if (isLoading) return <Loader />;
  if (isError || !country) {
    return (
      <div className="message wrap">
        <h1>{isError ? "This country did not load" : "Country not found"}</h1>
        <p>
          {isError
            ? "Check your connection, then reload the page."
            : `There is no country with the code "${code}".`}
        </p>
        <Link to="/">See all countries</Link>
      </div>
    );
  }

  const nativeName = Object.values(country.name.nativeName ?? {})[0]?.common;
  const languages = Object.values(country.languages ?? {});
  const currencies = Object.values(country.currencies ?? {});
  const neighbours = data
    .filter(({ cca3 }) => country.borders.includes(cca3))
    .sort((a, b) => a.name.common.localeCompare(b.name.common, "en"));

  const facts = [
    ["Capital", country.capital.join(", ")],
    ["Population", country.population?.toLocaleString("en-US")],
    ["Region", country.subregion || country.region],
    [languages.length > 1 ? "Languages" : "Language", languages.join(", ")],
    [
      currencies.length > 1 ? "Currencies" : "Currency",
      currencies.map((currency) => currency.name).join(", "),
    ],
    ["Web domain", country.tld?.[0]],
  ].filter(([, value]) => value);

  // On a page opened directly there is nothing to go back to.
  const goBack = () =>
    window.history.state?.idx > 0 ? navigate(-1) : navigate("/");

  return (
    <div className="wrap">
      <button className="back" onClick={goBack}>
        <Icon name="back" />
        Back
      </button>
      <article className="sheet" data-region={country.region}>
        <img className="flag" src={country.flags.svg} alt={country.flags.alt} />
        <div>
          <h1>{name}</h1>
          {nativeName && nativeName !== name && (
            <p className="native">{nativeName}</p>
          )}
          <dl className="facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </article>
      <section className="neighbours">
        {neighbours.length > 0 ? (
          <>
            <h2>Neighbours</h2>
            <ul>
              {neighbours.map((neighbour) => (
                <li key={neighbour.cca3}>
                  <Link
                    to={`/country/${neighbour.cca2}`}
                    data-region={neighbour.region}
                  >
                    <img className="flag" src={neighbour.flags.svg} alt="" />
                    {neighbour.name.common}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>{name} has no land borders.</p>
        )}
      </section>
    </div>
  );
};

export default Country;
