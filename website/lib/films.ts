// Lightweight programme for the home page. Keep the chess engine in the playground.
export const filmOrder = ["queen", "fourth", "square", "passing", "castle", "duet"] as const;
export type FilmId = typeof filmOrder[number];
type Copy = [string, string];
export type Chapter = { at: number; label: Copy; action?: { route: string; label: Copy } };
export type Film = {
  title: Copy;
  summary: Copy;
  seconds: number;
  lesson: number;
  // Pause after the question is readable and before the first answer frame.
  decision: number;
  reveal: number;
  chapters: Chapter[];
};

export const films: Record<FilmId, Film> = {
  queen: {
    title: ["The price of a queen", "এক মন্ত্রীর দাম"],
    summary: ["Black has taken your queen. You have two moves to finish the game.", "কালো আপনার মন্ত্রী নিয়েছে। দুই চালে মাত করতে পারবেন?"],
    seconds: 84, lesson: 3, decision: 26.6, reveal: 28,
    chapters: [
      { at: 0, label: ["The trap", "ফাঁদ"] },
      { at: 15.7, label: ["The offer", "মন্ত্রী ত্যাগ"] },
      { at: 25.25, label: ["Your move", "আপনার চাল"] },
      { at: 39.6, label: ["Review", "বিশ্লেষণ"], action: { route: "analysis", label: ["Review a game", "খেলা বিশ্লেষণ করুন"] } },
      { at: 45.35, label: ["Replay a mistake", "ভুল থেকে শিখুন"], action: { route: "training&n=2", label: ["Practise mistakes", "ভুল চালের অনুশীলন"] } },
      { at: 49.9, label: ["Puzzles", "ধাঁধা"], action: { route: "puzzles", label: ["Try a puzzle", "ধাঁধা খেলুন"] } },
      { at: 52.7, label: ["Variants", "ভিন্ন নিয়ম"], action: { route: "variants", label: ["Explore variants", "ভিন্ন নিয়মে খেলুন"] } },
      { at: 55.45, label: ["Notebooks", "খাতা"], action: { route: "studies", label: ["Open notebooks", "খাতা খুলুন"] } },
      { at: 58.3, label: ["Tournaments", "টুর্নামেন্ট"], action: { route: "tournaments", label: ["Set up an event", "টুর্নামেন্ট সাজান"] } },
      { at: 61.4, label: ["Online play", "অনলাইন খেলা"], action: { route: "online", label: ["Online play", "অনলাইন খেলা"] } },
      { at: 65.4, label: ["ChessMind", "চেসমাইন্ড"], action: { route: "coach&n=3&board=studio", label: ["Study this position", "এই অবস্থান শিখুন"] } },
      { at: 75.4, label: ["The study", "অনুশীলন"] }
    ]
  },
  fourth: {
    title: ["The fourth choice", "চতুর্থ পছন্দ"],
    summary: ["A pawn reaches the last rank. Three promotions draw. Which one wins?", "বোড়ে পৌঁছেছে শেষ সারিতে। তিনটি পছন্দে ড্র। কোনটিতে জয়?"],
    seconds: 28, lesson: 4, decision: 4.7, reveal: 5.98,
    chapters: [
      { at: 0, label: ["The pawn", "বোড়ে"] },
      { at: 3.6, label: ["Four choices", "চারটি পছন্দ"] },
      { at: 16.55, label: ["The last try", "শেষ চেষ্টা"] },
      { at: 21.45, label: ["The check", "চেক"] }
    ]
  },
  square: {
    title: ["A queen for a square", "একটি ঘরের জন্য মন্ত্রী"],
    summary: ["One forced reply. Can you seal the king’s last escape?", "একমাত্র বৈধ জবাব। রাজার পালানোর শেষ পথটি কীভাবে বন্ধ করবেন?"],
    seconds: 22, lesson: 5, decision: 1.6, reveal: 3,
    chapters: [
      { at: 0, label: ["The position", "অবস্থান"] },
      { at: 3, label: ["The sacrifice", "আত্মত্যাগ"] },
      { at: 14, label: ["The perspective", "নতুন দৃষ্টিভঙ্গি"] }
    ]
  },
  passing: {
    title: ["The vanishing pawn", "অদৃশ্য বোড়ে"],
    summary: ["Black just played d7–d5. Two pawns block your rook. Can you clear both squares in one move?", "কালো এইমাত্র d7 থেকে d5 খেলেছে। দুই বোড়ে আপনার নৌকার পথ আটকে রেখেছে। এক চালেই কি দুটো ঘর খালি করতে পারবেন?"],
    seconds: 46, lesson: 6, decision: 13.4, reveal: 15.4,
    chapters: [
      { at: 0, label: ["The fifth rank", "পঞ্চম সারি"] },
      { at: 7.8, label: ["Two squares", "দুই ঘর"] },
      { at: 11.4, label: ["Your move", "আপনার চাল"] },
      { at: 15.4, label: ["In passing", "পেরিয়ে যাওয়ার পথে"] },
      { at: 26.8, label: ["The rook", "নৌকা"] },
      { at: 32.6, label: ["No escape", "পথ বন্ধ"], action: { route: "coach&n=6&board=studio", label: ["Ask ChessMind", "চেসমাইন্ডকে জিজ্ঞেস করুন"] } },
      { at: 41.2, label: ["Play the study", "নিজে খেলুন"] }
    ]
  },
  castle: {
    title: ["The last exit", "শেষ পথ"],
    summary: ["Your rook can check on f1 in two ways. Only one closes the king’s last exit. Which one?", "দুইভাবে নৌকাকে f1-এ এনে চেক দিতে পারেন। কোন চালে রাজার শেষ পথটাও বন্ধ হবে?"],
    seconds: 50, lesson: 7, decision: 20.8, reveal: 23,
    chapters: [
      { at: 0, label: ["The last exit", "শেষ পথ"] },
      { at: 8.4, label: ["The first check", "প্রথম চেক"] },
      { at: 12.3, label: ["An escape", "পালানোর পথ"] },
      { at: 18.7, label: ["Your move", "আপনার চাল"] },
      { at: 23, label: ["Two pieces", "দুই ঘুঁটি"] },
      { at: 27.2, label: ["Closing the net", "মাতের ফাঁদ"] },
      { at: 35.8, label: ["The rule", "নিয়ম"] },
      { at: 39.9, label: ["Compare", "তুলনা"], action: { route: "coach&n=7&board=studio", label: ["Ask ChessMind", "চেসমাইন্ডকে জিজ্ঞেস করুন"] } },
      { at: 45.8, label: ["Play the study", "নিজে খেলুন"] }
    ]
  },
  duet: {
    title: ["Counterpoint", "দুই সুরে মাত"],
    summary: ["Black can force mate in two. Can you do it in one?", "কালো দুই চালে মাত দিতে পারে। আপনি কি এক চালেই পারবেন?"],
    seconds: 56, lesson: 8, decision: 26.2, reveal: 29,
    chapters: [
      { at: 0, label: ["The strings", "দুটি তার"] },
      { at: 7.2, label: ["The first rank", "প্রথম সারি"] },
      { at: 11.4, label: ["One check", "একটি চেক"] },
      { at: 15.3, label: ["A block", "বাধা"] },
      { at: 18.9, label: ["Mate in two", "দুই চালে মাত"] },
      { at: 24, label: ["Your move", "আপনার চাল"] },
      { at: 29, label: ["The leap", "লাফ"] },
      { at: 33.3, label: ["Two checks", "জোড়া চেক"] },
      { at: 42.2, label: ["The defence", "রক্ষার চেষ্টা"], action: {route: "coach&n=8&board=studio", label: ["Ask ChessMind", "চেসমাইন্ডকে জিজ্ঞেস করুন"]} },
      { at: 51.8, label: ["Play the study", "নিজে খেলুন"] }
    ]
  }
};

export function filmFiles(id: FilmId, portrait: boolean) {
  const cut = portrait ? "-portrait" : "";
  const original = id === "square";
  return {
    still: "/studio/" + id + "-still.webp",
    movie: "/studio/" + (original ? "rookaxis" : id) + cut + ".mp4",
    poster: "/studio/" + (original ? "film" + (portrait ? "-portrait" : "-landscape") : id + cut) + ".webp",
    captions: "/studio/" + (original ? "film" : id)
  };
}

/** Continue in programme order, skipping previously solved positions. */
export function nextUnsolved(current: FilmId, solved: readonly FilmId[]) {
  const start = filmOrder.indexOf(current) + 1;
  return [...filmOrder.slice(start), ...filmOrder.slice(0, start - 1)].find(id => !solved.includes(id));
}

export function filmClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return [Math.floor(whole / 60), whole % 60].map(value => String(value).padStart(2, "0")).join(":");
}

export function chapterAt(film: Film, time: number): Chapter {
  return film.chapters.reduce((active, chapter) => time >= chapter.at ? chapter : active, film.chapters[0]);
}

export function linkedFilm(query: string): FilmId {
  const value = new URLSearchParams(query).get("film");
  return filmOrder.find(id => value === id) ?? filmOrder[0];
}

export const filmStudy = (id: FilmId) => "?mode=training&n=" + films[id].lesson + "&board=studio";
export const filmLink = (id: FilmId) => "/?film=" + id + "#film";
