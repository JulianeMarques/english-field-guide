/* The climb. The mist lifts and the hiker walks one stop per right answer; the
   fifth brings the eruption. The trail and the hiker share one distance, so the
   line grows under the hiker's feet. */

import { useEffect, useRef } from 'react';

const TRAIL =
    'M104 240C150 237 212 237 250 225 284 213 276 198 246 194 212 189 177 196 151 184 125 171 142 156 170 153 198 150 222 154 238 142 252 129 236 119 214 118 196 117 180 118 172 108 165 97 182 91 198 92 212 93 222 92 227 84';

/* Per stop: the share of the trail walked, and how far down the mist sits. The
   mist stays a little above the hiker's head and is gone at the top. */
const SHARES = [0, 0.27, 0.48, 0.68, 0.85, 1];
const MIST = [132, 112, 82, 43, 8, -400];

export function Volcano({ stop }: { stop: number }) {
    const trail = useRef<SVGPathElement>(null);
    const hiker = useRef<SVGGElement>(null);
    const walked = useRef<number | null>(null);

    useEffect(() => {
        const path = trail.current!;
        const length = path.getTotalLength();
        const target = length * (SHARES[stop] ?? 1);

        const place = (distance: number) => {
            walked.current = distance;
            const here = path.getPointAtLength(distance);
            const ahead = path.getPointAtLength(Math.min(length, distance + 2));
            const behind = path.getPointAtLength(Math.max(0, distance - 2));
            path.style.strokeDasharray = `${length} ${length}`;
            path.style.strokeDashoffset = String(length - distance);
            hiker.current!.setAttribute('transform', `translate(${here.x} ${here.y - 10}) scale(${ahead.x < behind.x ? -1 : 1} 1)`);
        };

        const from = walked.current;
        if (from === null || from === target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            place(target);
            return;
        }

        const start = performance.now();
        const time = Math.min(2600, 700 + Math.abs(target - from) * 14);
        let frame = requestAnimationFrame(function step(now) {
            const t = Math.min(1, Math.max(0, (now - start) / time));
            place(from + (target - from) * t * t * (3 - 2 * t));
            if (t < 1) frame = requestAnimationFrame(step);
        });
        return () => cancelAnimationFrame(frame);
    }, [stop]);

    return (
        <svg className="volcano" viewBox="0 -50 400 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
            <defs>
                <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" />
                    <stop offset="1" stopOpacity="0" />
                </linearGradient>
            </defs>
            <g className="fire">
                <path
                    fill="#8E3034"
                    transform="translate(201 66) scale(.82) translate(-201 -66)"
                    d="M180 66C170 36 128 34 132 0 104-22 128-62 162-50 176-84 226-84 238-52 274-60 294-20 266 0 270 34 230 36 220 66Z"
                />
                <path className="jet" stroke="#FFB25C" d="M197 64C190 14 172-12 146 26" />
                <path className="jet" stroke="#FFE0A0" d="M200 64C199 0 206-26 200-34" />
                <path className="jet" stroke="#FF7F45" d="M203 64C210 12 230-10 250 24" />
                <path className="jet" stroke="#FFE0A0" d="M198 64C194 26 180 10 166 40" />
                <path className="jet" stroke="#FFB25C" d="M202 64C206 22 220 12 232 38" />
            </g>
            <path className="rock" d="M-3000 400V244H-70C60 238 130 154 172 64Q200 70 228 64C270 154 340 238 470 244H3400V400Z" />
            <path
                className="fire"
                fill="#FF7F45"
                d="M174 64Q200 71 226 64C214 76 206 72 200 82 192 98 188 84 180 104 170 130 158 128 150 156 152 128 162 98 174 64Z"
            />
            <path className="trail" ref={trail} d={TRAIL} />
            <g className="mist" style={{ transform: `translateY(${MIST[stop] ?? -400}px)` }}>
                <rect x="-3000" y="-900" width="6400" height="901" />
                <rect x="-3000" y="0" width="6400" height="74" style={{ fill: 'url(#fade)' }} />
            </g>
            <g className="hiker" ref={hiker}>
                <path d="M-2-14 4-13 4-5 1 0 6 9M1 0-4 9M4-10 10-5" />
                <path d="M12-8V9" strokeWidth="1.8" />
                <circle cx="3" cy="-20" r="3.8" />
                <path className="pack" d="M-3-14-8-12-7-4-1-4Z" />
            </g>
        </svg>
    );
}
