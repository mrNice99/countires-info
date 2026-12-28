import { useLayoutEffect, useState } from "react";
import { ThemeContext } from "./AppContext";

const getInitialTheme = () =>
  localStorage.getItem("theme") ||
  (window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light");

const AppProvider = ({ children }) => {
  const [theme, setTheme] = useState(getInitialTheme);

  // Before other effects, because the globe reads its colours from the theme.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export default AppProvider;
