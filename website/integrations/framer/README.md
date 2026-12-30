# Embed Rookaxis in Framer

This component displays the independently hosted website in a responsive iframe. It preserves the Three.js scenes, film, local engine and chess tools. The application remains in this repository; its internal layout is not editable as Framer layers.

1. Build and host the website using the main README. Obtain its public HTTPS URL, including any base directory. A localhost URL is only useful for local preview; it will not work for public visitors.
2. In Framer, open **Assets → Code → Create Code File**. Replace the new file with the contents of `Rookaxis.tsx`.
3. Place the Rookaxis component on a page. Set **Source** to the hosted URL. Choose **Home**, **Play** or **Analysis** using **View**.
4. Set its width to Fill and its height to at least 900 px for the full desktop playground. Set an appropriate height at each mobile breakpoint; the embedded page scrolls within the frame. Home is a long page, so use a full-viewport frame or link directly to the hosted homepage when that suits the layout better.
5. Preview the page and test downloads, sound after a click, keyboard focus and the online endpoint before publishing.

The source host must permit framing by your Framer domain. If it sends a `Content-Security-Policy: frame-ancestors` header, include your Framer/custom domain; an `X-Frame-Options: DENY` or incompatible `SAMEORIGIN` policy blocks cross-origin embedding. The component does not change server headers. Browser privacy settings can restrict storage inside embedded pages; direct links to the hosted playground remain the most reliable option for saved games and invite URLs.

The component accepts HTTPS URLs and local HTTP preview addresses. It exposes Source, View and Radius controls. It is excluded from the Next.js TypeScript project because Framer supplies the `framer` runtime in its own editor. The component has been syntax checked locally; it has not been installed or published in a connected Framer project.

Framer's current documentation describes [Code Components](https://www.framer.com/developers/components-introduction) and [Property Controls](https://www.framer.com/developers/property-controls). The main application does not need a `framer` package dependency.
