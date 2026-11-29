(() => {
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarsePointer = matchMedia('(pointer: coarse)').matches;

  // Live India time, matching the reference portfolio's always-on clock.
  const timeFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
  });
  const updateClock = () => {
    const value = `${timeFormatter.format(new Date())} IST`;
    $('#liveClock').textContent = value;
    $('#footerClock').textContent = value;
  };
  updateClock();
  setInterval(updateClock, 1000);
  $('#year').textContent = new Date().getFullYear();

  // The reference portfolio's original click sound, kept local for reliable playback.
  const clickSound = new Audio('assets/click.mp3');
  clickSound.preload = 'auto';
  clickSound.volume = 0.35;
  let soundEnabled = true;
  const playClick = () => {
    if (!soundEnabled) return;
    clickSound.currentTime = 0;
    clickSound.play().catch(() => {});
  };

  const soundButton = $('#soundButton');
  soundButton.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundButton.classList.toggle('sound-muted', !soundEnabled);
    soundButton.setAttribute('aria-pressed', String(soundEnabled));
  });

  // Exact reference interaction: 12 white canvas sparks on every click.
  const sparkCanvas = $('#clickSparks');
  const sparkContext = sparkCanvas.getContext('2d');
  const sparks = [];
  let sparkFrame;
  let sparksRunning = false;
  const resizeSparkCanvas = () => {
    sparkCanvas.width = innerWidth;
    sparkCanvas.height = innerHeight;
  };
  const easeOut = (value) => value * (2 - value);
  const drawSparks = (timestamp) => {
    sparkContext.clearRect(0, 0, sparkCanvas.width, sparkCanvas.height);
    for (let index = sparks.length - 1; index >= 0; index -= 1) {
      const spark = sparks[index];
      const elapsed = timestamp - spark.start;
      if (elapsed >= 500) {
        sparks.splice(index, 1);
        continue;
      }
      const progress = elapsed / 500;
      const eased = easeOut(progress);
      const innerDistance = eased * 12 * 1.2;
      const rayLength = 20 * (1 - eased);
      const startX = spark.x + innerDistance * Math.cos(spark.angle);
      const startY = spark.y + innerDistance * Math.sin(spark.angle);
      const endX = spark.x + (innerDistance + rayLength) * Math.cos(spark.angle);
      const endY = spark.y + (innerDistance + rayLength) * Math.sin(spark.angle);
      sparkContext.strokeStyle = '#ffffff';
      sparkContext.lineWidth = 2;
      sparkContext.beginPath();
      sparkContext.moveTo(startX, startY);
      sparkContext.lineTo(endX, endY);
      sparkContext.stroke();
    }
    if (sparks.length) sparkFrame = requestAnimationFrame(drawSparks);
    else sparksRunning = false;
  };
  resizeSparkCanvas();
  addEventListener('resize', resizeSparkCanvas);
  addEventListener('click', (event) => {
    const startedAt = performance.now();
    for (let index = 0; index < 12; index += 1) {
      sparks.push({
        x: event.clientX,
        y: event.clientY,
        angle: (Math.PI * 2 * index) / 12,
        start: startedAt
      });
    }
    if (!sparksRunning) {
      sparksRunning = true;
      sparkFrame = requestAnimationFrame(drawSparks);
    }
    playClick();
  }, { passive: true });

  // Scroll reveals and active navigation.
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.11 });
  $$('.reveal').forEach((element, index) => {
    element.style.transitionDelay = `${Math.min(index * 40, 150)}ms`;
    revealObserver.observe(element);
  });

  const navTargets = $$('.nav-link[href^="#"]');
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navTargets.forEach((link) => link.classList.toggle('active', link.hash === `#${entry.target.id}`));
    });
  }, { rootMargin: '-30% 0px -60%', threshold: 0 });
  ['home', 'projects'].forEach((id) => navObserver.observe(document.getElementById(id)));

  // Expandable timeline.
  $$('.timeline-toggle').forEach((button) => {
    button.addEventListener('click', () => {
      const item = button.closest('.timeline-item');
      item.classList.toggle('open');
      button.setAttribute('aria-expanded', String(item.classList.contains('open')));
    });
  });

  // Cursor glow and restrained project-card tilt on precise pointers.
  if (!coarsePointer && !reducedMotion) {
    const glow = $('.cursor-glow');
    document.body.classList.add('has-pointer');
    addEventListener('pointermove', (event) => {
      glow.style.left = `${event.clientX}px`;
      glow.style.top = `${event.clientY}px`;
    }, { passive: true });
    $$('.tilt-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        card.style.transform = `rotateX(${(-y * 2.2).toFixed(2)}deg) rotateY(${(x * 2.2).toFixed(2)}deg) translateY(-2px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  // Compact command palette (Ctrl/Cmd + K) with section search.
  const palette = $('#commandBackdrop');
  const commandInput = $('#commandInput');
  const commandResults = $('#commandResults');
  const commands = [
    { label: 'Home', description: 'Profile and introduction', target: '#home' },
    { label: 'Skills', description: 'Tools and technologies', target: '#skills' },
    { label: 'Experience', description: 'Artix Technologies', target: '#experience' },
    { label: 'Projects', description: 'Selected AI systems', target: '#projects' },
    { label: 'Contact', description: 'LinkedIn, resume and email', target: '#contact' },
    { label: 'Live Voice AI Agent', description: 'Open Resona', target: 'https://resona-voice-ai-nine.vercel.app/', external: true },
    { label: 'Resume', description: 'Open PDF', target: 'assets/Jaswanth_Resume.pdf', external: true }
  ];
  const renderCommands = (query = '') => {
    const value = query.toLowerCase().trim();
    const matches = commands.filter((command) => `${command.label} ${command.description}`.toLowerCase().includes(value));
    commandResults.innerHTML = matches.length ? matches.map((command, index) => `
      <button class="command-item ${index === 0 ? 'active' : ''}" type="button" data-target="${command.target}" data-external="${Boolean(command.external)}">
        <span>${command.label}</span><small>${command.description}</small>
      </button>`).join('') : '<p class="command-item">No matching section</p>';
  };
  const openPalette = () => {
    renderCommands();
    palette.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => commandInput.focus());
  };
  const closePalette = () => {
    palette.hidden = true;
    document.body.style.overflow = '';
    commandInput.value = '';
  };
  $('#searchButton').addEventListener('click', openPalette);
  commandInput.addEventListener('input', () => renderCommands(commandInput.value));
  commandResults.addEventListener('click', (event) => {
    const item = event.target.closest('.command-item[data-target]');
    if (!item) return;
    if (item.dataset.external === 'true') window.open(item.dataset.target, '_blank', 'noopener,noreferrer');
    else document.querySelector(item.dataset.target)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    closePalette();
  });
  palette.addEventListener('pointerdown', (event) => { if (event.target === palette) closePalette(); });
  addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      palette.hidden ? openPalette() : closePalette();
    }
    if (event.key === 'Escape' && !palette.hidden) closePalette();
    if (event.key === 'Enter' && document.activeElement === commandInput) {
      commandResults.querySelector('.command-item[data-target]')?.click();
    }
  });

  $('#avatarButton').addEventListener('click', () => document.querySelector('#contact').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' }));
})();
