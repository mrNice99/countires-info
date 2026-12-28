import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useContext } from "react";
import { ThemeContext } from "../context/AppContext";
import { fetchData } from "../helpers/fetchData";
import Loader from "../components/Loader";

import "../styles/country.scss";

const Country = () => {
  const navigate = useNavigate();
  const { code } = useParams();
  const { theme } = useContext(ThemeContext);

  const { isLoading, isError, data } = useQuery({
    queryKey: ["country", code],
    queryFn: () => fetchData(code),
  });
  const { data: allCountries } = useQuery({
    queryKey: ["allCountries"],
    queryFn: () => fetchData(),
  });

  const country = data?.[0];
  const nativeName = Object.values(country?.name.nativeName ?? {})[0]?.common;
  const currency = Object.values(country?.currencies ?? {})[0]?.name;
  const language = Object.values(country?.languages ?? {}).join(", ");
  const borderCountries = country?.borders?.map((cca3) => (
    <Link key={cca3} to={`/country/${cca3}`}>
      {allCountries?.find((c) => c.cca3 === cca3)?.name.common ?? cca3}
    </Link>
  ));

  return (
    <div className={"country-page " + theme}>
      {isLoading && <Loader />}
      {isError && <p>Could not load country data. Please try again later.</p>}
      {data && !country && <p>Country not found.</p>}
      {country && (
        <div className={"country-wrapper " + theme}>
          <button className={"back-btn " + theme} onClick={() => navigate(-1)}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              fill="currentColor"
              className="bi bi-arrow-left"
              viewBox="0 0 16 16"
            >
              <path
                fillRule="evenodd"
                d="M15 8a.5.5 0 0 0-.5-.5H2.707l3.147-3.146a.5.5 0 1 0-.708-.708l-4 4a.5.5 0 0 0 0 .708l4 4a.5.5 0 0 0 .708-.708L2.707 8.5H14.5A.5.5 0 0 0 15 8z"
              />
            </svg>
            Back
          </button>
          <div className="country-info-wrapper">
            <div className="image-container">
              <img src={country.flags.svg} alt={country.flags.alt} />
            </div>
            <div className="text-container">
              <h1>{country.name.common}</h1>
              <div className="small-text-container">
                <div className="left-text">
                  <p>
                    Native Name: <span>{nativeName || "N/A"}</span>
                  </p>
                  <p>
                    Population:{" "}
                    <span>
                      {country.population?.toLocaleString("en-US") || "N/A"}
                    </span>
                  </p>
                  <p>
                    Region: <span>{country.region || "N/A"}</span>
                  </p>
                  <p>
                    Sub Region: <span>{country.subregion || "N/A"}</span>
                  </p>
                  <p>
                    Capital: <span>{country.capital?.[0] || "N/A"}</span>
                  </p>
                </div>
                <div className="right-text">
                  <p>
                    Top Level Domain: <span>{country.tld?.[0] || "N/A"}</span>
                  </p>
                  <p>
                    Currencies: <span>{currency || "N/A"}</span>
                  </p>
                  <p>
                    Languages:{" "}
                    <span>{language || "N/A"}</span>
                  </p>
                  <div className="border-container">
                    <p>Border Countries:</p>
                    <div className={"border-countries " + theme}>
                      {borderCountries?.length ? borderCountries : "N/A"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Country;
