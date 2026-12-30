import Hero from "@/components/Hero";
import Tour from "@/components/Tour";
import Challenge from "@/components/Challenge";
import Install from "@/components/Install";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";
import FilmPanel, { FilmProvider } from "@/components/FilmExperience";
import { HomeMotion, Perspective, StudyJourney, StudyPrinciples, Workspace } from "@/components/Narrative";
import "./home.css";
import "./film.css";
import "./sections.css";
import "./narrative.css";

export default function Home() {
  return <FilmProvider>
    <HomeMotion/>
    <main id="main">
      <Hero/>
      <Perspective/>
      <FilmPanel/>
      <Tour/>
      <StudyJourney/>
      <Workspace/>
      <Challenge/>
      <StudyPrinciples/>
      <Install/>
      <Faq/>
    </main>
    <Footer/>
  </FilmProvider>;
}
