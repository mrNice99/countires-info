import { Link } from "react-router-dom";
import { useContext } from "react";
import { ThemeContext } from "../context/AppContext";
import Icon from "./Icon";

const NavBar = () => {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <header className="site-header wrap">
      <Link to="/" className="brand">
        Where in the world?
      </Link>
      <button
        className="theme-btn"
        onClick={toggleTheme}
        aria-label={`Switch to ${nextTheme} mode`}
      >
        <Icon name={theme === "dark" ? "sun" : "moon"} />
      </button>
    </header>
  );
};

export default NavBar;
