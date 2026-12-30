import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

type Props = {
    source: string
    view: "home" | "play" | "analysis"
    radius: number
    style?: React.CSSProperties
}

/**
 * Paste into Framer's Code editor. Source is the independently hosted app URL.
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 1200
 * @framerIntrinsicHeight 900
 */
export default function Rookaxis({ source = "", view = "home", radius = 0, style }: Props) {
    let target = ""
    try {
        const root = new URL(source.trim())
        const local = ["localhost", "127.0.0.1", "[::1]"].includes(root.hostname)
        if (root.protocol !== "https:" && !(local && root.protocol === "http:")) {
            throw new Error("Use an HTTPS website URL")
        }
        if (root.username || root.password) throw new Error("Use a public URL")
        root.search = ""
        root.hash = ""
        root.pathname = root.pathname.replace(/\/*$/, "/")
        target = view === "home" ? root.href : new URL("play/" + (view === "analysis" ? "?mode=analysis" : ""), root).href
    } catch {}

    const frame: React.CSSProperties = {
        width: "100%", height: "100%", minHeight: 320, background: "#0b0c0b",
        borderRadius: radius, overflow: "hidden", ...style,
    }

    if (!target) return <div style={{ ...frame, display: "grid", placeItems: "center", padding: 32, boxSizing: "border-box" }}>
        <p style={{ maxWidth: 320, margin: 0, color: "#d4d8c9", font: "16px/1.6 system-ui" }}>
            Set Source to your hosted Rookaxis website URL. Choose Home, Play or Analysis in the component properties.
        </p>
    </div>

    return <div style={frame}>
        <iframe
            key={target}
            src={target}
            title={view === "home" ? "Rookaxis extension and chess studio" : "Rookaxis chess playground"}
            style={{ width: "100%", height: "100%", border: 0, display: "block" }}
            loading="lazy"
            allow="autoplay; fullscreen; clipboard-write"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
        />
    </div>
}

addPropertyControls(Rookaxis, {
    source: { type: ControlType.String, title: "Source", defaultValue: "", placeholder: "https://your-domain.com/" },
    view: { type: ControlType.Enum, title: "View", options: ["home", "play", "analysis"], optionTitles: ["Home", "Play", "Analysis"], defaultValue: "home" },
    radius: { type: ControlType.Number, title: "Radius", defaultValue: 0, min: 0, max: 64, unit: "px" },
})
