// Home page project list — scroll-linked.
//
// The list is pinned to the viewport and the page scroll drives it directly:
// every PITCH pixels of scroll moves the next project to the centre. Each
// card's size and the visibility of its details are worked out from its
// distance to the centre on every frame, so the grow/shrink tracks the scroll
// exactly instead of playing as a timed animation.
//
// The list loops: the scroll track is several "laps" long and we silently jump
// back to the middle lap when you get near either end.
//
// From 768px up. Below that (phones) the list is plain and scrolls normally
// (home.css), and this switches itself off.

(function () {
    const list = document.querySelector('.project-list');
    if (!list) return;

    const items = Array.from(list.children);
    const N = items.length;
    if (!N) return;

    const PITCH = 340;          // px of scroll per project (higher = less sensitive)
    const EASE = 0.14;          // how quickly the list catches up with the scroll each frame (lower = more resistance)
    const GAP = 32;             // px between cards
    const W_MAX_DESIGN = 528;   // card width at the centre, at 1440 wide
    const W_RATIO = 354 / 528;  // card width at rest, as a share of the centre width
    const RIGHT_MARGIN = 32;
    let W_MIN = 354;            // card widths at rest and at the centre;
    let W_MAX = 528;            // fit() sets them for the screen width
    const ASPECT = 2926 / 1732;
    const UNFOLD_START = 0.3;   // how grown a card is (0-1) when its details start to unfold
    const UNFOLD_DISTANCE = 48; // px the details slide out from behind the image
    const LAPS = 7;             // laps of the loop in the scroll track
    const LAP = PITCH * N;

    const medias = items.map((el) => el.querySelector('.project__media'));
    const details = items.map((el) => el.querySelector('.project__details'));

    const wide = window.matchMedia('(min-width: 768px)');
    let enabled = false;

    const track = document.createElement('div');
    track.className = 'scroll-track';
    track.setAttribute('aria-hidden', 'true');
    // Snap points, one per project, so scrolling settles with a card centred.
    for (let i = 0; i < N * LAPS; i++) {
        const stop = document.createElement('div');
        stop.className = 'scroll-track__stop';
        track.appendChild(stop);
    }

    const smooth = (x) => x * x * (3 - 2 * x);
    const clamp01 = (x) => Math.min(1, Math.max(0, x));
    const growth = (d) => smooth(clamp01(1 - Math.abs(d)));
    const widthAt = (d) => W_MIN + (W_MAX - W_MIN) * growth(d);
    const heightAt = (d) => widthAt(d) / ASPECT;
    const mod = (a, n) => ((a % n) + n) % n;

    // On laptops narrower than the 1440 design, the cards, details column and
    // titles shrink together so the centred card and its details still fit.
    function fit() {
        const listX = parseFloat(getComputedStyle(list.parentElement).paddingLeft) || 0;
        const avail = document.documentElement.clientWidth - listX - RIGHT_MARGIN;
        const detailsMax = parseFloat(getComputedStyle(document.body).getPropertyValue('--details-width')) || 355;
        const DET_MIN = 230;        // narrowest the details column gets; the card gives way first
        W_MAX = Math.min(W_MAX_DESIGN, avail * 0.55, avail - GAP - DET_MIN);
        W_MIN = W_MAX * W_RATIO;
        const det = Math.max(DET_MIN, Math.min(detailsMax, avail - W_MAX - GAP));
        list.style.setProperty('--details-width', det.toFixed(1) + 'px');
        list.style.setProperty('--title-size', Math.max(24, Math.min(40, 40 * det / detailsMax)).toFixed(1) + 'px');
    }

    function sizeTrack() {
        track.style.setProperty('--pitch', PITCH + 'px');
        track.style.height = LAP * LAPS + window.innerHeight - PITCH + 'px';
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Jump back to the middle lap near either end. The shown position moves by
    // the same amount, so nothing visibly changes.
    function wrap() {
        const y = window.scrollY;
        let jump = 0;
        if (y < LAP) jump = LAP * Math.floor(LAPS / 2);
        else if (y > LAP * (LAPS - 2)) jump = -LAP * Math.floor(LAPS / 2);
        if (jump) {
            window.scrollTo(0, y + jump);
            shown += jump / PITCH;
        }
    }

    let shown = 0;          // project position currently drawn (fractional)
    let frame = 0;
    let last = 0;

    function tick(now) {
        frame = 0;
        wrap();
        const target = window.scrollY / PITCH;
        if (reducedMotion.matches || !last) {
            shown = target;
        } else {
            // Frame-rate independent easing toward the scroll position.
            const dt = Math.min(64, now - last) / 16.67;
            shown += (target - shown) * (1 - Math.pow(1 - EASE, dt));
            if (Math.abs(target - shown) < 0.0005) shown = target;
        }
        last = now;
        render(shown);
        if (shown !== target) frame = requestAnimationFrame(tick);
        else last = 0;
    }

    function render(p) {
        const k = Math.floor(p);
        const frac = p - k;
        const centre = window.innerHeight / 2;

        // Lay out one copy of each project around the centre, from k-2 to k+N-3.
        const first = k - Math.floor((N - 1) / 2);
        const ys = {};
        ys[k] = centre - frac * (heightAt(k - p) / 2 + GAP + heightAt(k + 1 - p) / 2);
        for (let i = k + 1; i < first + N; i++) {
            ys[i] = ys[i - 1] + heightAt(i - 1 - p) / 2 + GAP + heightAt(i - p) / 2;
        }
        for (let i = k - 1; i >= first; i--) {
            ys[i] = ys[i + 1] - heightAt(i + 1 - p) / 2 - GAP - heightAt(i - p) / 2;
        }

        for (let i = first; i < first + N; i++) {
            const idx = mod(i, N);
            const d = i - p;
            const g = growth(d);
            const h = heightAt(d);
            items[idx].style.transform = `translate3d(0, ${(ys[i] - h / 2).toFixed(2)}px, 0)`;
            medias[idx].style.width = widthAt(d).toFixed(2) + 'px';

            // Details unfold from behind the image's right edge as the card grows:
            // they ride along with that edge, slide out from under it and are
            // clipped where they're still tucked behind the image.
            const unfold = smooth(clamp01((g - UNFOLD_START) / (1 - UNFOLD_START)));
            const tucked = UNFOLD_DISTANCE * (1 - unfold);
            const det = details[idx];
            det.style.opacity = Math.min(1, unfold * 1.6).toFixed(3);
            det.style.transform = `translate(${(-tucked).toFixed(2)}px, -50%)`;
            det.style.clipPath = `inset(-20px -20px -20px ${tucked.toFixed(2)}px)`;
            det.style.visibility = unfold > 0.01 ? 'visible' : 'hidden';
            items[idx].classList.toggle('is-active', g > 0.5);
        }
    }

    const schedule = () => {
        if (frame || !enabled) return;
        frame = requestAnimationFrame((now) => {
            if (!last) last = now - 16.67;   // ease from this frame on
            tick(now);
        });
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', () => {
        if (!enabled) return;
        fit(); sizeTrack(); render(shown); schedule();
    });

    function enable() {
        enabled = true;
        document.body.classList.add('is-scrubbed');
        document.body.appendChild(track);
        fit();
        sizeTrack();
        // Start with the first project centred, as in the first Figma frame.
        window.scrollTo(0, LAP * Math.floor(LAPS / 2));
        shown = window.scrollY / PITCH;
        last = 0;
        render(shown);
    }

    // Back to a plain list: drop the scroll track and every inline style render() set.
    function disable() {
        enabled = false;
        cancelAnimationFrame(frame);
        frame = 0;
        document.body.classList.remove('is-scrubbed');
        track.remove();
        list.style.removeProperty('--details-width');
        list.style.removeProperty('--title-size');
        items.forEach((el, i) => {
            el.style.transform = '';
            el.classList.remove('is-active');
            medias[i].style.width = '';
            const det = details[i];
            det.style.opacity = det.style.transform = det.style.clipPath = det.style.visibility = '';
        });
        window.scrollTo(0, 0);
    }

    if (wide.matches) enable();
    wide.addEventListener('change', (e) => (e.matches ? enable() : disable()));
})();

