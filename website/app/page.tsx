import SmoothScroll from "@/components/SmoothScroll";
import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Marquee from "@/components/Marquee";
import BoardDemo from "@/components/BoardDemo";
import TacticalGauntlet from "@/components/TacticalGauntlet";
import DeskStory from "@/components/DeskStory";
import EngineLab from "@/components/EngineLab";
import Hardware from "@/components/Hardware";
import Modules from "@/components/Modules";
import Manifesto from "@/components/Manifesto";
import Install from "@/components/Install";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";

export default function Page() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="swiss-grid" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="grain" aria-hidden="true" />
      <SmoothScroll />
      <Nav />
      <main id="main">
        <Hero />
        <Marquee />
        <BoardDemo />
        <TacticalGauntlet />
        <DeskStory />
        <EngineLab />
        <Hardware />
        <Modules />
        <Manifesto />
        <Install />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
