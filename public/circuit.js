// --- Digital Circuit Animation ---
(function() {
    const canvas = document.getElementById('circuit-canvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    let width, height;

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    const particles = [];
    // Colors matching your video: Orange, Ice Blue, White, Dark Grey
    const colors = ['#ff7a00', '#00f0ff', '#ffffff', '#333344'];
    const maxParticles = 70; // Lines ki ginti
    const gridSize = 20;

    class Particle {
        constructor() {
            this.reset();
        }
        reset() {
            this.x = Math.floor((Math.random() * width) / gridSize) * gridSize;
            this.y = Math.floor((Math.random() * height) / gridSize) * gridSize;
            this.speed = 2; // Speed (gridSize se divide hona chahiye)
            this.direction = Math.floor(Math.random() * 4); // 0: up, 1: right, 2: down, 3: left
            this.color = colors[Math.floor(Math.random() * colors.length)];
            this.history = [];
            this.maxHistory = Math.floor(Math.random() * 60) + 20; // Trail ki length
        }
        update() {
            this.history.push({x: this.x, y: this.y});
            if(this.history.length > this.maxHistory) {
                this.history.shift();
            }

            // Move
            if (this.direction === 0) this.y -= this.speed;
            else if (this.direction === 1) this.x += this.speed;
            else if (this.direction === 2) this.y += this.speed;
            else if (this.direction === 3) this.x -= this.speed;

            // Turn logic (90 degree turns only on grid intersections)
            if (this.x % gridSize === 0 && this.y % gridSize === 0) {
                if (Math.random() > 0.75) { // 25% chance to turn
                    this.direction = (this.direction + (Math.random() > 0.5 ? 1 : 3)) % 4;
                }
            }

            // Reset if goes off screen
            if (this.x < 0 || this.x > width || this.y < 0 || this.y > height) {
                this.reset();
            }
        }
        draw(glow) {
            if(this.history.length < 2) return;
            
            // Draw Line (Trail)
            ctx.beginPath();
            ctx.moveTo(this.history[0].x, this.history[0].y);
            for (let i = 1; i < this.history.length; i++) {
                ctx.lineTo(this.history[i].x, this.history[i].y);
            }
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 1.2;
            ctx.globalAlpha = 0.4;
            ctx.stroke();

           // Draw Glowing Dot (Head)
ctx.beginPath();
ctx.arc(this.x, this.y, 2.5, 0, Math.PI * 2);
ctx.fillStyle = glow ? this.color : '#64748b';
ctx.globalAlpha = 1;
ctx.shadowBlur = glow ? 12 : 0;
ctx.shadowColor = glow ? this.color : 'transparent';
ctx.fill();
ctx.shadowBlur = 0;
        }
    }

    for (let i = 0; i < maxParticles; i++) {
        particles.push(new Particle());
    }

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let frame, last = 0;
    const interval = 1000 / 30;

    function animate(now) {
        frame = requestAnimationFrame(animate);
        const elapsed = now - last;
        if (elapsed < interval) return;
        last = now - elapsed % interval;

        const dark = document.documentElement.getAttribute('data-theme') !== 'light';
        const home = canvas.classList.contains('home-circuit');
        ctx.fillStyle = dark ? 'rgba(9, 9, 11, 0.28)' :
            home ? 'rgba(248, 248, 255, 0.28)' : 'rgba(255, 255, 255, 0.44)';
        ctx.fillRect(0, 0, width, height);

        const count = Math.min(maxParticles, Math.max(16, Math.ceil(width * height / 15000)));
        for (let i = 0; i < count; i++) {
            // Keep the same movement speed and grid turns at 30 fps.
            particles[i].update();
            particles[i].update();
            particles[i].draw(dark || home);
        }
    }

    function syncAnimation() {
        cancelAnimationFrame(frame);
        if (visible && !document.hidden && !reducedMotion.matches) {
            frame = requestAnimationFrame(animate);
        } else {
            ctx.clearRect(0, 0, width, height);
        }
    }
    document.addEventListener('visibilitychange', syncAnimation);
    reducedMotion.addEventListener('change', syncAnimation);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncAnimation();
    }).observe(canvas);
})();
