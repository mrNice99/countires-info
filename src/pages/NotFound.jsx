import { Link } from "react-router-dom";

const NotFound = () => (
  <div className="message wrap">
    <h1>Page not found</h1>
    <p>The address may be mistyped.</p>
    <Link to="/">See all countries</Link>
  </div>
);

export default NotFound;
