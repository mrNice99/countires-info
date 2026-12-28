import axios from "axios";

// Country data ships with the site (public/data/countries.json), because the
// free restcountries.com v3.1 API was shut down.
export const fetchData = async () => {
  const { data } = await axios.get("/data/countries.json");
  return data;
};
