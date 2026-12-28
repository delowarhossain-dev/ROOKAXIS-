import SmoothScroll from "@/components/SmoothScroll";
import Preloader from "@/components/Preloader";
import Cursor from "@/components/Cursor";
import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Marquee from "@/components/Marquee";
import DeskStory from "@/components/DeskStory";
import BoardDemo from "@/components/BoardDemo";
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
      <Preloader />
      <Cursor />
      <Nav />
      <main id="main">
        <Hero />
        <Marquee />
        <DeskStory />
        <BoardDemo />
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
