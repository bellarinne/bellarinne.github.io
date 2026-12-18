// About page photo animations.
//
// Intro: the photos fly out of the folder to their places on the page, on a
// slightly random arc each, then the company logos fan out from the middle with
// their connecting lines attached, and the text fades up.
//
// Going back (the Back link or the folder): the text fades, the logo web folds
// back into the middle, and the photos fly neatly back into the folder, then
// the home page loads.
//
// Every photo starts/ends exactly where it rests in the folder on the home page
// (same numbers as site.css), tucked behind the folder's front.
//
// Screen sizes: where the 1016px stage doesn't fit, it's zoomed down as one
// piece (--z, set by fit()). Below 1100px the collage is a column instead
// (about.css), so the photos fly with transforms and the logos simply fade in.
// On phones the folder is at the very bottom of the page; while it's out of
// sight the photos rise from the bottom-left corner and fade in (or out).

(function () {
    const root = document.documentElement;
    const stage = document.querySelector('.about-hero');
    if (!stage) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const canAnimate = !!stage.animate;
    const page = stage.parentElement;
    const phone = window.matchMedia('(max-width: 1099.98px)');   // collage as a column
    const small = window.matchMedia('(max-width: 767.98px)');    // folder at the page end
    const STAGE_W = 1016;
    let z = 1;

    function fit() {
        if (phone.matches) {
            z = 1;
        } else {
            const cs = getComputedStyle(page);
            const avail = page.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
            z = Math.min(1, avail / STAGE_W);
        }
        page.style.setProperty('--z', z.toFixed(4));
    }
    fit();
    window.addEventListener('resize', fit);

    // Resting poses in the folder, in viewport px from the bottom-left (see site.css).
    const folderPoses = {
        'polaroid': { left: 182.03, bottom: 53.5,   w: 88.22,  h: 131.49, r: 5 },
        'photo-51': { left: 140.51, bottom: 161.05, w: 127.05, h: 169.9,  r: 2.15 },
        'photo-52': { left: 125.24, bottom: -21.76, w: 161.64, h: 125.21, r: 6 },
        'photo-53': { left: 0,      bottom: 212.57, w: 166,    h: 101.52, r: -1.92 },
        'photo-54': { left: 171.2,  bottom: 159.62, w: 76.02,  h: 76.02,  r: -4 },
        'photo-50': { left: 45.54,  bottom: 180.02, w: 122.55, h: 163.87, r: 5.09 },
        'statue':   { left: 70,     bottom: 110,    w: 130,    h: 175,    r: -4 },  // tucked fully inside
    };

    // The folder's front, as drawn in site.css: 287.7px wide at left -2.16 / bottom -1.46
    // of the folder box. Poses are measured from wherever it actually is.
    const folderFront = document.querySelector('.folder-link .folder-art');
    const FOLDER = { w: 287.7, left: -2.16, bottom: -1.46 };

    // On phones, when the folder (at the page end) isn't on screen, stand in a
    // folder-sized spot at the bottom-left corner, where it sits on bigger screens.
    function folderOffscreen() {
        if (!small.matches) return false;
        const f = folderFront.getBoundingClientRect();
        return !(f.top < window.innerHeight && f.bottom > 0);
    }
    function folderRect() {
        if (!folderOffscreen()) return folderFront.getBoundingClientRect();
        return { left: FOLDER.left, width: FOLDER.w, bottom: window.innerHeight - FOLDER.bottom };
    }

    // A folder pose in viewport px.
    function folderSpot(pose) {
        const f = folderRect();
        const k = f.width / FOLDER.w;
        return {
            x: f.left + (pose.left - FOLDER.left) * k,
            y: f.bottom - (pose.bottom - FOLDER.bottom + pose.h) * k,
            w: pose.w * k, h: pose.h * k, r: pose.r,
        };
    }

    const rand = (min, max) => min + Math.random() * (max - min);
    const photos = Array.from(stage.querySelectorAll('.about-photo[data-from]'));
    const reveals = Array.from(stage.querySelectorAll('.about-title, .about-back, .about-logo, .about-copy'));
    const lines = Array.from(stage.querySelectorAll('.about-hero__lines line'));

    // Where a photo sits on the page, and where it sits in the folder, in stage px.
    function placeOnPage(el) {
        const cs = getComputedStyle(el);
        return {
            left: parseFloat(cs.left), top: parseFloat(cs.top),
            w: el.offsetWidth, h: el.offsetHeight,
            r: parseFloat(cs.getPropertyValue('--r')) || 0,
        };
    }
    function placeInFolder(el) {
        const p = folderSpot(folderPoses[el.dataset.from]);
        const box = stage.getBoundingClientRect();
        return {
            left: (p.x - box.left) / z, top: (p.y - box.top) / z,   // viewport px → stage px
            w: p.w / z, h: p.h / z, r: p.r,
        };
    }

    // Phones: the photos sit in the page flow, so they fly with a transform from
    // the folder to their own spot. `rotate` is folded into the transform meanwhile.
    function flightFromFolder(el) {
        const p = folderSpot(folderPoses[el.dataset.from]);
        const r = el.getBoundingClientRect();         // rotation keeps the centre where it is
        const endR = parseFloat(getComputedStyle(el).getPropertyValue('--r')) || 0;
        return {
            dx: p.x + p.w / 2 - (r.left + r.width / 2),
            dy: p.y + p.h / 2 - (r.top + r.height / 2),
            k: p.w / el.offsetWidth, r0: p.r, r1: endR,
        };
    }
    const tframe = (dx, dy, r, k, extra = {}) => ({
        transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${k.toFixed(3)})`,
        rotate: '0deg', ...extra,
    });
    const frame = (p, extra = {}) => ({
        left: p.left + 'px', top: p.top + 'px', width: p.w + 'px', height: p.h + 'px',
        rotate: p.r + 'deg', ...extra,
    });

    // ------------------------------------------------------------ logo web
    // Each logo hangs between two lines: one up to a corner of the polaroid, one
    // down to a corner of a photo. The logos start stacked in the middle of the
    // stage and slide out sideways; the lines' logo ends travel with them, so the
    // web fans open. Lines come in pairs in the SVG, in the same order as the logos.

    const CENTRE_X = 508;          // stage px: under the middle of the polaroid
    const easeOut = (t) => 1 - Math.pow(1 - t, 4);
    const easeIn = (t) => t * t * t;
    const web = Array.from(stage.querySelectorAll('.about-logo')).map((li, i) => {
        const up = lines[2 * i], down = lines[2 * i + 1];
        return {
            li, up, down,
            x: parseFloat(li.style.getPropertyValue('--cx')),
            upX: parseFloat(up.getAttribute('x2')),     // the logo end of each line
            downX: parseFloat(down.getAttribute('x1')),
        };
    });

    // Draw the web with each logo at fraction `p` of the way out (0 = stacked in the middle).
    function drawWeb(p, opacity) {
        web.forEach((w) => {
            const dx = (CENTRE_X - w.x) * (1 - p);
            w.li.style.translate = `calc(-50% + ${dx.toFixed(2)}px) -50%`;
            w.up.setAttribute('x2', (w.upX + dx).toFixed(2));
            w.down.setAttribute('x1', (w.downX + dx).toFixed(2));
            if (opacity != null) {
                w.li.style.opacity = opacity;
                w.up.style.opacity = w.down.style.opacity = opacity;
            }
        });
    }

    let webFrame = 0;
    function animateWeb({ from, to, delay = 0, duration, ease, fade }) {
        cancelAnimationFrame(webFrame);
        return new Promise((resolve) => {
            const start = performance.now() + delay;
            const step = (now) => {
                const t = Math.min(1, Math.max(0, (now - start) / duration));
                const p = from + (to - from) * ease(t);
                drawWeb(p, fade ? fade(t, now - start) : null);
                if (t < 1) webFrame = requestAnimationFrame(step);
                else resolve();
            };
            webFrame = requestAnimationFrame(step);
        });
    }

    function resetWeb() {
        cancelAnimationFrame(webFrame);
        drawWeb(1, '');
    }

    // ---------------------------------------------------------------- intro

    function intro() {
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        window.scrollTo(0, 0);
        let lastLanding = 0;

        const onPhone = phone.matches;
        const fadeIn = folderOffscreen() ? [{ opacity: 0 }, { opacity: 1 }] : [{}, {}];
        photos.forEach((el) => {
            if (onPhone) {
                const f = flightFromFolder(el);
                const duration = rand(950, 1350);
                const delay = rand(40, 280);
                lastLanding = Math.max(lastLanding, delay + duration);
                el.animate([
                    tframe(f.dx, f.dy, f.r0, f.k, fadeIn[0]),
                    tframe(f.dx * 0.5 + rand(-20, 20), f.dy * 0.5 - rand(30, 80), f.r1 + rand(-9, 9), (f.k + 1) / 2, { offset: rand(0.45, 0.6), ...fadeIn[1] }),
                    tframe(0, 0, f.r1, 1, fadeIn[1]),
                ], { duration, delay, easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)', fill: 'backwards' });
                return;
            }
            const start = placeInFolder(el);
            const end = placeOnPage(el);
            // Midpoint of the arc: lifted, nudged sideways and over-rotated a little.
            const mid = {
                left: (start.left + end.left) / 2 + rand(-30, 30),
                top: Math.min(start.top, end.top) + Math.abs(start.top - end.top) * 0.35 - rand(30, 90),
                w: (start.w + end.w) / 2, h: (start.h + end.h) / 2,
                r: end.r + rand(-9, 9),
            };
            const duration = rand(950, 1350);
            const delay = rand(40, 280);
            lastLanding = Math.max(lastLanding, delay + duration);
            el.animate(
                [frame(start, fadeIn[0]), frame(mid, { offset: rand(0.45, 0.6), ...fadeIn[1] }), frame(end, fadeIn[1])],
                { duration, delay, easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)', fill: 'backwards' }
            );
        });

        // Everything else comes in as the photos settle.
        const settle = lastLanding * 0.75;
        const fadeUp = (el, delay, from = 'translate: 0 6px') => {
            const [prop, val] = from.split(': ');
            el.animate(
                [{ opacity: 0, [prop]: val }, { opacity: 1, [prop]: prop === 'scale' ? '1' : '0 0' }],
                { duration: 500, delay, easing: 'ease-out', fill: 'both' }
            );
        };
        stage.querySelectorAll('.about-title, .about-back').forEach((el) => fadeUp(el, 150));
        // As the photos settle, the logos fan out from the middle with their lines
        // attached. They're invisible while stacked and fade in quickly as they move.
        const FAN_DELAY = 100, FAN_TIME = 1100, FAN_FADE = 280;
        if (onPhone) {
            // On phones the logos are a row: they just fade up one after another.
            web.forEach((w, i) => fadeUp(w.li, settle + FAN_DELAY + i * 60));
        } else {
            drawWeb(0, 0);
            animateWeb({
                from: 0, to: 1, delay: settle + FAN_DELAY, duration: FAN_TIME, ease: easeOut,
                fade: (t, elapsed) => Math.min(1, Math.max(0, elapsed / FAN_FADE)).toFixed(3),
            });
        }
        stage.querySelectorAll('.about-copy').forEach((el, i) => fadeUp(el, settle + FAN_DELAY + 500 + i * 150));

        // All start states are in place; reveal the page in the same frame.
        root.classList.remove('intro');
    }

    // ------------------------------------------------------------ going back

    let leaving = false;

    function flyBack(href) {
        if (leaving) return;
        leaving = true;
        tip.classList.remove('is-visible');

        // Settle anything still running from the intro, so we start from the page layout.
        document.getAnimations().forEach((a) => a.finish());

        // Text fades, and the logo web folds back into the middle as it fades.
        resetWeb();
        const onPhone = phone.matches;
        reveals.filter((el) => onPhone || !el.classList.contains('about-logo')).forEach((el) =>
            el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, easing: 'ease-in', fill: 'forwards' }));
        if (!onPhone) {
            animateWeb({
                from: 1, to: 0, duration: 450, ease: easeIn,
                fade: (t) => (1 - Math.max(0, (t - 0.5) / 0.5)).toFixed(3),
            });
        }

        // Then the photos fly home on a gentle arc, a little staggered.
        let lastIn = 0;
        const fadeOut = folderOffscreen() ? [{ opacity: 1 }, { opacity: 0 }] : [{}, {}];
        photos.forEach((el, i) => {
            if (onPhone) {
                const f = flightFromFolder(el);
                const delay = 150 + i * 45;
                lastIn = Math.max(lastIn, delay + 750);
                el.animate([
                    tframe(0, 0, f.r1, 1, fadeOut[0]),
                    tframe(f.dx * 0.5, f.dy * 0.5 - 40, (f.r0 + f.r1) / 2, (f.k + 1) / 2, { offset: 0.5, ...fadeOut[0] }),
                    tframe(f.dx, f.dy, f.r0, f.k, fadeOut[1]),
                ], { duration: 750, delay, easing: 'cubic-bezier(0.55, 0, 0.35, 1)', fill: 'forwards' });
                return;
            }
            const start = placeOnPage(el);
            const end = placeInFolder(el);
            const mid = {
                left: (start.left + end.left) / 2,
                top: Math.min(start.top, end.top) + Math.abs(start.top - end.top) * 0.4 - 40,
                w: (start.w + end.w) / 2, h: (start.h + end.h) / 2,
                r: (start.r + end.r) / 2,
            };
            const duration = 750;
            const delay = 150 + i * 45;
            lastIn = Math.max(lastIn, delay + duration);
            el.animate(
                [frame(start, fadeOut[0]), frame(mid, { offset: 0.5, ...fadeOut[0] }), frame(end, fadeOut[1])],
                { duration, delay, easing: 'cubic-bezier(0.55, 0, 0.35, 1)', fill: 'forwards' }
            );
        });

        setTimeout(() => { window.location.href = href; }, lastIn + 60);
    }

    document.querySelectorAll('.about-back, .folder-link').forEach((link) => {
        link.addEventListener('click', (event) => {
            // Let new-tab / new-window clicks behave normally.
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            if (reducedMotion.matches || !canAnimate) return;
            event.preventDefault();
            flyBack(link.href);
        });
    });

    // Coming back to this page with the browser's back button can restore it
    // mid-departure; put everything back in place.
    window.addEventListener('pageshow', (event) => {
        if (!event.persisted || !leaving) return;
        leaving = false;
        document.getAnimations().forEach((a) => a.cancel());
        resetWeb();
        root.classList.remove('intro');
    });

    // -------------------------------------------------------------- tooltips
    // One tooltip, shown below the cursor while it's over a photo with a
    // data-tooltip (photos and logos). Hidden during the intro and while flying back.

    const tip = document.createElement('div');
    tip.className = 'photo-tooltip';
    tip.setAttribute('aria-hidden', 'true');   // the same text is each photo's alt text or nearby copy
    document.body.appendChild(tip);

    const GAP = 20;                            // px from the cursor tip to the tooltip's top edge (clears the arrow)
    function placeTip(e) {
        const w = tip.offsetWidth, h = tip.offsetHeight;
        let x = e.clientX - w / 2;
        let y = e.clientY + GAP;
        x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
        if (y + h > window.innerHeight - 8) y = e.clientY - h - 12;   // no room below: show it above
        tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }

    const tipMain = document.createElement('span');
    const tipSub = document.createElement('span');
    tipSub.className = 'photo-tooltip__sub';
    tip.append(tipMain, tipSub);

    stage.querySelectorAll('[data-tooltip]').forEach((el) => {
        el.addEventListener('pointerenter', (e) => {
            if (e.pointerType === 'touch' || leaving || root.classList.contains('intro')) return;
            tipMain.textContent = el.dataset.tooltip;
            tipSub.textContent = el.dataset.tooltipSub || '';   // optional second line (dates on the logos)
            placeTip(e);
            tip.classList.add('is-visible');
        });
        el.addEventListener('pointermove', (e) => { if (tip.classList.contains('is-visible')) placeTip(e); });
        el.addEventListener('pointerleave', () => tip.classList.remove('is-visible'));
    });

    // ----------------------------------------------------------------- start

    if (root.classList.contains('intro')) {
        if (canAnimate) intro();
        else root.classList.remove('intro');
    }
})();
