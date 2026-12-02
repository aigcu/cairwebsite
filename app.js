// Particle network in the hero (lightweight canvas, no library)
(function () {
    const host = document.getElementById('particles-js');
    const hero = document.querySelector('.hero');
    if (!host || !hero) return;

    const canvas = document.createElement('canvas');
    host.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const LINK_DIST = 150;        // max distance for particle-to-particle lines
    const MOUSE_DIST = 220;       // radius of cursor influence
    const LINE_RGB = '196, 170, 255';
    const NODE_RGB = '235, 225, 255';

    let w = 0, h = 0, dpr = 1;
    let particles = [];
    let running = false;
    const mouse = { x: -9999, y: -9999, active: false };

    // Soft glow sprite, drawn once and reused for every node
    const glow = document.createElement('canvas');
    glow.width = glow.height = 64;
    const g = glow.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(' + NODE_RGB + ', 1)');
    grad.addColorStop(0.18, 'rgba(' + NODE_RGB + ', 0.9)');
    grad.addColorStop(0.4, 'rgba(160, 102, 240, 0.25)');
    grad.addColorStop(1, 'rgba(160, 102, 240, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);

    function resize() {
        const rect = host.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = rect.width;
        h = rect.height;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const target = Math.max(45, Math.min(140, Math.round((w * h) / 8000)));
        while (particles.length < target) particles.push(spawn());
        particles.length = target;
        particles.forEach(function (p) {
            if (p.x > w) p.x = Math.random() * w;
            if (p.y > h) p.y = Math.random() * h;
        });
    }

    function spawn() {
        const depth = Math.random();             // 0 = far, 1 = near
        const speed = 0.08 + depth * 0.22;
        const angle = Math.random() * Math.PI * 2;
        return {
            x: Math.random() * w,
            y: Math.random() * h,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            depth: depth,
            size: 4 + depth * 8,                 // glow sprite size in px
            phase: Math.random() * Math.PI * 2   // for gentle twinkle
        };
    }

    function step(t) {
        ctx.clearRect(0, 0, w, h);

        // Parallax offset: near particles drift slightly with the cursor
        const px = mouse.active ? (mouse.x / w - 0.5) : 0;
        const py = mouse.active ? (mouse.y / h - 0.5) : 0;

        for (const p of particles) {
            p.x += p.vx;
            p.y += p.vy;

            // Gentle pull toward the cursor
            if (mouse.active) {
                const dx = mouse.x - p.x, dy = mouse.y - p.y;
                const d = Math.hypot(dx, dy);
                if (d < MOUSE_DIST && d > 1) {
                    const f = (1 - d / MOUSE_DIST) * 0.012 * (0.4 + p.depth);
                    p.x += dx * f;
                    p.y += dy * f;
                }
            }

            // Wrap around edges with a small margin so nothing pops
            if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20;
            if (p.y < -20) p.y = h + 20; else if (p.y > h + 20) p.y = -20;

            p.rx = p.x - px * 24 * p.depth;
            p.ry = p.y - py * 24 * p.depth;
        }

        // Particle-to-particle links
        ctx.lineWidth = 0.8;
        for (let i = 0; i < particles.length; i++) {
            const a = particles[i];
            for (let j = i + 1; j < particles.length; j++) {
                const b = particles[j];
                const dx = a.rx - b.rx, dy = a.ry - b.ry;
                const d2 = dx * dx + dy * dy;
                if (d2 < LINK_DIST * LINK_DIST) {
                    const alpha = (1 - Math.sqrt(d2) / LINK_DIST) * 0.42 * (0.5 + (a.depth + b.depth) / 4);
                    ctx.strokeStyle = 'rgba(' + LINE_RGB + ',' + alpha.toFixed(3) + ')';
                    ctx.beginPath();
                    ctx.moveTo(a.rx, a.ry);
                    ctx.lineTo(b.rx, b.ry);
                    ctx.stroke();
                }
            }
        }

        // Cursor links: brighter lines reaching from the pointer
        if (mouse.active) {
            ctx.lineWidth = 1;
            for (const p of particles) {
                const d = Math.hypot(mouse.x - p.rx, mouse.y - p.ry);
                if (d < MOUSE_DIST) {
                    const alpha = (1 - d / MOUSE_DIST) * 0.55;
                    ctx.strokeStyle = 'rgba(' + NODE_RGB + ',' + alpha.toFixed(3) + ')';
                    ctx.beginPath();
                    ctx.moveTo(mouse.x, mouse.y);
                    ctx.lineTo(p.rx, p.ry);
                    ctx.stroke();
                }
            }
        }

        // Glowing nodes with a slow twinkle
        for (const p of particles) {
            const tw = 0.65 + 0.35 * Math.sin(t / 900 + p.phase);
            ctx.globalAlpha = (0.35 + p.depth * 0.65) * tw;
            const s = p.size;
            ctx.drawImage(glow, p.rx - s, p.ry - s, s * 2, s * 2);
        }
        ctx.globalAlpha = 1;

        if (running) requestAnimationFrame(step);
    }

    function start() {
        if (running || reduceMotion) return;
        running = true;
        requestAnimationFrame(step);
    }

    function stop() {
        running = false;
    }

    hero.addEventListener('pointermove', function (e) {
        const rect = host.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
        mouse.active = true;
    });
    hero.addEventListener('pointerleave', function () {
        mouse.active = false;
    });

    window.addEventListener('resize', resize);
    resize();

    if (reduceMotion) {
        step(0);   // draw a single still frame
        return;
    }

    // Only animate while the hero is on screen and the tab is visible
    new IntersectionObserver(function (entries) {
        entries[0].isIntersecting ? start() : stop();
    }).observe(hero);
    document.addEventListener('visibilitychange', function () {
        document.hidden ? stop() : start();
    });
})();

// Mobile nav toggle
const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.getElementById('nav-links');

navToggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(open));
});

navLinks.addEventListener('click', (e) => {
    if (e.target.closest('a')) {
        navLinks.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
    }
});

// Keep the footer year current
document.getElementById('year').textContent = new Date().getFullYear();
