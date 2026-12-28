// components
import Home from "./pages/Home";
import NavBar from "./components/NavBar";
import Country from "./pages/Country";
import NotFound from "./pages/NotFound";
import AppProvider from "./context/AppProvider";

// styles
import "@fontsource-variable/schibsted-grotesk";
import "./styles/index.css";

// other
import { useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity } },
});

// New pages start at the top; going back keeps the old scroll position.
const ScrollToTop = () => {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === "PUSH") window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return null;
};

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <Router>
          <ScrollToTop />
          <NavBar />
          <main>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/country/:code" element={<Country />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
        </Router>
      </AppProvider>
    </QueryClientProvider>
  );
}

export default App;
