import { Link } from "react-router-dom";

const CountryCard = ({ country }) => (
  <Link
    to={`/country/${country.cca2}`}
    className="card"
    data-region={country.region}
  >
    <img className="flag" src={country.flags.svg} alt="" loading="lazy" />
    <h2>{country.name.common}</h2>
    {country.capital?.[0] && <p>{country.capital[0]}</p>}
    <p>
      {country.population
        ? `${country.population.toLocaleString("en-US")} people`
        : "No population data"}
    </p>
  </Link>
);

export default CountryCard;
