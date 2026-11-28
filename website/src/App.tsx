import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { ScanAtmosphere } from "./components/ScanAtmosphere";
import { Stats } from "./components/Stats";

export default function App() {
  return (
    <div className="app-shell">
      <div className="hero-surface">
        <ScanAtmosphere />
        <div className="app-content">
          <Header />
          <main>
            <Hero />
          </main>
        </div>
      </div>
      <div className="app-content">
        <Stats />
      </div>
    </div>
  );
}
