import axios from "axios";

// Country data ships with the site (public/data/countries.json), because the
// free restcountries.com v3.1 API was shut down.
export const fetchData = async (countryCode = "") => {
  const { data } = await axios.get("/data/countries.json");
  if (countryCode === "") return data;

  const code = countryCode.toUpperCase();
  return data.filter(({ cca2, cca3 }) => cca2 === code || cca3 === code);
};
