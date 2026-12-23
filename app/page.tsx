import Hero from "./components/Hero";
import About from "./components/About";
import Tracks from "./components/Tracks";
import Prizes from "./components/Prizes";
import Timeline from "./components/Timeline";
import Speakers from "./components/Speakers";
import Footer from "./components/Footer";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <main className="relative flex min-h-screen flex-col overflow-x-clip">
      <Hero />
      <div className="relative z-10 w-full bg-bg">
        <About />
        <Tracks />
        <Prizes />
        <Timeline />
        <Speakers />
        <Footer />
      </div>
    </main>
  );
}
