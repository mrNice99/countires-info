import axios from "axios";

export const fetchData = async (countryCode = "") => {
  // The /all endpoint now requires a `fields` list (max 10 fields),
  // otherwise the API responds with 400.
  const endPoint =
    countryCode === ""
      ? "all?fields=name,cca2,cca3,flags,population,region,capital"
      : `alpha/${countryCode}`;
  const apiUrl = `https://restcountries.com/v3.1/${endPoint}`;
  try {
    const response = await axios.get(apiUrl);
    return response.data;
  } catch (error) {
    console.log(error);
  }
};
