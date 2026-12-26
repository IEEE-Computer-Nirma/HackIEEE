import Hero from "./components/Hero";
import About from "./components/About";
import Tracks from "./components/Tracks";
import Prizes from "./components/Prizes";
import Timeline from "./components/Timeline";
import Speakers from "./components/Speakers";
import Faq from "./components/Faq";
import Footer from "./components/Footer";
import StructuredData from "./components/StructuredData";
import { isRegistrationOpen } from "./flags";
import { pageMetadata } from "./lib/seo";
import { eventStructuredData } from "./lib/structured-data";
import { getTimelinePhase } from "./lib/timeline-config";

export const revalidate = 60;

export const metadata = pageMetadata({
  title: "HackIEEE 2027 | 48-Hour Online Hackathon at Nirma University",
  description:
    "Free 48-hour online hackathon by IEEE Computer Society, Nirma University, January 2–4, 2027. Teams of up to 4, three software themes and an ML challenge.",
  path: "/",
});

export default async function Home() {
  const registrationOpen = await isRegistrationOpen();

  return (
    <main className="relative flex min-h-screen flex-col overflow-x-clip">
      <StructuredData data={eventStructuredData(registrationOpen)} />
      <Hero />
      <div className="relative z-10 w-full bg-bg">
        <About />
        <Tracks initialPhase={getTimelinePhase()} />
        <Prizes />
        <Timeline />
        <Speakers />
        <Faq />
        <Footer />
      </div>
    </main>
  );
}
